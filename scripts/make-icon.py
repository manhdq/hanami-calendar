"""Generate the sakura flower icon (assets/icon.png, assets/tray.png)."""
import math, os
from PIL import Image, ImageDraw, ImageFilter

def flower(size):
    s = size * 4  # supersample
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    c = s / 2
    for i in range(5):
        a = math.radians(i * 72 - 90)
        pts = []
        for t in range(0, 181, 4):
            # teardrop petal with a notch at the tip
            th = math.radians(t)
            r = s * 0.44 * math.sin(th) ** 0.9
            notch = 1 - 0.12 * math.exp(-((t - 90) ** 2) / 60)
            ang = a + (th - math.pi / 2) * 0.55
            pts.append((c + math.cos(ang) * r * notch, c + math.sin(ang) * r * notch))
        d.polygon(pts, fill=(255, 183, 206, 255), outline=(232, 110, 150, 255), width=max(2, s // 64))
    d.ellipse([c - s * .09, c - s * .09, c + s * .09, c + s * .09], fill=(255, 120, 160, 255))
    for i in range(5):
        a = math.radians(i * 72 - 54)
        x, y = c + math.cos(a) * s * .13, c + math.sin(a) * s * .13
        d.ellipse([x - s * .025, y - s * .025, x + s * .025, y + s * .025], fill=(255, 230, 120, 255))
    return img.resize((size, size), Image.LANCZOS)

here = os.path.join(os.path.dirname(__file__), "..", "assets")
flower(256).save(os.path.join(here, "icon.png"))
flower(32).save(os.path.join(here, "tray.png"))
print("ok")
