#!/usr/bin/env python3
"""Voice-over + word timings for a project.

Reads <project>/spec.json -> "script" (with [[SHOT]] markers) and "voice" settings.
Writes build/voice.wav, build/words.json (per-word start/end) and build/timing.json (shot start times).

Providers:
  chatterbox (default) - Resemble AI Chatterbox, MIT licence, offline, free for commercial use. Runs in its own
                         venv (~/.venvs/chatterbox, made by scripts/setup.ps1 / setup.sh; override with env
                         CHATTERBOX_PY). Word times from faster-whisper, aligned to the script words.
  elevenlabs           - needs env ELEVENLABS_API_KEY. Uses /with-timestamps, so captions are exact.
  kokoro               - free offline draft voice (pip install kokoro-onnx soundfile; model files in ~/.cache/kokoro).
"""
import base64, json, os, re, subprocess, sys, pathlib, io

MARK = re.compile(r"\[\[([A-Za-z0-9_\-]+)\]\]")
TAG = re.compile(r"\[[^\[\]]*\]")  # eleven v3 audio tags like [excited] - spoken as direction, not shown
SKILL = pathlib.Path(__file__).resolve().parent.parent


def local_paths():
    """<skill>/voice_paths.json, written by setup.ps1/setup.sh: where the voice venv and models live (e.g. on D:)."""
    try:
        return json.loads((SKILL / "voice_paths.json").read_text(encoding="utf-8-sig"))
    except (OSError, ValueError):
        return {}


def parse_script(script):
    """Return (clean_text_for_tts, markers{shot: word_index})."""
    markers, words_before, out = {}, 0, []
    pos = 0
    for m in MARK.finditer(script):
        chunk = script[pos:m.start()]
        out.append(chunk)
        words_before += len(TAG.sub(" ", chunk).split())
        markers[m.group(1)] = words_before
        pos = m.end()
    out.append(script[pos:])
    text = re.sub(r"\s+", " ", "".join(out)).strip()
    return text, markers


def words_from_alignment(al):
    chars, st, en = al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]
    words, cur, s0, e0, depth = [], "", None, None, 0
    for c, s, e in zip(chars, st, en):
        if c == "[": depth += 1
        if depth:
            if c == "]": depth -= 1
            continue
        if c.isspace():
            if cur: words.append({"w": cur, "s": s0, "e": e0}); cur = ""
            continue
        if not cur: s0 = s
        cur += c; e0 = e
    if cur: words.append({"w": cur, "s": s0, "e": e0})
    return words


# ---------------- ElevenLabs ----------------
def eleven(text, v, out_wav):
    import requests
    key = os.environ.get("ELEVENLABS_API_KEY")
    if not key:
        sys.exit("ELEVENLABS_API_KEY is not set. Put it in your shell profile or a .env file (never in spec.json).")
    base = v.get("base_url", "https://api.elevenlabs.io")
    H = {"xi-api-key": key, "Content-Type": "application/json"}
    voice = v.get("voice_id") or os.environ.get("ELEVENLABS_VOICE_ID")
    if not voice:
        name = (v.get("voice") or "Brian").lower()
        vs = requests.get(f"{base}/v1/voices", headers=H, timeout=60).json().get("voices", [])
        hit = [x for x in vs if x["name"].lower().startswith(name)]
        if not hit:
            sys.exit(f"Voice '{name}' not found. Available: " + ", ".join(x["name"] for x in vs))
        voice = hit[0]["voice_id"]
        print("voice:", hit[0]["name"], voice)
    models = [v.get("model", "eleven_v3")] + [m for m in ["eleven_multilingual_v2"] if m != v.get("model", "eleven_v3")]
    last = None
    for model in models:
        st = v.get("stability", 0.5 if model == "eleven_v3" else 0.4)
        if model == "eleven_v3":  # v3 accepts only Creative / Natural / Robust
            st = min([0.0, 0.5, 1.0], key=lambda x: abs(x - st))
        settings = {"stability": st, "similarity_boost": v.get("similarity", 0.8), "style": v.get("style", 0.35), "use_speaker_boost": True}
        if v.get("speed"): settings["speed"] = v["speed"]
        body = {"text": text, "model_id": model, "voice_settings": settings}
        if v.get("seed") is not None: body["seed"] = v["seed"]
        r = requests.post(f"{base}/v1/text-to-speech/{voice}/with-timestamps", params={"output_format": "mp3_44100_192"}, headers=H, json=body, timeout=300)
        if r.status_code == 200:
            d = r.json()
            mp3 = out_wav.with_suffix(".mp3"); mp3.write_bytes(base64.b64decode(d["audio_base64"]))
            subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(mp3), "-ac", "1", "-ar", "48000", str(out_wav)], check=True)
            print("elevenlabs model:", model)
            return words_from_alignment(d.get("alignment") or d["normalized_alignment"])
        last = f"{r.status_code}: {r.text[:300]}"
        print(f"model {model} failed ({last}); trying next", file=sys.stderr)
    sys.exit("ElevenLabs request failed: " + str(last))


# ---------------- Kokoro (offline fallback) ----------------
def kokoro(text, v, out_wav):
    import numpy as np, soundfile as sf
    from kokoro_onnx import Kokoro
    cache = pathlib.Path(os.environ.get("KOKORO_DIR") or local_paths().get("kokoro_dir") or pathlib.Path.home() / ".cache/kokoro")
    if not (cache / "voices-v1.0.bin").exists():
        sys.exit(f"Kokoro model files not found in {cache}. Run scripts/setup.ps1 (or setup.sh --kokoro).")
    k = Kokoro(str(cache / "kokoro-v1.0.onnx"), str(cache / "voices-v1.0.bin"))
    sents = re.split(r"(?<=[.!?])\s+", TAG.sub("", text).strip())
    sr, audio, words, t = 24000, [], [], 0.0
    for sent in sents:
        a, sr = k.create(sent, voice=v.get("kokoro_voice", "am_puck"), speed=v.get("speed", 1.12), lang="en-us")
        idx = np.where(np.abs(a) > 0.01)[0]
        a = a[max(0, idx[0] - 240): idx[-1] + 480] if len(idx) else a
        dur = len(a) / sr
        toks = sent.split()
        wts = np.array([(len(re.findall(r"[aeiouy]+", x.lower())) or 1) + (0.6 if x[-1] in ",.?!;:" else 0) for x in toks], float)
        wts = wts / wts.sum() * dur
        c = t
        for x, d in zip(toks, wts):
            words.append({"w": x, "s": round(c, 3), "e": round(c + d, 3)}); c += d
        gap = 0.28 if sent[-1] in ".!?" else 0.12
        audio += [a, np.zeros(int(gap * sr), a.dtype)]; t += dur + gap
    sf.write(str(out_wav), np.concatenate(audio), sr)
    return words


# ---------------- Chatterbox (default, offline, MIT) ----------------
def chatterbox_python():
    p = os.environ.get("CHATTERBOX_PY") or local_paths().get("chatterbox_py")
    if p: return pathlib.Path(p)
    venv = pathlib.Path.home() / ".venvs" / "chatterbox"
    return venv / ("Scripts/python.exe" if os.name == "nt" else "bin/python")


def chatterbox(text, v, out_wav):
    py = chatterbox_python()
    if not py.exists():
        sys.exit(f"Chatterbox venv not found ({py}). Run scripts/setup.ps1 (Windows) or scripts/setup.sh, "
                 "or set CHATTERBOX_PY to a python that has chatterbox-tts installed. Draft without it: --voice kokoro")
    job = out_wav.with_name("chatterbox_job.json"); wj = out_wav.with_name("chatterbox_words.json")
    clean = re.sub(r"\s+", " ", TAG.sub(" ", text)).strip()
    vv = dict(v)
    if vv.get("ref_audio"):  # relative paths are relative to the project folder
        ref = pathlib.Path(vv["ref_audio"])
        vv["ref_audio"] = str(ref if ref.is_absolute() else (out_wav.parent.parent / ref).resolve())
    job.write_text(json.dumps({"text": clean, "voice": vv}), encoding="utf-8")
    env = dict(os.environ, TQDM_DISABLE="1", HF_HUB_DISABLE_SYMLINKS_WARNING="1")  # keep logs readable
    for k in ("hf_home", "torch_home"):  # keep the model downloads where setup put them (e.g. D:)
        if local_paths().get(k) and not env.get(k.upper()): env[k.upper()] = local_paths()[k]
    subprocess.run([str(py), str(pathlib.Path(__file__).with_name("tts_chatterbox.py")), str(job), str(out_wav), str(wj)], check=True, env=env)
    return json.loads(wj.read_text(encoding="utf-8"))


PROVIDERS = {"chatterbox": chatterbox, "elevenlabs": eleven, "kokoro": kokoro}


def main(proj, provider=None):
    proj = pathlib.Path(proj); build = proj / "build"; build.mkdir(exist_ok=True)
    spec = json.loads((proj / "spec.json").read_text())
    v = spec.get("voice", {})
    provider = provider or v.get("provider", "chatterbox")
    if provider not in PROVIDERS:
        sys.exit(f"Unknown voice provider '{provider}'. Use one of: " + ", ".join(PROVIDERS))
    text, markers = parse_script(spec["script"])
    wav = build / "voice.wav"
    words = PROVIDERS[provider](text, v, wav)
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(wav)], capture_output=True, text=True).stdout)
    shots = {}
    for sid, wi in markers.items():
        shots[sid] = 0.0 if wi == 0 else round(max(0.0, words[min(wi, len(words) - 1)]["s"] - 0.08), 3)
    # loudness envelope for lip-sync (30 per second, 0..1)
    import numpy as np, soundfile as sf
    a, sr = sf.read(str(wav)); a = a.mean(1) if a.ndim > 1 else a
    hop = sr // 30; n = len(a) // hop
    rms = np.sqrt(np.mean(a[: n * hop].reshape(n, hop) ** 2, axis=1))
    env = np.clip(rms / (np.percentile(rms[rms > 1e-4], 95) + 1e-9), 0, 1) if np.any(rms > 1e-4) else rms
    env = np.where(env < 0.12, 0, env)
    (build / "words.json").write_text(json.dumps({"duration": dur, "words": words}, indent=0))
    (build / "timing.json").write_text(json.dumps({"duration": dur, "shots": shots, "env": [round(float(x), 2) for x in env]}))
    # what this voice was made from: lets the dashboard reuse it when only visuals changed
    import hashlib
    (build / "voice_meta.json").write_text(json.dumps({"script_hash": hashlib.sha1(json.dumps([spec["script"], v], sort_keys=True).encode()).hexdigest(), "provider": provider}))
    print(f"voice {dur:.2f}s, {len(words)} words, shots: " + ", ".join(f"{k}@{t:.2f}" for k, t in shots.items()))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
