# -*- coding: utf-8 -*-
"""生成「灵坊录-修改意见2」新增占位图（38 张）。

占位图同时写入 public/assets/final/ 与 public/assets/placeholder/；
后续 ComfyUI/MiniMax 精细图只需同名覆盖 final/，代码零改动。
"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIRS = [
    os.path.join(ROOT, "public", "assets", "final"),
    os.path.join(ROOT, "public", "assets", "placeholder"),
]
FONT = "C:/Windows/Fonts/msyh.ttc"
FONT_BD = "C:/Windows/Fonts/msyhbd.ttc"

GARDEN = {
    "garden_seed.png": ("种子", (150, 118, 78), (238, 226, 196)),
    "garden_leaf.png": ("叶片", (72, 128, 82), (222, 238, 216)),
    "garden_fruit.png": ("结果", (168, 76, 62), (246, 222, 196)),
}

QUALITY_FRAMES = {
    "quality_frame_2.png": ("铜", (156, 112, 68)),
    "quality_frame_3.png": ("银", (146, 154, 166)),
    "quality_frame_4.png": ("金", (202, 160, 66)),
    "quality_frame_5.png": ("金辉", (224, 176, 72)),
    "quality_frame_6.png": ("金白", (238, 206, 132)),
}

BUYERS = {
    "buyer_sect.png": "宗门",
    "buyer_guild.png": "坊会",
    "buyer_ghost.png": "鬼市",
}
VISITORS = [
    "游方郎中", "云游散修", "灯笼铺掌柜", "摆渡老丈", "逃荒书生", "赌坊跑腿",
    "山门杂役", "外乡货郎", "茶棚说书人", "行脚道童", "铁匠学徒", "南巷药娘"
]

EFFECTS = [
    ("qingxin", "清心"), ("chengyi", "澄意"), ("huadu", "化毒"), ("huhun", "护魂"),
    ("huiqi", "回气"), ("guyuan", "固元"), ("humai", "护脉"), ("ninggang", "凝罡"),
    ("baolie", "暴烈"),
]
QUALITIES = [("劣", 1), ("下", 2), ("中", 3), ("上", 4), ("极", 5), ("绝", 6)]

PALETTE = [
    (76, 112, 96), (112, 88, 126), (158, 106, 70), (88, 122, 146), (146, 88, 84),
    (108, 124, 82), (126, 102, 74), (80, 116, 122), (154, 128, 72), (96, 96, 142),
    (136, 92, 108), (88, 132, 112),
]


def font(size, bold=False):
    try:
        return ImageFont.truetype(FONT_BD if bold else FONT, size)
    except Exception:
        return ImageFont.load_default()


def centered(d, box, text, f, fill):
    x0, y0, x1, y1 = box
    bb = d.textbbox((0, 0), text, font=f)
    d.text((x0 + (x1 - x0 - (bb[2] - bb[0])) / 2,
            y0 + (y1 - y0 - (bb[3] - bb[1])) / 2 - bb[1]), text, font=f, fill=fill)


def round_icon(size, label, base, accent, ring=False):
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    m = 4 if ring else 2
    d.ellipse((m, m, size - 1 - m, size - 1 - m), fill=base, outline=accent, width=max(3, size // 24))
    if ring:
        d.ellipse((size // 5, size // 5, size - size // 5 - 1, size - size // 5 - 1),
                  fill=(255, 255, 255, 0), outline=accent, width=max(2, size // 32))
    centered(d, (m, m, size - 1 - m, size - 1 - m), label, font(size // 3, True), accent)
    return im


def portrait(name, label, color):
    w, h = 96, 120
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((2, 2, w - 3, h - 3), radius=10, fill=(246, 241, 226, 255), outline=color, width=3)
    d.ellipse((30, 18, 66, 54), fill=(226, 196, 158, 255), outline=color, width=2)
    d.polygon([(48, 56), (18, h - 10), (78, h - 10)], fill=color)
    centered(d, (4, h - 34, w - 4, h - 8), label, font(16, True), (255, 255, 255, 255))
    return im


def build():
    assets = {}
    for name, (label, base, accent) in GARDEN.items():
        assets[name] = round_icon(128, label, base + (255,), accent + (255,))
    for name, (label, color) in QUALITY_FRAMES.items():
        assets[name] = round_icon(128, label, (252, 248, 232, 0), color + (255,), ring=True)
    for i, name in enumerate(BUYERS):
        assets[name] = portrait(name, name and BUYERS[name], PALETTE[i % len(PALETTE)])
    for i, name in enumerate(VISITORS):
        label = name[:2] if len(name) <= 4 else name[:2]
        assets[f"visitor_{i + 1:02d}.png"] = portrait(name, label, PALETTE[i % len(PALETTE)])
    for i, (eid, label) in enumerate(EFFECTS):
        assets[f"effect_{eid}.png"] = round_icon(96, label, (236, 231, 214, 255), PALETTE[i % len(PALETTE)], True)
    for label, q in QUALITIES:
        assets[f"quality_{q}.png"] = round_icon(96, label, (240, 234, 216, 255), PALETTE[(q + 2) % len(PALETTE)], True)

    for d in DIRS:
        os.makedirs(d, exist_ok=True)
        for name, im in assets.items():
            im.save(os.path.join(d, name), optimize=True)
    print(f"generated {len(assets)} placeholder images -> {len(DIRS)} dirs")
    for name in sorted(assets):
        print(name)


if __name__ == "__main__":
    build()
