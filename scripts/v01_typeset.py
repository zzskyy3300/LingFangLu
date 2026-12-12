# -*- coding: utf-8 -*-
r"""V01 无字底图 → 后期排字（V1.05）

AI 出的字一律是乱码，所以运单与账册页改为「AI 只出无字底图，文字用字体后期排」。
  - 镜 02：运单文字按纸面倾角排好，落在顶层那张纸上
  - 镜 04：账册竖排账目，遇到墨团自动断开（模拟被涂改盖掉）
"""
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = r"D:\zs\WINproject\LinFangLu"
GEN = os.path.join(ROOT, "public", "assets", "gen")
VER = "V1.05"

INK = (26, 24, 22)
CINNABAR = (168, 44, 32)

F_KAI = r"C:\Windows\Fonts\STXINGKA.TTF"     # 华文行楷，账目手写感
F_SONG = r"C:\Windows\Fonts\simfang.ttf"      # 仿宋，运单印刷感
F_SEAL = r"C:\Windows\Fonts\simkai.ttf"


def vtext(draw, chars, x, y, size, font_path, color, gap=1.08, alpha=225):
    """竖排逐字"""
    f = ImageFont.truetype(font_path, size)
    step = int(size * gap)
    for i, ch in enumerate(chars):
        draw.text((x, y + i * step), ch, font=f, fill=color + (alpha,))


# ---------------- 镜 02：运单 ----------------
def waybill(src, dst):
    base = Image.open(os.path.join(GEN, src)).convert("RGBA")
    W, H = base.size

    # 文字先排在独立小层上，再按纸面倾角旋转后放到顶层纸面
    bw, bh = 620, 700
    layer = Image.new("RGBA", (bw, bh), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)

    f_head = ImageFont.truetype(F_SONG, 54)
    d.text((190, 20), "玄圃玉坊", font=f_head, fill=INK + (235,))
    d.text((238, 88), "运单", font=ImageFont.truetype(F_SONG, 46), fill=INK + (220,))

    cols = [
        ("第叁号", 56),
        ("收清心丹三枚", 196),
        ("抵因果二钱", 336),
        ("三月初七", 476),
    ]
    for text, x in cols:
        vtext(d, text, x, 170, 48, F_SONG, INK, gap=1.12, alpha=228)

    s = 104
    seal = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    sd = ImageDraw.Draw(seal)
    sd.rectangle([3, 3, s - 4, s - 4], outline=CINNABAR + (215,), width=6)
    sd.text((24, 24), "坊", font=ImageFont.truetype(F_SEAL, 58), fill=CINNABAR + (215,))
    seal = seal.rotate(-4, resample=Image.BICUBIC, expand=False, fillcolor=(0, 0, 0, 0))
    layer.alpha_composite(seal, (450, 560))

    # 与最上面那张纸的方向一致：顺时针约 45°
    layer = layer.rotate(-45, resample=Image.BICUBIC, expand=True, fillcolor=(0, 0, 0, 0))
    # 旋转后图层变大，按原中心回正位置
    base.alpha_composite(layer, (810, 190))

    out = os.path.join(GEN, dst)
    base.convert("RGB").save(out)
    print("saved", out)


# ---------------- 镜 04：账册内页 ----------------
def ledger(src, dst):
    base = Image.open(os.path.join(GEN, src)).convert("RGBA")
    W, H = base.size

    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)

    size = 52
    step = int(size * 1.16)
    entries = [
        (520, "三月初七收清心丹三枚抵因果二钱"),
        (700, "三月十二付灵草廿株香火四十"),
        (880, "四月初一记拾云观旧账未平"),
        (1060, "四月十九售养元丹五枚抵因果五钱"),
        (1240, "四月廿六收残卷半册无名"),
        (1420, "五月初三典当古玉一枚未赎"),
        (1600, "五月十七债随丹至香火难继"),
        (1780, "六月朔记账未平待雪"),
    ]
    for x, text in entries:
        y0 = 310
        for i, ch in enumerate(text):
            d.text((x, y0 + i * step), ch, font=ImageFont.truetype(F_KAI, size),
                   fill=INK + (224,))

    # 文字遇到墨团就断：读作「被涂改盖掉」，而不是写在墨团上
    gray = base.convert("L")
    blot = gray.point(lambda v: 255 if v < 96 else 0)
    blot = blot.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(2))
    inv = Image.eval(blot, lambda v: 255 - v)
    alpha = layer.getchannel("A")
    zero = Image.new("L", (W, H), 0)
    layer.putalpha(Image.composite(alpha, zero, inv))

    layer = layer.filter(ImageFilter.GaussianBlur(0.6))
    base.alpha_composite(layer)
    out = os.path.join(GEN, dst)
    base.convert("RGB").save(out)
    print("saved", out)


if __name__ == "__main__":
    waybill("v01_02_waybills_%s.png" % VER, "v01_02_waybills_text_%s.png" % VER)
    ledger("v01_04_ledger_page_%s.png" % VER, "v01_04_ledger_text_%s.png" % VER)
