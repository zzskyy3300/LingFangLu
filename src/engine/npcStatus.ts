import type { GameState, ContactKey, NpcEffect, NpcStatus } from '../types/game';
import { BALANCE, getContactName, npcEffectName } from './data';
import { addMonthLog } from './time';

/** v2.32 V32-21：20 位联系人（原 4 位 + 16 位具名客户），四处同扩的第二处 */
const CONTACT_KEYS: ContactKey[] = [
  'sectElder', 'official', 'magicPatron', 'allianceWitness',
  'zhouMing', 'liuZhanglao', 'suQinglan', 'chenZhishi', 'wuDantong',
  'qianZhanggui', 'sunYaren', 'luZhanggui', 'heZhangfang', 'zhaoXingshang', 'jinWanlou',
  'wumingKe', 'guiShouZhou', 'heiPaoKe', 'mengPopo', 'youYuanKe'
];

/** 空 NPC 状态表：20 键齐全，避免新客户走 undefined 分支 */
function emptyNpcStatus(): Record<ContactKey, NpcStatus[]> {
  return Object.fromEntries(CONTACT_KEYS.map(k => [k, []])) as unknown as Record<ContactKey, NpcStatus[]>;
}

/** 给四个人脉角色之一挂奇方叙事状态；首期只做标签与传闻，不参与数值 */
export function attachNpcStatus(s: GameState, effect: NpcEffect): ContactKey | null {
  if (!effect) return null;
  const idx = (s.month + s.stats.fulfilledTotal + effect.length) % CONTACT_KEYS.length;
  const key = CONTACT_KEYS[idx];
  if (!s.npcStatus) s.npcStatus = emptyNpcStatus();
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
