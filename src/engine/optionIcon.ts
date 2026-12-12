/**
 * v2.48 V48-06：事件选项精细图标映射（本地出图 ui_opt_*）。
 * 替换 v2.32 V32-18 的 💰🗡📜🙏 emoji —— 只换载体，关键词判定逐字沿用原 optionIconOf()。
 * 纯展示层：不改事件 id、选项 id、label 与任何 effects。
 */

const ICONS = {
  trade: 'ui_opt_trade.png',
  force: 'ui_opt_force.png',
  doc: 'ui_opt_doc.png',
  aid: 'ui_opt_aid.png',
  generic: 'ui_opt_generic.png',
} as const;

/** 按选项文案返回精细图标文件名（asset-audit 的 ui_opt_ 展开表已穷举这 5 张） */
export function optionIconName(label: string): string {
  if (/银|钱|香火|灵石|付|买|卖|收钱|缴|贿|打点|塞|价/.test(label)) return ICONS.trade;
  if (/刀|剑|打|战|拼|护|硬扛|拒|拦|劫|抓|动手/.test(label)) return ICONS.force;
  if (/查|验|报|信|书|名|凭|据|呈|交|申报|追查|线索/.test(label)) return ICONS.doc;
  if (/助|施|粥|捐|修|救|悔|礼|祈/.test(label)) return ICONS.aid;
  return ICONS.generic;
}
