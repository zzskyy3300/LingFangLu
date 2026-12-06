# -*- coding: utf-8 -*-
"""
v2.38 V38-07：炼丹炉分层素材后处理。

输入（public/assets/gen/，MiniMax 出图 2688×1504）：
  bg_alchemy_base.png —— 完整炉子 + 桌案 + 炭盆（实色背景），作静态底图
  bg_alchemy_body.png —— 炉身（棋盘格假透明背景）
  bg_alchemy_lid.png  —— 炉盖（棋盘格假透明背景）

输出：
  final/bg_alchemy_base.webp / placeholder/...  1920×1080 不透明（过 bg_* 规格）
  final/furnace_body.png      / placeholder/...  RGBA 抠底（furnace_* 不触发尺寸规则）
  final/furnace_lid.png       / placeholder/...  RGBA 抠底

棋盘格假透明：AI 出图是白/灰 32px 交替棋盘格。按像素与理想棋盘格的亮度距离判背景，
边缘 1px 柔化，避免锯齿白边。炉身内部的高光不与棋盘格同色，自动保留。
"""
import os
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GEN = os.path.join(ROOT, 'public', 'assets', 'gen')
FINAL = os.path.join(ROOT, 'public', 'assets', 'final')
PLACE = os.path.join(ROOT, 'public', 'assets', 'placeholder')
GRID = 32
CELLS = np.array([255.0, 233.0])


def grid_ref(h, w, px, py):
    ys = (np.arange(h) + py) // GRID
    xs = (np.arange(w) + px) // GRID
    mask = (ys[:, None] + xs[None, :]) % 2 == 0
    return np.where(mask, CELLS[0], CELLS[1]).astype(np.float32)


def cutout_checker(im_rgb, cells):
    arr = np.asarray(im_rgb.convert('RGB'), dtype=np.float32)
    h, w, _ = arr.shape
    gray = arr.mean(axis=2)
    # 自适应棋盘格相位与周期：AI 出图的棋盘格在 2688 宽上仍是 32px 交替
    best = np.full((h, w), 1e9, dtype=np.float32)
    for cell in (GRID, GRID // 2 * 3, GRID * 2):
        for py in (0, cell // 2):
            for px in (0, cell // 2):
                ys = (np.arange(h) + py) // cell
                xs = (np.arange(w) + px) // cell
                m = (ys[:, None] + xs[None, :]) % 2 == 0
                ref = np.where(m, cells[0], cells[1]).astype(np.float32)
                best = np.minimum(best, np.abs(gray - ref))
    # 背景：与棋盘格距离 < 18（不限制明暗，浅/深棋盘格都适用）
    is_bg = (best < 18)
    # 只保留与边缘连通的背景（防止炉身浅色被误挖）
    from collections import deque
    visited = np.zeros_like(is_bg, dtype=bool)
    q = deque()
    for x in range(w):
        if is_bg[0, x]: q.append((0, x)); visited[0, x] = True
        if is_bg[h - 1, x]: q.append((h - 1, x)); visited[h - 1, x] = True
    for y in range(h):
        if is_bg[y, 0]: q.append((y, 0)); visited[y, 0] = True
        if is_bg[y, w - 1]: q.append((y, w - 1)); visited[y, w - 1] = True
    while q:
        y, x = q.popleft()
        for dy, dx in ((1,0),(-1,0),(0,1),(0,-1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and is_bg[ny, nx] and not visited[ny, nx]:
                visited[ny, nx] = True; q.append((ny, nx))
    alpha = np.where(visited, 0, 255).astype(np.uint8)
    rgba = np.dstack([np.clip(arr, 0, 255).astype(np.uint8), alpha])
    out = Image.fromarray(rgba, 'RGBA')
    # 边缘柔化 1px
    a = out.getchannel('A').filter(ImageFilter.GaussianBlur(0.6))
    out.putalpha(a)
    return out


def save_both(img, name):
    for d in (FINAL, PLACE):
        os.makedirs(d, exist_ok=True)
        img.save(os.path.join(d, name))


def main():
    # base：缩到 1920×1080 不透明 webp
    base = Image.open(os.path.join(GEN, 'bg_alchemy_base.png')).convert('RGB')
    base = base.resize((1920, 1080), Image.LANCZOS)
    save_both(base, 'bg_alchemy_base.webp')

    # body / lid：抠底 → RGBA PNG，宽 1200 等比缩放
    for src, name in (('bg_alchemy_body.png', 'furnace_body.png'),
                      ('bg_alchemy_lid.png', 'furnace_lid.png')):
        im = Image.open(os.path.join(GEN, src)).convert('RGB')
        # 从四角采样自动定棋盘格两基色（body 浅 226/236，lid 深 62/75）
        a = np.asarray(im, dtype=np.float32)
        hh, ww = a.shape[:2]
        corner_vals = [a[0,0].mean(), a[0,ww-1].mean(), a[hh-1,0].mean(), a[hh-1,ww-1].mean()]
        lo = min(corner_vals); hi = max(corner_vals)
        if hi - lo < 5: lo, hi = min(corner_vals) - 6, max(corner_vals) + 6
        cells = np.array([lo, hi], dtype=np.float32)
        cut = cutout_checker(im, cells)
        # 裁到非透明 bbox 留一点边
        bbox = cut.getchannel('A').getbbox()
        if bbox:
            pad = 12
            bbox = (max(0, bbox[0]-pad), max(0, bbox[1]-pad),
                    min(cut.width, bbox[2]+pad), min(cut.height, bbox[3]+pad))
            cut = cut.crop(bbox)
        # lid 外围有一圈暖色光晕与深棋盘格混在一起，单靠颜色阈值清不干净；
        # 炉盖本体是椭圆，用 alpha 主体的 1%/99% 分位 bbox 生成椭圆羽化蒙版再乘上去。
        if src == 'bg_alchemy_lid.png':
            alpha_arr = np.asarray(cut.getchannel('A'))
            ys, xs = np.where(alpha_arr > 0)
            if len(ys):
                cy, cx = float(np.median(ys)), float(np.median(xs))
                # 用 0.5%~99.5% 分位估算主体范围，抗零散噪点
                ylo, yhi = np.percentile(ys, 0.5), np.percentile(ys, 99.5)
                xlo, xhi = np.percentile(xs, 0.5), np.percentile(xs, 99.5)
                ry, rx = (yhi - ylo) / 2 + 6, (xhi - xlo) / 2 + 6
                yy, xx = np.ogrid[:cut.height, :cut.width]
                ellipse = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
                mask = np.clip((1.06 - ellipse) * 700, 0, 255).astype(np.uint8)
                mimg = Image.fromarray(mask, 'L').filter(ImageFilter.GaussianBlur(1.0))
                a = Image.fromarray(alpha_arr, 'L')
                cut.putalpha(Image.fromarray(
                    (np.asarray(a, dtype=np.float32) * np.asarray(mimg, dtype=np.float32) / 255).astype(np.uint8), 'L'))
        if cut.width > 1200:
            nh = round(cut.height * 1200 / cut.width)
            cut = cut.resize((1200, nh), Image.LANCZOS)
        save_both(cut, name)
        print('OK', name, cut.size)

    print('OK bg_alchemy_base.webp 1920x1080')


if __name__ == '__main__':
    main()
