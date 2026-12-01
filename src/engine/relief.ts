import type { GameState, Debt } from '../types/game';
import { RELIEF, getHerb, qualityName, clamp } from './data';
import { randInt, rng } from '../utils/rng';
import { addHeat } from './heat';
import { addMonthLog } from './time';
import { absoluteDay } from './garden';
import { displayName } from './codex';

/** 是否显示救急区 */
export function reliefVisible(s: GameState): boolean {
  return s.resources.clean < RELIEF.triggerClean;
}

function lowTierStock(s: GameState): number {
  return RELIEF.scavenge.lowTierHerbs.reduce((n, id) => n + (s.inventory[id] ?? 0), 0);
}

/** 统一守卫：引擎内强制校验，不信任 UI */
export function canRelief(s: GameState, kind: 'scavenge' | 'labor' | 'pawn' | 'loan'): boolean {
  switch (kind) {
    case 'scavenge':
      return reliefVisible(s) && s.reliefUsed.scavengeDay !== absoluteDay(s)
        && lowTierStock(s) < RELIEF.scavenge.inventoryCap;
    case 'labor':
      return reliefVisible(s) && s.reliefUsed.laborCount < RELIEF.labor.perMonth;
    case 'pawn':
      return s.resources.clean < RELIEF.pawn.cleanTrigger && s.reliefUsed.pawnCount < RELIEF.pawn.perMonth;
    case 'loan':
      return s.resources.clean < RELIEF.loan.cleanTrigger
        && s.contacts.magicPatron >= RELIEF.loan.minRelation
        && !s.debt && s.reliefUsed.loanCount < (RELIEF.loan.perMonth ?? RELIEF.loan.perRun);
  }
}

/** 一：拾药渣（每日一次，低阶药材库存 <3） */
export function scavenge(s: GameState): boolean {
  if (!canRelief(s, 'scavenge')) return false;
  const low = RELIEF.scavenge.lowTierHerbs;
  const n = randInt(RELIEF.scavenge.amount[0], RELIEF.scavenge.amount[1]);
  const got: string[] = [];
  for (let i = 0; i < n; i++) {
    const id = low[Math.floor(rng() * low.length)];
    s.inventory[id] = (s.inventory[id] ?? 0) + 1;
    got.push(getHerb(id).name);
  }
  s.reliefUsed.scavengeDay = absoluteDay(s);
  addMonthLog(s, '救急·拾药渣', '坊市后巷', `得低阶药材 ${n} 份（${got.join('、')}）`);
  return true;
}

/** 二：苦力令（不占榜文名额、不计功绩） */
export function doLabor(s: GameState): boolean {
  if (!canRelief(s, 'labor')) return false;
  const pay = Math.min(
    RELIEF.labor.rankCap,
    RELIEF.labor.baseClean + (s.marketRank - 1) * RELIEF.labor.rankBonus
  );
  s.resources.clean += pay;
  s.reliefUsed.laborCount += 1;
  s.stats.cleanLifetime += pay;
  addMonthLog(s, '救急·苦力令', '坊市短工', `香火 +${pay}，功绩 0`);
  return true;
}

/** 三：典当法器（折价 ×0.6，封顶 50） */
export function pawnAsset(s: GameState, kind?: 'product' | 'herb', id?: string): boolean {
  if (!canRelief(s, 'pawn')) return false;
  let value = 0;
  let detail = '';
  const hasProduct = s.products.length > 0;
  if (kind === 'herb' || (!kind && !hasProduct)) {
    const herbs = Object.keys(s.inventory).filter(h => (s.inventory[h] ?? 0) > 0);
    if (herbs.length < 1) return false;
    const top = herbs.sort((a, b) => s.inventory[b] - s.inventory[a])[0];
    const take = Math.min(RELIEF.pawn.herbCount, s.inventory[top]);
    value = getHerb(top).cost * 3 * take;
    s.inventory[top] -= take;
    if (s.inventory[top] === 0) delete s.inventory[top];
    detail = `当 ${getHerb(top).name} ×${take}`;
  } else {
    const sorted = [...s.products].sort((a, b) => a.quality - b.quality);
    const p = id ? sorted.find(x => x.id === id) : sorted[0];
    if (!p) return false;
    value = p.quality * RELIEF.pawn.productValuePerQuality;
    s.products = s.products.filter(x => x !== p);
    detail = `当 ${displayName(p)}（${qualityName(p.quality)}）`;
  }
  const paid = Math.min(RELIEF.pawn.cap, Math.round(value * RELIEF.pawn.rate));
  s.resources.clean += paid;
  s.stats.cleanLifetime += paid;
  s.reliefUsed.pawnCount += 1;
  addMonthLog(s, '救急·典当', detail, `香火 +${paid}（封顶 ${RELIEF.pawn.cap}）`);
  return true;
}

/** 四：魔门借贷（+50 香火、警戒 +15、功德 -5、下月还 60） */
export function takeLoan(s: GameState): boolean {
  if (!canRelief(s, 'loan')) return false;
  s.resources.clean += RELIEF.loan.gain;
  s.stats.cleanLifetime += RELIEF.loan.gain;
  s.resources.merit = Math.max(0, s.resources.merit + RELIEF.loan.merit);
  addHeat(s, 'loanMagic', '向魔门借贷', RELIEF.loan.heat);
  s.debt = { amount: RELIEF.loan.repay, dueMonth: s.month + 1, source: 'magicPatron' } as Debt;
  s.reliefUsed.loanCount += 1;
  addMonthLog(s, '救急·魔门借贷', `香火 +${RELIEF.loan.gain}`,
    `功德 ${RELIEF.loan.merit}，下月还 ${RELIEF.loan.repay}`);
  return true;
}

/** 债务到期结算：还不出则业障封顶 +5，逾期一次后债务结清，不滚雪球 */
export function settleDebt(s: GameState) {
  if (!s.debt || s.debt.dueMonth !== s.month) return;
  const due = s.debt.amount;
  if (s.resources.clean >= due) {
    s.resources.clean -= due;
    addMonthLog(s, '债务', '魔门掌柜上门', `还 ${due} 香火，债务结清`);
  } else {
    const short = due - s.resources.clean;
    s.resources.clean = 0;
    const karma = Math.min(
      RELIEF.loan.karmaCap,
      Math.ceil(short / 20) * RELIEF.loan.karmaPerTwentyShort
    );
    s.resources.karma += karma;
    addMonthLog(s, '债务', '魔门掌柜上门',
      `香火不足，欠 ${short}，业障 +${karma}（封顶）`);
  }
  s.debt = null;
}

/** 月初重置救济计数；v2.21 CR-07：魔门借贷由整局 2 次改为每月 2 次 */
export function resetRelief(s: GameState) {
  s.reliefUsed.laborCount = 0;
  s.reliefUsed.pawnCount = 0;
  s.reliefUsed.loanCount = 0;
}

/** 寄放因果灵石：付 8% 手续费延至下月，免当期业障基数 */
export function escrowTainted(s: GameState): boolean {
  const amount = s.resources.tainted;
  if (amount <= 0) return false;
  const fee = Math.ceil(amount * 0.08);
  if (s.resources.clean < fee) return false;
  s.resources.clean -= fee;
  s.escrow += amount;
  s.resources.tainted = 0;
  addMonthLog(s, '寄放', '因果灵石', `${amount} 延至下月，手续费 ${fee}`);
  return true;
}
