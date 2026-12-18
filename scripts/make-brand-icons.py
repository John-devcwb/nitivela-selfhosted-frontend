#!/usr/bin/env python3
"""Gera favicon, ícones do PWA e imagem de compartilhamento da Nitivela.

A marca é a fita contínua aprovada em 17/12/2026: um caminho único que sobe,
dobra e termina em luz. Mesma geometria do componente NitivelaMark.

Uso: python3 scripts/make-brand-icons.py
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

PUBLIC = Path(__file__).resolve().parents[1] / "public"
SS = 4

PETROL = (11, 61, 66)       # #0B3D42
TEAL = (21, 145, 123)       # #15917B
MINT = (143, 203, 128)      # #8FCB80
AMBER = (233, 169, 74)      # #E9A94A
OFF_WHITE = (247, 245, 240) # #F7F5F0
STOPS = [(0.0, TEAL), (0.45, (94, 184, 145)), (0.78, MINT), (1.0, AMBER)]
STOPS_LIGHT_BG = [(0.0, PETROL), (0.42, TEAL), (0.76, MINT), (1.0, AMBER)]

# Segmentos cúbicos da fita, na caixa 100x100 do componente.
SEGMENTS = [
    ((24, 84), (18, 50), (30, 20), (52, 20)),
    ((52, 20), (72, 20), (78, 38), (64, 52)),
    ((64, 52), (50, 66), (34, 70), (36, 84)),
    ((36, 84), (38, 94), (58, 92), (68, 78)),
    ((68, 78), (78, 64), (80, 42), (88, 24)),
]


def bezier(p0, p1, p2, p3, steps=90):
    points = []
    for i in range(steps + 1):
        t = i / steps
        u = 1 - t
        points.append((
            u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0],
            u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1],
        ))
    return points


def ribbon_points():
    points = []
    for segment in SEGMENTS:
        points.extend(bezier(*segment)[1:] if points else bezier(*segment))
    return points


def color_at(t, stops):
    for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
        if t <= t1:
            k = 0 if t1 == t0 else (t - t0) / (t1 - t0)
            return tuple(round(c0[i] + (c1[i] - c0[i]) * k) for i in range(3))
    return stops[-1][1]


def draw_ribbon(draw, box, width_ratio=0.17, stops=STOPS):
    """Desenha a fita dentro de box=(x, y, lado), já em pixels do canvas."""
    x, y, side = box
    points = ribbon_points()
    width = side * width_ratio
    # A caixa do desenho vai de 6 a 100 em x e de 4 a 100 em y no SVG.
    scaled = [(x + (px - 6) / 94 * side, y + (py - 4) / 96 * side) for px, py in points]
    for i, (px, py) in enumerate(scaled):
        color = color_at(i / (len(scaled) - 1), stops)
        r = width / 2
        draw.ellipse([px - r, py - r, px + r, py + r], fill=color)


def render_icon(size, scale=1.0):
    canvas = size * SS
    img = Image.new("RGB", (canvas, canvas), PETROL)
    draw = ImageDraw.Draw(img)
    side = canvas * 0.72 * scale
    offset = (canvas - side) / 2
    draw_ribbon(draw, (offset, offset, side), width_ratio=0.19)
    return img.resize((size, size), Image.LANCZOS)


def font(size, bold=True):
    names = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold
        else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold
        else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    ]
    for name in names:
        if Path(name).exists():
            return ImageFont.truetype(name, size)
    return ImageFont.load_default()


def render_og():
    img = Image.new("RGB", (1200, 630), OFF_WHITE)
    draw = ImageDraw.Draw(img)
    draw_ribbon(draw, (110, 145, 340), width_ratio=0.17, stops=STOPS_LIGHT_BG)
    draw.text((505, 205), "nitivela", font=font(104), fill=PETROL)
    draw.text((512, 335), "Clareza para evoluir", font=font(42, bold=False), fill=TEAL)
    draw.text((512, 405), "Controle o presente. Planeje o futuro.", font=font(30, bold=False), fill=(91, 100, 114))
    return img


def main():
    render_icon(16).save(PUBLIC / "favicon-16x16.png", optimize=True)
    render_icon(32).save(PUBLIC / "favicon-32x32.png", optimize=True)
    render_icon(180).save(PUBLIC / "apple-touch-icon.png", optimize=True)
    # Ícones maskable: desenho dentro da zona segura.
    render_icon(192, 0.82).save(PUBLIC / "android-chrome-192x192.png", optimize=True)
    render_icon(512, 0.82).save(PUBLIC / "android-chrome-512x512.png", optimize=True)
    render_icon(48).save(PUBLIC / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    render_og().save(PUBLIC / "og.png", optimize=True)
    print("ok")


if __name__ == "__main__":
    main()
