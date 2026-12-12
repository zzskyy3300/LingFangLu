# -*- coding: utf-8 -*-
"""《散修灵坊录》对白生成 —— CosyVoice 3 零样本 + 情绪/音色指令

用法（必须用 CosyVoice3 的 venv）：
    E:\\CosyVoice3\\.venv\\Scripts\\python.exe scripts\\gen_voice_cosyvoice3.py [audition|main|all]

输出：
    素材\\语音_CosyVoice3\\选角试听\\   每个角色 2 个候选音色，同一句台词
    素材\\语音_CosyVoice3\\单句\\       videoLines.json 中 speak=true 的 22 句
"""
import json
import os
import sys

ROOT = r"E:\CosyVoice3"
sys.path.insert(0, ROOT)
sys.path.append(os.path.join(ROOT, "third_party", "Matcha-TTS"))
os.chdir(ROOT)

import numpy as np
import onnxruntime as ort
import torch
import torchaudio
from cosyvoice.cli.cosyvoice import AutoModel

PROJ = r"D:\zs\WINproject\LinFangLu"
VOICE_DIR = r"D:\zs\WINproject\素材\音色"
OUT_ROOT = r"D:\zs\WINproject\素材\语音_CosyVoice3"
OUT_SINGLE = os.path.join(OUT_ROOT, "单句")
OUT_AUDITION = os.path.join(OUT_ROOT, "选角试听")
OUT_REPORT = os.path.join(OUT_ROOT, "对白生成报告.json")

TARGET_SR = 32000
TARGET_RMS = 0.12
LEAD = 0.15   # 句首静音
TAIL = 0.20   # 句尾静音

# ---------------- 选角表 ----------------
# pick = 正选；alt = 备选（只用于试听，不进正片）
CAST = {
    "narrator": {
        "role": "旁白",
        "pick": ("剪映-阅历感解说", "中年说书人，低沉温厚，讲古的沉稳感"),
        "alt": ("剪映-慈祥爷爷", "年长温和，更慈厚的老者音"),
        "instruct": ("You are a helpful assistant. 请用一位中年说书人的声音朗读，男声，"
                     "嗓音低沉温厚、略带沙哑，语速偏慢，字字落地，有讲古的沉稳感，"
                     "句尾自然收住，不要上扬。<|endofprompt|>"),
        "speed": 0.92,
        "audition_line": "v00_01",
    },
    "amo": {
        "role": "阿墨",
        "pick": ("剪映-聪慧胖仔", "十二三岁小书童，机灵热切"),
        "alt": ("剪映-名侦探小子", "更清亮机敏的少年音"),
        "instruct": ("You are a helpful assistant. 请用十二三岁小书童的声音说这句话，男童声，"
                     "语气真诚、热切、带一点期盼和托付感，语速稍快，不要念得像背书。"
                     "<|endofprompt|>"),
        "speed": 1.04,
        "audition_line": "v00_08",
    },
    "liupiao": {
        "role": "柳瓢",
        "pick": ("剪映-古风男主", "散修盟证人，三十余岁，嗓音清亮干净"),
        "alt": ("剪映-阳光少年", "更年轻、更朴实的男声"),
        "instruct": ("You are a helpful assistant. 请用三十多岁男子的声音说这句话，男声，"
                     "嗓音清亮干净、不厚重，语气笃定克制，像在听证堂上当众作证，"
                     "不夸张、不煽情。<|endofprompt|>"),
        "speed": 1.02,
        "audition_line": "v05_03",
    },
    "yeniang": {
        "role": "夜娘",
        "pick": ("剪映-冷酷女生", "魔门掌柜，冷、低、有压迫感"),
        "alt": ("剪映-傲纵御姐音", "更成熟、更慵懒的御姐音"),
        "instruct": ("You are a helpful assistant. 请用年轻女子的声音说这句话，女声，"
                     "嗓音偏冷、偏低、略带沙哑，语气平静而有压迫感，语速慢，"
                     "句尾下沉，不要温柔也不要上扬。<|endofprompt|>"),
        "speed": 0.94,
        "audition_line": "v08_01",
    },
    "xuanzhen": {
        "role": "玄真",
        "pick": ("剪映-港风男声", "宗门执事，低沉威严，长辈分量"),
        "alt": ("剪映-阅历感解说", "更温厚、更像说书人的长者音"),
        "instruct": ("You are a helpful assistant. 请用年长男子的声音说这句话，男声，"
                     "嗓音低沉威严、气息稳，语速缓慢，有宗门长者的分量，"
                     "不带笑意。<|endofprompt|>"),
        "speed": 0.90,
        "audition_line": "v06_01",
    },
}


def prompt_path(name):
    return os.path.join(VOICE_DIR, name + "_参考片段24k.wav")


def normalize(wav, target=TARGET_RMS, peak_cap=0.95):
    rms = np.sqrt(np.mean(wav ** 2))
    if rms < 1e-6:
        return wav
    wav = wav * (target / rms)
    peak = np.max(np.abs(wav))
    if peak > peak_cap:
        wav = wav / peak * peak_cap
    return wav


def fade_edges(wav, sr, ms=25):
    n = min(int(ms / 1000.0 * sr), len(wav) // 2)
    if n > 0:
        wav[:n] *= np.linspace(0, 1, n)
        wav[-n:] *= np.linspace(1, 0, n)
    return wav


def pad(wav, sr):
    return np.concatenate([np.zeros(int(LEAD * sr)), wav, np.zeros(int(TAIL * sr))])


def f0_median(a, sr):
    a = a.astype(np.float64)
    fl, hop = int(0.04 * sr), int(0.01 * sr)
    out = []
    for i in range(0, len(a) - fl, hop):
        x = a[i:i + fl]
        if np.sqrt((x ** 2).mean()) < 0.02:
            continue
        x = x - x.mean()
        ac = np.correlate(x, x, "full")[fl - 1:]
        lo, hi = int(sr / 400), int(sr / 60)
        if hi >= len(ac):
            continue
        seg = ac[lo:hi]
        if len(seg) == 0:
            continue
        p = np.argmax(seg) + lo
        if ac[p] > 0.3 * ac[0]:
            out.append(sr / p)
    return float(np.median(out)) if out else 0.0


def safe(text):
    for ch in '\\/:*?"<>|\n\r':
        text = text.replace(ch, "")
    return text


class Timbre:
    """campplus 说话人向量：用于多 take 择优，保证同一角色跨句音色稳定"""

    def __init__(self, model_dir):
        self.sess = ort.InferenceSession(os.path.join(model_dir, "campplus.onnx"),
                                         providers=["CPUExecutionProvider"])
        self.iname = self.sess.get_inputs()[0].name

    def emb(self, path):
        w, sr = torchaudio.load(path)
        w = w.mean(0, keepdim=True)
        if sr != 16000:
            w = torchaudio.functional.resample(w, sr, 16000)
        feat = torchaudio.compliance.kaldi.fbank(w, num_mel_bins=80, dither=0, sample_frequency=16000)
        feat = feat - feat.mean(0, keepdim=True)
        e = self.sess.run(None, {self.iname: feat.unsqueeze(0).numpy()})[0].flatten()
        return e / (np.linalg.norm(e) + 1e-9)


def load_windows():
    """每句在分镜里可用的最大时长（秒），来自 voiceTiming.json"""
    p = os.path.join(PROJ, "src", "data", "voiceTiming.json")
    if not os.path.exists(p):
        return {}
    t = json.load(open(p, encoding="utf-8"))
    out = {}
    for v in t["videos"].values():
        for c in v["cues"]:
            out[c["lineId"]] = float(c.get("windowSec") or (c["window"][1] - c["window"][0] - 0.4))
    return out


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "all"
    only = set(sys.argv[2].split(",")) if len(sys.argv) > 2 else None
    os.makedirs(OUT_SINGLE, exist_ok=True)
    os.makedirs(OUT_AUDITION, exist_ok=True)

    data = json.load(open(os.path.join(PROJ, "src", "data", "videoLines.json"), encoding="utf-8"))
    lines = [l for l in data["lines"] if l.get("speak")]
    by_id = {l["id"]: l for l in lines}
    print("待生成 %d 句" % len(lines), flush=True)

    print("loading CosyVoice3 ...", flush=True)
    m = AutoModel(model_dir=os.path.join(ROOT, "pretrained_models", "Fun-CosyVoice3-0.5B"))
    sr = m.sample_rate
    print("model ready, sr=%d" % sr, flush=True)

    def synth(text, instruct, ref, speed, seed=None):
        if seed is not None:
            torch.manual_seed(seed)
        segs = [j["tts_speech"] for j in
                m.inference_instruct2(text, instruct, prompt_path(ref), stream=False, speed=speed)]
        if not segs:
            raise RuntimeError("生成失败: " + text)
        wav = torch.cat(segs, dim=1).squeeze(0).numpy().astype(np.float64)
        if sr != TARGET_SR:
            wav = torchaudio.functional.resample(
                torch.from_numpy(wav).float(), sr, TARGET_SR).numpy().astype(np.float64)
        wav = fade_edges(normalize(wav), TARGET_SR)
        return pad(wav, TARGET_SR)

    timbre = Timbre(os.path.join(ROOT, "pretrained_models", "Fun-CosyVoice3-0.5B"))
    ref_emb = {vid: timbre.emb(prompt_path(cfg["pick"][0])) for vid, cfg in CAST.items()}
    windows = load_windows()

    def best_take(text, cfg, vid, limit, takes=3):
        """多 take 生成：先满足时长上限，再按音色相似度择优"""
        best, best_score, used_speed = None, -9, cfg["speed"]
        for k in range(takes):
            speed = used_speed if best is None else max(cfg["speed"], used_speed)
            wav = synth(text, cfg["instruct"], cfg["pick"][0], speed, seed=1000 + k * 37)
            dur = len(wav) / TARGET_SR
            if limit and dur > limit and k == 0:
                # 首 take 超窗：按比例提速重来
                used_speed = min(cfg["speed"] * dur / limit * 1.03, 1.35)
                wav = synth(text, cfg["instruct"], cfg["pick"][0], used_speed, seed=1000 + k * 37)
                dur = len(wav) / TARGET_SR
            tmp = os.path.join(OUT_SINGLE, "_tmp.wav")
            torchaudio.save(tmp, torch.from_numpy(wav).unsqueeze(0).float(), TARGET_SR)
            score = float(timbre.emb(tmp) @ ref_emb[vid])
            if limit and dur > limit:
                score -= 0.5
            if score > best_score:
                best, best_score, best_speed = wav, score, used_speed
            if best_score > 0.86 and (not limit or len(best) / TARGET_SR <= limit):
                break
        return best, best_score, best_speed

    report = {"sampleRate": TARGET_SR, "cast": {}, "lines": []}
    for vid, cfg in CAST.items():
        report["cast"][vid] = {
            "role": cfg["role"], "pick": cfg["pick"][0], "alt": cfg["alt"][0],
            "instruct": cfg["instruct"], "speed": cfg["speed"],
        }

    # ---- 1. 选角试听：每个角色 正选 / 备选 各一句 ----
    if mode in ("audition", "all"):
        print("\n=== 选角试听 ===", flush=True)
        for vid, cfg in CAST.items():
            line = by_id[cfg["audition_line"]]
            for tag, (ref, note) in (("正选", cfg["pick"]), ("备选", cfg["alt"])):
                wav = synth(line["text"], cfg["instruct"], ref, cfg["speed"])
                name = "%s_%s_%s_%s.wav" % (cfg["role"], tag, ref.replace("剪映-", ""), safe(line["text"]))
                path = os.path.join(OUT_AUDITION, name)
                torchaudio.save(path, torch.from_numpy(wav).unsqueeze(0).float(), TARGET_SR)
                print("  %-52s %5.2fs F0=%3.0fHz" % (name, len(wav) / TARGET_SR, f0_median(wav, TARGET_SR)),
                      flush=True)

    # ---- 2. 正片 22 句 ----
    if mode in ("main", "all"):
        print("\n=== 正片对白 ===", flush=True)
        for l in lines:
            if only and l["id"] not in only:
                continue
            cfg = CAST[l["voice"]]
            limit = windows.get(l["id"])
            wav, score, speed = best_take(l["text"], cfg, l["voice"], limit,
                                          takes=6 if only else 3)
            name = "%s_%s_%s.wav" % (l["id"], cfg["role"], safe(l["text"]))
            path = os.path.join(OUT_SINGLE, name)
            torchaudio.save(path, torch.from_numpy(wav).unsqueeze(0).float(), TARGET_SR)
            dur = len(wav) / TARGET_SR
            over = "  <<< 仍超窗" if limit and dur > limit else ""
            report["lines"].append({
                "id": l["id"], "video": l["video"], "role": cfg["role"], "voice": l["voice"],
                "ref": cfg["pick"][0], "text": l["text"], "file": name,
                "duration": round(dur, 3), "limit": limit, "speed": round(speed, 2),
                "timbre": round(score, 3), "f0": round(f0_median(wav, TARGET_SR)),
            })
            print("  %-46s %5.2fs 限%4.1fs 色%.3f 速%.2f F0=%3.0f%s"
                  % (name, dur, limit or 0, score, speed, f0_median(wav, TARGET_SR), over), flush=True)
        tmp = os.path.join(OUT_SINGLE, "_tmp.wav")
        if os.path.exists(tmp):
            os.remove(tmp)

        if only and os.path.exists(OUT_REPORT):
            old = json.load(open(OUT_REPORT, encoding="utf-8"))
            merged = {r["id"]: r for r in old.get("lines", [])}
            for r in report["lines"]:
                merged[r["id"]] = r
            old["lines"] = [merged[k] for k in sorted(merged)]
            report = old
        report["generatedAt"] = "2026-12-04"

        json.dump(report, open(OUT_REPORT, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
        print("\n报告 -> %s" % OUT_REPORT, flush=True)

    print("DONE", flush=True)


if __name__ == "__main__":
    main()
