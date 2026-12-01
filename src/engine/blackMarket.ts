import type { GameState, Shipment } from '../types/game';
import { BALANCE } from './data';

/** 黑市窗口：每月 26～30 日 */
export function isBlackMarketDay(day: number): boolean {
  return day >= BALANCE.blackMarket.startDay && day <= BALANCE.blackMarket.endDay;
}

/**
 * 抵达日判定黑市：必须使用 shipment 上的真实抵达日。
 * spendDays() 在满 30 时会把 state.day 截断为 30，直接读会误判跨月抵达。
 */
export function isBlackMarketArrival(s: GameState, shipment: Shipment): boolean {
  const m = shipment.arrivalMonth ?? s.month;
  const d = shipment.arrivalDay ?? shipment.departDay + shipment.totalDays;
  if (m !== s.month) return false;
  return isBlackMarketDay(d);
}

/** 当前是否处于黑市期（途中事件判定用当天） */
export function isBlackMarketPeriod(state: GameState): boolean {
  return isBlackMarketDay(state.day);
}

/** 亲手交付灵石加成（默认 +8%） */
export function blackMarketCleanBonus(): number {
  return BALANCE.blackMarket.cleanBonus;
}

/** 亲手交付声望加成（默认 +10%） */
export function blackMarketReputationBonus(): number {
  return BALANCE.blackMarket.reputationBonus;
}

/** 途中事件黑市翻倍系数 */
export function blackMarketChanceMul(): number {
  return BALANCE.blackMarket.chanceMul;
}

/** 盘查概率封顶 60% */
export function journeyChanceCap(): number {
  return BALANCE.blackMarket.chanceCap;
}
