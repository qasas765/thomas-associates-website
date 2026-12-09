"""Navy and gold app icon and splash for Safety Management."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "resources"
OUT.mkdir(exist_ok=True)

NAVY = (10, 37, 64, 255)
GOLD = (201, 162, 39, 255)
WHITE = (255, 255, 255, 255)


def icon(size):
    img = Image.new("RGBA", (size, size), NAVY)
    d = ImageDraw.Draw(img)
    m = int(size * 0.12)
    d.rounded_rectangle([m, m, size - m, size - m], radius=int(size * 0.18), outline=GOLD, width=max(2, size // 48))
    # Clipboard body
    x0, y0 = int(size * 0.30), int(size * 0.28)
    x1, y1 = int(size * 0.70), int(size * 0.76)
    d.rounded_rectangle([x0, y0, x1, y1], radius=int(size * 0.04), fill=WHITE)
    clip_w = int(size * 0.16)
    d.rounded_rectangle(
        [(size - clip_w) // 2, int(size * 0.22), (size + clip_w) // 2, int(size * 0.34)],
        radius=int(size * 0.03),
        fill=GOLD,
    )
    # Check mark
    stroke = max(3, size // 28)
    d.line(
        [(int(size * 0.38), int(size * 0.52)), (int(size * 0.46), int(size * 0.62)), (int(size * 0.62), int(size * 0.42))],
        fill=NAVY,
        width=stroke,
        joint="curve",
    )
    return img


def splash(size):
    img = Image.new("RGBA", (size, size), NAVY)
    mark = icon(int(size * 0.42))
    img.paste(mark, ((size - mark.width) // 2, (size - mark.height) // 2 - int(size * 0.04)), mark)
    d = ImageDraw.Draw(img)
    d.rectangle([int(size * 0.35), int(size * 0.74), int(size * 0.65), int(size * 0.752)], fill=GOLD)
    return img


icon(1024).save(OUT / "icon.png")
splash(2732).save(OUT / "splash.png")
print("wrote", OUT / "icon.png", "and splash.png")
