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
"""
import json, math, pathlib, sys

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


def run(proj):
    proj = pathlib.Path(proj)
    spec = json.loads((proj / "spec.json").read_text(encoding="utf-8-sig"))
    cam, frm = camera_checks(proj, spec), framing_checks(proj)
    res = {"passed": all(x is None or x["passed"] for x in (cam, frm)), "camera": cam, "framing": frm}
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
    return res


if __name__ == "__main__":
    run(sys.argv[1])
