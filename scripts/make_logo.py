"""Draws assets/logo.png (512x512): a shipping box sealed with a coin that carries a check mark.
Run: python3 scripts/make_logo.py"""

from pathlib import Path

from PIL import Image, ImageDraw

S = 4  # supersample, then downscale for smooth edges
W = 512 * S
img = Image.new("RGBA", (W, W), (0, 0, 0, 0))
d = ImageDraw.Draw(img)

# background: rounded square, deep green to near black
bg = Image.new("RGBA", (W, W))
bd = ImageDraw.Draw(bg)
for y in range(W):
    t = y / W
    bd.line([(0, y), (W, y)], fill=(int(14 + 6 * (1 - t)), int(46 - 26 * t), int(28 - 14 * t), 255))
mask = Image.new("L", (W, W), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, W - 1, W - 1], radius=110 * S, fill=255)
img.paste(bg, (0, 0), mask)

# the box: front face, top lid, tape
d.polygon([(96 * S, 196 * S), (256 * S, 256 * S), (256 * S, 430 * S), (96 * S, 370 * S)], fill=(214, 170, 96, 255))
d.polygon([(256 * S, 256 * S), (416 * S, 196 * S), (416 * S, 370 * S), (256 * S, 430 * S)], fill=(186, 140, 70, 255))
d.polygon([(96 * S, 196 * S), (256 * S, 136 * S), (416 * S, 196 * S), (256 * S, 256 * S)], fill=(236, 196, 124, 255))
d.polygon([(166 * S, 170 * S), (196 * S, 159 * S), (356 * S, 219 * S), (326 * S, 230 * S)], fill=(250, 232, 190, 255))

# the coin with a check mark, sealing the box
cx, cy, r = 352 * S, 352 * S, 100 * S
d.ellipse([cx - r - 14 * S, cy - r - 14 * S, cx + r + 14 * S, cy + r + 14 * S], fill=(10, 24, 14, 255))
d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(74, 222, 128, 255))
d.ellipse([cx - r + 16 * S, cy - r + 16 * S, cx + r - 16 * S, cy + r - 16 * S], outline=(22, 150, 80, 255), width=7 * S)
pts = ((cx - 42 * S, cy + 2 * S), (cx - 12 * S, cy + 32 * S), (cx + 46 * S, cy - 30 * S))
d.line(pts, fill=(255, 255, 255, 255), width=22 * S, joint="curve")
for x, y in pts:
    d.ellipse([x - 11 * S, y - 11 * S, x + 11 * S, y + 11 * S], fill=(255, 255, 255, 255))

out = Path(__file__).resolve().parents[1] / "assets" / "logo.png"
img.resize((512, 512), Image.LANCZOS).save(out)
print(out)
