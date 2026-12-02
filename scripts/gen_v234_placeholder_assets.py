# -*- coding: utf-8 -*-
"""v2.34 V34-01 / V34-02 占位图生成。

asset-audit 要求 final 与 placeholder 两侧**文件名集合完全一致**，且 PNG 必须带 alpha。
本脚本只为 v2.34 新增/改尺寸的素材补齐 placeholder：

  · modal_ev_*.webp / modal_jr_*.webp（19 张，1440×810）
      —— 与既有 modal_brew 的做法一致：placeholder 直接是同名副本（满幅不透明 WebP），
         因为弹窗切片是整幅背景图，占位图没有"透明剪影"的语义。
  · visitor_01~12.png（12 张，600×900）
      —— 画一个同尺寸的淡色剪影占位（RGBA），与旧版 96×120 占位同一视觉语言。

用法：python scripts/gen_v234_placeholder_assets.py
"""
import os
import shutil

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FINAL = os.path.join(ROOT, "public", "assets", "final")
PH = os.path.join(ROOT, "public", "assets", "placeholder")

FONT = "C:/Windows/Fonts/msyhbd.ttc"

VISITOR_SIZE = (600, 900)
PALETTE = [
    (76, 112, 96), (112, 88, 126), (158, 106, 70), (88, 122, 146), (146, 88, 84),
    (108, 124, 82), (126, 102, 74), (80, 116, 122), (154, 128, 72), (96, 96, 142),
    (136, 92, 108), (88, 132, 112),
]
VISITOR_LABELS = [
    "游方", "云游", "灯铺", "摆渡", "书生", "跑腿",
    "杂役", "货郎", "说书", "道童", "学徒", "药娘",
]

MODALS = [
    "modal_ev_audit", "modal_ev_ambush", "modal_ev_bribe_disciple", "modal_ev_magic_offer",
    "modal_ev_alliance_help", "modal_ev_caravan", "modal_ev_inner_demon", "modal_ev_tax",
    "modal_ev_old_letter", "modal_ev_eclipse", "modal_ev_ghost_client", "modal_ev_road_audit",
    "modal_ev_caravan_ambush", "modal_ev_raid", "modal_ev_ghost_contact", "modal_ev_betrayal",
    "modal_jr_check", "modal_jr_bandit", "modal_jr_patrol",
]


def font(size):
    try:
        return ImageFont.truetype(FONT, size)
    except Exception:
        return ImageFont.load_default()


def centered(d, box, text, f, fill):
    x0, y0, x1, y1 = box
    bb = d.textbbox((0, 0), text, font=f)
    d.text((x0 + (x1 - x0 - (bb[2] - bb[0])) / 2,
            y0 + (y1 - y0 - (bb[3] - bb[1])) / 2 - bb[1]), text, font=f, fill=fill)


def portrait_stub(label, color):
    """600×900 立绘占位：淡纸底圆角框 + 头肩剪影 + 两字标签（与旧 96×120 同语言）。"""
    w, h = VISITOR_SIZE
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((12, 12, w - 13, h - 13), radius=56,
                        fill=(246, 241, 226, 255), outline=color, width=14)
    d.ellipse((188, 120, 412, 344), fill=(226, 196, 158, 255), outline=color, width=8)
    d.polygon([(300, 360), (120, h - 70), (480, h - 70)], fill=color)
    centered(d, (40, h - 190, w - 40, h - 60), label, font(76), (255, 255, 255, 255))
    return im


def main():
    os.makedirs(PH, exist_ok=True)

    # 1) 弹窗切片占位 = final 同名副本
    copied = 0
    for name in MODALS:
        src = os.path.join(FINAL, name + ".webp")
        if not os.path.exists(src):
            print("  skip (final 缺图):", name)
            continue
        shutil.copy2(src, os.path.join(PH, name + ".webp"))
        copied += 1
    print(f"modal placeholders: {copied}/{len(MODALS)}")

    # 2) 访客立绘占位：600×900 剪影
    made = 0
    for i in range(1, 13):
        im = portrait_stub(VISITOR_LABELS[i - 1], PALETTE[(i - 1) % len(PALETTE)])
        im.save(os.path.join(PH, f"visitor_{i:02d}.png"), optimize=True)
        made += 1
    print(f"visitor placeholders: {made}")


if __name__ == "__main__":
    main()
