import type { GameState, ContactKey, NpcEffect } from '../types/game';
import { BALANCE, getContactName, npcEffectName } from './data';
import { addMonthLog } from './time';

const CONTACT_KEYS: ContactKey[] = ['sectElder', 'official', 'magicPatron', 'allianceWitness'];

/** 给四个人脉角色之一挂奇方叙事状态；首期只做标签与传闻，不参与数值 */
export function attachNpcStatus(s: GameState, effect: NpcEffect): ContactKey | null {
  if (!effect) return null;
  const idx = (s.month + s.stats.fulfilledTotal + effect.length) % CONTACT_KEYS.length;
  const key = CONTACT_KEYS[idx];
  if (!s.npcStatus) s.npcStatus = { sectElder: [], official: [], magicPatron: [], allianceWitness: [] };
  const list = s.npcStatus[key] ?? [];
  const existing = list.find(x => x.effect === effect);
  if (existing) {
    existing.remainingMonths = BALANCE.npcStatus.durationMonths;
  } else {
    list.push({
      id: `NS_${s.month}_${effect}_${list.length}`,
      effect,
      remainingMonths: BALANCE.npcStatus.durationMonths
    });
  }
  s.npcStatus[key] = list;
  addMonthLog(s, '奇方传闻', getContactName(key), `${npcEffectName(effect)}，持续 ${BALANCE.npcStatus.durationMonths} 个月`);
  return key;
}

/** 月末递减状态月份，到期移除 */
export function tickNpcStatus(s: GameState): string[] {
  const expired: string[] = [];
  for (const key of CONTACT_KEYS) {
    const list = s.npcStatus?.[key] ?? [];
    const kept = [];
    for (const st of list) {
      st.remainingMonths -= 1;
      if (st.remainingMonths > 0) kept.push(st);
      else expired.push(`${getContactName(key)}的「${npcEffectName(st.effect)}」消散`);
    }
    s.npcStatus[key] = kept;
  }
  expired.forEach(text => addMonthLog(s, '状态消散', '奇方', text));
  return expired;
}
