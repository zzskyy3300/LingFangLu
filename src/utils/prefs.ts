import { useSyncExternalStore } from 'react';

/**
 * v2.27：视觉开关（不写入核心存档，只存 localStorage）。
 * 用 useSyncExternalStore 而不是「App 里读一次」——
 * 设置页改了开关，场景层与纸纹层要立刻响应，不该等到切页才生效。
 */
export type PrefKey = 'sanxiu_motion' | 'sanxiu_paper' | 'sanxiu_anim' | 'sanxiu_dock';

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
