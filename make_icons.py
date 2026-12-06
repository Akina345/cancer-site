# -*- coding: utf-8 -*-
"""生成 PWA 图标：深底 + 青色圆环 + 中心十字（“窗口/定位”意象）"""
from PIL import Image, ImageDraw, ImageFilter
import os

OUT = r"E:\deepseekHarness\cancer-site\icons"
os.makedirs(OUT, exist_ok=True)

BG = (5, 7, 12, 255)
TEAL = (45, 212, 191, 255)
TEAL_DIM = (45, 212, 191, 70)


def make(size: int, maskable: bool = False) -> Image.Image:
    S = size * 4  # 超采样
    im = Image.new("RGBA", (S, S), BG)
    d = ImageDraw.Draw(im)

    pad = int(S * 0.18) if maskable else int(S * 0.10)
    box = [pad, pad, S - pad, S - pad]
    d.ellipse(box, outline=TEAL, width=int(S * 0.035))

    # 内圈柔光
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    dg = ImageDraw.Draw(glow)
    inner = [pad + S * 0.10, pad + S * 0.10, S - pad - S * 0.10, S - pad - S * 0.10]
    dg.ellipse(inner, fill=TEAL_DIM)
    glow = glow.filter(ImageFilter.GaussianBlur(S * 0.06))
    im = Image.alpha_composite(im, glow)

    # 中心十字（找位置 = 定位 / 被看见）
    d = ImageDraw.Draw(im)
    c = S / 2
    a = S * 0.16
    w = int(S * 0.055)
    d.rounded_rectangle([c - a, c - w / 2, c + a, c + w / 2], radius=w / 2, fill=TEAL)
    d.rounded_rectangle([c - w / 2, c - a, c + w / 2, c + a], radius=w / 2, fill=TEAL)

    return im.resize((size, size), Image.LANCZOS)


for s in (192, 512):
    make(s).save(os.path.join(OUT, f"icon-{s}.png"))
make(512, maskable=True).save(os.path.join(OUT, "icon-maskable-512.png"))
print("icons ok", os.listdir(OUT))
