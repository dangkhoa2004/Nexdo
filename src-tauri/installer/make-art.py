"""Draws the installer artwork from the app icon.

Run from the repository root:  python src-tauri/installer/make-art.py
Writes 24-bit BMP files next to this script; NSIS and WiX need BMP at these exact sizes.
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).parent
ICON = Image.open(HERE.parent / "icons" / "icon.png").convert("RGBA")
FONTS = Path("C:/Windows/Fonts")
S = 4  # draw at 4x, then scale down for smooth edges

TOP = (24, 15, 52)
BOTTOM = (58, 34, 118)
ACCENT = (167, 139, 250)


def font(name: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONTS / name), size * S)


def gradient(w: int, h: int) -> Image.Image:
    img = Image.new("RGB", (w * S, h * S))
    d = ImageDraw.Draw(img)
    for y in range(h * S):
        t = y / (h * S - 1)
        d.line([(0, y), (w * S, y)], fill=tuple(round(a + (b - a) * t) for a, b in zip(TOP, BOTTOM)))
    return img


def glow(img: Image.Image, cx: float, cy: float, r: float, color, alpha: int) -> None:
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).ellipse(
        [(cx - r) * S, (cy - r) * S, (cx + r) * S, (cy + r) * S], fill=(*color, alpha)
    )
    layer = layer.filter(ImageFilter.GaussianBlur(r * S * 0.45))
    img.paste(layer, (0, 0), layer)


def sparkle(d: ImageDraw.ImageDraw, x: float, y: float, r: float, fill) -> None:
    k = r * 0.28
    pts = [(x, y - r), (x + k, y - k), (x + r, y), (x + k, y + k), (x, y + r), (x - k, y + k), (x - r, y), (x - k, y - k)]
    d.polygon([(px * S, py * S) for px, py in pts], fill=fill)


def paste_icon(img: Image.Image, size: int, x: float, y: float, shadow: bool = True) -> None:
    icon = ICON.resize((size * S, size * S), Image.LANCZOS)
    if shadow:
        sh = Image.new("RGBA", img.size, (0, 0, 0, 0))
        mask = icon.split()[3].point(lambda a: a * 0.55)
        sh.paste((10, 4, 30, 255), (round(x * S), round((y + 6) * S)), mask)
        sh = sh.filter(ImageFilter.GaussianBlur(9 * S))
        img.paste(sh, (0, 0), sh)
    img.paste(icon, (round(x * S), round(y * S)), icon)


def centered(d: ImageDraw.ImageDraw, w: int, y: float, text: str, f, fill) -> None:
    tw = d.textlength(text, font=f)
    d.text(((w * S - tw) / 2, y * S), text, font=f, fill=fill)


def side_panel(w: int, h: int) -> Image.Image:
    """The purple art used on the NSIS welcome/finish pages and the left of the MSI dialog."""
    img = gradient(w, h).convert("RGBA")
    glow(img, w * 0.5, h * 0.36, 70, (139, 92, 246), 150)
    glow(img, w * 0.15, h * 0.95, 60, (236, 72, 153), 60)
    d = ImageDraw.Draw(img)
    sparkle(d, w * 0.17, h * 0.12, 5, (221, 214, 254, 220))
    sparkle(d, w * 0.84, h * 0.2, 3.5, (221, 214, 254, 170))
    sparkle(d, w * 0.8, h * 0.6, 2.5, (221, 214, 254, 120))
    size = round(w * 0.66)
    paste_icon(img, size, (w - size) / 2, h * 0.36 - size / 2)
    d = ImageDraw.Draw(img)
    centered(d, w, h * 0.64, "Nexdo", font("seguisb.ttf", 22), (255, 255, 255))
    centered(d, w, h * 0.64 + 34, "Your Next Move,", font("segoeui.ttf", 10), (221, 214, 254))
    centered(d, w, h * 0.64 + 49, "Made Simple.", font("segoeui.ttf", 10), (221, 214, 254))
    d.rounded_rectangle(
        [(w / 2 - 14) * S, (h - 26) * S, (w / 2 + 14) * S, (h - 23) * S], radius=2 * S, fill=(*ACCENT, 200)
    )
    return img


def save(img: Image.Image, w: int, h: int, name: str) -> None:
    img.convert("RGB").resize((w, h), Image.LANCZOS).save(HERE / name, "BMP")
    print("wrote", name, (w, h))


# NSIS welcome / finish page sidebar: 164x314.
save(side_panel(164, 314), 164, 314, "nsis-sidebar.bmp")

# NSIS page header, shown on the right of the white header band: 150x57.
hdr = Image.new("RGBA", (150 * S, 57 * S), (255, 255, 255, 255))
paste_icon(hdr, 40, 150 - 40 - 8, 8.5, shadow=False)
save(hdr, 150, 57, "nsis-header.bmp")

# MSI dialog background (welcome and finish): art on the left 164 px, white where the text goes.
dlg = Image.new("RGBA", (493 * S, 312 * S), (255, 255, 255, 255))
dlg.paste(side_panel(164, 312), (0, 0))
save(dlg, 493, 312, "wix-dialog.bmp")

# MSI top banner on the other pages: white for the title text, the icon on the right: 493x58.
ban = Image.new("RGBA", (493 * S, 58 * S), (255, 255, 255, 255))
bd = ImageDraw.Draw(ban)
bd.rectangle([0, 57 * S, 493 * S, 58 * S], fill=(237, 233, 254))
paste_icon(ban, 42, 493 - 42 - 10, 8, shadow=False)
save(ban, 493, 58, "wix-banner.bmp")
