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
import difflib, json, pathlib, re, subprocess, sys

import numpy as np
import soundfile as sf

try:  # trust the OS certificate store too (company networks that inspect HTTPS with their own CA)
    import truststore; truststore.inject_into_ssl()
except ImportError:
    pass


def weights(toks):
    return np.array([(len(re.findall(r"[aeiouy]+", x.lower())) or 1) + (0.6 if x[-1] in ",.?!;:" else 0) for x in toks], float)


def norm(w):
    return re.sub(r"[^a-z0-9]", "", w.lower())


def synth(text, v):
    """Generate sentence by sentence. Returns (audio, sr, fallback word timings)."""
    import torch
    from chatterbox.tts import ChatterboxTTS
    dev = v.get("device") or ("cuda" if torch.cuda.is_available() else "cpu")
    print("chatterbox device:", dev, flush=True)
    model = ChatterboxTTS.from_pretrained(device=dev)
    sr = model.sr
    ref = v.get("ref_audio")
    if ref and not pathlib.Path(ref).exists():
        sys.exit(f"ref_audio not found: {ref}")
    sents = [s for s in re.split(r"(?<=[.!?])\s+", text.strip()) if s.strip()]
    per = v.get("sentences") if len(v.get("sentences") or []) == len(sents) else None   # tone per sentence (tts.py)
    audio, words, t = [], [], 0.0
    for i, sent in enumerate(sents):
        if v.get("seed") is not None:
            torch.manual_seed(int(v["seed"]) + i)
        q = per[i] if per else v
        kw = dict(exaggeration=q.get("exaggeration", 0.5), cfg_weight=q.get("cfg_weight", 0.5), temperature=q.get("temperature", 0.8))
        if ref: kw["audio_prompt_path"] = str(ref)
        a = model.generate(sent, **kw).squeeze(0).detach().cpu().numpy().astype(np.float32)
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
    return np.concatenate(audio), sr, words


def align(wav, words, total):
    """Replace fallback times with faster-whisper word times where the words match."""
    try:
        from faster_whisper import WhisperModel
        import torch
    except ImportError:
        print("faster-whisper not installed: syllable timings", file=sys.stderr); return words
    cuda = torch.cuda.is_available()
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
    speed = float(v.get("chatterbox_speed", 1.08))   # 180-200 word scripts fit 60 s
    af = ["-af", f"atempo={speed}"] if abs(speed - 1.0) > 1e-3 else []
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(raw), *af, "-ac", "1", "-ar", "48000", str(out_wav)], check=True)
    if af:
        for w in words: w["s"] /= speed; w["e"] /= speed
    total = len(audio) / sr / speed
    words = align(out_wav, words, total)
    pathlib.Path(words_out).write_text(json.dumps(words), encoding="utf-8")


if __name__ == "__main__":
    main(*sys.argv[1:4])
