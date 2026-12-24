#!/usr/bin/env python3
"""Learn from a successful Short: measure it, then score one of our videos against it.

  python analyze.py <video.mp4> [--name riskclip]      # -> <samples>/<name>/profile.json, sheet.jpg, profile.md
  python analyze.py --compare <project> <name>          # -> <project>/build/compare.json + compare.md
  python analyze.py --list                              # the samples measured so far

What is measured (all from the file, no upload anywhere):
  cuts      colour + layout change between frames 0.1 s apart (whips and blurs count once) -> shots
  pace      first shot, average of the shots in the first 5 s, cuts in the first 5 s, mean / median / longest shot,
            how even the cuts are (coefficient of variation), cuts per minute
  light     brightness (mean luma) and contrast (luma spread) per shot, the same measure the board uses;
            share of dark shots (< 0.2) and flat shots (spread < 0.11)
  sound     integrated loudness (EBU R128, LUFS)
  speech    words, words a minute and the opening line, from faster-whisper (skip with --no-speech)
  sheet     sheet.jpg: one frame from every shot, numbered, for Claude to read sizes, angles and set density

profile.md starts with the numbers; Claude adds what it sees on the sheet (shot sizes and angles, how the story is
built, how full the sets are) and may fill profile.json "seen": {"sizes": {"close": 9, "detail": 6, ...},
"angles": {...}} so --compare can score the shot mix too. Lessons worth keeping go to references/lessons.md.

Samples live in <data>/samples (data_dir in voice_paths.json, written by setup), else ~/MediaRiskStudio/samples;
--samples overrides.
"""
import argparse, datetime, json, os, re, statistics, subprocess, sys, tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "post"))
from util import ffmpeg  # noqa: E402  (also refreshes PATH)

SKILL = Path(__file__).resolve().parents[1]
DARK, FLAT = 0.2, 0.11          # same limits as the board (render.mjs)


def samples_dir(arg=None):
    if arg:
        return Path(arg).expanduser()
    if os.environ.get("MRS_SAMPLES"):
        return Path(os.environ["MRS_SAMPLES"]).expanduser()
    try:
        d = json.loads((SKILL / "voice_paths.json").read_text(encoding="utf-8-sig")).get("data_dir")
        if d:
            return Path(d) / "samples"
    except (OSError, ValueError):
        pass
    return Path(os.environ.get("MRS_HOME", Path.home() / "MediaRiskStudio")).expanduser() / "samples"


def ffprobe():
    exe = ffmpeg()
    p = Path(exe).with_name("ffprobe" + Path(exe).suffix)
    return str(p) if p.exists() else "ffprobe"


def probe(v):
    r = subprocess.run([ffprobe(), "-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height,r_frame_rate",
                        "-of", "json", str(v)], capture_output=True, text=True, check=True)
    j = json.loads(r.stdout)
    vs = next((s for s in j.get("streams", []) if s.get("codec_type") == "video"), {})
    num, _, den = (vs.get("r_frame_rate") or "30/1").partition("/")
    return {"duration": round(float(j["format"]["duration"]), 3), "width": vs.get("width"), "height": vs.get("height"),
            "fps": round(float(num) / float(den or 1), 2), "audio": any(s.get("codec_type") == "audio" for s in j.get("streams", []))}


def cuts(v, threshold=0.25, gap=0.3):
    """Cut times (seconds). Animated Shorts often cut with a whip or a blur that lasts a few frames and keep similar
    colours across shots, so a plain frame difference (ffmpeg scdet) misses most cuts. Here: colour histogram change +
    layout change between frames 0.1 s apart, a peak that is high in absolute terms (`threshold`) and 2.5x the local
    level around it; a whip counts as one cut."""
    import numpy as np
    fps = 30
    r = subprocess.run([ffmpeg(), "-v", "error", "-i", str(v), "-an", "-vf", f"fps={fps},scale=54:96,format=rgb24",
                        "-f", "rawvideo", "-"], capture_output=True, check=True)
    a = np.frombuffer(r.stdout, dtype=np.uint8).reshape(-1, 96, 54, 3)
    q = (a // 32).astype(np.int32)
    idx = q[..., 0] * 64 + q[..., 1] * 8 + q[..., 2]
    H = np.stack([np.bincount(f.ravel(), minlength=512) for f in idx]).astype(np.float32)
    H /= H.sum(1, keepdims=True)
    g = a.astype(np.float32).mean(3).reshape(len(a), 12, 8, 6, 9).mean((2, 4))
    lag = 3
    sc = 0.5 * np.abs(H[lag:] - H[:-lag]).sum(1) + np.abs(g[lag:] - g[:-lag]).mean((1, 2)) / 255
    out, i = [], 0
    while i < len(sc):
        around = np.concatenate([sc[max(0, i - 20):max(0, i - 6)], sc[i + 6:i + 20]])
        base = float(np.median(around)) if len(around) else 0.0
        if sc[i] > max(threshold, base * 2.5) and sc[i] == sc[max(0, i - 6):i + 7].max():
            t = round((i + lag / 2 + 0.5) / fps, 2)
            if t > 0.1 and (not out or t - out[-1] >= gap):
                out.append(t)
            i += 6
        else:
            i += 1
    return out


def lumas(v, fps=4):
    """[(t, mean, spread)] at `fps`, on a 54x96 thumbnail like the board."""
    import numpy as np
    r = subprocess.run([ffmpeg(), "-v", "error", "-i", str(v), "-an", "-vf", f"fps={fps},scale=54:96,format=rgb24",
                        "-f", "rawvideo", "-"], capture_output=True, check=True)
    a = np.frombuffer(r.stdout, dtype=np.uint8).reshape(-1, 96, 54, 3).astype(np.float32) / 255
    y = 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
    return [((i + 0.5) / fps, float(f.mean()), float(f.std())) for i, f in enumerate(y)]


def loudness(v):
    r = subprocess.run([ffmpeg(), "-hide_banner", "-nostats", "-i", str(v), "-vn", "-af", "ebur128", "-f", "null", "-"],
                       capture_output=True, text=True, errors="replace")
    m = re.findall(r"I:\s*(-?[\d.]+) LUFS", r.stderr)
    return float(m[-1]) if m else None


def speech(v, dur):
    """Transcript with faster-whisper (CPU int8 is fine for a 60 s Short). None if it is not installed."""
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        print("  (no faster-whisper: speech skipped)")
        return None
    with tempfile.TemporaryDirectory() as td:
        wav = Path(td) / "a.wav"
        subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(v), "-vn", "-ac", "1", "-ar", "16000", str(wav)], check=True)
        try:
            import truststore; truststore.inject_into_ssl()   # first use downloads the model; TLS proxies need the system store
        except ImportError:
            pass
        model = WhisperModel(os.environ.get("ANALYZE_WHISPER", "small"), device="cpu", compute_type="int8")   # multilingual
        import numpy as np, wave
        with wave.open(str(wav)) as w:   # hand over the samples: faster-whisper's own decoder breaks with some PyAV versions
            audio = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
        segs, info = model.transcribe(audio, word_timestamps=True, vad_filter=True)
        words = [{"w": w.word.strip(), "s": round(w.start, 2), "e": round(w.end, 2)} for s in segs for w in (s.words or [])]
    text = " ".join(w["w"] for w in words)
    first = re.split(r"(?<=[.?!])\s", text, maxsplit=1)[0] if text else ""
    talk = (words[-1]["e"] - words[0]["s"]) if words else 0
    return {"language": info.language, "words": len(words), "wpm": round(len(words) / talk * 60, 1) if talk > 1 else None,
            "first_word_at": words[0]["s"] if words else None, "hook": first, "transcript": text, "word_times": words}


def pace(lengths, starts):
    first5 = [l for s, l in zip(starts, lengths) if s < 5.0]
    mean = statistics.mean(lengths)
    return {"shots": len(lengths), "first": round(lengths[0], 2), "first5_avg": round(statistics.mean(first5), 2) if first5 else None,
            "cuts_first5": sum(1 for s in starts[1:] if s < 5.0), "mean": round(mean, 2), "median": round(statistics.median(lengths), 2),
            "longest": round(max(lengths), 2), "over5": sum(1 for l in lengths if l > 5.0),
            "cv": round(statistics.pstdev(lengths) / mean, 2) if mean else 0, "per_min": round(len(lengths) / sum(lengths) * 60, 1)}


def light(shots):
    if not shots:
        return {}
    return {"mean_luma": round(statistics.mean(s["luma"] for s in shots), 3), "mean_spread": round(statistics.mean(s["spread"] for s in shots), 3),
            "dark_share": round(sum(s["luma"] < DARK for s in shots) / len(shots), 2),
            "flat_share": round(sum(s["luma"] >= DARK and s["spread"] < FLAT for s in shots) / len(shots), 2)}


def sheet(v, shots, out, cols=6, w=180):
    """One frame per shot (a third of the way in), numbered with start time and length."""
    from PIL import Image, ImageDraw, ImageFont
    h = int(w * 16 / 9)
    rows = (len(shots) + cols - 1) // cols
    img = Image.new("RGB", (cols * (w + 6) + 6, rows * (h + 6) + 6), (18, 16, 24))
    d = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype(str(SKILL / "engine/assets/fonts/Poppins-Bold.ttf"), 18)
    except OSError:
        font = ImageFont.load_default()
    with tempfile.TemporaryDirectory() as td:
        for i, s in enumerate(shots):
            f = Path(td) / f"{i}.jpg"
            t = s["t0"] + (s["t1"] - s["t0"]) / 3
            subprocess.run([ffmpeg(), "-v", "error", "-y", "-ss", f"{t:.2f}", "-i", str(v), "-frames:v", "1",
                            "-vf", f"scale={w}:{h}:force_original_aspect_ratio=decrease,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2", str(f)])
            if not f.exists():
                continue
            x, y = 6 + (i % cols) * (w + 6), 6 + (i // cols) * (h + 6)
            img.paste(Image.open(f), (x, y))
            label = f"{i + 1}  {s['t0']:.1f}s  {s['t1'] - s['t0']:.1f}"
            d.rectangle([x, y, x + w, y + 26], fill=(0, 0, 0))
            d.text((x + 6, y + 3), label, fill=(255, 255, 255), font=font)
    img.save(out, quality=88)


def analyze(video, name, root, threshold, do_speech):
    video = Path(video).resolve()
    out = root / name
    out.mkdir(parents=True, exist_ok=True)
    print(f"analyze {video.name} -> {out}")
    info = probe(video)
    cs = cuts(video, threshold)
    bounds = [0.0] + cs + [info["duration"]]
    lm = lumas(video)
    shots = []
    for i, (a, b) in enumerate(zip(bounds, bounds[1:])):
        f = [x for x in lm if a <= x[0] < b] or [min(lm, key=lambda x: abs(x[0] - (a + b) / 2))]
        shots.append({"i": i + 1, "t0": round(a, 3), "t1": round(b, 3), "len": round(b - a, 3),
                      "luma": round(statistics.mean(x[1] for x in f), 3), "spread": round(statistics.mean(x[2] for x in f), 3)})
    prof = {"name": name, "source": str(video), "measured": datetime.date.today().isoformat(), **info,
            "pace": pace([s["len"] for s in shots], [s["t0"] for s in shots]), "light": light(shots),
            "audio": {"lufs": loudness(video) if info["audio"] else None}, "shots": shots}
    if do_speech and info["audio"]:
        sp = speech(video, info["duration"])
        if sp:
            (out / "words.json").write_text(json.dumps(sp.pop("word_times"), ensure_ascii=False), encoding="utf-8")
            prof["speech"] = sp
    old = out / "profile.json"
    if old.exists():                          # keep what Claude added by eye
        try:
            seen = json.loads(old.read_text(encoding="utf-8")).get("seen")
            if seen:
                prof["seen"] = seen
        except ValueError:
            pass
    old.write_text(json.dumps(prof, ensure_ascii=False, indent=1), encoding="utf-8")
    sheet(video, shots, out / "sheet.jpg")
    md = out / "profile.md"   # the numbers are rewritten on every run; Claude's own section is kept
    seen_md = "## Seen on the sheet (Claude)\n\n_Shot sizes and angles, how the story is built, how full the sets are, where the words " \
              "sit, night scenes. Fill `seen` in profile.json too._\n"
    if md.exists():
        old_md = md.read_text(encoding="utf-8")
        if "## Seen on the sheet (Claude)" in old_md:
            seen_md = old_md[old_md.index("## Seen on the sheet (Claude)"):]
    md.write_text(summary_md(prof) + "\n" + seen_md, encoding="utf-8")
    print(summary_md(prof))
    print(f"sheet: {out / 'sheet.jpg'}")
    return prof


def summary_md(p):
    pc, li, sp = p["pace"], p.get("light", {}), p.get("speech") or {}
    lines = [f"# {p['name']}", "", f"{p['duration']:.1f} s, {p['width']}x{p['height']}, {p['fps']} fps. Measured {p['measured']}.", "",
             f"- **Cuts:** {pc['shots']} shots, {pc['per_min']} a minute. First shot {pc['first']} s; first 5 s: {pc['cuts_first5']} cuts, "
             f"average {pc['first5_avg']} s. Mean {pc['mean']} s, median {pc['median']} s, longest {pc['longest']} s, "
             f"{pc['over5']} over 5 s, evenness (cv) {pc['cv']}.",
             f"- **Light:** mean brightness {li.get('mean_luma')}, contrast {li.get('mean_spread')}; dark shots {li.get('dark_share')}, "
             f"flat shots {li.get('flat_share')}.",
             f"- **Sound:** {p['audio'].get('lufs')} LUFS."]
    if sp:
        lines.append(f"- **Speech:** {sp.get('words')} words, {sp.get('wpm')} a minute, first word at {sp.get('first_word_at')} s.")
        lines.append(f"- **Opening line:** \"{sp.get('hook')}\"")
    return "\n".join(lines) + "\n"


# ---------------------------------------------------------------- compare
def ours(proj):
    """The same numbers for one of our projects: from the board (planned shots and sizes) and, if rendered, the video."""
    proj = Path(proj)
    b = json.loads((proj / "build/board.json").read_text(encoding="utf-8"))["shots"]
    lengths, starts = [max(0.0, s["t1"] - s["t0"]) for s in b], [s["t0"] for s in b]
    shots = [{"luma": s.get("luma", 0.4), "spread": s.get("spread", 0.2)} for s in b if s.get("luma") is not None]
    sizes = {}
    for s in b:
        sizes[s.get("size") or "?"] = sizes.get(s.get("size") or "?", 0) + 1
    r = {"pace": pace(lengths, starts), "light": light(shots), "sizes": sizes,
         "objects": round(statistics.mean(s["objects"] for s in b if s.get("objects") is not None), 1) if any(s.get("objects") is not None for s in b) else None}
    w = proj / "build/words.json"
    if w.exists():
        ws = json.loads(w.read_text(encoding="utf-8"))
        ws = ws.get("words", ws) if isinstance(ws, dict) else ws
        if ws:
            talk = ws[-1]["e"] - ws[0]["s"]
            r["wpm"] = round(len(ws) / talk * 60, 1) if talk > 1 else None
    st = proj / "story.json"
    if st.exists():
        try:
            j = json.loads(st.read_text(encoding="utf-8"))
            r["story"] = {"total": j.get("total"), "reveal_at": j.get("reveal_at"), "hook_type": j.get("hook_type")}
        except ValueError:
            pass
    spec = json.loads((proj / "spec.json").read_text(encoding="utf-8"))
    final = proj / (spec.get("output", "final") + ".mp4")
    if final.exists():
        r["lufs"] = loudness(final)
    return r


def tight_share(sizes):
    n = sum(sizes.values())
    return round(sum(v for k, v in sizes.items() if k in ("close", "detail", "pov", "ots")) / n, 2) if n else None


def compare(proj, name, root):
    sp = root / name / "profile.json"
    if not sp.exists():
        sys.exit(f"no sample {name}: run analyze.py <video> --name {name} first ({sp})")
    S = json.loads(sp.read_text(encoding="utf-8"))
    O = ours(proj)
    rows = []

    def row(label, o, s, better, tol):
        """better: 'low' / 'high' / 'near'; tol: how far is still fine (absolute)."""
        if o is None or s is None:
            v = "–"
        elif better == "near":
            v = "ok" if abs(o - s) <= tol else ("higher" if o > s else "lower")
        elif better == "low":
            v = "ok" if o <= s + tol else "too high"
        else:
            v = "ok" if o >= s - tol else "too low"
        rows.append({"metric": label, "ours": o, "sample": s, "verdict": v})

    op, sp_ = O["pace"], S["pace"]
    row("first shot (s)", op["first"], sp_["first"], "low", 0.3)
    row("avg shot, first 5 s (s)", op["first5_avg"], sp_["first5_avg"], "low", 0.3)
    row("cuts in first 5 s", op["cuts_first5"], sp_["cuts_first5"], "high", 1)
    row("mean shot (s)", op["mean"], sp_["mean"], "near", 0.5)
    row("longest shot (s)", op["longest"], sp_["longest"], "low", 1.0)
    row("cuts a minute", op["per_min"], sp_["per_min"], "near", 6)
    row("evenness (cv; higher = more varied)", op["cv"], sp_["cv"], "high", 0.1)
    ol, sl = O.get("light", {}), S.get("light", {})
    row("brightness", ol.get("mean_luma"), sl.get("mean_luma"), "near", 0.08)
    row("contrast", ol.get("mean_spread"), sl.get("mean_spread"), "high", 0.03)
    row("dark shots (share)", ol.get("dark_share"), sl.get("dark_share"), "low", 0.05)
    row("words a minute", O.get("wpm"), (S.get("speech") or {}).get("wpm"), "near", 15)
    row("loudness (LUFS)", O.get("lufs"), S["audio"].get("lufs"), "near", 1.5)
    seen = (S.get("seen") or {}).get("sizes")
    row("tight shots (close/detail/pov/ots share)", tight_share(O["sizes"]), tight_share(seen) if seen else None, "high", 0.1)
    res = {"project": str(Path(proj).resolve()), "sample": name, "made": datetime.date.today().isoformat(), "rows": rows,
           "ours": O, "story": O.get("story")}
    out = Path(proj) / "build"
    (out / "compare.json").write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
    md = [f"# {Path(proj).name} vs {name}", "", "| metric | ours | sample | |", "|---|---|---|---|"]
    md += [f"| {r['metric']} | {r['ours'] if r['ours'] is not None else '–'} | {r['sample'] if r['sample'] is not None else '–'} | {r['verdict']} |" for r in rows]
    if O.get("story"):
        md += ["", f"Story score {O['story'].get('total')}/25, answer at {O['story'].get('reveal_at')}, hook {O['story'].get('hook_type')}."]
    md += ["", f"Shot sizes (ours): {O['sizes']}" + (f"; sample (seen): {seen}" if seen else "; sample sizes not filled in yet (profile.json \"seen\")."),
           f"Objects in view (ours, average): {O.get('objects')}."]
    (out / "compare.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print("\n".join(md))
    bad = [r for r in rows if r["verdict"] not in ("ok", "–")]
    print(f"\n{len(bad)} of {len(rows)} measures off the sample -> {out / 'compare.md'}")
    return res


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except AttributeError:
        pass
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("video", nargs="?")
    ap.add_argument("--name")
    ap.add_argument("--samples")
    ap.add_argument("--threshold", type=float, default=0.25, help="cut threshold 0..2 (lower = more cuts)")
    ap.add_argument("--no-speech", action="store_true")
    ap.add_argument("--compare", nargs=2, metavar=("PROJECT", "SAMPLE"))
    ap.add_argument("--list", action="store_true")
    a = ap.parse_args()
    root = samples_dir(a.samples)
    if a.list:
        for p in sorted(root.glob("*/profile.json")):
            j = json.loads(p.read_text(encoding="utf-8"))
            print(f"{j['name']:20s} {j['duration']:6.1f}s  {j['pace']['shots']:3d} shots  {p.parent}")
        return
    if a.compare:
        compare(a.compare[0], a.compare[1], root)
        return
    if not a.video:
        ap.error("give a video, --compare or --list")
    name = a.name or re.sub(r"[^a-z0-9_-]+", "-", Path(a.video).stem.lower()).strip("-")
    analyze(a.video, name, root, a.threshold, not a.no_speech)


if __name__ == "__main__":
    main()
