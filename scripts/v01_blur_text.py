# -*- coding: utf-8 -*-
r"""V1.06 试验：把镜头 02/04 里出现的文字糊到看不清，其他元素保持清晰。

思路：只对「笔画型深色像素」做局部高斯模糊；
  - 镜 02：纸面区域内的深色笔画（含朱印）全部糊掉，香炉/铜钱/木案保持清晰
  - 镜 04：文字笔画糊掉，但大块墨团与红色朱圈保留（连通域面积大的不算文字）
"""
import os
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = r"D:\zs\WINproject\LinFangLu"
GEN = os.path.join(ROOT, "public", "assets", "gen")
OUT = os.path.join(ROOT, "素材输出")
VER = "V1.06"


def blur_strokes(path, dst, roi, radius=6, big_blob=600, keep_red=True):
    im = Image.open(path).convert("RGB")
    a = np.asarray(im).astype(np.int16)
    x0, y0, x1, y1 = roi

    r, g, b = a[:, :, 0], a[:, :, 1], a[:, :, 2]
    lum = (r * 0.3 + g * 0.59 + b * 0.11)
    # 笔画：明显比纸暗、且不是红印泥
    mask = (lum < 120) & (r < 120) & (g < 120) & (b < 120)
    if keep_red:
        red = (r > g + 35) & (r > b + 35)
        mask &= ~red

    # 限定在文字所在区域
    region = np.zeros(mask.shape, dtype=bool)
    region[y0:y1, x0:x1] = True
    mask &= region

    # 连通域：大块墨团保留清晰，只糊小笔画
    if big_blob:
        lab, n = ndimage.label(mask)
        sizes = np.bincount(lab.ravel())
        big = sizes > big_blob
        big[0] = False
        mask &= ~big[lab]

    # 轻微膨胀，把笔画边缘一起带到
    mask = ndimage.binary_dilation(mask, iterations=3)

    blurred = np.asarray(im.filter(ImageFilter.GaussianBlur(radius)))
    out = a.copy()
    out[mask] = blurred[mask]
    res = Image.fromarray(out.astype(np.uint8), "RGB")
    p = os.path.join(GEN, dst)
    res.save(p)
    print("saved", p, "糊化像素", int(mask.sum()))


def main():
    blur_strokes(os.path.join(GEN, "v01_02_waybills_V1.05.png"),
                 "v01_02_waybills_blur_%s.png" % VER,
                 roi=(850, 130, 2050, 1260), radius=24, big_blob=0, keep_red=False)
    blur_strokes(os.path.join(GEN, "v01_04_ledger_text_V1.05.png"),
                 "v01_04_ledger_blur_%s.png" % VER,
                 roi=(480, 280, 1900, 1180), radius=13, big_blob=800, keep_red=True)

    # 对比图：上排原图 / 下排模糊版
    pairs = [("v01_02_waybills_V1.05.png", "v01_02_waybills_blur_%s.png" % VER),
             ("v01_04_ledger_text_V1.05.png", "v01_04_ledger_blur_%s.png" % VER)]
    cw, ch = 620, 348
    sheet = Image.new("RGB", (cw * 2 + 30, (ch + 30) * 2 + 20), (238, 234, 222))
    for i, (a, b) in enumerate(pairs):
        y = i * (ch + 30) + 10
        for j, f in enumerate((a, b)):
            im = Image.open(os.path.join(GEN, f)).convert("RGB").resize((cw, ch), Image.LANCZOS)
            sheet.paste(im, (10 + j * (cw + 10), y))
    p = os.path.join(OUT, "v01_文字模糊对比_%s.jpg" % VER)
    sheet.save(p, quality=90)
    print("saved", p)


if __name__ == "__main__":
    main()
