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
