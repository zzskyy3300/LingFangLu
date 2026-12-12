import type { GameState, Action, Shipment, ContractFaction, ContactKey, SaveSlotInfo, EndingSnapshotInfo, EndingSnapshot, RestResume, AuditFlagValue } from '../types/game';
import {
  freshState, getMonthConfig, clamp, getEvent, getHerb, getProductDef, getStage,
  MERIT_ACTIONS, INITIAL_INVENTORY, HERBS, SLOT_LIMIT, qualityName, factionName,
  monthLabel, evidenceName, HEAT_CONFIG, RELIEF,   MONTHS, ODD_RECIPES, weatherOf,
  BALANCE, getEnding, OFFICES, ASSISTANT, VOID, getFurnace, trusteeKindName
} from './data';
import { seedFrom, getSeed } from '../utils/rng';
import { resolveAlchemy, missingHerbs, findBrewDefByCodexId, buildBrewPlan, tastingLines } from './alchemy';
import { buyHerb, sellDregs } from './herbs';
import {
  generateContracts, refillContracts, dispatch as dispatchShipment, arrive,
  canAccept, contractLabel, applyFaction, factionKeyOf, isContractInTransit, acceptedLimit, heldLimit,
  expireStaleContracts, replenishContracts, pruneExpiredContracts
} from './contracts';
import { productStackKey } from './stock';
import { decideEvent, applyEventEffects, eventResultTone } from './events';
import { runAudit, AuditResult } from './economy';
import { getAvailableEndings } from './endings';
import {
  spendDays, costOf, addMonthLog, sortedChronicle, DAYS_PER_MONTH
} from './time';
import {
  buyerBudget, resetMarket, sampleLoyal, NPC_OF
} from './market';
import { addContact, haggle } from './contacts';
import { addHeat, checkRaid, resolveRaid } from './heat';
import { plant, harvest, absoluteDay } from './garden';
import {
  scavenge, doLabor, pawnAsset, takeLoan, settleDebt, resetRelief,
  escrowTainted, reliefVisible, canRelief
} from './relief';
import { stageReady, advanceStage, nextStage, requestHearing, accrueStageEval } from './stages';
import { seasonLine } from './season';
import { tickNpcStatus } from './npcStatus';
import { rollVisitors, claimVisitor, buildReputationBoard } from './visitors';
import { setOffice, declareEnding, completeOfficeTask, canEnterOffice, checkImpeachment } from './office';
import {
  setTrustee, setTrusteePref, settleTrusteeship, executeTrusteeship, buildTrusteePlans,
  ensureTrusteePlans, totalMonthlyFee, monthlyFee
} from './trusteeship';
import { rollJourney, resolveJourney } from './journey';
import {
  recruitDisciple, refreshCandidates, rollCandidates, recruitUnlocked,
  hiredCount, maxDisciples, overCap
} from './recruit';
import {
  guildDues, seatLimitBonus, ascendStatus, gardenTargetPlots,
  nextMemory, memoryRestored
} from './void';
// v2.38 V38-11~16：存档切到 exe 同级 sav/ 的加密文件；无桥时回退 localStorage
import {
  saveAvailable, readSlot, writeSlot, readEnding, writeEnding,
  fileLastSlot, setFileLastSlot, hasAnySaveFile, migrateToFiles, compactSlots, listSlotNumbers
} from './saveStore';

/** 自创丹名最大字数 */
const NAME_RECIPE_MAX = 8;

export const SAVE_KEY = 'sanxiu_flow_save_v1';        // 旧单键，保留兼容与备份
export const SLOT_KEY = (n: number) => `sanxiu_flow_slot_${n}`; // v2.21 CR-03：槽位键（含槽 6 每月自动）
export const ENDING_KEY = (n: number) => `sanxiu_ending_${n}`;  // v2.5 CR-07：结局快照独立键
const LAST_SLOT_KEY = 'sanxiu_flow_last_slot';
/** v2.45 V44-13：SLOT_COUNT 不再是上限，仅表示「两位补零的分界 99」 */
export const SLOT_COUNT = 99;
/** v2.45 V44-13：槽号实际上限（工程保险丝，等同「不限」） */
export const MAX_SLOT = Number.MAX_SAFE_INTEGER;
/** v2.45 V44-13：目录扫描的异常文件阈值（>100000 跳过不读） */
export const MAX_FILE_SLOT = 100000;
/** v2.50 预览版 P-V18：跨月快照独立成 00_auto.sav，自动槽标识改为 0，手动槽 1,2,3… 连续不跳号 */
export const AUTO_SLOT = 0;
/** v2.50 预览版 P-V18：手动槽钳制——只保 [1,MAX_SLOT]，自动槽 0 不再占用手动编号 */
export function clampManualSlot(n: number): number {
  return Math.min(MAX_SLOT, Math.max(1, Math.floor(Number(n) || 1)));
}

/** v2.45 V44-13：实际存在的手动槽号；有桥走目录扫描，无桥回退 localStorage 键前缀 */
function existingManualSlotNumbers(): number[] {
  const nums = new Set<number>();
  const listed = listSlotNumbers().slots;
  if (listed.length) listed.forEach(n => nums.add(n));
  else {
    try {
      for (const k of Object.keys(localStorage)) {
        const m = /^sanxiu_flow_slot_(\d+)$/.exec(k);
        if (!m) continue;
        const n = Number(m[1]);
        if (n >= 1 && n !== AUTO_SLOT && n <= MAX_FILE_SLOT) nums.add(n);
      }
      // 兼容非标准 localStorage（测试 mock 的键不在 Object.keys 中）：1~99 兜底扫描
      for (let n = 1; n <= 99; n++) {
        if (n !== AUTO_SLOT && localStorage.getItem(SLOT_KEY(n))) nums.add(n);
      }
    } catch { /* localStorage 不可用时静默 */ }
  }
  return [...nums].sort((a, b) => a - b);
}

/** v2.45 V44-13：实际存在的结局槽号 */
function existingEndingSlotNumbers(): number[] {
  const nums = new Set<number>();
  const listed = listSlotNumbers().endings;
  if (listed.length) listed.forEach(n => nums.add(n));
  else {
    try {
      for (const k of Object.keys(localStorage)) {
        const m = /^sanxiu_ending_(\d+)$/.exec(k);
        if (!m) continue;
        const n = Number(m[1]);
        if (n >= 1 && n <= MAX_FILE_SLOT) nums.add(n);
      }
      for (let n = 1; n <= 99; n++) {
        if (localStorage.getItem(ENDING_KEY(n))) nums.add(n);
      }
    } catch { /* 静默 */ }
  }
  return [...nums].sort((a, b) => a - b);
}
/** v2.21：把本机时间格式化为 YYYY-MM-DD HH:mm（本地时区） */
function saveTimeStamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/**
 * 测试存档模式（v2.15）：载入 tests/ending-saves 下的调试存档后开启。
 * 开启期间所有 localStorage 写入一律拦截，保证调试过程完全不碰玩家本地 3 槽存档。
 */
let saveSuppressed = false;
export function setSaveSuppressed(value: boolean): void { saveSuppressed = value; }
export function isSaveSuppressed(): boolean { return saveSuppressed; }

/** v2.21 CR-04 / v2.22：写入时打上真实保存时刻与游戏内月/日，避免读取时现取 */
function serialize(state: GameState): string {
  const { lastAlchemyResult: _ignored, ...persisted } = state;
  // v2.32 V32-15：抵达飘字只是当次视觉反馈，不写进存档
  const flags = { ...persisted.flags };
  delete (flags as Record<string, unknown>).pendingArrivalFlash;
  return JSON.stringify({
    ...persisted,
    flags,
    savedAt: saveTimeStamp(),
    savedAtSource: 'save',
    saveMonth: state.month,
    saveDay: state.day,
  });
}

/**
 * 写入指定槽位；同时写旧键作为兼容备份。
 * v2.21 CR-02：自动槽（槽 6）写入时记录 originSlot（归属的手动槽）。
 */
export function saveGameToSlot(state: GameState, slot: number): void {
  if (saveSuppressed || state.readOnly) return; // v2.45 V44-12：结局只读会话绝不写回
  // v2.50 预览版 P-V18：跨月快照用 0 标识，不能再被手动槽下限钳成 1
  const n = slot === AUTO_SLOT ? 0 : Math.min(MAX_SLOT, Math.max(1, Math.floor(Number(slot) || 1)));
  try {
    const originSlot = n === AUTO_SLOT
      ? clampManualSlot(Number(state.flags?.originSlot ?? state.saveSlot ?? 1))
      : 0;
    const toSave: GameState = n === AUTO_SLOT
      ? { ...state, saveSlot: n, flags: { ...state.flags, originSlot } }
      : { ...state, saveSlot: n };
    const data = serialize(toSave);
    // v2.38 V38-11~13：优先写加密文件；文件名决定槽位，写成功再同步索引
    if (saveAvailable()) {
      if (writeSlot(n, data)) {
        setFileLastSlot(n);
        return;
      }
      // 文件写入失败（如只读目录）：不静默丢档，保留 localStorage 旧路径
    }
    localStorage.setItem(SLOT_KEY(n), data);
    // v2.39 V39-16：自动槽不再覆盖 legacy 键，避免被 migrateLegacySave 伪装成槽 1
    if (n !== AUTO_SLOT) localStorage.setItem(SAVE_KEY, data);
    localStorage.setItem(LAST_SLOT_KEY, String(n));
  } catch {
    // Electron file:// 下 localStorage 可能被禁用，静默处理
  }
}

/** v2.21 CR-03：每月自动保存一次进度到槽 6；不改变当前手动槽归属 */
export function saveAutoSlot(state: GameState): void {
  if (saveSuppressed || state.readOnly) return;
  const manual = state.saveSlot === AUTO_SLOT
    ? clampManualSlot(Number(state.flags?.originSlot ?? 1))
    : clampManualSlot(state.saveSlot ?? 1);
  saveGameToSlot({ ...state, flags: { ...state.flags, originSlot: manual } }, AUTO_SLOT);
  // 恢复"上次使用槽位"为手动槽，避免"继续上次进度"指向自动槽
  if (saveAvailable()) setFileLastSlot(manual);
  else try { localStorage.setItem(LAST_SLOT_KEY, String(manual)); } catch { /* 静默 */ }
}

/**
 * v2.22 修复：自动槽缺失时补建一次快照。
 * 新开局/读档/任意一次写盘后，槽 6 都会立刻可见；之后仍由 doAudit 每月月初刷新。
 */
export function ensureAutoSlot(state: GameState): void {
  if (saveSuppressed || state.readOnly) return;
  if (saveAvailable()) {
    if (readSlot(AUTO_SLOT)) return; // 文件槽已有，不覆盖
    saveAutoSlot(state);
    return;
  }
  try {
    if (localStorage.getItem(SLOT_KEY(AUTO_SLOT))) return;
  } catch {
    return;
  }
  saveAutoSlot(state);
}

/** v2.21 CR-02：读档后退出的落盘槽；从自动槽读档时写回归属手动槽 */
export function effectiveSaveSlot(state: GameState): number {
  if (state.saveSlot === AUTO_SLOT) {
    return clampManualSlot(Number(state.flags?.originSlot ?? 1));
  }
  return clampManualSlot(state.saveSlot ?? 1);
}

/** 兼容旧调用：写入状态自身槽位（自动槽读档后写回归属手动槽） */
export function saveGame(state: GameState) {
  saveGameToSlot(state, effectiveSaveSlot(state));
  // v2.22：保证槽 6 在首次进入游戏/旧档升级后立即可见
  ensureAutoSlot(state);
}

/** v2.50 预览版 P-V17：存档唯一真源为 exe 同级 sav/，浏览器侧旧档不再回迁；函数保留仅为兼容外部调用 */
export function migrateLegacySave(): void {
  return;
}

/**
 * v2.50 预览版 P-V17：存档唯一真源为 exe 同级 sav/，浏览器侧旧档不再迁入。
 * 函数与导出保留以兼容外部脚本；启动初始化已不再调用，函数体内不做任何迁移写入。
 */
export function migrateSavesToFileIfNeeded(): void {
  return;
}

/**
 * v2.22：旧版存档没有保存时间字段，首次以新版打开时补记一个可读时间。
 * 注意：localStorage 不保留每个键的原始写入时间，旧档只能标为「首次识别」，
 * 从 v2.21 起真正写盘产生的时间仍以 savedAtSource='save' 为准。
 */
export function migrateSlotTimestamps(): void {
  if (saveSuppressed) return;
  const stamp = saveTimeStamp();
  for (const n of existingManualSlotNumbers()) {
    try {
      const raw = localStorage.getItem(SLOT_KEY(n));
      if (!raw) continue;
      const s = JSON.parse(raw) as GameState & {
        savedAt?: string; savedAtSource?: string; saveMonth?: number; saveDay?: number;
      };
      if (!s || typeof s.month !== 'number') continue;
      if (typeof s.savedAt === 'string' && s.savedAt
        && typeof s.saveMonth === 'number' && typeof s.saveDay === 'number') continue;
      s.savedAt = stamp;
      s.savedAtSource = 'migration';
      s.saveMonth = typeof s.saveMonth === 'number' ? s.saveMonth : s.month;
      s.saveDay = typeof s.saveDay === 'number' ? s.saveDay : (typeof s.day === 'number' ? s.day : 0);
      localStorage.setItem(SLOT_KEY(n), JSON.stringify(s));
    } catch {
      // 静默
    }
  }
}

/** 读取单个槽位摘要；空槽 / 损坏槽返回空条目 */
function readSlotInfo(n: number): SaveSlotInfo {
  const empty: SaveSlotInfo = {
    slot: n, month: 0, act: 0, stage: 0, stageName: '', phase: '', ending: null,
    savedAt: '', savedAtSource: '', saveMonth: 0, saveDay: 0,
    isAuto: n === AUTO_SLOT, originSlot: 0
  };
  try {
    const raw = saveAvailable() ? readSlot(n) : localStorage.getItem(SLOT_KEY(n));
    if (!raw) return empty;
    const s = JSON.parse(raw) as GameState & {
      savedAt?: string; savedAtSource?: string; saveMonth?: number; saveDay?: number;
    };
    return {
      slot: n,
      month: typeof s.month === 'number' ? s.month : 0,
      act: typeof s.act === 'number' ? s.act : 1,
      stage: typeof s.stage === 'number' ? s.stage : 1,
      stageName: getStage((s.stage ?? 1) as GameState['stage']).name,
      phase: s.phase ?? 'playing',
      ending: s.ending ?? null,
      savedAt: typeof s.savedAt === 'string' ? s.savedAt : '',
      savedAtSource: s.savedAtSource === 'migration' ? 'migration'
        : (typeof s.savedAt === 'string' && s.savedAt ? 'save' : ''),
      saveMonth: typeof s.saveMonth === 'number' ? s.saveMonth : (typeof s.month === 'number' ? s.month : 0),
      saveDay: typeof s.saveDay === 'number' ? s.saveDay : 0,
      isAuto: n === AUTO_SLOT,
      originSlot: clampManualSlot(Number(s.flags?.originSlot ?? 1))
    };
  } catch { return empty; }
}

/** v2.45 V44-13：实际存在的手动槽 + 末尾一个空槽 + 自动槽（不再固定 99 条） */
export function listSlots(): SaveSlotInfo[] {
  const out: SaveSlotInfo[] = [];
  const nums = existingManualSlotNumbers();
  for (const n of nums) {
    const info = readSlotInfo(n);
    if (info.month > 0) out.push(info);
  }
  const next = clampManualSlot((nums.length ? nums[nums.length - 1] : 0) + 1);
  out.push(readSlotInfo(next));
  out.push(readSlotInfo(AUTO_SLOT));
  return out;
}

/**
 * v2.44 V44-08：自动槽摘要（独立固定行用）。
 * 直接复用 listSlots() 中 isAuto 的那一条，避免重复读盘逻辑。
 */
export function listAutoSlot(): SaveSlotInfo | null {
  return listSlots().find(s => s.isAuto) ?? null;
}

/** 最近使用槽位（v2.38 有桥时读 00_index.sav） */
export function lastSlot(): number {
  if (saveAvailable()) return fileLastSlot();
  try { return Math.min(MAX_SLOT, Math.max(1, Math.floor(Number(localStorage.getItem(LAST_SLOT_KEY)) || 1))); }
  catch { return 1; }
}

/** 从完整 GameState 取 9 字段摘要（兼容列表 / 内存显示） */
function endingSummary(g: GameState, savedAt: string): EndingSnapshot {
  return {
    ending: typeof g.ending === 'string' ? g.ending : '',
    month: g.month,
    stage: g.stage,
    merit: g.resources.merit,
    karma: g.resources.karma,
    marketRank: g.marketRank ?? 0,
    sectRank: g.sectRank ?? 0,
    evidence: g.evidence?.length ?? 0,
    savedAt: savedAt || ''
  };
}

/** v2.45 V44-12：结局档落盘为完整 GameState，返回值仍是 9 字段摘要 */
export function saveEndingSnapshot(s: GameState): EndingSnapshot | null {
  if (!s.ending) return null;
  const slot = Math.min(MAX_SLOT, Math.max(1, Math.floor(Number(s.saveSlot) || 1)));
  const snap = endingSummary(s, new Date().toISOString());
  if (saveSuppressed || s.readOnly) return snap;
  const { readOnly: _readonly, ...clean } = s;
  const text = serialize({ ...clean, ending: s.ending, saveSlot: slot });
  if (saveAvailable() && writeEnding(slot, text)) return snap;
  try { localStorage.setItem(ENDING_KEY(slot), text); } catch { /* 静默 */ }
  return snap;
}

/** 列出所有结局档摘要；完整档与旧 9 字段档均兼容 */
export function listEndingSnapshots(): EndingSnapshotInfo[] {
  const out: EndingSnapshotInfo[] = [];
  for (const n of existingEndingSlotNumbers()) {
    try {
      const raw = saveAvailable() ? readEnding(n) : localStorage.getItem(ENDING_KEY(n));
      if (!raw) continue;
      const parsed = JSON.parse(raw) as GameState & EndingSnapshot;
      let snap: EndingSnapshot;
      if (parsed.resources && typeof parsed.resources === 'object') {
        snap = endingSummary(parsed as GameState, String((parsed as any).savedAt ?? ''));
      } else {
        snap = parsed as EndingSnapshot;
      }
      if (typeof snap.ending !== 'string' || !snap.ending) continue;
      out.push({ ...snap, slot: n });
    } catch { /* 静默 */ }
  }
  return out;
}

/** 校验存档里挂起的途中事件结构是否完整（v2.3.3） */
function isValidJourneyEvent(ev: unknown): boolean {
  if (!ev || typeof ev !== 'object') return false;
  const e = ev as { id?: unknown; title?: unknown; options?: unknown };
  if (typeof e.id !== 'string' || !e.id) return false;
  if (typeof e.title !== 'string' || !e.title) return false;
  if (!Array.isArray(e.options) || e.options.length === 0) return false;
  return e.options.every(o => {
    const opt = o as { id?: unknown; label?: unknown; effects?: unknown };
    return typeof opt.id === 'string' && !!opt.id
      && typeof opt.label === 'string' && !!opt.label
      && !!opt.effects && typeof opt.effects === 'object';
  });
}

/** 一次性迁移：v1.02 / v1.3 / v1.4 / v1.5-1.8 旧存档 → v1.06 */
export function migrate(raw: GameState): GameState {
  const next: GameState = { ...raw };

  // 基础字段兜底
  next.day = typeof next.day === 'number' ? next.day : 1;
  next.inventory = { ...INITIAL_INVENTORY, ...(next.inventory ?? {}) };
  if (!next.brew) next.brew = { inputs: [], heat: 'medium' };
  // v2.42 V42-11：丹炉档位字段迁移（旧档初始 T1 / 仅 T1 解锁 / 各档次数 0）
  next.brew.furnaceTier = next.brew.furnaceTier ?? 1;
  next.furnaceUnlocked = Array.isArray(next.furnaceUnlocked) ? next.furnaceUnlocked : [1];
  next.furnaceBrewCount = {
    1: Number(next.furnaceBrewCount?.[1] ?? 0), 2: Number(next.furnaceBrewCount?.[2] ?? 0),
    3: Number(next.furnaceBrewCount?.[3] ?? 0), 4: Number(next.furnaceBrewCount?.[4] ?? 0)
  };
  next.brewCount = typeof next.brewCount === 'number' ? next.brewCount
    : Array.isArray(next.alchemyLog) ? next.alchemyLog.length : 0;

  // v1.4 炼丹字段迁移（旧九宫格 → 三步炼丹）
  const isNew = !!raw.brew && !!raw.inventory
    && Object.prototype.hasOwnProperty.call(raw.inventory, 'HERB_ZIXIAOZHI')
    && !(raw as { formation?: unknown }).formation;
  if (!isNew) {
    delete (next as { formation?: unknown }).formation;
    next.flags = {
      ...next.flags,
      failStreak: 0,
      potionDregs: Number((next.flags as Record<string, unknown>).potionDregs ?? 0)
    };
    const OLD_EFFECT: Record<string, string> = {
      qingxin: 'qingxin', huichun: 'huadu', ningshen: 'huiqi',
      fengrui: 'humai', baoyan: 'baolie', chilie: 'baolie'
    };
    const OLD_NAME: Record<string, string> = {
      P01: '清心丹', P02: '解毒丹', P03: '回气丹', P04: '护脉丹', P05: '暴烈丹'
    };
    const mapEffects = (list: string[] | undefined) =>
      (list ?? []).map(e => {
        const m = /^(.+?)_(i|ii|iii)$/.exec(e);
        return m ? `${OLD_EFFECT[m[1]] ?? m[1]}_${m[2]}` : (OLD_EFFECT[e] ?? e);
      });
    next.products = (next.products ?? []).map(p => ({
      ...p, name: OLD_NAME[p.id] ?? p.name, effects: mapEffects(p.effects)
    }));
    next.contracts = (next.contracts ?? []).map(c => ({
      ...c, preferredEffects: mapEffects(c.preferredEffects)
    }));
  }

  next.disciples = (next.disciples ?? []).map(d => ({ ...d, rank: d.rank ?? 1 }));
  // v2.3.4：旧档保留原有灵仆；候选池补齐为空数组
  next.candidates = next.candidates ?? [];
  next.contracts = (next.contracts ?? []).map(c => ({
    ...c, preferredEffects: c.preferredEffects ?? [], loyal: c.loyal ?? false
  }));

  // v1.5：时间制
  if (typeof next.day !== 'number') next.day = 1;
  if (!Array.isArray(next.shipments)) next.shipments = [];
  if (!Array.isArray(next.monthLog)) next.monthLog = [];
  next.shipments = next.shipments.map(s => ({
    ...s,
    contractIds: s.contractIds ?? (s.contractId ? [s.contractId] : []),
    elapsedDays: s.elapsedDays ?? 0,
    presetSuccess: s.presetSuccess ?? true,
    // v2.35 V35-02：老档没有该字段就留空，抵达弹窗不显示成功率那一行
    presetRate: typeof s.presetRate === 'number' ? s.presetRate : undefined,
    note: s.note ?? '',
    // v2.3.3 BUGFIX：保留运单上已挂起的途中事件。
    // 旧实现在这里强制 pendingEvent: null，导致玩家在事件弹窗前关掉游戏，
    // 回来后事件直接消失（运单继续走，没有任何提示）。改为只清掉结构不合法的事件。
    pendingEvent: isValidJourneyEvent(s.pendingEvent) ? s.pendingEvent : null,
    // v2.42 V42-18：旧档补默认 0（绝对日从 1 起算，0 表示从未触发）
    lastEventDay: typeof s.lastEventDay === 'number' ? s.lastEventDay : 0
  }));

  // v1.6：经济节流
  if (typeof next.heat !== 'number') next.heat = 0;
  if (typeof next.convertUsed !== 'number') next.convertUsed = 0;
  if (typeof next.absolveUsed !== 'number') next.absolveUsed = 0;
  next.budgetUsed = { ...{ sect: 0, guild: 0, ghost: 0 }, ...(next.budgetUsed ?? {}) };
  next.fulfilledQuota = { ...{ sect: 0, guild: 0, ghost: 0 }, ...(next.fulfilledQuota ?? {}) };
  next.sampleUsedThisMonth = { ...{ sect: false, guild: false, ghost: false }, ...(next.sampleUsedThisMonth ?? {}) };
  const contactInitial = {
    sectElder: 20, official: 15, magicPatron: 10, allianceWitness: 30,
    zhouMing: 10, liuZhanglao: 10, suQinglan: 10, chenZhishi: 10, wuDantong: 10,
    qianZhanggui: 10, sunYaren: 10, luZhanggui: 10, heZhangfang: 10, zhaoXingshang: 10, jinWanlou: 10,
    wumingKe: 10, guiShouZhou: 10, heiPaoKe: 10, mengPopo: 10, youYuanKe: 10
  } as GameState['contacts'];
  next.contacts = { ...contactInitial, ...(next.contacts ?? {}) };
  // v2.38 V38-01/02/03：灵墟三件套默认值（老档补 0/false，不改任何既有数值）
  next.flags = next.flags ?? {};
  if (next.flags.voidTier === undefined) next.flags.voidTier = 0;
  if (next.flags.memoryRestored === undefined) next.flags.memoryRestored = 0;
  if (next.flags.guildSeatActive === undefined) next.flags.guildSeatActive = false;

  // v2.38 V38-02：药圃地块数 = 3 + 灵墟一阶加成。
  // 旧逻辑「长度 ≠3 就重置为 3」会把手上的第 4 块地打回 3 块，故改为按目标补齐；
  // 只补不裁，避免任何情况下误删已种植的地块。
  const targetPlots = gardenTargetPlots(next);
  if (!Array.isArray(next.garden)) next.garden = [];
  while (next.garden.length < targetPlots) {
    next.garden.push({ herbId: null, plantedDay: 0, readyDay: 0 });
  }
  if (!Array.isArray(next.codex)) next.codex = [];
  if (!next.recipeNames || typeof next.recipeNames !== 'object') next.recipeNames = {};

  // v1.7：破产救济
  if (next.debt === undefined) next.debt = null;
  if (!next.reliefUsed || typeof next.reliefUsed !== 'object') {
    next.reliefUsed = { scavengeDay: 0, laborCount: 0, pawnCount: 0, loanCount: 0 };
  } else {
    next.reliefUsed.scavengeDay = Number(next.reliefUsed.scavengeDay) || 0;
    next.reliefUsed.laborCount = Number(next.reliefUsed.laborCount) || 0;
    next.reliefUsed.pawnCount = Number(next.reliefUsed.pawnCount) || 0;
    next.reliefUsed.loanCount = Number(next.reliefUsed.loanCount) || 0;
  }

  // v1.8：阶段与托管
  if (typeof next.stage !== 'number') next.stage = Math.min(5, next.act ?? 1) as GameState['stage'];
  if (typeof next.stageHold !== 'boolean') next.stageHold = false;
  if (typeof next.stageHoldMonths !== 'number') next.stageHoldMonths = 0;
  if (!Array.isArray(next.trusteeship)) next.trusteeship = [];
  // v2.43 V43-16：旧档同一弟子若占多岗，只保留第一条（新规则一人一岗、同类可多人）
  const seenTrustee = new Set<string>();
  next.trusteeship = next.trusteeship.filter(t => {
    if (!t || seenTrustee.has(t.discipleId)) return false;
    seenTrustee.add(t.discipleId);
    return true;
  });
  // v2.43 V43-19：跑单排程字段兜底
  if (!Array.isArray(next.trusteeRuns)) next.trusteeRuns = [];
  if (typeof next.escrow !== 'number') next.escrow = 0;
  if (!next.stats || typeof next.stats !== 'object') {
    next.stats = { fulfilledTotal: 0, cleanLifetime: 0 };
  }
  // 旧档按月份补证据仅用于迁移兜底（新逻辑不再按月份发放）
  if (next.month >= 5 && !next.evidence.includes('E01')) next.evidence.push('E01');
  if (next.month >= 6 && !next.evidence.includes('E02')) next.evidence.push('E02');
  if (next.month >= 8 && !next.evidence.includes('E03')) next.evidence.push('E03');
  next.act = Math.min(5, next.stage) as 1 | 2 | 3 | 4 | 5;
  if (!next.flags.forceLoyalNext) {
    next.flags.forceLoyalNext = { sect: false, guild: false, ghost: false };
  }

  // v2.0：奇方 / 黑市 / 访客 / 任职 / 排班
  if (typeof next.unlockBatch !== 'string') next.unlockBatch = 'A1';
  const contactDefaults = Object.fromEntries(
    Object.keys(contactInitial).map(k => [k, [] as GameState['npcStatus'][ContactKey]])
  ) as GameState['npcStatus'];
  next.npcStatus = { ...contactDefaults, ...(next.npcStatus ?? {}) };
  if (next.office === undefined) next.office = null;
  if (!Array.isArray(next.visitorOrders)) next.visitorOrders = [];
  if (typeof next.visitorOddEnabled !== 'boolean') next.visitorOddEnabled = true;
  if (typeof next.visitorSeedDay !== 'number') next.visitorSeedDay = 0;
  if (typeof next.visitorOddMonth !== 'number') next.visitorOddMonth = 0;
  if (typeof (next as { visitorOddCount?: number }).visitorOddCount !== 'number') next.visitorOddCount = 0;
  if (!Array.isArray(next.reputationBoard)) next.reputationBoard = [];
  if (typeof next.stageEvalBonus !== 'number') next.stageEvalBonus = 0;
  if (!next.herbConsumption || typeof next.herbConsumption !== 'object') next.herbConsumption = {};
  if (typeof next.blackMarketNoticeDay !== 'number') next.blackMarketNoticeDay = 0;
  next.trusteeship = next.trusteeship.map(t => ({
    ...t,
    pref: t.pref ?? {},
    sprite: t.sprite ?? '灵仆',
    lastTarget: t.lastTarget ?? '',
    task: t.task ?? { label: '空闲', etaDays: 0, status: '空闲' },
    recentFail: t.recentFail ?? ''
  }));
  next.shipments = next.shipments.map(s => ({
    ...s,
    escort: s.escort ?? false,
    arrivalMonth: s.arrivalMonth ?? 0,
    arrivalDay: s.arrivalDay ?? 0
  }));
  next.contracts = next.contracts.map(c => ({ ...c, highValue: c.highValue ?? false }));
  if (next.phase === 'office') next.phase = 'playing';
  // v2.3.3：读档后若仍有挂起的途中事件，同步 pendingJourney 标记（弹窗队列据此恢复）
  next.flags.pendingJourney = next.shipments.some(s => !!s.pendingEvent);

  // v2.3：炼丹日志与天气词迁移（旧档 tianShi 可能是五行词）
  if (!Array.isArray(next.alchemyLog)) next.alchemyLog = [];
  if (typeof next.tianShi !== 'string' || !next.tianShi
    || !MONTHS.some(m => (m.weather ?? '') === next.tianShi)) {
    next.tianShi = weatherOf(next.month).weather;
  }
  // v2.3.3：接令耗时标记兜底
  if (typeof next.flags.boardAcceptPending !== 'boolean') next.flags.boardAcceptPending = false;

  // v2.3.3 BUGFIX：旧档 pendingStageUpgrade 存了整段 JSON，清洗成纯中文文案
  const rawUpgrade = next.flags.pendingStageUpgrade;
  if (typeof rawUpgrade === 'string' && rawUpgrade.trim().startsWith('{')) {
    try {
      const obj = JSON.parse(rawUpgrade) as { text?: string };
      next.flags.pendingStageUpgrade = typeof obj.text === 'string' ? obj.text : '';
    } catch {
      next.flags.pendingStageUpgrade = '';
    }
  }
  // v2.3.3：旧档「月费从 N 升至 N」改为「月费保持 N」
  if (typeof next.flags.pendingStageUpgrade === 'string') {
    next.flags.pendingStageUpgrade = next.flags.pendingStageUpgrade
      .replace(/月费从\s*(\d+)\s*升至\s*\1(?!\d)/g, '月费保持 $1');
  }
  // v2.5 CR-10：移除忠诚字段（旧档保留字段会被忽略）
  next.disciples = (next.disciples ?? []).map(d => {
    const { loyalty: _dropped, ...rest } = d as DiscipleWithLoyalty;
    return rest;
  });
  next.candidates = (next.candidates ?? []).map(c => {
    const { loyalty: _dropped, ...rest } = c as DiscipleWithLoyalty;
    return rest;
  });
  // v2.5 CR-08~09：槽位与自由经营字段兜底
  if (typeof next.saveSlot !== 'number' || next.saveSlot < 1 || next.saveSlot > MAX_SLOT) next.saveSlot = 1;
  if (typeof next.freeRoam !== 'boolean') next.freeRoam = false;
  if (next.endingSnapshot === undefined) next.endingSnapshot = null;
  // v2.32 V32-04：旧布尔存档 → 等级；此后只读 level，布尔仅作兼容镜像。
  // 按字段检测迁移，不用 parseFloat(version) 比较（"2.31" > "2.9" 会误判）。
  const rawWellLevel = Number((next.flags as Record<string, unknown>).wishingWellLevel);
  const wellLevel = Number.isInteger(rawWellLevel) && rawWellLevel >= 0 && rawWellLevel <= 5
    ? rawWellLevel
    : (next.flags.wishingWellBuilt === true ? 1 : 0);
  (next.flags as Record<string, unknown>).wishingWellLevel = wellLevel;
  next.flags.wishingWellBuilt = wellLevel >= 1;
  // v2.32 V32-11：弹劾冷却字段按字段检测补 0（不用版本号数值比较）
  if (typeof (next.flags as Record<string, unknown>).impeachedUntilMonth !== 'number') {
    (next.flags as Record<string, unknown>).impeachedUntilMonth = 0;
  }
  // v2.32 V32-24：客户登场播报记录（旧档补空数组，避免首次播报重复）
  if (!Array.isArray((next.flags as Record<string, unknown>).knownClients)) {
    (next.flags as Record<string, unknown>).knownClients = [];
  }
  // v2.50 预览版 P-V14：丹方揭示提示队列。旧档按当前幕视为已见，不补弹历史提示。
  const f = next.flags as Record<string, unknown>;
  if (!Array.isArray(f.pendingRecipeReveal)) f.pendingRecipeReveal = [];
  if (!Array.isArray(f.recipeRevealSeen)) {
    f.recipeRevealSeen = next.stage >= 4 ? ['P03', 'P04', 'P05']
      : next.stage === 3 ? ['P03', 'P04']
      : next.stage === 2 ? ['P03'] : [];
  }
  // v2.43 V43-05：跨月 / 结构非法的账期挂起标志在迁移时清理，避免旧档永久卡住静修
  sanitizePendingAudit(next);
  // v2.43 V43-11：旧档补写 Q_1/Q_2 图鉴（修复前残丹被过滤、品质前两格点不亮）。
  // 只写 codex 记录、不补发奖励；依据为当前存货中仍存在的 1~2 品残丹（历史已售出的无法追溯）。
  if ((next.flags as Record<string, unknown>).codexResidueBackfilled !== true) {
    const hasResidueLow = (next.products ?? []).some(p => p.isResidue && (p.quality === 1 || p.quality === 2));
    if (hasResidueLow) {
      for (const qid of ['Q_1', 'Q_2']) if (!next.codex.includes(qid)) next.codex.push(qid);
    }
    (next.flags as Record<string, unknown>).codexResidueBackfilled = true;
  }
  next.version = '2.50';
  return next;
}

/** 兼容：读旧档时可能带 loyalty 字段，迁移时剔除 */
type DiscipleWithLoyalty = GameState['disciples'][number] & { loyalty?: number };

export function loadGame(): GameState | null {
  // v2.50 预览版 P-V17：只读 sav/，不再回退浏览器侧单键旧档
  return loadGameFromSlot(lastSlot());
}

/** 从指定槽位读档 */
export function loadGameFromSlot(slot: number): GameState | null {
  try {
    // v2.50 预览版 P-V18：允许读跨月快照（0），手动槽仍从 1 起
    const n = slot === AUTO_SLOT ? 0 : Math.min(MAX_SLOT, Math.max(1, Math.floor(Number(slot) || 1)));
    // v2.38 V38-13：有桥时从文件读；文件名决定槽位，文件内 saveSlot 不作为准
    const raw = saveAvailable() ? readSlot(n) : localStorage.getItem(SLOT_KEY(n));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (typeof parsed.month !== 'number' || !parsed.resources) return null;
    const migrated = migrate(parsed);
    migrated.saveSlot = n;
    // v2.21 CR-02：从自动槽读档时带出归属手动槽，退出/回主菜单写回归属槽
    if (migrated.saveSlot === AUTO_SLOT) {
      const origin = clampManualSlot(Number(parsed.flags?.originSlot ?? 1));
      migrated.flags = { ...migrated.flags, originSlot: origin };
    }
    if (!saveSuppressed) {
      if (saveAvailable()) setFileLastSlot(migrated.saveSlot);
      else localStorage.setItem(LAST_SLOT_KEY, String(migrated.saveSlot));
    }
    // v2.22：旧档首次读档时即补上槽 6，避免标题页一直显示「每月自动 · 无存档」
    ensureAutoSlot(migrated);
    // v2.47 V47-06：读档发生在月中，补建当月排期（老档没有 plan 字段）
    ensureTrusteePlans(migrated);
    seedFrom(Number(migrated.flags?.seed) || 20261124);
    return migrated;
  } catch {
    return null;
  }
}

/** 读旧单键存档（兼容入口） */
function loadGameFromLegacy(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (typeof parsed.month !== 'number' || !parsed.resources) return null;
    const migrated = migrate(parsed);
    seedFrom(Number(migrated.flags?.seed) || 20261124);
    return migrated;
  } catch {
    return null;
  }
}

/** v2.45 V44-12：从结局档重建只读终局态——完整档直接 migrate，旧 9 字段档降级拼合；绝不写盘 */
export function stateFromEndingSnapshot(slot: number): GameState | null {
  try {
    const raw = saveAvailable() ? readEnding(slot) : localStorage.getItem(ENDING_KEY(slot));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState & EndingSnapshot;
    if (parsed.resources && typeof parsed.resources === 'object') {
      const base = migrate(parsed as GameState);
      base.phase = 'ending';
      base.saveSlot = slot;
      base.readOnly = true;
      base.endingSnapshot = endingSummary(base, String((parsed as any).savedAt ?? ''));
      seedFrom(Number(base.flags?.seed) || 20261124);
      return base;
    }
    const snap = parsed as EndingSnapshot;
    const base = freshState();
    base.phase = 'ending';
    base.ending = snap.ending;
    base.month = snap.month;
    base.stage = snap.stage as GameState['stage'];
    base.act = Math.min(5, snap.stage) as GameState['act'];
    base.resources.merit = snap.merit;
    base.resources.karma = snap.karma;
    base.marketRank = snap.marketRank;
    base.sectRank = snap.sectRank;
    base.evidence = new Array(snap.evidence).fill('E').map((_, i) => `E0${i + 1}`);
    base.saveSlot = slot;
    base.endingSnapshot = snap;
    base.readOnly = true;
    seedFrom(20261124);
    return base;
  } catch {
    return null;
  }
}

/** v2.45 V44-12：退出落盘——普通会话照旧；只读结局会话另存一个新槽，不覆盖原档 */
export function saveOnQuit(state: GameState): number {
  if (!state.readOnly) {
    saveGame(state);
    return state.saveSlot;
  }
  const taken = new Set(existingManualSlotNumbers());
  // 新槽号 = max(当前会话槽, 实际存在的手动槽最大值) + 1。
  // 不掺 lastSlot()：它可能指向已被删除 / 压缩掉的槽，会白白跳号。
  let n = Math.max(1, state.saveSlot, ...(taken.size ? [...taken] : [0])) + 1;
  while (taken.has(n)) {
    n++;
    if (n > MAX_FILE_SLOT) return -1;
  }
  const { readOnly: _readonly, ...clean } = state;
  const nextState: GameState = { ...clean, saveSlot: n };
  saveGameToSlot(nextState, n);
  ensureAutoSlot(nextState);
  return n;
}

/**
 * v2.19 CR-04/CR-05：保证榜文墙常满且不挂过期榜文。
 *
 * 调用点：开局（START_PLAY）、每次进入榜文墙（ENTER_BOARD）、每月月末推进后（doAudit）。
 *  1) CR-05：交期已过的**未接**榜文直接作废（不惩罚、不显示）；
 *  2) CR-04：补足每类榜文到满额，保证榜墙永不空。
 *
 * 不再以 contractsGeneratedForMonth 作为闸门——改为「按需补足」，
 * 避免旧档 flags 残留导致榜墙空白。
 *
 * @returns 本次新贴出的榜文份数
 */
function ensureContracts(state: GameState): number {
  // v2.43 V43-18：月初全量换榜文。上月的 available 一律作废，避免旧榜文
  // （含按旧幕底价算出的酬劳）一直占着位置不换；同月再次进入榜文墙不重复清空。
  if (state.flags.contractsGeneratedForMonth !== state.month) {
    for (const c of state.contracts) if (c.status === 'available') c.status = 'expired';
    state.flags.contractsGeneratedForMonth = state.month;
  }
  // CR-05：交期已过的未接榜文直接作废，不再显示
  expireStaleContracts(state);
  // CR-04：补足每类榜文（宗门关系 ≤ 20 时仍按 v2.1 CR-02 替换为商会大宗）
  return replenishContracts(state);
}

function log(state: GameState, msg: string) {
  state.log.push(msg);
  if (state.log.length > 200) state.log.shift();
}

/** v2.32 V32-04：许愿池等级读取（兼容旧布尔存档）；只读 level，布尔由 migrate/reducer 同步 */
export function getWellLevel(state: GameState): 0 | 1 | 2 | 3 | 4 | 5 {
  const raw = Number((state.flags as Record<string, unknown>).wishingWellLevel);
  if (Number.isInteger(raw) && raw >= 0 && raw <= 5) return raw as 0 | 1 | 2 | 3 | 4 | 5;
  return state.flags.wishingWellBuilt === true ? 1 : 0;
}

/** v2.32 V32-01：额度 = 基础 + 许愿池等级 + 功德 + 坊市身份 + 声望（声望负按 0） */
export function convertQuota(state: GameState): number {
  const wellQuota = HEAT_CONFIG.wishingWellLevelQuota[getWellLevel(state)] ?? 0;
  const rankPart = (state.marketRank - 1) * 200;
  const repPart = Math.floor(Math.max(0, state.reputation) / 10) * 50;
  const meritPart = Math.floor(state.resources.merit / HEAT_CONFIG.convertQuotaPerMerit);
  return HEAT_CONFIG.convertQuotaBase + wellQuota + rankPart + repPart + meritPart;
}

/** v2.32 V32-05：四项白名单（施粥棚取消例外） */
const WISHING_WELL_BOOST_IDS = new Set([
  'merit_porridge', 'merit_bridge', 'merit_shrine', 'merit_demon'
]);

/**
 * v2.32 V32-05：四项总倍率 = 许愿池倍率 × (1 + 身份加成 + 声望加成)
 * Lv0 恒 1；非白名单恒 1；声望负按 0。
 */
export function totalMultiplier(state: GameState, id: string): number {
  if (!WISHING_WELL_BOOST_IDS.has(id)) return 1;
  const level = getWellLevel(state);
  if (level < 1) return 1;
  const well = HEAT_CONFIG.wishingWellLevelMultipliers[level] ?? 1;
  const rankPart = (state.marketRank - 1) * HEAT_CONFIG.meritRankBonusPerRank;
  const repPart = Math.floor(Math.max(0, state.reputation) / 50) * HEAT_CONFIG.meritReputationBonusPer50;
  return well * (1 + rankPart + repPart);
}

function absolveQuota(state: GameState): number {
  return HEAT_CONFIG.absolveQuotaBase + Math.floor(state.resources.merit / HEAT_CONFIG.absolveQuotaPerMerit);
}

function applyMerit(state: GameState, actionId: string) {
  const def = MERIT_ACTIONS.find(a => a.id === actionId);
  if (!def) return;
  const isAbsolve = def.kind === 'absolve';
  // v2.32 V32-05：四项吃许愿池等级 + 身份/声望倍率；消业项/白名单外恒 1。
  // 功德、交情、业障、热度全部沿用原 def 值（魔门快渠业障/热度不变）。
  const mul = totalMultiplier(state, def.id);
  const taintedCost = Math.round(def.taintedCost * mul);
  if (state.resources.tainted < taintedCost) return;
  const cost = isAbsolve ? (def.absolveQuotaCost ?? def.taintedCost) : taintedCost;
  const quota = isAbsolve ? absolveQuota(state) : convertQuota(state);
  const used = isAbsolve ? state.absolveUsed : state.convertUsed;

  if (used + cost > quota) {
    log(state, isAbsolve ? '本月消业额度已尽，下月恢复' : '本月功德堂转化额度已尽，下月恢复');
    return;
  }
  if (isAbsolve && state.resources.clean < (def.cleanCost ?? 0)) return;
  if (isAbsolve && state.resources.karma <= 0) return;

  if (isAbsolve) state.absolveUsed += cost;
  else state.convertUsed += cost;

  state.resources.tainted -= taintedCost;
  if (isAbsolve) state.resources.clean -= (def.cleanCost ?? 0);

  // 先算原始香火，魔门 ≥70 的 ×1.2 在最后一步一次性乘，再取整（禁止二次取整）
  let rawClean = def.cleanGain * mul;
  if (def.id === 'merit_demon' && state.factions.magic >= 70) {
    rawClean *= 1.2;
    log(state, '魔门≥70：魔门快渠香火 +20%');
    addHeat(state, 'meritDemon', '魔门快渠转换');
  } else if (def.meritGain > 0) {
    addHeat(state, 'meritVirtue', `${def.name}行善`);
  }
  const cleanGain = Math.round(rawClean);
  state.resources.clean += cleanGain;
  state.stats.cleanLifetime += cleanGain;
  state.resources.merit += def.meritGain;
  state.monthlyVirtueGain += def.meritGain;
  if (def.karmaGain) {
    state.resources.karma = Math.max(0, state.resources.karma + def.karmaGain);
  }
  for (const [key, delta] of Object.entries(def.factionDelta)) {
    const k = key as keyof GameState['factions'];
    state.factions[k] = clamp(state.factions[k] + (delta ?? 0), 0, 100);
  }
  log(state, isAbsolve
    ? `${def.name}：因果 -${taintedCost}，香火 -${def.cleanCost ?? 0}，业障 ${def.karmaGain ?? 0}，功德 +${def.meritGain}`
    : `${def.name}：因果 -${taintedCost}，香火 +${cleanGain}${def.meritGain ? `，功德 +${def.meritGain}` : ''}${mul > 1 ? `（许愿池Lv${getWellLevel(state)} ×${Number(mul.toFixed(2))}）` : ''}`);
}

/** 月度结算：债务 → 突袭 → 账期 → 阶段推进，设置弹窗队列 */
function doAudit(state: GameState, overflow: number): GameState {
  const auditMonth = state.month;

  // v2.37 V37-03b：先算积压业障（手中因果），再让寄放回流。
  // 修复：回流若排在业障判定之前，寄放当月会被同一场结算再记一次业障，
  // 使「寄放免当期积压业障」的文案承诺失效。回流仍在本场月末发生，
  // 自下月起计入积压判定，归还时点（月末账期 → 下月第 1 天）不变。
  // 因果积压业障
  const idle = Math.floor(state.resources.tainted / 100);
  if (idle > 0) {
    const karma = Math.min(HEAT_CONFIG.karmaCap, idle * HEAT_CONFIG.karmaPerHundredTainted);
    state.resources.karma += karma;
    // v2.5 CR-05：补充积压机理说明
    addMonthLog(state, '因果积压', '未转因果灵石结算',
      `业障 +${karma}；手中因果每满 100 记业障 +1（每月上限 +5），去功德堂转化可避免`);
  }

  // 寄放回流（V37-03b：移到业障判定之后，寄存当月不再被重复判定）
  if (state.escrow > 0) {
    state.resources.tainted += state.escrow;
    addMonthLog(state, '寄放', '因果灵石回流', `${state.escrow} 重新计入`);
    state.escrow = 0;
  }

  // ① 债务结算
  settleDebt(state);

  // ② 天衡突袭判定
  if (checkRaid(state)) state.flags.pendingRaid = true;

  // 奇方状态：月末递减，到期移除
  tickNpcStatus(state);

  // 月末事件
  const eventId = decideEvent(state, auditMonth);
  const result = runAudit(state, eventId);

  // v2.19 CR-04：清理上个月作废的榜文记录（避免数组无限膨胀）
  // 放在「标记逾期」之前，保证本次刚作废的记录仍可被观测到（回归红线）
  pruneExpiredContracts(state);

  // v2.1 CR-02：交期已过的契约月底作废（声望 -5、关系 -5）；未到期跨月保留
  state.contracts.forEach(c => {
    const overdue = c.dueMonth < auditMonth;
    // v2.39 V39-03：在途契约不得在月末判逾期（货已扣、状态仍是 accepted）
    if (c.status === 'accepted' && overdue && !isContractInTransit(state, c.id)) {
      c.status = 'expired';
      state.reputation -= 5;
      applyFaction(state, factionKeyOf(c.faction), -5);
      addMonthLog(state, '榜文逾期', c.title, '逾期作废：声望 -5，关系 -5');
    } else if (c.status === 'available' && overdue) {
      // v2.19 CR-05：未接榜文交期已过 → 直接作废，不显示、不惩罚
      c.status = 'expired';
    }
  });

  result.chronicle = sortedChronicle(state);
  result.ledger = state.log.slice(-40);
  state.monthLog = [];

  // 月份推进（天时取模循环，无月数上限）
  state.month += 1;
  state.day = overflow + 1;
  // v2.19 CR-04：跨月补榜文 —— 新月榜文立即到位，榜文墙永不空
  ensureContracts(state);
  // v2.3 CR-08：天时字段仅供展示，统一使用修仙天气词
  state.tianShi = weatherOf(state.month).weather;
  const seasonText = seasonLine(state.month);
  if (seasonText) {
    state.flags.pendingSeasonLine = seasonText;
    addMonthLog(state, '季节', weatherOf(state.month).weather, seasonText);
  }

  // v2.32 V32-04：许愿池解锁计数（累计 2 个月达标，可中断；未达标不清零）
  // 判定在月初 convertUsed = 0 之前，每次按当月额度独立比较。
  const quotaForAudit = convertQuota(state);
  if (state.convertUsed >= Math.ceil(quotaForAudit * HEAT_CONFIG.highConvertRatio)) {
    const prev = Number(state.flags.highConvertStreak ?? 0) || 0;
    state.flags.highConvertStreak = Math.min(prev + 1, HEAT_CONFIG.highConvertMonths);
    if (Number(state.flags.highConvertStreak) >= HEAT_CONFIG.highConvertMonths) {
      state.flags.canBuildWishingWell = true;
    }
  }

  // 月初重置
  state.monthlyMeritGain = 0;
  state.monthlyVirtueGain = 0;
  state.flags.allianceWitnessUsedThisMonth = false;
  state.flags.ambushedThisMonth = false;
  state.convertUsed = 0;
  state.absolveUsed = 0;
  state.heat = 0;
  // v2.5 CR-05：阿墨因果提醒每月一次，月初清空
  state.flags.karmaReminderMonth = 0;
  resetMarket(state);
  resetRelief(state);
  rollVisitors(state);
  buildReputationBoard(state);
  for (const key of Object.keys(state.flags)) {
    if (key.startsWith('officeTask_')) state.flags[key] = false;
  }

  // v2.32 V32-11：声望低于维持线先弹劾，弹劾后当月不再收任职保证金
  checkImpeachment(state);

  // v2.38 V38-01：仙盟常例 —— 第三幕起每月固定规费，排在托管月费之前（地位成本优先）。
  // 缴足：席位保留（榜文上限 +1、散修盟 +5/月）；缴不足：一分不扣、不滚债、不罚业障，只暂停席位。
  // 单独成段而不并入下面的「月费与保证金」，避免被救济逻辑吞掉、也避免断缴时被部分扣除。
  const dues = guildDues(state.act);
  if (dues > 0) {
    if (state.resources.clean >= dues) {
      state.resources.clean -= dues;
      state.flags.guildSeatActive = true;
      state.factions.alliance = clamp(
        state.factions.alliance + VOID.guildSeat.alliancePerMonth, 0, 100
      );
      addMonthLog(state, '仙盟常例', '规费已缴',
        `香火 -${dues}；席位保留（榜文上限 +${VOID.guildSeat.acceptedLimitBonus}、散修盟 +${VOID.guildSeat.alliancePerMonth}）`);
    } else {
      state.flags.guildSeatActive = false;
      addMonthLog(state, '仙盟常例', '规费未缴',
        `需 ${dues}，现有 ${state.resources.clean}；本月不扣、不滚债，席位暂停（暂失榜文上限 +${VOID.guildSeat.acceptedLimitBonus} 与每月散修盟 +${VOID.guildSeat.alliancePerMonth}）`);
    }
  } else {
    state.flags.guildSeatActive = false;
  }

  // v2.32 V32-07/11：托管 baseFee + 产出分成 + 任职保证金合并一次扣；不足走救济不滚雪球
  const share = state.flags.pendingTrusteeShare as Record<'purchase' | 'brew' | 'deliver', number> | undefined;
  const shareDue = share
    ? Math.round((share.purchase ?? 0) + (share.brew ?? 0) + (share.deliver ?? 0)) : 0;
  const officeFee = state.office?.role
    ? (OFFICES.find(o => o.id === state.office!.role)?.maintenanceFee ?? 0) : 0;
  const fee = totalMonthlyFee(state) + shareDue + officeFee;
  // v2.43 V43-15：逐弟子月费写月志，月底账单按「托管月费」条目聚合盈亏
  for (const t of state.trusteeship) {
    const d = state.disciples.find(x => x.id === t.discipleId && x.hired);
    if (!d) continue;
    addMonthLog(state, '托管月费', `${d.name} · ${trusteeKindName(t.kind)}`,
      `月费 -${monthlyFee(state, t.kind)}；因果 0；分成 0.0`);
  }
  if (fee > 0) {
    if (state.resources.clean >= fee) {
      state.resources.clean -= fee;
      addMonthLog(state, '月初账期', '月费与保证金',
        `香火 -${fee}（托管 ${totalMonthlyFee(state)} / 分成 ${shareDue} / 任职 ${officeFee}）`);
    } else {
      const short = fee - state.resources.clean;
      state.resources.clean = 0;
      const prev = String(state.flags.pendingReliefAtAudit ?? '');
      state.flags.pendingReliefAtAudit = [prev, `月费与保证金不足 ${short}，已按救济处理`].filter(Boolean).join('；');
      addMonthLog(state, '月初账期', '现金不足', `缺口 ${short}，按救济处理`);
    }
  }
  if (share) state.flags.pendingTrusteeShare = { purchase: 0, brew: 0, deliver: 0 };

  // v2.47 V47-06：托管不再月初一次性结算，只为新月建排期；
  // 采购 / 开炉的动作随 spendDays 按天执行（advanceTrusteeWork），失误惩罚同步迁到动作发生时。
  buildTrusteePlans(state);
  settleTrusteeship(state);

  // 阶段推进检查（替代月数推进）
  // v2.39 V39-02：暂缓是有时限的暂停——到期月自动重开阶段弹窗，不再永久锁死存档
  const holdMonths = (state.stageHoldMonths ?? 0) + 1;
  if (stageReady(state) && (!state.stageHold
    || holdMonths >= Math.floor(BALANCE.stageHold.hintAfterMonths))) {
    state.flags.pendingStage = true;
  }
  if (state.stageHold) {
    state.stageHoldMonths = (state.stageHoldMonths ?? 0) + 1;
    accrueStageEval(state);
    if (state.stageHoldMonths >= 3 && !state.flags.stageHintShown) {
      state.flags.pendingStageHint = true;
      state.flags.stageHintShown = true;
    }
  } else state.stageHoldMonths = 0;

  // v2.43 V43-05：挂起标志绑定账期（state.month 已在上面 +1，即「结算后进入的月份」），
  // 跨月仍未被玩家确认的旧标志会被视为陈旧并清理，不再永久阻塞静修。
  state.flags.pendingAuditResult = {
    score: result.score, rating: result.rating, details: result.details,
    ledger: result.ledger, chronicle: result.chronicle, eventId: result.eventId,
    auditMonth: state.month
  } as unknown as AuditResult;
  state.flags.pendingEventId = eventId ?? '';
  state.flags.seed = getSeed();

  log(state, `${monthLabel(auditMonth)} 账期结算：${result.rating}（${result.score} 分）`);
  // v2.21 CR-04：先保存当前手动档，再把月初状态写入每月自动槽（槽 6）
  saveGame(state);
  saveAutoSlot(state);
  return state;
}

function clone(state: GameState): GameState {
  return {
    ...state,
    resources: { ...state.resources },
    factions: { ...state.factions },
    contacts: { ...state.contacts },
    flags: { ...state.flags },
    budgetUsed: { ...state.budgetUsed },
    fulfilledQuota: { ...state.fulfilledQuota },
    sampleUsedThisMonth: { ...state.sampleUsedThisMonth },
    stats: { ...state.stats },
    reliefUsed: { ...state.reliefUsed },
    disciples: state.disciples.map(d => ({ ...d })),
    candidates: (state.candidates ?? []).map(c => ({ ...c })),
    contracts: state.contracts.map(c => ({ ...c, preferredEffects: [...c.preferredEffects] })),
    products: state.products.map(p => ({ ...p, effects: [...p.effects] })),
    shipments: state.shipments.map(s => ({
      ...s,
      contractIds: [...(s.contractIds ?? [])],
      productIds: [...s.productIds]
    })),
    monthLog: state.monthLog.map(e => ({ ...e })),
    garden: state.garden.map(g => ({ ...g })),
    codex: [...state.codex],
    recipeNames: { ...state.recipeNames },
    npcStatus: Object.fromEntries(
      Object.entries(state.npcStatus ?? {}).map(([k, v]) => [k, v.map(x => ({ ...x }))])
    ) as GameState['npcStatus'],
    visitorOrders: (state.visitorOrders ?? []).map(o => ({ ...o })),
    office: state.office ? { ...state.office, tasks: [...state.office.tasks] } : null,
    reputationBoard: (state.reputationBoard ?? []).map(r => ({ ...r })),
    herbConsumption: { ...(state.herbConsumption ?? {}) },
    trusteeship: state.trusteeship.map(t => ({ ...t })),
    inventory: { ...state.inventory },
    // v2.42 V42-20 订正：必须展开保留 furnaceTier，否则选好的炉档在任意 action 的 clone 里被抹掉
    brew: { ...state.brew, inputs: state.brew.inputs.map(i => ({ ...i })) },
    alchemyLog: (state.alchemyLog ?? []).map(e => ({ ...e })),
    evidence: [...state.evidence],
    log: [...state.log]
  };
}

/** 结局落地：洗冤/建市且阶段达标时进入仙盟任职层，不直接锁死 */
function finalizeEnding(next: GameState, id: string) {
  next.phase = 'ending';
  next.ending = id;
  // v2.5 CR-07：首次结局落定记录快照，不覆盖玩家自由经营档
  if (!next.endingSnapshot) {
    next.endingSnapshot = saveEndingSnapshot({ ...next, ending: id });
  } else {
    saveEndingSnapshot({ ...next, ending: id });
  }
  // v2.13：结局日志用中文名，避免英文 id 泄漏
  log(next, `终局：${getEnding(id)?.name ?? id}`);
  if (canEnterOffice(next)) {
    next.phase = 'office';
    next.office = null;
    addMonthLog(next, '仙盟任职', '任职已解锁', '可选择坊市监管 / 丹药品鉴官 / 跨域驿传使');
  }
}

/** 在途推进后掷途中事件；命中则挂起运单并弹窗 */
function rollJourneyEvents(state: GameState) {
  // v2.42 V42-18：每个运单每天各最多触发一次。用绝对日而非裸 day——月底 day 被截断为 30 后不再增长，
  // 裸 day 会让该运单此后永久静默。
  const absDay = (state.month - 1) * DAYS_PER_MONTH + state.day;
  for (const s of state.shipments) {
    if (s.failed || s.pendingEvent || s.elapsedDays >= s.totalDays) continue;
    if (s.lastEventDay === absDay) continue;
    const ev = rollJourney(state, s);
    if (ev) {
      s.pendingEvent = ev;
      s.lastEventDay = absDay;
      state.flags.pendingJourney = true;
      addMonthLog(state, '途中急报', ev.title, ev.text);
    }
  }
}

/** 收集已抵达运单，弹抵达队列 */
function collectArrivals(state: GameState, arrivedIds: string[]) {
  if (!arrivedIds.length) return;
  state.flags.pendingArrival = arrivedIds;
}

/** v2.21 CR-05：是否需要玩家决策的挂起状态（静修遇此即停） */
const PENDING_KEYS = [
  'pendingEventId', 'pendingJourney', 'pendingJourneyResult', 'pendingArrival',
  'pendingRaid', 'pendingAuditResult', 'pendingStage', 'pendingStageHint',
  'pendingBetrayal', 'pendingBlackMarket', 'pendingSeasonLine', 'pendingRecipeReveal'
] as const;

/**
 * v2.43 V43-05：月末账期挂起标志是否仍然有效。
 *
 * 只认「刚结算的那一个账期」：标志写入时带上 `auditMonth`（= 结算后进入的月份），
 * 之后只要当前月份不再等于它，就说明玩家跨月都没处理这条旧账期 —— 视为陈旧。
 * 结构非法（非对象 / 缺 score）或没有 `auditMonth` 的旧版标志同样不认，
 * 由 `sanitizePendingAudit()` 在读档时清掉，避免「有标志、无弹窗」永久卡住静修。
 */
function auditPendingActive(s: GameState): boolean {
  const v = s.flags.pendingAuditResult as unknown as AuditFlagValue | undefined;
  if (!v || typeof v !== 'object') return false;
  if (typeof v.score !== 'number') return false;
  if (typeof v.auditMonth !== 'number') return false;
  return v.auditMonth === s.month;
}

/**
 * v2.43 V43-05：读档 / 载入测试存档时统一消费非法或跨月的账期挂起标志。
 * 合法且属于当前账期的保留（App 会照常弹结算窗）；其余一律清为 ''。
 * 就地修改并返回同一个对象，调用方无需重新赋值。
 */
export function sanitizePendingAudit(s: GameState): GameState {
  if (!s.flags?.pendingAuditResult) return s;
  if (auditPendingActive(s)) return s;
  // 换新对象而非就地改字段：migrate / LOAD_TEST_SAVE 传进来的 flags 可能与原档共享引用
  s.flags = { ...s.flags, pendingAuditResult: '' };
  return s;
}

function hasPendingDecision(s: GameState): boolean {
  const f = s.flags;
  for (const k of PENDING_KEYS) {
    if (k === 'pendingAuditResult' && !auditPendingActive(s)) continue;
    const v = f[k];
    if (Array.isArray(v) ? v.length > 0 : !!v) return true;
  }
  return false;
}

/**
 * v2.35 V35-04：把「静默吞点击」的挂起原因翻成中文，供 UI 提示。
 * 与 hasPendingDecision 共用同一组标志，**不新增任何判定**，避免两边口径漂移。
 */
const PENDING_LABELS: Record<string, string> = {
  pendingEventId: '月度事件待决',
  pendingJourney: '途中事件待决',
  pendingJourneyResult: '途中事件结果待确认',
  pendingArrival: '运单抵达待结算',
  pendingRaid: '山匪劫掠待决',
  pendingAuditResult: '月末账期待确认',
  pendingStage: '阶段晋升待确认',
  pendingStageHint: '阶段提示待确认',
  pendingBetrayal: '弟子背叛待决',
  pendingBlackMarket: '黑市窗口待确认',
  pendingSeasonLine: '时令事件待确认',
  pendingRecipeReveal: '新丹方可查',
};

export function pendingDecisionLabel(s: GameState): string | null {
  const f = s.flags;
  for (const k of PENDING_KEYS) {
    if (k === 'pendingAuditResult' && !auditPendingActive(s)) continue;
    const v = f[k];
    if (Array.isArray(v) ? v.length > 0 : !!v) return PENDING_LABELS[k] ?? '未处理事项';
  }
  return null;
}

/**
 * v2.33 V33-06：静修逐日推进，遇挂起状态即挂起（**不丢弃剩余天数**）。
 * 续跑由 reducer 在挂起清空后自动触发。
 */
function restForDays(state: GameState, days: number, toMonthEnd: boolean): GameState {
  if (state.phase !== 'playing') return state;
  // v2.49 V49-04：已有挂起时不再静默丢弃静修请求（此前玩家点四个按钮都没反应）。
  // 复用 v2.33 的 restResume：把这次请求整体排队（done=0），当前挂起清空后由
  // resumeRestIfPending() 调 continueRest() 从起始点续跑，剩余天数不丢。
  if (hasPendingDecision(state)) {
    const queued = clone(state);
    const planned = toMonthEnd
      ? Math.max(1, DAYS_PER_MONTH - state.day + 1)
      : Math.min(10, Math.max(1, Math.floor(days)));
    queued.flags.restResume = {
      planned, done: 0, toMonthEnd,
      startMonth: state.month, startDay: state.day
    };
    log(queued, `静修 ${planned} 日已排定，待当前事项处理完自动继续。`);
    addMonthLog(queued, '功课学问', '静修排队', `静修 ${planned} 日已排定，待当前事项处理完自动继续`);
    saveGame(queued);
    return queued;
  }
  let next = clone(state);
  const startMonth = next.month;
  const startDay = next.day;
  const startReady = next.garden.filter(p => p.herbId && p.readyDay <= absoluteDay(next)).length;
  const planned = toMonthEnd
    ? Math.max(1, DAYS_PER_MONTH - next.day + 1)
    : Math.min(10, Math.max(1, Math.floor(days)));
  let actual = 0;
  let arrivals = 0;
  let matured = 0;
  let interrupted = false;
  for (let i = 0; i < planned; i++) {
    const t = spendDays(next, 1);
    rollJourneyEvents(next);
    collectArrivals(next, t.arrived);
    arrivals += t.arrived.length;
    if (next.day >= 26 && next.blackMarketNoticeDay !== next.month) {
      next.blackMarketNoticeDay = next.month;
      next.flags.pendingBlackMarket = true;
    }
    const beforeMonth = next.month;
    if (t.monthEnd) next = doAudit(next, t.overflow);
    rollVisitors(next);
    actual += 1;
    const nowReady = next.garden.filter(p => p.herbId && p.readyDay <= absoluteDay(next)).length;
    if (nowReady > startReady + matured) matured = nowReady - startReady;
    if (hasPendingDecision(next) || (toMonthEnd && next.month > startMonth && next.month !== beforeMonth)) {
      interrupted = true;
      // v2.33 V33-06：挂起 —— 剩余天数写回状态，等玩家处理完自动续跑
      next.flags.restResume = {
        planned, done: actual, toMonthEnd,
        startMonth, startDay,
      };
      break;
    }
    if (toMonthEnd && next.month > startMonth) break;
  }
  const summary = `静修 ${planned} 日（${monthLabel(startMonth)}${startDay}天 → ${monthLabel(next.month)}${next.day}天）：`
    + `实过 ${actual} 日，药圃成熟 ${matured} 块，运单抵达 ${arrivals} 单`
    + (interrupted ? '，遇事暂歇，处理后续跑' : '');
  next.flags.restSummary = summary;
  log(next, summary);
  addMonthLog(next, '功课学问', '静修', summary);
  next.flags.seed = getSeed();
  saveGame(next);
  return next;
}

/**
 * v2.33 V33-06：静修续跑 —— 从中断点继续推进剩余天数，不重跑已推进的日子。
 * 参数是 resume 对象整体（planned / done / toMonthEnd / startMonth / startDay）。
 */
function continueRest(state: GameState, resume: RestResume): GameState {
  const planned = resume.planned;
  const alreadyDone = resume.done;
  const remain = planned - alreadyDone;
  if (remain <= 0) {
    const done = clone(state);
    done.flags.restResume = null;
    return done;
  }
  let next = clone(state);
  const startReady = next.garden.filter(p => p.herbId && p.readyDay <= absoluteDay(next)).length;
  let actual = 0;
  let arrivals = 0;
  let matured = 0;
  let interrupted = false;
  for (let i = 0; i < remain; i++) {
    const t = spendDays(next, 1);
    rollJourneyEvents(next);
    collectArrivals(next, t.arrived);
    arrivals += t.arrived.length;
    if (next.day >= 26 && next.blackMarketNoticeDay !== next.month) {
      next.blackMarketNoticeDay = next.month;
      next.flags.pendingBlackMarket = true;
    }
    const beforeMonth = next.month;
    if (t.monthEnd) next = doAudit(next, t.overflow);
    rollVisitors(next);
    actual += 1;
    const nowReady = next.garden.filter(p => p.herbId && p.readyDay <= absoluteDay(next)).length;
    if (nowReady > startReady + matured) matured = nowReady - startReady;
    if (hasPendingDecision(next)) {
      interrupted = true;
      // 续跑途中又遇事 → 再次挂起，剩余天数继续写回
      next.flags.restResume = {
        planned, done: alreadyDone + actual, toMonthEnd: resume.toMonthEnd,
        startMonth: resume.startMonth, startDay: resume.startDay,
      };
      break;
    }
    if (resume.toMonthEnd && next.month > resume.startMonth) break;
  }
  const summary = `静修 ${planned} 日（${monthLabel(resume.startMonth)}${resume.startDay}天 → ${monthLabel(next.month)}${next.day}天）：`
    + `实过 ${alreadyDone + actual} 日，药圃成熟 ${matured} 块，运单抵达 ${arrivals} 单`
    + (interrupted ? '，遇事暂歇，处理后续跑' : '');
  next.flags.restSummary = summary;
  log(next, summary);
  addMonthLog(next, '功课学问', '静修', summary);
  return next;
}

/**
 * v2.33 V33-06：静修挂起后的自动续跑。
 *
 * 玩家处理完最后一个挂起事项后（此时 hasPendingDecision 为假），
 * 自动把剩余天数接着走完，直到原定到期。
 * —— 续跑走的是 restForDays 的同一套逐日推进逻辑，不会重跑已推进的日子。
 *
 * 单独抽成函数，是因为 reducer 有多处早退出口（RESOLVE_JOURNEY 的
 * DISMISS_JOURNEY_RESULT、DEBUG_SET 等），必须每条路径都过这道钩子。
 */
function resumeRestIfPending(state: GameState): GameState {
  if (!state.flags.restResume) return state;
  if (hasPendingDecision(state)) return state;
  const resume = state.flags.restResume as RestResume;
  let next = state;
  next.flags.restResume = null;
  if (resume.planned - resume.done > 0) {
    next = continueRest(next, resume);
  }
  return next;
}

export function reducer(state: GameState, action: Action): GameState {
  // v2.15：测试存档直接进内存，不经过任何存档写入
  if (action.type === 'LOAD_TEST_SAVE') {
    seedFrom(Number(action.state.flags?.seed) || 20261124);
    // v2.43 V43-05：测试档同样不允许跨月 / 非法的账期挂起标志残留
    const loaded = sanitizePendingAudit({
      ...action.state,
      flags: { ...action.state.flags },
      lastAlchemyResult: null
    });
    return loaded;
  }
  if (action.type === 'DEBUG_SET') {
    const next = { ...state, ...action.patch };
    // v2.33 V33-06：App.tsx 关闭月末审计弹窗走的就是 DEBUG_SET（清 pendingAuditResult），
    // 这里也要过续跑钩子，否则静修在月末挂起后无法续跑。
    const resumed = resumeRestIfPending(next);
    saveGame(resumed);
    return resumed;
  }
  if (action.type === 'NEW_GAME') {
    const s = freshState();
    s.saveSlot = clampManualSlot(action.slot ?? 1);
    seedFrom(Number(s.flags.seed) || 20261124);
    // v2.47 V47-06：开局当月也要有排期，否则第一个月完全没有托管产出
    ensureTrusteePlans(s);
    saveGameToSlot(s, s.saveSlot);
    // v2.22：新开局立即建立槽 6 的第 1 天快照
    ensureAutoSlot(s);
    return s;
  }
  if (action.type === 'LOAD_GAME') return loadGame() ?? state;
  if (action.type === 'LOAD_GAME_SLOT') return loadGameFromSlot(action.slot) ?? state;
  if (action.type === 'LOAD_ENDING_SNAPSHOT') return stateFromEndingSnapshot(action.slot) ?? state;
  if (action.type === 'FREE_ROAM') {
    // v2.47 V47-07：结局之后重开必须另开新槽。
    // 原实现是浅拷贝 + saveGame(next)，会把新进度写回原槽（用户实测 03.sav 被结局后的进度覆盖）。
    // 这里立即另开一个手动槽（跨月快照已独立，手动编号连续），并解除只读标记，之后所有存档都落新槽。
    const base = clone(state);
    const { readOnly: _readonly, ...rest } = base;
    const fromSlot = state.saveSlot;
    const taken = new Set(existingManualSlotNumbers());
    // 新槽号 = max(当前会话槽, 实际存在的手动槽最大值) + 1；跨月快照已独立，手动编号连续不跳号。
    // 不掺 lastSlot()：它可能指向已被删除 / 压缩掉的槽，会白白跳号。
    let n = Math.max(1, state.saveSlot, ...(taken.size ? [...taken] : [0])) + 1;
    while (taken.has(n)) { n += 1; }
    if (n > MAX_FILE_SLOT) {
      // 边界：槽号越界 → 不静默丢档，保留原槽并留痕提示
      const fallback: GameState = { ...base, phase: 'playing' as const, freeRoam: true, saveSlot: fromSlot };
      log(fallback, '结局之后重开玄圃玉：自由经营模式（存档槽已满，本次未能另开新档）');
      saveGame(fallback);
      return fallback;
    }
    const next: GameState = {
      ...rest, phase: 'playing' as const, freeRoam: true, saveSlot: n,
      flags: { ...rest.flags, freeRoamFromSlot: fromSlot }
    };
    log(next, `结局之后重开玄圃玉：自由经营模式（另存为槽 ${n}）`);
    // v2.47 V47-06：新槽当月也要有排期，否则重开后整个月没有托管产出
    ensureTrusteePlans(next);
    saveGameToSlot(next, n);
    return next;
  }
  if (action.type === 'START_PLAY') {
    const next = clone(state);
    next.phase = 'playing';
    const added = ensureContracts(next);
    if (added > 0) log(next, `榜文墙新贴出 ${added} 份榜文`);
    rollVisitors(next);
    buildReputationBoard(next);
    // v2.47 V47-06：开局 / 续玩时补建当月排期
    ensureTrusteePlans(next);
    saveGame(next);
    return next;
  }
  // v2.43 V43-05：月末账期弹窗「玩家点确认关闭」才是唯一清除点。
  // 此前是 App 在弹窗一出现就清，导致 resumeRestIfPending 早于玩家确认执行，
  // 且关闭时若再拿闭包里的旧 flags 覆盖，会把标志写回去。这里一次清干净并续跑静修。
  if (action.type === 'DISMISS_AUDIT_RESULT') {
    const next = clone(state);
    next.flags.pendingAuditResult = '';
    next.flags.pendingReliefAtAudit = '';
    const resumed = resumeRestIfPending(next);
    saveGame(resumed);
    return resumed;
  }
  if (action.type === 'DISMISS_EVENT') {
    const next = clone(state);
    next.flags.pendingEventId = '';
    saveGame(next);
    return next;
  }
  // 听证阶段的结局选择必须放行，否则玩家会卡在听证页
  if (action.type === 'SET_ENDING' && (state.phase === 'hearing' || state.phase === 'office')) {
    const next = clone(state);
    finalizeEnding(next, action.id);
    saveGame(next);
    return next;
  }
  // 任职层操作必须放行：切换职位 / 完成任务 / 宣告终局
  if (state.phase === 'office') {
    const next = clone(state);
    if (action.type === 'SET_OFFICE') {
      if (!setOffice(next, action.role)) return state;
      next.phase = action.role ? 'office' : 'ending';
    } else if (action.type === 'COMPLETE_OFFICE_TASK') {
      if (!completeOfficeTask(next, action.taskId)) return state;
    } else if (action.type === 'DECLARE_ENDING') {
      if (!declareEnding(next)) return state;
      if (!next.endingSnapshot) next.endingSnapshot = saveEndingSnapshot(next);
    } else {
      return state;
    }
    saveGame(next);
    return next;
  }
  // v2.21 CR-05：静修独立通道（逐日推进 + 遇挂起即停），不进入通用耗天流程
  if (action.type === 'REST_DAYS') return restForDays(state, action.days, !!action.toMonthEnd);
  if (state.phase !== 'playing') return state;

  // v2.33 V33-06：需要能重新赋值（静修续跑会换掉整个 next）
  let next = clone(state);
  let handled = true;
  // v2.3.3：接令本身不扣天，离开榜文墙时按一次扣。用覆盖值带入通用耗天流程。
  let costOverride: number | null = null;

  switch (action.type) {
    case 'ACCEPT_CONTRACT': {
      // v2.32 V32-26：在途不占待发名额；在册另有硬顶，防止无限囤单
      const pending = next.contracts.filter(
        c => c.status === 'accepted' && !isContractInTransit(next, c.id)).length;
      const held = next.contracts.filter(c => c.status === 'accepted').length;
      if (pending >= acceptedLimit(next) || held >= heldLimit(next)) return state;
      const ct = next.contracts.find(c => c.id === action.id && c.status === 'available');
      if (!ct || !canAccept(next, ct)) return state;
      ct.status = 'accepted';
      log(next, `接令：${contractLabel(ct)}`);
      const added = refillContracts(next);
      if (added > 0) log(next, `榜文墙新贴出 ${added} 份告示`);
      next.flags.boardAcceptPending = true;
      break;
    }
    case 'CANCEL_CONTRACT': {
      // v2.25 CR-05：撤令 —— 仅已接、未在途的榜文可撤；惩罚声望 -3 / 关系 -2
      const ct = next.contracts.find(c => c.id === action.id && c.status === 'accepted');
      if (!ct || isContractInTransit(next, ct.id)) return state;
      ct.status = 'cancelled';
      next.reputation -= 3;
      applyFaction(next, factionKeyOf(ct.faction), -2);
      log(next, `撤令：${contractLabel(ct)} · 声望 -3，${factionName(factionKeyOf(ct.faction))} -2`);
      // 取消不补榜文、不耗天、不计履约；月末 ensureContracts 会照常补足
      break;
    }
    case 'LEAVE_BOARD': {
      // 本次进榜接过令才扣 1 天，且整次只扣一次；未接令则不耗天
      costOverride = next.flags.boardAcceptPending ? 1 : 0;
      next.flags.boardAcceptPending = false;
      break;
    }
    case 'ENTER_BOARD': {
      // v2.19 CR-04/CR-05：进入榜文墙时刷新榜文（作废过期 + 补足每类），不耗天
      const added = ensureContracts(next);
      if (added > 0) log(next, `榜文墙新贴出 ${added} 份榜文`);
      break;
    }
    case 'LEAVE_HERB_SHOP': {
      // v2.16：本次进药材铺买过药才扣 1 天，买多件/多次只扣一次；没买不耗天
      costOverride = next.flags.herbBuyPending ? 1 : 0;
      next.flags.herbBuyPending = false;
      break;
    }
    case 'ADD_HERB': {
      const herb = HERBS.find(h => h.id === action.herbId);
      if (!herb || !herb.slots.includes(action.slot)) return state;
      const inSlot = next.brew.inputs.filter(i => i.slot === action.slot).length;
      const totalHerb = next.brew.inputs.filter(i => i.herbId === action.herbId).length;
      if (inSlot >= SLOT_LIMIT[action.slot] || totalHerb >= 3) return state;
      if (totalHerb >= (next.inventory[action.herbId] ?? 0)) return state;
      next.brew.inputs.push({ herbId: action.herbId, slot: action.slot });
      // v2.32 V32-06：投料相冲时阿墨调侃（纯展示，不改任何数值判定）
      if (tastingLines(next.brew.inputs).some(l => l.includes('相冲'))) {
        next.flags.pendingAssistantQuip = ASSISTANT.clashQuip
          ?? '公子，这几味药性相冲，炉里怕是要闹脾气。';
      }
      break;
    }
    case 'REMOVE_HERB': {
      const idx = next.brew.inputs.map((i, n) => i.herbId === action.herbId && i.slot === action.slot ? n : -1)
        .filter(n => n >= 0).pop();
      if (idx === undefined) return state;
      next.brew.inputs.splice(idx, 1);
      break;
    }
    case 'SET_HEAT':
      if (!(['mild', 'medium', 'fierce'] as string[]).includes(action.heat)) return state;
      next.brew.heat = action.heat;
      break;
    case 'BUY_HERB': {
      if (!buyHerb(next, action.herbId, action.qty)) return state;
      next.stats.cleanLifetime -= 0; // 采购不增加终身香火
      // v2.16：买药不逐件扣天，打标记，离开药材铺时统一扣 1 天
      next.flags.herbBuyPending = true;
      log(next, `采购 ${getHerb(action.herbId).name} ×${action.qty}`);
      break;
    }
    case 'SELL_DREGS': {
      const gain = sellDregs(next);
      if (gain <= 0) return state;
      next.stats.cleanLifetime += gain;
      log(next, `出售药渣：香火 +${gain}`);
      break;
    }
    case 'CLEAR_ALCHEMY_RESULT':
      next.lastAlchemyResult = null;
      handled = false;
      break;
    case 'CRAFT': {
      if (next.brew.inputs.length < 2) return state;
      if (missingHerbs(next).length) return state;
      // v2.42 V42-11：炉档燃料费——开炉即扣，成败都扣；余额不足则拒绝开炉
      const tier = (next.brew.furnaceTier ?? 1) as 1 | 2 | 3 | 4;
      const fuel = getFurnace(tier).fuelCost;
      if (next.resources.clean < fuel) return state;
      next.resources.clean -= fuel;
      next.brewCount = (next.brewCount ?? 0) + 1;
      next.furnaceBrewCount = {
        1: (next.furnaceBrewCount?.[1] ?? 0) + (tier === 1 ? 1 : 0),
        2: (next.furnaceBrewCount?.[2] ?? 0) + (tier === 2 ? 1 : 0),
        3: (next.furnaceBrewCount?.[3] ?? 0) + (tier === 3 ? 1 : 0),
        4: (next.furnaceBrewCount?.[4] ?? 0) + (tier === 4 ? 1 : 0)
      };
      const result = resolveAlchemy(next, tier, next.brewCount);
      next.lastAlchemyResult = result;
      // v2.3 CR-06：每炉一条，成功/失败均记录，随存档永久保留
      next.alchemyLog.push({
        id: `${next.month}-${next.day}-${next.alchemyLog.length}`,
        month: next.month,
        day: next.day,
        productId: result.product?.id ?? '',
        productName: result.product?.name ?? '未成丹',
        success: result.success,
        quality: result.quality,
        isOdd: !!result.product && ODD_RECIPES.some(o => o.id === result.product!.id),
        reason: result.success ? undefined : (result.failReason ?? '炼化失败')
      });
      if (result.product) {
        const existing = next.products.find(p => productStackKey(p.id, p.quality, p.effects)
          === productStackKey(result.product!.id, result.product!.quality, result.product!.effects));
        const qty = result.product.quantity ?? 1;
        if (existing) existing.quantity += qty;
        else next.products.push(result.product);
        log(next, `开炉：${result.product.name}（${qualityName(result.product.quality)}）×${qty}`);
      } else {
        log(next, '开炉：炼丹失败，药材返还一半，获得药渣 ×1');
      }
      break;
    }
    case 'SELECT_FURNACE': {
      if (!(next.furnaceUnlocked ?? [1]).includes(action.tier)) return state;
      next.brew.furnaceTier = action.tier;
      break;
    }
    case 'UNLOCK_FURNACE': {
      const f = getFurnace(action.tier);
      if ((next.furnaceUnlocked ?? [1]).includes(action.tier)) return state;
      const brewsOk = f.unlock.brews <= 0 || (next.brewCount ?? 0) >= f.unlock.brews;
      const byTierOk = f.unlock.byTier <= 0
        || (next.furnaceBrewCount?.[(f.tier - 1) as 1 | 2 | 3 | 4] ?? 0) >= f.unlock.byTier;
      const codexOk = f.unlock.codex <= 0 || next.codex.length >= f.unlock.codex;
      const stageOk = next.stage >= f.unlock.stage;
      if (!brewsOk || !byTierOk || !codexOk || !stageOk || next.resources.clean < f.unlockCost) return state;
      next.resources.clean -= f.unlockCost;
      next.furnaceUnlocked = [...(next.furnaceUnlocked ?? [1]), action.tier];
      next.brew.furnaceTier = action.tier;
      log(next, `解锁丹炉：${f.name}，-${f.unlockCost} 香火`);
      break;
    }
    case 'APPLY_RECIPE': {
      if (!next.codex.includes(action.codexId)) return state;
      const def = findBrewDefByCodexId(action.codexId);
      if (!def) return state;
      const label = 'productId' in def ? getProductDef(def.productId).name : def.name;
      let plan = buildBrewPlan(def, next.inventory);
      const reallyBuy = action.autoBuy && plan.missingCount > 0;
      if (reallyBuy && next.resources.clean < plan.cost) {
        log(next, `一键配料：${label}，香火不足需 ${plan.cost}，仅配已有药材`);
      } else if (reallyBuy) {
        next.resources.clean -= plan.cost;
        for (const [herbId, n] of Object.entries(plan.missing)) {
          next.inventory[herbId] = (next.inventory[herbId] ?? 0) + n;
        }
        log(next, `一键配料：${label}，自动购药 -${plan.cost} 香火`);
        // 补货后必须按新库存重算投料，否则 brew.inputs 仍是补货前的残缺清单
        plan = buildBrewPlan(def, next.inventory);
      }
      // v2.42 V42-20：只覆盖 inputs/heat，保留 furnaceTier 等其余字段
      // （旧实现整对象替换，导致选好的炉档被冲掉、UI 回退素铜炉）
      next.brew = { ...next.brew, inputs: plan.inputs, heat: plan.heat };
      log(next, plan.missingCount
        ? `一键配料：${label}，仍缺 ${Object.entries(plan.missing)
          .map(([id, n]) => `${getHerb(id).name}×${n}`).join('、')}`
        : `一键配料：${label}，投料与火候已配好`);
      break;
    }
    case 'DISPATCH': {
      // v2.3 CR-04：在途契约不可二次发货（UI 已置灰，这里是后端防御）
      if (action.contractIds.some(id => isContractInTransit(next, id))) return state;
      if (action.courier === 'hire' && !next.courierHired) return state;
      const canEscort = !!action.escort && action.contractIds.length === 1
        && !!next.contracts.find(c => c.id === action.contractIds[0] && c.highValue);
      const s = dispatchShipment(next, action.contractIds, action.courier, action.route, { escort: canEscort });
      if (!s) return state;
      // v2.3.1 BUGFIX：成品扣减已统一到 dispatch() 内部，此处不再重复扣货
      log(next, `派出运单：${action.contractIds.length} 份契约${canEscort ? '（亲自押送）' : ''}`);
      break;
    }
    case 'RESOLVE_ARRIVAL': {
      const s = next.shipments.find(x => x.id === action.shipmentId);
      if (!s) return state;
      const result = arrive(next, s);
      result.messages.forEach(m => log(next, m));
      // v2.32 V32-15：抵达飘字载荷（数值只取 FulfillResult.paid；序列化时剥离，不入存档）
      const firstCtId = (s.contractIds ?? [s.contractId])[0];
      const firstCt = next.contracts.find(c => c.id === firstCtId);
      next.flags.pendingArrivalFlash = {
        paid: result.paid,
        title: firstCt ? firstCt.title : '在途运单',
        status: result.status,
      };
      next.flags.pendingArrival = ((next.flags.pendingArrival as unknown as string[] | undefined) ?? []).filter(id => id !== s.id);
      break;
    }
    case 'APPLY_HAGGLE': {
      const s = next.shipments.find(x => x.id === action.shipmentId);
      if (!s || s.haggled) return state;
      const ct = next.contracts.find(c => c.id === s.contractId);
      if (!ct || s.route !== 'short') return state;
      const { accepted, factor } = haggle(next, action.tier, NPC_OF[ct.faction]);
      s.haggled = true;
      s.haggleFactor = accepted ? factor : 1;
      log(next, accepted ? `议价成功：酬劳 ×${factor}` : '议价失败：对方拒绝');
      addMonthLog(next, '议价', ct.title, accepted ? `加价至 ${Math.round(factor * 100)}%` : '对方拒绝');
      break;
    }
    case 'TOGGLE_COURIER':
      next.courierHired = !next.courierHired;
      log(next, next.courierHired ? '雇佣信使已启用（月费 20）' : '雇佣信使已关闭');
      break;
    case 'TOGGLE_BEAST_CARAVAN':
      if (next.stage < 2) return state;
      next.beastCaravan = !next.beastCaravan;
      log(next, next.beastCaravan ? '灵兽商队已启用（月费 30）' : '灵兽商队已关闭');
      break;
    case 'DO_MERIT':
      applyMerit(next, action.actionId);
      break;
    case 'BUILD_WISHING_WELL': {
      const level = getWellLevel(next);
      if (!next.flags.canBuildWishingWell || level >= 5) return state;
      const nextLevel = (level + 1) as 1 | 2 | 3 | 4 | 5;
      const cost = HEAT_CONFIG.wishingWellLevelCosts[nextLevel];
      if (next.resources.clean < cost) return state;
      next.resources.clean -= cost;
      next.flags.wishingWellLevel = nextLevel;
      next.flags.wishingWellBuilt = true;          // 兼容字段同步；此后只读 level
      // 关键：两个标志同时清零，防止绕过「累计 2 个月」连升
      next.flags.highConvertStreak = 0;
      next.flags.canBuildWishingWell = false;
      log(next, `许愿池升至 Lv${nextLevel}：香火 -${cost}，因果转化限额 +${HEAT_CONFIG.wishingWellLevelQuota[nextLevel]}，四项倍率 ×${HEAT_CONFIG.wishingWellLevelMultipliers[nextLevel]}`);
      addMonthLog(next, '功德堂', level === 0 ? '修建许愿池' : `许愿池升至 Lv${nextLevel}`, `香火 -${cost}`);
      break;
    }
    case 'VOID_ASCEND': {
      // v2.38 V38-02：灵墟升格 —— 门槛与香火双判，按序升阶，只扣香火
      const st = ascendStatus(next);
      if (!st.def || !st.ok) return state;
      next.resources.clean -= st.def.cost;
      next.flags.voidTier = st.def.tier;
      // 一阶：药圃补第 4 块地（迁移侧按 gardenTargetPlots 保号，读档不会打回 3 块）
      const target = gardenTargetPlots(next);
      while (next.garden.length < target) {
        next.garden.push({ herbId: null, plantedDay: 0, readyDay: 0 });
      }
      log(next, `灵墟升格·${st.def.name}：香火 -${st.def.cost}，${st.def.effect}`);
      addMonthLog(next, '灵墟升格', st.def.name, `香火 -${st.def.cost}；${st.def.effect}`);
      break;
    }
    case 'RESTORE_MEMORY': {
      // v2.38 V38-03：灵墟旧梦 —— 第三幕起、按序修复、只扣香火；正文进当月月志
      if (next.act < 3) return state;
      const def = nextMemory(next);
      if (!def || next.resources.clean < def.cost) return state;
      next.resources.clean -= def.cost;
      next.flags.memoryRestored = memoryRestored(next) + 1;
      log(next, `灵墟旧梦·${def.title}：香火 -${def.cost}`);
      addMonthLog(next, '灵墟旧梦', def.title, def.text);
      if (def.clue) log(next, def.clue);
      break;
    }
    case 'PROMOTE_DISCIPLE': {
      const d = next.disciples.find(x => x.id === action.discipleId);
      if (!d || d.rank >= 3) return state;
      const cost = d.rank === 1 ? 60 : 140;
      if (next.resources.clean < cost) return state;
      next.resources.clean -= cost;
      d.rank = (d.rank + 1) as 2 | 3;
      log(next, `${d.name} 晋升为${d.rank === 2 ? '内门' : '执事'}灵仆`);
      break;
    }
    case 'DISMISS_DISCIPLE': {
      // v2.8：解聘灵仆（不退聘礼），同时撤销其托管，避免残留月费/任务
      const idx = next.disciples.findIndex(x => x.id === action.discipleId);
      if (idx < 0) return state;
      const d = next.disciples[idx];
      next.disciples.splice(idx, 1);
      next.trusteeship = next.trusteeship.filter(t => t.discipleId !== action.discipleId);
      log(next, `解聘灵仆：${d.name}（聘礼不退，已撤销托管）`);
      break;
    }
    case 'RECRUIT_DISCIPLE': {
      const d = recruitDisciple(next, action.candidateId);
      if (!d) return state;
      log(next, `招收灵仆：${d.name}（灵根${d.affinity}，月费 ${d.salary} 香火）`);
      // 招满后清空候选池，避免残留无效候选
      if (!overCap(next) && hiredCount(next) >= maxDisciples(next)) next.candidates = [];
      break;
    }
    case 'REFRESH_CANDIDATES': {
      if (!recruitUnlocked(next)) return state;
      const pool = refreshCandidates(next);
      if (!pool) return state;
      log(next, `重张招帖：聘金 ${BALANCE.recruit.refreshFee} 香火，来了 ${pool.length} 位求门者`);
      break;
    }
    case 'ENSURE_CANDIDATES': {
      // v2.3.4：进入灵仆页时若候选池为空且已解锁，免费生成一批求门者
      if (!recruitUnlocked(next)) return state;
      if (next.candidates.length > 0) return state;
      next.candidates = rollCandidates(next);
      break;
    }
    case 'RUN_AUDIT': {
      const t = spendDays(next, DAYS_PER_MONTH - next.day);
      return doAudit(next, t.overflow);
    }
    case 'RESOLVE_EVENT': {
      // v2.20 CR-04：兼容旧档残留的 pendingBetrayal，统一走效果通道
      const legacyBetrayal = !!next.flags.pendingBetrayal;
      const eventId = String(next.flags.pendingEventId ?? '') || (legacyBetrayal ? 'ev_betrayal' : '');
      const ev = eventId ? getEvent(eventId) : undefined;
      const option = ev?.options.find(o => o.id === action.optionId);
      if (!option) return state;
      const msgs = applyEventEffects(next, option.effects);
      msgs.forEach(m => log(next, `${ev!.title}：${m}`));
      // v2.42 V42-28：把「改了什么」挂到 state 上，由 App 弹信息框，点确认才关
      next.pendingEventResult = {
        title: ev!.title,
        tone: eventResultTone(option.effects),
        choice: option.label,
        lines: msgs.length ? msgs : ['无参数变动'],
        eventId,
      };
      next.flags.pendingEventId = '';
      if (legacyBetrayal) next.flags.pendingBetrayal = false;
      break;
    }
    case 'DISMISS_EVENT_RESULT':
      // v2.42 V42-28：确认后清空
      next.pendingEventResult = null;
      break;
    case 'RESOLVE_RAID':
      resolveRaid(next, action.optionId === 'bribe' ? 'bribe' : 'resist');
      next.flags.pendingRaid = false;
      break;
    case 'RESOLVE_JOURNEY': {
      let resolved = false;
      for (const s of next.shipments) {
        if (!s.pendingEvent) continue;
        // v2.3.3：resolveJourney 会清空 pendingEvent，先存标题供结果弹窗使用
        const title = s.pendingEvent.title ?? '途中事件';
        const msgs = resolveJourney(next, s, s.pendingEvent, action.choiceId);
        msgs.forEach(m => log(next, `途中事件：${m}`));
        // v2.3.3：结果直接弹窗反馈，点确认后清除；货全损时文案含「运送失败」
        next.flags.pendingJourneyResult = [`${title}：${msgs.join('；') || '已处理'}`];
        resolved = true;
        break;
      }
      next.flags.pendingJourney = next.shipments.some(s => s.pendingEvent);
      if (!resolved) return state;
      break;
    }
    case 'DISMISS_JOURNEY_RESULT': {
      const next2 = clone(state);
      next2.flags.pendingJourneyResult = [];
      // v2.33 V33-06：结果弹窗关闭后走续跑钩子（此处早退，绕过了 reducer 尾部）
      const resumed = resumeRestIfPending(next2);
      saveGame(resumed);
      return resumed;
    }
    case 'REMOVE_FAILED_SHIPMENT': {
      const next2 = clone(state);
      const target = next2.shipments.find(x => x.id === action.shipmentId && x.failed);
      if (!target) return state;
      next2.shipments = next2.shipments.filter(x => x.id !== action.shipmentId);
      saveGame(next2);
      return next2;
    }
    case 'PLANT_HERB':
      if (!plant(next, action.plotIndex, action.herbId)) return state;
      break;
    case 'HARVEST_PLOT':
      if (!harvest(next, action.plotIndex)) return state;
      break;
    case 'NAME_RECIPE': {
      const key = action.key;
      const name = action.name.trim().slice(0, NAME_RECIPE_MAX);
      if (!name) return state;
      next.recipeNames = { ...next.recipeNames, [key]: name };
      log(next, `丹方命名：${name}`);
      break;
    }
    case 'SCAVENGE':
      if (!scavenge(next)) return state;
      break;
    case 'DO_LABOR':
      if (!doLabor(next)) return state;
      break;
    case 'PAWN_ASSET':
      if (!pawnAsset(next, action.kind, action.id)) return state;
      break;
    case 'TAKE_LOAN':
      if (!takeLoan(next)) return state;
      break;
    case 'ESCROW_TAINTED':
      if (!escrowTainted(next)) return state;
      break;
    case 'SAMPLE_LOYAL':
      if (!sampleLoyal(next, action.faction)) return state;
      break;
    case 'ADVANCE_STAGE': {
      advanceStage(next);
      next.flags.pendingStage = false;
      next.flags.pendingStageHint = false;
      next.flags.stageHintShown = false;
      // v2.50 预览版 P-V14：首次进入第 2/3/4 幕时，把新解锁的丹方推进揭示队列，只弹一次。
      // 与 migrate 共用 recipeRevealSeen 去重；老档 migrate 已按当前幕预置为已见，不补弹历史提示。
      const revealMap: Record<number, string> = { 2: 'P03', 3: 'P04', 4: 'P05' };
      const revealId = revealMap[next.stage as number];
      if (revealId) {
        const f = next.flags as Record<string, unknown>;
        const seen = Array.isArray(f.recipeRevealSeen) ? f.recipeRevealSeen as string[] : [];
        if (!seen.includes(revealId)) {
          f.pendingRecipeReveal = [revealId];
          f.recipeRevealSeen = [...seen, revealId];
        }
      }
      break;
    }
    case 'HOLD_STAGE':
      next.stageHold = true;
      next.stageHoldMonths = 0;
      next.flags.pendingStage = false;
      log(next, '暂缓阶段推进，继续经营');
      break;
    case 'REQUEST_HEARING':
      if (!requestHearing(next)) return state;
      break;
    case 'SET_TRUSTEE':
      if (!setTrustee(next, action.discipleId, action.kind)) return state;
      log(next, action.kind ? `设置托管：${action.kind}` : '取消托管');
      break;
    case 'SET_TRUSTEE_PREF':
      if (!setTrusteePref(next, action.discipleId, action.pref)) return state;
      log(next, '调整灵仆排班偏好');
      break;
    case 'SET_ENDING':
      finalizeEnding(next, action.id);
      break;
    case 'CLAIM_VISITOR':
      if (!claimVisitor(next, action.id)) return state;
      break;
    case 'TOGGLE_VISITOR_ODD':
      next.visitorOddEnabled = !next.visitorOddEnabled;
      log(next, next.visitorOddEnabled ? '开启奇方求购' : '关闭奇方求购');
      break;
    case 'SET_OFFICE':
      if (!setOffice(next, action.role)) return state;
      if (action.role) next.phase = 'office';
      break;
    case 'COMPLETE_OFFICE_TASK':
      if (!completeOfficeTask(next, action.taskId)) return state;
      break;
    case 'DECLARE_ENDING':
      if (!declareEnding(next)) return state;
      break;
    default:
      handled = false;
      break;
  }

  if (handled) {
    const cost = costOverride !== null ? costOverride : costOf(action);
    const t = spendDays(next, cost);
    rollJourneyEvents(next);
    collectArrivals(next, t.arrived);
    // v2.0：黑市开期播报，每月仅一次
    if (next.day >= 26 && next.blackMarketNoticeDay !== next.month) {
      next.blackMarketNoticeDay = next.month;
      next.flags.pendingBlackMarket = true;
    }
    if (t.monthEnd) return doAudit(next, t.overflow);
    rollVisitors(next);
  }

  /* v2.33 V33-06：静修挂起后的自动续跑（见 resumeRestIfPending 注释）。 */
  next = resumeRestIfPending(next);

  next.flags.seed = getSeed();
  saveGame(next);
  return next;
}

export function initialGameState(): GameState {
  return loadGame() ?? freshState();
}

/** 供调试面板与测试使用 */
export function debugSnapshot(state: GameState) {
  return {
    month: state.month,
    day: state.day,
    stage: state.stage,
    act: state.act,
    heat: state.heat,
    scoreFactors: {
      monthlyMeritGain: state.monthlyMeritGain,
      monthlyVirtueGain: state.monthlyVirtueGain,
      karma: state.resources.karma
    },
    availableEndings: getAvailableEndings(state)
  };
}
