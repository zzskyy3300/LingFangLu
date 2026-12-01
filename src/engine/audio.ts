/* v2.14 CR-10 背景音乐与效果音管理（原生 Audio，无外部依赖）。
 * v2.18：BGM 由外部生成的 90 秒 MP3 替换原 24 秒程序合成 WAV。
 *
 * BGM 分段：
 *   title  —— splash + 标题菜单（bgm_title.mp3），两场景间不中断
 *   xuanpu —— 玄圃玉小世界组内页面（bgm_xuanpu.mp3）
 *   game   —— 其他游戏内页面（bgm_game.mp3）
 * 效果音：click / brew / harvest / settle / arrive（仍为 WAV）
 * 开关存 localStorage：sanxiu_bgm / sanxiu_sfx（'on'/'off'）
 */
export type BgmScene = 'title' | 'xuanpu' | 'game';
export type Sfx = 'click' | 'brew' | 'harvest' | 'settle' | 'arrive';

const BASE = `${import.meta.env.BASE_URL}assets/audio/`;
const BGM_SRC: Record<BgmScene, string> = {
  title: 'bgm_title.mp3',
  xuanpu: 'bgm_xuanpu.mp3',
  game: 'bgm_game.mp3',
};
const SFX_SRC: Record<Sfx, string> = {
  click: 'sfx_click.wav',
  brew: 'sfx_brew.wav',
  harvest: 'sfx_harvest.wav',
  settle: 'sfx_settle.wav',
  arrive: 'sfx_arrive.wav',
};

let bgmEnabled = true;
let sfxEnabled = true;
let currentScene: BgmScene | null = null;
const bgmAudios: Partial<Record<BgmScene, HTMLAudioElement>> = {};
const sfxCache: Partial<Record<Sfx, HTMLAudioElement>> = {};

function readPref(key: string, fallback: boolean): boolean {
  try { return localStorage.getItem(key) !== 'off'; } catch { return fallback; }
}

export function initAudio(): void {
  bgmEnabled = readPref('sanxiu_bgm', true);
  sfxEnabled = readPref('sanxiu_sfx', true);
  for (const k of Object.keys(BGM_SRC) as BgmScene[]) {
    if (!bgmAudios[k]) {
      const a = new Audio(BASE + BGM_SRC[k]);
      a.loop = true;
      a.volume = 0.45;
      bgmAudios[k] = a;
    }
  }
}

export function setBgmEnabled(on: boolean): void {
  bgmEnabled = on;
  try { localStorage.setItem('sanxiu_bgm', on ? 'on' : 'off'); } catch { /* 忽略 */ }
  if (!on) stopBgm();
  else if (currentScene) playBgm(currentScene, true);
}

export function setSfxEnabled(on: boolean): void {
  sfxEnabled = on;
  try { localStorage.setItem('sanxiu_sfx', on ? 'on' : 'off'); } catch { /* 忽略 */ }
}

export function getBgmEnabled(): boolean { return bgmEnabled; }
export function getSfxEnabled(): boolean { return sfxEnabled; }

/** 切换 BGM。同一场景重复调用不重启（保证 splash→title 音乐不中断）。 */
export function playBgm(scene: BgmScene, force = false): void {
  if (!bgmEnabled) return;
  if (currentScene === scene && !force) {
    const a = bgmAudios[scene];
    if (a && a.paused) { void a.play().catch(() => {}); }
    return;
  }
  // 停止其他场景
  for (const k of Object.keys(bgmAudios) as BgmScene[]) {
    if (k !== scene) {
      const other = bgmAudios[k];
      if (other) { other.pause(); other.currentTime = 0; }
    }
  }
  currentScene = scene;
  const a = bgmAudios[scene];
  if (a) { void a.play().catch(() => {}); }
}

export function stopBgm(): void {
  for (const a of Object.values(bgmAudios)) {
    if (a) { a.pause(); a.currentTime = 0; }
  }
}

export function playSfx(name: Sfx): void {
  if (!sfxEnabled) return;
  let a = sfxCache[name];
  if (!a) {
    a = new Audio(BASE + SFX_SRC[name]);
    a.volume = 0.5;
    sfxCache[name] = a;
  }
  // 重置以便连续触发
  a.currentTime = 0;
  void a.play().catch(() => {});
}

/** v2.23 CR-01：等待单个音频进入可播放态；失败也按“已处理”放行，不阻塞首屏。 */
function waitAudioReady(a: HTMLAudioElement): Promise<void> {
  if (a.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) return Promise.resolve();
  return new Promise<void>(resolve => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      a.removeEventListener('canplaythrough', finish);
      a.removeEventListener('loadeddata', finish);
      a.removeEventListener('error', finish);
      resolve();
    };
    a.addEventListener('canplaythrough', finish);
    a.addEventListener('loadeddata', finish);
    a.addEventListener('error', finish);
    // 尚未开始加载时主动触发；已在播放的 BGM 不重复 load，避免中断
    if (a.paused && a.networkState === HTMLMediaElement.NETWORK_IDLE) {
      a.preload = 'auto';
      a.load();
    }
  });
}

/** v2.23 CR-01：首屏所需的 3 段 BGM + 5 段 SFX 全部处理完后 resolve。 */
export function preloadBootAudio(): Promise<void> {
  initAudio();
  const tasks: Promise<void>[] = [];
  for (const k of Object.keys(BGM_SRC) as BgmScene[]) {
    const a = bgmAudios[k];
    if (a) tasks.push(waitAudioReady(a));
  }
  for (const k of Object.keys(SFX_SRC) as Sfx[]) {
    if (!sfxCache[k]) {
      const a = new Audio(BASE + SFX_SRC[k]);
      a.volume = 0.5;
      sfxCache[k] = a;
    }
    const a = sfxCache[k]!;
    tasks.push(waitAudioReady(a));
  }
  return Promise.all(tasks).then(() => undefined);
}
