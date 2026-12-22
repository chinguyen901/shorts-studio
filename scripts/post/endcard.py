"""Animated "Subscribe" badge with its sound, laid over the last seconds of every video (the story keeps playing).

    overlay(w, h, fps, channel) -> (x, y, frames): RGBA PIL frames of a small corner badge (LENGTH seconds) and where
                                   to put it (top-left, clear of the Shorts buttons on the right and the title below)
    sounds() -> float32 mono at 48 kHz, LENGTH seconds: whoosh in, pop, mouse click, success chime, bell, whoosh out

Timeline (s): 0.00 badge slides in (avatar + red SUBSCRIBE + bell) · 0.75 cursor glides in · 1.15 click ->
SUBSCRIBED ✓ + ripple · 1.6 cursor to bell · 1.95 click -> bell rings · 3.15 slides out · 3.6 end.
Channel settings: <skill>/channel.json {"name", "tagline", "avatar"(optional image path)}.
"""
import json, math, pathlib

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

LENGTH = 3.6
SKILL = pathlib.Path(__file__).resolve().parents[2]
FONTS = SKILL / "engine" / "assets" / "fonts"
SR = 48000


def channel_settings():
    p = SKILL / "channel.json"
    try:
        c = json.loads(p.read_text(encoding="utf-8-sig"))
    except (OSError, ValueError):
        c = {}
    return {"name": c.get("name", ""), "tagline": c.get("tagline") or "New history stories every week",
            "avatar": c.get("avatar", "")}


def _font(name, size):
    try:
        return ImageFont.truetype(str(FONTS / name), size)
    except OSError:
        return ImageFont.load_default()


def _ease_out_back(x, s=1.9):
    x = min(max(x, 0.0), 1.0) - 1
    return 1 + (s + 1) * x ** 3 + s * x ** 2


def _ease(x):
    x = min(max(x, 0.0), 1.0)
    return x * x * (3 - 2 * x)


def _seg(t, a, b):
    return min(max((t - a) / (b - a), 0.0), 1.0)


def _globe(size):
    """Default avatar: a gold globe with meridians on a deep-blue disc."""
    s = size * 4
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((0, 0, s - 1, s - 1), fill=(22, 36, 74, 255), outline=(255, 205, 96, 255), width=s // 22)
    c, r = s / 2, s * 0.33
    lw = s // 40
    gold = (255, 205, 96, 255)
    d.ellipse((c - r, c - r, c + r, c + r), outline=gold, width=lw)
    for k in (0.35, 0.72):
        d.ellipse((c - r * k, c - r, c + r * k, c + r), outline=gold, width=lw)
    d.line((c, c - r, c, c + r), fill=gold, width=lw)
    for y in (-0.5, 0, 0.5):
        half = r * math.sqrt(1 - y * y)
        d.line((c - half, c + y * r, c + half, c + y * r), fill=gold, width=lw)
    return im.resize((size, size), Image.LANCZOS)


def _avatar(path, size):
    try:
        im = Image.open(path).convert("RGBA")
    except (OSError, ValueError):
        return _globe(size)
    side = min(im.size)
    im = im.crop(((im.width - side) // 2, (im.height - side) // 2, (im.width + side) // 2, (im.height + side) // 2))
    im = im.resize((size, size), Image.LANCZOS)
    mask = Image.new("L", (size * 4, size * 4), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, size * 4 - 1, size * 4 - 1), fill=255)
    im.putalpha(mask.resize((size, size), Image.LANCZOS))
    ring = Image.new("RGBA", (size, size))
    ImageDraw.Draw(ring).ellipse((0, 0, size - 1, size - 1), outline=(255, 255, 255, 255), width=max(2, size // 28))
    return Image.alpha_composite(im, ring)


def _cursor(scale):
    pts = [(0, 0), (0, 34), (9, 26), (15, 40), (21, 37), (15, 24), (27, 24)]
    s = scale * 4
    im = Image.new("RGBA", (int(32 * s), int(44 * s)))
    d = ImageDraw.Draw(im)
    poly = [(x * s + 2 * s, y * s + 2 * s) for x, y in pts]
    d.polygon(poly, fill=(255, 255, 255, 255), outline=(20, 14, 28, 255), width=int(2.2 * s))
    return im.resize((int(32 * scale), int(44 * scale)), Image.LANCZOS)


def _bell(size, ring, color=(255, 255, 255, 255)):
    s = size * 4
    im = Image.new("RGBA", (s * 2, s * 2))
    d = ImageDraw.Draw(im)
    c = s
    d.pieslice((c - s * 0.36, c - s * 0.42, c + s * 0.36, c + s * 0.3), 180, 360, fill=color)
    d.polygon([(c - s * 0.36, c - s * 0.06), (c + s * 0.36, c - s * 0.06), (c + s * 0.46, c + s * 0.28),
               (c - s * 0.46, c + s * 0.28)], fill=color)
    d.ellipse((c - s * 0.1, c + s * 0.27, c + s * 0.1, c + s * 0.44), fill=color)
    d.ellipse((c - s * 0.06, c - s * 0.52, c + s * 0.06, c - s * 0.4), fill=color)
    if ring > 0:  # little radiating strokes
        w = int(s * 0.06)
        for side in (-1, 1):
            for k, ang in enumerate((-0.5, 0.0)):
                r0, r1 = s * (0.55 + 0.03 * k), s * (0.72 + 0.03 * k)
                a = ang + (0 if side > 0 else math.pi)
                d.line((c + side * abs(math.cos(a)) * r0, c - 0.1 * s + math.sin(a) * r0,
                        c + side * abs(math.cos(a)) * r1, c - 0.1 * s + math.sin(a) * r1),
                       fill=(255, 205, 96, int(255 * ring)), width=w)
    im = im.rotate(math.degrees(0.35 * ring * math.sin(ring * 30)), resample=Image.BICUBIC, center=(c, c - s * 0.45))
    return im.resize((size * 2 // 1, size * 2 // 1), Image.LANCZOS)


def _paste(base, im, cx, cy, scale=1.0, alpha=1.0):
    if scale <= 0.01 or alpha <= 0.01:
        return
    if scale != 1.0:
        im = im.resize((max(1, int(im.width * scale)), max(1, int(im.height * scale))), Image.BICUBIC)
    if alpha < 1:
        im = im.copy()
        im.putalpha(im.getchannel("A").point(lambda v: int(v * alpha)))
    base.alpha_composite(im, (int(cx - im.width / 2), int(cy - im.height / 2)))


def _text(text, font, fill=(255, 255, 255, 255), stroke=0, stroke_fill=(19, 13, 28, 255)):
    box = font.getbbox(text, stroke_width=stroke)
    im = Image.new("RGBA", (box[2] - box[0] + 4, box[3] - box[1] + 4))
    ImageDraw.Draw(im).text((2 - box[0], 2 - box[1]), text, font=font, fill=fill, stroke_width=stroke,
                            stroke_fill=stroke_fill)
    return im


def _button(w, h, label, font, color, check=False):
    s = 3
    im = Image.new("RGBA", (w * s, h * s))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, h * s * 0.08, w * s - 1, h * s - 1), radius=h * s // 2, fill=(0, 0, 0, 90))
    d.rounded_rectangle((0, 0, w * s - 1, h * s * 0.92), radius=h * s // 2, fill=color)
    im = im.resize((w, h), Image.LANCZOS)
    t = _text(("✓ " if False else "") + label, font)
    if check:
        cw = int(h * 0.42)
        mark = Image.new("RGBA", (cw * 3, cw * 3))
        ImageDraw.Draw(mark).line([(cw * 0.3, cw * 1.6), (cw * 1.1, cw * 2.4), (cw * 2.7, cw * 0.6)],
                                  fill=(255, 255, 255, 255), width=int(cw * 0.42), joint="curve")
        mark = mark.resize((cw, cw), Image.LANCZOS)
        total = cw + int(h * 0.18) + t.width
        x0 = (w - total) // 2
        im.alpha_composite(mark, (x0, int(h * 0.46 - cw / 2)))
        im.alpha_composite(t, (x0 + cw + int(h * 0.18), int(h * 0.46 - t.height / 2)))
    else:
        im.alpha_composite(t, ((w - t.width) // 2, int(h * 0.46 - t.height / 2)))
    return im


def overlay(w, h, fps=30, channel=None):
    """Corner badge: returns (x, y, list of RGBA frames). Sizes follow the video width (1080 = reference)."""
    ch = channel or channel_settings()
    u = w / 1080
    W, H = int(720 * u), int(250 * u)                      # badge canvas (room for cursor and ripple)
    av = int(118 * u)
    avatar = _avatar(ch["avatar"], av) if ch["avatar"] else _globe(av)
    bf = _font("Poppins-ExtraBold.ttf", int(42 * u))
    bw, bh = int(330 * u), int(92 * u)
    red = _button(bw, bh, "SUBSCRIBE", bf, (230, 33, 23, 255))
    grey = _button(bw, bh, "SUBSCRIBED", bf, (72, 70, 84, 255), check=True)
    name = _text(ch["name"], _font("Poppins-Bold.ttf", int(30 * u)), stroke=int(4 * u)) if ch["name"] else None
    cursor = _cursor(2.0 * u)
    cy = int(H * 0.42)
    ax = int(24 * u + av / 2)
    bx = int(ax + av / 2 + 22 * u + bw / 2)
    bellx = int(bx + bw / 2 + 52 * u)
    c1, c2 = 1.15, 1.95
    frames = []
    for f in range(int(round(LENGTH * fps))):
        t = f / fps
        im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        slide = _ease_out_back(_seg(t, 0, 0.4)) - _ease(_seg(t, 3.15, 3.55)) * 1.15
        dx = int((slide - 1) * (bellx + 80 * u))          # slides in from the left edge, out the same way
        alpha = min(1.0, _seg(t, 0, 0.15) * 2) * (1 - _seg(t, 3.35, 3.55))
        if alpha <= 0.01:
            frames.append(im)
            continue
        # soft dark pill behind everything, for contrast on any background
        back = Image.new("RGBA", (W, H))
        ImageDraw.Draw(back).rounded_rectangle((int(8 * u) + dx, cy - int(av * 0.62), bellx + int(48 * u) + dx, cy + int(av * 0.62)),
                                               radius=int(av * 0.62), fill=(12, 10, 24, int(150 * alpha)))
        im.alpha_composite(back)
        _paste(im, avatar, ax + dx, cy, 1.0, alpha)
        s = 1.0
        if c1 <= t < c1 + 0.16:
            s = 1 - 0.09 * math.sin(math.pi * (t - c1) / 0.16)
        _paste(im, grey if t >= c1 + 0.05 else red, bx + dx, cy, s, alpha)
        if c1 <= t < c1 + 0.5:                              # ripple around the button
            r = _seg(t, c1, c1 + 0.5)
            ring = Image.new("RGBA", (int(bw * 1.5), int(bh * 2.2)))
            rw, rh = ring.size
            e = 0.62 + 0.38 * r
            ImageDraw.Draw(ring).rounded_rectangle((rw * (1 - e) / 2, rh * (1 - e) / 2, rw * (1 + e) / 2, rh * (1 + e) / 2),
                                                   radius=int(rh * e / 2), outline=(255, 255, 255, int(210 * (1 - r))),
                                                   width=max(2, int(6 * u * (1 - r) + 1)))
            _paste(im, ring, bx + dx, cy)
        wob = (1 - _seg(t, c2, c2 + 0.9)) * (t >= c2)
        bell = _bell(int(58 * u), wob, (255, 205, 96, 255) if t >= c2 else (255, 255, 255, 255))
        _paste(im, bell, bellx + dx, cy, 1.0, alpha)
        if name is not None:
            _paste(im, name, bx + dx, cy + int(av * 0.62) + name.height // 2 + int(6 * u), 1.0, alpha * _seg(t, 0.3, 0.6))
        if 0.75 <= t < 3.15:                                # cursor: in from below -> button -> bell -> away
            p0, p1, p2 = (bx + 40 * u, H + 40 * u), (bx + 60 * u, cy + 18 * u), (bellx + 8 * u, cy + 14 * u)
            if t < c1:
                q = _ease(_seg(t, 0.75, c1 - 0.04)); x, y = p0[0] + (p1[0] - p0[0]) * q, p0[1] + (p1[1] - p0[1]) * q
            elif t < c2:
                q = _ease(_seg(t, 1.45, c2 - 0.04)); x, y = p1[0] + (p2[0] - p1[0]) * q, p1[1] + (p2[1] - p1[1]) * q
            else:
                q = _ease(_seg(t, 2.4, 3.0)); x, y = p2[0] + 60 * u * q, p2[1] + 200 * u * q
            press = 0.86 if (c1 <= t < c1 + 0.12 or c2 <= t < c2 + 0.12) else 1.0
            _paste(im, cursor, x + cursor.width * 0.4, y + cursor.height * 0.45, press, 1 - _seg(t, 2.7, 3.05))
        frames.append(im)
    x, y = 0, int(h * 0.105)
    return x, y, frames


# ---------------------------------------------------------------- sound
def _t(d):
    return np.arange(int(d * SR)) / SR


def sounds(seed=3):
    """Badge sounds, kept light: they play under the end of the narration."""
    rng = np.random.default_rng(seed)
    from scipy.signal import butter, sosfilt
    out = np.zeros(int(LENGTH * SR))

    def put(sig, at, g):
        i = int(at * SR)
        j = min(len(out), i + len(sig))
        out[i:j] += sig[: j - i] * g

    def bp(x, lo, hi):
        return sosfilt(butter(2, [lo, hi], fs=SR, btype="band", output="sos"), x)

    for at, d, g in ((0.0, 0.35, 0.25), (3.15, 0.35, 0.18)):   # whoosh in / out
        t = _t(d)
        put(bp(rng.standard_normal(len(t)), 400, 5000) * np.sin(np.pi * t / d) ** 2, at, g)
    t = _t(0.16)
    put(np.sin(2 * np.pi * np.cumsum(220 + 700 * np.exp(-t * 30)) / SR) * np.exp(-t * 26), 0.3, 0.4)

    def click(at):
        t = _t(0.05)
        c = bp(rng.standard_normal(len(t)), 1800, 7000) * np.exp(-t * 160) + np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 120) * 0.5
        put(c, at, 0.55)
        put(c, at + 0.075, 0.3)

    click(1.15)
    for i, f in enumerate((1046.5, 1318.5, 1568.0)):
        t = _t(0.5)
        put((np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 8), 1.2 + i * 0.07, 0.18)
    click(1.95)
    t = _t(1.2)
    bell = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * k) for f, a, k in [(1760, 1, 3.5), (2637, 0.5, 4.5), (4400, 0.25, 7)])
    put(bell, 2.0, 0.26)
    put(bell, 2.22, 0.18)
    return (out / (np.abs(out).max() + 1e-9) * 0.7).astype(np.float32)
