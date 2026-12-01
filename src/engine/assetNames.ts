import type { ContractFaction, GameState, GardenPlot } from '../types/game';
import { getHerb } from './data';
import { daysToReady } from './garden';
import { VISITOR_NAMES, RECRUIT_NAMES } from './data';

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

/** v2.13：人脉人物图，4 位固定人物 */
const CONTACT_IDS: Record<string, string> = {
  sectElder: 'contact_01.png',
  official: 'contact_02.png',
  magicPatron: 'contact_03.png',
  allianceWitness: 'contact_04.png',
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

/** 三名固定 NPC 的立绘（透明底 PNG） */
export type NpcKey = 'steward' | 'demon' | 'assistant';
export const npcPortraitName = (id: NpcKey): string => `portrait_npc_${id}.png`;

/** 结局插画 */
export const endingImageName = (id: 'wash' | 'market' | 'demon' | 'ascend'): string => `ending_${id}.webp`;

/** 朱印：灵坊自印 / 仙盟 / 魔门 */
export const sealName = (id: 'lingfang' | 'xianmeng' | 'momen'): string => `seal_${id}.png`;

/** 宣纸纹理整幅图（未接线时由 CSS 纹理兜底） */
export const paperTileName = (): string => 'tile_paper.png';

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
