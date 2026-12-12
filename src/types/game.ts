export type Element = 'wood' | 'fire' | 'earth' | 'metal' | 'water';
/** 劣品(1) / 下品(2) / 中品(3) / 上品(4) / 极品(5) / 绝品(6) */
export type Quality = 1 | 2 | 3 | 4 | 5 | 6;

export type HerbSlot = 'main' | 'side' | 'lead';
/** 文火 / 中火 / 武火 */
export type Heat = 'mild' | 'medium' | 'fierce';

export interface Herb {
  id: string;
  name: string;
  slots: HerbSlot[];
  cost: number;
  hint?: string;
  growthDays?: number;
  seedCost?: number;
}

export interface Recipe {
  productId: string;
  main: Record<string, number>;
  side: Record<string, number>;
  lead: Record<string, number>;
  heat: Heat;
  mainEffect: string;
  sideEffect: string | null;
}

export interface InputItem {
  herbId: string;
  slot: HerbSlot;
}

export interface BrewState {
  inputs: InputItem[];
  heat: Heat;
  /** v2.42 V42-11：当前使用的丹炉档位 1~4 */
  furnaceTier?: 1 | 2 | 3 | 4;
}

/** v2.42 V42-11：丹炉档位配置（src/data/furnaces.json） */
export interface FurnaceDef {
  tier: 1 | 2 | 3 | 4;
  name: string;
  unlock: { stage: number; brews: number; byTier: number; codex: number };
  unlockCost: number;
  fuelCost: number;
  rateBonus: number;
  qualityUp: number;
  guaranteedUp: 'none' | 'd0' | 'd1';
  doubleRate: number;
  tripleRate: number;
  /** v2.42 第二轮：悬停小窗口第一行文案 */
  flavor: string;
  feature: string;
}

/** v2.3 CR-02 一键配料计划 */
export interface BrewPlan {
  inputs: InputItem[];
  heat: Heat;
  /** herbId -> 缺口份数 */
  missing: Record<string, number>;
  missingCount: number;
  /** 按当前药材单价合计的香火金额 */
  cost: number;
}

export interface Resources {
  tainted: number;
  clean: number;
  merit: number;
  karma: number;
}

export interface FactionState {
  tianTiao: number;
  magic: number;
  alliance: number;
  officials: number;
  sect: number;
}

export type FactionKey = keyof FactionState;

export type DiscipleRank = 1 | 2 | 3;

export interface Disciple {
  id: string;
  name: string;
  affinity: Element;
  salary: number;
  hired: boolean;
  /** 阶位：1 外门 / 2 内门 / 3 执事，决定开炉成丹率加成 */
  rank: DiscipleRank;
}

/** v2.3.4：可招收的候选灵仆（尚未入门，仅在灵仆页展示） */
export interface DiscipleCandidate {
  id: string;
  name: string;
  affinity: Element;
  salary: number;
}

export type ContractFaction = 'sect' | 'guild' | 'ghost';
export type ContractStatus = 'available' | 'accepted' | 'done' | 'failed' | 'expired' | 'cancelled';

export interface Contract {
  id: string;
  title: string;
  faction: ContractFaction;
  requiredProduct: string;
  minQuality: Quality;
  quantity: number;
  dueMonth: number;
  rewardTainted: number;
  karmaGain: number;
  requiredRank: number;
  status: ContractStatus;
  /** 契约偏好词条，命中成品正向词条可获溢价；燥热不进此池 */
  preferredEffects: string[];
  /** 熟客榜文标记，仅影响酬劳与展示 */
  loyal?: boolean;
  /** 高价值契约：发货时可选择亲自押送 */
  highValue?: boolean;
  /** v2.32 V32-21：具名客户；老档 undefined，展示/结算按 faction → NPC_OF 兜底 */
  clientId?: string;
  /** v2.32 V32-24：仅孙牙人可交残丹；老档 undefined 视为不可交 */
  allowResidue?: boolean;
}

/** v2.32 V32-21：具名客户档案，预算不随客户人数累加 */
export interface Client {
  id: string;
  name: string;
  shortName: string;
  faction: ContractFaction;
  contactId: ContactKey;
  unlockStage: number;
  minQuality: Quality;
  dueRange: [number, number];
  preferredEffects: string[];
  allowResidue: boolean;
  allowOddOnly: boolean;
  karmaGain: number;
  titleTemplate: string;
}

export interface Product {
  id: string;
  name: string;
  quality: Quality;
  effects: string[];
  quantity: number;
  /** 主药不成方时产出的残丹 */
  isResidue?: boolean;
  /** 玩家自创丹方名，仅显示，productId 不变 */
  customName?: string;
}

export interface AlchemyResult {
  success: boolean;
  product: Product | null;
  quality: Quality | null;
  rate: number;
  lines: string[];
  returned: Record<string, number>;
  dregsGained: number;
  codexUnlocked?: string[];
  /** v2.0：投料即时短评 / 火候预估 / 开炉叙事短评 */
  tastingLines?: string[];
  heatEstimate?: string;
  revealNarration?: string;
  /** v2.0：奇方副作用文案与 effect */
  oddText?: string;
  oddEffect?: NpcEffect | null;
  /** v2.3 CR-06：失败原因摘要 */
  failReason?: string;
}

/** v2.3 CR-06 炼丹日志，每炉一条 */
export interface AlchemyLogEntry {
  id: string;
  month: number;
  day: number;
  productId: string;
  productName: string;
  success: boolean;
  quality: Quality | null;
  isOdd?: boolean;
  reason?: string;
}

export interface FormationCell {
  index: number;
  element: Element;
  componentId: string | null;
}

export interface AuditFlagValue {
  score: number;
  rating: '优' | '良' | '平' | '劣';
  details: string[];
  /** v2.43 V43-05：该挂起所属账期（结算后进入的月份）。缺失即视为旧版/非法，读档清理 */
  auditMonth?: number;
}

/** ===== v1.5 时间制与在途 ===== */
export type Courier = 'paper' | 'hire' | 'beast';
export type Route = 'short' | 'long';

export interface Shipment {
  id: string;
  contractId: string;
  contractIds?: string[];
  courier: Courier;
  route: Route;
  productIds: string[];
  departDay: number;
  totalDays: number;
  elapsedDays: number;
  presetSuccess: boolean;
  /** v2.35 V35-02：发货瞬间记录的有效成功率（含路线/势力修正），只用于抵达弹窗展示 */
  presetRate?: number;
  note?: string;
  pendingEvent?: JourneyEvent | null;
  /** v2.33 V33-07：最近一次途中事件的标题（pendingEvent 清空后仍用于结果态显示） */
  lastEventTitle?: string;
  /** v2.42 V42-18：该运单最近一次触发途中事件的绝对日（(month-1)*30+day）；同一运单每天最多触发一次 */
  lastEventDay?: number;
  haggled?: boolean;
  haggleFactor?: number;
  /** v2.0：高价值契约是否亲自押送 */
  escort?: boolean;
  /** v2.0：托管交付标记，按基础价结算且不享受黑市加成 */
  trusteed?: boolean;
  /** v2.0：真实抵达日，避免月底 30 日截断造成黑市误判 */
  arrivalMonth?: number;
  arrivalDay?: number;
  /** v2.3.3：途中事件货物全损，运单失败停住、不再抵达结算 */
  failed?: boolean;
  /** v2.24 CR-03：实际发出的成品快照（品质与词条），抵达结算按此算溢价；旧运单缺失时回退查库存 */
  payloads?: { productId: string; quality: Quality; effects: string[]; qty?: number }[];
  /** v2.39 V39-05：按契约分组的发货快照；旧运单缺失时回退 payloads */
  payloadGroups?: Record<string, { productId: string; quality: Quality; effects: string[]; qty?: number }[]>;
}

export interface MonthLogEntry {
  day: number;
  title: string;
  choice: string;
  result: string;
}

export interface ShipmentMethod {
  id: Courier;
  name: string;
  unlockRank: number;
  cost: number;
  baseRate: number;
  daysShort: [number, number];
  daysLong: [number, number];
  batch: number;
  feature: string;
}

/** ===== v1.6 经济节流与人物 ===== */
export interface ContactsState {
  sectElder: number;
  official: number;
  magicPatron: number;
  allianceWitness: number;
  /** v2.32 V32-21：16 位具名客户联系人（玄真复用 sectElder、夜娘复用 magicPatron） */
  zhouMing: number;
  liuZhanglao: number;
  suQinglan: number;
  chenZhishi: number;
  wuDantong: number;
  qianZhanggui: number;
  sunYaren: number;
  luZhanggui: number;
  heZhangfang: number;
  zhaoXingshang: number;
  jinWanlou: number;
  wumingKe: number;
  guiShouZhou: number;
  heiPaoKe: number;
  mengPopo: number;
  youYuanKe: number;
}
export type ContactKey = keyof ContactsState;

export interface GardenPlot {
  herbId: string | null;
  plantedDay: number;
  readyDay: number;
}

export interface RaidChoice {
  option: 'bribe' | 'resist';
  detail: string;
}

export interface CodexReward {
  id: string;
  name: string;
  text: string;
  merit?: number;
  clean?: number;
  reputation?: number;
}

/** ===== v1.7 破产救济 ===== */
export interface Debt {
  amount: number;
  dueMonth: number;
  source: 'magicPatron';
}

export interface ReliefUsed {
  scavengeDay: number;
  laborCount: number;
  pawnCount: number;
  loanCount: number;
}

/** ===== v1.8 阶段与托管 ===== */
export type StageId = 1 | 2 | 3 | 4 | 5;
export type TrusteeKind = 'purchase' | 'brew' | 'deliver';

export type NpcEffect = 'float' | 'diarrhea' | 'glow' | 'sneeze';
export interface NpcStatus {
  id: string;
  effect: NpcEffect;
  remainingMonths: number;
}
export type OfficeRole = 'regulator' | 'appraiser' | 'courierEnvoy';
export type TrusteePref = {
  herbClass?: string;
  route?: Route | 'highValue';
  recipeId?: string;
};
export interface TrusteeTask {
  label: string;
  etaDays: number;
  status: '采购中' | '开炉中' | '运货中' | '空闲' | '失误';
}
/**
 * v2.47 V47-06：本月动作排期。月初账期（或设岗时）重建，动作按 days 里的日期
 * 随 spendDays 逐日执行，月志写真实当天，与月底账单逐日对齐。
 */
export interface TrusteeshipPlan {
  /** 排期所属月份（doAudit 里 month 已 +1，即新月） */
  month: number;
  /** 执行日（升序，1~29，已去重） */
  days: number[];
  /** 已执行数量 */
  done: number;
}

export interface Trusteeship {
  discipleId: string;
  kind: TrusteeKind;
  pref?: TrusteePref;
  sprite?: string;
  lastTarget?: string;
  task?: TrusteeTask;
  recentFail?: string;
  /** v2.47 V47-06：本月排期；运货不用此字段 */
  plan?: TrusteeshipPlan;
  /** v2.47 V47-06：本弟子最近一次成功开炉产出，失误时降这一份 */
  lastProductRef?: { id: string; quality: Quality; effects: string[] };
}

/**
 * v2.43 V43-19：托管运货改为弟子自动随机跑单。
 * travel 阶段结束结算因果并转 rest；rest 结束再排下一轮。
 */
export interface TrusteeRun {
  discipleId: string;
  phase: 'travel' | 'rest';
  daysLeft: number;
  /** v2.47 V47-04：本趟总天数，用于算「第 N/M 天」与百分比；老档缺失按 daysLeft 兜底 */
  totalDays?: number;
  clientName: string;
  productName: string;
  /** 本次收益（因果灵石）；失误为 0 */
  cause: number;
  /** 失误标记，用于阿墨播报与月志文案 */
  failed?: boolean;
}

export interface StageUnlock {
  fulfilled?: number;
  cleanTotal?: number;
  marketRank?: number;
  merit?: number;
  evidenceMin?: number;
  anyFaction?: number;
  manual?: boolean;
  /** v2.5 CR-01：经营满 N 月（s.month >= N+1 方可推进） */
  minMonths?: number;
}

export interface StageDef {
  id: StageId;
  name: string;
  unlockBatch?: string;
  unlock: StageUnlock | null;
  evidence: string | null;
  hint: string;
}

export interface JourneyEventOption {
  id: string;
  label: string;
  effects: {
    days?: number;
    clean?: number;
    heat?: number;
    karma?: number;
    cargo?: number;
    fightRoll?: boolean;
  };
}

export interface JourneyEvent {
  id: string;
  title: string;
  text: string;
  minHeat?: number;
  options: JourneyEventOption[];
}

/** ===== 状态 ===== */
export interface GameStats {
  fulfilledTotal: number;
  cleanLifetime: number;
}

/** ===== v2.0 奇方 / 季节 / 访客 / 任职 ===== */
export interface OddRecipe {
  id: string;
  name: string;
  kind: 'base' | 'linked';
  main: Record<string, number>;
  side: Record<string, number>;
  lead: Record<string, number>;
  heat: Heat;
  effect: NpcEffect | null;
  sideText: string;
  reward: { merit: number; reputation: number };
  unlockHint: string;
}

export interface SeasonalEvent {
  month: number;
  name: string;
  text: string;
  kind: string;
  magnitude: number;
  demandProduct: string | null;
}

export interface OfficeTaskDef {
  id: string;
  title: string;
  productId: string;
  minQuality: Quality;
  quantity: number;
  rewardTainted: number;
  faction: ContractFaction;
}

export interface OfficeDef {
  id: OfficeRole;
  name: string;
  desc: string;
  tasks: OfficeTaskDef[];
  /** v2.32 V32-11：月度保证金与声望维持线 */
  maintenanceFee: number;
  minReputation: number;
}

export interface VisitorOrder {
  id: string;
  type: 'normal' | 'odd';
  visitorName: string;
  productId: string;
  quality: Quality;
  quantity: number;
  price: number;
  expireDay: number;
  createdMonth: number;
}

export interface ReputationEntry {
  name: string;
  value: number;
  isPlayer?: boolean;
}

export interface OfficeState {
  role: OfficeRole | null;
  switchedMonth: number;
  tasks: string[];
  /** v2.32 V32-11：弹劾冷却至该月（含），migrate 老档补 0 */
  impeachedUntilMonth?: number;
}

export interface BalanceRules {
  trusteeship: {
    actionsByStage: Record<string, number>;
    feeMulByStage: Record<string, number>;
    baseFee: Record<TrusteeKind, number>;
    /** v2.39 V39-20：以阶位失误率为唯一数据源 */
    failRateByRank: Record<string, number>;
    shareRateByKind: Record<TrusteeKind, number>;
  };
  safetyStock: { monthsWindow: number; multiplier: number; defaultBase: number; noHistoryMul: number };
  overflowDiscount: { maxRatio: number | null; rate: number; hint?: string }[];
  /** v2.32 V32-09：按绝对超单数分档，与 quota 取值无关 */
  quotaOverflowByCount: { maxOver: number | null; rate: number; hint?: string }[];
  escort: { chanceMul: number; fightBonus: number };
  blackMarket: {
    startDay: number; endDay: number; cleanBonus: number;
    reputationBonus: number;
    chanceMul: number; chanceCap: number; order: string[];
  };
  npcStatus: { durationMonths: number; effects: NpcEffect[] };
  visitor: {
    normalPerDay: number; priceMulMin: number; priceMulMax: number; expiryDays: number;
    oddPerMonth: number; oddPriceMulCap: number; oddExpiryDays: number;
  };
  stageHold: { evalPerMonth: number; evalCap: number; hintAfterMonths: number };
  office: { switchCooldownMonths: number; tasksPerMonth: number };
  /** v2.3.4：招收灵仆规则 */
  recruit: {
    unlockStage: number;
    candidateCount: number;
    signingFee: number;
    refreshFee: number;
    maxDisciplesByStage: Record<string, number>;
    salaryOptions: number[];
  };
}

/** v2.38 V38-02：灵墟升格一阶定义 */
export interface VoidAscendDef {
  tier: 1 | 2 | 3;
  name: string;
  cost: number;
  /** 解锁所需幕数 */
  act: number;
  /** 一阶额外要求许愿池等级（缺省不要求） */
  wellLevel?: number;
  effect: string;
}

/** v2.38 V38-03：灵墟旧梦一段记忆 */
export interface VoidMemoryDef {
  id: number;
  title: string;
  cost: number;
  theme: string;
  text: string;
  /** 第 3、6 段附带的隐藏丹方线索（纯文本，不解锁丹方） */
  clue?: string;
}

/** v2.38：灵墟香火回收三件套数值表（src/data/void.json） */
export interface VoidRules {
  /** 仙盟常例：按幕取月费，字符串键 */
  guildDues: Record<string, number>;
  guildSeat: { acceptedLimitBonus: number; alliancePerMonth: number };
  ascend: VoidAscendDef[];
  memories: VoidMemoryDef[];
}

/** v2.32 V32-15：抵达飘字载荷（只读展示；序列化时剥离，不入存档） */
export interface ArrivalFlashPayload {
  paid: number;
  title: string;
  status: 'success' | 'discount' | 'fail';
}

/** v2.33 V33-06：静修挂起续跑状态（运行期字段，不参与存档迁移，可丢） */
export interface RestResume {
  /** 计划总天数（静修 N 天 = N；到月底 = 按月推算的实际天数） */
  planned: number;
  /** 已完成天数 */
  done: number;
  /** 是否「到月底」模式 */
  toMonthEnd: boolean;
  /** 原计划的起始月/日，用于小结文案 */
  startMonth: number;
  startDay: number;
}

export interface GameState {
  version: string;
  month: number;
  day: number;
  phase: 'title' | 'prologue' | 'playing' | 'hearing' | 'ending' | 'office';
  act: 1 | 2 | 3 | 4 | 5;
  stage: StageId;
  stageHold: boolean;
  stageHoldMonths: number;
  tianShi: string;
  resources: Resources;
  factions: FactionState;
  marketRank: number;
  sectRank: number;
  meritPoints: number;
  monthlyMeritGain: number;
  monthlyVirtueGain: number;
  reputation: number;
  courierHired: boolean;
  beastCaravan: boolean;
  heat: number;
  convertUsed: number;
  absolveUsed: number;
  budgetUsed: Record<ContractFaction, number>;
  fulfilledQuota: Record<ContractFaction, number>;
  sampleUsedThisMonth: Record<ContractFaction, boolean>;
  contacts: ContactsState;
  garden: GardenPlot[];
  codex: string[];
  recipeNames: Record<string, string>;
  escrow: number;
  debt: Debt | null;
  reliefUsed: ReliefUsed;
  stats: GameStats;
  trusteeship: Trusteeship[];
  /** v2.43 V43-19：托管运货在途/休息排程；旧档 migrate 补 [] */
  trusteeRuns?: TrusteeRun[];
  /** v2.0 新增状态 */
  unlockBatch: string;
  npcStatus: Record<ContactKey, NpcStatus[]>;
  office: OfficeState | null;
  visitorOrders: VisitorOrder[];
  visitorOddEnabled: boolean;
  visitorSeedDay: number;
  visitorOddMonth: number;
  /** v2.39 V39-11：本月已生成奇方求购条数，跨月清零；旧档 migrate 补 0 */
  visitorOddCount: number;
  reputationBoard: ReputationEntry[];
  stageEvalBonus: number;
  herbConsumption: Record<string, number[]>;
  blackMarketNoticeDay: number;
  disciples: Disciple[];
  /** v2.3.4：候选灵仆池（招募中，尚未入门） */
  candidates: DiscipleCandidate[];
  contracts: Contract[];
  products: Product[];
  shipments: Shipment[];
  monthLog: MonthLogEntry[];
  /** 12 味药材库存 */
  inventory: Record<string, number>;
  brew: BrewState;
  /** v2.42 V42-11：已解锁丹炉档位；旧档 migrate 补 [1] */
  furnaceUnlocked?: number[];
  /** v2.42 V42-11：按档位累计开炉次数（成败都计） */
  furnaceBrewCount?: Record<1 | 2 | 3 | 4, number>;
  /** v2.42 V42-11：全局累计炼丹次数（T2 解锁条件） */
  brewCount?: number;
  /** v2.39 V39-25：旧版九宫格字段已退场，读档迁移时按内联 cast 删除 */
  /** 最近一次开炉结算，仅用于弹窗显示，不写入存档 */
  lastAlchemyResult?: AlchemyResult | null;
  /** v2.42 V42-28：月底事件选项结算结果，App 弹信息框告知改了什么；点确认后清空 */
  pendingEventResult?: EventResultPayload | null;
  /** v2.3 CR-06：炼丹历史，永久保留，随存档持久化 */
  alchemyLog: AlchemyLogEntry[];
  evidence: string[];
  flags: Record<string, boolean | number | string | string[] | AuditFlagValue
    | Record<ContractFaction, boolean> | Record<TrusteeKind, number> | JourneyEvent
    | ArrivalFlashPayload | RestResume | null>;
  ending: string | null;
  log: string[];
  /** 当前使用的存档槽位（v2.45 起可 >99；槽 6 为每月自动槽） */
  saveSlot: number;
  /** v2.5 CR-07：结局后是否处于自由经营模式 */
  freeRoam: boolean;
  /** v2.5 CR-07：结局快照摘要（首次结局时记录） */
  endingSnapshot: EndingSnapshot | null;
  /** v2.45 V44-12：只读会话标记，仅存内存、不写入存档文件 */
  readOnly?: boolean;
}

/**
 * v2.42 V42-28：月底事件选择后的结算摘要。
 * lines 直接取 applyEventEffects 的返回（已含中文参数名与增减值），点确认后清空。
 */
export interface EventResultPayload {
  /** 事件标题，如「天衡司巡查」 */
  title: string;
  /** 结果倾向：good 绿框 / bad 红框 */
  tone: 'good' | 'bad';
  /** 玩家所选项的文案 */
  choice: string;
  /** 参数变动明细，逐条一行 */
  lines: string[];
  /** v2.48 V48-02：来源事件 id，用于结果框贴同一张叙事切片；旧档缺失走 '' 兜底 */
  eventId?: string;
}

/** v2.5 CR-07：结局快照摘要 */
export interface EndingSnapshot {  ending: string;
  month: number;
  stage: number;
  merit: number;
  karma: number;
  marketRank: number;
  sectRank: number;
  evidence: number;
  savedAt: string;
}

/** v2.5 CR-08：存档槽位摘要 */
export interface SaveSlotInfo {
  slot: number;
  month: number;
  act: number;
  stage: number;
  stageName: string;
  phase: string;
  ending?: string | null;
  /** v2.21：真实保存时刻（本机时间），YYYY-MM-DD HH:mm；旧档缺失为空串 */
  savedAt: string;
  /** v2.22：时间来源，save=真实写盘，migration=旧档首次识别 */
  savedAtSource: 'save' | 'migration' | '';
  /** v2.21：存档时的游戏内月/日 */
  saveMonth: number;
  saveDay: number;
  /** v2.21：是否为每月自动槽（槽 6） */
  isAuto: boolean;
  /** v2.21：自动槽归属的手动槽；仅 isAuto 有意义 */
  originSlot: number;
}

/** v2.5 CR-08：结局快照读档条目 */
export interface EndingSnapshotInfo extends EndingSnapshot {
  slot: number;
}

export interface ComponentDef {
  id: string;
  name: string;
  element: Element;
  baseQuality: number;
  effects: string[];
}

export interface ProductDef {
  id: string;
  name: string;
  quality: Quality;
  effects: string[];
}

export interface MonthDef {
  month: number;
  name: string;
  boost: Element | 'all';
  /** v2.1 CR-03：丹房天气名与炉温修正（-10 / 0 / +10） */
  weather?: string;
  tempMod?: number;
  labelCn?: string;
  formationBonusMultiplier?: number;
  karmaPerMonth?: number;
}

export interface MeritActionDef {
  id: string;
  name: string;
  taintedCost: number;
  cleanGain: number;
  meritGain: number;
  factionDelta: Partial<FactionState>;
  karmaGain?: number;
  kind?: 'convert' | 'absolve';
  cleanCost?: number;
  absolveQuotaCost?: number;
  desc: string;
}

export interface EventEffect {
  tainted?: number;
  clean?: number;
  merit?: number;
  karma?: number;
  reputation?: number;
  factions?: Partial<FactionState>;
  contacts?: Partial<ContactsState>;
  evidence?: string[];
  delay?: number;
  log?: string;
  /** v2.32 V32-18：显式结果倾向（A8 拍板），不解析 messages 中文；缺省按数值符号兜底 */
  resultTone?: 'good' | 'bad';
}

export interface EventOption {
  id: string;
  label: string;
  effects: EventEffect;
}

export interface GameEvent {
  id: string;
  title: string;
  text: string;
  options: EventOption[];
}

export interface EndingDef {
  id: string;
  name: string;
  text: string;
}

export interface AssistantDef {
  name: string;
  title: string;
  greeting: string;
  topics: { id: string; label: string }[];
  chats: string[];
  fallbackTip: string;
  seasonLines?: string[];
  blackMarketLine?: string;
  oddRecipeLines?: string[];
  oddQuip?: string;
  stageUpgradeLine?: string;
  cashWarningLine?: string;
  /** v2.32 V32-06/09/19/24：相冲突侃 / 买家播报 / 月末总结（纯展示） */
  clashQuip?: string;
  buyerUnlockLine?: string;
  budgetRiseLine?: string;
  residueLine?: string;
  /** v2.32 V32-09：履约超额提示（7 单以上档） */
  quotaOverflowLine?: string;
  auditSummary?: string;
  verbosity?: { more: string; normal: string; less: string };
}

export interface HeatRules {
  threshold: number;
  bribeCost: number;
  delta: Record<string, number>;
  convertQuotaBase: number;
  convertQuotaPerMerit: number;
  /** v2.21 CR-06：许愿池解锁条件与加成 */
  highConvertRatio: number;
  highConvertMonths: number;
  wishingWellCost: number;
  wishingWellQuotaBonus: number;
  wishingWellMultiplier: number;
  /** v2.32 V32-01/04/05：许愿池 Lv0~3 配置（索引=等级），旧三字段仅兼容读取 */
  wishingWellLevelCosts: number[];
  wishingWellLevelQuota: number[];
  wishingWellLevelMultipliers: number[];
  /** v2.32 V32-05：身份/声望对四项转换倍率的加成 */
  meritRankBonusPerRank: number;
  meritReputationBonusPer50: number;
  /** v2.32 V32-02：买家远近系数 */
  factionDistance: Record<ContractFaction, number>;
  absolveQuotaBase: number;
  absolveQuotaPerMerit: number;
  karmaPerHundredTainted: number;
  karmaCap: number;
  journeyHeatThreshold: number;
  journeyHeatBonus: number;
}

export interface ReliefRules {
  triggerClean: number;
  scavenge: { oncePerDay: boolean; lowTierHerbs: string[]; inventoryCap: number; amount: [number, number]; days: number };
  labor: { perMonth: number; baseClean: number; rankBonus: number; rankCap: number; days: [number, number] };
  pawn: { perMonth: number; cleanTrigger: number; rate: number; cap: number; herbCount: number; productValuePerQuality: number };
  loan: { perRun: number; perMonth?: number; cleanTrigger: number; minRelation: number; gain: number; repay: number; heat: number; merit: number; karmaPerTwentyShort: number; karmaCap: number };
}

export interface TrusteeshipRules {
  rank1: { kinds: TrusteeKind[]; feeMul: number; failRate: number };
  rank2: { kinds: TrusteeKind[]; feeMul: number; failRate: number };
  rank3: { kinds: TrusteeKind[]; feeMul: number; failRate: number };
  maxActivePerMonth: number;
  /** v2.0：新增环节配置，旧字段保留兼容读档 */
  kinds?: Record<TrusteeKind, TrusteeKind[]>;
  spritePoints?: Record<TrusteeKind, string>;
}

export interface JourneyConfig {
  baseChance: { short: number; long: number };
  /** v2.39 V39-19：阈值与加成统一读 heatRules，本配置不再持有第二数据源 */
  events: JourneyEvent[];
}

export interface ContractRules {
  perFaction: number;
  minAvailable: number;
  refillMin: number;
  refillMax: number;
  budgetBase: Record<ContractFaction, number>;
  quotaBase: number;
  loyalRank: number;
  loyalMultiplier: number;
  overflowRate: number;
  /** v2.39 V39-23：折扣唯一数据源为 BALANCE.overflowDiscount，孤立 discountTiers 已删除 */
  /** v2.32 V32-22：势力预算锚定用最高品质档（显式配置，不从客户表推导） */
  budgetTopQuality: Record<ContractFaction, number>;
}

export type Action =
  | { type: 'NEW_GAME'; slot?: number }
  | { type: 'LOAD_GAME' }
  | { type: 'LOAD_GAME_SLOT'; slot: number }
  | { type: 'LOAD_ENDING_SNAPSHOT'; slot: number }
  | { type: 'FREE_ROAM' }
  | { type: 'START_PLAY' }
  | { type: 'ACCEPT_CONTRACT'; id: string }
  /** v2.25 CR-05：撤令（仅已接且未在途，惩罚声望 -3 / 关系 -2） */
  | { type: 'CANCEL_CONTRACT'; id: string }
  /** v2.3.3：离开榜文墙时统一结算本次接令耗时（整次只扣 1 天） */
  | { type: 'LEAVE_BOARD' }
  /** v2.19 CR-04/CR-05：进入榜文墙时刷新榜文（作废过期 + 补足每类） */
  | { type: 'ENTER_BOARD' }
  | { type: 'ADD_HERB'; herbId: string; slot: HerbSlot }
  | { type: 'REMOVE_HERB'; herbId: string; slot: HerbSlot }
  | { type: 'SET_HEAT'; heat: Heat }
  | { type: 'BUY_HERB'; herbId: string; qty: 1 | 5 }
  /** v2.16：离开药材铺时统一结算本次采购耗时（整次只扣 1 天） */
  | { type: 'LEAVE_HERB_SHOP' }
  | { type: 'SELL_DREGS' }
  | { type: 'CRAFT' }
  | { type: 'SELECT_FURNACE'; tier: 1 | 2 | 3 | 4 }
  | { type: 'UNLOCK_FURNACE'; tier: 1 | 2 | 3 | 4 }
  | { type: 'CLEAR_ALCHEMY_RESULT' }
  | { type: 'DISPATCH'; contractIds: string[]; courier: Courier; route: Route; escort?: boolean }
  | { type: 'RESOLVE_ARRIVAL'; shipmentId: string }
  | { type: 'APPLY_HAGGLE'; shipmentId: string; tier: 0 | 1 | 2 }
  | { type: 'TOGGLE_COURIER' }
  | { type: 'TOGGLE_BEAST_CARAVAN' }
  | { type: 'DO_MERIT'; actionId: string }
  | { type: 'PROMOTE_DISCIPLE'; discipleId: string }
  | { type: 'DISMISS_DISCIPLE'; discipleId: string }
  | { type: 'RECRUIT_DISCIPLE'; candidateId: string }
  | { type: 'REFRESH_CANDIDATES' }
  | { type: 'ENSURE_CANDIDATES' }
  | { type: 'RUN_AUDIT' }
  | { type: 'RESOLVE_EVENT'; optionId: string; shipmentId?: string }
  /** v2.42 V42-28：关闭月底事件结果信息框 */
  | { type: 'DISMISS_EVENT_RESULT' }
  | { type: 'RESOLVE_RAID'; optionId: string }
  | { type: 'RESOLVE_JOURNEY'; choiceId: string }
  | { type: 'DISMISS_JOURNEY_RESULT' }
  | { type: 'REMOVE_FAILED_SHIPMENT'; shipmentId: string }
  | { type: 'DISMISS_EVENT' }
  /** v2.43 V43-05：玩家确认关闭月末账期弹窗后才清挂起标志并续跑静修 */
  | { type: 'DISMISS_AUDIT_RESULT' }
  | { type: 'PLANT_HERB'; plotIndex: number; herbId: string }
  | { type: 'HARVEST_PLOT'; plotIndex: number }
  | { type: 'NAME_RECIPE'; key: string; name: string }
  | { type: 'SCAVENGE' }
  | { type: 'DO_LABOR' }
  | { type: 'PAWN_ASSET'; kind?: 'product' | 'herb'; id?: string }
  | { type: 'TAKE_LOAN' }
  | { type: 'ESCROW_TAINTED' }
  | { type: 'SAMPLE_LOYAL'; faction: ContractFaction }
  | { type: 'ADVANCE_STAGE' }
  | { type: 'HOLD_STAGE' }
  | { type: 'REQUEST_HEARING' }
  | { type: 'SET_TRUSTEE'; discipleId: string; kind: TrusteeKind | null }
  | { type: 'SET_TRUSTEE_PREF'; discipleId: string; pref: TrusteePref }
  | { type: 'SET_ENDING'; id: string }
  | { type: 'CLAIM_VISITOR'; id: string }
  | { type: 'TOGGLE_VISITOR_ODD' }
  | { type: 'SET_OFFICE'; role: OfficeRole | null }
  | { type: 'COMPLETE_OFFICE_TASK'; taskId: string }
  | { type: 'DECLARE_ENDING' }
  | { type: 'SET_ASSISTANT_VERBOSITY'; level: 'more' | 'normal' | 'less' }
  | { type: 'SET_ANIMATION'; enabled: boolean }
  | { type: 'APPLY_RECIPE'; codexId: string; autoBuy: boolean }
  | { type: 'DEBUG_SET'; patch: Partial<GameState> }
  /** v2.15：载入文件式测试存档（只读内存，不写 localStorage） */
  | { type: 'LOAD_TEST_SAVE'; state: GameState; label?: string }
  /** v2.21 CR-05：玄圃玉功课学问，逐日静修 */
  | { type: 'REST_DAYS'; days: number; toMonthEnd?: boolean }
  /** v2.21 CR-06：功德堂修建许愿池 */
  | { type: 'BUILD_WISHING_WELL' }
  /** v2.38 V38-02：灵墟升格（按序升一阶，扣香火） */
  | { type: 'VOID_ASCEND' }
  /** v2.38 V38-03：修复下一段灵墟旧梦（按序，扣香火） */
  | { type: 'RESTORE_MEMORY' };
