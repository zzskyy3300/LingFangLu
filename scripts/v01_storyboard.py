# -*- coding: utf-8 -*-
r"""V01 幕二《小有名气》分镜用图预览 V1.01

V1.01 起全部主图改用本地 MiniMax-H3-Image 新生成的原生高分辨率图，
不再用 128px 图标放大或窄条拉伸凑画面。

输出：素材输出/v01_分镜用图预览_V1.05.jpg
"""
import os
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageEnhance

ROOT = r"D:\zs\WINproject\LinFangLu"
GEN = os.path.join(ROOT, "public", "assets", "gen")
OUT = os.path.join(ROOT, "素材输出")
VER = "V1.05"

W, H = 1280, 720
PAPER = (244, 240, 228)
INK = (16, 18, 16)
FONT_CN = r"C:\Windows\Fonts\simsun.ttc"
FONT_BOLD = r"C:\Windows\Fonts\simhei.ttf"


def font(size, bold=False):
    return ImageFont.truetype(FONT_BOLD if bold else FONT_CN, size)


def cover(path, w=W, h=H, dark=1.0):
    im = Image.open(path).convert("RGB")
    s = max(w / im.width, h / im.height)
    im = im.resize((int(im.width * s + 0.5), int(im.height * s + 0.5)), Image.LANCZOS)
    x = (im.width - w) // 2
    y = (im.height - h) // 2
    im = im.crop((x, y, x + w, y + h))
    if dark != 1.0:
        im = ImageEnhance.Brightness(im).enhance(dark)
    return im


def subtitle(im, text, big=False):
    if not text:
        return im
    d = ImageDraw.Draw(im, "RGBA")
    f = font(66 if big else 40, bold=True)
    tw = d.textlength(text, font=f)
    cx, cy = W // 2, H - 96
    d.rectangle([cx - tw / 2 - 26, cy - 62, cx + tw / 2 + 26, cy + 62], fill=(244, 240, 228, 130))
    d.text((cx - tw / 2, cy - 34), text, font=f, fill=INK)
    return im


def g(name):
    return os.path.join(GEN, "%s_%s.png" % (name, VER))


def shot1():
    return subtitle(cover(g("v01_01_courier")), "四纸榜文，皆已履约")


def shot2():
    return subtitle(cover(g("v01_02_waybills")), "香火四百，坊门渐热")


def shot3():
    return cover(g("v01_03_drawer"))


def shot4():
    return subtitle(cover(g("v01_04_ledger_text")), "账册原件，藏在其中")


def shot5():
    """朱印：按亮度抠出印泥，压在账册纸上（不留白方块）"""
    # 纸底取自账册页右侧空白纸面，色温与前后镜一致
    big = cover(g("v01_04_ledger_text"), w=1700, h=956)
    base = big.crop((380, 110, 380 + W, 110 + H))
    base = base.filter(ImageFilter.GaussianBlur(7))
    base = ImageEnhance.Brightness(base).enhance(1.14)

    seal = Image.open(g("v01_05_seal")).convert("RGB")
    s = int(H * 0.80)
    seal = seal.resize((s, s), Image.LANCZOS)
    lum = seal.convert("L")
    # 纸白≈236 以上全透明，印泥深色处不透明
    alpha = lum.point(lambda v: max(0, min(255, int((236 - v) * 255 / 150))))
    alpha = alpha.filter(ImageFilter.GaussianBlur(0.6))
    seal_rgba = seal.convert("RGBA")
    seal_rgba.putalpha(alpha)
    # 旋转时用全透明填充，避免四角出现黑块
    seal_rgba = seal_rgba.rotate(-3, resample=Image.BICUBIC, expand=False,
                                 fillcolor=(0, 0, 0, 0))
    seal_rgba = ImageEnhance.Color(seal_rgba).enhance(1.25)
    base.paste(seal_rgba, ((W - s) // 2, (H - s) // 2 - 58), seal_rgba)
    return subtitle(base, "证据其一 · 账册原件")


def shot6():
    return cover(g("v01_06_inkdrop"))


PANELS = [
    ("01", "0–4s", shot1, "v01_01_courier_V1.05.png", "2688×1504", "缓推 +0→6%"),
    ("02", "4–8s", shot2, "v01_02_waybills_V1.05.png", "2688×1504", "缓推 + 轻微横移"),
    ("03", "8–12s", shot3, "v01_03_drawer_V1.05.png", "2688×1504", "推近抽屉（无字幕）"),
    ("04", "12–16s", shot4, "v01_04_ledger_text_V1.05.png", "2688×1504", "推向朱圈"),
    ("05", "16–19s", shot5, "v01_05_seal_V1.05.png", "2048×2048", "印章缩放落定"),
    ("06", "19–22s", shot6, "v01_06_inkdrop_V1.05.png", "2688×1504", "墨散开 → 淡出"),
]


def build():
    cw, ch = 640, 360
    label_h = 74
    cols, rows, gap = 2, 3, 18
    sheet = Image.new("RGB", (cw * cols + gap * 3, (ch + label_h) * rows + gap * (rows + 1)),
                      (238, 234, 222))
    d = ImageDraw.Draw(sheet)
    for i, (no, dur, fn, img, res, note) in enumerate(PANELS):
        panel = fn().resize((cw, ch), Image.LANCZOS)
        x = gap + (i % cols) * (cw + gap)
        y = gap + (i // cols) * (ch + label_h + gap)
        sheet.paste(panel, (x, y))
        d.rectangle([x, y, x + cw - 1, y + ch - 1], outline=(178, 170, 150))
        d.text((x + 8, y + ch + 8), "镜 %s   %s" % (no, dur), font=font(20, True), fill=(18, 20, 18))
        d.text((x + 8, y + ch + 33), "%s  原生 %s" % (img, res), font=font(14), fill=(64, 60, 52))
        d.text((x + 8, y + ch + 52), "运镜：%s" % note, font=font(14), fill=(64, 60, 52))
    p = os.path.join(OUT, "v01_分镜用图预览_%s.jpg" % VER)
    sheet.save(p, quality=90)
    print("saved", p, sheet.size)


if __name__ == "__main__":
    build()
