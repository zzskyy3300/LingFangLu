import type { GameState } from '../types/game';
import { HEAT_CONFIG, clamp, qualityName } from './data';
import { addMonthLog } from './time';
import { seasonHeatMul } from './season';

/** 增减天衡警戒；deltaKey 为 delta 表中的键，也可直接传数值 */
export function addHeat(state: GameState, key: string, detail: string, direct?: number) {
  let d = direct ?? (HEAT_CONFIG.delta[key] ?? 0);
  // v2.32 V32-10：季节 heatGain 只放大正向热度增长，direct 显式值保持原样
  if (d > 0 && direct === undefined) d = Math.round(d * seasonHeatMul(state));
  state.heat = clamp(state.heat + d, 0, 100);
  addMonthLog(state, '天衡警戒', detail, `${d > 0 ? '+' : ''}${d} → ${state.heat}/100`);
}

/** 月末热力判定：警戒 ≥ 阈值则需弹天衡突袭 */
export function checkRaid(state: GameState): boolean {
  return state.heat >= HEAT_CONFIG.threshold;
}

/** 天衡突袭选项确认：打点付香火，硬扛没收最高品质成品 */
export function resolveRaid(state: GameState, choice: 'bribe' | 'resist') {
  if (choice === 'bribe') {
    state.resources.clean = Math.max(0, state.resources.clean - HEAT_CONFIG.bribeCost);
    state.contacts.official = clamp(state.contacts.official + 5, 0, 100);
    addMonthLog(state, '天衡司上门', '缴纳香火打点', `香火 -${HEAT_CONFIG.bribeCost}，坊官 +5，货未失`);
  } else {
    const best = [...state.products].sort((a, b) => b.quality - a.quality)[0];
    if (best && best.quantity > 0) {
      best.quantity -= 1;
      addMonthLog(state, '天衡司上门', '硬扛', `没收最高品质成品 ${qualityName(best.quality)} 1 份`);
      if (best.quantity <= 0) state.products = state.products.filter(p => p !== best);
    } else {
      state.resources.clean = Math.max(0, state.resources.clean - 40);
      addMonthLog(state, '天衡司上门', '硬扛', '无成品可没收，香火 -40');
    }
    state.resources.karma += 5;
  }
  state.factions.tianTiao = clamp(state.factions.tianTiao + 5, 0, 100);
  state.heat = 0;
}

/** v2.3 CR-07：常驻信息栏警戒数字的悬停说明，数值全部取自 heatRules.json */
export function heatTooltip(): string {
  const d = HEAT_CONFIG.delta;
  return [
    `天衡警戒（短期，月末清零）：天衡司对灵坊的关注度，0~100；月底达到 ${HEAT_CONFIG.threshold} 触发「天衡司上门」。`,
    `增加：走近路发货 +${d.dispatchShort} / 履约成功 +${d.fulfillSuccess} / 鬼市交易 +${d.fulfillGhost} / 魔门快渠转换 +${d.meritDemon} / 魔门借贷 +${d.loanMagic}`,
    `降低：走远路发货 ${d.fulfillLong} / 履约失败 ${d.fulfailShort} / 功德堂行善 ${d.meritVirtue}`,
    `到 ${HEAT_CONFIG.threshold}：月底二选一——打点（香火 -${HEAT_CONFIG.bribeCost}，坊官 +5，货不失）或硬扛（没收最高品质成品 1 份；无货则香火 -40，业障 +5）。`,
    `被处理后警戒清零；平时多走远路、少走鬼市与魔门快渠、常行善，可长期压在 ${HEAT_CONFIG.threshold} 以下。`,
    `警戒 ≥${HEAT_CONFIG.journeyHeatThreshold} 时，运货途中被天衡司盘查概率 +${HEAT_CONFIG.journeyHeatBonus}%。`
  ].join('\n');
}
