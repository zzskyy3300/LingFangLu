/**
 * v2.38 V38-11~16：游戏存档桥的渲染侧薄封装。
 *
 * 设计要点：
 * - Electron 内（打包/electron .）window.gameSaves 存在 → 走 exe 同级 sav/ 的加密文件；
 * - 浏览器预览（npm run dev / file:// 直开无桥）→ available()=false，state.ts 回退 localStorage；
 * - 读写是同步 IPC（sendSync），保持 saveGameToSlot/listSlots/loadGameFromSlot 的同步签名不变；
 * - 任何异常都吞掉并回退，绝不因存档桥故障让游戏崩溃。
 */

type SaveResult = { ok: boolean; text?: string; error?: string };
type WriteResult = { ok: boolean; error?: string };

interface GameSavesBridge {
  dir(): string;
  openFolder(): { ok: boolean; dir: string };
  readSlot(n: number): SaveResult;
  writeSlot(n: number, text: string): WriteResult;
  readEnding(n: number): SaveResult;
  writeEnding(n: number, text: string): WriteResult;
  lastSlot(): { ok: boolean; slot: number };
  setLastSlot(n: number): WriteResult;
  existsAny(): boolean;
  migrate(payload: unknown): { ok: boolean; written: number; error?: string };
}

declare global {
  interface Window { gameSaves?: GameSavesBridge; }
}

function bridge(): GameSavesBridge | null {
  try { return (typeof window !== 'undefined' && window.gameSaves) || null; }
  catch { return null; }
}

/** 是否运行在有存档桥的 Electron 环境 */
export function saveAvailable(): boolean { return !!bridge(); }

/** 存档目录绝对路径（浏览器下返回空串） */
export function saveDir(): string {
  const b = bridge();
  if (!b) return '';
  try { return b.dir(); } catch { return ''; }
}

/** 打开存档文件夹（仅 Electron） */
export function openSaveFolder(): void {
  const b = bridge();
  if (!b) return;
  try { b.openFolder(); } catch { /* 忽略 */ }
}

/** 读进度槽；返回 null 表示空槽/损坏/无桥 */
export function readSlot(n: number): string | null {
  const b = bridge();
  if (!b) return null;
  try { const r = b.readSlot(n); return r && r.ok ? (r.text ?? null) : null; }
  catch { return null; }
}

/** 写进度槽；返回是否成功 */
export function writeSlot(n: number, text: string): boolean {
  const b = bridge();
  if (!b) return false;
  try { return !!b.writeSlot(n, text)?.ok; } catch { return false; }
}

export function readEnding(n: number): string | null {
  const b = bridge();
  if (!b) return null;
  try { const r = b.readEnding(n); return r && r.ok ? (r.text ?? null) : null; }
  catch { return null; }
}

export function writeEnding(n: number, text: string): boolean {
  const b = bridge();
  if (!b) return false;
  try { return !!b.writeEnding(n, text)?.ok; } catch { return false; }
}

export function fileLastSlot(): number {
  const b = bridge();
  if (!b) return 1;
  try { const r = b.lastSlot(); return r && r.ok ? r.slot : 1; } catch { return 1; }
}

export function setFileLastSlot(n: number): void {
  const b = bridge();
  if (!b) return;
  try { b.setLastSlot(n); } catch { /* 忽略 */ }
}

/** sav/ 中是否已有任一固定存档文件（决定是否跳过迁移） */
export function hasAnySaveFile(): boolean {
  const b = bridge();
  if (!b) return false;
  try { return !!b.existsAny(); } catch { return false; }
}

/** 一次性迁移：把 localStorage 旧档写入文件（只写不存在的），返回写入数量 */
export function migrateToFiles(payload: {
  slots: Record<number, string | null>;
  endings: Record<number, string | null>;
  lastSlot: number;
}): number {
  const b = bridge();
  if (!b) return 0;
  try { const r = b.migrate(payload); return r && r.ok ? r.written : 0; }
  catch { return 0; }
}
