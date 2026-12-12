# -*- coding: utf-8 -*-
"""分析六段 I2V 视频开头帧的帧间差异，定位「跳回首帧」卡顿原因。"""
import os
import subprocess
import numpy as np
import imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()
I2V = r"D:\zs\WINproject\LinFangLu\素材输出\I2V"
OUT = r"D:\zs\WINproject\LinFangLu\素材输出"
W, H = 320, 180

for i in range(1, 7):
    p = os.path.join(I2V, "lfl_v01_%02d_00001_.mp4" % i)
    r = subprocess.run([FF, "-v", "error", "-i", p, "-frames:v", "16",
                        "-vf", "scale=%d:%d" % (W, H), "-f", "rawvideo",
                        "-pix_fmt", "gray", "-"], capture_output=True)
    n = len(r.stdout) // (W * H)
    f = np.frombuffer(r.stdout[:n * W * H], dtype=np.uint8).reshape(n, H, W).astype(np.float32)
    d = [float(np.mean(np.abs(f[k + 1] - f[k]))) for k in range(n - 1)]
    print("镜%02d 前16帧相邻差: %s" % (i, " ".join("%.2f" % v for v in d)))
