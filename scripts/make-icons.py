"""Builds every app icon from one source image (black mark on white). Usage: python3 scripts/make-icons.py path/to/logo.webp"""
import sys
from PIL import Image, ImageDraw, ImageOps
src = Image.open(sys.argv[1]).convert("L")
mark = ImageOps.invert(src).point(lambda v: 0 if v < 40 else v)          # alpha from darkness, white paper -> transparent
box = mark.getbbox()
mark = mark.crop(box)
black = Image.new("RGBA", mark.size, (23, 23, 23, 255)); black.putalpha(mark)  # #171717 like the source
BG = (255, 255, 255, 255)

def tile(size, fill, rounded=True, bg=BG):
    """Square icon: the mark centred, filling `fill` of the width."""
    im = Image.new("RGBA", (size, size), bg if not rounded else (0, 0, 0, 0))
    if rounded:
        ImageDraw.Draw(im).rounded_rectangle((0, 0, size - 1, size - 1), radius=int(size * 0.22), fill=bg)
    w = int(size * fill); h = int(black.height * w / black.width)
    m = black.resize((w, h), Image.LANCZOS)
    im.alpha_composite(m, ((size - w) // 2, (size - h) // 2))
    return im

P = "public/"
tile(512, 0.62).save(P + "icon-512.png"); tile(192, 0.62).save(P + "icon-192.png"); tile(192, 0.62).save(P + "logo-192.png")
tile(512, 0.46, rounded=False).convert("RGB").save(P + "icon-maskable-512.png")   # maskable: keep inside the 80% safe zone
tile(180, 0.62, rounded=False).convert("RGB").save(P + "apple-touch-icon.png")
tile(32, 0.7).save(P + "favicon-32.png")
R = "android/app/src/main/res/mipmap-%s/"
for d, s in {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}.items():
    tile(s, 0.62, rounded=False).convert("RGB").save(R % d + "ic_launcher.png")
    r = tile(s, 0.62, rounded=False); mask = Image.new("L", (s, s), 0); ImageDraw.Draw(mask).ellipse((0, 0, s - 1, s - 1), fill=255)
    r.putalpha(mask); r.save(R % d + "ic_launcher_round.png")
for d, s in {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}.items():
    tile(s, 0.36, rounded=False).convert("RGB").save(R % d + "ic_launcher_foreground.png")  # adaptive: mark within the central 66%
