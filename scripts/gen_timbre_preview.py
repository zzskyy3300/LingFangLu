# -*- coding: utf-8 -*-
"""音色对比试听页：同一段宫调五声旋律，用 9 种程序合成音色分别演奏。
自包含 HTML，音频 base64 内嵌。用 ComfyUI 内置 python（含 numpy）运行。"""
import os
import io
import math
import wave
import base64
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "docs", "v2.14_音色对比试听.html")
SR = 22050
RATIOS = [1, 9/8, 5/4, 3/2, 5/3, 2, 9/4, 5/2, 3, 10/3]
ROOT_HZ = 261.63


def note(freq, dur, kind):
    n = int(SR * dur)
    t = np.arange(n, dtype=np.float32) / SR
    f = 2 * math.pi * freq
    if kind == "guzheng":
        x = np.sin(f*t) + 0.4*np.sin(2*f*t)*np.exp(-3*t) + 0.2*np.sin(3*f*t)*np.exp(-5*t)
        x *= np.exp(-1.6*t)
    elif kind == "flute":
        vib = 1 + 0.006*np.sin(2*math.pi*5*t)
        x = np.sin(f*vib*t) + 0.15*np.sin(2*f*vib*t)
    elif kind == "guqin":          # 古琴：低沉浑厚，余韵长
        x = np.sin(f*t) + 0.25*np.sin(2*f*t)*np.exp(-1.5*t) + 0.12*np.sin(3*f*t)*np.exp(-2*t)
        x *= np.exp(-0.9*t)
    elif kind == "pipa":           # 琵琶：明亮颗粒，起音快、衰减快
        x = (np.sin(f*t) + 0.6*np.sin(2*f*t)*np.exp(-6*t)
             + 0.35*np.sin(3*f*t)*np.exp(-9*t) + 0.2*np.sin(4*f*t)*np.exp(-12*t))
        x *= np.exp(-3.5*t)
    elif kind == "xiao":           # 洞箫：柔和气声，幽远
        vib = 1 + 0.004*np.sin(2*math.pi*4*t)
        x = np.sin(f*vib*t) + 0.08*np.sin(2*f*vib*t)
        x += 0.05*np.random.default_rng(3).normal(0, 1, n) * np.exp(-1*t)
        x *= np.exp(-0.8*t)
    elif kind == "sheng":          # 笙：簧片和声，绵长
        x = np.sin(f*t) + 0.5*np.sin(2*f*t) + 0.3*np.sin(3*f*t) + 0.18*np.sin(4*f*t)
        x *= np.exp(-0.6*t)
    elif kind == "bell":           # 编钟：非谐波金属泛音，清越
        x = (np.sin(f*t) + 0.5*np.sin(2.76*f*t)
             + 0.35*np.sin(5.4*f*t) + 0.2*np.sin(8.9*f*t))
        x *= np.exp(-1.3*t)
    elif kind == "erhu":           # 二胡：拉弦连绵，颤音
        vib = 1 + 0.012*np.sin(2*math.pi*6*t)
        x = np.sin(f*vib*t) + 0.3*np.sin(2*f*vib*t) + 0.15*np.sin(3*f*vib*t)
        x *= (1 - np.exp(-25*t)) * np.exp(-0.5*t)
    else:                          # sine 基准
        x = np.sin(f*t)
    a = int(SR*0.02)
    r = min(int(SR*0.25), n//3)
    e = np.ones(n, dtype=np.float32)
    if a > 0: e[:a] = np.linspace(0, 1, a)
    if r > 0: e[-r:] = np.linspace(1, 0, r)
    x = x * e
    peak = np.max(np.abs(x)) or 1.0
    return (x / peak * 0.8).astype(np.float32)


def render_clip(kind):
    pattern = [0, 2, 4, 5, 4, 2, 1, 0, 2, 4, 5, 7, 5, 4, 2, 0]
    beat = 0.5
    buf = np.zeros(int(SR*(len(pattern)*beat + 1.0)), dtype=np.float32)
    for i, idx in enumerate(pattern):
        f = ROOT_HZ * RATIOS[idx % len(RATIOS)]
        piece = note(f, beat*1.6, kind)
        at = int(i*beat*SR)
        buf[at:at+len(piece)] += piece
    peak = np.max(np.abs(buf)) or 1.0
    buf = buf/peak*0.8
    out = io.BytesIO()
    pcm16 = np.clip(buf, -1, 1)
    pcm16 = (pcm16 * 32767).astype("<i2")
    with wave.open(out, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(pcm16.tobytes())
    return "data:audio/wav;base64," + base64.b64encode(out.getvalue()).decode("ascii")


TIMBRES = [
    ("guzheng", "古筝", "基频+泛音，起音快、余韵衰减。当前三段 BGM 的主音色。", "明亮清越"),
    ("flute",   "竹笛", "基频+轻颤音，气息感。玄圃原版用的就是它（羽调时偏阴森）。", "悠远空灵"),
    ("guqin",   "古琴", "泛音内敛、余韵绵长，音区低沉厚重。", "沉静古朴"),
    ("pipa",    "琵琶", "颗粒感强、起音利落、衰减快，有“大珠小珠落玉盘”的质感。", "明快跳跃"),
    ("xiao",    "洞箫", "柔和气声+低颤音，音量小、语气轻。比竹笛更温润。", "温润幽远"),
    ("sheng",   "笙",   "簧片和声，多音叠加绵长，带一点庄重喜庆感。", "绵长和煦"),
    ("bell",    "编钟", "非谐波金属泛音，清越庄严，余音袅袅。", "清越庄严"),
    ("erhu",    "二胡", "拉弦连绵+颤音，起音柔和，最接近人声的诉说感。", "婉转如诉"),
    ("sine",    "正弦", "纯音无泛音，最干净的基准音，适合做铺底。", "纯净平淡"),
]

cards = []
for i, (key, name, desc, mood) in enumerate(TIMBRES, 1):
    cards.append(f"""
<div class="card">
  <div class="card-head"><span class="idx">{i}</span><div>
    <div class="name">{name}</div><div class="tag">{mood}</div>
  </div></div>
  <p class="desc">{desc}</p>
  <audio controls loop preload="metadata" src="{render_clip(key)}"></audio>
</div>""")

html = """<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8">
<title>散修灵坊录 · 音色对比试听</title>
<style>
  * { box-sizing: border-box; }
  body { margin:0; padding:28px 20px 48px; background:#f5f0e4;
    background-image:radial-gradient(#e6dcc4 1px, transparent 1px); background-size:22px 22px;
    color:#26362f; font-family:"Microsoft YaHei","PingFang SC",sans-serif; }
  .wrap { max-width:760px; margin:0 auto; }
  h1 { font-family:STXINGKA,"Microsoft YaHei",serif; font-size:32px; color:#335448; margin:0 0 6px; letter-spacing:2px; }
  .sub { color:#7c6b4f; font-size:13px; margin-bottom:20px; }
  .card { background:#fffdf7; border:1px solid #d9cba9; border-radius:8px;
    padding:16px 20px; margin-bottom:14px; box-shadow:0 2px 10px rgba(90,70,30,.07); }
  .card-head { display:flex; align-items:center; gap:12px; }
  .idx { width:32px; height:32px; flex:0 0 32px; border-radius:50%; background:#4a7c6f; color:#fff;
    display:flex; align-items:center; justify-content:center; font-size:14px; font-weight:700; }
  .name { font-size:17px; font-weight:700; color:#2c473d; }
  .tag { display:inline-block; margin-top:3px; font-size:12px; color:#a1741f;
    background:#fbf1d8; border:1px solid #e8d49d; padding:1px 8px; border-radius:10px; }
  .desc { font-size:13px; line-height:1.7; color:#4b5b52; margin:10px 0 12px; }
  audio { width:100%; height:40px; }
  .note { margin-top:22px; padding:14px 18px; border-left:4px solid #b8943f;
    background:#fbf6e8; font-size:12px; line-height:1.8; color:#6d6047; }
</style></head><body>
<div class="wrap">
  <h1>散修灵坊录 · 音色对比试听</h1>
  <div class="sub">9 种程序合成音色 · 同一段宫调五声旋律 · 点击播放键对比</div>
  __CARDS__
  <div class="note">
    这些都是用数学波形模拟的“类音色”，不是真实乐器采样，听感会比真乐器简单。
    但不同音色的明暗、起音、余韵差异很明显：想更明亮可选古筝/琵琶/编钟，想更温润安静可选洞箫/古琴，想绵长和声可选笙，想接近人声诉说感可选二胡。
    听中意哪个（或哪几个组合），告诉我音色名 + 想用在/BGM 哪一段，我改合成参数重做。
  </div>
</div></body></html>
""".replace("__CARDS__", "\n".join(cards))

open(OUT, "w", encoding="utf-8").write(html)
print("wrote", OUT, "size", os.path.getsize(OUT), "bytes")
