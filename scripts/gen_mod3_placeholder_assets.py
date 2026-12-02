# -*- coding: utf-8 -*-
"""生成「灵坊录-修改意见3」新增/重做占位图（70 张）。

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

HERBS = [
    "紫霄芝", "固元参", "甘露根", "云苓", "太阴凝露", "碧莲籽",
    "寒汀草", "续脉根", "青霜果", "望月华", "离火朱果", "燥阳穗",
]
SERVANTS = [
    "小石头", "阿禾", "青雀", "墨白", "阿桑", "槐序",
    "砚生", "白芷", "鹿鸣", "南枝", "拾得", "云娘",
    "石耳", "半夏", "寄奴", "甘蓝",
]
ODD = ["倒悬丹", "漏底丹", "夜明丹", "连珠丹", "无言丹", "倒骑丹", "双影丹", "翻江丹"]
CONTACTS = ["玄真", "赵平", "夜娘", "柳瓢"]
MERITS = ["修灵桥", "施粥棚", "守护神庙", "魔门快渠", "诵经悔过", "礼忏大典"]
AID = ["拾药渣", "苦力令", "典当", "魔门借贷"]
RELIEF = ["救济粮", "柴草", "低阶药", "应急钱"]
FACTIONS = ["宗门", "坊会", "鬼市"]
TRANSIT = ["近路", "远路", "押送", "托管", "失败", "黑市"]
SETTINGS = ["话量", "动画", "浮窗", "世界观"]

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


def round_icon(size, label, base, accent, ring=False):
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((2, 2, size - 3, size - 3), fill=base, outline=accent, width=max(2, size // 28))
    if ring:
        d.ellipse((size // 5, size // 5, size - size // 5 - 1, size - size // 5 - 1),
                  outline=accent, width=max(1, size // 40))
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


def splash():
    im = Image.new("RGBA", (1280, 720), PAPER)
    d = ImageDraw.Draw(im)
    for i in range(5):
        y = 180 + i * 90
        d.line((0, y, 1280, y + (i % 2) * 30), fill=(196, 206, 196, 120), width=2)
    centered(d, (240, 220, 1040, 400), "散修灵坊录", font(110, True), (58, 82, 76, 255))
    centered(d, (240, 410, 1040, 470), "水墨仙侠 · 经营历练", font(32), (120, 106, 84, 255))
    return im


def build():
    out = {}
    for i, name in enumerate(HERBS):
        out[f"herb_{['zixiaozhi','guyuanshen','ganlugen','yunling','ninglu','bilianzi','hantingcao','xumaigen','qingshuangguo','yuehua','lihuozhuguo','zaoyangsui'][i]}.png"] = round_icon(128, name, PALETTE[i % len(PALETTE)], (70, 84, 74, 255))
    out["garden_empty.png"] = round_icon(128, "空地", (150, 128, 96, 255), (96, 80, 60, 255))
    for i, name in enumerate(SERVANTS):
        out[f"servant_{i+1:02d}.png"] = portrait((96, 120), name, PALETTE[i % len(PALETTE)])
    for i, name in enumerate(ODD):
        out[f"odd_p{i+1:02d}.png"] = round_icon(128, name, PALETTE[(i + 4) % len(PALETTE)], (70, 84, 74, 255))
    for i, name in enumerate(CONTACTS):
        out[f"contact_{i+1:02d}.png"] = portrait((96, 120), name, PALETTE[(i + 2) % len(PALETTE)])
    for i, name in enumerate(MERITS):
        out[f"merit_{['bridge','porridge','shrine','demon','confess','ritual'][i]}.png"] = round_icon(96, name, PALETTE[i % len(PALETTE)], (70, 84, 74, 255))
    for i, name in enumerate(AID):
        out[f"relief_{['scavenge','labor','pawn','loan'][i]}.png"] = round_icon(96, name, (146, 118, 78, 255), (90, 76, 58, 255))
    for i, name in enumerate(RELIEF):
        out[f"aid_{i+1:02d}.png"] = round_icon(96, name, (150, 128, 96, 255), (96, 80, 60, 255))
    for i, name in enumerate(FACTIONS):
        out[f"faction_{['sect','guild','ghost'][i]}.png"] = round_icon(96, name, PALETTE[(i + 8) % len(PALETTE)], (70, 84, 74, 255))
    for i, name in enumerate(TRANSIT):
        out[f"transit_{['near','far','escort','trustee','fail','black'][i]}.png"] = round_icon(64, name, (110, 132, 116, 255), (70, 84, 74, 255))
    # v2.33 V33-13：旧版 portrait_assistant.png（无情绪半身像）已随阿墨情绪化撤除，
    # 阿墨现由 portrait_assistant_{calm|urgent|happy|tease}.png + 作揖帧系列承担，
    # 占位图由 scripts/v233_cutout.py 一并产出，故此处不再生成。
    for i, name in enumerate(SETTINGS):
        out[f"setting_{['voice','anim','dock','lore'][i]}.png"] = round_icon(64, name, (108, 112, 100, 255), (70, 84, 74, 255))
    out["bg_splash.webp"] = splash()
    return out


def main():
    images = build()
    print(f"placeholder images: {len(images)}")
    for d in DIRS:
        os.makedirs(d, exist_ok=True)
        for name, im in images.items():
            # v2.26：bg_* 走 WebP 无损
            if name.endswith(".webp"):
                im.save(os.path.join(d, name), "WEBP", lossless=True, method=6, quality=100)
            else:
                im.save(os.path.join(d, name), optimize=True)
        print(f"wrote {len(images)} -> {d}")


if __name__ == "__main__":
    main()
