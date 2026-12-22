#!/usr/bin/env python3
"""Finish a rendered story: background music under the voice + animated Subscribe badge in the corner.

    python scripts/post/finish.py <project> [--quality draft|preview|final] [--video path.mp4]

In:  out/<quality>.mp4 (engine render: picture, voice, sound effects; its own music is switched off)
Out: out/<quality>.final.mp4, same length as the story: a small Subscribe badge (top-left, 3.6 s) plays over the last
     seconds while the video keeps running; music ducked under the narration; -14 LUFS, peak < -1 dBTP.

spec.json "music": {"mood": "documentary|epic|tense|curious|mystic|none", "volume_db": -18, "file": "music/x.mp3"}
  volume_db: music level under the narration, relative to the voice (default -18: clearly there, never in the way).
  Between sentences the music rises 5 dB, after the last word 9 dB. "file" (project-relative, or <skill>/assets/music/)
  replaces the generated score: only use tracks you have the rights to (YouTube Audio Library etc.).
Channel name / avatar for the badge: <skill>/channel.json. spec.json "endcard": false = no badge.
Called by scripts/build.py with --video (music=False: the studio engine mixes its own score).
"""
import argparse, json, pathlib, re, subprocess, sys, tempfile

import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
SKILL = HERE.parents[1]
sys.path.insert(0, str(HERE))
from util import ffmpeg  # noqa: E402  (also refreshes PATH)
import endcard  # noqa: E402
from music import score  # noqa: E402

SR = 48000


def probe(video):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                          "stream=width,height,r_frame_rate:format=duration", "-of", "json", str(video)],
                         capture_output=True, text=True, check=True).stdout
    j = json.loads(out)
    s = j["streams"][0]
    num, den = s["r_frame_rate"].split("/")
    return int(s["width"]), int(s["height"]), round(float(num) / float(den)), float(j["format"]["duration"])


def encode_args(w, fps):
    return ["-c:v", "libx264", "-preset", "fast", "-crf", "17" if w <= 540 else "14", "-r", str(fps),
            "-vf", "scale=out_color_matrix=bt709,format=yuv420p", "-colorspace", "bt709",
            "-color_primaries", "bt709", "-color_trc", "bt709"]


def read_audio(path, seconds=None):
    cmd = [ffmpeg(), "-v", "error", "-i", str(path), "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"]
    if seconds:
        cmd[3:3] = ["-stream_loop", "-1"]
        cmd[-1:-1] = ["-t", f"{seconds:.3f}"]
    a = np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, "<f4")
    return a.reshape(-1, 2).astype(np.float64)


def speech_mask(words, n):
    m = np.zeros(n)
    for w in words:
        i, j = int(max(0, w["s"] - 0.12) * SR), int((w["e"] + 0.3) * SR)
        m[i:min(n, j)] = 1
    # smooth: ~0.2 s attack/release
    k = int(0.2 * SR)
    c = np.cumsum(np.concatenate([[0], m]))
    sm = (c[np.minimum(np.arange(n) + k, n)] - c[np.maximum(np.arange(n) - k, 0)]) / (2 * k)
    return np.clip(sm * 1.6, 0, 1)


def loudnorm(wav, dest):
    """Two-pass linear loudnorm to -14 LUFS, true peak -1.5."""
    first = subprocess.run([ffmpeg(), "-hide_banner", "-i", str(wav), "-af",
                            "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"],
                           capture_output=True, text=True).stderr
    m = json.loads(re.findall(r"\{[^{}]+\}", first)[-1])
    af = ("loudnorm=I=-14:TP=-1.5:LRA=11:linear=true:"
          f"measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:"
          f"measured_thresh={m['input_thresh']}:offset={m['target_offset']}")
    subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(wav), "-af", af, "-ar", str(SR), str(dest)], check=True)
    return float(m["input_i"])


def music_track(spec, proj, seconds, end_at):
    m = spec.get("music") or {}
    mood = m.get("mood", "documentary")
    if m.get("file"):
        for base in (proj, SKILL / "assets" / "music", SKILL):
            p = base / m["file"]
            if p.exists():
                a = read_audio(p, seconds)
                fade = np.clip((len(a) - np.arange(len(a))) / (1.0 * SR), 0, 1)
                return a * fade[:, None], f"file {p.name}"
        print(f"music file {m['file']} not found: using the generated score")
    if mood == "none":
        return None, "none"
    legacy = {"playful": "curious"}
    return score(legacy.get(mood, mood), seconds, end_at).astype(np.float64), mood


def add_badge(video, w, h, fps, story, tmp, out):
    """Lay the Subscribe badge over the last endcard.LENGTH seconds (re-encodes the picture once)."""
    x, y, frames = endcard.overlay(w, h, fps)
    pngs = tmp / "badge"
    pngs.mkdir()
    for i, im in enumerate(frames):
        im.save(pngs / f"b{i:04d}.png", compress_level=1)
    t0 = max(0.0, story - len(frames) / fps)
    enc = encode_args(w, fps)
    vf = enc[enc.index("-vf") + 1]
    enc = enc[: enc.index("-vf")] + enc[enc.index("-vf") + 2:]
    fc = f"[1:v]setpts=PTS+{t0:.3f}/TB[b];[0:v][b]overlay={x}:{y}:eof_action=pass:format=auto,{vf}[v]"
    subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(video), "-framerate", str(fps), "-i", str(pngs / "b%04d.png"),
                    "-filter_complex", fc, "-map", "[v]", "-an", *enc, str(out)], check=True)
    return t0


def finish(proj, quality="draft", video=None, music=True, dest=None):
    proj = pathlib.Path(proj).resolve()
    video = pathlib.Path(video) if video else proj / "out" / f"{quality}.mp4"
    dest = pathlib.Path(dest) if dest else video.with_name(video.stem + ".final.mp4")
    spec = json.loads((proj / "spec.json").read_text(encoding="utf-8-sig")) if (proj / "spec.json").exists() else {}
    words_file = next((p for p in (proj / "words.json", proj / "build" / "words.json") if p.exists()), None)
    words = []
    if words_file:
        words = json.loads(words_file.read_text(encoding="utf-8-sig"))
        words = words["words"] if isinstance(words, dict) else words
        # ae / tts format {w, s, e}; cutout kit format {i, w, start, end}
        words = [{"w": x.get("w", ""), "s": float(x.get("s", x.get("start", 0))), "e": float(x.get("e", x.get("end", 0)))}
                 for x in words]
    w, h, fps, story = probe(video)
    badge = spec.get("endcard") is not False
    total = story
    n = int(round(total * SR))

    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        tmp = pathlib.Path(tmp)
        # 1. picture: Subscribe badge over the last seconds (or the story untouched)
        pic = tmp / "pic.mp4"
        if badge:
            t0 = add_badge(video, w, h, fps, story, tmp, pic)
        else:   # spec.json "endcard": false
            subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(video), "-an", "-c:v", "copy", str(pic)], check=True)

        # 2. sound: story audio + badge sounds + ducked music
        mixa = np.zeros((n, 2))
        sa = read_audio(video)[:n]
        mixa[: len(sa)] += sa
        story_rms = np.sqrt(np.mean(sa ** 2)) + 1e-9
        if badge:
            i0 = int(t0 * SR)
            seg = endcard.sounds().astype(np.float64)[: n - i0]
            mixa[i0:i0 + len(seg)] += (seg * story_rms * 1.3)[:, None]
        end_at = min(story, (words[-1]["e"] + 0.25) if words else story)
        mus, label = music_track(spec, proj, total, end_at) if music else (None, "kept from input")
        if mus is not None:
            mus = np.pad(mus, ((0, max(0, n - len(mus))), (0, 0)))[:n]
            vol = float((spec.get("music") or {}).get("volume_db", -18))
            mask = speech_mask(words, n) if words else np.ones(n)
            gain_db = vol + 5 * (1 - mask)
            ie = int(end_at * SR) if words else n
            gain_db[ie:] = vol + 9          # narration over: let the music close the video
            mus_rms = np.sqrt(np.mean(mus[: max(1, ie)] ** 2)) + 1e-9
            speech = sa
            if words:
                sm = speech_mask(words, len(sa))
                speech = sa[sm > 0.5] if np.any(sm > 0.5) else sa
            voice_rms = np.sqrt(np.mean(speech ** 2)) + 1e-9
            mixa += mus * (voice_rms / mus_rms) * (10 ** (gain_db / 20))[:, None]
        wav = tmp / "mix.wav"
        import soundfile as sf
        sf.write(wav, (mixa / max(1.0, np.abs(mixa).max() / 0.97)).astype(np.float32), SR, subtype="FLOAT")
        normed = tmp / "mix_norm.wav"
        loudnorm(wav, normed)
        # 3. mux
        subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(pic), "-i", str(normed), "-map", "0:v", "-map", "1:a",
                        "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", str(dest)],
                       check=True)
    print(f"finish: {dest.name} | {total:.2f}s | subscribe badge: {'last %.1fs' % endcard.LENGTH if badge else 'off'} | music: {label}")
    return dest


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("project")
    ap.add_argument("--quality", default="draft")
    ap.add_argument("--video")
    a = ap.parse_args()
    finish(a.project, a.quality, a.video)
