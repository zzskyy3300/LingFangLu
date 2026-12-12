# -*- coding: utf-8 -*-
r"""《散修灵坊录》七支成片生成（静帧推拉 + 立绘卡路线，含独立人声轨）

两种镜头：
  scene  1920×1080 场景图，做推/拉/横移
  card   小尺寸立绘 / 印记 / 特效图标：场景图模糊压暗作底，前景按可控倍率放大居中
         （contact_* 只有 192×240、portrait_assistant_* 120×144，直接满屏会糊，必须走 card）

用法：
  E:\IndexTTS2\.venv\Scripts\python.exe scripts\gen_videos.py
  E:\IndexTTS2\.venv\Scripts\python.exe scripts\gen_videos.py v05 v06

依赖：imageio-ffmpeg、soundfile、numpy、Pillow。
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
from PIL import Image, ImageFilter

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FINAL = os.path.join(ROOT, "public", "assets", "final")
AUDIO = os.path.join(ROOT, "public", "assets", "audio")
DATA = os.path.join(ROOT, "src", "data")
VOICE = r"D:\zs\WINproject\素材\语音_CosyVoice3\单句"
OUT = os.path.join(ROOT, "素材输出", "视频成片")

SR = 32000
FPS = 24
W, H = 1280, 720

# 镜头：(起, 止, 图, 运镜, 字幕, 音效, 卡片底图 or None)
# 卡片底图非 None 时，第 3 项按「立绘/印记」处理，第 7 项为背景场景。
VIDEOS = {
    "v00": {
        "out": "v00_00_开场玄圃玉_成片.mp4",
        "bgm": "bgm_title.mp3", "bgm_vol": 0.34,
        "shots": [
            (0, 6, "bg_splash.webp", "in", "浊世茫茫，清境藏于玉中", None, None),
            (6, 12, "bg_title.webp", "pan", None, None, None),
            (12, 18, "bg_title.webp", "in", "此洞天，名玄圃玉", None, None),
            (18, 24, "panorama_lingfang.webp", "in", "拾云观余下，唯有你这记账散修", None, None),
            (24, 30, "bg_herb_shop.webp", "in", None, "sfx_click.wav", None),
            (30, 36, "bg_alchemy.webp", "in", "一炉丹火，承接世间因果", "sfx_brew.wav", None),
            (36, 42, "bg_contract_wall.webp", "pan", None, None, None),
            (42, 48, "bg_merit_hall.webp", "in", "债随丹至，香火方能启炉", None, None),
            (48, 54, "road_strip_empty.webp", "pan", "天衡高悬，暗影伺机", None, None),
            (54, 60, "contact_03.png", "in", "旧账待平，沉冤待雪", None, "bg_market.webp"),
            (60, 66, "portrait_assistant_calm.png", "in", "这间坊子，往后就靠你撑着了", None, "bg_merit_hall.webp"),
            (66, 75, "bg_title.webp", "out", "**散修灵坊录 · 玄圃玉**", "sfx_settle.wav", None),
        ],
    },
    "v05": {
        "out": "v05_听证_成片.mp4",
        "bgm": "bgm_title.mp3", "bgm_vol": 0.30,
        "shots": [
            (0, 4, "bg_hearing.webp", "in", "仙盟听证", None, None),
            (4, 8, "bg_hearing.webp", "pan", None, "sfx_click.wav", None),
            (8, 9.7, "bg_codex.webp", "in", None, "sfx_click.wav", None),
            (9.7, 11.4, "bg_office.webp", "in", None, "sfx_click.wav", None),
            (11.4, 13, "bg_account_room.webp", "in", "账册、受贿录、债据", None, None),
            (13, 18, "contact_04.png", "in", "柳瓢：三物在此，字字有据", None, "bg_hearing.webp"),
            (18, 22, "contact_01.png", "in", "玄真、赵平，具在席", None, "bg_hearing.webp"),
            (22, 26, "contact_03.png", "in", "夜娘在门外，不发一言", None, "bg_hearing.webp"),
            (26, 30, "bg_hearing.webp", "in", "天衡司，缺席", None, None),
            (30, 31, "seal_xianmeng.png", "in", None, None, "bg_hearing.webp"),
            (31, 32, "seal_lingfang.png", "in", None, None, "bg_hearing.webp"),
            (32, 33, "seal_momen.png", "in", None, None, "bg_hearing.webp"),
            (33, 34, "faction_sect.png", "in", "因果至此，四条路", None, "bg_hearing.webp"),
            (34, 37, "bg_hearing.webp", "out", "结局，由你落笔", None, None),
            (37, 40, "bg_ending.webp", "out", None, "sfx_settle.wav", None),
        ],
    },
    "v06": {
        "out": "v06_洗冤昭雪_成片.mp4",
        "bgm": "bgm_title.mp3", "bgm_vol": 0.30,
        "shots": [
            (0, 4, "seal_xianmeng.png", "in", None, None, "bg_hearing.webp"),
            (4, 8, "bg_codex.webp", "in", None, None, None),
            (8, 12, "bg_office.webp", "in", "查实", "sfx_settle.wav", None),
            (12, 16, "contact_01.png", "in", "玄真：此案，还你清白", None, "bg_hearing.webp"),
            (16, 20, "bg_hearing.webp", "out", None, None, None),
            (20, 24, "bg_market.webp", "pan", None, "sfx_arrive.wav", None),
            (24, 27, "panorama_lingfang.webp", "in", None, None, None),
            (27, 30, "ending_wash.webp", "out", "**洗冤昭雪**", "sfx_settle.wav", None),
        ],
    },
    "v07": {
        "out": "v07_建市立坊_成片.mp4",
        "bgm": "bgm_game.mp3", "bgm_vol": 0.30,
        "shots": [
            (0, 4, "seal_lingfang.png", "in", None, None, "bg_hearing.webp"),
            (4, 8, "bg_contract_wall.webp", "pan", "一坊，成市", None, None),
            (8, 12, "bg_market.webp", "pan", None, "sfx_arrive.wav", None),
            (12, 16, "contact_04.png", "in", "柳瓢：这市，该有你的名字", "sfx_settle.wav", "bg_market.webp"),
            (16, 20, "bg_reputation.webp", "in", None, "sfx_click.wav", None),
            (20, 24, "bg_contract_wall.webp", "pan", "黑市开，事亦多", None, None),
            (24, 28, "ending_market.webp", "out", "**建市立坊**", "sfx_settle.wav", None),
        ],
    },
    "v08": {
        "out": "v08_投魔问道_成片.mp4",
        "bgm": "bgm_game.mp3", "bgm_vol": 0.28,
        "shots": [
            (0, 4, "seal_momen.png", "in", None, None, "bg_hearing.webp"),
            (4, 8, "bg_merit_hall.webp", "out", None, None, None),
            (8, 12, "contact_03.png", "in", "夜娘：这条道，没有回头路", None, "bg_market.webp"),
            (12, 16, "ui_res_karma.png", "in", None, "sfx_settle.wav", "bg_karma.webp"),
            (16, 20, "bg_market.webp", "out", None, "sfx_click.wav", None),
            (20, 24, "faction_ghost.png", "in", None, None, "bg_market.webp"),
            (24, 27, "bg_title.webp", "in", None, None, None),
            (27, 30, "ending_demon.webp", "out", "**投魔问道**", "sfx_settle.wav", None),
        ],
    },
    "v09": {
        "out": "v09_飞升仙盟_成片.mp4",
        "bgm": "bgm_title.mp3", "bgm_vol": 0.30,
        "shots": [
            (0, 4, "faction_sect.png", "in", None, None, "bg_title.webp"),
            (4, 8, "bg_alchemy.webp", "out", None, "sfx_brew.wav", None),
            (8, 12, "bg_merit_hall.webp", "in", None, None, None),
            (12, 16, "bg_hearing.webp", "pan", None, "sfx_click.wav", None),
            (16, 20, "contact_01.png", "in", "玄真：仙盟，等你很久了", None, "bg_hearing.webp"),
            (20, 24, "bg_splash.webp", "in", None, None, None),
            (24, 27, "bg_title.webp", "in", None, None, None),
            (27, 30, "ending_ascend.webp", "out", "**飞升仙盟**", "sfx_settle.wav", None),
        ],
    },
    "v10": {
        "out": "v10_残账未清_成片.mp4",
        "bgm": "bgm_title.mp3", "bgm_vol": 0.28,
        "shots": [
            (0, 4, "bg_hearing.webp", "out", None, None, None),
            (4, 8, "contact_04.png", "in", None, None, "bg_hearing.webp"),
            (8, 12, "bg_codex.webp", "in", None, "sfx_click.wav", None),
            (12, 16, "portrait_assistant_calm.png", "in", "阿墨：那就明日再议吧", None, "bg_merit_hall.webp"),
            (16, 19, "panorama_lingfang.webp", "in", None, None, None),
            (19, 22, "bg_ending.webp", "out", "**残账未清**", "sfx_settle.wav", None),
        ],
    },
}


def run(cmd, desc=""):
    r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if r.returncode != 0:
        print("FFMPEG FAILED:", desc)
        print(r.stderr.decode("utf-8", "replace")[-3000:])
        raise SystemExit(1)
    return r


def zoom_expr(mode):
    if mode == "in":
        return "min(zoom+0.0012,1.12)"
    if mode == "out":
        return "max(zoom-0.0016,1.0)"
    if mode == "pan":
        return "1.06"
    return "1.0"


def xy_expr(mode, frames):
    if mode == "pan":
        return "(iw-iw/zoom)*(on/%d)" % max(frames - 1, 1), "ih/2-(ih/zoom/2)"
    return "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)"


def frames_of(start, end):
    return max(2, int(round((end - start) * FPS)))


def build_scene(tmp, idx, start, end, image, mode):
    frames = frames_of(start, end)
    img = os.path.join(FINAL, image)
    if not os.path.exists(img):
        raise SystemExit("缺少素材: " + img)
    x, y = xy_expr(mode, frames)
    vf = ("scale=2560:1440:force_original_aspect_ratio=increase,"
          "crop=2560:1440,"
          "zoompan=z='%s':x='%s':y='%s':d=%d:s=%dx%d:fps=%d,"
          "format=yuv420p") % (zoom_expr(mode), x, y, frames, W, H, FPS)
    out = os.path.join(tmp, "shot_%03d.mp4" % idx)
    run([FFMPEG, "-y", "-loglevel", "error", "-i", img, "-vf", vf,
         "-frames:v", str(frames), "-an",
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
         "-pix_fmt", "yuv420p", out], "scene %d" % idx)
    return out


def prep_fg(fg_path, tmp, idx):
    """收缩 alpha 去掉抠图白边（源 PNG 边缘残留白色描边，放大后很明显）"""
    im = Image.open(fg_path).convert("RGBA")
    a = im.getchannel("A")
    for _ in range(2):
        a = a.filter(ImageFilter.MinFilter(3))
    im.putalpha(a)
    out = os.path.join(tmp, "fg_%03d.png" % idx)
    im.save(out)
    return out, im.height


def build_card(tmp, idx, start, end, fg_name, bg_name, mode):
    """立绘 / 印记卡：场景底模糊压暗，前景按 2.8 倍上限放大居中"""
    frames = frames_of(start, end)
    bg = os.path.join(FINAL, bg_name)
    if not os.path.exists(bg):
        raise SystemExit("缺少素材: " + bg)
    fg, fh_src = prep_fg(os.path.join(FINAL, fg_name), tmp, idx)
    fh = int(min(H * 0.78, fh_src * 2.8))
    fh -= fh % 2
    x, y = xy_expr("in", frames)
    fc = (
        "[1:v]scale=2560:1440:force_original_aspect_ratio=increase,crop=2560:1440,"
        "gblur=sigma=22,eq=brightness=-0.12:saturation=0.78,"
        "zoompan=z='%s':x='%s':y='%s':d=%d:s=%dx%d:fps=%d[bg];"
        "[0:v]scale=-1:%d:flags=lanczos,unsharp=5:5:0.6,format=rgba[fg];"
        "[bg][fg]overlay=(W-w)/2:(H-h)/2-28:format=auto,format=yuv420p[v]"
    ) % (zoom_expr(mode), x, y, frames, W, H, FPS, fh)
    out = os.path.join(tmp, "shot_%03d.mp4" % idx)
    run([FFMPEG, "-y", "-loglevel", "error", "-i", fg, "-i", bg,
         "-filter_complex", fc, "-map", "[v]", "-frames:v", str(frames), "-an",
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
         "-pix_fmt", "yuv420p", out], "card %d" % idx)
    return out


def build_clip(tmp, idx, start, end, clip_path):
    """用已有视频片段（如 I2V 生成）替换静帧镜头：统一到 1280×720 / 24fps"""
    frames = frames_of(start, end)
    dur = end - start
    out = os.path.join(tmp, "shot_%03d.mp4" % idx)
    vf = ("scale=%d:%d:force_original_aspect_ratio=increase,crop=%d:%d,fps=%d,"
          "format=yuv420p") % (W, H, W, H, FPS)
    run([FFMPEG, "-y", "-loglevel", "error", "-stream_loop", "-1", "-i", clip_path,
         "-t", "%.3f" % dur, "-vf", vf, "-frames:v", str(frames), "-an",
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
         "-pix_fmt", "yuv420p", out], "clip %d" % idx)
    return out


def ts(sec):
    h = int(sec // 3600)
    m = int(sec % 3600 // 60)
    s = sec % 60
    return "%d:%02d:%05.2f" % (h, m, s)


def write_ass(path, shots):
    lines = [
        "[Script Info]", "ScriptType: v4.00+",
        "PlayResX: 1280", "PlayResY: 720", "WrapStyle: 2",
        "", "[V4+ Styles]",
        "Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,"
        "Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,"
        "Alignment,MarginL,MarginR,MarginV,Encoding",
        # 半透明纸色衬底 + 墨色字：浅底深底都可读，且贴合纸墨调性
        "Style: Default,SimSun,40,&H00101210,&H00101210,&H50F4F0E4,&H90000000,"
        "1,0,0,0,100,100,1,0,3,14,0,2,56,56,58,1",
        # 片名 / 结局名：大字标题，抬高到画面下三分之一
        "Style: Title,SimSun,66,&H00101210,&H00101210,&H50F4F0E4,&H90000000,"
        "1,0,0,0,100,100,4,0,3,18,0,2,56,56,150,1",
        "", "[Events]",
        "Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text",
    ]
    for s in shots:
        start, end, sub = s[0], s[1], s[4]
        if not sub:
            continue
        pad = min(0.15, (end - start) * 0.1)
        style = "Default"
        if sub.startswith("**") and sub.endswith("**"):
            sub = sub[2:-2]
            style = "Title"
        lines.append("Dialogue: 0,%s,%s,%s,,0,0,0,,%s"
                     % (ts(start + pad), ts(end - pad), style, sub))
    with open(path, "w", encoding="utf-8-sig") as f:
        f.write("\n".join(lines))


def voice_track(duration, lines_by_id, cues):
    total = int(duration * SR)
    mix = np.zeros(total, dtype="float32")
    used = []
    for c in cues:
        lid = c["lineId"]
        text = lines_by_id[lid]["text"]
        hits = [f for f in os.listdir(VOICE) if f.startswith(lid + "_") and text in f]
        if not hits:
            raise SystemExit("缺少配音或文案不匹配: %s（需文件名含「%s」）" % (lid, text))
        y, sr = sf.read(os.path.join(VOICE, hits[0]), dtype="float32")
        if y.ndim > 1:
            y = y.mean(axis=1)
        if sr != SR:
            y = np.interp(np.arange(0, len(y) * SR / sr), np.arange(len(y)), y).astype("float32")
        pos = int(float(c["voiceStart"]) * SR)
        endp = min(pos + len(y), total)
        if endp <= pos:
            continue
        mix[pos:endp] += y[:endp - pos]
        used.append((lid, round(float(c["voiceStart"]), 2), round(len(y) / SR, 2)))
    return mix, used


def sfx_track(shots, duration):
    total = int(duration * SR)
    arr = np.zeros(total, dtype="float32")
    for s in shots:
        sfx = s[5]
        if not sfx:
            continue
        p = os.path.join(AUDIO, sfx)
        if not os.path.exists(p):
            continue
        y, sr = sf.read(p, dtype="float32")
        if y.ndim > 1:
            y = y.mean(axis=1)
        if sr != SR:
            y = np.interp(np.arange(0, len(y) * SR / sr), np.arange(len(y)), y).astype("float32")
        pos = int(s[0] * SR)
        endp = min(pos + len(y), total)
        arr[pos:endp] += y[:endp - pos] * 0.5
    return arr


def build(vid, cfg):
    shots = cfg["shots"]
    duration = float(shots[-1][1])
    print("\n===== %s  %s  %.0fs / %d 镜 =====" % (vid.upper(), cfg["out"], duration, len(shots)))
    timing = json.load(open(os.path.join(DATA, "voiceTiming.json"), encoding="utf-8"))
    cues = timing["videos"][vid]["cues"]
    lines_by_id = {l["id"]: l for l in
                   json.load(open(os.path.join(DATA, "videoLines.json"), encoding="utf-8"))["lines"]}

    tmp = tempfile.mkdtemp(prefix=vid + "_")
    try:
        print("-- 1/4 镜头")
        segs = []
        for i, s in enumerate(shots):
            start, end, image, mode, sub, sfx, bg = s
            if image.lower().endswith((".mp4", ".mov", ".webm")):
                p = image if os.path.isabs(image) else os.path.join(FINAL, image)
                if not os.path.exists(p):
                    raise SystemExit("缺少视频片段: " + p)
                segs.append(build_clip(tmp, i, start, end, p))
                kind = "clip"
            elif bg:
                segs.append(build_card(tmp, i, start, end, image, bg, mode))
                kind = "card"
            else:
                segs.append(build_scene(tmp, i, start, end, image, mode))
                kind = "scene"
            print("   %02d %5.1fs %-26s %-5s %s" % (i + 1, end - start, image, kind, sub or ""))

        print("-- 2/4 拼接")
        listf = os.path.join(tmp, "concat.txt")
        with open(listf, "w", encoding="utf-8") as f:
            for p in segs:
                f.write("file '%s'\n" % p.replace("\\", "/"))
        joined = os.path.join(tmp, "joined.mp4")
        run([FFMPEG, "-y", "-loglevel", "error", "-f", "concat", "-safe", "0",
             "-i", listf, "-c", "copy", joined], "concat")

        print("-- 3/4 字幕与音轨")
        ass = os.path.join(tmp, "sub.ass")
        write_ass(ass, shots)
        vtrack, used = voice_track(duration, lines_by_id, cues)
        strack = sfx_track(shots, duration)
        vpath = os.path.join(tmp, "voice.wav")
        spath = os.path.join(tmp, "sfx.wav")
        sf.write(vpath, vtrack, SR)
        sf.write(spath, strack, SR)
        for lid, st, d in used:
            print("   配音 %s @%.2fs  %.2fs" % (lid, st, d))

        print("-- 4/4 混音与编码")
        bgm = os.path.join(AUDIO, cfg["bgm"])
        final = os.path.join(OUT, cfg["out"])
        fc = (
            "[1:a]atrim=0:%.2f,volume=%.2f,afade=t=in:st=0:d=0.8[bg];"
            "[2:a]volume=1.0,asplit=2[vc1][vc2];"
            "[bg][vc1]sidechaincompress=threshold=0.02:ratio=6:attack=15:release=260[bgd];"
            "[bgd][vc2][3:a]amix=inputs=3:duration=first:normalize=0,"
            "alimiter=limit=0.95[a]"
        ) % (duration, cfg["bgm_vol"])
        cmd = [FFMPEG, "-y", "-loglevel", "error",
               "-i", joined, "-i", bgm, "-i", vpath, "-i", spath,
               "-filter_complex", fc,
               "-vf", "subtitles='%s'" % ass.replace("\\", "/").replace(":", "\\:"),
               "-map", "0:v", "-map", "[a]",
               "-c:v", "libx264", "-preset", "medium", "-crf", "23",
               "-pix_fmt", "yuv420p", "-r", str(FPS),
               "-c:a", "aac", "-b:a", "128k", "-ar", "48000",
               "-movflags", "+faststart", "-t", "%.2f" % duration, final]
        run(cmd, "final mux")

        poster = os.path.join(OUT, cfg["out"].replace("_成片.mp4", "_海报.jpg"))
        run([FFMPEG, "-y", "-loglevel", "error", "-ss", "1.2", "-i", final,
             "-frames:v", "1", "-q:v", "2", poster], "poster")
        print("   -> %s  %.1f MB" % (cfg["out"], os.path.getsize(final) / 1024 / 1024))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main():
    os.makedirs(OUT, exist_ok=True)
    targets = sys.argv[1:] or list(VIDEOS.keys())
    for vid in targets:
        if vid not in VIDEOS:
            raise SystemExit("未知片号: " + vid)
        build(vid, VIDEOS[vid])
    print("\n全部完成 ->", OUT)


if __name__ == "__main__":
    main()
