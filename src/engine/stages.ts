import type { GameState, StageId, StageDef } from '../types/game';
import { STAGES, getStage, evidenceName, BALANCE } from './data';
import { addMonthLog } from './time';
import { syncTrusteeshipForStage } from './trusteeship';

/** 检查当前阶段的下一阶段解锁条件是否满足（manual 阶段除外） */
export function stageReady(s: GameState): boolean {
  if (s.stage >= 5) return false;
  const def: StageDef = getStage((s.stage + 1) as StageId);
  const u = def.unlock;
  if (!u || u.manual) return false;
  if (u.fulfilled !== undefined && s.stats.fulfilledTotal < u.fulfilled) return false;
  if (u.cleanTotal !== undefined && s.stats.cleanLifetime < u.cleanTotal) return false;
  if (u.marketRank !== undefined && s.marketRank < u.marketRank) return false;
  if (u.merit !== undefined && s.resources.merit < u.merit) return false;
  if (u.evidenceMin !== undefined && s.evidence.length < u.evidenceMin) return false;
  if (u.anyFaction !== undefined) {
    const f = s.factions;
    if (![f.sect, f.officials, f.magic, f.alliance].some(v => v >= u.anyFaction!)) return false;
  }
  // v2.5 CR-01：经营满 N 月 = 当前月 >= N+1（开局 month=1）
  if (u.minMonths !== undefined && s.month < u.minMonths + 1) return false;
  return true;
}

/** v2.5 CR-02：下一幕条件进度文本，逐项「当前/要求」，供进程条与阶段弹窗共用 */
export function stageProgressText(s: GameState): string {
  const def = nextStage(s);
  if (!def) return '五幕已齐，可申请仙盟听证';
  const u = def.unlock;
  if (!u) return '无额外条件';
  const parts: string[] = [];
  const f = s.factions;
  const maxFaction = Math.max(f.sect, f.officials, f.magic, f.alliance);
  if (u.fulfilled !== undefined) parts.push(`累计履约 ${s.stats.fulfilledTotal}/${u.fulfilled}`);
  if (u.cleanTotal !== undefined) parts.push(`累计香火 ${s.stats.cleanLifetime}/${u.cleanTotal}`);
  if (u.marketRank !== undefined) parts.push(`坊市身份 ${s.marketRank}/${u.marketRank}`);
  if (u.merit !== undefined) parts.push(`功德 ${s.resources.merit}/${u.merit}`);
  if (u.anyFaction !== undefined) parts.push(`最高势力 ${maxFaction}/${u.anyFaction}`);
  if (u.evidenceMin !== undefined) parts.push(`证据 ${s.evidence.length}/${u.evidenceMin}`);
  if (u.minMonths !== undefined) parts.push(`经营 ${Math.max(0, s.month - 1)}/${u.minMonths} 月`);
  return parts.join(' · ') || '无额外条件';
}

/** v2.5 CR-02：尚未满足的条件文本（缺项清单） */
export function stageMissingText(s: GameState): string {
  const def = nextStage(s);
  if (!def) return '';
  const u = def.unlock;
  if (!u) return '';
  const parts: string[] = [];
  const f = s.factions;
  const maxFaction = Math.max(f.sect, f.officials, f.magic, f.alliance);
  if (u.fulfilled !== undefined && s.stats.fulfilledTotal < u.fulfilled) parts.push(`累计履约还差 ${u.fulfilled - s.stats.fulfilledTotal} 单`);
  if (u.cleanTotal !== undefined && s.stats.cleanLifetime < u.cleanTotal) parts.push(`累计香火还差 ${u.cleanTotal - s.stats.cleanLifetime}`);
  if (u.marketRank !== undefined && s.marketRank < u.marketRank) parts.push(`坊市身份需 ${u.marketRank}`);
  if (u.merit !== undefined && s.resources.merit < u.merit) parts.push(`功德还差 ${u.merit - s.resources.merit}`);
  if (u.anyFaction !== undefined && maxFaction < u.anyFaction) parts.push(`需任一势力达到 ${u.anyFaction}`);
  if (u.evidenceMin !== undefined && s.evidence.length < u.evidenceMin) parts.push(`证据还差 ${u.evidenceMin - s.evidence.length} 份`);
  if (u.minMonths !== undefined && s.month < u.minMonths + 1) parts.push(`还需经营 ${u.minMonths + 1 - s.month} 月`);
  return parts.join('、');
}

/** 下一阶段定义 */
export function nextStage(s: GameState): StageDef | null {
  if (s.stage >= 5) return null;
  return getStage((s.stage + 1) as StageId);
}

/** 推进阶段：发证据、派生 act、清暂缓、灵仆产能自动切换 */
export function advanceStage(s: GameState) {
  if (s.stage >= 5 || !stageReady(s)) return;
  const next = (s.stage + 1) as StageId;
  const def = getStage(next);
  s.stage = next;
  s.stageHold = false;
  s.stageHoldMonths = 0;
  s.act = Math.min(5, next) as 1 | 2 | 3 | 4 | 5;
  s.unlockBatch = def.unlockBatch ?? s.unlockBatch;
  if (def.evidence && !s.evidence.includes(def.evidence)) {
    s.evidence.push(def.evidence);
    addMonthLog(s, '阶段推进', def.name, `获得证据 ${evidenceName(def.evidence)}`);
  } else {
    addMonthLog(s, '阶段推进', def.name, '进入新阶段');
  }
  const upgrade = syncTrusteeshipForStage(s);
  if (upgrade) {
    // v2.3.3 BUGFIX：只存纯中文文案，避免把整个对象 JSON.stringify 给阿墨播报
    s.flags.pendingStageUpgrade = upgrade.text;
    addMonthLog(s, '灵仆产能', def.name, upgrade.text);
  } else if (next === BALANCE.recruit.unlockStage && s.disciples.filter(d => d.hired).length === 0) {
    // v2.3.4：升到可招人的阶段却门下无人，播报招人指引
    s.flags.pendingStageUpgrade = '坊市里开始有人来投师了，玄圃玉可以张榜招人，聘礼 100 香火。';
    addMonthLog(s, '招收灵仆', def.name, '解锁张榜招人');
  }
}

/** 暂缓期间累积仙盟评价：只影响文案，不改结局 */
export function accrueStageEval(s: GameState) {
  if (!s.stageHold) return;
  s.stageEvalBonus = Math.min(
    BALANCE.stageHold.evalCap,
    (s.stageEvalBonus ?? 0) + BALANCE.stageHold.evalPerMonth
  );
}

/** 玩家申请听证：证据 ≥2，不自动触发 */
export function requestHearing(s: GameState): boolean {
  if (s.evidence.length < 2) return false;
  s.phase = 'hearing';
  return true;
}
