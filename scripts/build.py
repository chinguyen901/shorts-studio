#!/usr/bin/env python3
"""One command from spec.json to a finished Short.

  python build.py <project>                 # voice -> render -> audio -> captions -> final.mp4
  python build.py <project> --board         # voice timing + board (one frame per shot) + framing checks: run before rendering
  python build.py <project> --stills        # voice timing + one still per shot (quick look before a full render)
  python build.py <project> --stills 1.2,5  # stills at chosen seconds
  python build.py <project> --voice kokoro  # quick draft voice (default is Chatterbox; also: --voice elevenlabs)
  python build.py <project> --skip-voice    # reuse build/voice.wav (after editing only visuals)
  python build.py <project> --shot C        # re-render one shot, then re-assemble
"""
import argparse, json, pathlib, shutil, subprocess, sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "post"))
import util  # noqa: E402,F401  (adds winget ffmpeg / ~/.local/bin to PATH when the shell started before they were installed)

def run(cmd, **kw):
    print("$", " ".join(map(str, cmd)), flush=True)
    subprocess.run(list(map(str, cmd)), check=True, **kw)

def ts(x): h = int(x // 3600); m = int(x % 3600 // 60); return f"{h}:{m:02d}:{x % 60:05.2f}"

def captions(proj, spec):
    c = spec.get("captions", {})
    if c.get("enabled", True) is False: return None
    W, H = spec.get("size", [1080, 1920])
    words = json.loads((proj / "build/words.json").read_text())["words"]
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
    font, size, y = c.get("font", "Poppins"), c.get("size", 150), int(H * c.get("y", 0.70))
    hdr = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,{font},{size},&H00FFFFFF,&H00FFFFFF,&H00101014,&H80000000,-1,0,0,0,100,100,0,0,1,{c.get('outline', 12)},4,5,60,60,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    hl = c.get("highlight")  # optional {"words": ["zero","1944"], "color": "&H0035C8F5"}
    cast = spec.get("cast") or {}
    def line_col(who):  # dialogue caption colour: cast.<who>.caption ("#RRGGBB"), default warm yellow
        h = ((cast.get(who) or {}).get("caption") or "#FFE680").lstrip("#")
        return f"\\c&H00{h[4:6]}{h[2:4]}{h[0:2]}&"
    lines = []
    for j, g in enumerate(groups):
        end = min(groups[j + 1]["s"] if j + 1 < len(groups) else g["e"] + 0.5, g["e"] + 0.35)
        txt = g["w"].replace("{", "(").replace("}", ")")
        col = line_col(g["who"]) if g.get("who") else f"\\c{hl['color']}" if hl and any(w.strip(",.?!").lower() in [x.lower() for x in hl["words"]] for w in g["w"].split()) else ""
        lines.append(f"Dialogue: 0,{ts(g['s'])},{ts(end)},Cap,,0,0,0,,{{\\pos({W // 2},{y})\\fscx82\\fscy82\\t(0,90,\\fscx100\\fscy100){col}}}{txt}")
    p = proj / "build/captions.ass"; p.write_text(hdr + "\n".join(lines) + "\n", encoding="utf-8"); return p

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("project"); ap.add_argument("--stills", nargs="?", const="auto"); ap.add_argument("--voice"); ap.add_argument("--board", action="store_true")
    ap.add_argument("--skip-voice", action="store_true"); ap.add_argument("--shot"); ap.add_argument("--software-gl", action="store_true")
    a = ap.parse_args()
    proj = pathlib.Path(a.project).resolve(); (proj / "build").mkdir(exist_ok=True)
    spec = json.loads((proj / "spec.json").read_text(encoding="utf-8"))
    env = dict(**__import__("os").environ);
    if a.software_gl: env["SOFTWARE_GL"] = "1"
    if not a.skip_voice and not (a.shot and (proj / "build/voice.wav").exists()):
        run([sys.executable, HERE / "tts.py", proj] + ([a.voice] if a.voice else []))
    if a.board:
        run(["node", HERE / "render.mjs", proj, "board"], env=env)
        run(["node", HERE / "render.mjs", proj, "camera"], env=env)
        run([sys.executable, HERE / "checks.py", proj])
        print("board in", proj / "stills" / "board.jpg"); return
    if a.stills:
        run(["node", HERE / "render.mjs", proj, "stills"] + ([] if a.stills == "auto" else [a.stills]), env=env)
        print("stills in", proj / "stills"); return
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
        if not a.shot:
            run(["node", HERE / "render.mjs", proj, "board"], env=env)
            run([sys.executable, HERE / "checks.py", proj])
    except Exception as e:
        print("checks skipped:", e)
    print("done:", out)

if __name__ == "__main__":
    main()
