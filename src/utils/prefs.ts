import { useSyncExternalStore } from 'react';

/**
 * v2.27：视觉开关（不写入核心存档，只存 localStorage）。
 * 用 useSyncExternalStore 而不是「App 里读一次」——
 * 设置页改了开关，场景层与纸纹层要立刻响应，不该等到切页才生效。
 */
export type PrefKey = 'sanxiu_motion' | 'sanxiu_paper' | 'sanxiu_anim' | 'sanxiu_dock' | 'sanxiu_notice' | 'sanxiu_opening_anim';

const listeners = new Set<() => void>();
const cache = new Map<string, boolean>();

function readFromStorage(key: string): boolean {
  try {
    return localStorage.getItem(key) !== 'off';
  } catch {
    return true;
  }
}

export function getPref(key: PrefKey): boolean {
  if (!cache.has(key)) cache.set(key, readFromStorage(key));
  return cache.get(key)!;
}

export function setPref(key: PrefKey, value: boolean): void {
  cache.set(key, value);
  try {
    localStorage.setItem(key, value ? 'on' : 'off');
  } catch {
    /* 隐私模式下写入失败，本次会话内仍生效 */
  }
  listeners.forEach(fn => fn());
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function usePref(key: PrefKey): boolean {
  return useSyncExternalStore(subscribe, () => getPref(key), () => true);
}

/**
 * v2.32 V32-20：七类界面动效统一读这一个开关（sanxiu_anim）。
 * - 资源弹跳 / 开炉光效 / 运单移动 / 阿墨表情 / 坊内视图 / 事件图标 / 月末场景
 * 关闭时只停动画 class，数字、文字、明细、按钮一律保留。
 * 非 React 上下文（如引擎层或脚本）用 animOn()，组件层用 useAnim()。
 */
export function animOn(): boolean {
  return getPref('sanxiu_anim');
}

/** v2.32 V32-20：React 订阅版，设置页改开关即时生效 */
export function useAnim(): boolean {
  return usePref('sanxiu_anim');
}

/**
 * v2.38 V38-10：开炉演出展示开关（默认 on，读法沿用 !== 'off'）。
 * 独立于 sanxiu_anim：只决定炉上开炉演出是否播，不动弹窗内 reveal-* 动画。
 * 全局动效关闭 / 窄窗 / reduced-motion 时仍由 animOn() 与 CSS 降级优先跳过。
 */
export function useOpeningAnim(): boolean {
  return usePref('sanxiu_opening_anim');
}
export function openingAnimOn(): boolean {
  return getPref('sanxiu_opening_anim');
}
