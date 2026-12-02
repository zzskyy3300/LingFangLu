import type { GameState, Shipment, JourneyEvent } from '../types/game';
import { JOURNEY_CONFIG, BALANCE, HEAT_CONFIG } from './data';
import { MAX_SHIPMENT_DAYS } from './time';
import { rng } from '../utils/rng';
import { addHeat } from './heat';
import { addMonthLog } from './time';
import { isBlackMarketPeriod } from './blackMarket';

/**
 * 途中事件概率：先乘押送 ×0.6，再乘黑市 ×2，最后封顶 60%。
 */
export function journeyChance(s: GameState, shipment: Shipment): number {
  const cfg = JOURNEY_CONFIG;
  let chance = cfg.baseChance[shipment.route];
  // v2.32 V32-10：10(%) 来自 heatRules.journeyHeatBonus，避免与 journeyEvents 两份配置漂移
  if (s.heat >= cfg.heatThreshold) chance += HEAT_CONFIG.journeyHeatBonus / 100;
  if (shipment.escort) chance *= BALANCE.escort.chanceMul;
  if (isBlackMarketPeriod(s)) chance *= BALANCE.blackMarket.chanceMul;
  return Math.min(chance, BALANCE.blackMarket.chanceCap);
}

/** 逐日掷定途中事件；命中返回事件定义，批量运单同样可能发生（按单掷） */
export function rollJourney(s: GameState, shipment: Shipment): JourneyEvent | null {
  const chance = journeyChance(s, shipment);
  if (rng() >= chance) return null;
  const pool = JOURNEY_CONFIG.events.filter(e => !e.minHeat || s.heat >= e.minHeat);
  if (!pool.length) return null;
  return pool[Math.floor(rng() * pool.length)] as JourneyEvent;
}

/** 玩家选择后应用效果；只影响该运单，批量其它运单不受影响 */
export function resolveJourney(
  s: GameState,
  shipment: Shipment,
  ev: JourneyEvent,
  choiceId: string
): string[] {
  const opt = ev.options.find(o => o.id === choiceId);
  if (!opt) return [];
  const fx = opt.effects;
  const msgs: string[] = [];
  if (fx.days) {
    // v2.32 V32-02：全程硬上限 12 天，达到上限后延迟不再叠加
    const before = shipment.totalDays;
    shipment.totalDays = Math.min(before + fx.days, MAX_SHIPMENT_DAYS);
    const added = shipment.totalDays - before;
    msgs.push(added > 0 ? `延误 ${added} 天` : '行程已达十二日上限，延误未再叠加');
  }
  if (fx.clean) {
    s.resources.clean = Math.max(0, s.resources.clean + fx.clean);
    msgs.push(`香火 ${fx.clean > 0 ? '+' : ''}${fx.clean}`);
  }
  if (fx.heat) {
    addHeat(s, 'journey', `${ev.title}：${opt.label}`, fx.heat);
    msgs.push(`天衡警戒 ${fx.heat > 0 ? '+' : ''}${fx.heat}`);
  }
  if (fx.karma) {
    s.resources.karma += fx.karma;
    msgs.push(`业障 ${fx.karma > 0 ? '+' : ''}${fx.karma}`);
  }
  if (fx.cargo) {
    const loss = Math.abs(fx.cargo);
    shipment.productIds = shipment.productIds.slice(0, Math.max(0, shipment.productIds.length - loss));
    msgs.push(`损失货物 ${loss} 份`);
  }
  if (fx.fightRoll) {
    const topRank = s.disciples.filter(d => d.hired).reduce((m, d) => Math.max(m, d.rank), 0);
    const win = rng() < Math.min(
      0.9, 0.5 + topRank * 0.15 + (shipment.escort ? BALANCE.escort.fightBonus : 0)
    );
    if (win) msgs.push('御敌成功，货物保全');
    else {
      shipment.productIds = shipment.productIds.slice(0, Math.max(0, shipment.productIds.length - 1));
      msgs.push('御敌失利，损失货物 1 份');
    }
  }
  // v2.33 V33-07：清空 pendingEvent 前先记住事件标题 —— 结果态与运单同屏时仍能显示标题
  shipment.lastEventTitle = ev.title ?? '途中事件';
  shipment.pendingEvent = null;
  // v2.3.3：途中货全损 → 运单失败停住，不再抵达结算；契约保持已接，可重新炼丹发货
  if (shipment.productIds.length === 0) {
    shipment.failed = true;
    msgs.push('运送失败：货物全部损失，本单终止；原契约可再次发货，请重新炼丹');
  }
  addMonthLog(s, '途中事件', ev.title, opt.label + (msgs.length ? `（${msgs.join('，')}）` : ''));
  return msgs;
}
