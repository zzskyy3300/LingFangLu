import type { GameState, Disciple, DiscipleCandidate, Element } from '../types/game';
import { BALANCE, RECRUIT_NAMES, feeMulForStage } from './data';
import { pick, rng } from '../utils/rng';
import { addMonthLog } from './time';
import { voidTier } from './void';

/** 招募规则是否已解锁（第 2 幕「小有名气」起可招人） */
export function recruitUnlocked(s: GameState): boolean {
  return s.stage >= BALANCE.recruit.unlockStage;
}

/** 当前阶段允许的灵仆人数上限
 *  v2.38 V38-02：灵墟二阶在阶段表值之后追加 +1（第五幕 4 → 5） */
export function maxDisciples(s: GameState): number {
  const base = BALANCE.recruit.maxDisciplesByStage[String(s.stage)] ?? 0;
  return base + (voidTier(s) >= 2 ? 1 : 0);
}

/** 当前在册灵仆人数 */
export function hiredCount(s: GameState): number {
  return s.disciples.filter(d => d.hired).length;
}

/** 是否还能招人：已解锁、未超上限 */
export function canRecruit(s: GameState): boolean {
  return recruitUnlocked(s) && hiredCount(s) < maxDisciples(s);
}

/**
 * 是否已超出本阶段的人数上限。
 * 旧存档可能带着多于上限的灵仆（如 v2.3.3 的 mock 存档有 2 人而第 2 幕上限 1 人），
 * 此时不锁死招收流程，只作提示，由玩家自行决定是否再添人。
 */
export function overCap(s: GameState): boolean {
  return hiredCount(s) > maxDisciples(s);
}

/** 生成一名候选灵仆 */
function rollCandidate(s: GameState, usedNames: Set<string>): DiscipleCandidate | null {
  const pool = RECRUIT_NAMES.names.filter(n => !usedNames.has(n));
  if (!pool.length) return null;
  const name = pick(pool);
  usedNames.add(name);

  const salary = pick(RECRUIT_NAMES.salaryOptions);
  const affinity = pick(RECRUIT_NAMES.elements) as Element;

  // 候选 id 不与在册灵仆冲突
  let id = `C${Math.floor(rng() * 100000)}`;
  while (s.disciples.some(d => d.id === id) || s.candidates.some(c => c.id === id)) {
    id = `C${Math.floor(rng() * 100000)}`;
  }
  // v2.5 CR-10：灵仆为玄圃灵气凝形，无忠诚之心
  return { id, name, affinity, salary };
}

/**
 * 生成候选池。
 * 首次进入招募面板时免费生成；已招满或池空时可付费刷新。
 */
export function rollCandidates(s: GameState, count = BALANCE.recruit.candidateCount): DiscipleCandidate[] {
  const usedNames = new Set<string>(s.disciples.map(d => d.name));
  const out: DiscipleCandidate[] = [];
  for (let i = 0; i < count; i++) {
    const c = rollCandidate(s, usedNames);
    if (!c) break;
    out.push(c);
  }
  return out;
}

/**
 * 招收一名候选灵仆。
 * 校验：已解锁、未超上限、候选存在、香火足够。
 * 聘礼一次性扣除；灵仆月费改由账期按托管 baseFee × 阶段系数统一结算（v2.32 V32-07），不再按 salary 扣。
 */
export function recruitDisciple(s: GameState, candidateId: string): Disciple | null {
  if (!recruitUnlocked(s)) return null;
  const c = s.candidates.find(x => x.id === candidateId);
  if (!c) return null;
  const fee = BALANCE.recruit.signingFee;
  if (s.resources.clean < fee) return null;

  s.resources.clean -= fee;
  s.candidates = s.candidates.filter(x => x.id !== candidateId);

  const d: Disciple = {
    id: `D${String(hiredCount(s) + 1).padStart(2, '0')}_${c.id}`,
    name: c.name,
    affinity: c.affinity,
    salary: c.salary,
    hired: true,
    rank: 1
  };
  s.disciples.push(d);
  // v2.39 V39-26：salary 只是历史字段，月费按托管岗位 × 阶段系数计
  const mul = feeMulForStage(s.stage);
  const feeText = `采购 ${Math.round(BALANCE.trusteeship.baseFee.purchase * mul)} / 开炉 ${Math.round(BALANCE.trusteeship.baseFee.brew * mul)} / 运货 ${Math.round(BALANCE.trusteeship.baseFee.deliver * mul)}`;
  addMonthLog(s, '招收灵仆', d.name, `聘礼 ${fee} 香火入门，月费按岗位 ${feeText} 香火`);
  return d;
}

/** 刷新候选池：扣除刷新费 */
export function refreshCandidates(s: GameState): DiscipleCandidate[] | null {
  if (!recruitUnlocked(s)) return null;
  const fee = BALANCE.recruit.refreshFee;
  if (s.resources.clean < fee) return null;
  s.resources.clean -= fee;
  s.candidates = rollCandidates(s);
  return s.candidates;
}
