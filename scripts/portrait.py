"""Makes the portrait shown on the site from the original cutout.

Only crops (head to hips), enlarges 2x and sharpens lightly, so nothing about the person changes.
Run: python3 scripts/portrait.py   (needs Pillow)
"""
from PIL import Image, ImageChops, ImageFilter

SRC = 'assets/originals/portrait/new_pic.png'
OUT = 'public/portrait/ajai-kumar-2x.webp'
X, W, H = 263, 560, 900

im = Image.open(SRC).convert('RGBa').crop((X, 0, X + W, H)).resize((W * 2, H * 2), Image.LANCZOS).convert('RGBA')
alpha = im.getchannel('A')
rgb = im.convert('RGB')
sharp = rgb.filter(ImageFilter.UnsharpMask(radius=1.8, percent=55, threshold=2))
# Leave the cut edge alone, or sharpening would draw an outline round it.
inside = alpha.point(lambda a: 255 if a > 250 else 0).filter(ImageFilter.MinFilter(7)).filter(ImageFilter.GaussianBlur(2))
out = Image.composite(sharp, rgb, inside)
out.putalpha(alpha)
out.save(OUT, quality=92, alpha_quality=100, method=6)
print(OUT, out.size)
