# -*- coding: utf-8 -*-
"""V01 字幕描边效果图：去掉浅色衬底，仅用描边文字。出一张对比图供确认。"""
import os
import subprocess
import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = r"D:\zs\WINproject\LinFangLu"
I2V = os.path.join(ROOT, "素材输出", "I2V")
OUT = os.path.join(ROOT, "素材输出", "字幕描边效果预览_V1.07.jpg")
FF = imageio_ffmpeg.get_ffmpeg_exe()
W, H = 1280, 720
TEXT = "账册原件，藏在其中"

# 从镜04动画取一帧真实画面（暗部背景，验证描边可读性）
src = os.path.join(I2V, "lfl_v01_04_00001_.mp4")
p = subprocess.run([FF, "-v", "error", "-ss", "1.5", "-i", src, "-frames:v", "1",
                    "-vf", "scale=%d:%d" % (W, H), "-f", "image2pipe", "-vcodec", "png", "-"],
                   capture_output=True)
import io
base = Image.open(io.BytesIO(p.stdout)).convert("RGB")

FONT_PATH = r"C:\Windows\Fonts\simhei.ttf"
font = ImageFont.truetype(FONT_PATH, 44)

def render(im_text, fill, stroke, sw, shadow=False):
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    tw = d.textlength(im_text, font=font)
    cx, cy = W // 2, H - 96
    x, y = cx - tw / 2, cy - 28
    if shadow:
        d.text((x + 2, y + 3), im_text, font=font, fill=(0, 0, 0, 150))
    d.text((x, y), im_text, font=font, fill=fill, stroke_width=sw, stroke_fill=stroke)
    out = Image.alpha_composite(base.convert("RGBA"), layer).convert("RGB")
    return out

# 旧版（浅色衬底）
old = base.copy()
d = ImageDraw.Draw(old)
tw = d.textlength(TEXT, font=font)
cx, cy = W // 2, H - 96
d.rectangle([cx - tw / 2 - 26, cy - 62, cx + tw / 2 + 26, cy + 62], fill=(244, 240, 228))
d.text((cx - tw / 2, cy - 34), TEXT, font=font, fill=(16, 18, 16))

variants = [
    ("旧版·浅色衬底", old),
    ("A 米白字+墨绿描边(3px)", render(TEXT, (247, 243, 232, 255), (26, 42, 38, 255), 3)),
    ("B 米白字+深墨描边(4px)+投影", render(TEXT, (247, 243, 232, 255), (18, 20, 20, 255), 4, shadow=True)),
    ("C 墨色字+米白描边(3px)", render(TEXT, (26, 30, 28, 255), (244, 238, 220, 255), 3)),
]

# 2x2 拼图，每格带标题
cw, ch = 640, 360
sheet = Image.new("RGB", (cw * 2 + 30, (ch + 36) * 2 + 20), (238, 234, 222))
sd = ImageDraw.Draw(sheet)
tfont = ImageFont.truetype(r"C:\Windows\Fonts\simhei.ttf", 22)
for i, (label, im) in enumerate(variants):
    gx, gy = i % 2, i // 2
    x = 10 + gx * (cw + 10)
    y = 10 + gy * (ch + 46)
    sd.text((x + 4, y), label, font=tfont, fill=(30, 30, 30))
    sheet.paste(im.resize((cw, ch), Image.LANCZOS), (x, y + 32))
sheet.save(OUT, quality=92)
print("->", OUT)
