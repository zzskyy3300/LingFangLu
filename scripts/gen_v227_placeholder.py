# -*- coding: utf-8 -*-
"""v2.27 CR-30：为 16 张新增素材生成占位图。

占位图统一写入 placeholder/，风格沿用既有的「同心圆 + 标题 + 待替换说明」，
使缺图兜底时观感不跳变（asset-audit 要求 final 与 placeholder 文件名集合一致）。
透明底素材（立绘、朱印）的占位同样透明，避免在纸面上压出一块实色。

  python scripts/gen_v227_placeholder.py
"""
import os

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PH = os.path.join(ROOT, "public", "assets", "placeholder")
FONT = "C:/Windows/Fonts/msyh.ttc"

SUB = "占位图 · 待替换精细图"

SCENES = {
    "act_01": ("序幕 · 荒村药庐", (230, 234, 238), (74, 88, 96)),
    "act_02": ("第一幕 · 坊市初开", (236, 234, 226), (110, 96, 66)),
    "act_03": ("第二幕 · 灵脉与炉火", (238, 230, 224), (118, 78, 58)),
    "act_04": ("第三幕 · 仙盟殿堂", (232, 234, 238), (70, 78, 104)),
    "act_05": ("第四幕 · 魔门暗渠", (232, 226, 228), (104, 62, 62)),
    "ending_wash": ("结局 · 洗尽", (232, 238, 236), (62, 100, 94)),
    "ending_market": ("结局 · 立市", (238, 234, 224), (120, 94, 58)),
    "ending_demon": ("结局 · 入魔", (230, 224, 228), (106, 58, 68)),
    "ending_ascend": ("结局 · 登仙", (236, 238, 240), (94, 98, 110)),
}

PORTRAITS = {
    "portrait_npc_steward": "仙盟执事",
    "portrait_npc_demon": "魔门使者",
    "portrait_npc_assistant": "助手少年",
}

SEALS = {
    "seal_lingfang": "灵坊",
    "seal_xianmeng": "仙盟",
    "seal_momen": "魔门",
}


def font(size):
    return ImageFont.truetype(FONT, size)


def scene(path, title, bg_color, line_color):
    im = Image.new("RGB", (1920, 1080), bg_color)
    d = ImageDraw.Draw(im)
    cx, cy = 960, 540
    for r in (300, 380, 460):
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=line_color, width=2)
    for x, y in ((64, 64), (1856, 64), (64, 1016), (1856, 1016)):
        d.ellipse([x - 7, y - 7, x + 7, y + 7], fill=line_color)
    d.text((cx, cy - 24), title, font=font(72), fill=line_color, anchor="mm")
    d.text((cx, cy + 56), SUB, font=font(30), fill=line_color, anchor="mm")
    im.save(path, "WEBP", quality=90, method=6)


def portrait(path, name):
    """900x1350 透明底，画一个半身剪影，缩略时不至于只剩一行字。"""
    W, H = 900, 1350
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    tone = (120, 128, 124, 46)

    cx = W // 2
    head_r = 96
    head_cy = 300
    d.ellipse([cx - head_r, head_cy - head_r, cx + head_r, head_cy + head_r], fill=tone)
    # 颈与肩胸：梯形近似，底部渐隐由矩形叠加模拟
    d.polygon([(cx - 46, head_cy + head_r - 12), (cx + 46, head_cy + head_r - 12),
               (cx + 70, 470), (cx - 70, 470)], fill=tone)
    d.polygon([(cx - 250, 1180), (cx - 120, 450), (cx + 120, 450), (cx + 250, 1180)], fill=tone)

    d.text((cx, 1240), name, font=font(46), fill=(120, 128, 124, 150), anchor="mm")
    d.text((cx, 1300), SUB, font=font(24), fill=(120, 128, 124, 110), anchor="mm")
    im.save(path, optimize=True)


def seal(path, text):
    W = 512
    im = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    gray = (150, 148, 142, 130)
    d.rounded_rectangle([26, 26, W - 27, W - 27], radius=10, outline=gray, width=20)
    d.text((W // 2, W // 2), text, font=font(150), fill=gray, anchor="mm")
    d.text((W // 2, W - 64), "占位", font=font(28), fill=(150, 148, 142, 90), anchor="mm")
    im.save(path, optimize=True)


def paper_tile(path):
    W = 512
    im = Image.new("RGB", (W, W), (243, 241, 232))
    d = ImageDraw.Draw(im)
    for i in range(0, W, 64):
        d.line([(i, 0), (i, W)], fill=(238, 236, 227), width=1)
        d.line([(0, i), (W, i)], fill=(238, 236, 227), width=1)
    d.text((W // 2, W // 2), "纸纹占位", font=font(40), fill=(196, 192, 180), anchor="mm")
    im.save(path, optimize=True)


def main():
    os.makedirs(PH, exist_ok=True)
    n = 0
    for name, (title, bg, line) in SCENES.items():
        scene(os.path.join(PH, name + ".webp"), title, bg, line)
        n += 1
    for name, cn in PORTRAITS.items():
        portrait(os.path.join(PH, name + ".png"), cn)
        n += 1
    for name, txt in SEALS.items():
        seal(os.path.join(PH, name + ".png"), txt)
        n += 1
    paper_tile(os.path.join(PH, "tile_paper.png"))
    n += 1
    print(f"占位图生成完成：{n} 张 -> {PH}")


if __name__ == "__main__":
    main()
