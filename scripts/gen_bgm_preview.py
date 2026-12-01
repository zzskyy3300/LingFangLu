# -*- coding: utf-8 -*-
"""生成《散修灵坊录》v2.14 音频试听页（自包含 HTML，音频 base64 内嵌）。
含 3 段背景音乐 + 5 个效果音。"""
import os
import base64

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUD = os.path.join(ROOT, "public", "assets", "audio")
OUT = os.path.join(ROOT, "docs", "v2.14_背景音乐与效果音试听.html")

BGM = [
    dict(file="bgm_title.mp3", title="首页 · 轻快开场", tag="启动画面 / 标题菜单",
         tone="古风 · 轻快", tempo="90 秒",
         desc="v2.18 替换：轻快开场。用于启动主题图与标题菜单，进入游戏时延续不中断。"),
    dict(file="bgm_game.mp3", title="坊间 · 古风游戏", tag="游戏内通用页面",
         tone="古风 · 市井", tempo="90 秒",
         desc="v2.18 替换：古风游戏背景音乐。用于账房/坊市/驿传等大部分游戏内页面。"),
    dict(file="bgm_xuanpu.mp3", title="玄圃 · 仙侠空灵", tag="玄圃玉小世界组内页面",
         tone="仙侠 · 空灵", tempo="90 秒",
         desc="v2.18 替换：仙侠空灵。用于玄圃玉小世界组内页面。"),
]

SFX = [
    dict(file="sfx_click.wav", title="按钮点击", desc="轻脆短促的双击音，全局按钮交互。"),
    dict(file="sfx_brew.wav", title="开炉炼丹", desc="低频炉火 + 气声，开炉时触发。"),
    dict(file="sfx_harvest.wav", title="采收药草", desc="古筝上扬音，药圃采收时触发。"),
    dict(file="sfx_settle.wav", title="事件结算", desc="三音古筝和声，结算/查账弹窗出现时触发。"),
    dict(file="sfx_arrive.wav", title="运单抵达", desc="竹笛双音，运单抵达弹窗出现时触发。"),
]

CARD = """
<div class="card">
  <div class="card-head">
    <span class="idx {small}">{idx}</span>
    <div>
      <div class="name">{title}</div>
      <div class="tag">{tag}</div>
    </div>
  </div>
  <div class="meta">{meta}</div>
  <p class="desc">{desc}</p>
  <audio controls loop preload="metadata" src="{src}"></audio>
</div>
"""


def render(item, idx, small=False, is_bgm=True):
    data = base64.b64encode(open(os.path.join(AUD, item["file"]), "rb").read()).decode("ascii")
    mime = "audio/mpeg" if item["file"].lower().endswith(".mp3") else "audio/wav"
    uri = f"data:{mime};base64," + data
    if is_bgm:
        meta = ('<span>曲风 ' + item["tone"] + '</span><span class="dot">·</span>'
                '<span>' + item["tempo"] + '</span><span class="dot">·</span><span>循环播放</span>')
    else:
        meta = '<span>效果音</span><span class="dot">·</span><span>单次播放</span>'
    return CARD.format(idx=idx, small=("small" if small else ""), title=item["title"],
                       tag=item.get("tag", ""), meta=meta, desc=item["desc"], src=uri)


bgm_cards = "\n".join(render(t, i) for i, t in enumerate(BGM, 1))
sfx_cards = "\n".join(render(t, i, small=True, is_bgm=False) for i, t in enumerate(SFX, 1))

html = """<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>散修灵坊录 · v2.14 音频试听</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0; padding: 28px 20px 48px;
    background: #f5f0e4;
    background-image: radial-gradient(#e6dcc4 1px, transparent 1px);
    background-size: 22px 22px;
    color: #26362f;
    font-family: "Microsoft YaHei", "PingFang SC", sans-serif;
  }
  .wrap { max-width: 760px; margin: 0 auto; }
  h1 {
    font-family: STXINGKA, "Microsoft YaHei", serif;
    font-size: 32px; color: #335448; margin: 0 0 6px;
    letter-spacing: 2px;
  }
  .sub { color: #7c6b4f; font-size: 13px; margin-bottom: 8px; }
  h2 {
    font-size: 17px; color: #4a7c6f; margin: 26px 0 12px;
    padding-left: 10px; border-left: 4px solid #b8943f;
  }
  .card {
    background: #fffdf7; border: 1px solid #d9cba9;
    border-radius: 8px; padding: 16px 20px; margin-bottom: 14px;
    box-shadow: 0 2px 10px rgba(90, 70, 30, .07);
  }
  .card-head { display: flex; align-items: center; gap: 12px; }
  .idx {
    width: 34px; height: 34px; flex: 0 0 34px;
    border-radius: 50%; background: #4a7c6f; color: #fff;
    display: flex; align-items: center; justify-content: center;
    font-size: 15px; font-weight: 700;
  }
  .idx.small { background: #b8943f; width: 28px; height: 28px; flex-basis: 28px; font-size: 13px; }
  .name { font-size: 17px; font-weight: 700; color: #2c473d; }
  .tag {
    display: inline-block; margin-top: 3px; font-size: 12px;
    color: #a1741f; background: #fbf1d8; border: 1px solid #e8d49d;
    padding: 1px 8px; border-radius: 10px;
  }
  .tag:empty { display: none; }
  .meta { font-size: 12px; color: #8a7a5c; margin: 10px 0 6px; }
  .dot { margin: 0 8px; color: #c3b495; }
  .desc { font-size: 13px; line-height: 1.7; color: #4b5b52; margin: 0 0 12px; }
  audio { width: 100%; height: 40px; }
  .note {
    margin-top: 22px; padding: 14px 18px; border-left: 4px solid #b8943f;
    background: #fbf6e8; font-size: 12px; line-height: 1.8; color: #6d6047;
  }
</style>
</head>
<body>
<div class="wrap">
  <h1>散修灵坊录 · 音频试听</h1>
  <div class="sub">v2.18 · 3 段背景音乐（90 秒 MP3）+ 5 个效果音 · 点击播放键逐段试听</div>

  <h2>一、背景音乐</h2>
  __BGM__

  <h2>二、效果音</h2>
  __SFX__

  <div class="note">
    BGM 为外部生成的 90 秒 MP3（320 kbps / 48 kHz / 联合立体声），效果音仍为程序合成 WAV。
    游戏内按场景自动切换：启动/标题 → 轻快开场；进入游戏后 → 古风游戏；切到玄圃玉小世界组内页面 → 仙侠空灵。
    首页曲在进入游戏时延续播放、不中断。
  </div>
</div>
</body>
</html>
""".replace("__BGM__", bgm_cards).replace("__SFX__", sfx_cards)

open(OUT, "w", encoding="utf-8").write(html)
print("wrote", OUT, "size", os.path.getsize(OUT), "bytes")
