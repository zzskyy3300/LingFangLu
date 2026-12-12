# -*- coding: utf-8 -*-
r"""V00 开场样片生成（FFmpeg 静帧推拉路线）。

按设计文档 V1.03 第4章 V00 十二镜 + voiceTiming.json 时间码，
用现有 294 张素材做推拉运镜，烧录字幕，混入 BGM/SFX 与配音，
输出自包含成片 MP4（可直接双击播放，用于验收画面风格）。

用法：
  E:\IndexTTS2\.venv\Scripts\python.exe scripts\gen_v00_sample.py

依赖：imageio-ffmpeg（提供 ffmpeg 9.0.2 静态二进制）、soundfile、numpy。
"""
import os
import sys
import json
import subprocess
import tempfile
import shutil

import soundfile as sf
import numpy as np
import imageio_ffmpeg

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FINAL = os.path.join(ROOT, "public", "assets", "final")
AUDIO = os.path.join(ROOT, "public", "assets", "audio")
DATA = os.path.join(ROOT, "src", "data")
VOICE = r"D:\zs\WINproject\素材\语音_CosyVoice3\单句"
OUT = os.path.join(ROOT, "素材输出", "视频成片")
OUTNAME = "v00_00_开场玄圃玉_样片.mp4"

SR = 32000
FPS = 24
W, H = 1280, 720

# 十二镜：镜号, 起秒, 止秒, 图片, 运镜, 字幕, 音效
SHOTS = [
    (1, 0, 6, "bg_splash.webp", "in", "浊世茫茫，清境藏于玉中", None),
    (2, 6, 12, "bg_title.webp", "pan", None, None),
    (3, 12, 18, "bg_title.webp", "in", "此洞天，名玄圃玉", None),
    (4, 18, 24, "panorama_lingfang.webp", "in", "拾云观余下，唯有你这记账散修", None),
    (5, 24, 30, "bg_herb_shop.webp", "in", None, "sfx_click.wav"),
    (6, 30, 36, "effect_huadu.png", "fixed", "一炉丹火，承接世间因果", "sfx_brew.wav"),
    (7, 36, 42, "bg_contract_wall.webp", "pan", None, None),
    (8, 42, 48, "bg_merit_hall.webp", "in", "债随丹至，香火方能启炉", None),
    (9, 48, 54, "road_strip_empty.webp", "pan", "天衡高悬，暗影伺机", None),
    (10, 54, 60, "contact_03.png", "fixed", "旧账待平，沉冤待雪", None),
    (11, 60, 66, "portrait_assistant_calm.png", "in", "这间坊子，往后就靠你撑着了", None),
    (12, 66, 75, "bg_title.webp", "out", "散修灵坊录 · 玄圃玉", "sfx_settle.wav"),
]

# 单句配音必须与新文案一致，防止误用旧 WAV（按文件名中的中文文案核对）
EXPECTED_V00_TEXT = {
    "v00_01": "浊世茫茫，清境藏于玉中",
    "v00_02": "此洞天，名玄圃玉",
    "v00_03": "拾云观余下，唯有你这记账散修",
    "v00_04": "一炉丹火，承接世间因果",
    "v00_05": "债随丹至，香火方能启炉",
    "v00_06": "天衡高悬，暗影伺机",
    "v00_07": "旧账待平，沉冤待雪",
    "v00_08": "这间坊子，往后就靠你撑着了",
}


def run(cmd, desc=""):
    r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if r.returncode != 0:
        print("FFMPEG FAILED:", desc)
        print(r.stderr.decode("utf-8", "replace")[-3000:])
        raise SystemExit(1)
    return r


def zoom_expr(mode, frames):
    if mode == "in":
        return "min(zoom+0.0012,1.12)"
    if mode == "out":
        # 从 1.12 缓慢拉回 1.0
        return "max(zoom-0.0016,1.0)"
    if mode == "pan":
        return "1.06"
    return "1.0"


def xy_expr(mode, frames):
    if mode == "pan":
        # zoompan 仅支持 on(输出帧序号)，不支持 t
        return "(iw-iw/zoom)*(on/%d)" % max(frames - 1, 1), "ih/2-(ih/zoom/2)"
    return "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)"


def build_shot(tmp, idx, start, end, image, mode, subtitle, sfx):
    dur = end - start
    frames = int(dur * FPS)
    img = os.path.join(FINAL, image)
    if not os.path.exists(img):
        raise SystemExit("缺少素材: " + img)
    z = zoom_expr(mode, frames)
    x, y = xy_expr(mode, frames)
    vf = (
        "scale=2560:1440:force_original_aspect_ratio=increase,"
        "crop=2560:1440,"
        "zoompan=z='%s':x='%s':y='%s':d=%d:s=%dx%d:fps=%d,"
        "format=yuv420p"
    ) % (z, x, y, frames, W, H, FPS)
    out = os.path.join(tmp, "shot_%02d.mp4" % idx)
    run([FFMPEG, "-y", "-loglevel", "error", "-i", img,
         "-vf", vf, "-frames:v", str(frames), "-an",
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
         "-pix_fmt", "yuv420p", out], "shot %d" % idx)
    print("  shot %02d %5.1fs %-28s %s" % (idx, dur, image, subtitle))
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    tmp = tempfile.mkdtemp(prefix="v00_")
    try:
        print("=== 1/4 生成 %d 个推拉镜头 ===" % len(SHOTS))
        segs = [build_shot(tmp, *s) for s in SHOTS]

        print("=== 2/4 拼接视频 ===")
        listf = os.path.join(tmp, "concat.txt")
        with open(listf, "w", encoding="utf-8") as f:
            for p in segs:
                f.write("file '%s'\n" % p.replace("\\", "/"))
        joined = os.path.join(tmp, "joined.mp4")
        run([FFMPEG, "-y", "-loglevel", "error", "-f", "concat", "-safe", "0",
             "-i", listf, "-c", "copy", joined], "concat")

        print("=== 3/4 字幕 ===")
        # 用 ASS 字幕，衬线字体、纸色，居中偏下，避开上方15%与右下20%
        ass = os.path.join(tmp, "sub.ass")
        lines = [
            "[Script Info]", "ScriptType: v4.00+",
            "PlayResX: 1280", "PlayResY: 720", "WrapStyle: 2",
            "", "[V4+ Styles]",
            "Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,"
            "Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,"
            "Alignment,MarginL,MarginR,MarginV,Encoding",
            # ASS 颜色为 &HAABBGGRR。水墨浅底用墨色字 #2b3330 + 纸色描边 #f3f1e8，深浅底都清晰
            "Style: Default,SimSun,32,&H0030332B,&H0030332B,&H00E8F1F3,&H80000000,"
            "0,0,0,0,100,100,0,0,1,2,0,2,48,48,72,1",
            "", "[Events]",
            "Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text",
        ]
        def ts(sec):
            h = int(sec // 3600); m = int(sec % 3600 // 60); s = sec % 60
            return "%d:%02d:%05.2f" % (h, m, s)
        for _, start, end, _, _, subtitle, _ in SHOTS:
            if not subtitle:
                continue
            lines.append("Dialogue: 0,%s,%s,Default,,0,0,0,,%s" % (ts(start+0.15), ts(end-0.15), subtitle))
        with open(ass, "w", encoding="utf-8-sig") as f:
            f.write("\n".join(lines))

        print("=== 4/4 音频与合成 ===")
        timing = json.load(open(os.path.join(DATA, "voiceTiming.json"), encoding="utf-8"))
        cues = timing["videos"]["v00"]["cues"]
        # 把 8 句配音按时间码摆到 75 秒轴上
        total = int(75 * SR)
        mix = np.zeros(total, dtype="float32")
        for c in cues:
            line_id = c["lineId"]
            n = line_id.split("_")[1]
            expected = EXPECTED_V00_TEXT[line_id]
            wavs = [f for f in os.listdir(VOICE)
                    if f.startswith("v00_" + n + "_") and expected in f]
            if not wavs:
                raise SystemExit(
                    "缺少配音或文案不匹配: %s，需要文件名含「%s」的单句 WAV" % (line_id, expected))
            y, sr = sf.read(os.path.join(VOICE, wavs[0]), dtype="float32")
            if y.ndim > 1:
                y = y.mean(axis=1)
            if sr != SR:
                y = np.interp(np.arange(0, len(y)*SR/sr), np.arange(len(y)), y).astype("float32")
            pos = int(c["voiceStart"] * SR)
            # 首尾 30ms 淡入淡出
            fade = min(int(SR*0.03), len(y)//4)
            y[:fade] *= np.linspace(0, 1, fade)
            y[-fade:] *= np.linspace(1, 0, fade)
            endp = min(pos + len(y), total)
            mix[pos:endp] += y[:endp-pos]
        voice_mix = os.path.join(tmp, "voice.wav")
        sf.write(voice_mix, mix, SR)

        # 音效按镜头起点摆放
        sfx_arr = np.zeros(total, dtype="float32")
        for _, start, _, _, _, _, sfx in SHOTS:
            if not sfx:
                continue
            y, sr = sf.read(os.path.join(AUDIO, sfx), dtype="float32")
            if y.ndim > 1:
                y = y.mean(axis=1)
            if sr != SR:
                y = np.interp(np.arange(0, len(y)*SR/sr), np.arange(len(y)), y).astype("float32")
            pos = int(start * SR)
            endp = min(pos + len(y), total)
            sfx_arr[pos:endp] += y[:endp-pos] * 0.5
        sfx_mix = os.path.join(tmp, "sfx.wav")
        sf.write(sfx_mix, sfx_arr, SR)

        bgm = os.path.join(AUDIO, "bgm_title.mp3")
        final = os.path.join(OUT, OUTNAME)
        fc = (
            "[1:a]atrim=0:75,asetpts=PTS-STARTPTS,volume=0.35[bg];"
            "[2:a]volume=1.0[vc];[3:a]volume=0.7[sf];"
            "[bg][vc][sf]amix=inputs=3:duration=first:normalize=0[a]"
        )
        cmd = [FFMPEG, "-y", "-loglevel", "error",
               "-i", joined, "-i", bgm, "-i", voice_mix, "-i", sfx_mix,
               "-filter_complex", fc,
               "-vf", "subtitles='%s'" % ass.replace("\\", "/").replace(":", "\\:"),
               "-map", "0:v", "-map", "[a]",
               "-c:v", "libx264", "-preset", "medium", "-crf", "23",
               "-pix_fmt", "yuv420p", "-r", str(FPS),
               "-c:a", "aac", "-b:a", "128k", "-ar", "48000",
               "-movflags", "+faststart", "-t", "75", final]
        run(cmd, "final mux")
        print("\n样片已生成:", final)
        print("大小: %.1f MB" % (os.path.getsize(final)/1024/1024))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
