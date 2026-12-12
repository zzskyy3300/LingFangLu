/**
 * v2.28/v2.29：新增精细图的唯一入口。
 *
 * 资源文件名在此集中登记，asset-audit 会扫描这些字面量并检查
 * final / placeholder 两个目录是否同名同规格。
 * Electron 走 file://，必须拼 import.meta.env.BASE_URL 的相对路径，
 * 不能在 CSS 里写绝对路径。
 *
 * v2.34 V34-01 **根因修复**：本函数原先返回 `./assets/final/<文件名>` 这样的**相对**地址。
 * 相对地址一旦被塞进 CSS 自定义属性（`--modal-art` / `--corner-art`），再由
 * `dist/assets/index-*.css` 里的规则消费，Chrome 会按**那张样式表所在目录**解析，
 * 于是相对地址会被解析成 `dist/assets/` + `assets/final/<文件名>` —— 多一层 assets/，
 * 全站 12 个弹窗的顶部切片与四角回纹因此静默 404（v2.28 起一直没显示过）。
 * 改为**绝对地址**后，无论谁消费、在哪张样式表里解析，结果都唯一。
 * 直接写进 style 的 backgroundImage 用绝对地址同样安全。
 */
export function assetUrl(name: string): string {
  const rel = `${import.meta.env.BASE_URL}assets/final/${name}`;
  // document 只用于取基准地址；非浏览器环境（脚本/测试）退回相对路径
  const base = typeof document !== 'undefined' ? document.baseURI : undefined;
  try {
    return base ? new URL(rel, base).href : rel;
  } catch {
    return rel;
  }
}

/** 弹窗顶部叙事切片：按用途选画，不按页面名硬拼 */
export const MODAL_ART = {
  brew: 'modal_brew.webp',
  audit: 'modal_audit.webp',
  stage: 'modal_stage.webp',
  visitor: 'modal_visitor.webp',
  road: 'scroll_road.webp',
  lore: 'modal_lore.webp',
} as const;

export type ModalArtKey = keyof typeof MODAL_ART;

/** 把切片图写成 CSS 变量，组件直接展开到 style 上 */
export function modalArtVar(name: string): Record<string, string> {
  return { '--modal-art': `url(${assetUrl(name)})` };
}

/**
 * v2.34 V34-01：**逐事件叙事切片**（19 张，键为事件 id）。
 *
 * v2.32 及以前只有 4 张题材切片，16 个事件靠正则归到其中一张，画面与事件内容对不上。
 * 修改意见 15 第 1 条要求「做一批跟事件相关的精细图」，因此改为逐事件一张：
 *   16 个月度事件（events.json）+ 3 个途中事件（journeyEvents.json）。
 * 出图规范见需求文档 §2.1 ④：主体在上 45%、下 55% 留白、1440×810。
 * 未登记的事件 id 仍回落到下面 4 张通用切片，保证任何新事件都不会露出空槽。
 */
export const EVENT_ART: Record<string, string> = {
  // —— 月度事件 ——
  ev_audit: 'modal_ev_audit.webp',
  ev_ambush: 'modal_ev_ambush.webp',
  ev_bribe_disciple: 'modal_ev_bribe_disciple.webp',
  ev_magic_offer: 'modal_ev_magic_offer.webp',
  ev_alliance_help: 'modal_ev_alliance_help.webp',
  ev_caravan: 'modal_ev_caravan.webp',
  ev_inner_demon: 'modal_ev_inner_demon.webp',
  ev_tax: 'modal_ev_tax.webp',
  ev_old_letter: 'modal_ev_old_letter.webp',
  ev_eclipse: 'modal_ev_eclipse.webp',
  ev_ghost_client: 'modal_ev_ghost_client.webp',
  ev_road_audit: 'modal_ev_road_audit.webp',
  ev_caravan_ambush: 'modal_ev_caravan_ambush.webp',
  ev_raid: 'modal_ev_raid.webp',
  ev_ghost_contact: 'modal_ev_ghost_contact.webp',
  ev_betrayal: 'modal_ev_betrayal.webp',
  // —— 途中事件 ——
  ev_check: 'modal_jr_check.webp',
  ev_bandit: 'modal_jr_bandit.webp',
  ev_patrol: 'modal_jr_patrol.webp',
};

/** 月度事件按题材复用四张切片，作为**未登记事件**的兜底，不为新事件逐张生图 */
export function eventArt(eventId: string): string {
  const exact = EVENT_ART[eventId];
  if (exact) return exact;
  if (/raid|official|hear|tian|law|tax|inspect/i.test(eventId)) return MODAL_ART.stage;
  if (/guest|visitor|trade|buy|sell|market/i.test(eventId)) return MODAL_ART.visitor;
  if (/brew|herb|garden|alchemy|dan/i.test(eventId)) return MODAL_ART.brew;
  return MODAL_ART.audit;
}

/**
 * 驿道行旅底图。
 * v2.33 V33-03 曾换成带 5 个行旅人物的「精细驿道」版，
 * v2.34 V34-04 按修改意见 15 第 4 条**回撤**：用户要的是「没有人，只有道路」的版本，
 * 即 v2.28~v2.32 一直在用的 `road_strip_empty.webp`（石板路 + 里程碑 + 山石松树，无人）。
 * 两张图的挂载点相同（驿传页大图 + 运单浮窗 compact），所以改这一个常量两处同时生效。
 * 带人物的 `road_strip_fine.webp` 按需求 §2.4 第 6 条**留在库里不删**
 * （将来做「有人/无人」切换可用），但**不得**再被本常量引用。
 */
export const ROAD_STRIP = 'road_strip_empty.webp';
/** 旧图保留为降级兜底（老版本缓存/缺图时不至于露出空槽） */
export const LEGACY_ROAD = 'dock_road.png';

/** 运输标记：与现有 transport_*.png 同题材的新一代圆形金边插画 */
export const MARKER_IMG: Record<string, string> = {
  paper: 'marker_paper.png',
  hire: 'marker_hire.png',
  beast: 'marker_beast.png',
};
/** 旧运输标记：仅用于缺图兜底 */
export const LEGACY_MARKER: Record<string, string> = {
  paper: 'transport_paper.png',
  hire: 'transport_hire.png',
  beast: 'transport_beast.png',
};

/** 全屏灵坊全景与驿路卷轴（21:9） */
export const PANORAMA_LINGFANG = 'panorama_lingfang.webp';
export const SCROLL_ROAD = 'scroll_road.webp';

/** 纹样：回纹角花 / 云纹分隔 / 缠枝带 */
export const ORNAMENT_CORNER = 'ornament_corner.png';
export const ORNAMENT_DIVIDER = 'ornament_divider.png';
export const ORNAMENT_BORDER = 'ornament_border.png';
