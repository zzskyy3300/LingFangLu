# -*- coding: utf-8 -*-
"""生成『修改意见4 新增/重做精细图 18 张』预览拼图。"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "public", "assets", "final")
DST = os.path.join(ROOT, "docs", "修改意见4_新增精细图预览_18张.png")
FONT = "C:/Windows/Fonts/msyh.ttc"

NAMES = [
    "garden_empty.png", "garden_fruit.png", "servant_17.png",
    "market_buyers.png", "market_discount.png", "market_heat.png", "market_relief.png",
    "rep_baicaotang.png", "rep_huichunge.png", "rep_wanlingsanpu.png",
    "rep_qingshiyaoxing.png", "rep_nanjiedanpu.png", "rep_yunzhuanfang.png",
    "rep_shiyizhai.png", "rep_sanweitang.png", "rep_lingxiyaosi.png",
    "rep_banshanlu.png", "rep_player.png",
]
assert len(NAMES) == 18
assert all(os.path.exists(os.path.join(SRC, n)) for n in NAMES)

cols = 6
cell_w, cell_h = 150, 130
pad, label = 8, 20
rows = (len(NAMES) + cols - 1) // cols
sheet = Image.new("RGB", (cols * (cell_w + pad) + pad, rows * (cell_h + label + pad) + pad), (247, 244, 235))
d = ImageDraw.Draw(sheet)
try:
    font = ImageFont.truetype(FONT, 12)
except Exception:
    font = ImageFont.load_default()
for i, name in enumerate(NAMES):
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
print("SHEET:", DST, sheet.size, "images:", len(NAMES))
