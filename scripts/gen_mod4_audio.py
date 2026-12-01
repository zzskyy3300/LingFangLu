# -*- coding: utf-8 -*-
"""《散修灵坊录》v2.14 CR-10：用 Python 程序合成古风背景音乐与效果音。

使用 ComfyUI 内置 Python（含 numpy）；仅用标准库 wave 写 16-bit PCM WAV。
生成到 public/assets/audio/：
  BGM: bgm_title.wav（首页/菜单，连续不中断）
       bgm_game.wav（游戏内通用页面）
       bgm_xuanpu.wav（玄圃玉小世界组内页面）
  SFX: click / brew / harvest / settle / arrive

注意：v2.18 起游戏内 BGM 已替换为外部生成的 90 秒 MP3（bgm_title.mp3 /
bgm_xuanpu.mp3 / bgm_game.mp3），本脚本的 BGM 部分仅保留为旧版参考；
重新运行本脚本只会重新生成不再被引用的 WAV 文件，效果音部分仍在使用。
"""
import os
import math
import wave
import struct
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUD = os.path.join(ROOT, "public", "assets", "audio")
SR = 22050  # 低采样率减小体积


def env(n, attack=0.06, release=0.3):
    """ADSR 简化包络"""
    a = int(SR * attack)
    r = int(SR * release)
    e = np.ones(n, dtype=np.float32)
    if a > 0:
        e[:a] = np.linspace(0, 1, a)
    if r > 0:
        e[-r:] = np.linspace(1, 0, r)
    return e


def tone(freq, dur, wave_type="sine", vol=0.5):
    """单个音符：正弦/古筝式泛音"""
    n = int(SR * dur)
    t = np.arange(n, dtype=np.float32) / SR
    if wave_type == "guzheng":
        # 基频 + 泛音，快速起音缓慢衰减，模拟古筝
        x = np.sin(2 * math.pi * freq * t)
        x += 0.4 * np.sin(2 * math.pi * freq * 2 * t) * np.exp(-3 * t)
        x += 0.2 * np.sin(2 * math.pi * freq * 3 * t) * np.exp(-5 * t)
        x *= np.exp(-1.6 * t)
    elif wave_type == "flute":
        # 笛：基频 + 轻微颤音
        vib = 1 + 0.006 * np.sin(2 * math.pi * 5 * t)
        x = np.sin(2 * math.pi * freq * vib * t)
        x += 0.15 * np.sin(2 * math.pi * freq * 2 * vib * t)
    elif wave_type == "bell":
        # 编钟：非谐波金属泛音，清越庄严、余音袅袅
        x = (np.sin(2 * math.pi * freq * t)
             + 0.5 * np.sin(2 * math.pi * 2.76 * freq * t)
             + 0.35 * np.sin(2 * math.pi * 5.4 * freq * t)
             + 0.2 * np.sin(2 * math.pi * 8.9 * freq * t))
        x *= np.exp(-1.3 * t)
    else:
        x = np.sin(2 * math.pi * freq * t)
    return (x * env(n, 0.02, min(0.25, dur * 0.4)) * vol).astype(np.float32)


def silence(dur):
    return np.zeros(int(SR * dur), dtype=np.float32)


def mix_append(buf, piece, at):
    i = int(at * SR)
    j = min(len(buf), i + len(piece))
    if i < len(buf):
        buf[i:j] += piece[:j - i]


def pentatonic(scale_root=261.63):
    """五声音阶：宫商角徵羽（C D E G A）两个八度"""
    ratios = [1, 9/8, 5/4, 3/2, 5/3, 2, 9/4, 5/2, 3, 10/3]
    return [scale_root * r for r in ratios]


def make_bgm(name, root, pattern, tempo=72, wave="guzheng", duration=24.0, pad=True, pad_vol=0.12):
    """生成循环 BGM。pattern: 每拍的音级索引（None=休止）"""
    buf = np.zeros(int(SR * duration), dtype=np.float32)
    notes = pentatonic(root)
    beat = 60.0 / tempo
    bar = beat * 4
    pos = 0.0
    while pos + beat < duration:
        for k, idx in enumerate(pattern):
            if idx is not None and pos < duration - 1:
                f = notes[idx % len(notes)]
                dur = min(beat * 1.7, duration - pos)
                piece = tone(f, dur, wave, vol=0.34)
                mix_append(buf, piece, pos)
            pos += beat
    # 低音铺底（每小节一个根音长音）
    if pad:
        p = 0.0
        while p < duration - 2:
            f = pentatonic(root)[0] / 2
            piece = tone(f, min(bar * 1.9, duration - p), "sine", vol=pad_vol)
            mix_append(buf, piece, p)
            p += bar
    # 全局淡入淡出，归一
    n = len(buf)
    fi = int(SR * 1.2)
    fo = int(SR * 1.5)
    fade = np.ones(n, dtype=np.float32)
    fade[:fi] = np.linspace(0, 1, fi)
    fade[-fo:] = np.linspace(1, 0, fo)
    buf *= fade
    peak = np.max(np.abs(buf)) or 1.0
    buf = buf / peak * 0.72
    write_wav(name, buf)


def write_wav(name, data):
    path = os.path.join(AUD, name)
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        frames = b"".join(struct.pack("<h", int(max(-1, min(1, s)) * 32767)) for s in data)
        w.writeframes(frames)
    print(f"wrote {name} ({len(data)/SR:.1f}s)")


def make_sfx(name, fn, dur):
    data = fn()
    # 归一
    peak = np.max(np.abs(data)) or 1.0
    data = data / peak * 0.8
    write_wav(name, data)


def sfx_click():
    out = np.zeros(int(SR * 0.1), dtype=np.float32)
    mix_append(out, tone(880, 0.08, "sine", 0.9), 0)
    mix_append(out, tone(1320, 0.05, "sine", 0.4), 0)
    return out


def sfx_brew():
    n = int(SR * 0.9)
    t = np.arange(n, dtype=np.float32) / SR
    x = np.sin(2 * math.pi * 220 * t) * env(n, 0.05, 0.7)
    x += 0.5 * np.sin(2 * math.pi * 330 * t) * env(n, 0.1, 0.6)
    x += 0.3 * np.random.default_rng(7).normal(0, 1, n) * np.exp(-4 * t)
    return x.astype(np.float32)


def sfx_harvest():
    x = tone(523.25, 0.35, "guzheng", 1.0)
    y = tone(783.99, 0.3, "sine", 0.6)
    n = max(len(x), len(y))
    out = np.zeros(n, dtype=np.float32)
    out[:len(x)] += x
    out[:len(y)] += y
    return out


def sfx_settle():
    notes = pentatonic(261.63)
    out = np.zeros(int(SR * 1.1), dtype=np.float32)
    for i, k in enumerate([0, 2, 4]):
        mix_append(out, tone(notes[k], 0.9, "guzheng", 0.5), i * 0.06)
    return out


def sfx_arrive():
    # v2.14 修订：运单抵达改用编钟（原竹笛双音）
    out = np.zeros(int(SR * 1.3), dtype=np.float32)
    mix_append(out, tone(659.25, 1.2, "bell", 0.8), 0)
    mix_append(out, tone(987.77, 0.9, "bell", 0.45), 0.2)
    return out


def main():
    os.makedirs(AUD, exist_ok=True)
    # BGM-A：标题/首页，舒缓宫调
    make_bgm("bgm_title.wav", 261.63, [0, 2, 4, 2, 3, 2, 1, 0, None, 2, 4, 5, 4, 2, 1, 0], tempo=66, wave="guzheng", duration=24)
    # BGM-B：游戏内通用，稍明快徵调
    make_bgm("bgm_game.wav", 293.66, [0, 3, 4, 3, 2, 1, 0, 2, 3, 4, 5, 4, 3, 2, 1, 0], tempo=80, wave="guzheng", duration=24)
    # BGM-B1：玄圃玉小世界，明亮宫调古筝（v2.14 修订：原羽调笛偏阴森，改为舒展祥和）
    make_bgm("bgm_xuanpu.wav", 261.63, [0, 2, 4, 5, 4, 2, 1, 0, 2, 4, 5, 7, 5, 4, 2, 0], tempo=66, wave="guzheng", duration=24, pad_vol=0.08)
    # 效果音
    make_sfx("sfx_click.wav", sfx_click, 0.1)
    make_sfx("sfx_brew.wav", sfx_brew, 0.9)
    make_sfx("sfx_harvest.wav", sfx_harvest, 0.4)
    make_sfx("sfx_settle.wav", sfx_settle, 1.1)
    make_sfx("sfx_arrive.wav", sfx_arrive, 0.8)
    print("AUDIO DONE")


if __name__ == "__main__":
    main()
