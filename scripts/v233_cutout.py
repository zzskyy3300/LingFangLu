#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
v2.33 V33-04 阶段 0：阿墨半身像素材后处理
------------------------------------------------
AI 出图返回的是「假透明底」（白/浅灰相间的 32px 棋盘格），PNG 头却是 colorType=2（无 alpha），
直接入库会被 asset-audit.mjs 判「全库禁止无 alpha 的 PNG」。

本脚本做两件事：
  1) 抠图：还原棋盘格 → 真 alpha（RGBA，colorType=6），边缘做 1px 柔和过渡，避免锯齿白边
  2) 归一化：按「头部占画幅比例」基准缩放到 120×144，与既有 portrait_assistant.png 完全一致

用法：
  python scripts/v233_cutout.py --dir docs/v2.33_素材生成/raw --out public/assets/final
  python scripts/v233_cutout.py --dir docs/v2.33_素材生成/raw --out public/assets/placeholder
"""
import argparse
import json
import os
import sys

import numpy as np
from PIL import Image

# ---------------------------------------------------------------- 参数

# 旧版阿墨半身像的头部占位（作为对齐基准）
# v2.33 V33-13：原 portrait_assistant.png 已随阿墨情绪化撤除，
#   但下面的实测常数（TOP_Y / FACE_REF_HEIGHT）是当时量出来的基准值，仍作为新图的归一化锚点保留。
# 归一化基准：所有新图按「脸部肤色密度峰」定位脸，
# 统一缩放到同一脸高、同一脸心 y → 四种表情切换时头部不忽大忽小（需求 §3.2 核心约束）。
TARGET_W, TARGET_H = 120, 144
TARGET_TOP_Y = 18            # 归一化后「头顶」落在画幅的 y
                            # （= 旧版半身像实测：内容 bbox 上界 y=7，
                            #   但新图是纯半身像、无旧图的椭圆光晕底，取 18 让头部留白接近旧图观感）
FACE_REF_HEIGHT = 31        # 基准脸高（= 旧版半身像实测值），用于折算统一 scale

# 棋盘格基础周期（1024 宽图上实测 32px）
GRID_CELL = 32
# 棋盘格两种基色（实测白≈255、灰≈233）
GRID_COLORS = np.array([255.0, 233.0])


def load_rgb(path: str) -> np.ndarray:
    im = Image.open(path).convert('RGB')
    return np.asarray(im, dtype=np.float32)


def build_grid_reference(h: int, w: int, phase_x: int = 0, phase_y: int = 0) -> np.ndarray:
    """构造理想棋盘格参考图（每个像素期望的灰度值）。"""
    ys = (np.arange(h) + phase_y) // GRID_CELL
    xs = (np.arange(w) + phase_x) // GRID_CELL
    mask = (ys[:, None] + xs[None, :]) % 2 == 0
    ref = np.where(mask, GRID_COLORS[0], GRID_COLORS[1])
    return ref.astype(np.float32)


def cutout(rgb: np.ndarray) -> np.ndarray:
    """
    抠图 → RGBA。

    两种背景模式自动识别：

    A) **纯色背景**（首选）：背景为纯白/近白平涂。
       用「边界连通泛洪」：只把**与图像边缘连通**的近白像素判为背景。
       人物内部的浅色（高光、宣纸底）不与边缘连通 → 自动保留。
       这样即使人物脸部有一两块白色，也不会被误挖空。

    B) **棋盘格背景**（AI 常见的「假透明」）：白/浅灰 32px 交替。
       与理想棋盘格做亮度距离，偏离小的判为背景。

    两种模式都用最大连通块收敛，去掉零散噪点；
    边缘用亮度偏离做 1~2px 柔和过渡，避免锯齿白边。
    """
    h, w, _ = rgb.shape
    gray = rgb.mean(axis=2)

    # ---- 判别背景模式 ----
    # 棋盘格判定：整幅图里「近白且只有两种灰阶」且呈规则交替 → 取与理想棋盘格的最小平均偏离
    grid_best = None
    for py in (0, GRID_CELL // 2):
        for px in (0, GRID_CELL // 2):
            ref = build_grid_reference(h, w, px, py)
            d = np.abs(gray - ref)
            grid_best = d if grid_best is None else np.minimum(grid_best, d)

    # 纯色背景判定：四角 + 边缘中点的灰度极差很小
    edge_pts = []
    for x in range(0, w, max(1, w // 24)):
        edge_pts += [gray[0, x], gray[h - 1, x]]
    for y in range(0, h, max(1, h // 24)):
        edge_pts += [gray[y, 0], gray[y, w - 1]]
    edge_pts = np.array(edge_pts)
    edge_range = float(edge_pts.max() - edge_pts.min())
    edge_mean = float(edge_pts.mean())

    is_plain = edge_range < 26 and edge_mean > 200
    is_grid = not is_plain and float((grid_best < 14).mean()) > 0.25

    if is_plain:
        # 纯色背景：与边缘连通的近白像素 = 背景
        thr = 236.0
        cand = gray > thr
        bg = _flood_from_border(cand)
        fg = ~bg
        d = np.abs(gray - edge_mean)
    elif is_grid:
        d = grid_best
        fg = d > 26
    else:
        # 兜底：按与边缘灰度差
        d = np.abs(gray - edge_mean)
        fg = d > 26

    # 形态学闭运算：填补前景内部的细缝
    fg = _dilate(fg, 3)
    fg = _erode(fg, 3)

    # 只保留最大连通块
    fg = _keep_largest_component(fg)

    # 边缘柔和：前景区靠近背景的像素按亮度偏离做渐变
    alpha = np.clip((d - 10.0) / 34.0, 0.0, 1.0)
    alpha = np.where(fg, np.maximum(alpha, 0.55), 0.0)
    # 纯色背景下，背景侧的半透明也要被削掉，避免一圈白晕
    if is_plain:
        alpha = np.where(fg, alpha, 0.0)

    out = np.zeros((h, w, 4), dtype=np.uint8)
    out[:, :, :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    out[:, :, 3] = (alpha * 255).astype(np.uint8)
    return out


def _flood_from_border(cand: np.ndarray) -> np.ndarray:
    """
    从图像四边出发做真正的 4 邻接 BFS，返回被泛洪到的区域掩膜。

    ⚠ 不能用「膨胀后求交」近似 —— 3×3 膨胀会穿透 1 像素障碍物，
    导致泛洪沿着人物身上的高光缝隙爬进内部，把脸部白色高光挖空。
    这里用 4 邻接逐层扩展，每步严格限制在 cand 内。

    没有 scipy 的实现，纯 numpy 逐层迭代（每轮 1 像素）。
    """
    h, w = cand.shape
    reach = np.zeros_like(cand)
    reach[0, :] = cand[0, :]
    reach[h - 1, :] = cand[h - 1, :]
    reach[:, 0] = cand[:, 0]
    reach[:, w - 1] = cand[:, w - 1]

    while True:
        grown = reach.copy()
        grown[1:, :] |= reach[:-1, :]
        grown[:-1, :] |= reach[1:, :]
        grown[:, 1:] |= reach[:, :-1]
        grown[:, :-1] |= reach[:, 1:]
        grown &= cand
        if np.array_equal(grown, reach):
            break
        reach = grown
    return reach


def _dilate(mask: np.ndarray, k: int) -> np.ndarray:
    """k×k 全 1 结构元的膨胀（水平用滑动最大值，垂直用逐行）。"""
    if k <= 1:
        return mask
    r = k // 2
    h, w = mask.shape
    m = mask.copy()
    # 水平
    pad = np.pad(m, ((0, 0), (r, r)), constant_values=False)
    out = np.zeros_like(m)
    for dx in range(k):
        out |= pad[:, dx:dx + w]
    m = out
    # 垂直
    pad = np.pad(m, ((r, r), (0, 0)), constant_values=False)
    out = np.zeros_like(m)
    for dy in range(k):
        out |= pad[dy:dy + h, :]
    return out


def _erode(mask: np.ndarray, k: int) -> np.ndarray:
    """k×k 全 1 结构元的腐蚀。"""
    if k <= 1:
        return mask
    r = k // 2
    h, w = mask.shape
    m = mask.copy()
    pad = np.pad(m, ((0, 0), (r, r)), constant_values=True)
    out = np.ones_like(m)
    for dx in range(k):
        out &= pad[:, dx:dx + w]
    m = out
    pad = np.pad(m, ((r, r), (0, 0)), constant_values=True)
    out = np.ones_like(m)
    for dy in range(k):
        out &= pad[dy:dy + h, :]
    return out


def _keep_largest_component(mask: np.ndarray) -> np.ndarray:
    """保留最大连通块（4 邻接，迭代式洪水填充，用 numpy 迭代收敛）。"""
    h, w = mask.shape
    labels = np.zeros((h, w), dtype=np.int32)
    cur = 0
    best_label = 0
    best_size = 0
    ys, xs = np.nonzero(mask)
    for y0, x0 in zip(ys, xs):
        if labels[y0, x0]:
            continue
        cur += 1
        stack = [(y0, x0)]
        labels[y0, x0] = cur
        size = 0
        while stack:
            y, x = stack.pop()
            size += 1
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ny, nx = y + dy, x + dx
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not labels[ny, nx]:
                    labels[ny, nx] = cur
                    stack.append((ny, nx))
        if size > best_size:
            best_size = size
            best_label = cur
    return labels == best_label


def detect_face(rgba: np.ndarray):
    """
    用「肤色密度峰」定位脸部（与姿态无关，作揖前倾时也稳）。

    做法：
      1) 取肤色像素（R-G 差 + 亮度窗口 + alpha 有效）
      2) 只在上半部统计（脸一定在上半部，手在下半部）
      3) 逐行肤色计数 → 平滑 → 取最大峰，峰顶两侧降到峰高一半处的距离 = 脸高
      4) 脸心 = 峰顶

    返回 (face_center_y, face_height)
    """
    a = rgba[:, :, 3]
    R = rgba[:, :, 0].astype(np.int32)
    G = rgba[:, :, 1].astype(np.int32)
    skin = (R - G > 8) & (R > 90) & (a > 60)
    h = skin.shape[0]
    limit = int(h * 0.55)
    skin[limit:, :] = False

    rows = skin.sum(axis=1).astype(np.float32)
    if rows.max() <= 0:
        return None
    sm = _smooth1d(rows, 15)
    peak = int(np.argmax(sm))
    peak_v = sm[peak]
    if peak_v <= 0:
        return None

    # 半高宽
    half = peak_v / 2.0
    up = peak
    while up > 0 and sm[up] > half:
        up -= 1
    dn = peak
    while dn < h - 1 and sm[dn] > half:
        dn += 1
    face_h = max(8, dn - up)
    return float(peak), float(face_h)


def normalize_to_120x144(rgba: np.ndarray, top_y: int, scale: float) -> Image.Image:
    """
    缩放到 120×144 并对齐。

    ⚠ **锚点用「头顶」（内容 bbox 的上边界），不用脸心**：
      · 脸心会随表情/姿态飘（皱眉、低头都会动），用它锚定会让切换时人物上下跳；
      · 头顶是人物在画幅里的绝对上界，最稳定 —— 8 张图头顶齐平 + 统一缩放，
        无论切换表情还是播放作揖动画，人物在画幅里的位置与大小都完全不动。

    scale 由外部统一指定：8 张图共用同一比例，否则按各自脸高缩放会忽大忽小。
    """
    im = Image.fromarray(rgba, 'RGBA')
    new_w = max(1, int(round(rgba.shape[1] * scale)))
    new_h = max(1, int(round(rgba.shape[0] * scale)))
    im = im.resize((new_w, new_h), Image.LANCZOS)

    canvas = Image.new('RGBA', (TARGET_W, TARGET_H), (0, 0, 0, 0))
    # 水平居中
    offset_x = (TARGET_W - new_w) // 2
    # 垂直：让头顶落在 TARGET_TOP_Y
    offset_y = TARGET_TOP_Y - int(round(top_y * scale))
    canvas.alpha_composite(im, (offset_x, offset_y))
    return canvas


def _smooth1d(arr: np.ndarray, k: int) -> np.ndarray:
    if k <= 1:
        return arr
    r = k // 2
    pad = np.pad(arr, (r, r), mode='edge')
    out = np.zeros_like(arr)
    for i in range(k):
        out += pad[i:i + len(arr)]
    return out / k


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--dir', required=True, help='原始出图目录')
    ap.add_argument('--out', required=True, help='输出目录（final 或 placeholder）')
    ap.add_argument('--map', default='', help='原图文件名 → 目标文件名的 JSON 映射')
    ap.add_argument('--order', default='', help='逗号分隔的目标文件名顺序（按生成先后）')
    args = ap.parse_args()

    os.makedirs(args.out, exist_ok=True)

    files = sorted(f for f in os.listdir(args.dir) if f.lower().endswith('.png'))
    if not files:
        print('!! 目录里没有 PNG', file=sys.stderr)
        return 1

    # 映射：优先读 JSON（注意 Windows 下 argv 传中文路径会编码失败，
    # 故先在脚本内按固定顺序兜底）
    mapping = {}
    if args.map and os.path.exists(args.map):
        with open(args.map, 'r', encoding='utf-8') as fh:
            mapping = json.load(fh)

    order = [s.strip() for s in args.order.split(',') if s.strip()]
    if not mapping and len(order) == len(files):
        # 按「文件名里的时间戳」排序 = 生成顺序
        mapping = {f: order[i] for i, f in enumerate(files)}

    if len(mapping) != len(files):
        print(f'!! 映射数({len(mapping)}) 与文件数({len(files)}) 不一致', file=sys.stderr)
        return 1

    report = []
    # 先全部抠图 + 定位头顶/脸高
    faces = {}
    for f in files:
        rgb = load_rgb(os.path.join(args.dir, f))
        rgba = cutout(rgb)
        face = detect_face(rgba)
        if face is None:
            print(f'!! {f}: 未检测到脸部', file=sys.stderr)
            continue
        a = rgba[:, :, 3] > 40
        ys = np.nonzero(a)[0]
        if len(ys) == 0:
            print(f'!! {f}: 抠图后无有效像素', file=sys.stderr)
            continue
        faces[f] = (rgb, rgba, int(ys.min()), face[1])

    if not faces:
        print('!! 无可用图片', file=sys.stderr)
        return 1

    # 统一 scale：以「基准图（calm）」的脸高折算，8 张共用
    base_f = mapping.get(files[0])
    base_file = next((f for f in files if mapping.get(f) == base_f), None)
    base_face_h = faces[base_file][3] if base_file else list(faces.values())[0][3]
    uni_scale = FACE_REF_HEIGHT / float(base_face_h)

    for f in files:
        if f not in faces:
            continue
        rgb, rgba, top_y, face_h = faces[f]
        target = mapping.get(f)
        if target is None:
            print(f'!! 未指定目标名，跳过：{f}', file=sys.stderr)
            continue

        out_im = normalize_to_120x144(rgba, top_y, uni_scale)

        dst = os.path.join(args.out, target)
        out_im.save(dst, 'PNG')
        report.append({
            'src': f, 'dst': target,
            'src_size': f'{rgb.shape[1]}x{rgb.shape[0]}',
            'top_y': top_y,
            'face_h': round(face_h, 1),
            'scale': round(uni_scale, 5),
        })
        print(f'  {target}  源{rgb.shape[1]}x{rgb.shape[0]}  头顶{top_y} 脸高{face_h:.0f}  scale{uni_scale:.4f}')

    print(f'\n完成 {len(report)} 张 → {args.out}')
    return 0 if report else 1


if __name__ == '__main__':
    sys.exit(main())
