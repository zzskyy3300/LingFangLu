import type { GameState, Contract, ContractFaction, ContactKey } from '../types/game';
import { CONTRACT_RULES, contractFactionName, overflowRateFor, CONTRACTS_TEMPLATE } from './data';
import { addContact } from './contacts';
import { addMonthLog } from './time';

export const NPC_OF: Record<ContractFaction, ContactKey> = {
  sect: 'sectElder', guild: 'official', ghost: 'magicPatron'
};

/** 买家预算：关系越高市场容量越大 */
export function buyerBudget(state: GameState, f: ContractFaction): number {
  const base = CONTRACT_RULES.budgetBase[f];
  const r = state.contacts[NPC_OF[f]];
  return Math.round(base * (1 + r / 100 + (r >= 40 ? 0.2 : 0)));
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
  if (state.fulfilledQuota[f] >= quota) {
    return { paid: 0, lines: [`${contractFactionName(f)}本月额度已满，仅记功绩`] };
  }
  state.fulfilledQuota[f] += 1;

  const budget = buyerBudget(state, f);
  const used = state.budgetUsed[f];
  const full = Math.max(0, Math.min(reward, budget - used));
  const cut = reward - full;
  const tier = cut > 0 ? overflowRateFor(cut / budget) : null;
  const paid = full + (tier ? Math.round(cut * tier.rate) : 0);
  state.budgetUsed[f] += paid;

  const lines: string[] = [];
  if (mode === 'trustee') lines.push('托管交付按基础价结算');
  if (tier) {
    lines.push(
      `${contractFactionName(f)}本月预算已尽，余款 ${cut} 按${Math.round(tier.rate * 10)}折结算`
    );
    if (tier.hint) lines.push(tier.hint);
  }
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
