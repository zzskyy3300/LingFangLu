# -*- coding: utf-8 -*-
"""镜01 重出：去掉左边那只模糊小纸鹤，其余构图/纸人/右侧纸鹤保持 V1.05。"""
import os
import sys
import json
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import minimax_image as mi

ROOT = r"D:\zs\WINproject\LinFangLu"
GEN = os.path.join(ROOT, "public", "assets", "gen")
REF = os.path.join(GEN, "v01_01_courier_V1.05.png")
NAME = "v01_01_courier_V1.07.png"

PROMPT = (
    "角色造型与整体构图严格参照 <Picture 1>，只做一处改动：删除画面左侧石阶上方那只小的纸鹤。"
    "两名纸人信使沿石阶走来，一前一后：纸人没有头、没有脖子、没有纸筒；最上方就是一个斜抱在怀里的白色信封，"
    "信封折口朝上、正面一个红色火漆点，信封直接替代头部的位置；米白宣纸袍从信封下方垂下，青绿与赭石色镶边，"
    "衣摆有剪纸折角。清晨山道薄雾，山石与雾气与参考图一致。"
    "纸鹤只在画面右侧、后方纸人旁边保留一只，清晰可辨；画面左侧绝不能出现任何纸鹤或飞鸟。"
    "中国水墨设色、宣纸质感。画面中不要任何文字。关键：头部位置只有信封，绝无额外头颈。"
)


def main():
    g = mi.build(PROMPT, 2688, 1504, [(REF, "ref_v01_01_nocrane.png")],
                 "lfl_v01_01_nocrane", seed=42)
    img, dur = mi.run(g)
    out = os.path.join(GEN, NAME)
    mi.fetch(img, out)
    print("OK", out, "%.0fs" % dur)


if __name__ == "__main__":
    main()
