#!/usr/bin/env python3
"""Chatterbox voice worker. Runs inside the Chatterbox venv (see scripts/setup.ps1 / setup.sh), called by tts.py.

  python tts_chatterbox.py <job.json> <out.wav> <words.json>

job.json: {"text": "<script, tags and [[SHOT]] markers already removed>", "voice": {<spec voice settings>}}
Writes out.wav (mono 48 kHz) and words.json: [{"w", "s", "e"}, ...] - one entry per whitespace token of text,
spelled exactly as in the script, so captions and shot markers line up.

Chatterbox (Resemble AI, MIT licence) has no timestamps API, so each sentence is generated on its own and word
times come from faster-whisper, aligned back onto the script words. Without faster-whisper, times are spread by
syllables inside each sentence (good enough for drafts).
"""
import difflib, faulthandler, json, os, pathlib, re, subprocess, sys

import numpy as np
import soundfile as sf

faulthandler.enable()   # a native crash then names the line in the job log

try:  # trust the OS certificate store too (company networks that inspect HTTPS with their own CA)
    import truststore; truststore.inject_into_ssl()
except ImportError:
    pass


def weights(toks):
    return np.array([(len(re.findall(r"[aeiouy]+", x.lower())) or 1) + (0.6 if x[-1] in ",.?!;:" else 0) for x in toks], float)


def norm(w):
    return re.sub(r"[^a-z0-9]", "", w.lower())


def read_weights_without_mmap():
    """Windows: memory-mapping the 2 GB weight files in safetensors crashes at random while the model loads (access
    violation, exit 3221225477). Read them tensor by tensor instead, so that the file is never held twice in memory
    (reading it whole first ran out of memory on a 16 GB PC). Call before importing chatterbox, which takes load_file
    by name."""
    import torch
    import safetensors.torch as st
    kinds = {"F64": torch.float64, "F32": torch.float32, "F16": torch.float16, "BF16": torch.bfloat16, "I64": torch.int64,
             "I32": torch.int32, "I16": torch.int16, "I8": torch.int8, "U8": torch.uint8, "BOOL": torch.bool}

    def load_file(filename, device="cpu"):
        out = {}
        with open(filename, "rb") as f:
            n = int.from_bytes(f.read(8), "little")
            head = json.loads(f.read(n))
            for name, info in head.items():
                if name == "__metadata__":
                    continue
                start, end = info["data_offsets"]
                f.seek(8 + n + start)
                buf = bytearray(end - start)
                f.readinto(buf)
                t = torch.frombuffer(buf, dtype=kinds[info["dtype"]]) if buf else torch.empty(0, dtype=kinds[info["dtype"]])
                out[name] = t.reshape(info["shape"]).to(device)
        return out

    st.load_file = load_file


def heard_share(model, audio, sr, sent):
    """How well speech-to-text hears the sentence back: low means words were slurred, or extra noises were added."""
    a16 = np.interp(np.arange(0, len(audio), sr / 16000), np.arange(len(audio)), audio).astype(np.float32)
    segs, _ = model.transcribe(a16, language="en", beam_size=5, vad_filter=False)
    said = [norm(w) for w in sent.split() if norm(w)]
    got = [norm(w) for s in segs for w in s.text.split() if norm(w)]
    hit = sum(b.size for b in difflib.SequenceMatcher(None, said, got, autojunk=False).get_matching_blocks())
    return hit / max(1, len(said), len(got))   # extra words count against it too


def checker():
    try:
        from faster_whisper import WhisperModel
        return WhisperModel("base.en", device="cpu", compute_type="int8")
    except ImportError:
        return None


def pick_device(v):
    """voice.device if set; else the GPU only when it has room for the model (4 GB or more), else the CPU."""
    import torch
    if v.get("device"):
        return v["device"]
    if torch.cuda.is_available() and torch.cuda.get_device_properties(0).total_memory >= 3.8 * 1024 ** 3:
        return "cuda"
    return "cpu"


def synth(text, v):
    """Generate sentence by sentence. Returns (audio, sr, fallback word timings)."""
    import torch
    if os.name == "nt":
        read_weights_without_mmap()
    from chatterbox.tts import ChatterboxTTS
    dev = pick_device(v)
    print("chatterbox device:", dev, flush=True)
    try:
        model = ChatterboxTTS.from_pretrained(device=dev)
    except MemoryError:
        sys.exit("Not enough memory to load Chatterbox. Close other apps (browser, chat, WSL: wsl --shutdown), free space on "
                 "C: or move the page file to another drive, then run again. Quick draft without it: --voice kokoro")
    sr = model.sr
    ref = v.get("ref_audio")
    if ref and not pathlib.Path(ref).exists():
        sys.exit(f"ref_audio not found: {ref}")
    sents = [s for s in re.split(r"(?<=[.!?])\s+", text.strip()) if s.strip()]
    per = v.get("sentences") if len(v.get("sentences") or []) == len(sents) else None   # tone per sentence (tts.py)
    audio, words, t = [], [], 0.0
    ear, doubtful = checker(), []
    for i, sent in enumerate(sents):
        if v.get("seed") is not None:
            torch.manual_seed(int(v["seed"]) + i)
        q = per[i] if per else v
        kw = dict(exaggeration=q.get("exaggeration", 0.5), cfg_weight=q.get("cfg_weight", 0.5), temperature=q.get("temperature", 0.8))
        if ref: kw["audio_prompt_path"] = str(ref)
        best, share = None, -1.0
        for take in range(4):   # a garbled take is made again with another seed; the clearest one is kept
            if take and v.get("seed") is not None:
                torch.manual_seed(int(v["seed"]) + i + 1000 * take)
            cand = model.generate(sent, **kw).squeeze(0).detach().cpu().numpy().astype(np.float32)
            got = heard_share(ear, cand, sr, sent) if ear else 1.0
            if got > share:
                best, share = cand, got
            if share >= 0.85:
                break
        a = best
        if share < 0.85:
            doubtful.append(f"{sent} (heard {share:.0%})")
        idx = np.where(np.abs(a) > 0.01)[0]
        a = a[max(0, idx[0] - int(0.01 * sr)): idx[-1] + int(0.02 * sr)] if len(idx) else a
        dur = len(a) / sr
        toks = sent.split()
        wts = weights(toks); wts = wts / wts.sum() * dur
        c = t
        for x, d in zip(toks, wts):
            words.append({"w": x, "s": c, "e": c + d}); c += d
        gap = (per[i].get("gap", 0.28) if per else 0.28) if sent[-1] in ".!?" else 0.12
        audio += [a, np.zeros(int(gap * sr), np.float32)]; t += dur + gap
        print(f"  [{i + 1}/{len(sents)}] {dur:.1f}s {('(' + per[i]['tone'] + ') ') if per else ''} {sent[:60]}", flush=True)
    for s in doubtful:
        print("  CHECK BY EAR:", s, flush=True)
    return np.concatenate(audio), sr, words


def align(wav, words, total, device):
    """Replace fallback times with faster-whisper word times where the words match."""
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        print("faster-whisper not installed: syllable timings", file=sys.stderr); return words
    cuda = device.startswith("cuda")
    wm = WhisperModel("base.en", device="cuda" if cuda else "cpu", compute_type="float16" if cuda else "int8")
    segs, _ = wm.transcribe(str(wav), language="en", word_timestamps=True, beam_size=5, vad_filter=False)
    heard = [(norm(w.word), w.start, w.end) for s in segs for w in (s.words or []) if norm(w.word)]
    a = [norm(w["w"]) for w in words]; b = [h[0] for h in heard]
    anchor = {}
    for blk in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        for k in range(blk.size):
            anchor[blk.a + k] = heard[blk.b + k]
    print(f"aligned {len(anchor)}/{len(words)} words with whisper", flush=True)
    out = [dict(w) for w in words]
    for i, (_, s, e) in anchor.items():
        out[i]["s"], out[i]["e"] = s, e
    # words whisper missed: map their syllable times linearly into the gap between neighbouring anchors
    i = 0
    while i < len(out):
        if i in anchor: i += 1; continue
        j = i
        while j < len(out) and j not in anchor: j += 1
        A, Fa = (out[i - 1]["e"], words[i - 1]["e"]) if i > 0 else (0.0, 0.0)
        B, Fb = (out[j]["s"], words[j]["s"]) if j < len(out) else (total, total)
        sc = (B - A) / (Fb - Fa) if Fb > Fa else 0.0
        for k in range(i, j):
            out[k]["s"] = A + (words[k]["s"] - Fa) * sc
            out[k]["e"] = A + (words[k]["e"] - Fa) * sc
        i = j
    prev = 0.0  # keep times monotonic
    for w in out:
        w["s"] = max(w["s"], prev); w["e"] = max(w["e"], w["s"] + 0.02); prev = w["s"]
        w["s"], w["e"] = round(w["s"], 3), round(w["e"], 3)
    return out


def main(job, out_wav, words_out):
    j = json.loads(pathlib.Path(job).read_text(encoding="utf-8"))
    v = j.get("voice", {})
    audio, sr, words = synth(j["text"], v)
    out_wav = pathlib.Path(out_wav)
    raw = out_wav.with_name("voice_raw.wav")
    sf.write(str(raw), audio, sr)
    speed = float(v.get("chatterbox_speed", 1.0))   # an easy pace: the video runs longer rather than the voice faster
    af = ["-af", f"atempo={speed}"] if abs(speed - 1.0) > 1e-3 else []
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(raw), *af, "-ac", "1", "-ar", "48000", str(out_wav)], check=True)
    if af:
        for w in words: w["s"] /= speed; w["e"] /= speed
    total = len(audio) / sr / speed
    words = align(out_wav, words, total, pick_device(v))
    pathlib.Path(words_out).write_text(json.dumps(words), encoding="utf-8")


if __name__ == "__main__":
    main(*sys.argv[1:4])
