import type { GameState, TrusteeKind, TrusteePref, Trusteeship, Quality, TrusteeRun, Disciple } from '../types/game';
import {
  TRUSTEESHIP, BALANCE, HERBS, RECIPES, CLIENTS, PRODUCTS, clamp,
  actionsForStage, feeMulForStage, trusteeKindName, getProductDef
} from './data';
import { rng, randInt } from '../utils/rng';
import { addMonthLog } from './time';
import { isContractInTransit } from './contracts';
import { productStackKey } from './stock';

/** v2.47 V47-06：托管日志（原 state.ts 私有 log，这里内联避免新增导出面） */
function log(s: GameState, msg: string) {
  s.log.push(msg);
  if (s.log.length > 200) s.log.shift();
}

/** 升阶时同步灵仆产能与月费；返回播报信息，无变化返回 null */
export function syncTrusteeshipForStage(s: GameState): { oldFee: number; newFee: number; actions: number; text: string } | null {
  const hired = s.disciples.filter(d => d.hired);
  if (!hired.length) return null;
  const mul = feeMulForStage(s.stage);
  const actions = actionsForStage(s.stage);
  if (mul <= 0 && actions <= 0) return null;
  const oldMul = feeMulForStage(Math.max(1, s.stage - 1));
  const newFee = hired.reduce((sum, d) => sum + Math.round(BALANCE.trusteeship.baseFee.purchase * mul), 0);
  const oldFee = hired.reduce((sum, d) => sum + Math.round(BALANCE.trusteeship.baseFee.purchase * oldMul), 0);
  const feeText = oldFee === newFee
    ? `月费保持 ${newFee}`
    : `月费从 ${oldFee} 升至 ${newFee}`;
  return {
    oldFee, newFee, actions,
    text: `灵仆产能提升，每类每月 ${actions} 次动作，${feeText}，请确认现金流。`
  };
}

export interface PostCheck { ok: boolean; reason?: string; freeKinds?: TrusteeKind[] }

/**
 * v2.47 V47-01：岗位名额递进。
 * 规则不是字面的「三岗都有人才许同岗」，而是「先看这个灵仆还有没有可去且空着的岗位」——
 * 全员外门时只有采购一岗可做，字面规则会把玩法锁死。
 */
export function canTakePost(s: GameState, discipleId: string, kind: TrusteeKind): PostCheck {
  const d = s.disciples.find(x => x.id === discipleId && x.hired);
  if (!d) return { ok: false, reason: '灵仆未在用' };
  if (s.stage < 2) return { ok: false, reason: '第 2 幕起可托管' };
  const cfg = TRUSTEESHIP[`rank${d.rank}` as 'rank1' | 'rank2' | 'rank3'];
  if (!cfg || !cfg.kinds.includes(kind)) return { ok: false, reason: '阶位不足' };
  const mine = s.trusteeship.find(t => t.discipleId === discipleId);
  if (mine?.kind === kind) return { ok: true };              // 取消本岗，永远允许
  const occupied = s.trusteeship.some(t => t.kind === kind && t.discipleId !== discipleId);
  if (!occupied) return { ok: true };                        // 空岗直接进
  // 该岗已有人：看还有没有「他能做、且换岗后仍是空的」岗位（排除自己当前占的那个）
  const freeKinds = cfg.kinds.filter(k =>
    k !== mine?.kind && !s.trusteeship.some(t => t.kind === k && t.discipleId !== discipleId));
  if (freeKinds.length) {
    return {
      ok: false,
      freeKinds,
      reason: `还有空岗：${freeKinds.map(trusteeKindName).join('、')}，请先填满三个岗位`
    };
  }
  return { ok: true };                                       // 三岗都有人 → 允许同岗
}

/** 设置托管：阶位决定可托管环节，Stage 1 不开放；同类同岗需先填满空岗（v2.47 V47-01） */
export function setTrustee(s: GameState, discipleId: string, kind: TrusteeKind | null): boolean {
  const d = s.disciples.find(x => x.id === discipleId && x.hired);
  if (!d) return false;
  if (s.stage < 2) return false;
  if (kind) {
    const chk = canTakePost(s, discipleId, kind);
    if (!chk.ok) return false;
  }
  if (kind) {
    // v2.43 V43-16：同一弟子只保留一个岗位（换岗即顶掉本人旧岗）
    s.trusteeship = s.trusteeship.filter(t => t.discipleId !== discipleId);
    const entry: Trusteeship = {
      discipleId, kind, pref: {}, sprite: '灵仆', lastTarget: '',
      task: { label: '空闲', etaDays: 0, status: '空闲' }, recentFail: ''
    };
    s.trusteeship.push(entry);
    // v2.47 V47-06：设岗当月起排期，不等下月
    buildPlanFor(s, entry, d);
  } else {
    s.trusteeship = s.trusteeship.filter(t => t.discipleId !== discipleId);
  }
  return true;
}

/** 设置排班偏好 */
export function setTrusteePref(s: GameState, discipleId: string, pref: TrusteePref): boolean {
  const t = s.trusteeship.find(x => x.discipleId === discipleId);
  if (!t) return false;
  t.pref = { ...pref };
  return true;
}

export function trusteeFor(s: GameState, kind: TrusteeKind): Trusteeship | undefined {
  return s.trusteeship.find(t => t.kind === kind);
}

/** 当前阶段某类月费 */
export function monthlyFee(s: GameState, kind: TrusteeKind): number {
  return Math.round(BALANCE.trusteeship.baseFee[kind] * feeMulForStage(s.stage));
}

/** 全部托管月费合计 */
export function totalMonthlyFee(s: GameState): number {
  return s.trusteeship.reduce((sum, t) => sum + monthlyFee(s, t.kind), 0);
}

/**
 * 安全库存上限：近 3 个月月均消耗 ×1.5；无历史时默认 20×2。
 */
export function safeStockCap(s: GameState, herbId: string): number {
  const cfg = BALANCE.safetyStock;
  const hist = (s.herbConsumption?.[herbId] ?? []).slice(-cfg.monthsWindow);
  if (hist.length >= 2) {
    const avg = hist.reduce((a, b) => a + b, 0) / hist.length;
    return Math.max(1, Math.round(avg * cfg.multiplier));
  }
  return cfg.defaultBase * cfg.noHistoryMul;
}

/** 记录药材月消耗，供安全库存计算 */
export function recordHerbConsumption(s: GameState, herbId: string, qty: number) {
  if (!s.herbConsumption) s.herbConsumption = {};
  const hist = s.herbConsumption[herbId] ?? [];
  const idx = (s.month - 1) % BALANCE.safetyStock.monthsWindow;
  while (hist.length <= idx) hist.push(0);
  hist[idx] += qty;
  s.herbConsumption[herbId] = hist;
}

/** 库存从低到高第 rank 低的已解锁品类（rank=0 即最低，供同类多人错开采购目标） */
function lowestStockHerb(s: GameState, rank = 0): string {
  const keys = Object.keys(s.inventory);
  if (!keys.length) return '';
  // 并列库存沿用原 reduce 的「先出现者优先」，避免改口径后采购目标漂移
  const indexed = keys.map((k, i) => ({ k, i }));
  indexed.sort((a, b) => (s.inventory[a.k] ?? 0) - (s.inventory[b.k] ?? 0) || a.i - b.i);
  return indexed[Math.min(Math.max(0, rank), indexed.length - 1)].k;
}

/** 按 pref 选择本次动作目标；salt 为同类多人中的序号，避免同时买同一味；返回是否因安全库存切换 */
export function pickTarget(s: GameState, t: Trusteeship, salt = 0): { id: string; switched: boolean } {
  if (t.kind === 'purchase') {
    let target = t.pref?.herbClass || '';
    if (!HERBS.some(h => h.id === target)) target = lowestStockHerb(s, salt);
    const switched = !!target && t.lastTarget === target && (s.inventory[target] ?? 0) >= safeStockCap(s, target);
    if (switched) target = lowestStockHerb(s, salt + 1);
    t.lastTarget = target;
    return { id: target, switched };
  }
  if (t.kind === 'brew') {
    const wanted = t.pref?.recipeId;
    if (wanted && RECIPES.some(r => r.productId === wanted)) return { id: wanted, switched: false };
    return { id: RECIPES[2]?.productId ?? RECIPES[0].productId, switched: false };
  }
  const wantHigh = t.pref?.route === 'highValue';
  // v2.39 V39-10：在途契约不能作为托管运货目标，否则整月空转仍照付月费
  const ct = s.contracts.find(c => c.status === 'accepted'
    && !isContractInTransit(s, c.id) && (!wantHigh || c.highValue));
  return { id: ct?.id ?? '', switched: false };
}

export interface TrusteeResult {
  kind: TrusteeKind;
  ok: boolean;
  detail: string;
  /** v2.43 V43-15：逐弟子月志 / 账单聚合字段（同一弟子每类动作一条） */
  discipleId?: string;
  /** 香火等值：采购按药材 cost，开炉按丹药基础价值，运货按因果折算 */
  income?: number;
  /** 实际到账因果（采购/开炉为 0） */
  causeIncome?: number;
  clientName?: string;
  productName?: string;
  /** v2.39 V39-09：开炉成功时回传本次产出，失误时只降这一份 */
  productRef?: { id: string; quality: Quality; effects: string[] };
}

/**
 * v2.43 V43-19：排一趟随机运货跑单。
 * 客户按解锁幕随机、丹药五选一，收益第 2 幕 200~400、第 3 幕起 300~600 因果。
 * 阶位失误率沿用 failRateByRank：失误仍照走流程，但因果为 0。
 */
export function startTrusteeRun(s: GameState, d: Disciple): TrusteeRun {
  const stage = Number(s.stage) || 2;
  const clients = CLIENTS.filter(c => c.unlockStage <= stage);
  const client = clients.length ? clients[randInt(0, clients.length - 1)] : CLIENTS[0];
  const product = PRODUCTS[randInt(0, PRODUCTS.length - 1)];
  const lo = stage >= 3 ? 300 : 200;
  const hi = stage >= 3 ? 600 : 400;
  const rank = Number(d.rank ?? 1);
  const failRate = clamp(BALANCE.trusteeship.failRateByRank[String(rank)] ?? 0.08, 0, 1);
  const failed = rng() < failRate;
  const cause = failed ? 0 : Math.round(randInt(lo, hi) / 5) * 5;
  const travel = randInt(4, 8);
  return {
    discipleId: d.id, phase: 'travel', daysLeft: travel,
    // v2.47 V47-04：本趟总天数，与 daysLeft 同源，供进度百分比与「第 N/M 天」
    totalDays: travel,
    clientName: client?.shortName ?? '无名客', productName: product?.name ?? '散丹',
    cause, failed
  };
}

/** 推进跑单日程：travel 结束结算因果与分成，rest 结束再排下一轮 */
export function advanceTrusteeRuns(s: GameState, days: number): void {
  if (days <= 0 || !s.trusteeRuns?.length) return;
  const share = (s.flags.pendingTrusteeShare ?? { purchase: 0, brew: 0, deliver: 0 }) as Record<TrusteeKind, number>;
  const rate = BALANCE.trusteeship.shareRateByKind.deliver;
  const ended: TrusteeRun[] = [];
  for (const run of s.trusteeRuns) {
    run.daysLeft -= days;
    let guard = 0;
    while (run.daysLeft <= 0 && guard++ < 8) {
      const d = s.disciples.find(x => x.id === run.discipleId && x.hired);
      if (run.phase === 'travel') {
        const fee = Math.round(run.cause * rate * 10) / 10;
        if (run.cause > 0) {
          s.resources.tainted += run.cause;
          share.deliver += fee;
          addMonthLog(s, '运货送达', `${d?.name ?? run.discipleId} · 运货送达`,
            `${run.clientName} · ${run.productName}；因果 +${run.cause}；估值 ${run.cause}；分成 ${fee.toFixed(1)}`);
          // v2.47 V47-05：改走播报队列，逐条排队不被后写覆盖
          pushQuip(s, `${d?.name ?? '灵仆'}把${run.clientName}要的${run.productName}送到了，赚了 ${run.cause} 因果。`);
        } else {
          addMonthLog(s, '运货送达', `${d?.name ?? run.discipleId} · 运货送达`,
            `${run.clientName} · ${run.productName}；途中磕碰，因果 +0；估值 0；分成 0.0`);
          pushQuip(s, `${d?.name ?? '灵仆'}送${run.clientName}的${run.productName}路上出了岔子，这趟没赚到因果。`);
        }
        run.phase = 'rest';
        run.daysLeft += randInt(2, 4);
      } else {
        if (!d) { ended.push(run); break; }
        const next = startTrusteeRun(s, d);
        run.clientName = next.clientName;
        run.productName = next.productName;
        run.cause = next.cause;
        run.failed = next.failed;
        run.phase = 'travel';
        run.daysLeft += next.daysLeft;
        // v2.47 V47-04：同步本趟总天数，进度条才不会停在上一趟的比例
        run.totalDays = next.totalDays;
      }
    }
  }
  s.flags.pendingTrusteeShare = share;
  if (ended.length) s.trusteeRuns = s.trusteeRuns.filter(r => !ended.includes(r));
}

/**
 * v2.36 V36-03：某灵仆某托管环节每月的实际动作次数。
 * v2.47 V47-02：Stage 基数 + 阶位修正 + 对口灵根 +1（木→采购 / 火→炼丹 / 土→运货），下限 1。
 * UI 与执行器共用这个函数，避免界面显示的次数与实际执行次数漂移。
 */
export const AFFINITY_POST: Partial<Record<string, TrusteeKind>> = {
  wood: 'purchase', fire: 'brew', earth: 'deliver'
};

/** v2.47 V47-02：对口灵根每月 +1 次动作，不对口为 0 */
export function trusteeAffinityBonus(affinity: string, kind: TrusteeKind): number {
  return AFFINITY_POST[affinity] === kind ? 1 : 0;
}

export function trusteeActionsFor(stage: number, rank: number, kind: TrusteeKind, affinity: string): number {
  return Math.max(1,
    actionsForStage(stage) + (Number(rank ?? 1) - 2) + trusteeAffinityBonus(affinity, kind));
}

/**
 * v2.47 V47-05：托管播报队列。
 * 原 pendingAssistantQuip 是单值，月初一次跑完 N 个动作只会留下最后一条；
 * 队列逐条消费，同类同弟子同产出合并成「×N」。
 */
export function pushQuip(s: GameState, text: string, mergeKey?: string): void {
  const cur = Array.isArray(s.flags.pendingAssistantQuips)
    ? [...(s.flags.pendingAssistantQuips as string[])] : [];
  if (mergeKey) {
    const idx = cur.findIndex(x => x.startsWith(mergeKey));
    if (idx >= 0) {
      const m = /×(\d+)$/.exec(cur[idx]);
      cur[idx] = m ? cur[idx].replace(/×\d+$/, `×${Number(m[1]) + 1}`) : `${cur[idx]} ×2`;
      s.flags.pendingAssistantQuips = cur;
      return;
    }
  }
  cur.push(text);
  if (cur.length > 8) cur.splice(0, cur.length - 8);
  s.flags.pendingAssistantQuips = cur;
}

/**
 * v2.47 V47-06：托管失误判定改用确定性哈希，不消耗全局 rng。
 * 动作从「月初集中」改成「按天分散」后，若继续用 rng()，消费顺序变化会整体偏移主线随机序列。
 */
function trusteeRoll(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** v2.47 V47-06：29 天内的均分排期；from 为起点（月中设岗时用当前天） */
function planDays(from: number, count: number): number[] {
  const start = Math.max(1, Math.min(29, Math.floor(from) || 1));
  if (count <= 0) return [];
  const out: number[] = [];
  for (let i = 0; i < count; i++) out.push(start + Math.floor(i * (30 - start) / count));
  return [...new Set(out)].sort((a, b) => a - b);
}

/** v2.47 V47-06：为单个条目重建本月排期（运货不用排期） */
function buildPlanFor(s: GameState, t: Trusteeship, d: Disciple): void {
  if (t.kind === 'deliver') { t.plan = undefined; return; }
  const n = trusteeActionsFor(s.stage, Number(d.rank ?? 1), t.kind, d.affinity);
  t.plan = { month: s.month, days: planDays(s.day, n), done: 0 };
}

/** v2.47 V47-06：执行一次采购或开炉动作，即时生效并按真实当天写月志 */
function runTrusteeAction(s: GameState, t: Trusteeship, d: Disciple, salt: number, seq: number): TrusteeResult {
  const rank = Number(d.rank ?? 1);
  const failRate = clamp(BALANCE.trusteeship.failRateByRank[String(rank)] ?? 0.08, 0, 1);
  const kindName = trusteeKindName(t.kind);
  if (trusteeRoll(`${s.month}|${d.id}|${t.kind}|${seq}`) < failRate) {
    t.task = { label: `${kindName}失误`, etaDays: 0, status: '失误' };
    t.recentFail = `${s.month}月${kindName}出现纰漏`;
    addMonthLog(s, '托管失误', `${d.name} · ${kindName}`, '本次动作出现纰漏');
    if (t.kind === 'purchase') {
      s.resources.clean = Math.max(0, s.resources.clean - 15);
      log(s, '托管失误：采购多花了 15 香火');
      pushQuip(s, `${d.name}采购出了岔子，多花了 15 香火`);
    } else {
      // v2.39 V39-09：只降本弟子最近一次托管开炉产出的那一份，不误伤玩家自炼绝品
      const ref = t.lastProductRef;
      const p = ref ? s.products.find(x => productStackKey(x.id, x.quality, x.effects)
        === productStackKey(ref.id, ref.quality, ref.effects)) : undefined;
      if (p) p.quality = (p.quality - 1) as Quality;
      else log(s, '托管失误：本次开炉无成品可降级');
      pushQuip(s, `${d.name}开炉失手，这一炉没成丹`);
    }
    return { kind: t.kind, ok: false, discipleId: d.id, detail: `${d.name}${kindName}失误` };
  }

  const target = pickTarget(s, t, salt);
  if (t.kind === 'purchase') {
    if (!target.id) return { kind: t.kind, ok: false, discipleId: d.id, detail: `${d.name}暂无可采购药材` };
    s.inventory[target.id] = (s.inventory[target.id] ?? 0) + 1;
    const cost = HERBS.find(h => h.id === target.id)?.cost ?? 0;
    const fee = Math.round(cost * BALANCE.trusteeship.shareRateByKind.purchase * 10) / 10;
    const share = (s.flags.pendingTrusteeShare ?? { purchase: 0, brew: 0, deliver: 0 }) as Record<TrusteeKind, number>;
    share.purchase += fee;
    s.flags.pendingTrusteeShare = share;
    const herbName = HERBS.find(h => h.id === target.id)?.name ?? target.id;
    t.task = { label: `采购${herbName}`, etaDays: 1, status: '采购中' };
    addMonthLog(s, '托管', `${d.name} · 采购`,
      `采购 1 份${herbName}；估值 ${cost}；因果 0；分成 ${fee.toFixed(1)}`);
    if (target.switched) addMonthLog(s, '安全库存', `${d.name} · 采购`, '库存已满，已切换采购目标');
    pushQuip(s, `${d.name}采回 ${herbName} ×1`, `${d.name}采回 ${herbName}`);
    return {
      kind: t.kind, ok: true, discipleId: d.id, income: cost, causeIncome: 0, productName: herbName,
      detail: `${d.name}采购 1 份药材${target.switched ? '（库存已满，已切换采购目标）' : ''}`
    };
  }

  const recipe = RECIPES.find(r => r.productId === target.id);
  if (!recipe) return { kind: t.kind, ok: false, discipleId: d.id, detail: `${d.name}暂无丹方可开` };
  const effects = [`${recipe.mainEffect}_iii`];
  const existing = s.products.find(p => productStackKey(p.id, p.quality, p.effects)
    === productStackKey(recipe.productId, 3, effects));
  if (existing) existing.quantity += 1;
  else {
    const nameMap: Record<string, string> = {
      P01: '清心丹', P02: '解毒丹', P03: '回气丹', P04: '护脉丹', P05: '暴烈丹'
    };
    s.products.push({
      id: recipe.productId, name: nameMap[recipe.productId] ?? '散丹',
      quality: 3, effects, quantity: 1
    });
  }
  t.lastProductRef = { id: recipe.productId, quality: 3 as Quality, effects: [...effects] };
  const productName = getProductDef(recipe.productId).name;
  t.task = { label: `开炉${productName}`, etaDays: 2, status: '开炉中' };
  const baseValue = (getProductDef(recipe.productId) as { baseValue?: number }).baseValue ?? 100;
  const fee = Math.round(baseValue * BALANCE.trusteeship.shareRateByKind.brew * 10) / 10;
  const share = (s.flags.pendingTrusteeShare ?? { purchase: 0, brew: 0, deliver: 0 }) as Record<TrusteeKind, number>;
  share.brew += fee;
  s.flags.pendingTrusteeShare = share;
  addMonthLog(s, '托管', `${d.name} · 开炉`,
    `成丹 1 份${productName}；估值 ${baseValue}；因果 0；分成 ${fee.toFixed(1)}`);
  pushQuip(s, `${d.name}开炉，成丹 ${productName} ×1`, `${d.name}开炉，成丹 ${productName}`);
  return {
    kind: t.kind, ok: true, discipleId: d.id, income: baseValue, causeIncome: 0,
    productName, detail: `${d.name}开炉成丹 1 份`,
    productRef: { id: recipe.productId, quality: 3 as Quality, effects: [...effects] }
  };
}

/** v2.43 V43-19 / v2.47 V47-06：运货月初接单（行为与 v2.46 一致，只是从执行器里抽出来） */
function scheduleDeliver(s: GameState, t: Trusteeship, d: Disciple): TrusteeResult | null {
  if (!Array.isArray(s.trusteeRuns)) s.trusteeRuns = [];
  const existing = s.trusteeRuns.find(r => r.discipleId === d.id);
  if (existing) {
    t.task = {
      label: `运货${existing.productName}`, etaDays: existing.daysLeft,
      status: existing.phase === 'rest' ? '空闲' : '运货中'
    };
    return null;
  }
  const run = startTrusteeRun(s, d);
  s.trusteeRuns.push(run);
  t.task = { label: `运货${run.productName}`, etaDays: run.daysLeft, status: '运货中' };
  addMonthLog(s, '托管', `${d.name} · 运货`,
    `接单：${run.clientName} · ${run.productName}；因果 0（在路上）；分成 0.0`);
  return {
    kind: 'deliver', ok: true, discipleId: d.id, clientName: run.clientName,
    productName: run.productName, income: 0, causeIncome: 0,
    detail: `${d.name}接单：送${run.clientName}的${run.productName}`
  };
}

/** v2.47 V47-06：月初账期 / 设岗时重建全部排期；运货在此接单，采购与开炉只排期不产出 */
export function buildTrusteePlans(s: GameState): TrusteeResult[] {
  const results: TrusteeResult[] = [];
  if (s.stage < 2) return results;
  for (const t of s.trusteeship) {
    const d = s.disciples.find(x => x.id === t.discipleId && x.hired);
    if (!d) continue;
    if (t.kind === 'deliver') {
      const r = scheduleDeliver(s, t, d);
      if (r) results.push(r);
    } else {
      buildPlanFor(s, t, d);
    }
  }
  return results;
}

/**
 * v2.47 V47-06：确保当前月份有排期。
 * 排期正常由月初账期（buildTrusteePlans）重建，但开局与读档发生在月中，
 * 若不补建则当月完全没有托管产出 —— 必须在进入游戏的时刻补一次。
 */
export function ensureTrusteePlans(s: GameState): void {
  if (s.stage < 2 || !s.trusteeship?.length) return;
  for (const t of s.trusteeship) {
    if (t.kind === 'deliver') continue;
    if (t.plan && t.plan.month === s.month) continue;
    const d = s.disciples.find(x => x.id === t.discipleId && x.hired);
    if (d) buildPlanFor(s, t, d);
  }
}

/**
 * v2.47 V47-06：按天推进。fromDay..toDay（含）内到期的动作立即执行，月志写真实当天。
 * 临时改写 s.day 让 addMonthLog 取到正确日期，结束时在 finally 里还原。
 */
export function advanceTrusteeWork(s: GameState, fromDay: number, toDay: number): void {
  if (s.stage < 2 || !s.trusteeship.length) return;
  const lo = Math.max(1, Math.floor(fromDay) || 1);
  const hi = Math.min(29, Math.floor(toDay) || 0);
  if (hi < lo) return;
  const realDay = s.day;
  const purchasePeers = s.trusteeship.filter(x => x.kind === 'purchase');
  try {
    for (let day = lo; day <= hi; day++) {
      s.day = day;
      for (const t of [...s.trusteeship]) {
        if (t.kind === 'deliver') continue;
        const d = s.disciples.find(x => x.id === t.discipleId && x.hired);
        if (!d) continue;
        // 兜底：排期缺失或属于别的月份时，就地按当天重建，保证任何路径都能出产出
        if (!t.plan || t.plan.month !== s.month) buildPlanFor(s, t, d);
        const plan = t.plan!;
        const salt = t.kind === 'purchase' && purchasePeers.length > 1
          ? Math.max(0, purchasePeers.indexOf(t)) : 0;
        while (plan.done < plan.days.length && plan.days[plan.done] <= day) {
          runTrusteeAction(s, t, d, salt, plan.done);
          plan.done += 1;
        }
      }
    }
  } finally {
    s.day = realDay;
  }
}

/** 兼容入口：立刻跑完本月全部动作（selfcheck / 调试用；正常流程走 advanceTrusteeWork） */
export function executeTrusteeship(s: GameState): TrusteeResult[] {
  const results: TrusteeResult[] = [];
  if (s.stage < 2) return results;
  const purchasePeers = s.trusteeship.filter(x => x.kind === 'purchase');
  for (const t of [...s.trusteeship]) {
    const d = s.disciples.find(x => x.id === t.discipleId && x.hired);
    if (!d) continue;
    if (t.kind === 'deliver') {
      const r = scheduleDeliver(s, t, d);
      if (r) results.push(r);
      continue;
    }
    // 兼容入口语义是「立刻跑完本月全部动作」，每次调用都按当前 stage 重排期
    buildPlanFor(s, t, d);
    const plan = t.plan!;
    const salt = t.kind === 'purchase' && purchasePeers.length > 1
      ? Math.max(0, purchasePeers.indexOf(t)) : 0;
    while (plan.done < plan.days.length) {
      results.push(runTrusteeAction(s, t, d, salt, plan.done));
      plan.done += 1;
    }
  }
  return results;
}

/** v2.5 CR-10：灵仆不再叛门；仅清理已失效的托管条目 */
export function settleTrusteeship(s: GameState): { kind: TrusteeKind; failed: boolean }[] {
  const results: { kind: TrusteeKind; failed: boolean }[] = [];
  for (const t of [...s.trusteeship]) {
    const d = s.disciples.find(x => x.id === t.discipleId);
    if (!d) s.trusteeship = s.trusteeship.filter(x => x !== t);
  }
  return results;
}
