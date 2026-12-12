# -*- coding: utf-8 -*-
"""镜01：去掉左侧那只模糊的小纸鹤，保留纸人、右侧纸鹤、山石不变。

策略：纸鹤背后是浅色雾气，右侧紧邻深色山石，直接用 cv2.inpaint 会把山石黑边拉进来。
改为从纸鹤左上方同质地雾气区域采样一块，做羽化边缘的 alpha 融合；
再用小半径 inpaint 清理接缝。
"""
import os
import numpy as np
import cv2
from PIL import Image

ROOT = r"D:\zs\WINproject\LinFangLu"
GEN = os.path.join(ROOT, "public", "assets", "gen")
SRC = os.path.join(GEN, "v01_01_courier_V1.05.png")
DST = os.path.join(GEN, "v01_01_courier_V1.07.png")

src = cv2.imread(SRC).astype(np.float32)
h, w = src.shape[:2]

# 目标矩形：小纸鹤所在区域
x0, y0, x1, y1 = 355, 695, 565, 885
tw, th = x1 - x0, y1 - y0

# 采样源：左上方同质地雾气（避开山石与纸人）
sx0, sy0 = x0 - 190, y0 - 30
patch = src[sy0:sy0 + th, sx0:sx0 + tw].copy()

# 羽化蒙版：中间完全用采样，边缘渐变回原图
yy, xx = np.mgrid[0:th, 0:tw]
dist = np.minimum.reduce([xx, tw - 1 - xx, yy, th - 1 - yy]).astype(np.float32)
feather = 26.0
alpha = np.clip(dist / feather, 0, 1)
# 平滑过渡
alpha = alpha * alpha * (3 - 2 * alpha)
alpha = alpha[..., None]

out = src.copy()
region = out[y0:y1, x0:x1]
out[y0:y1, x0:x1] = region * (1 - alpha) + patch * alpha
out = np.clip(out, 0, 255).astype(np.uint8)

# 用极小半径 inpaint 清理可能的接缝（只在边缘 2px）
mask = np.zeros((h, w), np.uint8)
cv2.rectangle(mask, (x0, y0), (x1, y1), 255, -1)
cv2.rectangle(mask, (x0 + 3, y0 + 3), (x1 - 3, y1 - 3), 0, -1)
out = cv2.inpaint(out, mask, 3, cv2.INPAINT_TELEA)

cv2.imwrite(DST, out, [cv2.IMWRITE_PNG_COMPRESSION, 3])
print("->", DST)

a = Image.open(SRC).crop((250, 650, 650, 1050))
b = Image.open(DST).crop((250, 650, 650, 1050))
sheet = Image.new("RGB", (810, 400), (238, 234, 222))
sheet.paste(a, (5, 0)); sheet.paste(b, (405, 0))
p = os.path.join(ROOT, "素材输出", "镜01去纸鹤对比_V1.07.jpg")
sheet.save(p, quality=92)
print("->", p)
