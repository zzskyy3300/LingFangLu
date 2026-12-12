# -*- coding: utf-8 -*-
"""MiniMax-H3 图生视频 / 纯文生视频（本机 Q4）

用法：python i2v_minimax.py <首帧|-> <输出前缀> <提示词> [width] [height] [length] [steps] [seed] [尾帧] [中间帧] [frame_idx]

V1.1：新增可选第 9 参数「尾帧」。尾帧锚在最后一帧，终点姿态被锁死。
      尾帧走 aspect-preserving cover-crop（首帧是 plain stretch），建议同尺寸同构图。
V1.2：新增可选第 10/11 参数「中间帧图」与「frame_idx」，走 MiniMaxH3AddGuide
      节点把一张图锚在任意像素帧（负数从末尾数），用于掐断特定时段的失控运动。
      只加中间帧不加尾帧时，第 9 参数传空字符串 "" 占位。
      不传中间帧时行为与 V1.1 完全一致。
V1.3：首帧传 "-" 走纯文生视频（t2va）：不注入 LoadImage / first_frame，
      画面构图完全由提示词描述，适合文字镜绕开首帧乱码问题。其余参数不变。
V1.4：新增可选第 12 参数「Turbo LoRA 文件名」。指定时用 LoraLoaderModelOnly
      挂到节点 8(BasicScheduler) 与 9(BasicGuider) 的 model 上（strength=1.0），
      配合 steps=4~8 做少步采样；不传则完全不带 LoRA，旧行为不变。
V1.5：新增可选第 13 参数「多锚点列表」JSON 字符串，格式 [["图.png",92],["图2.png",159],...]。
      首帧仍走第 1 参数（不计入列表）。每个锚点插入一组 LoadImage + MiniMaxH3AddGuide，
      positive 链式传递、latent 均指向节点 6，最后一个接 BasicGuider(9)。
      节点用 20/21、22/23... 避开旧的 16/17 单锚点与 18 LoRA。
      不传则完全恢复旧行为（含单锚点路径）。
V1.6：提示词参数以 @ 开头时从文件读取（如 @prompt.txt），避免长中文提示词的 shell 转义问题。
"""
import json
import os
import sys
import time
import urllib.request

API = "http://127.0.0.1:8188"
CLIENT = "lfl_v01_i2v"


def post(path, payload):
    req = urllib.request.Request(API + path, data=json.dumps(payload).encode(),
                                 headers={"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=60).read())


def get(path):
    return json.loads(urllib.request.urlopen(API + path, timeout=60).read())


def apply_guides(wf, guides):
    """链式注入多锚点。guides = [[image_name, frame_idx], ...]。"""
    # 先清掉可能残留的多锚节点（20+）
    for k in list(wf):
        if k.isdigit() and int(k) >= 20:
            wf.pop(k, None)
    if not guides:
        # 不碰 conditioning：单锚点路径（节点17）或默认直连已在上游设好
        return
    prev = ["6", 0]
    for i, (img, idx) in enumerate(guides):
        ln, gn = str(20 + i * 2), str(21 + i * 2)
        wf[ln] = {"class_type": "LoadImage", "inputs": {"image": img}}
        wf[gn] = {"class_type": "MiniMaxH3AddGuide",
                  "inputs": {"positive": prev, "vae": ["3", 0], "latent": ["6", 1],
                             "image": [ln, 0], "frame_idx": int(idx)}}
        prev = [gn, 0]
    wf["9"]["inputs"]["conditioning"] = prev


def build(kf, prefix, prompt, w, h, length, steps, seed, last=None, guide=None,
          guide_idx=None, turbo=None, guides=None):
    wf = {
        "1": {"class_type": "UnetLoaderGGUF",
              "inputs": {"unet_name": "MiniMax-H3\\minimax_h3_fl2va_pruned-Q4_K.gguf"}},
        "2": {"class_type": "CLIPLoader",
              "inputs": {"clip_name": "MiniMax-H3\\qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors",
                         "type": "minimax"}},
        "3": {"class_type": "VAELoader",
              "inputs": {"vae_name": "MiniMax-H3\\minimax_h3_video_vae_fp16.safetensors"}},
        "4": {"class_type": "VAELoader",
              "inputs": {"vae_name": "MiniMax-H3\\minimax_h3_audio_vae_fp32.safetensors"}},
        "6": {"class_type": "MiniMaxH3ImageToVideo",
              "inputs": {"clip": ["2", 0], "vae": ["3", 0], "prompt": prompt,
                         "width": w, "height": h, "length": length}},
        "7": {"class_type": "KSamplerSelect", "inputs": {"sampler_name": "res_multistep"}},
        "8": {"class_type": "BasicScheduler",
              "inputs": {"model": ["1", 0], "scheduler": "simple", "steps": steps, "denoise": 1.0}},
        "9": {"class_type": "BasicGuider",
              "inputs": {"model": ["1", 0], "conditioning": ["6", 0]}},
        "10": {"class_type": "RandomNoise", "inputs": {"noise_seed": seed}},
        "11": {"class_type": "SamplerCustomAdvanced",
               "inputs": {"noise": ["10", 0], "guider": ["9", 0], "sampler": ["7", 0],
                          "sigmas": ["8", 0], "latent_image": ["6", 1]}},
        "12": {"class_type": "VAEDecode", "inputs": {"samples": ["11", 0], "vae": ["3", 0]}},
        "13": {"class_type": "CreateVideo", "inputs": {"images": ["12", 0], "fps": 24.0}},
        "14": {"class_type": "SaveVideo",
               "inputs": {"video": ["13", 0], "filename_prefix": prefix, "format": "mp4"}},
    }
    if kf:
        wf["5"] = {"class_type": "LoadImage", "inputs": {"image": kf}}
        wf["6"]["inputs"]["first_frame"] = ["5", 0]
    if last:
        wf["15"] = {"class_type": "LoadImage", "inputs": {"image": last}}
        wf["6"]["inputs"]["last_frame"] = ["15", 0]
    if guide and guide_idx is not None:
        wf["16"] = {"class_type": "LoadImage", "inputs": {"image": guide}}
        wf["17"] = {"class_type": "MiniMaxH3AddGuide",
                    "inputs": {"positive": ["6", 0], "vae": ["3", 0], "latent": ["6", 1],
                               "image": ["16", 0], "frame_idx": guide_idx}}
        wf["9"]["inputs"]["conditioning"] = ["17", 0]
    if turbo:
        wf["18"] = {"class_type": "LoraLoaderModelOnly",
                    "inputs": {"model": ["1", 0], "lora_name": turbo, "strength_model": 1.0}}
        wf["8"]["inputs"]["model"] = ["18", 0]
        wf["9"]["inputs"]["model"] = ["18", 0]
    apply_guides(wf, guides)
    return wf


def load_workflow(path, kf, prefix, prompt, w, h, length, steps, seed,
                  last=None, guide=None, guide_idx=None, turbo=None, guides=None):
    """从导出的 API 格式 workflow JSON 载入，覆盖运行参数。"""
    with open(path, encoding="utf-8") as fp:
        wf = json.load(fp)
    if kf:
        wf["5"]["inputs"]["image"] = kf
        wf["6"]["inputs"]["first_frame"] = ["5", 0]
    else:
        wf["6"]["inputs"].pop("first_frame", None)
        wf.pop("5", None)
    wf["6"]["inputs"]["prompt"] = prompt
    wf["6"]["inputs"]["width"] = w
    wf["6"]["inputs"]["height"] = h
    wf["6"]["inputs"]["length"] = length
    wf["8"]["inputs"]["steps"] = steps
    wf["10"]["inputs"]["noise_seed"] = seed
    wf["14"]["inputs"]["filename_prefix"] = prefix
    if last:
        wf["15"] = {"class_type": "LoadImage", "inputs": {"image": last}}
        wf["6"]["inputs"]["last_frame"] = ["15", 0]
    else:
        # 工作流 JSON 若残留尾帧节点，未指定尾帧时彻底摘掉，保持旧行为
        wf["6"]["inputs"].pop("last_frame", None)
        wf.pop("15", None)
    if guide and guide_idx is not None:
        wf["16"] = {"class_type": "LoadImage", "inputs": {"image": guide}}
        wf["17"] = {"class_type": "MiniMaxH3AddGuide",
                    "inputs": {"positive": ["6", 0], "vae": ["3", 0], "latent": ["6", 1],
                               "image": ["16", 0], "frame_idx": guide_idx}}
        wf["9"]["inputs"]["conditioning"] = ["17", 0]
    else:
        # 未指定中间帧时恢复直连，彻底摘掉 AddGuide 节点
        wf["9"]["inputs"]["conditioning"] = ["6", 0]
        wf.pop("16", None)
        wf.pop("17", None)
    if turbo:
        wf["18"] = {"class_type": "LoraLoaderModelOnly",
                    "inputs": {"model": ["1", 0], "lora_name": turbo, "strength_model": 1.0}}
        wf["8"]["inputs"]["model"] = ["18", 0]
        wf["9"]["inputs"]["model"] = ["18", 0]
    else:
        wf["8"]["inputs"]["model"] = ["1", 0]
        wf["9"]["inputs"]["model"] = ["1", 0]
        wf.pop("18", None)
    apply_guides(wf, guides)
    return wf


def main():
    kf, prefix, prompt = sys.argv[1], sys.argv[2], sys.argv[3]
    if prompt.startswith("@"):
        # 提示词以 @ 开头时从文件读取，避免长中文提示词的 shell 转义问题
        with open(prompt[1:], encoding="utf-8") as fp:
            prompt = fp.read().strip()
    if kf in ("", "-", "none", "None", "null"):
        kf = None
    w = int(sys.argv[4]) if len(sys.argv) > 4 else 1344
    h = int(sys.argv[5]) if len(sys.argv) > 5 else 768
    length = int(sys.argv[6]) if len(sys.argv) > 6 else 124
    steps = int(sys.argv[7]) if len(sys.argv) > 7 else 6
    seed = int(sys.argv[8]) if len(sys.argv) > 8 else 1234
    last = (sys.argv[9] or None) if len(sys.argv) > 9 else None
    guide = (sys.argv[10] or None) if len(sys.argv) > 10 else None
    guide_idx = int(sys.argv[11]) if len(sys.argv) > 11 and sys.argv[11] else None
    turbo = (sys.argv[12] or None) if len(sys.argv) > 12 else None
    # 第 13 参数：多锚点列表 JSON，如 [["a.png",92],["b.png",159]]
    guides = None
    if len(sys.argv) > 13 and sys.argv[13]:
        try:
            guides = json.loads(sys.argv[13])
            if not isinstance(guides, list):
                raise ValueError("guides 必须是列表")
        except Exception as e:
            print("BAD guides JSON:", e, flush=True)
            return
    wf_path = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                           "V01_I2V工作流_API格式_V1.0.json")
    if os.path.exists(wf_path):
        wf = load_workflow(wf_path, kf, prefix, prompt, w, h, length, steps,
                           seed, last, guide, guide_idx, turbo, guides)
    else:
        wf = build(kf, prefix, prompt, w, h, length, steps,
                   seed, last, guide, guide_idx, turbo, guides)
    print("mode:", "T2V (no first frame)" if kf is None else "I2V first_frame=" + kf, flush=True)
    if last:
        print("using last_frame:", last, flush=True)
    if guide:
        print("using guide frame:", guide, "at", guide_idx, flush=True)
    if guides:
        print("using multi guides:", guides, flush=True)
    if turbo:
        print("using Turbo LoRA:", turbo, flush=True)
    r = post("/prompt", {"prompt": wf, "client_id": CLIENT})
    pid = r["prompt_id"]
    print("queued", pid, flush=True)
    t0 = time.time()
    while time.time() - t0 < 3600:
        time.sleep(8)
        hist = get("/history/" + pid)
        if pid in hist:
            st = hist[pid].get("status", {})
            if st.get("status_str") == "error":
                print("ERROR", json.dumps(st, ensure_ascii=False)[:1200], flush=True)
                return
            print("DONE", json.dumps(hist[pid].get("outputs", {}), ensure_ascii=False)[:600], flush=True)
            print("elapsed %.0fs" % (time.time() - t0), flush=True)
            return
    print("TIMEOUT", flush=True)


if __name__ == "__main__":
    main()
