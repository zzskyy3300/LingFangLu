# -*- coding: utf-8 -*-
"""生成『修改意见3 新增精细图 70 张』预览拼图。"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "public", "assets", "final")
DST = os.path.join(ROOT, "docs", "修改意见3_新增精细图预览_70张.png")
FONT = "C:/Windows/Fonts/msyh.ttc"

names = sorted(
    f for f in os.listdir(SRC)
    if f.endswith(".png") and (
        f.startswith(("herb_", "garden_empty", "servant_", "contact_", "odd_p",
                      "merit_", "relief_", "aid_", "faction_", "transit_", "setting_"))
        or f == "bg_splash.webp"
    )
)
# v2.33 V33-13：旧版 portrait_assistant.png 已撤除，预览张数 70 → 69
assert len(names) == 69, len(names)

cols = 7
cell_w, cell_h = 150, 130
pad, label = 8, 20
rows = (len(names) + cols - 1) // cols
sheet = Image.new("RGB", (cols * (cell_w + pad) + pad, rows * (cell_h + label + pad) + pad), (247, 244, 235))
d = ImageDraw.Draw(sheet)
try:
    font = ImageFont.truetype(FONT, 12)
except Exception:
    font = ImageFont.load_default()
for i, name in enumerate(names):
    im = Image.open(os.path.join(SRC, name)).convert("RGBA")
    bg = Image.new("RGBA", im.size, (247, 244, 235, 255))
    bg.alpha_composite(im)
    im = bg.convert("RGB")
    im.thumbnail((cell_w, cell_h - 4))
    x = pad + (i % cols) * (cell_w + pad)
    y = pad + (i // cols) * (cell_h + label + pad)
    sheet.paste(im, (x + (cell_w - im.width) // 2, y + (cell_h - im.height) // 2))
    d.text((x + 2, y + cell_h + 2), name.replace(".png", ""), fill=(45, 45, 45), font=font)
sheet.save(DST, optimize=True)
print("SHEET:", DST, sheet.size, "images:", len(names))
