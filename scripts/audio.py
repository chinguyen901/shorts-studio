#!/usr/bin/env python3
"""Music bed + sound effects + voice mix -> build/mix.wav.

Music: spec.music = {"mood": "curious|epic|tense|mystic|playful|none"} or {"file": "music/track.mp3"} (royalty-free file in the project).
SFX:   booms for explosions, thunder for lightning, etc. (no automatic cut sound; "whoosh": true on a shot adds one)
       plus any shot "sfx": [{"type": "boom", "t": 0.4, "gain": 0.5}]  (t relative to shot start)
"""
import json, sys, pathlib, subprocess
import numpy as np, soundfile as sf
from scipy.signal import lfilter, butter

SR = 48000
R = np.random.default_rng(7)

def T(d): return np.arange(int(d * SR)) / SR
def norm(x): return x / (np.abs(x).max() + 1e-9)
def lp(x, f, o=2): b, a = butter(o, min(f, SR / 2 - 100) / (SR / 2)); return lfilter(b, a, x)
def hp(x, f, o=2): b, a = butter(o, f / (SR / 2), 'high'); return lfilter(b, a, x)
def bp(x, lo, hi): return hp(lp(x, hi), lo)
def env(n, a=0.005, rel=None, d=None):
    t = np.arange(n) / SR; e = np.minimum(1, t / max(a, 1e-4))
    if d: e *= np.exp(-t * d)
    return e
def noise(d): return R.standard_normal(int(d * SR))

# ---------------- SFX ----------------
def whoosh(d=0.55):
    n = noise(d); t = T(d); e = np.sin(np.pi * t / d) ** 2
    segs = np.array_split(n, 8); out = np.concatenate([bp(s, 200 + 300 * i, 900 + 900 * min(i, 7 - i)) for i, s in enumerate(segs)])
    return norm(out * e)
def boom(d=2.2):
    t = T(d); sub = np.sin(2 * np.pi * (45 + 40 * np.exp(-t * 6)) * t) * np.exp(-t * 2.5)
    body = lp(noise(d), 900) * np.exp(-t * 3) * 2.5; crack = hp(noise(d), 2000) * np.exp(-t * 30)
    return norm(sub * 1.4 + body + crack * 0.5)
def thunder(d=3.0):
    t = T(d); rum = lp(noise(d), 300, 4) * (np.exp(-t * 1.2) * (1 + 0.6 * np.sin(t * 9))); crack = hp(noise(d), 1500) * np.exp(-t * 18)
    return norm(rum * 3 + crack)
def crash(d=1.4):
    t = T(d); y = lp(noise(d), 1800) * np.exp(-5 * t) * 3 + np.sin(2 * np.pi * 70 * t) * np.exp(-9 * t)
    for _ in range(14):
        i = int(R.random() * 0.9 * SR); s = np.sin(2 * np.pi * (3000 + R.random() * 4000) * T(0.12)) * np.exp(-40 * T(0.12)); y[i:i + len(s)] += 0.35 * s[: len(y) - i]
    return norm(y)
def shing(d=1.6):
    t = T(d); y = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-k * t) for f, a, k in [(2093, 1, 2.2), (3322, .7, 2.8), (5274, .5, 3.5)])
    return norm(y + 0.4 * noise(d) * np.exp(-60 * t))
def clang(d=1.2):
    t = T(d); y = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-k * t) for f, a, k in [(523, 1, 3), (1408, .8, 4), (2690, .6, 6), (4100, .4, 8)])
    return norm(y + noise(d) * np.exp(-80 * t))
def ding(d=1.0): t = T(d); return norm(np.sin(2 * np.pi * 1568 * t) * np.exp(-4 * t) + 0.5 * np.sin(2 * np.pi * 2349 * t) * np.exp(-5 * t))
def bell(d=2.5): t = T(d); return norm(sum(a * np.sin(2 * np.pi * f * t) * np.exp(-k * t) for f, a, k in [(392, 1, 1.2), (784, .5, 1.6), (1176, .4, 2.0), (1960, .2, 3)]))
def horn(d=0.45):
    t = T(d); y = lp(0.5 * np.sign(np.sin(2 * np.pi * 415 * t)) + 0.5 * np.sign(np.sin(2 * np.pi * 523 * t)), 2500)
    return norm(y * np.minimum(1, t / 0.02) * np.minimum(1, (d - t) / 0.05))
def click(d=0.08): t = T(d); return norm(noise(d) * np.exp(-90 * t) + np.sin(2 * np.pi * 1800 * t) * np.exp(-60 * t))
def pop(d=0.15): t = T(d); f = 600 * np.exp(-t * 25) + 200; return norm(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 30))
def womp(d=0.9):
    t = T(d); f = 196 * np.exp(-0.9 * t); ph = 2 * np.pi * np.cumsum(f) / SR
    return norm((np.sin(ph) + 0.4 * np.sin(2 * ph)) * np.exp(-2.2 * t) * np.minimum(1, t / 0.03))
def hiss(d=1.5): t = T(d); return norm(bp(noise(d), 2500, 9000) * np.minimum(1, t / 0.1) * np.minimum(1, (d - t) / 0.2))
def gunshot(d=0.8): t = T(d); return norm(hp(noise(d), 300) * np.exp(-t * 25) * 2 + lp(noise(d), 400) * np.exp(-t * 6))
def splash(d=1.2): t = T(d); return norm(bp(noise(d), 400, 5000) * np.exp(-t * 4) * (1 + np.sin(t * 40)))
def crowd(d=2.5):
    t = T(d); y = sum(bp(noise(d), 300 + 120 * k, 900 + 200 * k) * (0.6 + 0.4 * np.sin(t * (3 + k) + k)) for k in range(5))
    return norm(y * np.minimum(1, t / 0.3) * np.minimum(1, (d - t) / 0.5))
def heartbeat(d=1.0): t = T(d); b = lambda o: np.sin(2 * np.pi * 55 * (t - o)) * np.exp(-np.clip(t - o, 0, None) * 18) * (t >= o); return norm(b(0) + 0.7 * b(0.22))
def thud(d=0.5): t = T(d); return norm(np.sin(2 * np.pi * (80 * np.exp(-t * 8) + 40) * t) * np.exp(-t * 10) + lp(noise(d), 600) * np.exp(-t * 20))
def drumroll(d=1.5):
    y = np.zeros(int(d * SR))
    for i in range(int(d * 22)):
        s = bp(noise(0.06), 800, 5000) * np.exp(-T(0.06) * 60); j = int(i / 22 * SR); y[j:j + len(s)] += s[: len(y) - j] * (0.4 + 0.6 * i / (d * 22))
    return norm(y)
def tick(d=0.05): t = T(d); return norm(np.sin(2 * np.pi * 3200 * t) * np.exp(-t * 120))
def swoosh_up(d=0.8): t = T(d); return norm(bp(noise(d), 300, 6000) * np.minimum(1, t / d) ** 2)

SFX = {k: v for k, v in globals().items() if callable(v) and k in ['whoosh', 'boom', 'thunder', 'crash', 'shing', 'clang', 'ding', 'bell', 'horn', 'click', 'pop', 'womp', 'hiss', 'gunshot', 'splash', 'crowd', 'heartbeat', 'thud', 'drumroll', 'tick', 'swoosh_up']}

# ---------------- music ----------------
NOTE = lambda n: 440 * 2 ** ((n - 69) / 12)
def pluck(f, d=0.5):
    n = max(2, int(SR / f)); buf = R.uniform(-1, 1, n); out = np.empty(int(d * SR))
    # Karplus-Strong, one delay-line period at a time
    reps = len(out) // n + 1; blocks = []
    for _ in range(reps): blocks.append(buf.copy()); buf = 0.996 * 0.5 * (buf + np.roll(buf, -1))
    return np.concatenate(blocks)[: len(out)]
def pad(freqs, d):
    t = T(d); y = sum(sum(np.sin(2 * np.pi * f * (1 + dt) * t + R.random() * 6) for dt in (-0.004, 0, 0.004)) for f in freqs)
    return lp(y, 1800) * np.minimum(1, t / 0.4) * np.minimum(1, (d - t) / 0.4)
def drum(d=0.6, f=55): t = T(d); return np.sin(2 * np.pi * (f + 60 * np.exp(-t * 20)) * t) * np.exp(-t * 7) + 0.3 * lp(noise(d), 1200) * np.exp(-t * 25)

def music(mood, dur):
    N = int(dur * SR); y = np.zeros(N)
    def at(sig, t, g=1.0):
        i = int(t * SR); j = min(N, i + len(sig))
        if 0 <= i < N: y[i:j] += sig[: j - i] * g
    prog = [(57, 60, 64), (53, 57, 60), (48, 52, 55), (55, 59, 62)]  # Am F C G
    if mood in ('curious', 'playful'):
        bpm = 112 if mood == 'curious' else 124; st = 60 / bpm / 2
        mel = [69, 64, 72, 64, 69, 64, 67, 64, 62, 57, 60, 62, 64, 60, 62, 64]
        k, t = 0, 0.0
        while t < dur:
            at(pluck(NOTE(mel[k % 16]), 0.4), t, 0.35)
            if k % 2 == 0: at(pluck(NOTE(prog[(k // 8) % 4][0] - 12), 0.6), t, 0.6)
            at(hp(noise(0.03), 6000) * np.exp(-T(0.03) * 150), t + st / 2, 0.08)
            t += st; k += 1
    elif mood == 'epic':
        bar = 60 / 90 * 4
        for b in range(int(dur / bar) + 1):
            ch = prog[b % 4]; at(pad([NOTE(n - 12) for n in ch] + [NOTE(ch[0] - 24)], bar + 0.5), b * bar, 0.25)
            for s in (0, 1.5, 2, 3, 3.5): at(drum(0.7, 50), b * bar + s * bar / 4, 0.9 if s in (0, 2) else 0.6)
    elif mood == 'tense':
        st = 60 / 120 / 4
        for k in range(int(dur / st)): at(lp(np.sign(np.sin(2 * np.pi * NOTE(45) * T(st * 0.9))), 700) * np.exp(-T(st * 0.9) * 8), k * st, 0.35)
        for k in range(int(dur / (st * 8))): at(np.sin(2 * np.pi * NOTE(81 + (k % 2)) * T(0.1)) * np.exp(-T(0.1) * 30), k * st * 8, 0.15)
        at(pad([NOTE(57), NOTE(60), NOTE(63)], dur), 0, 0.12)
    elif mood == 'mystic':
        bar = 4.0
        for b in range(int(dur / bar) + 1):
            ch = prog[b % 4]; at(pad([NOTE(n) for n in ch], bar + 1), b * bar, 0.2)
            for i, n in enumerate([ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[1] + 24]): at(np.sin(2 * np.pi * NOTE(n) * T(1.5)) * np.exp(-T(1.5) * 3), b * bar + i * 0.5, 0.18)
    fade = np.clip((dur - np.arange(N) / SR) / 1.2, 0, 1); return y * fade

# ---------------- mix ----------------
def main(proj):
    proj = pathlib.Path(proj); build = proj / "build"
    spec = json.loads((proj / "spec.json").read_text())
    shots = json.loads((build / "shots.json").read_text())
    dur = shots[-1]["t1"]; N = int(dur * SR)
    v, vsr = sf.read(build / "voice.wav")
    if v.ndim > 1: v = v.mean(1)
    if vsr != SR: v = np.interp(np.linspace(0, len(v) - 1, int(len(v) * SR / vsr)), np.arange(len(v)), v)
    voice = np.zeros(N); voice[: min(N, len(v))] = v[:N]
    fx = np.zeros(N)
    def put(sig, t, g):
        i = int(t * SR); j = min(N, i + len(sig))
        if 0 <= i < N: fx[i:j] += sig[: j - i] * g
    by_id = {s["id"]: s for s in spec["shots"]}
    for k, s in enumerate(shots):
        sp = by_id.get(s["id"], {})
        if k > 0 and sp.get("whoosh", False): put(whoosh(), s["t0"] - 0.3, 0.35)  # off by default: cuts are silent
        for f in sp.get("fx", []):
            t = s["t0"] + f.get("time", 0)
            if f["type"] == "explosion": put(boom(), t, 0.9)
            if f["type"] == "lightning": put(thunder(), t + 0.15, 0.8)
            if f["type"] == "dust": put(thud(), t, 0.5)
            if f["type"] == "debris": put(crash(), t, 0.5)
        for e in sp.get("sfx", []):
            put(SFX[e["type"]](), s["t0"] + e.get("t", 0), e.get("gain", 0.5))
    m = spec.get("music", {"mood": "curious"})
    if m.get("file"):
        tmp = build / "music.wav"
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-stream_loop", "-1", "-i", str(proj / m["file"]), "-t", str(dur), "-ac", "1", "-ar", str(SR), str(tmp)], check=True)
        mus, _ = sf.read(tmp); mus = np.pad(mus, (0, max(0, N - len(mus))))[:N]
        mus *= np.clip((dur - np.arange(N) / SR) / 1.2, 0, 1)
    else:
        mus = music(m.get("mood", "curious"), dur) if m.get("mood", "curious") != "none" else np.zeros(N)
    rms = lambda x: np.sqrt(np.mean(x[np.abs(x) > 1e-4] ** 2)) if np.any(np.abs(x) > 1e-4) else 1.0
    voice /= rms(voice) * 8
    if np.any(mus): mus *= rms(voice) / rms(mus) * 10 ** (-(m.get("duck_db", 17)) / 20)
    if np.any(fx): fx *= rms(voice) / rms(fx) * 10 ** (-6 / 20)
    mix = voice + mus + fx
    mix /= max(1.0, np.abs(mix).max() / 0.95)
    sf.write(build / "mix.wav", np.stack([mix, mix], 1), SR, subtype="PCM_16")
    print(f"mix {dur:.2f}s")

if __name__ == "__main__":
    main(sys.argv[1])
