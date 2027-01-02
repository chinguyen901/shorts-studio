#!/usr/bin/env python3
"""One command from spec.json to a finished Short.

  python build.py <project>                 # voice -> render -> audio -> captions -> final.mp4
  python build.py <project> --board         # voice timing + board (one frame per shot) + framing checks: run before rendering
  python build.py <project> --stills        # voice timing + one still per shot (quick look before a full render)
  python build.py <project> --stills 1.2,5  # stills at chosen seconds
  python build.py <project> --voice kokoro  # quick draft voice (default is Chatterbox; also: --voice elevenlabs)
  python build.py <project> --skip-voice    # reuse build/voice.wav (after editing only visuals)
  python build.py <project> --shot C        # re-render one shot, then re-assemble
  python build.py <project> --lang en|vi    # only one language (default: both; the Vietnamese one needs spec "vi", scripts/bilingual.py)

Every finished script gives two videos: final_en.mp4 (English voice, US channel) and final_vi.mp4 (Vietnamese voice, VieNeu,
Vietnamese captions, Vietnamese channel). final.mp4 stays the English one.
"""
import argparse, json, pathlib, shutil, subprocess, sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "post"))
import util  # noqa: E402,F401  (adds winget ffmpeg / ~/.local/bin to PATH when the shell started before they were installed)

def run(cmd, **kw):
    print("$", " ".join(map(str, cmd)), flush=True)
    subprocess.run(list(map(str, cmd)), check=True, **kw)

def ts(x): h = int(x // 3600); m = int(x % 3600 // 60); return f"{h}:{m:02d}:{x % 60:05.2f}"

CARD_KINDS = ("hook", "question")

def card_times(proj, spec):
    """spec "cards" -> [(kind, text, start, end)]. "from"/"to" are shot marks (build/timing.json) or seconds;
    without "to" a card stays until the video ends (references/spec.md)."""
    cards = spec.get("cards") or []
    if not cards: return []
    tm = json.loads((proj / "build/timing.json").read_text(encoding="utf-8"))
    marks, end = tm.get("shots") or {}, tm["duration"] + spec.get("tail", 1.0)
    def at(v):
        if isinstance(v, (int, float)): return float(v)
        if v in marks: return float(marks[v])
        sys.exit(f'spec.json cards: "{v}" is not a shot mark of the script ({", ".join(marks) or "none"})')
    out = []
    for c in cards:
        kind, text = c.get("kind"), str(c.get("text") or "").strip()
        if kind not in CARD_KINDS or not text or "from" not in c:
            sys.exit(f'spec.json cards: each needs "kind" ({" | ".join(CARD_KINDS)}), "text" and "from": {c}')
        t0 = at(c["from"]); t1 = at(c["to"]) if "to" in c else end
        if t1 <= t0: sys.exit(f'spec.json cards: "{text}" ends at {t1:.2f} s, before it starts ({t0:.2f} s)')
        out.append((kind, text, t0, t1))
    return out

def wrap(text, chars):
    lines = [""]
    for w in text.split():
        if lines[-1] and len(lines[-1]) + 1 + len(w) > chars: lines.append(w)
        else: lines[-1] = (lines[-1] + " " + w).strip()
    return "\\N".join(lines)

def card_events(cards, W, H):
    """ASS lines for the title over the first pictures and the closing question over a dimmed last shot."""
    u, out = W / 1080, []
    for kind, text, t0, t1 in cards:
        span, txt = f"{ts(t0)},{ts(t1)}", wrap(text.upper().replace("{", "(").replace("}", ")"), 11)
        pop = "\\fscx60\\fscy60\\t(0,160,\\fscx108\\fscy108)\\t(160,260,\\fscx100\\fscy100)"
        if kind == "question":   # the whole picture dims, the words sit under the face (the Subscribe badge is laid on later)
            box = f"m 0 0 l {W} 0 {W} {H} 0 {H}"
            out.append(f"Dialogue: 1,{span},Card,,0,0,0,,{{\\an7\\pos(0,0)\\bord0\\shad0\\c&H000000&\\1a&H90&\\fad(250,0)\\p1}}{box}")
            out.append(f"Dialogue: 2,{span},Card,,0,0,0,,{{\\pos({W // 2},{int(H * 0.70)})\\fs{int(150 * u)}{pop}}}{txt}")
        else:
            out.append(f"Dialogue: 2,{span},Card,,0,0,0,,{{\\pos({W // 2},{int(H * 0.15)})\\fs{int(120 * u)}\\c&H0035C8F5&\\fad(0,200){pop}}}{txt}")
    return out

def sentence_captions(proj, spec, cards, words, c):
    W, H = spec.get("size", [1080, 1920])
    sents, cur = [], []
    for w in words:
        cur.append(w)
        if w["w"][-1] in ".?!…" or w["w"].endswith(('."', '?"', '!"')): sents.append(cur); cur = []
    if cur: sents.append(cur)
    size = int(c.get("size", 84) * W / 1080); y = int(H * c.get("y", 0.13)); font = c.get("font", "Cormorant Garamond Medium")
    hdr = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,{font},{size},&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,{-1 if c.get('bold') else 0},0,0,0,100,100,1,0,1,{c.get('outline', 2)},{c.get('shadow', 3)},5,60,60,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = []
    for j, sn in enumerate(sents):
        t0 = sn[0]["s"]; t1 = sents[j + 1][0]["s"] if j + 1 < len(sents) else sn[-1]["e"] + 1.2
        t1 = min(t1, sn[-1]["e"] + float(c.get("linger", 1.6)))
        txt = " ".join(w["w"] for w in sn).replace("{", "(").replace("}", ")")
        if len(txt) > 20 and " " in txt:   # two balanced lines
            mid = len(txt) / 2; cut = min((i for i, ch in enumerate(txt) if ch == " "), key=lambda i: abs(i - mid)); txt = txt[:cut] + "\\N" + txt[cut + 1:]
        lines.append(f"Dialogue: 0,{ts(t0)},{ts(t1)},Cap,,0,0,0,,{{\\pos({W // 2},{y})\\fad(180,220)}}{txt}")
    lines += card_events(cards, W, H)
    p = proj / "build/captions.ass"; p.write_text(hdr + "\n".join(lines) + "\n", encoding="utf-8"); return p


def captions(proj, spec):
    c = spec.get("captions", {})
    on, cards = c.get("enabled", True) is not False, card_times(proj, spec)
    if not on and not cards: return None
    W, H = spec.get("size", [1080, 1920])
    words = json.loads((proj / "build/words.json").read_text())["words"] if on else []
    groups, i, maxw = [], 0, c.get("max_words", 2)
    while i < len(words):  # 1-2 words per caption; never join across a sentence end
        g = [words[i]]
        while len(g) < maxw and i + len(g) < len(words) and g[-1]["w"][-1] not in ",.?!;:" and words[i + len(g)].get("who") == g[0].get("who") and len(" ".join(x["w"] for x in g)) + len(words[i + len(g)]["w"]) <= c.get("max_chars", 12) and len(words[i + len(g)]["w"].strip(",.?!")) <= 4:
            g.append(words[i + len(g)])
        who = g[0].get("who"); txt = " ".join(x["w"] for x in g)
        if who:  # dialogue: open the quote on the line's first word, close it on its last
            if i == 0 or words[i - 1].get("who") != who: txt = "\u201c" + txt
            if i + len(g) >= len(words) or words[i + len(g)].get("who") != who: txt += "\u201d"
        groups.append({"w": txt, "s": g[0]["s"], "e": g[-1]["e"], "who": who}); i += len(g)
    if c.get("mode") == "sentence":   # Try to Best format B: one thin serif sentence at a time, high in the frame, no word-by-word captions
        return sentence_captions(proj, spec, cards, words, c)
    vi = spec.get("lang") == "vi"   # Poppins and Archivo Black have no Vietnamese letters: Be Vietnam Pro does
    font, size, y = c.get("font", "Be Vietnam Pro" if vi else "Poppins"), c.get("size", 150), int(H * c.get("y", 0.70))
    card_style = (f"Style: Card,{'Be Vietnam Pro Black' if vi else 'Archivo Black'},{int(150 * W / 1080)},&H00FFFFFF,&H00FFFFFF,&H00101014,&H80000000,0,0,0,0,100,100,0,0,1,"
                  f"{int(12 * W / 1080)},6,5,60,60,0,1\n") if cards else ""
    hdr = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,{font},{size},&H00FFFFFF,&H00FFFFFF,&H00101014,&H80000000,-1,0,0,0,100,100,0,0,1,{c.get('outline', 12)},4,5,60,60,0,1
{card_style}
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    hl = c.get("highlight")  # optional {"words": ["zero","1944"], "color": "&H0035C8F5"}
    cast = spec.get("cast") or {}
    def line_col(who):  # dialogue caption colour: cast.<who>.caption ("#RRGGBB"), default warm yellow
        h = ((cast.get(who) or {}).get("caption") or "#FFE680").lstrip("#")
        return f"\\c&H00{h[4:6]}{h[2:4]}{h[0:2]}&"
    lines = []
    asked = [(t0, t1) for kind, _, t0, t1 in cards if kind == "question"]   # no word captions under the closing question
    for j, g in enumerate(groups):
        end = min(groups[j + 1]["s"] if j + 1 < len(groups) else g["e"] + 0.5, g["e"] + 0.35)
        if any(g["s"] < t1 and end > t0 + 0.05 for t0, t1 in asked): continue
        txt = g["w"].replace("{", "(").replace("}", ")")
        col = line_col(g["who"]) if g.get("who") else f"\\c{hl['color']}" if hl and any(w.strip(",.?!").lower() in [x.lower() for x in hl["words"]] for w in g["w"].split()) else ""
        lines.append(f"Dialogue: 0,{ts(g['s'])},{ts(end)},Cap,,0,0,0,,{{\\pos({W // 2},{y})\\fscx82\\fscy82\\t(0,90,\\fscx100\\fscy100){col}}}{txt}")
    lines += card_events(cards, W, H)
    p = proj / "build/captions.ass"; p.write_text(hdr + "\n".join(lines) + "\n", encoding="utf-8"); return p

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("project"); ap.add_argument("--stills", nargs="?", const="auto"); ap.add_argument("--voice"); ap.add_argument("--board", action="store_true")
    ap.add_argument("--skip-voice", action="store_true"); ap.add_argument("--shot"); ap.add_argument("--software-gl", action="store_true")
    ap.add_argument("--lang", choices=("en", "vi", "both"), default="both"); ap.add_argument("--reuse-from"); ap.add_argument("--no-checks", action="store_true")
    a = ap.parse_args()
    proj = pathlib.Path(a.project).resolve(); (proj / "build").mkdir(exist_ok=True)
    spec = json.loads((proj / "spec.json").read_text(encoding="utf-8"))
    env = dict(**__import__("os").environ);
    if a.software_gl: env["SOFTWARE_GL"] = "1"
    bilingual_run = a.lang != "en" and isinstance(spec.get("vi"), dict) and spec.get("lang") != "vi"   # the project itself is English and has a "vi" block
    if bilingual_run and not (a.shot or a.stills or a.board): (proj / "final_vi.mp4").unlink(missing_ok=True)   # never keep an old Vietnamese video next to a new English one
    if a.lang == "vi" and bilingual_run: build_vi(proj, a); return
    if bilingual_run is False and a.lang == "vi" and spec.get("lang") != "vi": sys.exit('--lang vi needs a "vi" block in spec.json (scripts/bilingual.py)')
    if not a.skip_voice and not (a.shot and (proj / "build/voice.wav").exists()):
        run([sys.executable, HERE / "tts.py", proj] + ([a.voice] if a.voice else []))
    if (proj / "build/timing.json").exists(): card_times(proj, spec)   # a wrong mark stops here, before a long render
    if a.board:
        run(["node", HERE / "render.mjs", proj, "board"], env=env)
        run(["node", HERE / "render.mjs", proj, "camera"], env=env)
        run([sys.executable, HERE / "checks.py", proj])
        print("board in", proj / "stills" / "board.jpg"); return
    if a.stills:
        run(["node", HERE / "render.mjs", proj, "stills"] + ([] if a.stills == "auto" else [a.stills]), env=env)
        print("stills in", proj / "stills"); return
    if not reuse_shots(proj, a.reuse_from):
        run(["node", HERE / "render.mjs", proj, "shots"] + ([a.shot] if a.shot else []), env=env)
        shots = json.loads((proj / "build/shots.json").read_text())
        (proj / "build/list.txt").write_text("".join(f"file 'shots/{s['id']}.mp4'\n" for s in shots))
        run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", proj / "build/list.txt", "-c", "copy", proj / "build/video.mp4"])
    run([sys.executable, HERE / "audio.py", proj])
    cap = captions(proj, spec)
    fonts = sorted((HERE.parent / "engine/assets/fonts").glob("*.ttf"))
    if cap and fonts:  # bundled Poppins etc.: copied next to the captions so ffmpeg finds them without a system install
        fd = proj / "build/fonts"; fd.mkdir(exist_ok=True)
        for f in fonts: shutil.copy2(f, fd / f.name)
    vf = ["-vf", f"subtitles={cap.name}" + (":fontsdir=fonts" if fonts else "")] if cap else []
    out = proj / (spec.get("output", "final") + ".mp4"); tmp = out.with_suffix(".part.mp4")
    run(["ffmpeg", "-y", "-v", "error", "-i", "video.mp4", "-i", "mix.wav", "-map", "0:v", "-map", "1:a", *vf,
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p",
         "-af", "loudnorm=I=-14:TP=-1.0:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", tmp], cwd=proj / "build")
    if spec.get("endcard") is False:
        tmp.replace(out)
    else:  # animated Subscribe corner badge (scripts/post/finish.py)
        sys.path.insert(0, str(HERE / "post"))
        from finish import finish
        finish(proj, video=tmp, music=False, dest=out)
        tmp.unlink(missing_ok=True)
    try:  # contact sheet (one frame per second) for review, shown in the dashboard
        sys.path.insert(0, str(HERE / "post"))
        from review import sheet
        sheet(out, proj / "sheet.jpg")
    except Exception as e:
        print("sheet skipped:", e)
    try:  # framing board + camera/framing checks -> stills/board.jpg, build/checks.json (shown in the dashboard)
        if not a.shot and not a.no_checks:
            run(["node", HERE / "render.mjs", proj, "board"], env=env)
            run([sys.executable, HERE / "checks.py", proj])
    except Exception as e:
        print("checks skipped:", e)
    print("done:", out)
    shutil.copy2(out, proj / "final_en.mp4") if spec.get("lang") != "vi" else None   # the English video, named for the US channel
    if bilingual_run and not a.shot and not a.stills and not a.board: build_vi(proj, a)

def reuse_shots(proj, src):
    """Vietnamese build of a series without narration whose shots do not change: take the English shots and video as they are
    (same spec apart from the words, same timing) instead of rendering the 3D scene a second time."""
    if not src: return False
    src = pathlib.Path(src)
    try:
        a = json.loads((src / "build/timing.json").read_text()); b = json.loads((proj / "build/timing.json").read_text())
        ok = a.get("duration") == b.get("duration") and a.get("shots") == b.get("shots") and (src / "build/video.mp4").exists() and (src / "build/shots.json").exists()
    except (OSError, ValueError): ok = False
    if not ok: print("English shots cannot be reused: rendering the shots again"); return False
    shutil.copy2(src / "build/video.mp4", proj / "build/video.mp4"); shutil.copy2(src / "build/shots.json", proj / "build/shots.json")
    print("Vietnamese video: English shots reused (only the words change)"); return True

def build_vi(proj, a):
    """After the English video: the Vietnamese one from the same spec (scripts/bilingual.py), into <project>/final_vi.mp4."""
    import bilingual
    d, reuse = bilingual.prepare(proj)
    if d is None:
        print(f"Vietnamese video skipped: {reuse}"); (proj / "final_vi.skipped.txt").write_text(str(reuse), encoding="utf-8"); return None
    (proj / "final_vi.skipped.txt").unlink(missing_ok=True)
    cmd = [sys.executable, HERE / "build.py", d, "--lang", "vi", "--no-checks"]
    if reuse is True and (proj / "build/video.mp4").exists(): cmd += ["--reuse-from", proj]   # else the shots are rendered again (new voice timing or texts inside the scene)
    sv = json.loads((d / "spec.json").read_text(encoding="utf-8")); key = json.dumps([sv.get("script"), sv.get("voice"), sv.get("cast")], sort_keys=True, ensure_ascii=False)
    kf = d / "build/voice_key.json"
    if a.skip_voice and (d / "build/voice.wav").exists() and kf.exists() and kf.read_text(encoding="utf-8") == key: cmd.append("--skip-voice")   # same Vietnamese words and voice: reuse
    if a.software_gl: cmd.append("--software-gl")
    run(cmd)
    (d / "build").mkdir(exist_ok=True); kf.write_text(key, encoding="utf-8")
    out = d / "final_vi.mp4"
    if out.exists():
        shutil.copy2(out, proj / "final_vi.mp4")
        try:
            sys.path.insert(0, str(HERE / "post")); from review import sheet; sheet(proj / "final_vi.mp4", proj / "sheet_vi.jpg")
        except Exception as e: print("sheet skipped:", e)
        print("done:", proj / "final_vi.mp4")
    return out

if __name__ == "__main__":
    main()
