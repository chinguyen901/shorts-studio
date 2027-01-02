#!/usr/bin/env python3
"""Music bed + sound effects + voice mix -> build/mix.wav.

Music (made in code by scripts/post/music.py, no licence questions):
       spec.music = {"mood": "heist"}                                      one mood for the whole video
                  | {"cues": [{"at": "A", "mood": "heist"}, {"at": "M", "mood": "playful", "drop": true}]}
                     mood changes at shot marks (or seconds); "drop" pauses the music just before that moment
                  | {"mood": "none"} | {"file": "music/track.mp3"} (royalty-free file in the project)
       moods: documentary curious mystic tense heist epic triumphant playful sad. "duck_db" (default 17): how far
       under the voice the music sits.
SFX:   booms for explosions, thunder for lightning, etc. (no automatic cut sound; "whoosh": true on a shot adds one)
       plus any shot "sfx": [{"type": "boom", "t": 0.4, "gain": 0.5}]  (t relative to shot start)
"""
import json, sys, pathlib, subprocess
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent / "post"))
from music import score_cues  # noqa: E402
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

def clap(d=0.5):
    """two hand claps"""
    y = np.zeros(int(d * SR))
    for at in (0.0, 0.2):
        s = bp(noise(0.12), 900, 3500) * np.exp(-T(0.12) * 45); i = int(at * SR); y[i:i + len(s)] += s[: len(y) - i]
    return norm(y)
def magic(d=1.6):
    """a rising shimmer: something appears or vanishes"""
    y = np.zeros(int(d * SR))
    for k, f in enumerate((784, 988, 1175, 1568, 1976, 2349, 3136)):
        i = int(k * 0.07 * SR); t = T(d - k * 0.07)
        y[i:i + len(t)] += (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2.01 * t)) * np.exp(-t * 4)
    return norm(y)

def crunch(d=0.35):
    """a bite into toast: a few dry cracks"""
    y = np.zeros(int(d * SR))
    for at, g in ((0.0, 1.0), (0.05, 0.6), (0.11, 0.8), (0.19, 0.45)):
        s = bp(noise(0.05), 1500, 7000) * np.exp(-T(0.05) * 90) * g; i = int(at * SR); y[i:i + len(s)] += s[: len(y) - i]
    return norm(y)
def scribble(d=1.4):
    """a crayon on paper: rough strokes back and forth"""
    t = T(d); stroke = np.abs(np.sin(2 * np.pi * 3.2 * t + 0.6 * np.sin(2 * np.pi * 1.1 * t))) ** 0.6
    return norm(bp(noise(d), 1200, 5200) * stroke * np.minimum(1, t / 0.05) * np.minimum(1, (d - t) / 0.1)) * 0.6
def knock(d=0.6):
    """two knocks on a wooden door"""
    y = np.zeros(int(d * SR))
    for at in (0.0, 0.22):
        t = T(0.14); s = (np.sin(2 * np.pi * 180 * t) + 0.6 * np.sin(2 * np.pi * 320 * t)) * np.exp(-t * 40) + bp(noise(0.14), 300, 1500) * np.exp(-t * 60)
        i = int(at * SR); y[i:i + len(s)] += s[: len(y) - i]
    return norm(y)
def scrape(d=0.7):
    """a chair leg dragged on a floor"""
    t = T(d); return norm(bp(noise(d), 180, 900) * (0.6 + 0.4 * np.sin(2 * np.pi * 23 * t)) * np.sin(np.pi * t / d) ** 0.5)

SFX = {k: v for k, v in globals().items() if callable(v) and k in ['whoosh', 'boom', 'thunder', 'crash', 'shing', 'clang', 'ding', 'bell', 'horn', 'click', 'pop', 'womp', 'hiss', 'gunshot', 'splash', 'crowd', 'heartbeat', 'thud', 'drumroll', 'tick', 'swoosh_up', 'clap', 'magic', 'crunch', 'scribble', 'knock', 'scrape']}

# ---------------- dread (the "ambient" layer: its level is set against the voice, not against the other effects) ----------------
def breath(d=3.0, rate=0.45):
    """Frightened breathing: a bright inhale, a longer darker exhale, rate = breaths a second."""
    y = np.zeros(int(d * SR)); t0 = 0.0
    while t0 < d - 0.3:
        per = 1.0 / rate
        for start, length, lo, hi, g in ((0.0, 0.40, 700, 3200, 0.7), (0.47, 0.50, 250, 1600, 1.0)):
            n = int(per * length * SR); i = int((t0 + per * start) * SR)
            if n < 100 or i >= len(y): continue
            u = np.linspace(0, 1, n); e = np.sin(np.pi * u) ** 1.6 * (1 + 0.18 * np.sin(2 * np.pi * 17 * u * per * length))
            s = bp(noise(n / SR), lo, hi)[:n]
            s = s * e[:len(s)] * g
            y[i:i + len(s)] += s[: len(y) - i]
        t0 += per
    return norm(y)
def drone(d=8.0):
    t = T(d); y = sum(a * np.sin(2 * np.pi * f * t + p) for f, a, p in [(46, 1, 0), (48.7, 0.8, 1.0), (69.3, 0.35, 2.0), (138.6, 0.08, 0)])
    y += lp(noise(d), 180) * 1.5
    return norm(y * (0.75 + 0.25 * np.sin(2 * np.pi * 0.23 * t)) * np.minimum(1, t / 1.2) * np.minimum(1, (d - t) / 1.2))
def buzz(d=1.0):
    """A dying lamp: mains hum that cuts in and out, with sparks."""
    t = T(d); hum = np.sign(np.sin(2 * np.pi * 100 * t)) * 0.4 + np.sin(2 * np.pi * 200 * t)
    gate = (lp((R.random(len(t)) > 0.5).astype(float) - 0.5, 14) > 0).astype(float)
    sparks = hp(noise(d), 3500) * (R.random(len(t)) > 0.996) * 9
    return norm((bp(hum, 90, 2500) * gate + lp(sparks, 7000)) * np.minimum(1, (d - t) / 0.1))
def creak(d=1.3):
    """A dry hinge: stick-slip pulses whose rate wanders, through two resonances."""
    t = T(d); rate = 38 + 55 * np.sin(np.pi * t / d) + 9 * np.sin(2 * np.pi * 3.1 * t)
    pulses = (np.diff(np.floor(np.cumsum(rate) / SR), prepend=0) > 0).astype(float)
    y = bp(pulses, 420, 640) + 0.6 * bp(pulses, 1100, 1700)
    return norm(y * np.sin(np.pi * t / d) ** 0.7)

def rain(d=4.0):
    t = T(d); y = bp(noise(d), 700, 8000) * (0.85 + 0.15 * np.sin(2 * np.pi * 0.7 * t)) + lp(noise(d), 400) * 0.5
    return norm(y * np.minimum(1, t / 0.4) * np.minimum(1, (d - t) / 0.4)) * 0.6

def birds(d=4.0):
    """morning birds: short rising chirps over silence"""
    y = np.zeros(int(d * SR)); t0 = 0.15
    while t0 < d - 0.5:
        for k in range(int(2 + R.random() * 3)):
            t = T(0.09); f = 2600 + R.random() * 1600; s = np.sin(2 * np.pi * np.cumsum(f * (1 + 1.6 * t)) / SR) * np.sin(np.pi * t / 0.09) ** 2
            i = int((t0 + k * 0.13) * SR); y[i:i + len(s)] += s[: max(0, len(y) - i)]
        t0 += 0.8 + R.random() * 1.1
    return norm(y) * 0.25
def fridge(d=4.0):
    """the hum of a kitchen at night"""
    t = T(d); y = np.sin(2 * np.pi * 100 * t) * 0.5 + np.sin(2 * np.pi * 200 * t) * 0.15 + lp(noise(d), 250) * 0.8
    return norm(y * np.minimum(1, t / 0.5) * np.minimum(1, (d - t) / 0.5)) * 0.2

AMBIENT = {"birds": birds, "fridge": fridge, "rain": rain, "breath": breath, "drone": drone, "buzz": buzz, "creak": creak, "heartbeat": heartbeat}

# ---------------- music ----------------
def music_cues(m, shots):
    """spec.music -> ([(t, mood)], [drop times]); "at" is a shot id or seconds."""
    t0 = {s["id"]: s["t0"] for s in shots}
    at = lambda a: float(t0.get(a, 0.0)) if isinstance(a, str) else float(a or 0)
    cues = [(at(c.get("at", 0)), c.get("mood", "documentary")) for c in m.get("cues") or []]
    if not cues: cues = [(0.0, m.get("mood", "curious"))]
    if min(t for t, _ in cues) > 0: cues.append((0.0, cues[0][1]))
    drops = [at(c.get("at")) for c in m.get("cues") or [] if c.get("drop")]
    return sorted(cues), drops


# ---------------- mix ----------------
def main(proj):
    proj = pathlib.Path(proj); build = proj / "build"
    spec = json.loads((proj / "spec.json").read_text(encoding="utf-8"))
    shots = json.loads((build / "shots.json").read_text())
    dur = shots[-1]["t1"]; N = int(dur * SR)
    v, vsr = sf.read(build / "voice.wav")
    if v.ndim > 1: v = v.mean(1)
    if vsr != SR: v = np.interp(np.linspace(0, len(v) - 1, int(len(v) * SR / vsr)), np.arange(len(v)), v)
    voice = np.zeros(N); voice[: min(N, len(v))] = v[:N]
    fx = np.zeros(N); amb = np.zeros(N)
    def put(sig, t, g, track=None):
        track = fx if track is None else track
        i = int(t * SR); j = min(N, i + len(sig))
        if 0 <= i < N: track[i:j] += sig[: j - i] * g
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
            t, g = s["t0"] + e.get("t", 0), e.get("gain", 0.5)
            if "d" in e and e["type"] in AMBIENT:   # a sound with a length goes on the ambient layer
                kw = {k: e[k] for k in ("d", "rate") if k in e and (k == "d" or e["type"] == "breath")}
                if e["type"] == "heartbeat": kw = {}
                put(AMBIENT[e["type"]](**kw), t, g, amb)
            else:   # an ambient sound without "d" plays at its own default length
                make = SFX.get(e["type"]) or AMBIENT.get(e["type"])
                if make: put(make(), t, g, fx if e["type"] in SFX else amb)
                else: print(f"WARNING: shot {s['id']}: unknown sfx type {e['type']!r}, skipped", flush=True)
    m = spec.get("music", {"mood": "curious"})
    if m.get("file"):
        tmp = build / "music.wav"
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-stream_loop", "-1", "-i", str(proj / m["file"]), "-t", str(dur), "-ac", "1", "-ar", str(SR), str(tmp)], check=True)
        mus, _ = sf.read(tmp); mus = np.pad(mus, (0, max(0, N - len(mus))))[:N]
        mus *= np.clip((dur - np.arange(N) / SR) / (2.5 if (spec.get('voice') or {}).get('provider') == 'none' else 1.2), 0, 1)
    else:
        if m.get("mood") == "none": mus = np.zeros(N)
        else:
            cues, drops = music_cues(m, shots)
            try: end_at = json.loads((build / "words.json").read_text())["words"][-1]["e"] + 0.3
            except Exception: end_at = dur - 1.0
            mus = score_cues(cues, dur, min(end_at, dur), drops=drops).mean(1)[:N]
            mus = np.pad(mus, (0, max(0, N - len(mus))))
    try: holds = json.loads((build / "timing.json").read_text()).get("holds") or []
    except (OSError, ValueError): holds = []
    rms = lambda x: np.sqrt(np.mean(x[np.abs(x) > 1e-4] ** 2)) if np.any(np.abs(x) > 1e-4) else 1.0
    silent = (spec.get("voice") or {}).get("provider") == "none"   # no narration (Try to Best): the music is the soundtrack
    if silent:
        voice[:] = 0
        if np.any(mus): mus *= 0.5 / (np.abs(mus).max() + 1e-9)   # the final loudnorm (build.py) brings it to -14 LUFS, like the reference videos
        holds = []
    else:
        voice /= rms(voice) * 8
        if np.any(mus): mus *= rms(voice) / rms(mus) * 10 ** (-(m.get("duck_db", 17)) / 20)
    if holds:   # [[hold N]]: the music steps back so the quiet (and the ambient sounds) can be heard
        x = np.arange(N) / SR; dip = np.ones(N)
        for a, b in holds: dip = np.minimum(dip, np.interp(x, [a - 0.3, a, b, b + 0.4], [1, 0.3, 0.3, 1]))
        mus = mus * dip
    if np.any(fx): fx *= (rms(voice) if not silent else 0.05) / rms(fx) * 10 ** (-6 / 20)
    if np.any(amb): amb *= (rms(voice) if not silent else 0.05) * 3.0   # a gain of 1 peaks about three times the voice's level
    mix = voice + mus + fx + amb
    mix /= max(1.0, np.abs(mix).max() / 0.95)
    sf.write(build / "mix.wav", np.stack([mix, mix], 1), SR, subtype="PCM_16")
    print(f"mix {dur:.2f}s")

if __name__ == "__main__":
    main(sys.argv[1])
