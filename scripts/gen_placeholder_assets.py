# -*- coding: utf-8 -*-
"""生成 v2.10 新增占位图：阿墨立绘、运输图标、各页面横幅。
占位图同时写入 public/assets/final/ 与 public/assets/placeholder/，
后续精细图只需同名覆盖 final/ 即可，代码零改动。
"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT = "C:/Windows/Fonts/msyh.ttc"
FONT_BD = "C:/Windows/Fonts/msyhbd.ttc"
DIRS = [
    os.path.join(ROOT, "public", "assets", "final"),
    os.path.join(ROOT, "public", "assets", "placeholder"),
]

# 页面横幅：文件名 -> (中文名, 主色, 副色)
BANNERS = {
    "bg_courier.webp":   ("驿传 · 在途运单",   (232, 238, 226), (74, 110, 92)),
    "bg_visitor.webp":   ("访客 · 四方来客",   (238, 232, 222), (120, 88, 62)),
    "bg_market.webp":    ("坊市 · 商情救急",   (230, 236, 240), (58, 96, 120)),
    "bg_herb_shop.webp": ("药圃 · 灵田药材",   (230, 240, 224), (66, 120, 74)),
    "bg_inventory.webp": ("货卷 · 成品发货",   (238, 234, 224), (120, 100, 60)),
    "bg_codex.webp":     ("丹方录 · 已发现",   (234, 230, 240), (96, 76, 130)),
    "bg_contacts.webp":  ("人脉 · 四方人物",   (238, 232, 232), (128, 76, 84)),
    "bg_karma.webp":     ("因果卷 · 五方势力", (232, 232, 238), (72, 76, 116)),
    "bg_reputation.webp":("声望榜 · 本地坊市", (238, 236, 226), (110, 104, 60)),
    "bg_relief.webp":    ("破产救济 · 四层",   (240, 232, 228), (132, 88, 68)),
    "bg_office.webp":    ("仙盟任职 · 三职",   (230, 238, 238), (56, 108, 112)),
}

# 运输方式图标：文件名 -> (字, 主色)
TRANSPORT = {
    "transport_paper.png": ("信", (74, 110, 92)),
    "transport_hire.png":  ("夫", (120, 88, 62)),
    "transport_beast.png": ("兽", (96, 76, 130)),
}


def font(size, bold=False):
    try:
        return ImageFont.truetype(FONT_BD if bold else FONT, size)
    except Exception:
        return ImageFont.load_default()


def banner(name, title, base, accent):
    w, h = 1280, 720
    im = Image.new("RGB", (w, h), base)
    d = ImageDraw.Draw(im)
    # 淡雅装饰：斜向细线 + 圆点，避免纯色显得廉价
    for x in range(-h, w, 46):
        d.line([(x, h), (x + h, 0)], fill=tuple(min(255, c + 10) for c in base), width=1)
    for r in (250, 320, 390):
        d.ellipse([w // 2 - r, 360 - r, w // 2 + r, 360 + r], outline=accent, width=1)
    for x, y in ((150, 150), (1130, 150), (150, 570), (1130, 570)):
        d.ellipse([x - 7, y - 7, x + 7, y + 7], fill=accent)
    # 中央文字：横幅被 cover 裁成约 120px 高时只显示中间区域
    f1, f2 = font(64, True), font(24)
    bb = d.textbbox((0, 0), title, font=f1)
    d.text(((w - (bb[2] - bb[0])) / 2, 330), title, font=f1, fill=accent)
    tip = "占位图 · 待替换精细图"
    bb2 = d.textbbox((0, 0), tip, font=f2)
    d.text(((w - (bb2[2] - bb2[0])) / 2, 410), tip, font=f2, fill=tuple(min(255, c + 40) for c in accent))
    return im


def assistant():
    w, h = 512, 640
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse([46, 60, 466, 480], fill=(246, 239, 217, 255), outline=(176, 139, 62, 255), width=6)
    # 简笔书童：发髻、脸、身子
    d.ellipse([196, 60, 316, 180], fill=(58, 47, 40, 255))
    d.ellipse([150, 150, 362, 362], fill=(244, 211, 174, 255), outline=(201, 165, 125, 255), width=4)
    d.arc([190, 230, 226, 270], 10, 170, fill=(43, 51, 48, 255), width=5)
    d.arc([286, 230, 322, 270], 10, 170, fill=(43, 51, 48, 255), width=5)
    d.arc([228, 280, 284, 310], 20, 160, fill=(163, 59, 50, 255), width=5)
    d.polygon([(256, 380), (150, 480), (362, 480)], fill=(47, 107, 99, 255), outline=(31, 74, 68, 255))
    f = font(34, True)
    bb = d.textbbox((0, 0), "阿墨", font=f)
    d.text(((w - (bb[2] - bb[0])) / 2, 540), "阿墨", font=f, fill=(58, 47, 40, 255))
    f2 = font(18)
    bb2 = d.textbbox((0, 0), "占位图 · 待替换", font=f2)
    d.text(((w - (bb2[2] - bb2[0])) / 2, 592), "占位图 · 待替换", font=f2, fill=(120, 100, 70, 255))
    return im


def transport_icon(ch, accent):
    w = h = 128
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse([6, 6, 122, 122], fill=(*accent, 235), outline=(255, 255, 255, 220), width=3)
    f = font(64, True)
    bb = d.textbbox((0, 0), ch, font=f)
    d.text(((w - (bb[2] - bb[0])) / 2, 28), ch, font=f, fill=(255, 255, 255, 255))
    return im


def save_all(name, img):
    # v2.26：bg_* 改 WebP（占位图是大色块，无损比 PNG 更小），其余仍 PNG
    for dr in DIRS:
        out = os.path.join(dr, name)
        if name.endswith(".webp"):
            img.save(out, "WEBP", lossless=True, method=6, quality=100)
        else:
            img.save(out)
    print("OK", name, img.size)


for n, (t, a, b) in BANNERS.items():
    save_all(n, banner(n, t, a, b))
save_all("portrait_assistant.png", assistant())
for n, (ch, c) in TRANSPORT.items():
    save_all(n, transport_icon(ch, c))
print("DONE: %d banners + 1 portrait + %d icons = %d files x %d dirs" %
      (len(BANNERS), len(TRANSPORT), len(BANNERS) + len(TRANSPORT) + 1, len(DIRS)))
