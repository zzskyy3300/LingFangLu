/**
 * 资源路径与命名。
 * 模块不依赖母工程的 AssetImage / assetNames，接入时只需要保证同名图片在
 * `<assetBase>` 目录下即可（默认就是母工程 public/assets/final/）。
 */

/** 默认资源基址：与母工程 AssetImage 一致，兼容 Electron 的 file:// */
export const DEFAULT_ASSET_BASE = `${import.meta.env.BASE_URL}assets/final/`;

/** HERB_ZIXIAOZHI → herb_zixiaozhi.png（母工程 12 味药材均为这一规律） */
export function herbImageName(herbId: string): string {
  const key = herbId.replace(/^HERB_/i, '').toLowerCase();
  return `herb_${key}.png`;
}

/** P01 → product_p01.png；P1 / p01 / 01 同样兜住 */
export function productImageName(productId?: string): string {
  const n = Number(String(productId ?? '').replace(/^P0?/i, ''));
  return n >= 1 && n <= 5 ? `product_p0${n}.png` : 'product_p01.png';
}

export function assetUrl(base: string, name: string): string {
  return `${base}${name}`;
}

/** 精细特效图（黑底，播放时用 screen 混合吃掉黑底）。 */
export const FIRE_IMAGE_NAME = 'alchemy_fire_fine.png';
export const REVEAL_GLOW_IMAGE_NAME = 'alchemy_reveal_glow.png';
/** v2.42 V42-06：炼丹房水墨背景（调试台/演示页启用，游戏内不启用） */
export const ROOM_BG_IMAGE_NAME = 'alchemy_room_bg.png';

/** 八张炉图用字面量列出，便于 asset-audit 静态扫描识别（模板拼接扫不到）。 */
const FURNACE_BODY_NAMES = [
  'alchemy_furnace_t1.png',
  'alchemy_furnace_t2.png',
  'alchemy_furnace_t3.png',
  'alchemy_furnace_t4.png',
] as const;

const FURNACE_LIDDED_NAMES = [
  'alchemy_furnace_t1_lidded.png',
  'alchemy_furnace_t2_lidded.png',
  'alchemy_furnace_t3_lidded.png',
  'alchemy_furnace_t4_lidded.png',
] as const;

function tierIndex(tier: number): number {
  return tier >= 1 && tier <= 4 ? tier - 1 : 1;
}

/** 档位 → 无盖整图：alchemy_furnace_t2.png */
export function furnaceBodyName(tier: number): string {
  return FURNACE_BODY_NAMES[tierIndex(tier)];
}

/** 档位 → 有盖整图：alchemy_furnace_t2_lidded.png */
export function furnaceLiddedName(tier: number): string {
  return FURNACE_LIDDED_NAMES[tierIndex(tier)];
}
