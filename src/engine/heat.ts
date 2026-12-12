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
    // v2.42 V42-29：香火不够时允许扣成负数（欠天衡司的账），不再截断为 0
    state.resources.clean -= HEAT_CONFIG.bribeCost;
    state.contacts.official = clamp(state.contacts.official + 5, 0, 100);
    addMonthLog(state, '天衡司上门', '缴纳香火打点', `香火 -${HEAT_CONFIG.bribeCost}，坊官 +5，货未失`);
  } else {
    const best = [...state.products].sort((a, b) => b.quality - a.quality)[0];
    if (best && best.quantity > 0) {
      best.quantity -= 1;
      addMonthLog(state, '天衡司上门', '硬扛', `没收最高品质成品 ${qualityName(best.quality)} 1 份`);
      if (best.quantity <= 0) state.products = state.products.filter(p => p !== best);
    } else {
      // v2.42 V42-29：无成品可没收时的罚金同样允许为负
      state.resources.clean -= 40;
      addMonthLog(state, '天衡司上门', '硬扛', '无成品可没收，香火 -40');
    }
    state.resources.karma += 5;
  }
  state.factions.tianTiao = clamp(state.factions.tianTiao + 5, 0, 100);
  state.heat = 0;
}

/** v2.3 CR-07：常驻信息栏警戒数字的悬停说明。
 *  v2.50 预览版 P-V10：按用户要求只保留一句定性说明，不再展开增减规则。 */
export function heatTooltip(): string {
  return '天衡司对灵坊的关注度。';
}
