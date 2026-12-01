import type { GameState, Contract, ContractFaction, ContactKey } from '../types/game';
import { CONTRACT_RULES, contractFactionName, overflowRateFor, CONTRACTS_TEMPLATE, BALANCE, ASSISTANT } from './data';
import { addContact } from './contacts';
import { addMonthLog } from './time';
import { batchFactor, quantityCap } from './contracts';

export const NPC_OF: Record<ContractFaction, ContactKey> = {
  sect: 'sectElder', guild: 'official', ghost: 'magicPatron'
};

/**
 * v2.32 V32-22：预算按势力月吞吐量锚定，与客户人数无关。
 * 单笔封顶 sect 602 / guild 1040 / ghost 1687；月份 1→2→3 单，身份每级 +0.5，封顶 5 单。
 */
export function buyerBudget(state: GameState, f: ContractFaction): number {
  const tpl = CONTRACTS_TEMPLATE[f];
  const topQ = CONTRACT_RULES.budgetTopQuality?.[f] ?? 4;
  const unit = tpl.basePrice * (1 + topQ * 0.1);
  const topOrder = Math.round(unit * batchFactor(3) * 1.05 * CONTRACT_RULES.loyalMultiplier);
  const slots = Math.min(5, quantityCap(state.month) + (state.marketRank - 1) * 0.5);
  const r = state.contacts[NPC_OF[f]] ?? 0;
  return Math.round(topOrder * slots * (1 + r / 100 + (r >= 40 ? 0.2 : 0)));
}

/** v2.32 V32-09：按绝对超单数取档（不是 over/quota 比例，与 quota 无关） */
export function quotaOverflowRateFor(over: number): { rate: number; hint?: string } {
  for (const tier of BALANCE.quotaOverflowByCount) {
    if (tier.maxOver === null || over <= tier.maxOver) return tier;
  }
  return { rate: 1 };
}

/**
 * 履约结算：未超额部分原价，超额部分按 cut/budget 分档折扣。
 * mode='trustee' 时按基础价，不触发议价上浮（基础价由调用方传入 rewardTainted）。
 */
export function settleReward(
  state: GameState, c: Contract, reward: number, mode: 'hand' | 'trustee' = 'hand'
): { paid: number; lines: string[] } {
  const f = c.faction;
  const quota = Math.min(8, CONTRACT_RULES.quotaBase + state.marketRank - 1);
  const done = state.fulfilledQuota[f];
  state.fulfilledQuota[f] += 1;   // v2.32 V32-09：超额单也计数，不再直接 return
  const over = Math.max(0, done - quota + 1);
  const qTier = over > 0 ? quotaOverflowRateFor(over) : null;
  const afterQuota = qTier ? Math.round(reward * qTier.rate) : reward;

  const budget = buyerBudget(state, f);
  const used = state.budgetUsed[f];
  const full = Math.max(0, Math.min(afterQuota, budget - used));
  const cut = afterQuota - full;
  const tier = cut > 0 ? overflowRateFor(cut / budget) : null;
  const paid = full + (tier ? Math.round(cut * tier.rate) : 0);
  state.budgetUsed[f] += paid;

  const lines: string[] = [];
  if (mode === 'trustee') lines.push('托管交付按基础价结算');
  if (qTier) lines.push(`本月履约超额第 ${over} 单，按${Math.round(qTier.rate * 10)}折结算`);
  if (tier) {
    lines.push(
      `${contractFactionName(f)}本月预算已尽，余款 ${cut} 按${Math.round(tier.rate * 10)}折结算`
    );
    if (tier.hint) lines.push(tier.hint);
  }
  if (over >= 7) lines.push(ASSISTANT.quotaOverflowLine ?? '该开拓新客源了');
  return { paid, lines };
}

/** 养客进度：可计算时给出再送约 N 单，否则返回 null 不编造 */
export function sampleProgress(
  state: GameState, f: ContractFaction
): { current: number; threshold: number; delta: number; approxOrders: number | null } {
  const current = state.contacts[NPC_OF[f]];
  const threshold = CONTRACT_RULES.loyalRank;
  const delta = Math.max(0, threshold - current);
  const tpl = CONTRACTS_TEMPLATE[f] as { rewardMin?: number };
  return {
    current, threshold, delta,
    approxOrders: delta > 0 && tpl.rewardMin ? Math.ceil(delta / 5) : 0
  };
}

/** 月初重置市场计数 */
export function resetMarket(state: GameState) {
  state.budgetUsed = { sect: 0, guild: 0, ghost: 0 };
  state.fulfilledQuota = { sect: 0, guild: 0, ghost: 0 };
  state.sampleUsedThisMonth = { sect: false, guild: false, ghost: false };
  state.flags.forceLoyalNext = { sect: false, guild: false, ghost: false };
}

/** 熟客试用赠品：消耗 1 份中品以上成品，提升关系并锁定本月 1 份熟客榜文 */
export function sampleLoyal(state: GameState, faction: ContractFaction): boolean {
  if (state.sampleUsedThisMonth[faction]) return false;
  const p = state.products.find(x => x.quality >= 3);
  if (!p) return false;
  p.quantity -= 1;
  if (p.quantity <= 0) state.products = state.products.filter(x => x !== p);
  addContact(state, NPC_OF[faction], 10);
  state.sampleUsedThisMonth[faction] = true;
  (state.flags.forceLoyalNext as Record<ContractFaction, boolean>)[faction] = true;
  addMonthLog(state, '熟客试用', contractFactionName(faction), '赠一份中品丹，关系 +10');
  return true;
}
