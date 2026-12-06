# -*- coding: utf-8 -*-
r"""本地 MiniMax-H3-Image 出图（ComfyUI API）

图结构（来自官方模板 image_minimax_h3_image_t2i 的子图）：
  UNETLoader(Image_MiniMax) + CLIPLoader(qwen3vl_32b, type=minimax) + VAELoader
  → MiniMaxH3ImageConditioning(clip, prompt, w, h) → COND + LATENT
  → ConditioningZeroOut 作负向 → KSampler(steps=6, cfg=1, euler/simple) → VAEDecode

用法：
  python scripts/minimax_image.py "提示词" 输出名 2688 1504 [参考图1 参考图2 ...]
"""
import os
import sys
import json
import time
import shutil
import urllib.request
import urllib.parse

SERVER = "http://127.0.0.1:8188"
COMFY_OUT = r"E:\AI_Video\ComfyUI_windows_portable\ComfyUI\output"
COMFY_IN = r"E:\AI_Video\ComfyUI_windows_portable\ComfyUI\input"
ROOT = r"D:\zs\WINproject\LinFangLu"

UNET = "Image_MiniMax\\minimax_h3_image_pruned_int8_convrot.safetensors"
CLIP = "MiniMax-H3\\qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors"
VAE = "minimax_h3_image_vae_fp16.safetensors"


def post(path, payload):
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(SERVER + path, data=data,
                                 headers={"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=60).read().decode("utf-8"))


def get(path):
    return json.loads(urllib.request.urlopen(SERVER + path, timeout=60).read().decode("utf-8"))


def upload_image(local_path, name):
    """把参考图放进 ComfyUI input，供 LoadImage 使用"""
    dst = os.path.join(COMFY_IN, name)
    if not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(local_path):
        shutil.copy2(local_path, dst)
    return name


def build(prompt, w, h, refs, prefix, seed=42, steps=6, denoise=1.0):
    g = {
        "1": {"class_type": "UNETLoader",
              "inputs": {"unet_name": UNET, "weight_dtype": "default"}},
        "2": {"class_type": "CLIPLoader",
              "inputs": {"clip_name": CLIP, "type": "minimax", "device": "default"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": VAE}},
        "4": {"class_type": "MiniMaxH3ImageConditioning",
              "inputs": {"clip": ["2", 0], "prompt": prompt,
                         "width": w, "height": h, "vae": ["3", 0]}},
        "5": {"class_type": "ConditioningZeroOut", "inputs": {"conditioning": ["4", 0]}},
        "6": {"class_type": "KSampler",
              "inputs": {"model": ["1", 0], "positive": ["4", 0], "negative": ["5", 0],
                         "latent_image": ["4", 1], "seed": seed, "steps": steps, "cfg": 1.0,
                         "sampler_name": "euler", "scheduler": "simple", "denoise": denoise}},
        "7": {"class_type": "VAEDecode", "inputs": {"samples": ["6", 0], "vae": ["3", 0]}},
        "8": {"class_type": "SaveImage", "inputs": {"images": ["7", 0], "filename_prefix": prefix}},
    }
    # 参考图（可多张，按顺序即 Picture 1..N）
    if refs:
        img_inputs = {}
        for i, (local, name) in enumerate(refs, start=1):
            upload_image(local, name)
            nid = str(100 + i)
            g[nid] = {"class_type": "LoadImage", "inputs": {"image": name, "upload": "image"}}
            img_inputs["image_%d" % i] = [nid, 0]
        g["4"]["inputs"]["images"] = img_inputs
    return g


def run(graph, timeout=1800):
    r = post("/prompt", {"prompt": graph})
    pid = r["prompt_id"]
    t0 = time.time()
    while time.time() - t0 < timeout:
        time.sleep(4)
        h = get("/history/" + pid)
        if pid in h:
            entry = h[pid]
            status = entry.get("status", {})
            if status.get("status_str") == "error":
                raise RuntimeError(json.dumps(status, ensure_ascii=False)[:900])
            imgs = [o for o in entry.get("outputs", {}).values() for o in o.get("images", [])]
            if imgs:
                return imgs[0], time.time() - t0
    raise TimeoutError("生成超时")


def fetch(img, out_path):
    q = urllib.parse.urlencode({"filename": img["filename"],
                                "subfolder": img.get("subfolder", ""),
                                "type": img.get("type", "output")})
    data = urllib.request.urlopen(SERVER + "/view?" + q, timeout=120).read()
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    open(out_path, "wb").write(data)
    return out_path


def main():
    prompt, name, w, h = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
    refs = []
    for i, p in enumerate(sys.argv[5:]):
        refs.append((p, "ref_%s_%d%s" % (name, i, os.path.splitext(p)[1])))
    prefix = "lfl_" + name
    g = build(prompt, w, h, refs, prefix)
    img, dur = run(g)
    out = os.path.join(ROOT, "public", "assets", "gen", name + ".png")
    fetch(img, out)
    print("OK %s %.0fs %s" % (out, dur, img["filename"]), flush=True)


if __name__ == "__main__":
    main()
