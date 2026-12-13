import initialStateJson from '../data/initialState.json';
import componentsJson from '../data/components.json';
import productsJson from '../data/products.json';
import gridJson from '../data/grid.json';
import herbsJson from '../data/herbs.json';
import recipesJson from '../data/recipes.json';
import heatJson from '../data/heat.json';
import monthsJson from '../data/months.json';
import meritActionsJson from '../data/meritActions.json';
import eventsJson from '../data/events.json';
import endingsJson from '../data/endings.json';
import contractsTemplateJson from '../data/contracts_template.json';
import assistantJson from '../data/assistant.json';
import shipmentsJson from '../data/shipments.json';
import heatRulesJson from '../data/heatRules.json';
import contactsJson from '../data/contacts.json';
import clientsJson from '../data/clients.json';
import codexRewardsJson from '../data/codexRewards.json';
import reliefJson from '../data/relief.json';
import stagesJson from '../data/stages.json';
import trusteeshipJson from '../data/trusteeship.json';
import journeyEventsJson from '../data/journeyEvents.json';
import balanceJson from '../data/balance.json';
import seasonalEventsJson from '../data/seasonalEvents.json';
import oddRecipesJson from '../data/oddRecipes.json';
import officeJson from '../data/office.json';
import visitorNamesJson from '../data/visitorNames.json';
import recruitNamesJson from '../data/recruitNames.json';
import voidJson from '../data/void.json';
import furnacesJson from '../data/furnaces.json';
import type {
  GameState, ComponentDef, ProductDef, MonthDef, MeritActionDef,
  GameEvent, EndingDef, AssistantDef, Element, FactionState, Herb, Recipe, Heat, Quality,
  ShipmentMethod, HeatRules, ContactKey, CodexReward, ReliefRules, StageDef, StageId,
  TrusteeshipRules, JourneyConfig, ContractRules, ContractFaction, ContactsState,
  BalanceRules, SeasonalEvent, OddRecipe, OfficeDef, OfficeRole, NpcEffect, Client, VoidRules, FurnaceDef
} from '../types/game';

export const INITIAL_STATE = initialStateJson as unknown as GameState;
export const COMPONENTS = componentsJson as ComponentDef[];
export const PRODUCTS = productsJson as ProductDef[];
export const GRID = gridJson as { index: number; element: Element }[];
export const HERBS = herbsJson as Herb[];
export const RECIPES = recipesJson as unknown as Recipe[];
export const HEATS = heatJson as { id: Heat; name: string; order: number; hint: string }[];
export const INITIAL_INVENTORY: Record<string, number> = { ...INITIAL_STATE.inventory };
/** v2.42 V42-11：四档丹炉唯一数值源 */
export const FURNACES = furnacesJson as FurnaceDef[];
export function getFurnace(tier: number): FurnaceDef {
  return FURNACES.find(f => f.tier === tier) ?? FURNACES[0];
}

/**
 * v2.42 V42-23/24：炉档效果说明，唯一数据源是数值字段，改数值文案自动跟随。
 * 悬停小窗口第二行使用，避免另写一份硬编码文案与数值脱节。
 */
export function furnaceEffectText(f: FurnaceDef): string {
  if (f.tier === 1) return '入门丹炉，无额外加成';
  const parts: string[] = [];
  if (f.rateBonus > 0) parts.push(`成丹率 +${Math.round(f.rateBonus * 100)}%`);
  if (f.qualityUp > 0) parts.push(`品质上浮 ${Math.round(f.qualityUp * 100)}%`);
  if (f.guaranteedUp !== 'none') parts.push('保底提升');
  if (f.doubleRate > 0) parts.push(`${Math.round(f.doubleRate * 100)}% 概率双份`);
  if (f.tripleRate > 0) parts.push(`${Math.round(f.tripleRate * 100)}% 概率三份`);
  return parts.length ? parts.join('、') : '无额外加成';
}

/**
 * v2.42 V42-23：未解锁炉的完整解锁条件（正向描述，不写「还差/还需/不足」）。
 * 解锁费（一次性）与每炉燃料费（每次）是两笔费用，调用方需分别标明。
 */
export function furnaceUnlockText(f: FurnaceDef): string {
  if (f.tier === 1) return '初始拥有';
  const parts: string[] = [];
  parts.push(`进入第 ${f.unlock.stage} 幕`);
  if (f.unlock.brews > 0) parts.push(`累计炼丹 ${f.unlock.brews} 次`);
  if (f.unlock.byTier > 0) {
    const prev = f.tier > 1 ? getFurnace(f.tier - 1) : null;
    parts.push(`${prev ? prev.name : '上一档炉'}炼丹 ${f.unlock.byTier} 次`);
  }
  if (f.unlock.codex > 0) parts.push(`图鉴 ≥ ${f.unlock.codex} 格`);
  if (f.unlockCost > 0) parts.push(`解锁费 ${f.unlockCost} 香火`);
  return parts.join(' · ');
}
export const SLOT_LIMIT: Record<Herb['slots'][number], number> = { main: 3, side: 2, lead: 1 };
export const MONTHS = monthsJson as MonthDef[];
export const MERIT_ACTIONS = meritActionsJson as MeritActionDef[];
export const EVENTS = eventsJson as GameEvent[];
export const ENDINGS = endingsJson as EndingDef[];
export const ASSISTANT = assistantJson as AssistantDef;

const tpl = contractsTemplateJson as Record<string, unknown>;
export const CONTRACT_RULES = tpl.rules as ContractRules;
export const CONTRACTS_TEMPLATE = tpl as unknown as Record<
  ContractFaction,
  {
    title: string;
    products: string[];
    /** v2.25 CR-03：酬劳基准单价（无 basePriceByStage 时作兜底） */
    basePrice: number;
    /** v2.43 V43-17：按幕底价；宗门/商会按幕递增，鬼市不配置即恒 basePrice */
    basePriceByStage?: Record<string, number>;
    /** v2.25 CR-01：品种概率配置（主力50/常规40/奇方10） */
    productWeights: {
      main: string[];
      common: Record<string, number>;
      odd: number;
    };
    minQuality: Quality;
    rewardMin: number;
    rewardMax: number;
    karmaGain: number;
    requiredRank: number;
    preferredEffects: string[];
    highValueProducts?: string[];
  }
>;

/**
 * v2.43 V43-17：榜文底价按幕递增的唯一入口。
 * 宗门 120→160(第3幕)→200(第4幕)，商会 185→200(第3幕)→250(第4幕)，鬼市恒 300。
 * 生成酬劳与买家预算共用，避免榜文变贵但预算仍按旧底价计算。
 */
export function basePriceFor(faction: ContractFaction, stage: number): number {
  const tpl = CONTRACTS_TEMPLATE[faction];
  const byStage = tpl.basePriceByStage;
  const key = String(Math.max(1, Math.min(5, Math.floor(Number(stage) || 1))));
  return byStage?.[key] ?? tpl.basePrice;
}

export const SHIPMENT_METHODS = shipmentsJson as ShipmentMethod[];
export const HEAT_CONFIG = heatRulesJson as HeatRules;
export const CONTACTS_DEF = contactsJson as { id: ContactKey; name: string; faction: ContractFaction | null; initial: number; desc: string }[];
/** v2.32 V32-21：18 位具名客户（每势力 6 人），只提供名号与差异参数，不参与预算 */
export const CLIENTS = clientsJson as Client[];
export const CONTACT_CLIENT: Record<ContractFaction, Client[]> = {
  sect: CLIENTS.filter(c => c.faction === 'sect'),
  guild: CLIENTS.filter(c => c.faction === 'guild'),
  ghost: CLIENTS.filter(c => c.faction === 'ghost')
};
export function getClient(id: string | undefined): Client | undefined {
  return CLIENTS.find(c => c.id === id);
}
export const CODEX_REWARDS = codexRewardsJson as CodexReward[];
export const RELIEF = reliefJson as ReliefRules;
export const STAGES = stagesJson as StageDef[];
export const TRUSTEESHIP = trusteeshipJson as TrusteeshipRules;
export const JOURNEY_CONFIG = journeyEventsJson as JourneyConfig;
export const BALANCE = balanceJson as unknown as BalanceRules;
export const SEASONAL_EVENTS = seasonalEventsJson as unknown as SeasonalEvent[];
export const ODD_RECIPES = oddRecipesJson as unknown as OddRecipe[];
export const OFFICES = officeJson as unknown as OfficeDef[];
/** v2.38：灵墟香火回收三件套（仙盟常例 / 灵墟升格 / 灵墟旧梦）唯一数值源 */
export const VOID = voidJson as unknown as VoidRules;
export const VISITOR_NAMES = visitorNamesJson as { visitors: string[]; rivals: string[] };
export const RECRUIT_NAMES = recruitNamesJson as {
  names: string[];
  salaryOptions: number[];
  elements: Element[];
};

export function getComponent(id: string): ComponentDef {
  const def = COMPONENTS.find(c => c.id === id);
  if (!def) throw new Error(`Unknown component: ${id}`);
  return def;
}

export function getProductDef(id: string): ProductDef {
  const def = PRODUCTS.find(p => p.id === id);
  if (def) return def;
  const odd = ODD_RECIPES.find(o => o.id === id);
  if (odd) return { id, name: odd.name, quality: 3, effects: [] };
  throw new Error(`Unknown product: ${id}`);
}

export function getHerb(id: string): Herb {
  const def = HERBS.find(h => h.id === id);
  if (!def) throw new Error(`Unknown herb: ${id}`);
  return def;
}

export function getHeat(id: Heat): { id: Heat; name: string; order: number; hint: string } {
  return HEATS.find(h => h.id === id) ?? HEATS[1];
}

export function slotName(slot: Herb['slots'][number]): string {
  return slot === 'main' ? '主药' : slot === 'side' ? '辅药' : '药引';
}

/** 天时按月取模循环，取消八个月限制后仍复用 8 条配置 */
export function getMonthConfig(month: number): MonthDef {
  return MONTHS[((month - 1) % MONTHS.length + MONTHS.length) % MONTHS.length];
}

/** v2.1 CR-03：当月丹房天气与炉温修正（旧档/缺省回退为晴和 0） */
export function weatherOf(month: number): { weather: string; tempMod: number } {
  const def = getMonthConfig(month);
  return { weather: def.weather ?? '晴和宜人', tempMod: def.tempMod ?? 0 };
}

export function getEvent(id: string): GameEvent | undefined {
  return EVENTS.find(e => e.id === id);
}

export function getEnding(id: string): EndingDef | undefined {
  return ENDINGS.find(e => e.id === id);
}

export function getShipmentMethod(id: string): ShipmentMethod {
  const m = SHIPMENT_METHODS.find(x => x.id === id);
  if (!m) throw new Error(`Unknown courier: ${id}`);
  return m;
}

export function getContactName(id: ContactKey): string {
  return CONTACTS_DEF.find(c => c.id === id)?.name ?? '故人';
}

export function getStage(id: StageId): StageDef {
  return STAGES.find(s => s.id === id) ?? STAGES[0];
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

// v2.53 V53-01：六十甲子纪年。甲子为第 0 年，年序 = floor((月号-1)/12)。
const GANZHI_STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const GANZHI_BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const CN_MONTHS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];

/** 六十甲子岁次：月号 n（从 1 起）所在年的干支，六十年一周而复始 */
export function ganzhiOf(n: number): string {
  const y = Math.floor((n - 1) / 12);
  return GANZHI_STEMS[y % 10] + GANZHI_BRANCHES[y % 12];
}

/**
 * v2.53 V53-01：完整纪年文案「玉京历甲子年 · 一月」。
 * 保留旧函数名以收敛全站调用；只出干支，不写具体年数。
 */
export function monthLabel(n: number): string {
  if (!Number.isFinite(n) || n < 1) return `第${n}月`; // 非法值回退（正常游戏不触发）
  const monthIdx = (n - 1) % 12;                       // 岁内月 0~11
  return `玉京历${ganzhiOf(n)}年 · ${CN_MONTHS[monthIdx]}月`;
}

/** 证据中文化，严禁裸 E01/E02/E03 出现在 UI */
const EVIDENCE_NAMES: Record<string, string> = {
  E01: '线索一 · 账册原件',
  E02: '线索二 · 天衡司受贿录',
  E03: '线索三 · 魔门债据'
};
export function evidenceName(id: string): string {
  return EVIDENCE_NAMES[id] ?? '线索';
}

const ELEMENT_NAMES: Record<Element, string> = {
  wood: '木', fire: '火', earth: '土', metal: '金', water: '水'
};
export function elementName(e: Element): string {
  return ELEMENT_NAMES[e];
}

const EFFECT_NAMES: Record<string, string> = {
  qingxin: '清心', chengyi: '澄意', huadu: '化毒', huhun: '护魂',
  huiqi: '回气', guyuan: '固元', humai: '护脉', ninggang: '凝罡',
  baolie: '暴烈增伤', zaore: '燥热'
};
const EFFECT_TOOLTIP: Record<string, string> = {
  qingxin: '心绪清明，炼丹时杂念难扰',
  chengyi: '心境澄明，心魔幻术难侵',
  huadu: '体内容毒自解，毒伤渐消',
  huhun: '毒性不侵神魂',
  huiqi: '气息绵长，久战不竭',
  guyuan: '真元内敛，不易散逸',
  humai: '经脉有护，不易受损',
  ninggang: '罡气自生，护住体表',
  baolie: '药力猛烈，伤势更重'
};
export function effectTooltip(e: string): string {
  const base = e.replace(/_[i]+$/, '');
  return EFFECT_TOOLTIP[base] ?? EFFECT_NAMES[base] ?? '';
}
/** 带等级后缀：huiqi_iii → 回气 Ⅲ */
export function effectName(e: string): string {
  const m = /^(.+?)_(i|ii|iii)$/.exec(e);
  if (m) {
    const roman = m[2] === 'i' ? 'Ⅰ' : m[2] === 'ii' ? 'Ⅱ' : 'Ⅲ';
    return `${EFFECT_NAMES[m[1]] ?? '异效'} ${roman}`;
  }
  return EFFECT_NAMES[e] ?? '异效';
}

const QUALITY_NAMES = ['', '劣品', '下品', '中品', '上品', '极品', '绝品'];
export function qualityName(q: number): string {
  return QUALITY_NAMES[q] ?? '劣品';
}

const RANK_NAMES = ['', '外门', '内门', '执事'];
export function rankName(r: number): string {
  return RANK_NAMES[r] ?? `阶位${r}`;
}

const FACTION_NAMES: Record<keyof FactionState, string> = {
  tianTiao: '天衡司', magic: '魔门血骨教', alliance: '散修盟',
  officials: '凡人坊官', sect: '拾云观'
};
export function factionName(k: keyof FactionState): string {
  return FACTION_NAMES[k];
}

const FACTION_CN: Record<ContractFaction, string> = {
  sect: '拾云观', guild: '凡人商会', ghost: '鬼市'
};
export function contractFactionName(k: ContractFaction): string {
  return FACTION_CN[k];
}

const TRUSTEE_KIND_CN: Record<string, string> = {
  purchase: '采购', brew: '开炉', deliver: '运货'
};
export function trusteeKindName(k: string): string {
  return TRUSTEE_KIND_CN[k] ?? '托管';
}

/** v2.0 参数辅助：统一从 BALANCE 读取，禁止在业务代码里写死数值 */
export function overflowRateFor(ratio: number): { rate: number; hint?: string } {
  for (const tier of BALANCE.overflowDiscount) {
    if (tier.maxRatio === null || ratio <= tier.maxRatio) return { rate: tier.rate, hint: tier.hint };
  }
  return { rate: CONTRACT_RULES.overflowRate };
}

export function actionsForStage(stage: number): number {
  return BALANCE.trusteeship.actionsByStage[String(stage)] ?? 0;
}

export function feeMulForStage(stage: number): number {
  return BALANCE.trusteeship.feeMulByStage[String(stage)] ?? 1;
}

export function getSeasonalEvent(month: number): SeasonalEvent | undefined {
  return SEASONAL_EVENTS.find(e => e.month === ((month - 1) % 12 + 12) % 12 + 1);
}

export function getOddRecipe(id: string): OddRecipe | undefined {
  return ODD_RECIPES.find(o => o.id === id);
}

export function getOffice(id: OfficeRole | null): OfficeDef | undefined {
  return OFFICES.find(o => o.id === id);
}

const NPC_EFFECT_NAMES: Record<NpcEffect, string> = {
  float: '飘浮半空', diarrhea: '腹泻不止', glow: '浑身发光', sneeze: '喷嚏不停'
};
export function npcEffectName(e: NpcEffect): string {
  return NPC_EFFECT_NAMES[e] ?? e;
}

export function freshState(): GameState {
  return JSON.parse(JSON.stringify(INITIAL_STATE)) as GameState;
}
