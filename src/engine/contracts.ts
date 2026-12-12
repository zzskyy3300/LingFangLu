import type {
  GameState, Contract, ContractFaction, Product, Quality, Courier, Route, Shipment
} from '../types/game';
import {
  CONTRACTS_TEMPLATE, CONTRACT_RULES, clamp, effectName, getShipmentMethod,
  getProductDef, qualityName, factionName, ODD_RECIPES, HEAT_CONFIG, CLIENTS,
  CONTACT_CLIENT, BALANCE, ASSISTANT, basePriceFor
} from './data';
import { randInt, rng } from '../utils/rng';
import { NPC_OF, settleReward } from './market';
import { addHeat } from './heat';
import { addMonthLog } from './time';
import { seatLimitBonus } from './void';
import { seasonDemandWeight } from './season';
import { isBlackMarketArrival, blackMarketCleanBonus, blackMarketReputationBonus } from './blackMarket';
import {
  allocateStacks, mergeSlices, sliceProduct, StockAllocation, StockSlice
} from './stock';

export type FactionKeyMapped = 'sect' | 'officials' | 'magic';

/** 契约发布方 → 势力字段 */
export function factionKeyOf(faction: ContractFaction): FactionKeyMapped {
  if (faction === 'ghost') return 'magic';
  if (faction === 'guild') return 'officials';
  return 'sect';
}

export function applyFaction(state: GameState, key: FactionKeyMapped, delta: number) {
  state.factions[key] = clamp(state.factions[key] + delta, 0, 100);
}

/** v2.32 V32-26：同时可持有的「待发货」契约数（身份 1→3 / 2→4 / 3→5 / 4+→6）
 *  v2.38 V38-01：仙盟席位在封顶之后再追加 +1（最高 7），断缴即回落 */
export function acceptedLimit(state: GameState): number {
  return Math.min(6, 2 + state.marketRank) + seatLimitBonus(state);
}

/** v2.32 V32-26：在册总数（含在途）上限，防无限囤单 */
export function heldLimit(state: GameState): number {
  return acceptedLimit(state) + 3;
}

/**
 * v2.3 CR-04：契约是否仍在任意有效在途运单中（兼容单份 contractId 旧档）。
 * v2.23 CR-02：货全损后的 failed 运单不再占用契约，玩家可重新炼丹发货。
 */
export function isContractInTransit(state: GameState, contractId: string): boolean {
  return (state.shipments ?? []).some(s => {
    if (s.failed) return false;
    const ids = s.contractIds?.length ? s.contractIds : (s.contractId ? [s.contractId] : []);
    return ids.includes(contractId);
  });
}

/**
 * v2.25 CR-02：按月份推导数量上限并加权随机。
 * 上限 U(m)=min(3, 1+⌊(m-1)/3⌋)：1~3月固定1，4~6月1~2，7月+ 1~3（永久封顶不回卷）。
 * 档内沿用 [40,35,25] 归一化权重，保持「数量越多越少见」。
 */
/** v2.32 V32-22：批量系数，预算侧与酬劳侧唯一来源 */
export function batchFactor(quantity: number): number {
  return quantity === 1 ? 1 : quantity === 2 ? 2 * 0.90 : 3 * 0.85;
}

/** v2.32 V32-22：月份数量上限，与 rollQuantity 同源 */
export function quantityCap(month: number): number {
  return Math.min(3, 1 + Math.floor((month - 1) / 3));
}

export function rollQuantity(month: number): number {
  const maxQty = quantityCap(month);
  const w = [40, 35, 25].slice(0, maxQty);
  const total = w.reduce((a, b) => a + b, 0);
  let roll = rng() * total;
  for (let i = 0; i < w.length; i++) {
    if (roll < w[i]) return i + 1;
    roll -= w[i];
  }
  return maxQty;
}

/**
 * 生成单份契约。熟客规则：
 * - forceLoyal 显式指定（试用赠品锁定）
 * - 或该势力人物关系 ≥ 阈值时，每类第一份为熟客
 * forceLoyalNext 标志消费后置 false。
 *
 * v2.25：品种概率化（50/40/10，Q4=B 偏重）、数量按月份分档、酬劳公式化含 ±5% 随机。
 */
function makeContract(state: GameState, faction: ContractFaction, seq: number, forceLoyal: boolean): Contract {
  const tpl = CONTRACTS_TEMPLATE[faction];
  const npc = NPC_OF[faction];
  const loyal = forceLoyal || state.contacts[npc] >= CONTRACT_RULES.loyalRank;
  // v2.32 V32-21：按幕筛出具名客户；交情仍按势力代表 NPC_OF，客户只提供差异化参数
  const eligible = CONTACT_CLIENT[faction].filter(c => state.stage >= c.unlockStage);
  const client = eligible.length
    ? eligible[randInt(0, eligible.length - 1)]
    : CLIENTS.find(c => c.faction === faction && c.unlockStage <= 2)!;

  // v2.32 V32-24：客户首次登场播报（一次性 flag，App 消费后清空；纯展示）
  const knownClients = (state.flags.knownClients as string[] | undefined) ?? [];
  if (!knownClients.includes(client.id)) {
    state.flags.knownClients = [...knownClients, client.id];
    state.flags.pendingAssistantQuip = `${ASSISTANT.buyerUnlockLine ?? '坊市又添了新主顾。'}${client.shortName}。`;
  }

  // v2.25 CR-01：品种概率化 —— 主力50 / 常规40 / 奇方10
  const weights = tpl.productWeights;
  let product: string;
  let isOdd = false;
  const tier = rng();
  if (tier < 0.50) {
    // v2.32 V32-10：季节权重只影响出现概率，不改酬劳公式
    const mainEntries = weights.main.map(id => [id, seasonDemandWeight(state, id)] as [string, number]);
    const mainTotal = mainEntries.reduce((s, [, v]) => s + v, 0);
    let roll = rng() * mainTotal;
    product = mainEntries[mainEntries.length - 1][0];
    for (const [id, v] of mainEntries) {
      if (roll < v) { product = id; break; }
      roll -= v;
    }
  } else if (tier < 0.90) {
    // 常规：按 Q4=B 偏重权重归一化，再乘季节需求权重
    const entries = Object.entries(weights.common)
      .map(([id, v]) => [id, v * seasonDemandWeight(state, id)] as [string, number]);
    const total = entries.reduce((s, [, v]) => s + v, 0);
    let roll = rng() * total;
    product = entries[entries.length - 1][0];
    for (const [id, v] of entries) {
      if (roll < v) { product = id; break; }
      roll -= v;
    }
  } else {
    // 奇方：O01~O08 等权
    product = ODD_RECIPES[randInt(0, ODD_RECIPES.length - 1)].id;
    isOdd = true;
  }
  // v2.32 V32-24：无名客恒奇方——只在单客户榜文强制，不扩大 ODD_RECIPES 池、不改全局奇方权重
  if (client.allowOddOnly && !isOdd) {
    product = ODD_RECIPES[randInt(0, ODD_RECIPES.length - 1)].id;
    isOdd = true;
  }

  // 奇方品质恒 3（即使熟客也不 +1）；常规/主力按客户门槛，熟客仍 +1
  const minQuality = (isOdd ? 3
    : (loyal ? Math.min(6, client.minQuality + 1) : client.minQuality)) as Quality;

  // v2.25 CR-02：数量按月份分档
  const quantity = rollQuantity(state.month);

  // v2.25 CR-03：酬劳 = 单价 × 批量系数 × K(±5%)，熟客再 ×1.5
  const unit = basePriceFor(faction, state.stage) * (1 + minQuality * 0.1);
  const batchFactorValue = batchFactor(quantity);
  const K = 0.95 + rng() * 0.10;
  let reward = Math.round(unit * batchFactorValue * K);
  if (loyal) reward = Math.round(reward * CONTRACT_RULES.loyalMultiplier);

  // v2.25 CR-01：奇方跳过词条抽取（恒空，避免死词条）；常规/主力沿用原逻辑
  let preferredEffects: string[] = [];
  if (!isOdd) {
    const pool = [...client.preferredEffects];
    const pickCount = loyal || (rng() < 0.3 && pool.length >= 2) ? 2 : 1;
    preferredEffects = [];
    for (let k = 0; k < pickCount && pool.length > 0; k++) {
      preferredEffects.push(pool.splice(randInt(0, pool.length - 1), 1)[0]);
    }
  }

  return {
    id: `CT_${state.month}_${faction}_${seq}`,
    // v2.32 V32-21：具名标题；客户参数覆盖势力模板
    title: client.titleTemplate
      .replace('{shortName}', client.shortName)
      .replace('{productName}', getProductDef(product).name),
    faction,
    requiredProduct: product,
    minQuality,
    quantity,
    dueMonth: state.month + randInt(client.dueRange[0], client.dueRange[1]),
    rewardTainted: reward,
    karmaGain: client.karmaGain,
    requiredRank: tpl.requiredRank,
    status: 'available',
    preferredEffects,
    loyal,
    highValue: !isOdd && (tpl.highValueProducts?.includes(product) ?? false),
    clientId: client.id,
    allowResidue: client.allowResidue
  };
}

/** 月初生成：三类各 5 份，宗门≤20 时该类替换为商会大宗；每类恰 1 份熟客（关系达标） */
export function generateContracts(state: GameState): Contract[] {
  const types: ContractFaction[] = ['sect', 'guild', 'ghost'];
  const list: Contract[] = [];
  let seq = 0;
  for (const rawType of types) {
    let type = rawType;
    if (type === 'sect' && state.factions.sect <= 20) type = 'guild';
    const forceLoyalFlags = state.flags.forceLoyalNext as Record<ContractFaction, boolean> | undefined;
    for (let i = 0; i < CONTRACT_RULES.perFaction; i++) {
      const forced = !!forceLoyalFlags?.[type] && i === 0;
      list.push(makeContract(state, type, seq++, forced));
    }
    if (forceLoyalFlags) forceLoyalFlags[type] = false;
  }
  return list;
}

/** 接令后补货：保证可接 ≥3、单类 ≤5；随机补 1~2 份 */
export function refillContracts(state: GameState): number {
  const avail = state.contracts.filter(c => c.status === 'available');
  const acceptedCount = state.contracts.filter(c => c.status === 'accepted').length;
  if (avail.length >= CONTRACT_RULES.minAvailable && acceptedCount < 2) return 0;

  const want = randInt(CONTRACT_RULES.refillMin, CONTRACT_RULES.refillMax);
  const types: ContractFaction[] = ['sect', 'guild', 'ghost'];
  let added = 0;
  for (let i = 0; i < want; i++) {
    const candidates = types.filter(t =>
      avail.filter(c => c.faction === t).length < CONTRACT_RULES.perFaction
    );
    if (!candidates.length) break;
    const type = candidates[randInt(0, candidates.length - 1)];
    const seq = state.contracts.filter(c => c.faction === type).length;
    const c = makeContract(state, type, seq, false);
    if (state.contracts.some(x => x.id === c.id)) c.id = `${c.id}_r${added}`;
    state.contracts.push(c);
    avail.push(c);
    added++;
  }
  while (avail.length < CONTRACT_RULES.minAvailable) {
    const type = types[randInt(0, types.length - 1)];
    const c = makeContract(state, type, state.contracts.length, false);
    state.contracts.push(c);
    avail.push(c);
    added++;
  }
  return added;
}

/**
 * v2.19 CR-05：未接榜文交期已过 → 直接作废，不再显示、不可接。
 *
 * 口径与「抵达逾期」判定完全同源（`ct.dueMonth < state.month` 才算逾期）：
 *  - dueMonth === 当前月 → 本月内交不算逾期，仍可接；
 *  - dueMonth <  当前月 → 交期已过，作废。
 *
 * 只处理 status === 'available'（玩家还没接的）；
 * 已接榜文（accepted）逾期仍走 doAudit 的既有罚则（声望 -5、关系 -5），不改动。
 */
export function expireStaleContracts(state: GameState): number {
  let n = 0;
  for (const c of state.contracts) {
    if (c.status === 'available' && c.dueMonth < state.month) {
      c.status = 'expired';
      n++;
    }
  }
  return n;
}

/**
 * v2.19 CR-04：跨月补榜文，保证榜文墙常满。
 *
 * 规则：
 *  1) 目标份数按「每类 5 份」计算，且保留 v2.1 CR-02 回归红线：
 *     宗门关系 ≤ 20 时，宗门那 5 份替换为商会大宗（targets.sect = 0，targets.guild = 10）；
 *  2) 已有「available 且未过期」的榜文计入存量，只补足差额，不会重复堆积；
 *  3) 每类第一份按 forceLoyalNext 锁定为熟客（熟客试用赠礼的兑现），补完置 false；
 *  4) makeContract 的交期为当前月 +1~6 月，恒晚于当前月。
 *
 * 注意：本函数**不删除** expired 榜文——月末作废记录需保留到下一次月末才清理，
 * 否则会破坏「月末作废」这条回归红线的可观测性。
 */
export function replenishContracts(state: GameState): number {
  const types: ContractFaction[] = ['sect', 'guild', 'ghost'];
  const targets: Record<ContractFaction, number> = { sect: 0, guild: 0, ghost: 0 };
  for (const rawType of types) {
    // v2.1 CR-02 回归红线：宗门关系 ≤ 20 时宗门榜文替换为商会大宗
    const target: ContractFaction = (rawType === 'sect' && state.factions.sect <= 20) ? 'guild' : rawType;
    targets[target] += CONTRACT_RULES.perFaction;
  }

  const forceLoyalFlags = state.flags.forceLoyalNext as Record<ContractFaction, boolean> | undefined;
  let added = 0;
  for (const f of types) {
    const stock = state.contracts.filter(
      c => c.status === 'available' && c.faction === f && c.dueMonth >= state.month
    ).length;
    const need = targets[f] - stock;
    if (need <= 0) continue;
    for (let i = 0; i < need; i++) {
      const forced = !!forceLoyalFlags?.[f] && i === 0;
      const c = makeContract(state, f, state.contracts.length + added, forced);
      if (state.contracts.some(x => x.id === c.id)) c.id = `${c.id}_r${added}`;
      state.contracts.push(c);
      added++;
    }
    if (forceLoyalFlags) forceLoyalFlags[f] = false;
  }
  return added;
}

/**
 * v2.19 CR-04：清理历史榜文记录，避免数组无限膨胀。
 * 只清理 expired（月末作废的），done / failed 保留作履约历史。
 * 必须在「标记逾期」之前调用，否则刚标记的 expired 会被立刻删掉（回归红线要求可观测）。
 */
export function pruneExpiredContracts(state: GameState): number {
  const before = state.contracts.length;
  state.contracts = state.contracts.filter(c => c.status !== 'expired');
  return before - state.contracts.length;
}

/** 接令门槛校验 */
export function canAccept(state: GameState, contract: Contract): boolean {
  if (contract.faction === 'ghost') {
    return state.factions.magic >= 40 || state.marketRank >= 3;
  }
  return state.marketRank >= contract.requiredRank;
}

export function canFulfill(contract: Contract, product: Product | undefined): boolean {
  if (!product) return false;
  if (product.id !== contract.requiredProduct) return false;
  // v2.32 V32-24：仅孙牙人（allowResidue=true）可交残丹；老档 undefined 视为不可交
  if (product.isResidue && !contract.allowResidue) return false;
  return product.quality >= contract.minQuality;
}

export function matchedEffectCount(contract: Contract, product: Product | undefined): number {
  if (!product) return 0;
  const owned = new Set(product.effects.map(e => e.replace(/_[i]+$/, '')));
  return (contract.preferredEffects ?? []).filter(e => owned.has(e)).length;
}

export function premiumRate(contract: Contract, product: Product | undefined): number {
  const hits = matchedEffectCount(contract, product);
  if (hits >= 2) return 0.3;
  if (hits === 1) return 0.15;
  return 0;
}

/** v2.32 V32-08：品质 5 +5%，品质 6 +10%；与词条溢价加法叠加 */
export function qualityPremiumRate(q: Quality): number {
  return q >= 6 ? 0.10 : q === 5 ? 0.05 : 0;
}

export function estimateReward(contract: Contract, product: Product | undefined): number {
  if (!product) return contract.rewardTainted;
  const base = contract.rewardTainted;
  // 180 + round(180×0.15) + round(180×0.10) = 225；乘法会得 228（错）
  return base
    + Math.round(base * premiumRate(contract, product))
    + Math.round(base * qualityPremiumRate(product.quality));
}

/** v2.5 CR-04：抵达结算状态 */
export type ArrivalStatus = 'success' | 'discount' | 'fail';

export interface FulfillResult {
  success: boolean;
  reward: number;
  messages: string[];
  triggeredAmbush: boolean;
  witnessed: boolean;
  paid: number;
  /** v2.5 CR-04：结果状态，供抵达弹窗展示徽标 */
  status: ArrivalStatus;
  /** v2.5 CR-04：结算明细行（因果/功绩/声望/关系/折价等） */
  detailLines: string[];
}

/** 履约成功率（沿用 v1.4 公式，不改数值） */
export function computeRate(
  state: GameState, courier: Courier, route: Route, faction: ContractFaction
): number {
  const method = getShipmentMethod(courier);
  let rate = method.baseRate;
  if (route === 'short') rate -= 0.1;
  if (state.factions.tianTiao >= 70 && route === 'short') rate -= 0.1;
  if (state.resources.merit >= 70 && route === 'short') rate += 0.05;
  if (faction === 'ghost') rate -= 0.05;
  return clamp(rate, 0.05, 0.99);
}

/**
 * v2.35 V35-02：只用于**展示**的有效成功率。
 * 直接调用 computeRate，绝不复制公式——避免展示值与真正的判定值漂移。
 * 判定仍走 dispatch() 里的 computeRate + rng()，本函数不参与任何结算。
 */
export function effectiveRate(
  state: GameState, courier: Courier, route: Route, faction: ContractFaction
): number {
  return computeRate(state, courier, route, faction);
}

/**
 * v2.24 CR-01：单份契约的履约分配。
 * 口径：契约写「品质≥N」，则所有品质 ≥ N 的同 ID 成品都可用，允许跨堆、跨品质凑数；
 * 扣货优先扣高品级，剩余高品级留在库存。
 */
export function fulfillStacks(state: GameState, contract: Contract): StockAllocation {
  return allocateStacks(state, [{
    productId: contract.requiredProduct,
    minQuality: contract.minQuality,
    qty: contract.quantity
  }]);
}

/** v2.24 CR-04：发货预检结果（含可读的拒绝原因） */
export interface DispatchCheck {
  ok: boolean;
  reason?: string;
  allocation?: StockAllocation;
}

/**
 * v2.24 CR-01 / CR-04：发货预检。
 * 界面与引擎共用这一个判定，杜绝「界面能勾选、引擎静默拒发」。
 */
export function checkDispatch(state: GameState, contractIds: string[]): DispatchCheck {
  if (!contractIds.length) return { ok: false, reason: '尚未选择要发货的契约' };
  const demands: { productId: string; minQuality: Quality; qty: number }[] = [];
  for (const id of contractIds) {
    if (isContractInTransit(state, id)) return { ok: false, reason: '该契约已在发货途中' };
    const c = state.contracts.find(x => x.id === id && x.status === 'accepted');
    if (!c) return { ok: false, reason: '契约不在待履约状态' };
    demands.push({ productId: c.requiredProduct, minQuality: c.minQuality, qty: c.quantity });
  }
  const allocation = allocateStacks(state, demands);
  if (!allocation.ok) return { ok: false, reason: allocation.gap, allocation };
  return { ok: true, allocation };
}

/** 出发：建在途运单 + 预掷成功，不立即结算；耗时由外层 spendDays 统一处理 */
export function dispatch(
  state: GameState,
  contractIds: string[],
  courier: Courier,
  route: Route,
  options?: { escort?: boolean; trusteed?: boolean }
): Shipment | null {
  if (!contractIds.length) return null;
  const method = getShipmentMethod(courier);
  if (contractIds.length > method.batch) return null;
  // v2.39 V39-07：灵兽商队必须先开通月订阅（与雇佣信使同口径）
  if (courier === 'beast' && (state.stage < 2 || !state.beastCaravan)) return null;
  const first = state.contracts.find(c => c.id === contractIds[0] && c.status === 'accepted');
  if (!first) return null;

  // v2.24 CR-01：跨堆分配（品质达标即可凑数，优先扣高品级）；任一不足则整单不发出（不修改状态）
  const check = checkDispatch(state, contractIds);
  if (!check.ok || !check.allocation) return null;
  // v2.39 V39-08：扣费必须在库存校验通过之后，避免发货失败仍白扣 15 香火
  if (courier === 'beast') {
    if (state.resources.clean < 15) return null;
    state.resources.clean -= 15;
  }
  const slices: StockSlice[] = check.allocation.slices;

  const base = route === 'short'
    ? randInt(method.daysShort[0], method.daysShort[1])
    : randInt(method.daysLong[0], method.daysLong[1]);
  // v2.32 V32-02：买家远近系数；批量运单取第一份契约势力（与 computeRate 同口径）。
  // 基准近 3~5 / 远 6~8，乘系数后实际 3~10 天；意外封顶 12 天（time.MAX_SHIPMENT_DAYS）。
  const factor = HEAT_CONFIG.factionDistance[first.faction] ?? 1;
  const days = Math.max(3, Math.round(base * factor));
  const rate = computeRate(state, courier, route, first.faction);
  const success = rng() < rate;

  // productIds 必须是成品 ID（P01~P05），不是契约 ID；历史存档可能存错，这里按契约重新解析
  const productIds = contractIds.map(cid => {
    const c = state.contracts.find(x => x.id === cid);
    return c ? c.requiredProduct : '';
  }).filter(Boolean);
  const shipment: Shipment = {
    id: `SH_${state.month}_${state.shipments.length}_${Math.floor(rng() * 10000)}`,
    contractId: first.id,
    contractIds: [...contractIds],
    courier,
    route,
    productIds,
    departDay: state.day,
    totalDays: days,
    elapsedDays: 0,
    presetSuccess: success,
    presetRate: rate, // v2.35 V35-02：抵达弹窗据此说明「发货时已判定」的本次成功率
    pendingEvent: null,
    escort: options?.escort ?? false,
    trusteed: options?.trusteed ?? false,
    // v2.24 CR-03：记录实际发出的成品快照，抵达结算按此算溢价
    payloads: mergeSlices(slices).map(s => ({
      productId: s.productId, quality: s.quality, effects: [...s.effects], qty: s.qty
    })),
    // v2.39 V39-05：按契约逐份记录快照，抵达结算各取各的那一份，杜绝批量串味
    payloadGroups: Object.fromEntries(contractIds.map((cid, i) => [cid,
      mergeSlices(check.allocation!.groups?.[i] ?? []).map(s => ({
        productId: s.productId, quality: s.quality, effects: [...s.effects], qty: s.qty
      }))
    ]))
  };
  state.shipments.push(shipment);

  // v2.3.1 BUGFIX：唯一扣货点。手动发货与托管发货都经由此处，发货即扣货，仅扣一次。
  // v2.24 CR-01：按分配到的每一堆逐堆扣减（同一堆可能被多份契约共用），扣空后统一移除。
  for (const slice of slices) {
    const p = state.products.find(x => x.id === slice.productId && x.quality === slice.quality);
    if (!p) continue;                       // 防御：理论上不会走到
    p.quantity -= slice.qty;
  }
  state.products = state.products.filter(p => p.quantity > 0);

  // 警戒：近路推高，远路降低
  if (route === 'short') addHeat(state, 'dispatchShort', `派出${method.name}走近路`);
  else addHeat(state, 'fulfillLong', `派出${method.name}走远路`);

  addMonthLog(
    state,
    `派出${method.name}（${route === 'short' ? '近路' : '远路'}）`,
    `${contractIds.length} 份契约`,
    `预计 ${days} 天抵达`
  );
  return shipment;
}

/**
 * v2.39 V39-05：取该契约自己的发货快照；旧运单没有分组时回退整单快照。
 */
function snapshotFor(shipment: Shipment, ct: Contract): Product | undefined {
  const own = shipment.payloadGroups?.[ct.id];
  const source = own?.length ? own : shipment.payloads;
  if (!source?.length) return undefined;
  return sliceProduct(source.map(p => ({
    productId: p.productId, quality: p.quality, qty: p.qty ?? 1, effects: p.effects
  })), ct.requiredProduct);
}

/** 抵达：按预掷结果结算，成功走预算/额度结算，失败沿用 v1.4 惩罚 */
export function arrive(state: GameState, shipment: Shipment): FulfillResult {
  // v2.32 V32-24：批量运单先收集全部结果，循环结束后统一返回（原循环内 return 会丢第二份起的钱）
  const results: FulfillResult[] = [];
  for (const cid of shipment.contractIds ?? [shipment.contractId]) {
    const ct = state.contracts.find(c => c.id === cid && c.status === 'accepted');
    if (!ct) continue;
    // v2.24 CR-03：优先用运单快照算溢价（发货时货已扣掉），旧运单无快照才回退查库存
    const product = snapshotFor(shipment, ct)
      ?? state.products.find(p => p.id === ct.requiredProduct && p.quality >= ct.minQuality);

    if (shipment.presetSuccess) {
      // v2.1 CR-02：逾期抵达 → 货物半价卖对方（折价收货），另有声望/关系惩罚
      const overdue = ct.dueMonth < state.month;
      // 托管交付按基础价，不触发议价/鬼市加成
      let reward = shipment.trusteed ? ct.rewardTainted : estimateReward(ct, product);
      if (overdue) reward = Math.round(reward * 0.5);
      if (!shipment.trusteed && shipment.haggleFactor) {
        reward = Math.round(reward * shipment.haggleFactor);
      }
      if (!shipment.trusteed && ct.faction === 'ghost' && state.factions.magic >= 70 && !overdue) {
        reward = Math.round(reward * 1.1);
      }
      const { paid: basePaid, lines } = settleReward(
        state, ct, reward, shipment.trusteed ? 'trustee' : 'hand'
      );
      let paid = basePaid;
      let gain = paid / 10 + 5;
      // 黑市只对亲手交付生效，按真实抵达日判定，加成在折扣之后；逾期单不享黑市加成
      if (!shipment.trusteed && !overdue && isBlackMarketArrival(state, shipment)) {
        paid = Math.round(basePaid * (1 + blackMarketCleanBonus()));
        gain *= (1 + blackMarketReputationBonus());
        state.reputation += Math.max(1, Math.round(blackMarketReputationBonus() * 10));
        lines.push(`黑市暗涌期亲手交付：灵石 +${Math.round(blackMarketCleanBonus() * 100)}%，声望 +${Math.round(blackMarketReputationBonus() * 100)}%`);
      }
      state.resources.tainted += paid;
      // v2.32 V32-07：托管递送分成按实收酬劳计，月初随托管月费一起收
      if (shipment.trusteed) {
        const share = (state.flags.pendingTrusteeShare
          ?? { purchase: 0, brew: 0, deliver: 0 }) as Record<'purchase' | 'brew' | 'deliver', number>;
        share.deliver += paid * BALANCE.trusteeship.shareRateByKind.deliver;
        state.flags.pendingTrusteeShare = share;
      }
      state.resources.karma += ct.karmaGain;
      state.meritPoints += gain;
      state.monthlyMeritGain += gain;
      state.stats.fulfilledTotal += 1;
      if (overdue) {
        // 逾期惩罚（方案 A）：声望 -5、势力关系 -5
        state.reputation -= 5;
        applyFaction(state, factionKeyOf(ct.faction), -5);
        lines.push('逾期抵达，折价收货：报酬 ×50%，声望 -5，关系 -5');
      }
      // v2.32 V32-23：亲手 +5，托管不涨交情；逾期 -5 无论托管与否仍执行
      if (!shipment.trusteed) applyFaction(state, factionKeyOf(ct.faction), 5);
      addHeat(state, 'fulfillSuccess', `${ct.title}履约成功`);
      if (ct.faction === 'ghost') addHeat(state, 'fulfillGhost', '鬼市交易');

      lines.unshift(`履约成功：因果 +${paid}，功绩 +${gain.toFixed(1)}`);
      addMonthLog(
        state, `${ct.title}抵达`,
        overdue ? '逾期抵达' : (shipment.note ?? '一路无事'),
        lines.join('；')
      );
      ct.status = 'done';

      // v2.3.1 BUGFIX：成品已在 dispatch() 发货时扣除，抵达不再扣；运单在循环外统一移除
      // v2.5 CR-04：结算明细（供抵达弹窗预览，与正式结算同源）
      const detailLines = [
        `因果灵石 +${paid}`,
        `功绩 +${gain.toFixed(1)}`,
        `业障 +${ct.karmaGain}`,
        `关系：${factionName(factionKeyOf(ct.faction))} ${overdue ? '逾期 -5 / 交付 +5' : (shipment.trusteed ? '托管不涨交情' : '+5')}`
      ];
      if (overdue) detailLines.push('逾期抵达：酬劳 ×50%（折价收货），声望 -5');
      detailLines.push(...lines.filter(l => l.includes('黑市') || l.includes('折扣')));
      results.push({
        success: true, reward, paid,
        status: overdue ? 'discount' : 'success', detailLines,
        messages: lines, triggeredAmbush: false, witnessed: false
      });
    }
  }

  if (results.length) {
    state.shipments = state.shipments.filter(s => s.id !== shipment.id);
    return {
      success: true,
      reward: results.reduce((a, r) => a + r.reward, 0),
      paid: results.reduce((a, r) => a + r.paid, 0),
      status: results.some(r => r.status === 'discount') ? 'discount' : 'success',
      detailLines: results.flatMap(r => r.detailLines),
      messages: results.flatMap(r => r.messages),
      triggeredAmbush: false,
      witnessed: results.some(r => r.witnessed)
    };
  }

  // v2.39 V39-04：失败/救场与成功路径同构，整批契约逐份结算
  const ids = shipment.contractIds ?? [shipment.contractId];
  const targets = ids
    .map(id => state.contracts.find(c => c.id === id && c.status === 'accepted'))
    .filter((c): c is Contract => !!c);
  const rescued = state.factions.alliance >= 70 && !state.flags.allianceWitnessUsedThisMonth;
  if (rescued) state.flags.allianceWitnessUsedThisMonth = true;
  const failedResults: FulfillResult[] = [];

  for (const ct of targets) {
    if (rescued) {
      const reward = estimateReward(ct, snapshotFor(shipment, ct)
        ?? state.products.find(p => p.id === ct.requiredProduct));
      const { paid } = settleReward(state, ct, reward);
      state.resources.tainted += paid;
      const gain = paid / 10 + 5;
      state.meritPoints += gain;
      state.monthlyMeritGain += gain;
      state.stats.fulfilledTotal += 1;
      // v2.32 V32-23：救场也遵守「托管不涨交情」
      if (!shipment.trusteed) applyFaction(state, factionKeyOf(ct.faction), 5);
      addMonthLog(state, `${ct.title}抵达`, '散修盟证人出面', `失败转成功：因果 +${paid}`);
      ct.status = 'done';
      failedResults.push({
        success: true, reward, paid, status: 'success',
        detailLines: [`因果灵石 +${paid}`, `功绩 +${gain.toFixed(1)}`, '散修盟证人出面：失败转成功'],
        messages: ['散修盟证人出面，此事算了（失败转成功）'], triggeredAmbush: false, witnessed: true
      });
    } else {
      state.reputation -= 10;
      applyFaction(state, factionKeyOf(ct.faction), -5);
      state.flags.ambushedThisMonth = true;
      addHeat(state, 'fulfailShort', `${ct.title}履约失败`);
      addMonthLog(state, `${ct.title}抵达`, shipment.note ?? '一路无事', '履约失败：声望 -10，货物损失');
      ct.status = 'failed';
      failedResults.push({
        success: false, reward: 0, paid: 0, status: 'fail',
        detailLines: ['声望 -10，货物已损失', `关系：${factionName(factionKeyOf(ct.faction))} -5`, '无因果灵石入账'],
        messages: ['履约失败：声望 -10，货物损失'], triggeredAmbush: true, witnessed: false
      });
    }
  }

  state.shipments = state.shipments.filter(s => s.id !== shipment.id);
  if (failedResults.length) {
    return {
      success: rescued,
      reward: failedResults.reduce((a, r) => a + r.reward, 0),
      paid: failedResults.reduce((a, r) => a + r.paid, 0),
      status: rescued ? 'success' : 'fail',
      detailLines: failedResults.flatMap(r => r.detailLines),
      messages: failedResults.flatMap(r => r.messages),
      triggeredAmbush: failedResults.some(r => r.triggeredAmbush),
      witnessed: failedResults.some(r => r.witnessed)
    };
  }
  return {
    success: false, reward: 0, paid: 0, status: 'fail',
    detailLines: ['声望 -10，货物已损失'],
    messages: ['履约失败：声望 -10，货物损失'], triggeredAmbush: true, witnessed: false
  };
}

/** v2.5 CR-04：克隆状态预演结算（无随机分歧，返回与实际结算同一份明细） */
export function previewArrival(state: GameState, shipment: Shipment): FulfillResult {
  const clone = structuredClone(state);
  return arrive(clone, shipment);
}

/** 兼容旧调用：契约显示名（含熟客标记） */
export function contractLabel(c: Contract): string {
  return c.loyal ? `${c.title} · 熟客` : c.highValue ? `${c.title} · 高价值` : c.title;
}
