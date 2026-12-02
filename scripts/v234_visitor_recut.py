#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v2.34 V34-02：访客立绘按展示尺寸重出（从原始 576×736 原图重新裁切+抠图）。

为什么要走"回原图"而不是"重新生成"：
  实测 `E:\\AI_Video\\_work\\linfang_mod2_out\\_raw_visitor_01~12.png` 是 **576×736** 的原图，
  当年入库时被缩到 **96×120**（缩了 6 倍）。也就是说"分辨率太低"不是模型能力问题，
  是**入库时缩小了**。回原图重裁可以 100% 保住人物相貌，只补回丢失的像素；
  重新生成则 12 张脸全部换人，与已上线观感割裂（v2.27 CR-30 超分时踩过同样的取舍）。

处理链：
  1) 原图 576×736（比例 0.783）→ 居中裁到 2:3（490×736）
  2) 背景（米白纸底 + 边缘投影）用**4 邻接泛洪**从画布边缘剥掉 → alpha
     · 不能用"膨胀后求交"近似（会穿透 1px 障碍爬进人物内部，v2.33 坑 2）
     · 投影比纸底暗，用「色差 + 低饱和」双条件圈定候选，避免留下一圈灰边
  3) 缩放到 600×900（1.22 倍 LANCZOS）+ 轻锐化（补回缩放损失）
  4) 存 RGBA PNG（asset-audit 要求 colorType=6）

用法：
  python scripts/v234_visitor_recut.py                # 全部 12 张
  python scripts/v234_visitor_recut.py --only 01,05   # 只做两张
  python scripts/v234_visitor_recut.py --dry          # 只报告，不写文件
"""
import argparse
import os
import shutil

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = r"E:\AI_Video\_work\linfang_mod2_out"
FINAL = os.path.join(ROOT, "public", "assets", "final")
PH = os.path.join(ROOT, "public", "assets", "placeholder")
BACKUP = os.path.join(ROOT, "docs", "_v234_visitor_backup")

TARGET = (600, 900)
RATIO = TARGET[0] / TARGET[1]          # 2:3

# 候选背景判定：与四角取样色的最大通道差 <= DIFF，且饱和度 <= SAT
DIFF = 26
SAT = 26


def crop_ratio(im, ratio):
    w, h = im.size
    if w / h > ratio:
        nw = int(round(h * ratio))
        x = (w - nw) // 2
        return im.crop((x, 0, x + nw, h))
    nh = int(round(w / ratio))
    y = (h - nh) // 2
    return im.crop((0, y, w, y + nh))


def bg_color(arr):
    """四角 12×12 取样求中位数，作为纸底色。"""
    h, w, _ = arr.shape
    patches = []
    for y0, x0 in [(0, 0), (0, w - 12), (h - 12, 0), (h - 12, w - 12)]:
        patches.append(arr[y0:y0 + 12, x0:x0 + 12].reshape(-1, 3))
    px = np.concatenate(patches, axis=0)
    return np.median(px, axis=0)


def flood_alpha(rgb):
    """4 邻接逐层扩展：只剥与画布边缘连通的背景像素。"""
    arr = rgb.astype(np.int16)
    h, w, _ = arr.shape
    base = bg_color(arr.astype(np.float32))
    diff = np.abs(arr - base[None, None, :]).max(axis=2)

    mx = arr.max(axis=2)
    mn = arr.min(axis=2)
    sat = mx - mn
    # 候选：接近纸底色 或 低饱和的浅色（投影是低饱和、比纸底暗一点的灰）
    cand = (diff <= DIFF) | ((sat <= SAT) & (mx >= 150))

    reach = np.zeros((h, w), dtype=bool)
    reach[0, :] = cand[0, :]
    reach[-1, :] = cand[-1, :]
    reach[:, 0] = cand[:, 0]
    reach[:, -1] = cand[:, -1]

    for _ in range(h + w):
        grown = np.zeros_like(reach)
        grown[1:, :] |= reach[:-1, :]
        grown[:-1, :] |= reach[1:, :]
        grown[:, 1:] |= reach[:, :-1]
        grown[:, :-1] |= reach[:, 1:]
        new = (grown & cand) & ~reach
        if not new.any():
            break
        reach |= new
    return reach


def process(name, dry=False):
    src = os.path.join(SRC_DIR, f"_raw_{name}.png")
    if not os.path.exists(src):
        print(f"[{name}] 缺原图 {src}")
        return None
    im = Image.open(src).convert("RGB")
    im = crop_ratio(im, RATIO)
    rgb = np.array(im)
    bgmask = flood_alpha(rgb)
    alpha = np.where(bgmask, 0, 255).astype(np.uint8)
    # 1px 羽化：避免锯齿白边
    a_img = Image.fromarray(alpha).filter(ImageFilter.GaussianBlur(0.8))
    out = Image.fromarray(rgb).convert("RGBA")
    out.putalpha(a_img)
    out = out.resize(TARGET, Image.Resampling.LANCZOS)
    out = out.filter(ImageFilter.UnsharpMask(radius=1.2, percent=55, threshold=3))

    keep = 100.0 * (1 - bgmask.mean())
    if dry:
        print(f"[{name}] {im.size} → {TARGET}, 前景占比 {keep:.1f}% (dry)")
        return None

    os.makedirs(BACKUP, exist_ok=True)
    for d in (FINAL, PH):
        dst = os.path.join(d, f"{name}.png")
        if os.path.exists(dst):
            shutil.copy2(dst, os.path.join(BACKUP, f"{os.path.basename(d)}_{name}.png"))
    # 只写 final；placeholder 由 gen_v234_placeholder_assets.py 画同尺寸淡色剪影，
    # 否则 placeholder 会变成"和正式图一样重"的副本（失去占位图的意义）
    out.save(os.path.join(FINAL, f"{name}.png"), optimize=True)
    print(f"[{name}] {im.size} → {TARGET}, 前景占比 {keep:.1f}%")
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="")
    ap.add_argument("--dry", action="store_true")
    a = ap.parse_args()
    names = [f"visitor_{i:02d}" for i in range(1, 13)]
    if a.only:
        want = {x.strip().zfill(2) for x in a.only.split(",")}
        names = [n for n in names if n[-2:] in want]
    for n in names:
        process(n, a.dry)


if __name__ == "__main__":
    main()
