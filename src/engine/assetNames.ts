import type { ContractFaction, GameState, GardenPlot } from '../types/game';
import { getHerb } from './data';
import { daysToReady } from './garden';
import { VISITOR_NAMES, RECRUIT_NAMES, CLIENTS } from './data';

/** 丹药 id → 正式图文件名（自创名只影响显示，不改变 id） */
export function productImageName(productId: string): string {
  const n = Number(String(productId).replace(/^P0?/i, ''));
  return n >= 1 && n <= 5 ? `product_p0${n}.png` : 'product_p01.png';
}

/** 契约买家头像：按榜文来源分宗门 / 坊会 / 鬼市 */
export function buyerImageName(faction: ContractFaction): string {
  if (faction === 'sect') return 'buyer_sect.png';
  if (faction === 'ghost') return 'buyer_ghost.png';
  return 'buyer_guild.png';
}

/**
 * v2.35 V35-03：18 张逐买家画像，按 clientId 精确命中。
 * 老档没有 clientId 时按势力取该势力第一位买家兜底（**不能用 NPC_OF**，
 * 那是 sectElder/official/magicPatron 关系人物 key，不是 clients.json 的 id）。
 */
export function buyerPortraitName(clientId?: string, faction: ContractFaction = 'sect'): string {
  const id = clientId || CLIENTS.find(c => c.faction === faction)?.id || 'zhouMing';
  return `buyer_portrait_${id}.png`;
}

/** 访客头像：按 visitorNames.json 顺序固定映射，未知名兜底第一张 */
export function visitorImageName(name: string): string {
  const i = VISITOR_NAMES.visitors.indexOf(name);
  // 未知名（测试/自定义访客）兜底到第一张，而不是不存在的 visitor_00
  return `visitor_${String(i >= 0 ? i + 1 : 1).padStart(2, '0')}.png`;
}

export type GardenStage = 'empty' | 'seed' | 'leaf' | 'fruit';

/** 药圃状态图：空地 / 种子 / 长叶 / 结果 */
export function gardenStage(state: GameState, plot: GardenPlot): GardenStage {
  if (!plot.herbId) return 'empty';
  const left = daysToReady(state, plot);
  if (left === 0) return 'fruit';
  const total = getHerb(plot.herbId).growthDays ?? 3;
  return left >= total - 1 ? 'seed' : 'leaf';
}

export function gardenImageName(stage: GardenStage): string {
  // v2.13：空地也显示状态图
  return `garden_${stage}.png`;
}

/** v2.13：12 味药材图，按 herbs.json 顺序一一对应 */
const HERB_IMAGE_IDS: Record<string, string> = {
  HERB_ZIXIAOZHI: 'herb_zixiaozhi.png',
  HERB_GUYUANSHEN: 'herb_guyuanshen.png',
  HERB_GANLUGEN: 'herb_ganlugen.png',
  HERB_YUNLING: 'herb_yunling.png',
  HERB_NINGLU: 'herb_ninglu.png',
  HERB_BILIANZI: 'herb_bilianzi.png',
  HERB_HANTINGCAO: 'herb_hantingcao.png',
  HERB_XUMAIGEN: 'herb_xumaigen.png',
  HERB_QINGSHUANGGUO: 'herb_qingshuangguo.png',
  HERB_YUEHUA: 'herb_yuehua.png',
  HERB_LIHUOZHUGUO: 'herb_lihuozhuguo.png',
  HERB_ZAOYANGSUI: 'herb_zaoyangsui.png',
};

export function herbImageName(herbId: string): string {
  return HERB_IMAGE_IDS[herbId] ?? 'herb_zixiaozhi.png';
}

/** v2.13/v2.14：灵仆头像，按 recruitNames.json 名字顺序对应（v2.14 增至 17 位含青芜）；未知名兜底第一张 */
export function servantImageName(name: string): string {
  const i = RECRUIT_NAMES.names.indexOf(name);
  return `servant_${String(i >= 0 ? i + 1 : 1).padStart(2, '0')}.png`;
}

/** v2.32 V32-21：人脉人物图，20 位一对一（contact_01~20，禁止落兜底） */
const CONTACT_IDS: Record<string, string> = {
  sectElder: 'contact_01.png',
  official: 'contact_02.png',
  magicPatron: 'contact_03.png',
  allianceWitness: 'contact_04.png',
  zhouMing: 'contact_05.png',
  liuZhanglao: 'contact_06.png',
  suQinglan: 'contact_07.png',
  chenZhishi: 'contact_08.png',
  wuDantong: 'contact_09.png',
  qianZhanggui: 'contact_10.png',
  sunYaren: 'contact_11.png',
  luZhanggui: 'contact_12.png',
  heZhangfang: 'contact_13.png',
  zhaoXingshang: 'contact_14.png',
  jinWanlou: 'contact_15.png',
  wumingKe: 'contact_16.png',
  guiShouZhou: 'contact_17.png',
  heiPaoKe: 'contact_18.png',
  mengPopo: 'contact_19.png',
  youYuanKe: 'contact_20.png',
};
export function contactImageName(contactId: string): string {
  return CONTACT_IDS[contactId] ?? 'contact_01.png';
}

/** v2.14 CR-09：声望榜势力图，按势力中文名映射；未知名兜底玩家灵坊图 */
const REPUTATION_IMAGE_IDS: Record<string, string> = {
  '百草堂': 'rep_baicaotang.png',
  '回春阁': 'rep_huichunge.png',
  '万灵散铺': 'rep_wanlingsanpu.png',
  '青石药行': 'rep_qingshiyaoxing.png',
  '南街丹铺': 'rep_nanjiedanpu.png',
  '云篆坊': 'rep_yunzhuanfang.png',
  '拾遗斋': 'rep_shiyizhai.png',
  '三味堂': 'rep_sanweitang.png',
  '灵溪药肆': 'rep_lingxiyaosi.png',
  '半山炉': 'rep_banshanlu.png',
  '你的灵坊': 'rep_player.png',
};
export function reputationImageName(name: string): string {
  return REPUTATION_IMAGE_IDS[name] ?? 'rep_player.png';
}

/* ===== v2.27 CR-29 ~ CR-32：场景 / 幕间 / 立绘 / 结局 / 朱印 / 纸纹 ===== */

/**
 * 页面 → 场景底图。页名与文件名不是一一同名（merit → bg_merit_hall、
 * contract → bg_contract_wall），必须走映射表，组件里禁止拼 `bg_${page}`。
 */
const SCENE_MAP: Record<string, string> = {
  title: 'bg_title.webp',
  splash: 'bg_splash.webp',
  // v2.29 CR-49：玄圃玉主场景改用山坳全景（主殿 + 药圃 + 木桥溪流 + 云海留白），
  // 账房内景仍由 settings / disciples 使用。
  lingfang: 'panorama_lingfang.webp',
  account_room: 'bg_account_room.webp',
  codex: 'bg_codex.webp',
  herb_shop: 'bg_herb_shop.webp',
  inventory: 'bg_inventory.webp',
  contacts: 'bg_contacts.webp',
  contract_wall: 'bg_contract_wall.webp',
  formation: 'bg_formation.webp',
  merit_hall: 'bg_merit_hall.webp',
  karma: 'bg_karma.webp',
  market: 'bg_market.webp',
  visitor: 'bg_visitor.webp',
  courier: 'bg_courier.webp',
  reputation: 'bg_reputation.webp',
  office: 'bg_office.webp',
  relief: 'bg_relief.webp',
  hearing: 'bg_hearing.webp',
  ending: 'bg_ending.webp',
  alchemy: 'bg_alchemy.webp',
  settings: 'bg_account_room.webp',
  disciples: 'bg_account_room.webp',
};

/** 场景底图名；未登记的页面落到账房，避免出现空底色 */
export const sceneImageName = (page: string): string => SCENE_MAP[page] ?? 'bg_account_room.webp';

/** 是否有专属场景图（未登记页面由上层决定要不要铺底） */
export const hasScene = (page: string): boolean => page in SCENE_MAP;

/** 幕间插画：act_01 ~ act_05 */
export const actImageName = (act: number): string =>
  `act_${String(Math.min(5, Math.max(1, act))).padStart(2, '0')}.webp`;

/** 结局插画 */
export const endingImageName = (id: 'wash' | 'market' | 'demon' | 'ascend'): string => `ending_${id}.webp`;

/** 朱印：灵坊自印 / 仙盟 / 魔门 */
export const sealName = (id: 'lingfang' | 'xianmeng' | 'momen'): string => `seal_${id}.png`;

/** 宣纸纹理整幅图（未接线时由 CSS 纹理兜底） */
export const paperTileName = (): string => 'tile_paper.png';

/**
 * v2.31：顶栏资源图标（因果 / 香火 / 功德 / 业障）。
 * 顶栏原来用四个 CSS 圆点表示资源，v2.31 起改用正式图标。
 */
export const RES_ICON_IDS = {
  tainted: 'ui_res_causal.png',
  clean: 'ui_res_incense.png',
  merit: 'ui_res_merit.png',
  karma: 'ui_res_karma.png',
} as const;
export type ResKey = keyof typeof RES_ICON_IDS;
export const resIconName = (k: ResKey): string => RES_ICON_IDS[k];

/**
 * v2.31：天时图标。
 * ui_weather_01~12 按月 1~12 排布（雨/风/骄阳/蒸腾/金风/月蚀/雷雨/流火/云阔/寒露/玄雪/岁暮），
 * 与 months.json 的 weather 字段顺序一致 —— 但映射按**天时中文名**建立，
 * 不按下标：数据顺序将来若调整，按名字才稳（与 WeatherLayer 的约定一致）。
 */
const WEATHER_ICON_IDS: Record<string, string> = {
  灵雨如酥: 'ui_weather_01.png',
  灵风拂柳: 'ui_weather_02.png',
  骄阳灼灵: 'ui_weather_03.png',
  地气蒸腾: 'ui_weather_04.png',
  金风肃灵: 'ui_weather_05.png',
  月蚀天晦: 'ui_weather_06.png',
  雷雨洗尘: 'ui_weather_07.png',
  流火铄金: 'ui_weather_08.png',
  天高云阔: 'ui_weather_09.png',
  寒露凝霜: 'ui_weather_10.png',
  玄雪封灵: 'ui_weather_11.png',
  岁暮天寒: 'ui_weather_12.png',
};
/** 天时图标；未登记的天时回落到当月序号（12 张按月排布） */
export function weatherIconName(weather: string, month: number): string {
  const hit = WEATHER_ICON_IDS[weather];
  if (hit) return hit;
  const m = Math.min(12, Math.max(1, month));
  return `ui_weather_${String(m).padStart(2, '0')}.png`;
}

/**
 * v2.31：阵材实物图。components.json 的 7 个 id → component_* 图。
 */
const COMPONENT_IMAGE_IDS: Record<string, string> = {
  C_WOOD_PLOT: 'component_wood.png',
  C_DRY_RACK: 'component_dry_rack.png',
  C_FURNACE: 'component_furnace.png',
  C_SPRING: 'component_spring.png',
  C_THUNDER: 'component_thunder.png',
  C_MOON: 'component_moon.png',
  C_RED: 'component_red.png',
};
export function componentImageName(componentId: string): string {
  return COMPONENT_IMAGE_IDS[componentId] ?? 'component_wood.png';
}

/**
 * v2.31：左栏菜单图标。18 个按钮与 ui_nav_* 一一对应。
 */
const NAV_ICON_IDS: Record<string, string> = {
  hub: 'ui_nav_hub.png',
  customer: 'ui_nav_customer.png',
  goods: 'ui_nav_goods.png',
  karma: 'ui_nav_karma.png',
  alchemy: 'ui_nav_alchemy.png',
  inventory: 'ui_nav_storage.png',
  codex: 'ui_nav_codex.png',
  garden: 'ui_nav_garden.png',
  disciples: 'ui_nav_disciples.png',
  merit: 'ui_nav_merit.png',
  contract: 'ui_nav_contract.png',
  market: 'ui_nav_market.png',
  courier: 'ui_nav_courier.png',
  contacts: 'ui_nav_contacts.png',
  visitor: 'ui_nav_visitor.png',
  reputation: 'ui_nav_reputation.png',
  relief: 'ui_nav_relief.png',
  settings: 'ui_nav_settings.png',
  month: 'ui_nav_month.png',
};
export const navIconName = (key: string): string | null => NAV_ICON_IDS[key] ?? null;

/**
 * v2.31：品质图标。6 档实心图标，替代旧的空心边框。
 * 注意文件名是 ui_quality_1 ~ ui_quality_6（一位数不补零）——
 * 补零成 ui_quality_02 会 404 掉到 placeholder。
 */
export const qualityIconName = (quality: number): string =>
  `ui_quality_${Math.min(6, Math.max(1, Math.round(quality)))}.png`;

/** 结局中文名 → 插画键。endings.json 里是 5 个（含残账未清），未出图的回退「洗冤」那张 */
const ENDING_IMAGE_IDS: Record<string, 'wash' | 'market' | 'demon' | 'ascend'> = {
  洗冤: 'wash',
  建市: 'market',
  投魔: 'demon',
  飞升: 'ascend',
  残账未清: 'wash',
};
export function endingImageByName(name: string): string {
  const key = ENDING_IMAGE_IDS[name];
  return key ? endingImageName(key) : endingImageName('wash');
}

/** 结局 id → 插画，优先用 id（稳定，不受改名影响） */
export function endingImageById(id: string): string {
  if (id === 'wash' || id === 'market' || id === 'demon' || id === 'ascend') return endingImageName(id);
  return endingImageName('wash');
}

/* ---------------------------------------------------------------
   v2.33 V33-04：阿墨情绪半身像 + 作揖动作帧
   ---------------------------------------------------------------
   素材集中定义在这里，组件内不得出现裸文件名（需求第 4 条）。
   素材审计按「字面量文件名」识别引用 → 下面全部可被识别 ✓。 */

/** v2.33 V33-04：阿墨情绪半身像（emoji 退场后按情绪切整张图） */
export type AssistantMood = 'calm' | 'urgent' | 'happy' | 'tease';

const ASSISTANT_MOOD_IMAGE: Record<AssistantMood, string> = {
  calm: 'portrait_assistant_calm.png',
  urgent: 'portrait_assistant_urgent.png',
  happy: 'portrait_assistant_happy.png',
  tease: 'portrait_assistant_tease.png',
};

export function assistantMoodImage(mood: AssistantMood): string {
  return ASSISTANT_MOOD_IMAGE[mood] ?? ASSISTANT_MOOD_IMAGE.calm;
}

/** v2.33 V33-04：作揖动作帧序列（f0 起手 / f1 合十 / f2 复位） */
export const ASSISTANT_BOW_FRAMES = [
  'portrait_assistant_bow_f0.png',
  'portrait_assistant_bow_f1.png',
  'portrait_assistant_bow_f2.png',
] as const;

/** 静态兜底帧（多帧序列不可用时用） */
export const ASSISTANT_BOW_FALLBACK = 'portrait_assistant_bow.png';

/**
 * v2.44 V44-10：首页标题毛笔字。
 * 用户提供的透明底毛笔字（887×278，墨迹 785×166），由 scripts/gen-title-wordmark.cjs
 * 等比放大到墨迹宽 950 并烘入米白描边（#FBF8F0，半径 6px），输出 964×215 的 RGBA PNG。
 * 描边必须烘进图片：<img> 无法真正 stroke，CSS 多层 drop-shadow 会在笔画转折处缺口。
 */
export const titleWordmarkName = (): string => 'title_wordmark.png';
