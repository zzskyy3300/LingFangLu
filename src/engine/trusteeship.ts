import type { GameState, TrusteeKind, TrusteePref, Trusteeship } from '../types/game';
import {
  TRUSTEESHIP, BALANCE, HERBS, RECIPES, clamp,
  actionsForStage, feeMulForStage, trusteeKindName, getProductDef
} from './data';
import { rng } from '../utils/rng';
import { addMonthLog } from './time';
import { dispatch } from './contracts';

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

/** 设置托管：阶位决定可托管环节，Stage 1 不开放；三类可同时各设一人 */
export function setTrustee(s: GameState, discipleId: string, kind: TrusteeKind | null): boolean {
  const d = s.disciples.find(x => x.id === discipleId && x.hired);
  if (!d) return false;
  if (s.stage < 2) return false;
  if (kind) {
    const cfg = TRUSTEESHIP[`rank${d.rank}` as 'rank1' | 'rank2' | 'rank3'];
    if (!cfg || !cfg.kinds.includes(kind)) return false;
  }
  if (kind) {
    s.trusteeship = s.trusteeship.filter(t => !(t.kind === kind && t.discipleId !== discipleId));
    if (!s.trusteeship.some(t => t.discipleId === discipleId && t.kind === kind)) {
      s.trusteeship.push({
        discipleId, kind, pref: {}, sprite: '灵仆', lastTarget: '',
        task: { label: '空闲', etaDays: 0, status: '空闲' }, recentFail: ''
      });
    }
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

/** 库存最低的已解锁品类 */
function lowestStockHerb(s: GameState): string {
  const keys = Object.keys(s.inventory);
  if (!keys.length) return '';
  return keys.reduce((best, k) => (s.inventory[k] ?? 0) < (s.inventory[best] ?? 0) ? k : best, keys[0]);
}

/** 按 pref 选择本次动作目标；返回是否因安全库存切换 */
export function pickTarget(s: GameState, t: Trusteeship): { id: string; switched: boolean } {
  if (t.kind === 'purchase') {
    let target = t.pref?.herbClass || '';
    if (!HERBS.some(h => h.id === target)) target = lowestStockHerb(s);
    const switched = !!target && t.lastTarget === target && (s.inventory[target] ?? 0) >= safeStockCap(s, target);
    if (switched) target = lowestStockHerb(s);
    t.lastTarget = target;
    return { id: target, switched };
  }
  if (t.kind === 'brew') {
    const wanted = t.pref?.recipeId;
    if (wanted && RECIPES.some(r => r.productId === wanted)) return { id: wanted, switched: false };
    return { id: RECIPES[2]?.productId ?? RECIPES[0].productId, switched: false };
  }
  const wantHigh = t.pref?.route === 'highValue';
  const ct = s.contracts.find(c => c.status === 'accepted' && (!wantHigh || c.highValue));
  return { id: ct?.id ?? '', switched: false };
}

export interface TrusteeResult {
  kind: TrusteeKind;
  ok: boolean;
  detail: string;
}

/**
 * v2.36 V36-03：某灵仆某托管环节每月的实际动作次数。
 * Stage 基数 + 阶位修正 + 木灵根采购加成，下限 1。
 * UI 与执行器共用这个函数，避免界面显示的次数与实际执行次数漂移。
 */
export function trusteeActionsFor(stage: number, rank: number, kind: TrusteeKind, affinity: string): number {
  return Math.max(1,
    actionsForStage(stage) + (Number(rank ?? 1) - 2) + (kind === 'purchase' && affinity === 'wood' ? 1 : 0));
}

/**
 * 执行器：每月每类按 Stage 动作次数真实产出业务动作。
 * 托管交付按基础价，不触发议价/熟客赠品/黑市加成。
 */
export function executeTrusteeship(s: GameState): TrusteeResult[] {
  const results: TrusteeResult[] = [];
  if (s.stage < 2) return results;
  // v2.32 V32-07：产出分成在托管执行时累计，月初与 baseFee、任职保证金合并扣一次
  const share = (s.flags.pendingTrusteeShare ?? { purchase: 0, brew: 0, deliver: 0 }) as Record<TrusteeKind, number>;
  s.flags.pendingTrusteeShare = share;

  for (const t of [...s.trusteeship]) {
    const d = s.disciples.find(x => x.id === t.discipleId && x.hired);
    if (!d) continue;
    const rank = Number(d.rank ?? 1);
    // v2.36 V36-03：产能公式收敛到 trusteeActionsFor，UI 与执行器同源
    const actions = trusteeActionsFor(s.stage, rank, t.kind, d.affinity);
    const failRate = clamp(BALANCE.trusteeship.failRateByRank[String(rank)] ?? 0.08, 0, 1);
    for (let i = 0; i < actions; i++) {
      // v2.5 CR-10：保留失误率，移除扣忠诚/低忠诚加成（灵仆无忠诚之心）
      if (rng() < failRate) {
        t.task = { label: `${trusteeKindName(t.kind)}失误`, etaDays: 0, status: '失误' };
        t.recentFail = `${s.month}月${trusteeKindName(t.kind)}出现纰漏`;
        results.push({ kind: t.kind, ok: false, detail: `${d.name}${trusteeKindName(t.kind)}失误` });
        addMonthLog(s, '托管失误', `${d.name} · ${trusteeKindName(t.kind)}`, '本月动作出现纰漏');
        continue;
      }

      const target = pickTarget(s, t);
      if (t.kind === 'purchase') {
        if (target.id) {
          s.inventory[target.id] = (s.inventory[target.id] ?? 0) + 1;
          // v2.32 V32-07：采购分成基数 = 成功次数 × 药材 cost（不额外花香火，采购分支本就免费入库）
          share.purchase += (HERBS.find(h => h.id === target.id)?.cost ?? 0)
            * BALANCE.trusteeship.shareRateByKind.purchase;
          // v2.8：任务文案用中文名，不把 HERB_xxx 之类原始 ID 暴露给玩家
          const herbName = HERBS.find(h => h.id === target.id)?.name ?? target.id;
          t.task = { label: `采购${herbName}`, etaDays: 1, status: '采购中' };
          results.push({
            kind: t.kind, ok: true,
            detail: `${d.name}采购 1 份药材${target.switched ? '（库存已满，已切换采购目标）' : ''}`
          });
          if (target.switched) {
            addMonthLog(s, '安全库存', `${d.name} · ${trusteeKindName(t.kind)}`, '库存已满，已切换采购目标');
          }
        }
      } else if (t.kind === 'brew') {
        const recipe = RECIPES.find(r => r.productId === target.id);
        if (recipe) {
          // v2.24 CR-05：合并成品按「ID + 品质」匹配，避免把新丹并进其他品质的堆
          const existing = s.products.find(p => p.id === recipe.productId && p.quality === 3);
          if (existing) existing.quantity += 1;
          else {
            const nameMap: Record<string, string> = {
              P01: '清心丹', P02: '解毒丹', P03: '回气丹', P04: '护脉丹', P05: '暴烈丹'
            };
            s.products.push({
              id: recipe.productId, name: nameMap[recipe.productId] ?? '散丹',
              quality: 3, effects: [recipe.mainEffect], quantity: 1
            });
          }
          t.task = { label: `开炉${getProductDef(recipe.productId).name}`, etaDays: 2, status: '开炉中' };
          // v2.32 V32-07：成丹分成基数取丹药基础价值（无显式字段时按势力基准 100）
          const baseValue = (getProductDef(recipe.productId) as { baseValue?: number }).baseValue ?? 100;
          share.brew += baseValue * BALANCE.trusteeship.shareRateByKind.brew;
          results.push({ kind: t.kind, ok: true, detail: `${d.name}开炉成丹 1 份` });
        }
      } else if (target.id) {
        const contract = s.contracts.find(c => c.id === target.id);
        const sh = dispatch(s, [target.id], 'paper', 'short', { trusteed: true, escort: false });
        t.task = { label: `运货${contract?.title ?? target.id}`, etaDays: sh?.totalDays ?? 1, status: '运货中' };
        results.push({
          kind: t.kind, ok: !!sh,
          detail: sh ? `${d.name}送出${contract?.highValue ? '高价值' : ''}契约，按基础价结算` : `${d.name}暂无可运契约`
        });
      }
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
