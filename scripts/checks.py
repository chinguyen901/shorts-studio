#!/usr/bin/env python3
"""Measure the picture instead of guessing (idea from animation-engine's `check`): camera motion + framing.

    python scripts/checks.py <project>

In:  build/camera.json (written by `render.mjs <proj> shots` or `render.mjs <proj> camera`)
     stills/board_checks.txt (written by `render.mjs <proj> board`), spec.json (shake impulses are intentional)
Out: build/checks.json  {"passed": bool, "camera": {...}, "framing": {...}} and a short report.

Camera, per frame, in screen terms (view turn in radians + move / distance to what it looks at):
  spike  - an isolated jolt: acceleration far above the shot's own level and above both neighbours (a jerk the eye sees)
  whip   - faster than ~80 deg/s outside a planned whip/shake (smears, hard to read)
  still  - the camera stops dead for over 1.5 s (the camera should always drift)
Cuts and the frames of `shake` impulses are skipped.

Pace and variety, from build/board.json (written by the board: every shot's length, world, angle and the shot size
as seen - close / medium / full / wide, or the declared detail / pov / ots):
  slow-open   - shot 1 longer than 1.2 s, or fewer than 2 cuts in the first 5 s ("style": "story": longer than 4.5 s;
                there also cuts-per-minute outside 20-34 and words-a-minute outside 185-220)
  even        - every cut about the same length (spread under 35 %; riskclip: 65 %): no rhythm
  long        - a shot over 5 s, unless the camera flies (over 6 m of travel, up to 8 s)
  no-tight    - 4 shots in a row without a close, detail, pov or over-the-shoulder shot
  no-detail   - no detail / pov / over-the-shoulder shot in the whole video
  no-wide     - no wide (establishing) shot
  repeat      - 3 shots in a row in the same world with the same size and angle

Design, from spec.json:
  lookalike   - two cast members with the same hat, outfit and build and a close outfit colour (or the same hair)
  no-signature- nobody in the cast has a "signature" detail (the hero should)
  wall-text   - more than 2 different wall boards/banners: put the words on things (tv, phone_screen, newspaper,
                counter, receipt, document, banknote, hold_up)

Ending, from spec.json's script (every series): the story must close. open-question (the last line is a question or ends in
"..."), cliffhanger ("part two", "to be continued"), no-ending. The If One Day closing question to the viewer is allowed
after a closed story.
"""
import json, re, math, pathlib, sys

SPIKE_MIN, SPIKE_K, WHIP, STILL, STILL_S = 0.004, 6.0, 0.045, 0.00025, 1.5


def unit(v):
    n = math.sqrt(sum(x * x for x in v)) or 1.0
    return [x / n for x in v]


def camera_checks(proj, spec):
    f = proj / "build" / "camera.json"
    if not f.exists():
        return None
    data = json.loads(f.read_text(encoding="utf-8"))
    fps, fr = data["fps"], data["frames"]
    t0 = {s["id"]: s["t0"] for s in data["shots"]}
    skip = set()
    for s in spec.get("shots", []):  # planned shakes and whip transitions are wanted motion
        for im in s.get("shake", []):
            a = t0.get(s["id"], 0) + im.get("t", 0)
            skip.update(range(int(a * fps) - 1, int((a + im.get("dur", 0.6)) * fps) + 2))
    v = []
    for i in range(len(fr) - 1):
        a, b = fr[i], fr[i + 1]
        if a["s"] != b["s"]:
            v.append(None); continue
        da, db = unit([a["l"][k] - a["p"][k] for k in range(3)]), unit([b["l"][k] - b["p"][k] for k in range(3)])
        turn = math.acos(max(-1.0, min(1.0, sum(x * y for x, y in zip(da, db)))))
        dist = max(1.0, math.dist(a["p"], a["l"]))
        v.append(turn + math.dist(a["p"], b["p"]) / dist)
    fails, by_shot = [], {}
    for i, x in enumerate(v):
        if x is not None:
            by_shot.setdefault(fr[i]["s"], []).append(i)
    peak = 0.0
    for sid, idx in by_shot.items():
        acc = {i: abs(v[i + 1] - v[i]) for i in idx if i + 1 < len(v) and v[i + 1] is not None}
        med = sorted(acc.values())[len(acc) // 2] if acc else 0
        for i, a in acc.items():
            if i in skip:
                continue
            nb = max(acc.get(i - 2, 0), acc.get(i + 2, 0))
            if a > max(SPIKE_MIN, SPIKE_K * med) and a > 2 * nb:
                fails.append({"shot": sid, "t": round(i / fps, 2), "what": "spike", "value": round(a, 4)})
            peak = max(peak, a)
        fast = [i for i in idx if v[i] > WHIP and i not in skip]
        if fast:
            fails.append({"shot": sid, "t": round(fast[0] / fps, 2), "what": "whip", "value": round(max(v[i] for i in fast) * fps * 57.3), "unit": "deg/s"})
        run = 0
        for i in idx:
            run = run + 1 if v[i] < STILL else 0
            if run == int(STILL_S * fps):
                fails.append({"shot": sid, "t": round(i / fps, 2), "what": "still", "value": STILL_S}); break
    # merge repeats: one line per shot and kind
    seen, uniq = set(), []
    for x in fails:
        if (x["shot"], x["what"]) not in seen:
            seen.add((x["shot"], x["what"])); uniq.append(x)
    return {"passed": not uniq, "frames": len(fr), "peak_accel": round(peak, 4), "fails": uniq}


def framing_checks(proj):
    f = proj / "stills" / "board_checks.txt"
    if not f.exists():
        return None
    lines = f.read_text(encoding="utf-8").strip().splitlines()
    issues = []
    for ln in lines[1:]:
        p = ln.split()
        if len(p) >= 6 and p[0] == "shot":
            issues.append({"shot": p[1], "t": float(p[3]), "who": p[4], "what": p[5]})
    return {"passed": bool(lines) and lines[0].startswith("framing: clean"), "issues": issues}


TIGHT = {"close", "detail", "pov", "ots"}


def camera_travel(proj):
    """Metres the camera moves in each shot (from build/camera.json)."""
    f = proj / "build" / "camera.json"
    if not f.exists():
        return {}
    out, last = {}, {}
    for fr in json.loads(f.read_text(encoding="utf-8")).get("frames", []):
        k, p = fr.get("s"), fr.get("p")
        if k is None or p is None:
            continue
        if k in last:
            out[k] = out.get(k, 0.0) + sum((a - b) ** 2 for a, b in zip(p, last[k])) ** 0.5
        last[k] = p
    return out


def speech_rate(proj):
    """Words a minute of the narration, pauses included and [[hold]] silences left out (build/words.json), or None."""
    try:
        w = json.loads((proj / "build" / "words.json").read_text(encoding="utf-8"))["words"]
        span = w[-1]["e"] - w[0]["s"]
    except (OSError, ValueError, KeyError, IndexError):
        return None
    try:
        span -= sum(b - a for a, b in json.loads((proj / "build" / "timing.json").read_text(encoding="utf-8")).get("holds") or [])
    except (OSError, ValueError):
        pass
    return round(60 * len(w) / span) if span > 5 else None


def pace_limits(spec):
    """((min, max) cuts a minute, (min, max) words a minute) for a told story; In City mystery and horror breathe."""
    if spec.get("series") == "in-city" and spec.get("genre") in ("mystery", "horror"):
        return (16, 30), (160, 200)
    if spec.get("series") == "what-if":   # a 2-3 minute story read like In City, with a little more bounce
        return (14, 30), (165, 205)
    return (20, 34), (185, 220)


def pace_variety(proj):
    f = proj / "build" / "board.json"
    if not f.exists():
        return None, None
    sh = json.loads(f.read_text(encoding="utf-8"))["shots"]
    if not sh:
        return None, None
    L = [max(0.0, s["t1"] - s["t0"]) for s in sh]
    try:
        spec = json.loads((proj / "spec.json").read_text(encoding="utf-8-sig"))
    except (OSError, ValueError):
        spec = {}
    story = spec.get("style") == "story"
    cuts, words = pace_limits(spec)
    pace = []
    # measured on riskclip (3 M views): first shot 0.9 s, 2 cuts in the first 5 s, then a 7 s fly-over
    if story:   # a told story: the action gets time to be seen (two reference Shorts: 23 and 32 cuts a minute)
        rate = 60 * len(L) / max(1e-6, sum(L))
        # one continuous opening take (camera.path) may run as long as the reference's 6.7 s
        first = next((x for x in spec.get("shots", []) if x.get("id") == sh[0]["id"]), {})
        if L[0] > (7.0 if (first.get("camera") or {}).get("path") else 4.5): pace.append({"shot": sh[0]["id"], "what": "slow-open", "value": round(L[0], 2)})
        if not cuts[0] <= rate <= cuts[1]: pace.append({"shot": "-", "what": "cuts-per-minute", "value": round(rate, 1)})
        wpm = speech_rate(proj)
        if wpm and not words[0] <= wpm <= words[1]: pace.append({"shot": "-", "what": "words-a-minute", "value": wpm})
    elif L[0] > 1.2: pace.append({"shot": sh[0]["id"], "what": "slow-open", "value": round(L[0], 2)})
    else:
        n5 = sum(1 for s in sh[1:] if s["t0"] < 5.0)
        if n5 < 2: pace.append({"shot": sh[0]["id"], "what": "slow-open", "value": n5})
    body = L[:-1] if len(L) > 2 else L   # the last shot holds for the badge: not part of the rhythm
    if len(body) >= 6:
        m = sum(body) / len(body); sd = (sum((x - m) ** 2 for x in body) / len(body)) ** 0.5
        if m > 0 and sd / m < 0.35: pace.append({"shot": "-", "what": "even", "value": round(sd / m, 2)})
    travel = camera_travel(proj)
    for s, l in zip(sh[:-1], L[:-1]):
        # a long shot is fine while the camera flies (riskclip holds a 7 s aerial): over 6 m of travel, up to 8 s
        if l > (8.0 if story else 5.0) and not (l <= 8.0 and travel.get(s["id"], 0) > 6.0):
            pace.append({"shot": s["id"], "what": "long", "value": round(l, 2)})
    var, run_ = [], 0
    for s in sh:
        run_ = 0 if s["size"] in TIGHT else run_ + 1
        if run_ == 4: var.append({"shot": s["id"], "what": "no-tight"})
    if not any(s["size"] in ("detail", "pov", "ots") for s in sh): var.append({"shot": "-", "what": "no-detail"})
    if not any(s["size"] == "wide" for s in sh): var.append({"shot": "-", "what": "no-wide"})
    for a, b, c in zip(sh, sh[1:], sh[2:]):
        key = lambda s: (s["world"], s["size"], s.get("angle") or "eye")
        if key(a) == key(b) == key(c): var.append({"shot": c["id"], "what": "repeat"})
    sizes = {}
    for s in sh: sizes[s["size"]] = sizes.get(s["size"], 0) + 1
    return ({"passed": not pace, "fails": pace, "lengths": [round(x, 2) for x in L]},
            {"passed": not var, "fails": var, "sizes": sizes})


def _rgb(h):
    h = (h or "#888888").lstrip("#")
    return [int(h[i:i + 2], 16) for i in (0, 2, 4)] if len(h) == 6 else [136, 136, 136]


def design_checks(spec):
    cast = {k: v for k, v in (spec.get("cast") or {}).items() if isinstance(v, dict)}
    fails, ids = [], list(cast)
    for i, a in enumerate(ids):
        for b in ids[i + 1:]:
            A, B = cast[a], cast[b]
            same = lambda k, d=None: (A.get(k) or d) == (B.get(k) or d)
            if same("hat", "none") and same("outfit", "shirt") and same("build", "normal") and same("facial", "none") and same("glasses", False):
                close = math.dist(_rgb(A.get("color")), _rgb(B.get("color"))) < 70
                if close or (same("hair", "short") and same("hairColor")):
                    fails.append({"shot": "-", "what": "lookalike", "value": f"{a}/{b}"})
    if len(cast) >= 2 and not any(c.get("signature") for c in cast.values()):
        fails.append({"shot": "-", "what": "no-signature"})
    boards = set()
    for p in [*((spec.get("worlds") or {}).values()), *spec.get("shots", [])]:
        for pr in (p.get("props") or []):
            if pr.get("type") in ("board", "banner") and pr.get("text"):
                boards.add(json.dumps(pr.get("text")))
    if len(boards) > 2:
        fails.append({"shot": "-", "what": "wall-text", "value": len(boards)})
    return {"passed": not fails, "fails": fails}


def drama_checks(proj, spec):
    """If One Day only (references/director.md): the story is played, not told."""
    if spec.get("series") != "what-if":
        return None
    script = re.sub(r"\[\[[^\]]*\]\]", " ", spec.get("script") or "")
    said = re.findall(r"\{\{[^:{}]+:(.+?)\}\}", script, re.S)
    total = len(re.sub(r"\{\{[^:{}]+:|\}\}", " ", script).split())
    share = sum(len(x.split()) for x in said) / total if total else 0
    fails = []
    if share < 0.30: fails.append({"shot": "-", "what": "little-dialogue", "value": f"{share:.0%}"})
    if len(said) < 8: fails.append({"shot": "-", "what": "few-lines", "value": len(said)})
    if not re.search(r"\[\[\s*hold\s", spec.get("script") or ""): fails.append({"shot": "-", "what": "no-silence"})
    f = proj / "build" / "board.json"
    if f.exists():
        run_, last = 0, None
        for s in json.loads(f.read_text(encoding="utf-8"))["shots"]:
            run_ = run_ + 1 if s["size"] == last else 1
            last = s["size"]
            if run_ == 4: fails.append({"shot": s["id"], "what": "same-size-run", "value": last})
    return {"passed": not fails, "fails": fails}


ASK_RE = re.compile(r"what would you do|you would do|bạn sẽ làm gì|bạn sẽ chọn|các bạn chọn|ban se lam gi", re.I)
CLIFF_RE = re.compile(r"to be continued|part (two|2)|next time|more (soon|to come)|stay tuned|coming soon|phần (hai|2|tiếp)|tập sau|còn tiếp|hẹn (gặp )?(lại )?(tập|phần)|to find out", re.I)


def ending_issues(script, series=None):
    """A script must close its story (references/story-formula.md 'Endings'). Returns [(what, value)].

    open-question - the last line before the closing question card is a question (or ends in '...'), so nothing is answered
    cliffhanger   - 'part two', 'to be continued', 'next time' ... (an episode stands alone)
    no-ending     - the last beat is a bare fragment of under 3 words with no sentence before it in the same beat
    The If One Day question to the viewer ([[ASK]] beat, 'what would you do') is allowed, but only AFTER a closed story."""
    text = script or ""
    beats = [b.strip() for b in re.split(r"\[\[\s*(?!hold)[^\]]+\]\]", re.sub(r"\[\[\s*hold[^\]]*\]\]", " ", text)) if b.strip()]
    if not beats:
        return []
    out = []
    cliff = CLIFF_RE.search(re.sub(r"\{\{[^:{}]+:|\}\}", " ", " ".join(beats[-3:])))
    while beats and ASK_RE.search(beats[-1]):
        beats.pop()   # the closing question to the viewer belongs to the card, not to the story
    if not beats:
        return [("no-ending", "only the closing question")]
    last = re.sub(r"\{\{[^:{}]+:|\}\}", " ", beats[-1]).strip()
    tail_txt = re.sub(r"\s+", " ", last)
    if re.search(r"(\?|\.{3}|…)[\"'”’)\s]*$", tail_txt):
        out.append(("open-question", tail_txt[-60:]))
    if cliff:
        out.append(("cliffhanger", cliff.group(0)))
    if len(tail_txt.split()) < 3 and len(beats) < 2:
        out.append(("no-ending", tail_txt))
    return out


def ending_checks(spec):
    fails = [{"shot": "-", "what": w, "value": v} for w, v in ending_issues(spec.get("script"), spec.get("series"))]
    return {"passed": not fails, "fails": fails}


def run(proj):
    proj = pathlib.Path(proj)
    spec = json.loads((proj / "spec.json").read_text(encoding="utf-8-sig"))
    cam, frm = camera_checks(proj, spec), framing_checks(proj)
    pace, var = pace_variety(proj)
    des = design_checks(spec)
    drama = drama_checks(proj, spec)
    ending = ending_checks(spec)
    res = {"passed": all(x is None or x["passed"] for x in (cam, frm, pace, var, des, drama, ending)), "camera": cam, "framing": frm, "pace": pace, "variety": var, "design": des, "drama": drama, "ending": ending}
    (proj / "build").mkdir(exist_ok=True)
    (proj / "build" / "checks.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    if cam:
        print(f"camera: {'PASS' if cam['passed'] else 'FAIL'} ({cam['frames']} frames)")
        for x in cam["fails"]:
            print(f"  shot {x['shot']} t {x['t']}: {x['what']} {x['value']}{' ' + x.get('unit', '') if x.get('unit') else ''}")
    else:
        print("camera: no build/camera.json (render shots or `render.mjs <proj> camera` first)")
    if frm:
        print(f"framing: {'PASS' if frm['passed'] else 'FAIL'}")
        for x in frm["issues"]:
            print(f"  shot {x['shot']} t {x['t']}: {x['who']} {x['what']}")
    for name, x in (("pace", pace), ("variety", var), ("design", des), ("drama", drama), ("ending", ending)):
        if x:
            print(f"{name}: {'PASS' if x['passed'] else 'FAIL'}" + (f"  sizes {x['sizes']}" if name == "variety" else ""))
            for y in x["fails"]:
                print(f"  shot {y['shot']}: {y['what']}" + (f" {y['value']}" if "value" in y else ""))
    return res


if __name__ == "__main__":
    run(sys.argv[1])
