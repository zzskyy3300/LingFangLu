# -*- coding: utf-8 -*-
"""
v2.48 V48-04：《玄圃玉》世界观弹窗**专属叙事切片**（1440×810）。

出图规范（沿用 v2.34 V34-01 §2.1 ④，对齐既有 19 张事件切片）：
  · 尺寸      1440×810，WebP q90，≤260KB
  · 构图      **主体在上方 45% 内**，下方 55% 是干净留白 / 云雾，**不要画满**
  · 底部留白  必须能自然过渡到纸色 #FBFAF5，不得出现硬边、深色底
  · 色调      工笔淡彩（与 modal_brew 一致），不写实、不高饱和
  · 主体位置  上方偏左到中部，右侧留云气呼吸
  · 禁用元素  不出现文字、印章、题跋、边框、UI 元素

流程：
  1) 本地 MiniMax-H3-Image（ComfyUI 127.0.0.1:8188）出 2688×1504，
     参考图 = modal_visitor.webp（切片构图范式）+ bg_title.webp（青绿设色），
     多个 seed 备选，6 步 / CFG 1 / euler+simple。
  2) fit_center → 1440×810 → WebP q90（超体积自动降 q）。
  3) 底部留白融合：底 55% 按竖向渐变融进纸色 #FBFAF5（避免硬边），可关闭。

**产物落在 `素材输出/gen/`**，不进 `public/`（那里会被 vite 打进安装包）。
等「进行开发」时再由施工步骤把定稿搬到
  `public/assets/final/modal_lore.webp` + `public/assets/placeholder/modal_lore.webp`
（asset-audit 要求两侧文件名集合完全一致），并在 `src/engine/newAssets.ts` 登记。

用法：
  python scripts/v48_lore_slice.py                       # 默认 seed 42,77,123 全出
  python scripts/v48_lore_slice.py --seeds 42,77
  python scripts/v48_lore_slice.py --post <src.png> <out.webp> [--no-fade]

注意：本机 8188 端口被 WorkBuddy 自身占用（返回 {"error":"not_found"}），
ComfyUI 需另起端口，默认 8189：
  cd E:/AI_Video/ComfyUI_windows_portable && ./python_embeded/python.exe -s ComfyUI/main.py --windows-standalone-build --port 8189 --listen 127.0.0.1
"""
import argparse
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import minimax_image as MI  # noqa: E402

ROOT = r"D:\zs\WINproject\LinFangLu"
FINAL_DIR = os.path.join(ROOT, "public", "assets", "final")
OUT_DIR = os.path.join(ROOT, "素材输出", "gen")

GEN_SIZE = (2688, 1504)
SLICE_SIZE = (1440, 810)
PAPER = (251, 250, 245)  # #FBFAF5 纸色
MAX_KB = 260

PROMPT = (
    "中国古画工笔淡彩山水插图，绢本设色，与《玄圃玉》设定集的插图同一路数。"
    "远山层峦之间的山坳里坐落着一座古朴的修仙坊市：错落层叠的青瓦飞檐、夯土坊墙、角楼、两层楼阁，"
    "坊市上空有一缕炊烟化成薄雾；近景是苍松与一段青石台阶。"
    "主体（山与坊市）集中在画面上方约百分之四十五以内，居于上方偏左到中部，右侧留出空旷的云气。"
    "画面下方百分之五十五完全是干净留白，只有极淡的云雾笔触，底边彻底空出，呈米白绢纸色，能自然接到浅色纸面上。"
    "色调清雅低饱和，青绿与淡赭石为主，光线柔和均匀，不要写实照片感，不要强烈明暗对比，不要高饱和，"
    "不要现代建筑，不要人物特写（可以有极小的背影点缀），不要任何文字、印章、题跋、边框、界面元素。"
)

REFS = [
    os.path.join(FINAL_DIR, "modal_visitor.webp"),
    os.path.join(FINAL_DIR, "bg_title.webp"),
]


def fit_center(im, size):
    """居中裁切到目标宽高比后缩放（不拉伸变形）。"""
    tw, th = size
    sw, sh = im.size
    scale = max(tw / sw, th / sh)
    nw, nh = max(tw, int(round(sw * scale))), max(th, int(round(sh * scale)))
    im = im.resize((nw, nh), Image.LANCZOS)
    left, top = (nw - tw) // 2, (nh - th) // 2
    return im.crop((left, top, left + tw, top + th))


def fade_bottom(im, start=0.45):
    """底 55% 按竖向渐变融进纸色 #FBFAF5：45% 处全透明，100% 处全纸色。"""
    w, h = im.size
    y0 = int(h * start)
    if y0 >= h:
        return im
    base = im.convert("RGB")
    paper = Image.new("RGB", (w, h), PAPER)
    mask = Image.new("L", (w, h), 0)
    px = mask.load()
    for y in range(y0, h):
        t = (y - y0) / max(1, (h - 1 - y0))
        # 前 25% 几乎不动，之后快速融进纸色
        v = int(255 * min(1.0, max(0.0, (t - 0.18) / 0.82)) ** 1.25)
        for x in range(w):
            px[x, y] = v
    return Image.composite(paper, base, mask)


def save_webp(im, out_path, max_kb=MAX_KB):
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    quality = 90
    while True:
        im.save(out_path, "WEBP", quality=quality, method=6)
        kb = os.path.getsize(out_path) / 1024
        if kb <= max_kb or quality <= 62:
            return kb, quality
        quality -= 4


def generate(seeds, prompt=PROMPT):
    os.makedirs(OUT_DIR, exist_ok=True)
    results = []
    for seed in seeds:
        name = "V48_玄圃玉切片_s%d" % seed
        g = MI.build(prompt, GEN_SIZE[0], GEN_SIZE[1],
                     [(p, "ref_lore_%d%s" % (seed, os.path.splitext(p)[1])) for p in REFS],
                     "lfl_" + name, seed=seed)
        img, dur = MI.run(g)
        out = os.path.join(OUT_DIR, name + ".png")
        MI.fetch(img, out)
        results.append((seed, out, dur))
        print("GEN  seed=%-4d %5.0fs  %s" % (seed, dur, out), flush=True)
    return results


def post(src, out, fade=True):
    im = Image.open(src).convert("RGB")
    im = fit_center(im, SLICE_SIZE)
    if fade:
        im = fade_bottom(im)
    kb, q = save_webp(im, out)
    print("POST %s  %dx%d  %.0fKB  q%d" % (out, SLICE_SIZE[0], SLICE_SIZE[1], kb, q), flush=True)
    return out


def preview(src, out):
    """按 `.modal[data-art]` 的真实渲染参数做一张弹窗顶部预览。

    参数取自 grammar-v228.css L351-394 与 grammar-v235.css：
      切片按 100% auto 缩放 → 660 宽即 371 高，只露顶部 176px
      融纸渐变 rgba(251,250,245, 0/.10@96/.72@146/.97@172/1@176)
      四角回纹 30×30（inset 8px）、上下铜轴 2px 金线
      边框 1px rgba(176,139,62,.58)、圆角 3px、纸色 #FBFAF5
      标题色 --jade-deep #1c453f
    """
    PAPER = (251, 250, 245)
    W, BAND = 660, 176
    im = Image.open(src).convert("RGB")
    sw, sh = im.size
    scaled = im.resize((W, max(1, int(round(sh * W / sw)))), Image.LANCZOS)
    band = scaled.crop((0, 0, W, min(BAND, scaled.size[1])))

    # 融纸：底部按 gradient 的 4 个停靠点混向纸色
    paper = Image.new("RGB", (W, BAND), PAPER)
    band = Image.blend(band, paper, 0.0)
    px_band, px_paper = band.load(), paper.load()
    stops = [(0, 0.0), (96, 0.10), (146, 0.72), (172, 0.97), (176, 1.0)]
    for y in range(BAND):
        a = 0.0
        for i in range(len(stops) - 1):
            y0, v0 = stops[i]
            y1, v1 = stops[i + 1]
            if y0 <= y <= y1:
                t = (y - y0) / max(1, (y1 - y0))
                a = v0 + (v1 - v0) * t
                break
        for x in range(W):
            r0, g0, b0 = px_band[x, y]
            r1, g1, b1 = px_paper[x, y]
            px_band[x, y] = (int(r0 + (r1 - r0) * a),
                             int(g0 + (g1 - g0) * a),
                             int(b0 + (b1 - b0) * a))

    H = BAND + 150
    canvas = Image.new("RGB", (W, H), PAPER)
    canvas.paste(band, (0, 0))

    # 上下铜轴金线（linear-gradient 90deg, transparent → 金 → transparent）
    for yy in (0, H - 3):
        for x in range(W):
            t = abs(x - W / 2) / (W / 2)
            v = max(0.0, 1.0 - t) ** 1.6
            canvas.putpixel((x, yy), (int(251 + (176 - 251) * v),
                                      int(250 + (139 - 250) * v),
                                      int(245 + (62 - 245) * v)))

    # 四角回纹角花 30×30（inset 8px）
    corner = Image.open(os.path.join(FINAL_DIR, "ornament_corner.png")).convert("RGBA")
    corner = corner.resize((30, 30), Image.LANCZOS)
    for (cx, cy, flip_x, flip_y) in ((8, 8, False, False),
                                     (W - 38, 8, True, False),
                                     (8, H - 38, False, True),
                                     (W - 38, H - 38, True, True)):
        c = corner
        if flip_x:
            c = c.transpose(Image.FLIP_LEFT_RIGHT)
        if flip_y:
            c = c.transpose(Image.FLIP_TOP_BOTTOM)
        canvas.paste(c, (cx, cy), c)

    # 标题（近似 .modal[data-art] h2 的 jade-deep）
    from PIL import ImageDraw, ImageFont
    draw = ImageDraw.Draw(canvas)
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/msyhbd.ttc", 26)
        sm = ImageFont.truetype("C:/Windows/Fonts/msyh.ttc", 15)
    except Exception:
        font = ImageFont.load_default()
        sm = ImageFont.load_default()
    draw.text((26, BAND + 22), "玄圃玉", font=font, fill=(28, 69, 63))
    draw.text((26, BAND + 66), "修仙世界的边缘，有一座坊市", font=sm, fill=(176, 139, 62))

    os.makedirs(os.path.dirname(out), exist_ok=True)
    canvas.save(out)
    print("PREV %s  %dx%d" % (out, W, H), flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--seeds", default="42,77,123")
    ap.add_argument("--post", nargs=2, metavar=("SRC", "OUT"))
    ap.add_argument("--preview", nargs=2, metavar=("SRC", "OUT"))
    ap.add_argument("--no-fade", action="store_true", help="不做底部融纸处理")
    ap.add_argument("--server", default="http://127.0.0.1:8189", help="ComfyUI 地址")
    args = ap.parse_args()

    MI.SERVER = args.server
    print("ComfyUI: %s" % args.server, flush=True)

    if args.preview:
        preview(args.preview[0], args.preview[1])
        return

    if args.post:
        post(args.post[0], args.post[1], fade=not args.no_fade)
        return

    seeds = [int(s) for s in args.seeds.split(",") if s.strip()]
    for seed, png, _ in generate(seeds):
        webp = os.path.join(OUT_DIR, os.path.splitext(os.path.basename(png))[0] + "_1440x810.webp")
        post(png, webp, fade=not args.no_fade)


if __name__ == "__main__":
    main()
