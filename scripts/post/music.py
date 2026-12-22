"""Background music made in code: no samples, no licence questions (safe for monetised channels).

    from music import score
    stereo = score("documentary", seconds=64.0, end_at=60.5)   # float32 N x 2 at 48 kHz, peak ~0.5

Moods: documentary (default: low strings, soft frame drum), epic (bigger drums), tense (pulse, dark pad),
curious (light plucks), mystic (slow bells), playful (bouncy major plucks), heist (sneaky minor groove),
sad (slow strings, no drums), triumphant (major, big drums). `end_at` = when the narration ends: the score lands on
a final chord there and swells a little after the last word.

    score_cues([(0, "heist"), (41.7, "playful")], seconds=64, end_at=61, drops=[41.7])
mood changes at story beats with a short crossfade; a drop silences the music for ~0.6 s before that moment
(the beat before a punchline) and brings it back on the word.
"""
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
NOTE = lambda n: 440.0 * 2 ** ((n - 69) / 12)


def _lp(x, f, order=2):
    return sosfilt(butter(order, min(f, SR / 2 - 200), fs=SR, output="sos"), x)


def _hp(x, f, order=2):
    return sosfilt(butter(order, f, fs=SR, btype="high", output="sos"), x)


def _t(d):
    return np.arange(int(d * SR)) / SR


def _saw(f, t, rng):
    ph = rng.random()
    return 2 * ((f * t + ph) % 1.0) - 1


class Track:
    def __init__(self, seconds, seed):
        self.n = int(seconds * SR)
        self.out = np.zeros((self.n, 2))
        self.rng = np.random.default_rng(seed)

    def put(self, sig, at, gain=1.0, pan=0.0):
        i = int(at * SR)
        if i >= self.n or len(sig) == 0:
            return
        j = min(self.n, i + len(sig))
        s = sig[max(0, -i): j - i] * gain
        i = max(0, i)
        self.out[i:i + len(s), 0] += s * np.sqrt(0.5 - 0.45 * pan)
        self.out[i:i + len(s), 1] += s * np.sqrt(0.5 + 0.45 * pan)

    # ---- instruments
    def strings(self, notes, d, bright=1400):
        t = _t(d)
        y = sum(_saw(NOTE(n) * (1 + dt), t, self.rng) for n in notes for dt in (-0.0035, 0.0, 0.0041))
        y = _lp(y, bright, 2) / (3 * len(notes))
        a = np.minimum(1, t / 0.7) * np.minimum(1, (d - t) / 0.8)
        return y * np.clip(a, 0, 1) * (1 + 0.06 * np.sin(2 * np.pi * 5.1 * t))

    def cello(self, n, d=0.32):
        t = _t(d)
        y = _lp(_saw(NOTE(n), t, self.rng) + 0.5 * _saw(NOTE(n) * 1.003, t, self.rng), 900)
        return y * np.minimum(1, t / 0.012) * np.exp(-t * 6.5)

    def drum(self, f=58, d=0.9, hard=1.0):
        t = _t(d)
        body = np.sin(2 * np.pi * np.cumsum(f + 70 * hard * np.exp(-t * 28)) / SR) * np.exp(-t * 5.5)
        skin = _lp(self.rng.standard_normal(len(t)), 1500) * np.exp(-t * 30) * 0.35 * hard
        return body + skin

    def shaker(self, d=0.07):
        t = _t(d)
        return _hp(self.rng.standard_normal(len(t)), 5000) * np.exp(-t * 70)

    def pluck(self, n, d=0.9):
        f = NOTE(n)
        period = max(2, int(SR / f))
        buf = self.rng.uniform(-1, 1, period)
        blocks = []
        for _ in range(int(d * SR) // period + 1):
            blocks.append(buf.copy())
            buf = 0.995 * 0.5 * (buf + np.roll(buf, -1))
        return np.concatenate(blocks)[: int(d * SR)]

    def bell(self, n, d=2.4):
        t = _t(d)
        f = NOTE(n)
        return sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * k) for m, a, k in
                   [(1, 1, 1.4), (2.76, 0.42, 2.3), (5.4, 0.2, 3.6), (8.9, 0.08, 5)])

    def swell(self, d=1.6):
        t = _t(d)
        noise = self.rng.standard_normal(len(t))
        u = (t / d) ** 2                  # opens up from dark to bright
        y = _lp(noise, 700) * (1 - u) + _lp(noise, 3700) * u * 0.6
        return y * (t / d) ** 2.2 * 0.5


# D minor family: i  VI  III  VII  (Dm Bb F C) and a darker set for tense
PROGS = {
    "documentary": [(50, 57, 62, 65), (46, 53, 58, 62), (41, 53, 57, 60), (48, 55, 60, 64)],
    "epic": [(50, 57, 62, 65), (46, 53, 58, 62), (48, 55, 60, 64), (45, 52, 57, 61)],
    "tense": [(50, 57, 62, 65), (50, 56, 62, 65), (49, 56, 61, 64), (50, 57, 62, 65)],
    "curious": [(50, 57, 62, 65), (43, 55, 58, 62), (46, 53, 58, 62), (45, 52, 57, 61)],
    "mystic": [(50, 57, 62, 69), (46, 58, 62, 65), (43, 55, 62, 67), (45, 57, 61, 64)],
    "playful": [(48, 55, 60, 64), (45, 52, 57, 60), (41, 53, 57, 60), (43, 55, 59, 62)],      # C Am F G
    "heist": [(45, 52, 57, 60), (45, 52, 57, 60), (41, 53, 57, 60), (40, 52, 56, 59)],        # Am Am F E
    "sad": [(45, 57, 60, 64), (41, 57, 60, 65), (48, 55, 60, 64), (43, 55, 59, 62)],          # Am F C G, slow
    "triumphant": [(48, 55, 60, 64), (43, 55, 59, 62), (45, 57, 60, 64), (41, 53, 57, 60)],   # C G Am F
}
BPM = {"documentary": 92, "epic": 96, "tense": 112, "curious": 108, "mystic": 70, "playful": 118, "heist": 100, "sad": 66, "triumphant": 100}
MOODS = tuple(PROGS)


def score(mood="documentary", seconds=60.0, end_at=None, seed=7):
    mood = mood if mood in PROGS else "documentary"
    end_at = min(seconds, end_at if end_at else seconds)
    tr = Track(seconds, seed)
    beat = 60 / BPM[mood]
    bar = 4 * beat
    prog = PROGS[mood]
    bars = int(np.ceil(end_at / bar))
    for b in range(bars):
        t0 = b * bar
        ch = prog[b % 4]
        build = min(1.0, 0.45 + b / 6)            # start sparse, fill in over ~6 bars
        tr.put(tr.strings([n for n in ch[1:]], bar + 0.9), t0, 0.55, -0.2)
        tr.put(tr.strings([ch[0] - 12], bar + 0.9, 600), t0, 0.5, 0.15)
        if mood in ("documentary", "epic", "tense"):
            steps = 8 if mood != "tense" else 16
            for s in range(steps):
                n = ch[0] - 12 + (7 if mood == "documentary" and s % 4 == 3 else 0)
                tr.put(tr.cello(n, 0.28 if steps == 8 else 0.15), t0 + s * bar / steps, 0.32 * build, 0.25)
        if mood in ("documentary", "epic"):
            hits = [0, 2.5] if mood == "documentary" else [0, 1.5, 2, 3, 3.5]
            for h in hits:
                tr.put(tr.drum(52 if h == 0 else 62, hard=1.2 if mood == "epic" else 0.8), t0 + h * beat,
                       (0.75 if h == 0 else 0.5) * build)
            for s in range(8):
                tr.put(tr.shaker(), t0 + (s + 0.5) * beat / 2, 0.05 * build, 0.5 * (-1) ** s)
        if mood == "tense":
            tr.put(tr.drum(48, 1.4, 0.5), t0, 0.5)
            tr.put(np.sin(2 * np.pi * NOTE(ch[3] + 12) * _t(0.25)) * np.exp(-_t(0.25) * 14), t0 + 3 * beat, 0.08, 0.6)
        if mood == "curious":
            arp = [ch[1] + 12, ch[2] + 12, ch[3] + 12, ch[2] + 12]
            for s in range(8):
                tr.put(tr.pluck(arp[s % 4], 0.6), t0 + s * beat / 2, 0.22, -0.35 + 0.1 * (s % 3))
            tr.put(tr.drum(70, 0.4, 0.5), t0, 0.35)
            tr.put(tr.drum(70, 0.4, 0.5), t0 + 2 * beat, 0.3)
        if mood == "mystic":
            for i, n in enumerate([ch[1] + 12, ch[2] + 12, ch[3] + 12, ch[2] + 24]):
                tr.put(tr.bell(n), t0 + i * beat, 0.07, -0.5 + i * 0.33)
        if mood == "playful":   # bouncing bass (root / octave) + short staccato arp + light kick and shaker
            for s_ in range(4):
                tr.put(tr.pluck(ch[0] - 12 + (12 if s_ % 2 else 0), 0.35), t0 + s_ * beat, 0.45, -0.1)
            arp = [ch[1] + 12, ch[2] + 12, ch[3] + 12, ch[2] + 12, ch[1] + 24, ch[3] + 12, ch[2] + 12, ch[3] + 12]
            for s_ in range(8):
                if s_ % 4 != 3: tr.put(tr.pluck(arp[s_], 0.22), t0 + s_ * beat / 2, 0.2, 0.35 - 0.1 * (s_ % 3))
            for h in (0, 2): tr.put(tr.drum(66, 0.35, 0.7), t0 + h * beat, 0.4 * build)
            for s_ in range(8): tr.put(tr.shaker(), t0 + (s_ + 0.5) * beat / 2, 0.05, 0.5 * (-1) ** s_)
        if mood == "heist":     # sneaky walking bass in eighths, off-beat string stabs, ticking shaker, low kick
            walk = [0, 0, 12, 0, 7, 0, 10, 12]
            for s_ in range(8):
                tr.put(tr.pluck(ch[0] - 12 + walk[s_], 0.3), t0 + s_ * beat / 2, 0.5 if s_ % 2 == 0 else 0.35, -0.15)
            for s_ in (1, 3): tr.put(tr.strings(list(ch[1:]), 0.18, 2400), t0 + (s_ + 0.5) * beat, 0.5 * build, 0.3)
            for s_ in range(16): tr.put(tr.shaker(0.04), t0 + s_ * beat / 4, (0.07 if s_ % 4 == 2 else 0.035) * build, 0.6)
            for h in (0, 1.5): tr.put(tr.drum(50, 0.7, 0.8), t0 + h * beat, 0.55 * build)
        if mood == "sad":       # a slow bell melody over the strings
            for i, n in enumerate([ch[3] + 12, ch[2] + 12]):
                tr.put(tr.bell(n, 3.0), t0 + i * 2 * beat, 0.05, -0.3 + 0.6 * i)
        if mood == "triumphant":
            for s_ in range(8): tr.put(tr.cello(ch[0] - 12 + (7 if s_ % 2 else 0), 0.26), t0 + s_ * bar / 8, 0.32 * build, 0.25)
            for h in (0, 1, 2, 2.5, 3): tr.put(tr.drum(52 if h in (0, 2) else 64, hard=1.2), t0 + h * beat, (0.8 if h in (0, 2) else 0.45) * build)
            tr.put(tr.bell(ch[3] + 12, 1.8), t0, 0.05, 0.4)
        if b % 4 == 3 and b < bars - 1:
            tr.put(tr.swell(bar / 2), t0 + bar / 2, 0.12)
    # landing: big final chord where the narration ends, carrying to the end of the video
    final = prog[0]
    tail = max(1.5, seconds - end_at + 0.5)
    tr.put(tr.swell(1.2), end_at - 1.2, 0.15)
    tr.put(tr.strings([n for n in final[1:]] + [final[1] + 12], tail, 2200), end_at, 0.7)
    tr.put(tr.strings([final[0] - 12, final[0]], tail, 700), end_at, 0.6)
    if mood not in ("mystic", "sad"):
        tr.put(tr.drum(46, 1.6, 1.4), end_at, 0.9)
    y = tr.out
    # fade-in, fade-out at the very end, soft room
    n = len(y)
    env = np.minimum(1, np.arange(n) / (0.35 * SR)) * np.clip((n - np.arange(n)) / (0.9 * SR), 0, 1)
    y *= env[:, None]
    for dt, g in [(0.083, 0.18), (0.151, 0.12), (0.263, 0.07)]:
        i = int(dt * SR)
        y[i:] += y[:-i, ::-1] * g
    return (y / (np.abs(y).max() + 1e-9) * 0.5).astype(np.float32)


def score_cues(cues, seconds=60.0, end_at=None, seed=7, drops=(), fade=0.8):
    """cues: [(t, mood), ...] sorted by t (first at 0). Each mood is rendered over the whole length and crossfaded in
    at its cue; only the last one lands on the final chord. drops: times where the music pauses for 0.6 s first."""
    cues = sorted((max(0.0, float(t)), m if m in PROGS else "documentary") for t, m in cues) or [(0.0, "documentary")]
    end_at = min(seconds, end_at or seconds)
    n = int(seconds * SR); ts = np.arange(n) / SR
    tracks = {}
    for i, (_, m) in enumerate(cues):
        last = i == len(cues) - 1
        key = (m, last)
        if key not in tracks: tracks[key] = score(m, seconds, end_at if last else seconds, seed)[:n]
    out = np.zeros((n, 2), np.float32)
    for i, (t, m) in enumerate(cues):
        t_next = cues[i + 1][0] if i + 1 < len(cues) else seconds + 1
        rise = np.ones(n) if i == 0 else np.clip((ts - t + fade / 2) / fade, 0, 1)
        fall = np.clip((t_next + fade / 2 - ts) / fade, 0, 1) if i + 1 < len(cues) else np.ones(n)
        out += tracks[(m, i == len(cues) - 1)] * (rise * fall)[:, None]
    g = np.ones(n)
    for d in drops:   # stop-time before a punchline: quick fade out, silence, back in on the word
        g *= 1 - np.clip((ts - (d - 0.75)) / 0.15, 0, 1) * np.clip((d + 0.05 - ts) / 0.05, 0, 1)
    return (out * g[:, None]).astype(np.float32)


if __name__ == "__main__":
    import sys, soundfile as sf
    mood = sys.argv[1] if len(sys.argv) > 1 else "documentary"
    sf.write(f"music-{mood}.wav", score(mood, 20, 17), SR)
    print("wrote", f"music-{mood}.wav")
