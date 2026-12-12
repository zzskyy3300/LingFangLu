# -*- coding: utf-8 -*-
r"""V01 幕二《小有名气》I2V 成片 V1.7

六段 MiniMax 动画 → 逐帧交叉溶解转场（保证 22s/528 帧完整）→ 描边字幕 + 旁白 + ACE-Step 定制 BGM
V1.2：BGM 由 bgm_xuanpu.mp3 换为 ACE-Step 定制曲（清冷→渐暖→疑惑，22s 成片版）
V1.3：镜01/02/04 换新版动画；去掉全部效果音（只留 BGM）；字幕去浅色衬底改描边
V1.4：字幕改用方案 A（米白字 + 墨绿描边 3px，无投影）
V1.5：跳过每段 I2V 前 2 帧，消除开头 I2V 首帧锁定的跳变
V1.6：修复转场取样错位（后一段取样未减 prev_tail 导致时间轴回退），彻底消除段首卡顿
V1.7：加入旁白配音（三句 narrator/阅历感解说，按 voiceTiming.json 摆位）；BGM 侧链压缩让位人声
V1.8：镜 05 换首尾帧+中间帧锚点重出的动画（红雾已压住）；成片输出改名 V1.8

用法：E:/IndexTTS2/.venv/Scripts/python.exe scripts/make_v01_i2v.py
"""
import os
import json
import shutil
import subprocess
import tempfile

import numpy as np
import soundfile as sf
import scipy.signal
import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

FF = imageio_ffmpeg.get_ffmpeg_exe()
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUDIO = os.path.join(ROOT, "public", "assets", "audio")
VOICE_SINGLE = os.path.join(ROOT, "..", "素材", "语音_CosyVoice3", "单句")
TIMING = os.path.join(ROOT, "src", "data", "voiceTiming.json")
I2V = os.path.join(ROOT, "素材输出", "I2V")
OUT = os.path.join(ROOT, "素材输出", "视频成片")
SR = 32000
FPS = 24
W, H = 1280, 720
DUR = 22.0
TOTAL = int(DUR * FPS)

SHOTS = [
    (0, 4, "四纸榜文，皆已履约", "sfx_arrive.wav"),
    (4, 8, "香火四百，坊门渐热", "sfx_click.wav"),
    (8, 12, None, "sfx_click.wav"),
    (12, 16, "账册原件，藏在其中", "sfx_click.wav"),
    (16, 19, "证据其一 · 账册原件", "sfx_settle.wav"),
    (19, 22, None, None),
]
TRANS = [(4.0, 0.55), (8.0, 0.45), (12.0, 0.35), (16.0, 0.45), (19.0, 0.60)]


def run(cmd, desc=""):
    r = subprocess.run(cmd, capture_output=True)
    if r.returncode:
        print("FAIL", desc, r.stderr.decode("utf-8", "replace")[-1200:])
        raise SystemExit(1)


def read_frames(path, count):
    p = subprocess.Popen(
        [FF, "-v", "error", "-i", path, "-frames:v", str(count),
         "-vf", "scale=%d:%d:force_original_aspect_ratio=increase,crop=%d:%d,fps=%d" % (W, H, W, H, FPS),
         "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        stdout=subprocess.PIPE)
    buf = p.stdout.read()
    p.wait()
    n = len(buf) // (W * H * 3)
    return np.frombuffer(buf[:n * W * H * 3], dtype=np.uint8).reshape(n, H, W, 3)


def draw_subtitles(frames):
    # 方案 A：米白字 + 墨绿描边 3px，无投影、无浅色衬底
    font = ImageFont.truetype(r"C:\Windows\Fonts\simhei.ttf", 44)
    for start, end, text, _ in SHOTS:
        if not text:
            continue
        a, b = int((start + 0.15) * FPS), int((end - 0.15) * FPS)
        for k in range(a, min(b, len(frames))):
            im = Image.fromarray(frames[k]).convert("RGBA")
            ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            d = ImageDraw.Draw(ov)
            tw = d.textlength(text, font=font)
            cx, cy = W // 2, H - 96
            x, y = cx - tw / 2, cy - 28
            d.text((x, y), text, font=font, fill=(247, 243, 232, 255),
                   stroke_width=3, stroke_fill=(26, 42, 38, 255))
            frames[k] = np.asarray(Image.alpha_composite(im, ov).convert("RGB"))
    print("  字幕烧录完成")


def sfx_track():
    out = np.zeros(int(DUR * SR), dtype="float32")
    for start, end, _, name in SHOTS:
        if not name:
            continue
        p = os.path.join(AUDIO, name)
        if not os.path.exists(p):
            continue
        y, sr = sf.read(p, dtype="float32")
        if y.ndim > 1:
            y = y.mean(1)
        if sr != SR:
            y = scipy.signal.resample(y, int(round(len(y) * SR / sr))).astype("float32")
        n = min(len(y), int((end - start) * SR))
        if len(y) < n:
            y = np.pad(y, (0, n - len(y)))
        s0 = int(start * SR)
        out[s0:s0 + n] += y[:n] * 0.55
    return out


def voice_track():
    """按 voiceTiming.json 的 v01 cues 把旁白单句摆到 22s 时间轴"""
    timing = json.load(open(TIMING, encoding="utf-8"))
    cues = timing["videos"]["v01"]["cues"]
    out = np.zeros(int(DUR * SR), dtype="float32")
    for c in cues:
        lid = c["lineId"]
        hits = [f for f in os.listdir(VOICE_SINGLE) if f.startswith(lid + "_")]
        if not hits:
            raise SystemExit("缺少配音单句: " + lid)
        y, sr = sf.read(os.path.join(VOICE_SINGLE, hits[0]), dtype="float32")
        if y.ndim > 1:
            y = y.mean(1)
        if sr != SR:
            y = scipy.signal.resample(y, int(round(len(y) * SR / sr))).astype("float32")
        s0 = int(float(c["voiceStart"]) * SR)
        n = min(len(y), len(out) - s0)
        out[s0:s0 + n] += y[:n]
        print("  配音 %s @%.2fs %.2fs" % (lid, c["voiceStart"], len(y) / SR), flush=True)
    return out


def main():
    srcs = []
    for i in range(1, 7):
        p = os.path.join(I2V, "lfl_v01_%02d_00001_.mp4" % i)
        if not os.path.exists(p):
            raise SystemExit("缺少第 %d 段 I2V 视频" % i)
        srcs.append(p)

    tmp = tempfile.mkdtemp(prefix="v01_i2v_")
    try:
        trans_n = [int(round(t * FPS)) for _, t in TRANS]
        extra = []
        for i in range(6):
            before = trans_n[i - 1] // 2 if i > 0 else 0
            after = (trans_n[i] + 1) // 2 if i < 5 else 0
            extra.append((before, after))
        need = [int((SHOTS[i][1] - SHOTS[i][0]) * FPS) + extra[i][0] + extra[i][1]
                for i in range(6)]
        print("  段帧数", need, "转场帧", trans_n, flush=True)

        # MiniMax-H3 I2V 的第 0 帧锁定首帧图，第 1 帧才启动运动，
        # 首帧→第 2 帧有一次远大于正常运动的跳变（微动镜头达 3~5 倍）。
        # 跳过前 2 帧，从运动已稳定的帧开始，消除每段开头的卡顿感。
        SKIP_START = 2

        segs = []
        for i, (src, n) in enumerate(zip(srcs, need)):
            f = read_frames(src, n + SKIP_START + 20)
            if len(f) < n + SKIP_START:
                f = np.concatenate([f] * 3)[:n + SKIP_START]
            segs.append(f[SKIP_START:SKIP_START + n])
            print("  镜%02d 取 %d 帧（跳过前 %d 帧）" % (i + 1, n, SKIP_START), flush=True)

        # 每镜取 core 帧，段首/段尾多出的帧只用于转场，不占时间轴
        core = [int((SHOTS[i][1] - SHOTS[i][0]) * FPS) for i in range(6)]
        frames = np.concatenate([segs[i][extra[i][0]:extra[i][0] + core[i]]
                                 for i in range(6)], axis=0)
        assert len(frames) == TOTAL, len(frames)

        # 转场覆盖在边界上（不插入帧），保证六镜时间点严格对齐
        boundaries = [sum(core[:j + 1]) for j in range(5)]
        for j, b in enumerate(boundaries):
            prev_tail = extra[j][1]
            nxt_head = extra[j + 1][0]
            assert prev_tail + nxt_head == trans_n[j], (j, prev_tail, nxt_head, trans_n[j])
            a0 = extra[j][0] + core[j] - prev_tail
            b0 = extra[j + 1][0]
            for k in range(trans_n[j]):
                a = segs[j][a0 + k].astype(np.float32)
                # 关键：后一段取样必须减去 prev_tail，否则转场结束时 bimg 超前
                # prev_tail 帧，随后正常帧序列回退，造成「跳回上一帧」的卡顿。
                # k < prev_tail 时位置仍属前一段，bimg 固定用下一镜首帧做淡入。
                bi = b0 + max(0, k - prev_tail)
                bimg = segs[j + 1][bi].astype(np.float32)
                # 最后一帧 alpha 到 1.0，与后续正常帧无缝衔接
                alpha = (k + 1) / float(trans_n[j])
                frames[b - prev_tail + k] = (a * (1 - alpha) + bimg * alpha).astype(np.uint8)
        print("  合成帧数", len(frames), "边界", boundaries, flush=True)

        draw_subtitles(frames)

        raw = os.path.join(tmp, "video.raw")
        with open(raw, "wb") as fp:
            fp.write(frames.tobytes())
        silent = os.path.join(tmp, "joined.mp4")
        run([FF, "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
             "-s", "%dx%d" % (W, H), "-r", str(FPS), "-i", raw,
             "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "21",
             "-pix_fmt", "yuv420p", silent], "encode video")

        # V1.7：旁白 + BGM（侧链压缩：人声起时 BGM 自动让位）
        bgm = os.path.join(ROOT, "素材输出", "音频",
                           "bgm_v01_幕二小有名气_清冷渐暖疑惑_ACE-Step_V1.0_22s成片版.mp3")
        vpath = os.path.join(tmp, "voice.wav")
        sf.write(vpath, voice_track(), SR)
        final = os.path.join(OUT, "v01_00_幕二小有名气_成片_V1.8.mp4")
        fc = ("[1:a]atrim=0:%.1f,volume=0.34[bg];"
              "[2:a]asplit=2[vc1][vc2];"
              "[bg][vc1]sidechaincompress=threshold=0.02:ratio=6:attack=15:release=260[bgd];"
              "[bgd][vc2]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]") % DUR
        run([FF, "-y", "-loglevel", "error", "-i", silent, "-i", bgm, "-i", vpath,
             "-filter_complex", fc,
             "-map", "0:v", "-map", "[a]", "-c:v", "copy",
             "-c:a", "aac", "-b:a", "128k", "-ar", "48000",
             "-movflags", "+faststart", "-t", "%.1f" % DUR, final], "final")
        poster = os.path.join(OUT, "v01_00_幕二小有名气_海报_V1.8.jpg")
        run([FF, "-y", "-loglevel", "error", "-ss", "1.2", "-i", final,
             "-frames:v", "1", "-q:v", "2", poster], "poster")
        print("-> %s  %.1f MB" % (final, os.path.getsize(final) / 1024 / 1024))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
