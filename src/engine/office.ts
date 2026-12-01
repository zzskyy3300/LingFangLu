import type { GameState, OfficeRole, OfficeDef } from '../types/game';
import { OFFICES, BALANCE } from './data';
import { addMonthLog } from './time';
import { allocateStacks } from './stock';

/** 仅洗冤/建市结局且 Stage5 可进入任职层；其他结局不进入 */
export function canEnterOffice(s: GameState): boolean {
  // v2.32 V32-11：弹劾后三个月内不得复任
  if ((Number(s.flags.impeachedUntilMonth) || 0) > s.month) return false;
  return s.stage >= 5 && (s.ending === 'wash' || s.ending === 'market');
}

/** v2.32 V32-11：月初声望低于职位维持线 → 免职、声望 -10、任务链作废、三月冷却 */
export function checkImpeachment(s: GameState): string | null {
  if (!s.office?.role) return null;
  const def = getOfficeDef(s.office.role);
  if (!def || s.reputation >= def.minReputation) return null;
  const role = def.name;
  s.office = null;
  s.reputation -= 10;
  s.flags.officeImpeached = true;
  s.flags.impeachedUntilMonth = s.month + 3;
  for (const key of Object.keys(s.flags)) {
    if (key.startsWith('officeTask_')) s.flags[key] = false;
  }
  addMonthLog(s, '仙盟弹劾', role, `声望低于 ${def.minReputation}，免职、声望 -10、三月内不得复任`);
  return role;
}

export function getOfficeDef(role: OfficeRole | null): OfficeDef | undefined {
  return OFFICES.find(o => o.id === role);
}

/** 进入/切换职位：切换冷却 1 个月 */
export function setOffice(s: GameState, role: OfficeRole | null): boolean {
  if (!canEnterOffice(s)) return false;
  if (role === null) {
    s.office = null;
    addMonthLog(s, '仙盟任职', '辞任', '回到散修身份');
    return true;
  }
  const def = getOfficeDef(role);
  if (!def) return false;
  if (s.office?.role === role) return false;
  const cooldown = BALANCE.office.switchCooldownMonths;
  if (s.office && s.month - s.office.switchedMonth < cooldown) return false;
  s.office = {
    role,
    switchedMonth: s.month,
    tasks: def.tasks.map(t => t.id)
  };
  addMonthLog(s, '仙盟任职', def.name, '接下月度任务链');
  return true;
}

/** 主动宣告终局，回到原结局页；不改变原结局判定 */
export function declareEnding(s: GameState): boolean {
  if (!canEnterOffice(s)) return false;
  s.phase = 'ending';
  addMonthLog(s, '仙盟任职', '宣告终局', '回到原结局');
  return true;
}

/** 月度任务链：复用接令/交付/运货，不新增战斗 */
export function officeTasks(s: GameState) {
  const def = getOfficeDef(s.office?.role ?? null);
  if (!def) return [];
  return def.tasks.map(t => ({
    ...t,
    status: s.flags[`officeTask_${t.id}`] ? 'done' : 'available'
  }));
}

export function completeOfficeTask(s: GameState, taskId: string): boolean {
  const def = getOfficeDef(s.office?.role ?? null);
  if (!def) return false;
  const task = def.tasks.find(t => t.id === taskId);
  if (!task || s.flags[`officeTask_${taskId}`]) return false;
  // v2.24 CR-05：跨堆分配（品质达标即可凑数），不足则不扣货、不完成任务
  const alloc = allocateStacks(s, [{
    productId: task.productId, minQuality: task.minQuality, qty: task.quantity
  }]);
  if (!alloc.ok) {
    addMonthLog(s, '任职任务', task.title, alloc.gap ?? '成品不足，任务未完成');
    return false;
  }
  for (const slice of alloc.slices) {
    const p = s.products.find(x => x.id === slice.productId && x.quality === slice.quality);
    if (!p) continue;
    p.quantity -= slice.qty;
  }
  s.products = s.products.filter(p => p.quantity > 0);
  s.resources.tainted += task.rewardTainted;
  s.stats.fulfilledTotal += 1;
  s.flags[`officeTask_${taskId}`] = true;
  addMonthLog(s, '任职任务', task.title, `因果 +${task.rewardTainted}`);
  return true;
}
