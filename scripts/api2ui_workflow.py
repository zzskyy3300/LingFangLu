# -*- coding: utf-8 -*-
r"""把 PNG 内嵌的 API 格式工作流转成可拖进 ComfyUI 界面的 UI 格式。

ComfyUI 生成的 PNG 在 info['prompt'] 里存的是 API 格式（节点号 → class_type/inputs），
UI 格式则是带 nodes/links/位置/连线 的图结构。本脚本按官方模板
user/default/workflows/image_minimax_h3_image_edit.json 的节点规格，
把 API 格式补齐成 UI 格式。

用法：
  python scripts/api2ui_workflow.py <输入API.json> <输出UI.json>
"""
import json
import sys

# 节点规格表：class_type -> (显示名, 输入槽[(名称, 类型)], 输出槽[(名称, 类型)], 控件默认值)
SPEC = {
    "UNETLoader": {
        "title": "MiniMax H3 图像模型",
        "in": [], "out": [("MODEL", "MODEL")],
        "widgets": ["Image_MiniMax\\minimax_h3_image_pruned_int8_convrot.safetensors", "default"],
        "size": [590, 90],
    },
    "CLIPLoader": {
        "title": "文本编码器 Qwen3VL-32B",
        "in": [], "out": [("CLIP", "CLIP")],
        "widgets": ["MiniMax-H3\\qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors", "minimax", "default"],
        "size": [590, 120],
    },
    "VAELoader": {
        "title": "VAE",
        "in": [], "out": [("VAE", "VAE")],
        "widgets": ["minimax_h3_image_vae_fp16.safetensors"],
        "size": [590, 70],
    },
    "LoadImage": {
        "title": "参考图（运单无字底图）",
        "in": [], "out": [("IMAGE", "IMAGE"), ("MASK", "MASK")],
        "widgets": [None, "image"], "size": [420, 390],
    },
    "MiniMaxH3ImageConditioning": {
        "title": "MiniMaxH3 图像条件",
        "in": [("clip", "CLIP"), ("vae", "VAE"),
              ("images.image_1", "IMAGE"), ("images.image_2", "IMAGE"),
              ("images.image_3", "IMAGE"), ("images.image_4", "IMAGE"),
              ("images.image_5", "IMAGE"),
              ("prompt", "STRING"), ("width", "INT"), ("height", "INT")],
        "out": [("positive", "CONDITIONING"), ("LATENT", "LATENT")],
        "widgets": [None, None, None], "size": [440, 400],
    },
    "ConditioningZeroOut": {
        "title": "负向（置零）",
        "in": [("conditioning", "CONDITIONING")], "out": [("CONDITIONING", "CONDITIONING")],
        "widgets": [], "size": [300, 50],
    },
    "KSampler": {
        "title": "采样",
        "in": [("model", "MODEL"), ("positive", "CONDITIONING"),
               ("negative", "CONDITIONING"), ("latent_image", "LATENT")],
        "out": [("LATENT", "LATENT")],
        "widgets": [42, "fixed", 6, 1.0, "euler", "simple", 1.0], "size": [320, 510],
    },
    "VAEDecode": {
        "title": "解码",
        "in": [("samples", "LATENT"), ("vae", "VAE")], "out": [("IMAGE", "IMAGE")],
        "widgets": [], "size": [230, 60],
    },
    "SaveImage": {
        "title": "保存",
        "in": [("images", "IMAGE")], "out": [],
        "widgets": [None], "size": [400, 500],
    },
}

# 控件 → API 输入名的映射（决定 widgets_values 的顺序）
WIDGET_ORDER = {
    "UNETLoader": ["unet_name", "weight_dtype"],
    "CLIPLoader": ["clip_name", "type", "device"],
    "VAELoader": ["vae_name"],
    "LoadImage": ["image", "upload"],
    "MiniMaxH3ImageConditioning": ["prompt", "width", "height"],
    "KSampler": ["seed", "control_after_generate", "steps", "cfg",
                 "sampler_name", "scheduler", "denoise"],
    "SaveImage": ["filename_prefix"],
}

POS = {
    "UNETLoader": [-460, 0],
    "CLIPLoader": [-460, 170],
    "VAELoader": [-460, 360],
    "LoadImage": [50, 680],
    "MiniMaxH3ImageConditioning": [290, -10],
    "ConditioningZeroOut": [440, 430],
    "KSampler": [840, -10],
    "VAEDecode": [1200, 0],
    "SaveImage": [1500, 0],
}


def build(api):
    nodes, links = [], []
    link_id = 1
    order = 0
    node_ids = sorted(api.keys(), key=lambda x: int(x))

    # 第一遍：建节点、收集连线
    for nid in node_ids:
        spec_src = api[nid]
        ct = spec_src["class_type"]
        if ct not in SPEC:
            raise SystemExit("未收录的节点类型: %s" % ct)
        s = SPEC[ct]
        inputs, outputs = [], []
        # 先把连线建立起来
        in_links = []
        for name, typ in s["in"]:
            val = spec_src["inputs"].get(name)
            link = None
            if isinstance(val, list) and len(val) == 2:
                src_id, src_slot = int(val[0]), val[1]
                link = link_id
                link_id += 1
                links.append([link, src_id, src_slot, int(nid), len(in_links), typ])
            in_links.append({"name": name, "type": typ, "link": link})
        for i, (name, typ) in enumerate(s["out"]):
            outputs.append({"name": name, "type": typ, "links": []})

        widgets_values = []
        wnames = WIDGET_ORDER.get(ct, [])
        for wname in wnames:
            if wname in spec_src["inputs"]:
                widgets_values.append(spec_src["inputs"][wname])
            else:
                widgets_values.append(s["widgets"][len(widgets_values)]
                                      if len(widgets_values) < len(s["widgets"]) else None)
        # 多余的 widget 槽位（LoadImage 的 upload 等）
        while len(widgets_values) < len(s["widgets"]):
            widgets_values.append(s["widgets"][len(widgets_values)])

        node = {
            "id": int(nid),
            "type": ct,
            "pos": POS.get(ct, [0, 0]),
            "size": s["size"],
            "flags": {},
            "order": order,
            "mode": 0,
            "inputs": in_links,
            "outputs": outputs,
            "properties": {"Node name for S&R": ct},
            "widgets_values": widgets_values,
        }
        nodes.append(node)
        order += 1

    # 第二遍：回填 outputs.links
    idx = {n["id"]: n for n in nodes}
    for lk in links:
        src, dst = idx[lk[1]], idx[lk[3]]
        # 源节点输出槽的 link 列表
        src_out_slot = src["outputs"][lk[2]]
        src_out_slot.setdefault("links", []).append(lk[0])

    return {
        "id": "uuid-placeholder",
        "revision": 0,
        "last_node_id": max(n["id"] for n in nodes),
        "last_link_id": link_id - 1,
        "nodes": nodes,
        "links": links,
        "groups": [],
        "config": {},
        "extra": {},
        "version": 0.4,
    }


def main():
    src, dst = sys.argv[1], sys.argv[2]
    api = json.load(open(src, encoding="utf-8"))
    ui = build(api)
    json.dump(ui, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print("UI 格式已生成: %s（%d 节点 / %d 连线）"
          % (dst, len(ui["nodes"]), len(ui["links"])))


if __name__ == "__main__":
    main()
