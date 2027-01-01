#!/usr/bin/env python3
"""VieNeu-TTS v3 Turbo voice worker (Vietnamese, Apache-2.0, offline). Runs inside the VieNeu venv
(scripts/setup_vieneu.ps1 / setup_vieneu.sh), called by tts.py:

  python tts_vieneu.py <job.json> <out.wav> <words.json>

job.json: {"text": "<script, tags and [[SHOT]] markers already removed>", "voice": {<spec voice settings>}}
Writes out.wav (mono 48 kHz) and words.json: [{"w", "s", "e"}, ...] - one entry per whitespace token of text,
spelled exactly as in the script (diacritics kept), so captions and shot markers line up.

Every sentence is generated on its own. A Vietnamese word is one syllable per whitespace token, so the fallback word
times are spread evenly inside each sentence (by letters); faster-whisper (multilingual "base", language vi) then
replaces them with heard times where the words match. Without faster-whisper the fallback times are used.

voice settings used here: vieneu_voice (preset name, default "Thiện Minh"), ref_audio (a clean 3-5 s wav to clone; only
a recording the user owns), vieneu_speed (tempo after generation, default 1.0), vieneu_precision ("int8" on a CPU with
VNNI only), sentences (per-sentence gap from tts.py tones).
"""
import difflib, json, pathlib, re, subprocess, sys, unicodedata

import numpy as np
import soundfile as sf

SR = 48000


def norm(w):
    """Lower-case letters and digits of any script, composed form, no punctuation: 'Đường,' -> 'đường'."""
    w = unicodedata.normalize("NFC", w).lower()
    return "".join(ch for ch in w if ch.isalnum())


def weights(toks):
    return np.array([max(1, len(norm(x))) + (2.0 if x[-1] in ",.?!;:…" else 0) for x in toks], float)


def synth(text, v):
    from vieneu import Vieneu
    kw = {"precision": v["vieneu_precision"]} if v.get("vieneu_precision") else {}
    tts = Vieneu(**kw)
    voice = v.get("vieneu_voice", "Thiện Minh")
    ref = v.get("ref_audio")
    if ref and not pathlib.Path(ref).exists():
        sys.exit(f"ref_audio not found: {ref}")
    sents = [s for s in re.split(r"(?<=[.!?…])\s+", text.strip()) if s.strip()]
    per = v.get("sentences") if len(v.get("sentences") or []) == len(sents) else None
    audio, words, t = [], [], 0.0
    for i, sent in enumerate(sents):
        a = tts.infer(sent, ref_audio=str(ref)) if ref else tts.infer(sent, voice=voice)
        a = np.asarray(a, dtype=np.float32).reshape(-1)
        idx = np.where(np.abs(a) > 0.01)[0]
        a = a[max(0, idx[0] - int(0.01 * SR)): idx[-1] + int(0.02 * SR)] if len(idx) else a
        dur = len(a) / SR
        toks = sent.split()
        wts = weights(toks); wts = wts / wts.sum() * dur
        c = t
        for x, d in zip(toks, wts):
            words.append({"w": x, "s": c, "e": c + d}); c += d
        gap = (per[i].get("gap", 0.28) if per else 0.28) if sent[-1] in ".!?…" else 0.12
        audio += [a, np.zeros(int(gap * SR), np.float32)]; t += dur + gap
        print(f"  [{i + 1}/{len(sents)}] {dur:.1f}s {sent[:60]}", flush=True)
    return np.concatenate(audio), words


def align(wav, words, total):
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        print("faster-whisper not installed: letter-count timings", file=sys.stderr); return words
    wm = WhisperModel("base", device="cpu", compute_type="int8")   # multilingual; base.en cannot hear Vietnamese
    segs, _ = wm.transcribe(str(wav), language="vi", word_timestamps=True, beam_size=5, vad_filter=False)
    heard = [(norm(w.word), w.start, w.end) for s in segs for w in (s.words or []) if norm(w.word)]
    a = [norm(w["w"]) for w in words]; b = [h[0] for h in heard]
    anchor = {}
    for blk in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        for k in range(blk.size):
            anchor[blk.a + k] = heard[blk.b + k]
    print(f"aligned {len(anchor)}/{len(words)} words with whisper", flush=True)
    if len(anchor) < 0.5 * len(words):   # whisper heard too little: the even spread is safer than a few stray anchors
        return words
    out = [dict(w) for w in words]
    for i, (_, s, e) in anchor.items():
        out[i]["s"], out[i]["e"] = s, e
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
    prev = 0.0
    for w in out:
        w["s"] = max(w["s"], prev); w["e"] = max(w["e"], w["s"] + 0.02); prev = w["s"]
        w["s"], w["e"] = round(w["s"], 3), round(w["e"], 3)
    return out


def main(job, out_wav, words_out):
    j = json.loads(pathlib.Path(job).read_text(encoding="utf-8"))
    v = j.get("voice", {})
    audio, words = synth(j["text"], v)
    out_wav = pathlib.Path(out_wav)
    raw = out_wav.with_name("voice_raw.wav")
    sf.write(str(raw), audio, SR)
    speed = float(v.get("vieneu_speed", 1.0))
    af = ["-af", f"atempo={speed}"] if abs(speed - 1.0) > 1e-3 else []
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(raw), *af, "-ac", "1", "-ar", "48000", str(out_wav)], check=True)
    if af:
        for w in words: w["s"] /= speed; w["e"] /= speed
    total = len(audio) / SR / speed
    words = align(out_wav, words, total)
    for w in words: w["s"], w["e"] = round(w["s"], 3), round(w["e"], 3)
    pathlib.Path(words_out).write_text(json.dumps(words, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main(*sys.argv[1:4])
