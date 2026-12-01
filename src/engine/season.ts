import type { GameState, SeasonalEvent } from '../types/game';
import { getSeasonalEvent } from './data';

/** 当月季节事件（按 12 月取模） */
export function currentSeason(month: number): SeasonalEvent | undefined {
  return getSeasonalEvent(month);
}

/** 书童月初播报文案 */
export function seasonLine(month: number): string {
  const s = currentSeason(month);
  return s ? `${s.name}：${s.text}` : '';
}

/**
 * 季节对榜文出现权重的影响：只改权重，不改契约酬劳。
 * 返回 1 + magnitude 或 1。
 */
export function seasonDemandWeight(state: GameState, productId: string): number {
  const s = currentSeason(state.month);
  if (!s || s.kind !== 'demandWeight' || s.demandProduct !== productId) return 1;
  return 1 + s.magnitude;
}

/** 季节对天衡警戒增长的影响（轻量，仅作为描述与后续扩展位） */
export function seasonHeatMul(state: GameState): number {
  const s = currentSeason(state.month);
  return s && s.kind === 'heatGain' ? 1 + s.magnitude : 1;
}
