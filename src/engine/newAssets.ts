/**
 * v2.28/v2.29：新增精细图的唯一入口。
 *
 * 资源文件名在此集中登记，asset-audit 会扫描这些字面量并检查
 * final / placeholder 两个目录是否同名同规格。
 * Electron 走 file://，必须拼 import.meta.env.BASE_URL 的相对路径，
 * 不能在 CSS 里写绝对路径。
 */
export function assetUrl(name: string): string {
  return `${import.meta.env.BASE_URL}assets/final/${name}`;
}

/** 弹窗顶部叙事切片：按用途选画，不按页面名硬拼 */
export const MODAL_ART = {
  brew: 'modal_brew.webp',
  audit: 'modal_audit.webp',
  stage: 'modal_stage.webp',
  visitor: 'modal_visitor.webp',
  road: 'scroll_road.webp',
} as const;

export type ModalArtKey = keyof typeof MODAL_ART;

/** 把切片图写成 CSS 变量，组件直接展开到 style 上 */
export function modalArtVar(name: string): Record<string, string> {
  return { '--modal-art': `url(${assetUrl(name)})` };
}

/** 月度事件按题材复用四张切片，不为 16 个事件逐张生图 */
export function eventArt(eventId: string): string {
  if (/raid|official|hear|tian|law|tax|inspect/i.test(eventId)) return MODAL_ART.stage;
  if (/guest|visitor|trade|buy|sell|market/i.test(eventId)) return MODAL_ART.visitor;
  if (/brew|herb|garden|alchemy|dan/i.test(eventId)) return MODAL_ART.brew;
  return MODAL_ART.audit;
}

/** 驿道底图：运输进度用空路版，标记压在路面上不会与画中行人重复 */
export const ROAD_STRIP = 'road_strip_empty.webp';
export const ROAD_STRIP_ALT = 'road_strip_fine.webp';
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
