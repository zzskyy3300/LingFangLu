import type { GameState } from '../types/game';

/** 测试存档文件头 `_meta`，用于列表分页与结局标注 */
export interface TestSaveMeta {
  scenario?: string;
  scenarioName?: string;
  targetEnding?: string;
  targetEndingName?: string;
  phaseLabel?: string;
  month?: number;
  day?: number;
  gamePhase?: string;
  actualEnding?: string | null;
  stage?: number;
  merit?: number;
  karma?: number;
  evidence?: number;
  note?: string;
  savedAt?: string;
}

export interface TestSaveEntry {
  /** 相对存档根目录的路径，传给 load() */
  id: string;
  name: string;
  meta: TestSaveMeta;
}

export interface TestSaveListResult {
  dir: string;
  total: number;
  entries: TestSaveEntry[];
}

export interface TestSaveLoadResult {
  state: GameState;
  meta: TestSaveMeta;
}

/** Electron preload 暴露的只读桥；浏览器环境下为空 */
export interface TestSavesBridge {
  list(): Promise<TestSaveListResult>;
  load(file: string): Promise<TestSaveLoadResult>;
  pickDir(): Promise<string | null>;
  getDir(): Promise<string>;
}

declare global {
  interface Window {
    testSaves?: TestSavesBridge;
  }
}

export function testSavesBridge(): TestSavesBridge | null {
  const bridge = typeof window !== 'undefined' ? window.testSaves : undefined;
  return bridge && typeof bridge.list === 'function' && typeof bridge.load === 'function'
    ? bridge
    : null;
}

/** 解析 `{ _meta, state }` 或裸 GameState，浏览器文件选择兜底用 */
export function parseTestSave(text: string, id: string): TestSaveLoadResult {
  const json = JSON.parse(text) as { _meta?: TestSaveMeta; state?: GameState } | GameState;
  const wrapped = json as { _meta?: TestSaveMeta; state?: GameState };
  const state = (wrapped.state ?? json) as GameState;
  if (!state || typeof state.month !== 'number' || !state.resources) {
    throw new Error(`${id} 不是有效的测试存档`);
  }
  return { state, meta: wrapped._meta ?? {} };
}
