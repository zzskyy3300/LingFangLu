/**
 * 炼丹炉场景动画模块
 *
 * 用法（命令式，母工程接入）：
 *   const stage = useRef<FurnaceStageHandle>(null);
 *   await stage.current?.addHerb(herbId, btnEl);   // 手动投料（排队）
 *   await stage.current?.addHerbs(ids, els);       // 一键配料：全部同时飞入
 *   stage.current?.skipHerbAnimation();            // 跳过剩余投料动画
 *   await stage.current?.brew(heat, 2000);         // 合盖 → 2 秒炼制
 *   await stage.current?.reveal(result);           // 开盖出丹
 *   stage.current?.reset();                        // 收丹清炉
 *
 * <FurnaceStage ref={stage} heat={state.brew.heat} tier={furnaceLevel} animEnabled={animOn} />
 */
export { FurnaceStage } from './FurnaceStage';
export type { FurnaceStageHandle, FurnaceStageProps } from './FurnaceStage';
export { BrewResultCard } from './BrewResultCard';
export type { BrewResultCardProps } from './BrewResultCard';
export { STAGE, TIER_GEOMETRY } from './types';
export type {
  BrewResult, FurnaceGeometry, FurnaceTier, HeatLevel, RevealKind, ScenePhase
} from './types';
export {
  DEFAULT_ASSET_BASE, herbImageName, productImageName, assetUrl,
  furnaceBodyName, furnaceLiddedName,
  FIRE_IMAGE_NAME, REVEAL_GLOW_IMAGE_NAME, ROOM_BG_IMAGE_NAME,
} from './assets';
