# -*- coding: utf-8 -*-
"""生成「灵坊录-修改意见4」新增/重做占位图（18 张）。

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
PALETTE = [
    (76, 112, 96), (112, 88, 126), (158, 106, 70), (88, 122, 146), (146, 88, 84),
    (108, 124, 82), (126, 102, 74), (80, 116, 122), (154, 128, 72), (96, 96, 142),
    (136, 92, 108), (88, 132, 112),
]
PAPER = (238, 228, 205, 255)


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


def round_icon(size, label, base, accent):
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((2, 2, size - 3, size - 3), fill=base, outline=accent, width=max(2, size // 28))
    fs = max(9, size // (3 if len(label) <= 3 else 4))
    centered(d, (3, 3, size - 4, size - 4), label, font(fs, True), (255, 252, 242, 255))
    return im


def portrait(size, label, base):
    w, h = size
    im = Image.new("RGBA", size, PAPER)
    d = ImageDraw.Draw(im)
    d.ellipse((w * .22, h * .08, w * .78, h * .48), fill=base)
    d.ellipse((w * .12, h * .42, w * .88, h), fill=base)
    centered(d, (2, h - h // 5, w - 2, h - 4), label, font(max(10, w // 5), True), (255, 252, 242, 255))
    return im


def build():
    out = {}
    # CR-06 药圃重绘 2
    out["garden_empty.png"] = round_icon(128, "空地", (150, 128, 96, 255), (96, 80, 60, 255))
    out["garden_fruit.png"] = round_icon(128, "成熟", (96, 132, 92, 255), (64, 88, 60, 255))
    # CR-07 青芜头像（第 17 位）
    out["servant_17.png"] = portrait((96, 120), "青芜", (76, 112, 96, 255))
    # CR-08 坊市四区块
    for i, (name, label) in enumerate([
        ("market_buyers", "买家"), ("market_discount", "折扣"),
        ("market_heat", "天衡"), ("market_relief", "救急"),
    ]):
        out[f"{name}.png"] = round_icon(96, label, PALETTE[i % len(PALETTE)], (70, 84, 74, 255))
    # CR-09 声望榜 11 势力
    rivals = ["百草堂", "回春阁", "万灵散铺", "青石药行", "南街丹铺",
              "云篆坊", "拾遗斋", "三味堂", "灵溪药肆", "半山炉", "你的灵坊"]
    keys = ["baicaotang", "huichunge", "wanlingsanpu", "qingshiyaoxing", "nanjiedanpu",
            "yunzhuanfang", "shiyizhai", "sanweitang", "lingxiyaosi", "banshanlu", "player"]
    for i, (key, label) in enumerate(zip(keys, rivals)):
        out[f"rep_{key}.png"] = round_icon(96, label, PALETTE[i % len(PALETTE)], (70, 84, 74, 255))
    return out


def main():
    images = build()
    print(f"placeholder images: {len(images)}")
    for d in DIRS:
        os.makedirs(d, exist_ok=True)
        for name, im in images.items():
            im.save(os.path.join(d, name), optimize=True)
        print(f"wrote {len(images)} -> {d}")


if __name__ == "__main__":
    main()
