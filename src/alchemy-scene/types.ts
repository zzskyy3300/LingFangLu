/**
 * 炼丹炉场景动画模块 · 类型
 *
 * 定位：纯表现层。不读存档、不算数值、不改 reducer。
 * 母工程只把「火候」和「结算结果」喂进来，本模块负责把过程演出来。
 */

/** 火候档位，与母工程 state.brew.heat 的取值一致 */
export type HeatLevel = 'mild' | 'medium' | 'fierce';

/** 出丹表现的三种类型（品质细分交给 quality 字段） */
export type RevealKind = 'perfect' | 'success' | 'fail';

/**
 * 场景阶段：
 *   idle    待投料 / 已停火
 *   adding  投料飞行中
 *   brewing 炼制中（炉底火起、炉身震、盖缝冒烟）
 *   brewed  炼制结束但火还着，等待出丹
 *   reveal  出丹演出
 */
export type ScenePhase = 'idle' | 'adding' | 'brewing' | 'brewed' | 'reveal';

/** 结算结果：母工程把 engine/alchemy.ts 的产出映射成这个结构传进来 */
export interface BrewResult {
  kind: RevealKind;
  /** 1~6；失败为 0 */
  quality: number;
  /** P01~P05，决定升腾的丹药图；失败可不传 */
  productId?: string;
  productName?: string;
  recipeName?: string;
  heatName?: string;
  rateText?: string;
  ingredientsText?: string;
  dayText?: string;
  effects?: string[];
  /** 词条是负面的（残丹/失败提示），用警示色 */
  effectsWarn?: boolean;
  desc?: string;
}

/** 炼丹炉档位：1 素铜 / 2 青铜 / 3 紫铜鎏金 / 4 玄铁八卦 */
export type FurnaceTier = 1 | 2 | 3 | 4;

/**
 * 舞台几何（逻辑像素）。舞台固定 640×600，炉身图统一缩到宽 600。
 *
 * 新素材的炉体是一体铸件：**不开窗、不开门**。火画在炉体外侧、三足之间的
 * 地面上，所以 bed* 表示「炉底火区」，不再是素材图上的透光口。
 *
 * 各档炉口由逐行扫描暗区实测（扫的是 1200×671 的抠底图）：
 *   T1 x 宽约 434 / 峰值行 y=122
 *   T2 x 宽约 548 / 峰值行 y=187
 *   T3 x 宽约 509 / 峰值行 y=145
 *   T4 x 宽约 491 / 峰值行 y=173
 * 换算到舞台（落盘图坐标 × 0.5，body top=185）。
 */
export interface FurnaceGeometry {
  bodyLeft: number; bodyTop: number; bodyW: number; bodyH: number;
  mouthCx: number; mouthCy: number; mouthW: number; mouthH: number;
  bedCx: number; bedCy: number; bedW: number; bedH: number;
  lidCx: number; lidCy: number; lidW: number; lidH: number;
  /** 盖面底色 / 描边 / 下沿，按各档材质走 */
  lidColor: string; lidBorder: string; lidEdge: string;
  pillStartY: number;
}

export const STAGE = {
  W: 640,
  H: 600,
  pillEndY: 170,
} as const;

const BASE_BODY = { bodyLeft: 20, bodyTop: 246.5, bodyW: 600, bodyH: 335 } as const;

export const TIER_GEOMETRY: Record<FurnaceTier, FurnaceGeometry> = {
  1: {
    ...BASE_BODY,
    mouthCx: 322, mouthCy: 320, mouthW: 217, mouthH: 68,
    bedCx: 320, bedCy: 510, bedW: 190, bedH: 90,
    lidCx: 327, lidCy: 260, lidW: 224, lidH: 119,
    lidColor: '#6b4230', lidBorder: '#b08163', lidEdge: '#3a2419',
    pillStartY: 220,
  },
  2: {
    ...BASE_BODY,
    mouthCx: 329, mouthCy: 341, mouthW: 274, mouthH: 65,
    bedCx: 320, bedCy: 507.5, bedW: 210, bedH: 95,
    /* 盖子按炉身口径收窄：原 315 会宽出耳根，像扣了个大盘子 */
    lidCx: 307, lidCy: 274, lidW: 268, lidH: 103,
    lidColor: '#38452f', lidBorder: '#a9b48d', lidEdge: '#26301f',
    pillStartY: 237,
  },
  3: {
    ...BASE_BODY,
    mouthCx: 324, mouthCy: 333, mouthW: 255, mouthH: 45,
    bedCx: 320, bedCy: 508, bedW: 215, bedH: 100,
    lidCx: 297, lidCy: 264, lidW: 250, lidH: 137,
    lidColor: '#5a3040', lidBorder: '#d8b362', lidEdge: '#321922',
    pillStartY: 224,
  },
  4: {
    ...BASE_BODY,
    mouthCx: 317, mouthCy: 338, mouthW: 246, mouthH: 65,
    bedCx: 320, bedCy: 508, bedW: 200, bedH: 92,
    lidCx: 322, lidCy: 288, lidW: 244, lidH: 134,
    lidColor: '#2b2f36', lidBorder: '#b9c4cf', lidEdge: '#15181d',
    pillStartY: 247,
  },
};

/** 兼容旧调用：默认档位用 T2 */
export const LEGACY_STAGE = TIER_GEOMETRY[2];
