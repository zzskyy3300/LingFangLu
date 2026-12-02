#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v2.35 V35-01/03：生成 22 张新素材的 placeholder 版。

来源：final/ 里已生成的 18 张逐买家画像（420×560）与 4 张月末水墨小插画（96×96）。
做法：保留 alpha 轮廓，填成统一的灰纸剪影 —— 尺寸/命名完全一致，缺图时不会破版。
"""
import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FINAL = os.path.join(ROOT, "public", "assets", "final")
PH = os.path.join(ROOT, "public", "assets", "placeholder")

BUYER_FILL = (146, 139, 122, 255)
ICON_FILL = (168, 158, 136, 255)


def main():
    made = 0
    for name in sorted(os.listdir(FINAL)):
        if not (name.startswith("buyer_portrait_") or name.startswith("audit_scene_")):
            continue
        if not name.endswith(".png"):
            continue
        src = os.path.join(FINAL, name)
        dst = os.path.join(PH, name)
        im = Image.open(src).convert("RGBA")
        fill = BUYER_FILL if name.startswith("buyer_portrait_") else ICON_FILL
        solid = Image.new("RGBA", im.size, fill)
        solid.putalpha(im.getchannel("A"))
        solid.save(dst, "PNG", optimize=True)
        made += 1
        print(name, im.size)
    print(f"done {made}")


if __name__ == "__main__":
    main()
