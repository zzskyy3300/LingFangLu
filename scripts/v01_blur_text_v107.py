# -*- coding: utf-8 -*-
"""V1.07 文字模糊强化版：镜02 连浅色大字也糊掉，但保留纸面质感与物件清晰。

V1.06 只糊了深色小字，标题「玄圃玉坊/运单」浅墨大字被漏掉。
V1.07 判定「与纸面基色有差异的像素」为文字，用中值+高斯两级模糊，
膨胀范围贴合笔画，不做整片涂抹。
"""
import os
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = r"D:\zs\WINproject\LinFangLu"
GEN = os.path.join(ROOT, "public", "assets", "gen")

SRC = os.path.join(GEN, "v01_02_waybills_V1.05.png")
DST = os.path.join(GEN, "v01_02_waybills_blur_V1.07.png")

im = Image.open(SRC).convert("RGB")
a = np.asarray(im).astype(np.int16)
r, g, b = a[:, :, 0], a[:, :, 1], a[:, :, 2]
lum = r * 0.3 + g * 0.59 + b * 0.11

# 纸面区域：运单所在矩形
region = np.zeros(lum.shape, dtype=bool)
region[180:1180, 860:2020] = True

# 用局部背景估计：大尺度中值滤波近似纸面底色
paper = ndimage.median_filter(lum, size=41)
diff = paper - lum  # 文字比纸面暗 → 正值

# 文字：比局部纸面暗 12 以上（覆盖浅墨大字与深色小字）
mask = (diff > 12) & region

# 红色元素保留（火漆/朱印/铜钱串）
red = (r > g + 25) & (r > b + 25)
mask &= ~red

# 去掉噪点、贴合笔画
lab, n = ndimage.label(mask)
sizes = np.bincount(lab.ravel())
mask &= sizes[lab] > 6
mask = ndimage.binary_dilation(mask, iterations=7)

# 只用高斯模糊，避免中值滤波的方块马赛克
blurred = np.asarray(im.filter(ImageFilter.GaussianBlur(22)))
out = a.copy()
out[mask] = blurred[mask]
res = Image.fromarray(out.astype(np.uint8), "RGB")
res.save(DST)
print("saved", DST, "糊化像素", int(mask.sum()))
