import type { GameState, VoidAscendDef, VoidMemoryDef } from '../types/game';
import { VOID } from './data';

/**
 * v2.38 V38-01/02/03：灵墟香火回收三件套的纯函数层。
 * 数值一律来自 src/data/void.json（VOID），本文件不写死任何价格。
 * 注意：本文件不 import state.ts，避免 state ↔ void 循环依赖；
 * 许愿池等级在此处复制一份只读实现，与 state.getWellLevel 同源同逻辑。
 */

/** V38-01：席位是否在席（上月规费是否缴足） */
export function seatActive(state: GameState): boolean {
  return state.flags?.guildSeatActive === true;
}

/** V38-01：按幕取仙盟常例月费；第三幕之前为 0 */
export function guildDues(act: number): number {
  const n = Number(VOID.guildDues[String(act)] ?? 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** V38-01：席位带来的榜文上限加成（在席才有） */
export function seatLimitBonus(state: GameState): number {
  return seatActive(state) ? VOID.guildSeat.acceptedLimitBonus : 0;
}

/** V38-02：灵墟阶数 0~3 */
export function voidTier(state: GameState): number {
  const raw = Number(state.flags?.voidTier ?? 0);
  if (!Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(VOID.ascend.length, Math.floor(raw)));
}

/** 与 state.getWellLevel 同源（避免循环依赖的只读副本） */
export function wellLevelOf(state: GameState): number {
  const flags = state.flags as Record<string, unknown> | undefined;
  const raw = Number(flags?.wishingWellLevel);
  if (Number.isInteger(raw) && raw >= 0 && raw <= 5) return raw;
  return state.flags?.wishingWellBuilt === true ? 1 : 0;
}

export function ascendDef(tier: number): VoidAscendDef | undefined {
  return VOID.ascend.find(a => a.tier === tier);
}

/** V38-02：药圃应有的地块数（一阶 +1，3 → 4） */
export function gardenTargetPlots(state: GameState): number {
  return 3 + (voidTier(state) >= 1 ? 1 : 0);
}

export interface AscendStatus {
  /** 下一阶定义；已满阶为 null */
  def: VoidAscendDef | null;
  /** 未满足的门槛文案（空数组=可升） */
  missing: string[];
  /** 香火是否够 */
  affordable: boolean;
  /** 是否可点 */
  ok: boolean;
}

/** V38-02：下一阶的可升状态（UI 与 reducer 共用，禁止各写一份） */
export function ascendStatus(state: GameState): AscendStatus {
  const tier = voidTier(state);
  const def = ascendDef(tier + 1) ?? null;
  if (!def) return { def: null, missing: [], affordable: false, ok: false };
  const missing: string[] = [];
  if (state.act < def.act) missing.push(`需第${def.act}幕`);
  if (def.wellLevel && wellLevelOf(state) < def.wellLevel) missing.push(`需许愿池 Lv${def.wellLevel}`);
  const affordable = state.resources.clean >= def.cost;
  if (!affordable) missing.push(`香火还差 ${def.cost - state.resources.clean}`);
  return { def, missing, affordable, ok: missing.length === 0 };
}

/** V38-03：已修复段数 0~6 */
export function memoryRestored(state: GameState): number {
  const raw = Number(state.flags?.memoryRestored ?? 0);
  if (!Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(VOID.memories.length, Math.floor(raw)));
}

/** V38-03：下一段待修复的记忆；已全修返回 null */
export function nextMemory(state: GameState): VoidMemoryDef | null {
  const done = memoryRestored(state);
  return done >= VOID.memories.length ? null : (VOID.memories[done] ?? null);
}

/** V38-03：已修复段落（供 UI 回看） */
export function restoredMemories(state: GameState): VoidMemoryDef[] {
  return VOID.memories.slice(0, memoryRestored(state));
}

/** V38-03：已解锁的隐藏丹方线索 */
export function memoryClues(state: GameState): string[] {
  return restoredMemories(state).map(m => m.clue).filter((c): c is string => !!c);
}

/** V38-03：六段总价（文档与 UI 提示用） */
export function memoryCostTotal(): number {
  return VOID.memories.reduce((sum, m) => sum + m.cost, 0);
}
