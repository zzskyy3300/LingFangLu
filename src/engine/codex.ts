import type { GameState } from '../types/game';
import { CODEX_REWARDS, effectName } from './data';

/** 生成图鉴条目 id */
export function codexIdFor(kind: 'product' | 'effect' | 'quality', value: string): string {
  const base = kind === 'effect' ? value.replace(/_[i]+$/, '') : value;
  return kind === 'product' ? `P_${base}` : kind === 'effect' ? `E_${base}` : `Q_${base}`;
}

/** 首次解锁图鉴条目并发奖励；已解锁只跳过。返回新解锁文本供弹窗显示 */
export function grantCodex(state: GameState, ids: string[]): string[] {
  const opened: string[] = [];
  for (const id of ids) {
    if (state.codex.includes(id)) continue;
    state.codex.push(id);
    const r = CODEX_REWARDS.find(m => m.id === id);
    if (!r) continue;
    state.resources.merit += r.merit ?? 0;
    state.resources.clean += r.clean ?? 0;
    state.reputation += r.reputation ?? 0;
    opened.push(`${r.name}：${r.text}`);
  }
  return opened;
}

/** 丹方命名键：去掉词条等级后缀并排序 */
export function recipeKey(productId: string, effects: string[]): string {
  return `${productId}|${effects.map(e => e.replace(/_[i]+$/, '')).sort().join(',')}`;
}

/** 显示名：优先自创名，否则原名 */
export function displayName(p: { id: string; name: string; effects: string[] }, state?: GameState): string {
  if (state) {
    const named = state.recipeNames[recipeKey(p.id, p.effects)];
    if (named) return named;
  }
  return p.name;
}

/** 冲突词条对：清心↔暴烈、化毒↔燥热、澄意↔燥热；后发者化燥热 */
const CONFLICTS: [string, string][] = [
  ['qingxin', 'baolie'], ['huadu', 'zaore'], ['chengyi', 'zaore']
];

export function resolveConflicts(effects: string[], lines: string[]): string[] {
  const base = (e: string) => e.replace(/_[i]+$/, '');
  for (const [a, b] of CONFLICTS) {
    const ia = effects.findIndex(e => base(e) === a);
    const ib = effects.findIndex(e => base(e) === b);
    if (ia < 0 || ib < 0) continue;
    const later = ia > ib ? ia : ib;
    const other = effects[later];
    if (effects.some((e, i) => e === 'zaore' && i !== later)) {
      effects.splice(later, 1);
    } else {
      effects[later] = 'zaore';
    }
    // v2.14：用中文词条名，避免英文 id 泄漏
    lines.push(`药性相冲：${effectName(other)} 化为燥热`);
  }
  // 去重燥热
  const seen = new Set<string>();
  return effects.filter(e => {
    const b = base(e);
    if (b === 'zaore' && seen.has('zaore')) return false;
    if (b === 'zaore') seen.add('zaore');
    return true;
  });
}
