#!/usr/bin/env python3
"""Voice-over + word timings for a project.

Reads <project>/spec.json -> "script" (with [[SHOT]] markers) and "voice" settings.
Writes build/voice.wav, build/words.json (per-word start/end) and build/timing.json (shot start times).

Providers:
  chatterbox (default) - Resemble AI Chatterbox, MIT licence, offline, free for commercial use. Runs in its own
                         venv (~/.venvs/chatterbox, made by scripts/setup.ps1 / setup.sh; override with env
                         CHATTERBOX_PY). Word times from faster-whisper, aligned to the script words.
  elevenlabs           - needs env ELEVENLABS_API_KEY. Uses /with-timestamps, so captions are exact.
  vieneu               - VieNeu-TTS v3 Turbo, Vietnamese (Apache-2.0, offline, CPU ok). Own venv (scripts/setup_vieneu.*,
                         override with env VIENEU_PY). Used when spec "lang" is "vi". Word times from multilingual whisper.
  kokoro               - free offline draft voice (pip install kokoro-onnx soundfile; model files in ~/.cache/kokoro).

Character dialogue: write a spoken line inside the script as {{cop: Give it a month.}}. "cop" is a cast id; its
Kokoro voice is spec.cast.cop.voice (e.g. "am_michael"; list in references/voice.md), optional voice_speed. The
narration is still made in one pass by the provider above; each line is made with Kokoro and spliced in at its word
boundary. words.json words of a line carry "who"; timing.json gets "lines" [{who,t0,t1,text}] and "envs" {who: level
curve} so that character's mouth moves on its own line (and the narration "env" leaves it out).

A character line may carry its own tone, {{dad|sad: I miss her.}} (a TONES name: speed, pause and loudness of that line).

Silence: [[hold 1.5]] adds 1.5 s with no narration at that point (music dips, ambient sounds go on). A shot mark written
just before it, "[[M]] [[hold 1.5]]", starts its shot with the silence, so a silent reaction can have its own shot.
timing.json gets "holds" [[t0, t1]].

Tone of the narration: voice.tone = one of TONES for the whole video, and/or voice.tones = [{"at": "A", "tone":
"suspense"}, {"at": "M", "tone": "playful"}] to change it at shot marks. Each sentence then gets that tone's
expressiveness (Chatterbox exaggeration / cfg / temperature), speed (Kokoro) and pause after it. Without tone/tones
the explicit voice settings are used as before.
"""
import base64, json, os, re, subprocess, sys, pathlib, io

MARK = re.compile(r"\[\[([A-Za-z0-9_\-]+)\]\]")
LINE = re.compile(r"\{\{\s*([A-Za-z0-9_\-]+)\s*(?:\|\s*([a-z]+)\s*)?:\s*(.+?)\}\}", re.S)  # {{who: line}} or {{who|tone: line}}
HOLD = re.compile(r"\[\[\s*hold\s+([0-9]*\.?[0-9]+)\s*\]\]")
LINE_LOUD = {"sad": 0.8, "suspense": 0.75, "serious": 0.9, "deadpan": 0.9, "playful": 1.05, "excited": 1.15}
# tone -> (exaggeration, cfg_weight, temperature, kokoro speed factor, pause after a sentence in s)
TONES = {
    "neutral": (0.5, 0.5, 0.8, 1.0, 0.28), "warm": (0.55, 0.5, 0.8, 1.0, 0.28), "curious": (0.6, 0.45, 0.8, 1.02, 0.26),
    "suspense": (0.42, 0.6, 0.7, 0.94, 0.42), "serious": (0.4, 0.55, 0.7, 0.97, 0.34), "sad": (0.4, 0.6, 0.7, 0.92, 0.42),
    "playful": (0.72, 0.4, 0.85, 1.05, 0.22), "excited": (0.82, 0.35, 0.85, 1.08, 0.18), "deadpan": (0.3, 0.6, 0.6, 0.96, 0.36),
}
LINE_VOICES = ["am_michael", "af_bella", "bm_george", "af_nicole", "am_fenrir", "bf_emma", "am_eric", "af_sarah"]
TAG = re.compile(r"\[[^\[\]]*\]")  # eleven v3 audio tags like [excited] - spoken as direction, not shown
SKILL = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent / "post"))
import util  # noqa: E402,F401  (finds a winget ffmpeg/ffprobe when the shell started before it was installed)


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
_KOKORO = None


def kokoro(text, v, out_wav):
    import numpy as np, soundfile as sf
    from kokoro_onnx import Kokoro
    cache = pathlib.Path(os.environ.get("KOKORO_DIR") or local_paths().get("kokoro_dir") or pathlib.Path.home() / ".cache/kokoro")
    if not (cache / "voices-v1.0.bin").exists():
        sys.exit(f"Kokoro model files not found in {cache}. Run scripts/setup.ps1 (or scripts/setup.sh).")
    global _KOKORO
    k = _KOKORO = _KOKORO or Kokoro(str(cache / "kokoro-v1.0.onnx"), str(cache / "voices-v1.0.bin"))
    sents = [x for x in re.split(r"(?<=[.!?])\s+", TAG.sub("", text).strip()) if x.strip()]
    tones = sentence_tones(text, v)
    if tones and len(tones) != len(sents): tones = None
    sr, audio, words, t = 24000, [], [], 0.0
    for si, sent in enumerate(sents):
        spd = v.get("speed", 1.12) * (tones[si]["speed"] if tones else 1.0)
        a, sr = k.create(sent, voice=v.get("kokoro_voice", "am_puck"), speed=min(1.3, spd), lang="en-us")
        idx = np.where(np.abs(a) > 0.01)[0]
        a = a[max(0, idx[0] - 240): idx[-1] + 480] if len(idx) else a
        dur = len(a) / sr
        toks = sent.split()
        wts = np.array([(len(re.findall(r"[aeiouy]+", x.lower())) or 1) + (0.6 if x[-1] in ",.?!;:" else 0) for x in toks], float)
        wts = wts / wts.sum() * dur
        c = t
        for x, d in zip(toks, wts):
            words.append({"w": x, "s": round(c, 3), "e": round(c + d, 3)}); c += d
        gap = (tones[si]["gap"] if tones else 0.28) if sent[-1] in ".!?" else 0.12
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
    vv.pop("_word_tones", None)
    st = sentence_tones(clean, v)
    if st: vv["sentences"] = st
    job.write_text(json.dumps({"text": clean, "voice": vv}), encoding="utf-8")
    env = dict(os.environ, TQDM_DISABLE="1", HF_HUB_DISABLE_SYMLINKS_WARNING="1")  # keep logs readable
    for k in ("hf_home", "torch_home"):  # keep the model downloads where setup put them (e.g. D:)
        if local_paths().get(k) and not env.get(k.upper()): env[k.upper()] = local_paths()[k]
    cmd = [str(py), str(pathlib.Path(__file__).with_name("tts_chatterbox.py")), str(job), str(out_wav), str(wj)]
    for attempt in (1, 2, 3):   # torch on Windows sometimes dies natively while the model loads, mostly when RAM is short
        code = subprocess.run(cmd, env=env).returncode
        if code == 0:
            break
        if attempt == 3 or code not in (3221225477, -1073741819):
            raise subprocess.CalledProcessError(code, cmd)
        print(f"chatterbox crashed while loading (exit {code}), trying again ({attempt + 1}/3)", flush=True)
    return json.loads(wj.read_text(encoding="utf-8"))


# ---------------- VieNeu-TTS (Vietnamese, offline, Apache-2.0) ----------------
VIENEU_LINE_VOICES = ["Hải Đăng", "Mai Anh", "Phạm Tuyên", "Ngọc Huyền"]   # preset names of VieNeu-TTS v3 Turbo


def vieneu_python():
    p = os.environ.get("VIENEU_PY") or local_paths().get("vieneu_py")
    if p: return pathlib.Path(p)
    venv = pathlib.Path.home() / ".venvs" / "vieneu"
    return venv / ("Scripts/python.exe" if os.name == "nt" else "bin/python")


def vieneu(text, v, out_wav):
    py = vieneu_python()
    if not py.exists():
        sys.exit(f"VieNeu venv not found ({py}). Run scripts/setup_vieneu.ps1 (Windows) or scripts/setup_vieneu.sh, "
                 "or set VIENEU_PY to a python that has vieneu installed.")
    job = out_wav.with_name("vieneu_job.json"); wj = out_wav.with_name("vieneu_words.json")
    clean = re.sub(r"\s+", " ", TAG.sub(" ", text)).strip()
    vv = dict(v)
    if vv.get("ref_audio"):  # relative paths are relative to the project folder
        ref = pathlib.Path(vv["ref_audio"])
        vv["ref_audio"] = str(ref if ref.is_absolute() else (out_wav.parent.parent / ref).resolve())
    vv.pop("_word_tones", None)
    st = sentence_tones(clean, v)
    if st: vv["sentences"] = st
    job.write_text(json.dumps({"text": clean, "voice": vv}, ensure_ascii=False), encoding="utf-8")
    env = dict(os.environ, TQDM_DISABLE="1", PYTHONIOENCODING="utf-8")
    for k in ("hf_home",):
        if local_paths().get(k) and not env.get(k.upper()): env[k.upper()] = local_paths()[k]
    subprocess.run([str(py), str(pathlib.Path(__file__).with_name("tts_vieneu.py")), str(job), str(out_wav), str(wj)], env=env, check=True)
    return json.loads(wj.read_text(encoding="utf-8"))


def silent(text, v, out_wav):
    """No voice ("voice": {"provider": "none"}, Try to Best): a silent track; every word still gets a reading time so the shots,
    the [[hold N]] silences and the sentence captions (captions.mode "sentence") run on the same time line."""
    import numpy as np, soundfile as sf
    pace, words, t = float(v.get("read_pace", 0.34)), [], 0.2
    for w in text.split():
        d = pace * (0.8 + 0.05 * len(w.strip(",.;:!?")))
        words.append({"w": w, "s": round(t, 3), "e": round(t + d, 3)})
        t += d + (0.18 if w[-1] in ",;:" else 0.4 if w[-1] in ".?!" else 0.0)
    sr = 24000; sf.write(str(out_wav), np.zeros(int((t + 0.3) * sr)), sr)
    return words


PROVIDERS = {"chatterbox": chatterbox, "elevenlabs": eleven, "kokoro": kokoro, "vieneu": vieneu, "none": silent}


def word_tones(script, v):
    """Tone of every narration word (dialogue lines skipped), from voice.tone and voice.tones (changes at marks)."""
    if not v.get("tone") and not v.get("tones"): return None
    by_mark = {t.get("at"): t.get("tone") for t in v.get("tones") or [] if t.get("tone") in TONES}
    cur = v.get("tone") if v.get("tone") in TONES else "neutral"
    out = []
    for p in split_lines(script):
        parts = MARK.split(p[1] if p[0] == "narr" else p[2])   # text, mark, text, mark, ...
        for i, part in enumerate(parts):
            if i % 2: cur = by_mark.get(part, cur)
            elif p[0] == "narr": out += [cur] * len(TAG.sub(" ", part).split())
    return out


SENT = re.compile(r"(?<=[.!?])\s+")


def sentence_tones(text, v):
    """Per sentence of text (split like the providers do): the tone settings, or None."""
    wt = v.get("_word_tones")
    if not wt: return None
    out, k = [], 0
    for sent in [x for x in SENT.split(TAG.sub(" ", text).strip()) if x.strip()]:
        t = wt[min(k, len(wt) - 1)]; k += len(sent.split())
        ex, cfg, temp, spd, gap = TONES[t]
        out.append({"tone": t, "exaggeration": ex, "cfg_weight": cfg, "temperature": temp, "speed": spd, "gap": gap})
    return out


def split_lines(script):
    """Script -> pieces in order: ("narr", text) or ("line", who, text, tone). Texts may hold [[X]] marks."""
    out, pos = [], 0
    for m in LINE.finditer(script):
        if script[pos:m.start()].strip(): out.append(("narr", script[pos:m.start()]))
        out.append(("line", m.group(1), m.group(3).strip(), m.group(2))); pos = m.end()
    if script[pos:].strip(): out.append(("narr", script[pos:]))
    return out


def line_voice(spec, who, order):
    c = (spec.get("cast") or {}).get(who) or {}
    return c.get("voice") or LINE_VOICES[order.index(who) % len(LINE_VOICES)], c.get("voice_speed", 1.05)


def level_curve(a, sr):
    """loudness envelope for lip-sync: 30 values per second, 0..1"""
    import numpy as np
    hop = sr // 30; n = len(a) // hop
    if n == 0: return np.zeros(0)
    rms = np.sqrt(np.mean(a[: n * hop].reshape(n, hop) ** 2, axis=1))
    env = np.clip(rms / (np.percentile(rms[rms > 1e-4], 95) + 1e-9), 0, 1) if np.any(rms > 1e-4) else rms
    return np.where(env < 0.12, 0, env)


def voice_with_lines(spec, pieces, provider, v, build):
    """Narration in one provider pass, each {{who: line}} in Kokoro, spliced at word boundaries.
    Returns (audio, sr, words, markers, lines, tracks{who: audio})."""
    import numpy as np, soundfile as sf
    from scipy.signal import resample_poly
    narr = [(parse_script(p[1])) for p in pieces if p[0] == "narr"]
    ntext = " ".join(t for t, _ in narr).strip()
    if ntext:
        nwav = build / "narration.wav"
        nwords = PROVIDERS[provider](ntext, v, nwav)
        na, sr = sf.read(str(nwav)); na = na.mean(1) if na.ndim > 1 else na
    else:
        nwords, na, sr = [], np.zeros(0), 24000
    N = len(nwords)
    def cut(k):  # sample index between narration word k-1 and word k
        if k <= 0: return 0
        if k >= N: return len(na)
        return int((nwords[k - 1]["e"] + nwords[k]["s"]) / 2 * sr)
    ref = np.sqrt(np.mean(na[np.abs(na) > 0.02] ** 2)) if np.any(np.abs(na) > 0.02) else 0.1
    order = list(dict.fromkeys(p[1] for p in pieces if p[0] == "line"))
    out, words, markers, lines, owner = [], [], {}, [], []   # owner: (who or None, n samples) per chunk
    t, off, ni = 0.0, 0, 0
    for p in pieces:
        if p[0] == "narr":
            text, mk = parse_script(p[1]); n = len(text.split())
            a0, a1 = cut(off), cut(off + n)
            for sid, wi in mk.items(): markers[sid] = len(words) + wi
            shift = t - a0 / sr
            for w in nwords[off: off + n]: words.append({"w": w["w"], "s": round(w["s"] + shift, 3), "e": round(w["e"] + shift, 3)})
            out.append(na[a0:a1]); owner.append((None, a1 - a0)); t += (a1 - a0) / sr; off += n
        else:
            who, raw = p[1], p[2]
            text, mk = parse_script(raw)
            voice, speed = line_voice(spec, who, order)
            tone = TONES.get(p[3])
            if tone: speed *= tone[3]
            lw = build / f"line_{ni:02d}.wav"; ni += 1
            if provider == "vieneu":
                cv = (spec.get("cast") or {}).get(who) or {}
                vn = cv.get("vieneu_voice") or VIENEU_LINE_VOICES[order.index(who) % len(VIENEU_LINE_VOICES)]
                lwords = vieneu(text, {"vieneu_voice": vn, "ref_audio": cv.get("ref_audio")}, lw)
            else:
                lwords = kokoro(text, {"kokoro_voice": voice, "speed": speed}, lw)
            la, lsr = sf.read(str(lw)); la = la.mean(1) if la.ndim > 1 else la
            if lsr != sr: la = resample_poly(la, sr, lsr)
            lr = np.sqrt(np.mean(la[np.abs(la) > 0.02] ** 2)) if np.any(np.abs(la) > 0.02) else ref
            la = np.clip(la * min(3.0, ref / max(lr, 1e-4)) * LINE_LOUD.get(p[3], 1.0), -1, 1)
            gap = np.zeros(int(max(0.1, 0.14 + (tone[4] - 0.28 if tone else 0)) * sr))
            for sid, wi in mk.items(): markers[sid] = len(words) + wi
            t0 = t + len(gap) / sr
            for w in lwords: words.append({"w": w["w"], "s": round(w["s"] + t0, 3), "e": round(w["e"] + t0, 3), "who": who})
            lines.append({"who": who, "t0": round(t0, 3), "t1": round(t0 + len(la) / sr, 3), "text": text})
            for chunk, o in ((gap, None), (la, who), (gap, None)): out.append(chunk); owner.append((o, len(chunk)))
            t += (2 * len(gap) + len(la)) / sr
    audio = np.concatenate(out) if out else np.zeros(1)
    tracks, pos = {}, 0
    for o, n in owner:
        key = o or "__narr__"
        tracks.setdefault(key, np.zeros(len(audio)))[pos:pos + n] = audio[pos:pos + n]; pos += n
    return audio, sr, words, markers, lines, tracks


def split_holds(script):
    """Take the [[hold N]] tags out: (script, [(word index, seconds, marks that start with this silence)])."""
    parts = HOLD.split(script)   # text, seconds, text, seconds, ..., text
    text, holds, words = "", [], 0
    for i in range(0, len(parts) - 1, 2):
        text += parts[i] + " "
        plain = LINE.sub(lambda m: " " + m.group(3) + " ", parts[i])
        words += len(TAG.sub(" ", MARK.sub(" ", plain)).split())
        before = re.search(r"((?:\[\[[A-Za-z0-9_\-]+\]\]\s*)+)$", text.rstrip() + " ")
        holds.append((words, float(parts[i + 1]), MARK.findall(before.group(1)) if before else []))
    return text + parts[-1], holds


def add_holds(holds, audio, sr, words, lines, tracks):
    """Put the silences into the finished voice and move everything after them. -> (audio, tracks, spans, mark_at)."""
    import numpy as np
    cuts, n = [], len(words)
    for k, secs, marks in holds:   # where each silence goes, on the old time line
        at = 0.0 if k <= 0 else len(audio) / sr if k >= n else (words[k - 1]["e"] + words[k]["s"]) / 2
        cuts.append((at, k, secs, marks))
    spans, mark_at, added = [], {}, 0.0
    for at, k, secs, marks in cuts:
        spans.append([round(at + added, 3), round(at + added + secs, 3)])
        for m in marks: mark_at.setdefault(m, spans[-1][0])
        added += secs
    for i, w in enumerate(words):
        d = sum(s for _, k, s, _ in cuts if k <= i)
        w["s"], w["e"] = round(w["s"] + d, 3), round(w["e"] + d, 3)
    for ln in lines:
        d = sum(s for at, _, s, _ in cuts if at <= ln["t0"] + 0.15)
        ln["t0"], ln["t1"] = round(ln["t0"] + d, 3), round(ln["t1"] + d, 3)
    def pad(x):
        out, pos = [], 0
        for at, _, secs, _ in cuts:
            i = min(len(x), int(at * sr)); out += [x[pos:i], np.zeros(int(secs * sr))]; pos = i
        return np.concatenate(out + [x[pos:]])
    return pad(audio), {k: pad(v) for k, v in tracks.items()}, spans, mark_at


def main(proj, provider=None):
    proj = pathlib.Path(proj); build = proj / "build"; build.mkdir(exist_ok=True)
    spec = json.loads((proj / "spec.json").read_text(encoding="utf-8"))
    v = spec.get("voice", {})
    provider = provider or v.get("provider") or ("vieneu" if spec.get("lang") == "vi" else "chatterbox")
    if provider not in PROVIDERS:
        sys.exit(f"Unknown voice provider '{provider}'. Use one of: " + ", ".join(PROVIDERS))
    import numpy as np, soundfile as sf
    wav = build / "voice.wav"
    script, holds = split_holds(spec["script"])
    wt = word_tones(script, v)
    if wt: v = dict(v, _word_tones=wt)
    pieces = split_lines(script)
    lines, envs, spans, mark_at = [], {}, [], {}
    if any(p[0] == "line" for p in pieces):
        audio, sr, words, markers, lines, tracks = voice_with_lines(spec, pieces, provider, v, build)
        if holds: audio, tracks, spans, mark_at = add_holds(holds, audio, sr, words, lines, tracks)
        sf.write(str(wav), audio, sr)
        env = level_curve(tracks.get("__narr__", np.zeros(len(audio))), sr)
        envs = {who: [round(float(x), 2) for x in level_curve(tr, sr)] for who, tr in tracks.items() if who != "__narr__"}
    else:
        text, markers = parse_script(script)
        words = PROVIDERS[provider](text, v, wav)
        a, sr = sf.read(str(wav)); a = a.mean(1) if a.ndim > 1 else a
        if holds:
            a, _, spans, mark_at = add_holds(holds, a, sr, words, [], {})
            sf.write(str(wav), a, sr)
        env = level_curve(a, sr)
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(wav)], capture_output=True, text=True).stdout)
    shots = {}
    first = next(iter(markers), None)
    for sid, wi in markers.items():
        if wi == 0 and sid in mark_at and sid != first: shots[sid] = mark_at[sid]   # a shot that starts with a silence (no words before it)
        else: shots[sid] = 0.0 if wi == 0 else mark_at[sid] if sid in mark_at else round(max(0.0, words[min(wi, len(words) - 1)]["s"] - 0.08), 3)
    (build / "words.json").write_text(json.dumps({"duration": dur, "words": words}, indent=0))
    timing = {"duration": dur, "shots": shots, "env": [round(float(x), 2) for x in env]}
    if lines: timing.update(lines=lines, envs=envs)
    if spans: timing["holds"] = spans
    (build / "timing.json").write_text(json.dumps(timing))
    # what this voice was made from: lets the dashboard reuse it when only visuals changed
    import hashlib
    cast_voices = {k: [c.get("voice"), c.get("voice_speed")] for k, c in (spec.get("cast") or {}).items() if isinstance(c, dict)}
    (build / "voice_meta.json").write_text(json.dumps({"script_hash": hashlib.sha1(json.dumps([spec["script"], spec.get("voice", {})] + ([cast_voices] if lines else []) + (["vi"] if spec.get("lang") == "vi" else []), sort_keys=True).encode()).hexdigest(), "provider": provider}))
    print(f"voice {dur:.2f}s, {len(words)} words, {len(lines)} dialogue line(s), shots: " + ", ".join(f"{k}@{t:.2f}" for k, t in shots.items()))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
