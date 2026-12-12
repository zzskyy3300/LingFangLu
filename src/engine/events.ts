import type { GameState, EventEffect } from '../types/game';
import { clamp, getEvent, factionName, getMonthConfig } from './data';
import { pick, rng } from '../utils/rng';
import { addContact } from './contacts';
import { addMonthLog } from './time';
import { isBlackMarketPeriod } from './blackMarket';
import { MAX_SHIPMENT_DAYS } from './time';

const NORMAL_EVENTS = [
  'ev_audit', 'ev_ambush', 'ev_bribe_disciple', 'ev_magic_offer',
  'ev_alliance_help', 'ev_caravan', 'ev_tax'
];

/** v2.20 CR-01：条件事件（一次性），优先级低于强制事件、高于普通池 */
const CONDITIONAL_EVENTS: { id: string; flag: string; when: (s: GameState) => boolean }[] = [
  {
    id: 'ev_old_letter', flag: 'eventOldLetterDone',
    when: s => s.stage >= 2 && !s.evidence.includes('E02') && s.factions.sect >= 40
  },
  {
    id: 'ev_ghost_client', flag: 'eventGhostClientDone',
    when: s => s.stage >= 3 && !s.evidence.includes('E03') && s.factions.magic >= 50
  },
  {
    id: 'ev_betrayal', flag: 'eventBetrayalDone',
    when: s => s.disciples.filter(d => d.hired).length > 0 && s.month >= 4
  },
  {
    id: 'ev_road_audit', flag: 'eventRoadAuditDone',
    when: s => s.shipments.some(x => !x.failed) && s.heat >= 40
  },
  {
    id: 'ev_caravan_ambush', flag: 'eventCaravanAmbushDone',
    when: s => s.shipments.some(x => !x.failed) && (s.reputation >= 50 || isBlackMarketPeriod(s))
  },
];

/**
 * 决定月末事件。阶段制取消按月份强制发证据：
 * 原 M5/M6/M7 强制事件改为条件触发，证据只由阶段解锁发放（总数恒 3）。
 * v2.20：固定/条件事件优先 → 普通池兜底；条件事件各带一次性标记。
 */
export function decideEvent(state: GameState, auditMonth: number): string | null {
  if (state.flags.ambushedThisMonth) return 'ev_ambush';

  // 鬼市熟人：魔门掌柜关系 ≥85 时提供 E02 的替代线索（若尚未获得）
  if (state.contacts.magicPatron >= 85 && !state.evidence.includes('E02')) {
    return 'ev_ghost_contact';
  }

  // v2.20 CR-01：一次性条件事件（师叔旧信 / 鬼市来客 / 叛门 / 拦路 / 遇劫）
  for (const c of CONDITIONAL_EVENTS) {
    if (!state.flags[c.flag] && c.when(state)) {
      state.flags[c.flag] = true;
      return c.id;
    }
  }

  // v2.20：月蚀天晦余波 —— 每 12 个月的「月蚀」月触发（第 6/18/30… 月）
  if (getMonthConfig(auditMonth).weather === '月蚀天晦') return 'ev_eclipse';

  const pool = [...NORMAL_EVENTS];
  // v2.3.4：灵仆相关事件仅在门下有人时才可能触发（初始无灵仆）
  if (state.disciples.filter(d => d.hired).length === 0) {
    const i = pool.indexOf('ev_bribe_disciple');
    if (i >= 0) pool.splice(i, 1);
  }
  // v2.20 Q3=A：心魔仅在业障 ≥70 时加入池子（已从基础池移除）
  if (state.resources.karma >= 70) pool.push('ev_inner_demon');
  // v2.20 Q2=A：空档率 50% → 75%
  if (rng() < 0.75) return pick(pool);
  return null;
}

/**
 * v2.42 V42-28：结果倾向。优先读 effects.resultTone 显式字段（16 条事件逐选项已标注）；
 * 未标注时按 effects 数值符号兜底，绝不解析 messages 中文。
 * 从 EventModal 移到引擎层，供 reducer 写 pendingEventResult 时复用。
 */
export function eventResultTone(effects: EventEffect): 'good' | 'bad' {
  if (effects.resultTone === 'good' || effects.resultTone === 'bad') return effects.resultTone;
  const neg = (effects.tainted ?? 0) < 0 || (effects.clean ?? 0) < 0
    || (effects.karma ?? 0) > 0 || (effects.reputation ?? 0) < 0;
  const pos = (effects.tainted ?? 0) > 0 || (effects.clean ?? 0) > 0
    || (effects.karma ?? 0) < 0 || (effects.reputation ?? 0) > 0 || (effects.merit ?? 0) > 0;
  if (neg && !pos) return 'bad';
  return 'good';
}

/** 应用事件选项效果 */
export function applyEventEffects(state: GameState, effects: EventEffect): string[] {
  const msgs: string[] = [];

  if (effects.tainted) {
    // v2.42 V42-29：因果灵石允许扣成负数（欠债叙事），不再 Math.max(0, …)
    state.resources.tainted += effects.tainted;
    msgs.push(`因果灵石 ${effects.tainted > 0 ? '+' : ''}${effects.tainted}`);
  }
  if (effects.clean) {
    // v2.42 V42-29：香火灵石同样允许为负；终身累计只记正数增量
    state.resources.clean += effects.clean;
    state.stats.cleanLifetime += Math.max(0, effects.clean);
    msgs.push(`香火灵石 ${effects.clean > 0 ? '+' : ''}${effects.clean}`);
  }
  if (effects.merit) {
    // v2.42 V42-29：功德允许为负
    state.resources.merit += effects.merit;
    state.monthlyVirtueGain += effects.merit;
    msgs.push(`功德 ${effects.merit > 0 ? '+' : ''}${effects.merit}`);
  }
  if (effects.karma) {
    // v2.42 V42-29：业障仍为 0 下限（不属于可负参数）
    state.resources.karma = Math.max(0, state.resources.karma + effects.karma);
    msgs.push(`业障 ${effects.karma > 0 ? '+' : ''}${effects.karma}`);
  }
  if (effects.reputation) {
    state.reputation += effects.reputation;
    msgs.push(`声望 ${effects.reputation > 0 ? '+' : ''}${effects.reputation}`);
  }
  if (effects.factions) {
    for (const [key, delta] of Object.entries(effects.factions)) {
      const k = key as keyof GameState['factions'];
      state.factions[k] = clamp(state.factions[k] + (delta ?? 0), 0, 100);
      // v2.14：显示中文势力名，不再泄漏英文 key（如 tianTiao +8）
      msgs.push(`${factionName(k)} ${delta! > 0 ? '+' : ''}${delta}`);
    }
  }
  if (effects.contacts) {
    for (const [key, delta] of Object.entries(effects.contacts)) {
      addContact(state, key as keyof GameState['contacts'], delta ?? 0);
      msgs.push(`人脉 ${delta! > 0 ? '+' : ''}${delta}`);
    }
  }
  if (effects.evidence) {
    for (const e of effects.evidence) {
      if (!state.evidence.includes(e)) {
        state.evidence.push(e);
        addMonthLog(state, '线索', '事件所得', `获得证据 ${e}`);
        msgs.push(`获得证据 ${e}`);
      }
    }
  }
  if (effects.delay) {
    // v2.32 V32-02：在途延误同样受 12 天硬上限约束（原漏洞：无限叠加）
    const s = state.shipments[0];
    if (s) {
      const before = s.totalDays;
      s.totalDays = Math.min(before + effects.delay, MAX_SHIPMENT_DAYS);
      msgs.push(`运单延误 ${s.totalDays - before} 天`);
    }
  }
  if (effects.log) {
    state.log.push(effects.log);
    msgs.push(effects.log);
  }
  return msgs;
}

export function getEventTitle(id: string): string {
  return getEvent(id)?.title ?? '突发事件';
}
