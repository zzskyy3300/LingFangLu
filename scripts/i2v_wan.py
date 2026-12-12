# -*- coding: utf-8 -*-
"""本机 ComfyUI：Wan2.2-I2V 生成运动镜头（首帧锁构图）

用法：python i2v_wan.py <keyframe_name> <out_prefix> [prompt] [width] [height] [length]
"""
import json
import sys
import time
import urllib.request

API = "http://127.0.0.1:8188"
CLIENT = "lfl_i2v"


def post(path, payload):
    req = urllib.request.Request(API + path, data=json.dumps(payload).encode(),
                                 headers={"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=60).read())


def get(path):
    return json.loads(urllib.request.urlopen(API + path, timeout=60).read())


def build(kf, prefix, prompt, neg, w, h, length, seed=1234):
    return {
        "1": {"class_type": "UnetLoaderGGUF",
              "inputs": {"unet_name": "Wan2.2\\Wan2.2-I2V-A14B-HighNoise-Q4_K_M.gguf"}},
        "2": {"class_type": "UnetLoaderGGUF",
              "inputs": {"unet_name": "Wan2.2\\Wan2.2-I2V-A14B-LowNoise-Q4_K_M.gguf"}},
        "3": {"class_type": "ModelSamplingSD3", "inputs": {"model": ["1", 0], "shift": 8.0}},
        "4": {"class_type": "ModelSamplingSD3", "inputs": {"model": ["2", 0], "shift": 8.0}},
        "5": {"class_type": "CLIPLoader",
              "inputs": {"clip_name": "Wan2.2\\umt5_xxl_fp8_e4m3fn_scaled.safetensors", "type": "wan"}},
        "6": {"class_type": "VAELoader", "inputs": {"vae_name": "Wan2.2\\wan_2.1_vae.safetensors"}},
        "7": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["5", 0], "text": prompt}},
        "8": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["5", 0], "text": neg}},
        "9": {"class_type": "LoadImage", "inputs": {"image": kf}},
        "10": {"class_type": "WanImageToVideo",
               "inputs": {"positive": ["7", 0], "negative": ["8", 0], "vae": ["6", 0],
                          "width": w, "height": h, "length": length, "batch_size": 1,
                          "start_image": ["9", 0]}},
        "11": {"class_type": "KSamplerAdvanced",
               "inputs": {"model": ["3", 0], "add_noise": "enable", "noise_seed": seed,
                          "steps": 12, "cfg": 3.5, "sampler_name": "euler", "scheduler": "simple",
                          "positive": ["10", 0], "negative": ["10", 1], "latent_image": ["10", 2],
                          "start_at_step": 0, "end_at_step": 6,
                          "return_with_leftover_noise": "enable"}},
        "12": {"class_type": "KSamplerAdvanced",
               "inputs": {"model": ["4", 0], "add_noise": "disable", "noise_seed": seed,
                          "steps": 12, "cfg": 3.5, "sampler_name": "euler", "scheduler": "simple",
                          "positive": ["10", 0], "negative": ["10", 1], "latent_image": ["11", 0],
                          "start_at_step": 6, "end_at_step": 10000,
                          "return_with_leftover_noise": "disable"}},
        "13": {"class_type": "VAEDecode", "inputs": {"samples": ["12", 0], "vae": ["6", 0]}},
        "14": {"class_type": "CreateVideo", "inputs": {"images": ["13", 0], "fps": 16}},
        "15": {"class_type": "SaveVideo",
               "inputs": {"video": ["14", 0], "filename_prefix": prefix, "format": "mp4"}},
    }


def main():
    kf = sys.argv[1]
    prefix = sys.argv[2]
    prompt = sys.argv[3] if len(sys.argv) > 3 else "水墨云海缓缓流动，远山云雾翻涌，镜头极缓慢推近，纸墨质感，画面稳定"
    w = int(sys.argv[4]) if len(sys.argv) > 4 else 832
    h = int(sys.argv[5]) if len(sys.argv) > 5 else 480
    length = int(sys.argv[6]) if len(sys.argv) > 6 else 97
    neg = "模糊, 变形, 扭曲, 抖动, 闪烁, 文字, 水印, 现代建筑, 人物面部特写, 过曝"

    wf = build(kf, prefix, prompt, neg, w, h, length)
    r = post("/prompt", {"prompt": wf, "client_id": CLIENT})
    pid = r["prompt_id"]
    print("queued", pid, flush=True)

    t0 = time.time()
    while True:
        time.sleep(10)
        h = get("/history/" + pid)
        if pid in h:
            st = h[pid]["status"]
            if st.get("completed"):
                outs = h[pid]["outputs"]
                print(json.dumps(outs, ensure_ascii=False)[:600])
                print("elapsed %.0fs" % (time.time() - t0))
                return
            if st.get("status_str") == "error":
                print("ERROR", json.dumps(st, ensure_ascii=False)[:1500])
                return
        q = get("/queue")
        run = q.get("queue_running", [])
        print("... %.0fs running=%d" % (time.time() - t0, len(run)), flush=True)
        if time.time() - t0 > 2400:
            print("TIMEOUT")
            return


if __name__ == "__main__":
    main()
