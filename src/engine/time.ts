import type { GameState, MonthLogEntry, Shipment, Action } from '../types/game';
import { monthLabel } from './data';
import { advanceTrusteeRuns, advanceTrusteeWork } from './trusteeship';

export const DAYS_PER_MONTH = 30;

/** 记录本月纪事一条。dayOverride：v2.44 V44-01 托管月志视觉分散用，覆盖标注日期，默认仍取 state.day */
export function addMonthLog(state: GameState, title: string, choice: string, result: string, dayOverride?: number) {
  state.monthLog.push({ day: dayOverride ?? state.day, title, choice, result });
}

/** 消耗天数并推进在途；返回抵达的运单 id 与是否触发月底 */
export function spendDays(
  state: GameState,
  cost: number
): { monthEnd: boolean; arrived: string[]; overflow: number } {
  if (cost <= 0) return { monthEnd: false, arrived: [], overflow: 0 };

  const fromDay = state.day;                     // v2.47 V47-06：按天排期的起点
  state.day += cost;
  const overflow = Math.max(0, state.day - DAYS_PER_MONTH);
  const monthEnd = state.day >= DAYS_PER_MONTH;
  // v2.39 V39-13：state.day 已含溢出部分，不再重复加 overflow
  const realDay = state.day;
  const absoluteDay = (state.month - 1) * DAYS_PER_MONTH + realDay;
  const arrived: string[] = [];
  for (const s of state.shipments) {
    // v2.3.3：失败的运单停住，不再推进抵达结算
    if (s.failed) continue;
    s.elapsedDays += cost;
    if (s.elapsedDays >= s.totalDays && !s.pendingEvent) {
      // v2.0：用真实绝对日还原抵达 (月,日)，避免月底截断造成黑市误判
      s.arrivalMonth = Math.floor((absoluteDay - 1) / DAYS_PER_MONTH) + 1;
      s.arrivalDay = ((absoluteDay - 1) % DAYS_PER_MONTH) + 1;
      arrived.push(s.id);
    }
  }

  // v2.47 V47-06：采购 / 开炉按天到账，排在运货之前，月志顺序为「先采购开炉、后运货」。
  // 上界取 29：第 30 天是账期日，本月动作不排在账期当天，避免与月初重建排期抢同一天。
  advanceTrusteeWork(state, fromDay, Math.min(realDay, DAYS_PER_MONTH - 1));

  // v2.43 V43-19：托管运货跑单与现实同步推进（travel 抵达结算 / rest 后重排）
  advanceTrusteeRuns(state, cost);

  if (monthEnd) state.day = DAYS_PER_MONTH;
  return { monthEnd, arrived, overflow };
}

/** 各 Action 的基础耗时（1~2 天随机），页面切换/弹窗关闭不耗时 */
/** v2.32 V32-02：运单全程硬上限（含途中事件延迟），最迟第 12 天抵达（日常 3~10 天） */
export const MAX_SHIPMENT_DAYS = 12;

export function costOf(action: Action): number {
  switch (action.type) {
    // v2.3.3：接令本身不扣天，离开榜文墙时按一次扣（见 LEAVE_BOARD）
    case 'ACCEPT_CONTRACT':
      return 0;
    // v2.16：买药材不逐件扣天，离开药材铺时按一次扣（见 LEAVE_HERB_SHOP）
    case 'BUY_HERB':
      return 0;
    case 'CRAFT':
    case 'DO_MERIT':
    case 'PROMOTE_DISCIPLE':
    case 'DISPATCH':
    case 'SELL_DREGS':
    case 'SCAVENGE':
    case 'DO_LABOR':
    case 'PAWN_ASSET':
    case 'NAME_RECIPE':
    case 'SAMPLE_LOYAL':
      return 1;                              // v2.32 V32-25：原 randInt(1, 2)
    // v2.3 CR-02：一键配料只在确实执行自动购药时耗一次采购时间
    case 'APPLY_RECIPE':
      return action.autoBuy ? 1 : 0;         // v2.32 V32-25
    // v2.1 CR-01：种药/采收不耗时间，过几天来收即可
    case 'PLANT_HERB':
    case 'HARVEST_PLOT':
      return 0;
    case 'RESOLVE_EVENT':
    case 'CLAIM_VISITOR':
      return 1;
    default:
      return 0;
  }
}

/** 在途进度百分比（0~100），供进度条显示 */
export function shipmentProgress(s: Shipment): number {
  if (s.totalDays <= 0) return 100;
  return Math.min(100, Math.round((s.elapsedDays / s.totalDays) * 100));
}

/** 在途剩余天数 */
export function shipmentDaysLeft(s: Shipment): number {
  return Math.max(0, s.totalDays - s.elapsedDays);
}

/** 生成月志标题前缀（中文月份 + 第X天） */
export function logDay(state: GameState): string {
  return `${monthLabel(state.month)}第${state.day}天`;
}

/** 排序后的本月纪事（按天） */
export function sortedChronicle(state: GameState): MonthLogEntry[] {
  return [...state.monthLog].sort((a, b) => a.day - b.day);
}
