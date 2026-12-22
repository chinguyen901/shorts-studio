#!/usr/bin/env python3
"""Contact sheet for any video (one labelled frame per second), like `engine sheet`. Used by scripts/build.py.

    python scripts/post/review.py <video.mp4> [sheet.jpg]
"""
import pathlib, subprocess, sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from util import ffmpeg  # noqa: E402  (also refreshes PATH)

FONT = HERE.parents[1] / "engine" / "assets" / "fonts" / "Poppins-Bold.ttf"


def sheet(video, dest=None, cols=6, w=216, h=384):
    video = pathlib.Path(video)
    dest = pathlib.Path(dest) if dest else video.with_name("sheet.jpg")
    raw = subprocess.run([ffmpeg(), "-v", "error", "-i", str(video), "-vf", f"fps=1,scale={w}:{h}", "-f", "rawvideo",
                          "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
    frames = np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3)
    rows = (len(frames) + cols - 1) // cols
    im = Image.new("RGB", (cols * w + (cols + 1) * 6, rows * h + (rows + 1) * 6), (19, 13, 28))
    try:
        font = ImageFont.truetype(str(FONT), 22)
    except OSError:
        font = ImageFont.load_default()
    d = ImageDraw.Draw(im)
    for i, f in enumerate(frames):
        x, y = 6 + (i % cols) * (w + 6), 6 + (i // cols) * (h + 6)
        im.paste(Image.fromarray(f), (x, y))
        d.text((x + 8, y + 6), f"{i}s", font=font, fill="white", stroke_width=3, stroke_fill=(19, 13, 28))
    im.save(dest, quality=88)
    print(f"sheet: {dest} ({len(frames)} frames)")
    return dest


if __name__ == "__main__":
    sheet(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
