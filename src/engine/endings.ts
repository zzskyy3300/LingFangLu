import type { GameState } from '../types/game';
import { voidTier } from './void';

/**
 * v2.5 CR-06：四结局判定规则表，判定与听证确认弹窗共用同一份口径。
 * check(s) 为单项条件；未满足项由 HearingConfirmModal 用同一规则逐条展示。
 */
export interface EndingRuleItem {
  label: string;        // 展示文案，如「证据 3/3」
  ok: boolean;          // 是否已满足
  current: number;      // 当前值
  need: number;         // 要求值
  op: '>=' | '<=';      // 比较方向，供展示
}

export interface EndingRule {
  id: string;
  name: string;
  hint: string;
  items: EndingRuleItem[];
  ok: boolean;
}

/**
 * v2.44 V44-03/V44-04：四结局长名唯一来源。结尾悬停窗标题、存档列表 / 结局快照中文名共用此表，
 * 避免硬编码第二份。endings.json 的 name 为短名（洗冤/建市/…），仅结局页使用，不在此列。
 */
export const ENDING_LONG_NAMES: Record<string, string> = {
  wash: '洗冤昭雪', market: '建市立坊', demon: '投魔问道', ascend: '飞升仙盟',
};

/** 结局 id → 玩家可见中文长名；fallback → 残账未清；空 → 空串；未知 id 回退原值 */
export function endingDisplayName(id: string | null | undefined): string {
  if (!id) return '';
  if (id === 'fallback') return '残账未清';
  return ENDING_LONG_NAMES[id] ?? id;
}

function rule(id: string, name: string, hint: string, items: EndingRuleItem[]): EndingRule {
  return { id, name, hint, items, ok: items.every(i => i.ok) };
}

/** 生成四条结局对照表（当前状态快照） */
export function endingRules(s: GameState): EndingRule[] {
  const item = (label: string, current: number, need: number, op: '>=' | '<='): EndingRuleItem => ({
    label, current, need, op, ok: op === '>=' ? current >= need : current <= need
  });
  return [
    rule('wash', ENDING_LONG_NAMES.wash, '证据 3 + 功德 ≥60 + 宗门 ≥60', [
      item('证据', s.evidence.length, 3, '>='),
      item('功德', s.resources.merit, 60, '>='),
      item('宗门关系', s.factions.sect, 60, '>=')
    ]),
    rule('market', ENDING_LONG_NAMES.market, '坊市身份 ≥4 + 散修盟 ≥70', [
      item('坊市身份', s.marketRank, 4, '>='),
      item('散修盟关系', s.factions.alliance, 70, '>=')
    ]),
    rule('demon', ENDING_LONG_NAMES.demon, '魔门 ≥75 + 业障 ≥60', [
      item('魔门关系', s.factions.magic, 75, '>='),
      item('业障', s.resources.karma, 60, '>=')
    ]),
    rule('ascend', ENDING_LONG_NAMES.ascend, '功德 ≥80 + 业障 ≤20 + 宗门编制 ≥4 + 证据 3 + 灵墟三阶', [
      item('功德', s.resources.merit, 80, '>='),
      item('业障', s.resources.karma, 20, '<='),
      item('宗门编制', s.sectRank, 4, '>='),
      item('证据', s.evidence.length, 3, '>='),
      // v2.38 V38-02：飞升从「数值达标」改为「必须修完灵墟」，三阶只解锁资格，不直接触发结局
      item('灵墟三阶', voidTier(s), 3, '>=')
    ])
  ];
}

/** 结局判定：仅四个正式结局，fallback 为失败收尾 */
export function getAvailableEndings(state: GameState): string[] {
  return endingRules(state).filter(r => r.ok).map(r => r.id);
}

export function canEnterHearing(state: GameState): boolean {
  return state.evidence.length >= 2;
}
