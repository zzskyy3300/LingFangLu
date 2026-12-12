import type { GameState, MonthLogEntry } from '../types/game';
import { clamp, getMonthConfig, ASSISTANT } from './data';
import { rng } from '../utils/rng';

export interface AuditResult {
  score: number;
  rating: '优' | '良' | '平' | '劣';
  details: string[];
  ledger: string[];
  chronicle: MonthLogEntry[];
  eventId: string | null;
}

/** 账期评分（沿用 v1.4 公式，不改动数值） */
export function runAudit(state: GameState, eventId: string | null): AuditResult {
  const details: string[] = [];
  const meritPart = state.monthlyMeritGain * 0.4;
  const virtuePart = state.monthlyVirtueGain * 0.3;
  const factionPart = ((state.factions.alliance + state.factions.sect) / 2) * 0.2;
  const karmaPart = state.resources.karma * 0.1;

  const score = clamp(
    Math.round(meritPart + virtuePart + factionPart - karmaPart),
    0,
    100
  );

  details.push(`本月功绩 ${state.monthlyMeritGain.toFixed(1)} × 0.4 = ${meritPart.toFixed(1)}`);
  details.push(`本月功德 ${state.monthlyVirtueGain} × 0.3 = ${virtuePart.toFixed(1)}`);
  details.push(`(散修盟 ${state.factions.alliance} + 宗门 ${state.factions.sect}) / 2 × 0.2 = ${factionPart.toFixed(1)}`);
  details.push(`业障 ${state.resources.karma} × 0.1 = -${karmaPart.toFixed(1)}`);
  details.push(`总分 ${score}`);

  // v2.32 V32-07：灵仆 baseFee 已在月初统一扣，账期只收信使/商队独立费用，salary 不再双扣
  const courierFee = state.courierHired ? 20 : 0;
  const caravanFee = state.beastCaravan ? 30 : 0;
  const totalFee = courierFee + caravanFee;
  state.resources.clean = Math.max(0, state.resources.clean - totalFee);
  details.push(`月费扣除 ${totalFee} 香火灵石（信使 ${courierFee} / 商队 ${caravanFee}；灵仆托管月费于月初另计）`);

  // 月蚀天晦业障：天时按 12 个月取模（第 6 / 18 / 30 … 月为月蚀天晦）
  const monthDef = getMonthConfig(state.month);
  if (monthDef.karmaPerMonth) {
    state.resources.karma += monthDef.karmaPerMonth;
    details.push(`月蚀天晦异象：业障 +${monthDef.karmaPerMonth}`);
  }

  // 评级
  let rating: AuditResult['rating'];
  const rankBefore = state.marketRank;
  if (score >= 48) {
    rating = '优';
    state.marketRank += 1;
    state.sectRank += 1;
    details.push('评级「优」：坊市身份 +1，宗门编制 +1');
  } else if (score >= 32) {
    rating = '良';
    state.marketRank += 1;
    details.push('评级「良」：坊市身份 +1');
  } else if (score >= 16) {
    rating = '平';
    details.push('评级「平」：身份不变');
  } else {
    rating = '劣';
    state.resources.clean = Math.floor(state.resources.clean * 0.7);
    state.reputation -= 10;
    details.push('评级「劣」：罚没 30% 香火灵石，声望 -10');
  }

  // v2.32 V32-24：身份提升 → 买家预算跃升，阿墨播报（纯展示）
  if (state.marketRank > rankBefore) {
    state.flags.pendingAssistantQuip = ASSISTANT.budgetRiseLine
      ?? '身份高了，买家的钱袋也松些，可买的单数跟着往上涨。';
  }

  // 天衡稽查罚没（沿用 v1.4：基于 factions.tianTiao，不重复警戒机制）
  if (state.factions.tianTiao >= 70) {
    const chance = state.resources.merit >= 70 ? 0.15 : 0.30;
    if (rng() < chance) {
      state.resources.clean = Math.floor(state.resources.clean * 0.9);
      details.push('天衡司查账：罚没 10% 香火灵石');
    }
  }

  const ledger = [...(state.log ?? []).slice(-40)];
  return { score, rating, details, ledger, chronicle: [], eventId };
}
