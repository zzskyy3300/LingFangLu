import eventVisuals from '../data/eventVisuals.json';

/**
 * v2.32 V32-18：事件场景图标与选项图标。
 * 纯展示层：不改事件 id、不改选项 id、不改任何 effects。
 * 场景映射优先读 data/eventVisuals.json；缺项时按标题关键词兜底，保证返回值非空。
 */

export interface EventVisual {
  icon: string;
  color: string;
}

const VISUAL_MAP: Record<string, EventVisual> = Object.fromEntries(
  (eventVisuals as { id: string; icon: string; color: string }[]).map(v => [v.id, { icon: v.icon, color: v.color }])
);

/** 兜底映射：JSON 缺项时按标题关键词判定 */
const FALLBACK: { re: RegExp; icon: string; color: string }[] = [
  { re: /天衡|稽查|税|查账|拦路|上门/, icon: '🎩', color: 'blue' },
  { re: /匪|劫|盗|叛门/, icon: '🗡', color: 'red' },
  { re: /鬼市|魔门|心魔/, icon: '🎭', color: 'purple' },
  { re: /访客|商队|盟|求助/, icon: '🤝', color: 'green' },
  { re: /月蚀|夜/, icon: '🌙', color: 'blue' },
];

/** 事件场景图标（id 优先，其次按标题关键词兜底；永远返回非空） */
export function eventVisualOf(id: string, title: string): EventVisual {
  const hit = VISUAL_MAP[id];
  if (hit) return hit;
  for (const f of FALLBACK) {
    if (f.re.test(title)) return { icon: f.icon, color: f.color };
  }
  return { icon: '📜', color: 'neutral' };
}

/** 选项图标：文书 / 香火 / 刀 / 通用（按 label 关键词判定，纯展示） */
export function optionIconOf(label: string): string {
  if (/银|钱|香火|灵石|付|买|卖|收钱|缴|贿|打点|塞|价/.test(label)) return '💰';
  if (/刀|剑|打|战|拼|护|硬扛|拒|拦|劫|抓|动手/.test(label)) return '🗡';
  if (/查|验|报|信|书|名|凭|据|呈|交|申报|追查|线索/.test(label)) return '📜';
  if (/助|施|粥|捐|修|救|悔|礼|祈/.test(label)) return '🙏';
  return '•';
}
