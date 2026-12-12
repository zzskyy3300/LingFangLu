# -*- coding: utf-8 -*-
"""按 voiceTiming.json 把单句对白摆到各片时间轴上，产出独立人声轨（不含 BGM / SFX）

用法：python3 scripts/build_voice_tracks.py
输出：素材\\语音_CosyVoice3\\音轨\\v00_旁白与阿墨_8句_75s.wav ...
"""
import json
import os
import sys

import numpy as np
import soundfile as sf

PROJ = r"D:\zs\WINproject\LinFangLu"
SINGLE = r"D:\zs\WINproject\素材\语音_CosyVoice3\单句"
OUT = r"D:\zs\WINproject\素材\语音_CosyVoice3\音轨"
SR = 32000

ROLE_CN = {"旁白": "旁白", "阿墨": "阿墨", "柳瓢": "柳瓢", "夜娘": "夜娘", "玄真": "玄真"}


def main():
    os.makedirs(OUT, exist_ok=True)
    lines = json.load(open(os.path.join(PROJ, "src", "data", "videoLines.json"), encoding="utf-8"))["lines"]
    by_id = {l["id"]: l for l in lines}
    timing = json.load(open(os.path.join(PROJ, "src", "data", "voiceTiming.json"), encoding="utf-8"))

    problems = []
    for vid, cfg in timing["videos"].items():
        dur = float(cfg["duration"])
        track = np.zeros(int(dur * SR) + SR, dtype=np.float32)
        roles, count = [], 0
        for cue in cfg["cues"]:
            lid = cue["lineId"]
            meta = by_id[lid]
            role = ROLE_CN.get(meta["role"], meta["role"])
            if role not in roles:
                roles.append(role)
            hits = [f for f in os.listdir(SINGLE) if f.startswith(lid + "_")]
            if not hits:
                problems.append("%s 缺少单句文件" % lid)
                continue
            wav, sr = sf.read(os.path.join(SINGLE, hits[0]), dtype="float32")
            if wav.ndim > 1:
                wav = wav.mean(axis=1)
            if sr != SR:
                raise SystemExit("采样率不一致: %s" % hits[0])
            start = int(float(cue["voiceStart"]) * SR)
            end = start + len(wav)
            if end > len(track):
                problems.append("%s 超出片长（%.2fs > %.2fs）" % (lid, end / SR, dur))
                end = len(track)
                wav = wav[:end - start]
            track[start:end] += wav
            count += 1
            win_end = float(cue["window"][1])
            if float(cue["voiceStart"]) + len(wav) / SR > win_end:
                problems.append("%s 超出镜窗 %.1fs（实际到 %.1fs）"
                                % (lid, win_end, float(cue["voiceStart"]) + len(wav) / SR))

        track = track[:int(dur * SR)]
        peak = float(np.max(np.abs(track)))
        if peak > 0.95:
            track = track / peak * 0.95
        name = "%s_%s_%d句_%ds.wav" % (vid, "与".join(roles), count, int(dur))
        path = os.path.join(OUT, name)
        sf.write(path, track, SR, subtype="PCM_16")
        print("  %-40s %5.1fs  %d 句" % (name, len(track) / SR, count))

    if problems:
        print("\n问题:")
        for p in problems:
            print("  -", p)
    else:
        print("\n全部 cue 落在镜窗内")


if __name__ == "__main__":
    main()
