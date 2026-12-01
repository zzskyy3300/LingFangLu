"""v2.27 CR-30：场景底图与客户头像的分辨率升级（超分，不重画）。

为什么是超分而不是重新出图：
  重新生成 20 张场景会改变画风与构图，20 位客户的脸更是全部变样，与已上线的
  观感割裂；而这一轮要解决的是「满屏铺开后发虚」而不是「画面内容不对」。
  实测 1.5 倍 LANCZOS + 轻锐化后，瓦片、窗棂、山脊都能明显变清，无光晕无噪点。

用法：
  python upscale_assets.py --group bg        # 1280x720 -> 1920x1080 WebP
  python upscale_assets.py --group contact   # 96x120   -> 192x240   PNG
  python upscale_assets.py --group all
  python upscale_assets.py --group bg --dry  # 只报告，不写文件
"""
import glob
import os
import sys

from PIL import Image, ImageFilter

PROJ = r"D:\zs\WINproject\LinFangLu"
ASSETS = os.path.join(PROJ, "public", "assets")

BG_SRC, BG_DST = (1280, 720), (1920, 1080)
CT_SRC, CT_DST = (96, 120), (192, 240)


def crop_to_ratio(im, size):
    """先把源图居中裁到目标宽高比，避免比例不一致时被拉伸。

    bg_alchemy 是 1100x640（1.719），与 16:9（1.778）差 3%，直接 resize 会把
    炉子拉宽，须先裁。
    """
    tw, th = size
    target = tw / th
    w, h = im.size
    if abs(w / h - target) < 0.005:
        return im
    if w / h > target:                      # 太宽 → 裁左右
        nw = int(round(h * target))
        x = (w - nw) // 2
        return im.crop((x, 0, x + nw, h))
    nh = int(round(w / target))             # 太高 → 裁上下
    y = (h - nh) // 2
    return im.crop((0, y, w, y + nh))


def upscale_rgb(im, size, radius=1.6, percent=62, threshold=2):
    out = crop_to_ratio(im, size).convert("RGB").resize(size, Image.Resampling.LANCZOS)
    if radius:
        out = out.filter(ImageFilter.UnsharpMask(radius=radius, percent=percent, threshold=threshold))
    return out


def upscale_rgba(im, size, radius=1.2, percent=46, threshold=3):
    """颜色与 alpha 分开处理：直接对 RGBA 锐化会在透明边缘产生白边。"""
    base = crop_to_ratio(im, size)
    rgb = upscale_rgb(base, size, radius, percent, threshold)
    a = base.getchannel("A").resize(size, Image.Resampling.LANCZOS)
    out = rgb.convert("RGBA")
    out.putalpha(a)
    return out


def do_bg(dry=False):
    total_src = total_dst = 0
    for d in ("final", "placeholder"):
        for p in sorted(glob.glob(os.path.join(ASSETS, d, "bg_*.webp"))):
            im = Image.open(p)
            if im.size == BG_DST:
                print(f"  跳过 {d}/{os.path.basename(p)}（已是 {BG_DST[0]}x{BG_DST[1]}）")
                continue
            before = os.path.getsize(p)
            if dry:
                print(f"  [dry] {d}/{os.path.basename(p)} {im.size} -> {BG_DST}")
                continue
            out = upscale_rgb(im, BG_DST)
            # final 有损、placeholder 无损：占位图是大色块，无损比有损更小
            lossless = d == "placeholder"
            out.save(p, "WEBP", quality=88, method=6, lossless=lossless)
            after = os.path.getsize(p)
            total_src += before
            total_dst += after
            print(f"  {d}/{os.path.basename(p):26} {im.size} -> {BG_DST} "
                  f"{before // 1024:4}KB -> {after // 1024:4}KB")
    if not dry:
        print(f"\nbg 合计 {total_src / 1048576:.1f}MB -> {total_dst / 1048576:.1f}MB")


def do_contact(dry=False):
    total_src = total_dst = 0
    for d in ("final", "placeholder"):
        for p in sorted(glob.glob(os.path.join(ASSETS, d, "contact_*.png"))):
            im = Image.open(p)
            if im.size == CT_DST:
                print(f"  跳过 {d}/{os.path.basename(p)}（已是 {CT_DST[0]}x{CT_DST[1]}）")
                continue
            before = os.path.getsize(p)
            if dry:
                print(f"  [dry] {d}/{os.path.basename(p)} {im.size} -> {CT_DST}")
                continue
            out = upscale_rgba(im, CT_DST)
            out.save(p, optimize=True)
            after = os.path.getsize(p)
            total_src += before
            total_dst += after
            print(f"  {d}/{os.path.basename(p):26} {im.size} -> {CT_DST} "
                  f"{before // 1024:4}KB -> {after // 1024:4}KB")
    if not dry:
        print(f"\ncontact 合计 {total_src / 1024:.0f}KB -> {total_dst / 1024:.0f}KB")


def main():
    args = sys.argv[1:]
    dry = "--dry" in args
    group = args[args.index("--group") + 1] if "--group" in args else "all"
    if group in ("bg", "all"):
        print("=== 场景底图 1280x720 -> 1920x1080 ===")
        do_bg(dry)
    if group in ("contact", "all"):
        print("\n=== 客户头像 96x120 -> 192x240 ===")
        do_contact(dry)


if __name__ == "__main__":
    main()
