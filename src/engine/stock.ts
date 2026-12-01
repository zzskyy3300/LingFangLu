import type { GameState, Product, Quality } from '../types/game';
import { getProductDef, qualityName } from './data';

/**
 * v2.24 CR-01：库存分配单元（同一 ID、同一品质的一堆成品）。
 * 同一 ID 可能因炼丹顺序不同而分成多堆（不同品质），履约时允许跨堆、跨品质凑数。
 */
export interface StockSlice {
  productId: string;
  quality: Quality;
  qty: number;
  effects: string[];
}

/** v2.24 CR-01：一条库存需求（契约或任职任务） */
export interface StockDemand {
  productId: string;
  minQuality: Quality;
  qty: number;
  /** 需求展示名，默认取成品名 */
  label?: string;
}

export interface StockAllocation {
  ok: boolean;
  /** 实际分配到的每一堆（不足时不完整，不可用于扣货） */
  slices: StockSlice[];
  /** 缺口说明（ok=false 时给出） */
  gap?: string;
}

/** v2.24：所有满足「同 ID + 品质达标」的成品堆，按品质从高到低 */
export function qualifyingStacks(state: GameState, productId: string, minQuality: Quality): Product[] {
  return state.products
    .filter(p => p.id === productId && p.quality >= minQuality && p.quantity > 0)
    .slice()
    .sort((a, b) => b.quality - a.quality);
}

/** v2.24：把可用库存描述成「上品×1 + 中品×2」；传入 pool 时按池内余量描述 */
export function describeAvailable(
  state: GameState,
  productId: string,
  minQuality: Quality,
  pool?: Map<string, number>
): string {
  const parts = qualifyingStacks(state, productId, minQuality)
    .map(p => ({
      quality: p.quality,
      qty: pool ? (pool.get(`${p.id}|${p.quality}`) ?? 0) : p.quantity
    }))
    .filter(x => x.qty > 0)
    .map(x => `${qualityName(x.quality)}×${x.qty}`);
  return parts.length ? parts.join(' + ') : '无';
}

/**
 * v2.24 CR-01：跨堆分配。
 * - 品质达标即可用于履约（契约写「品质≥N」），允许跨品质凑数；
 * - 优先扣高品级，剩余高品级留在库存；
 * - 多份需求共用同一库存池，任一需求不足则整体不成立（不产生部分扣减）。
 */
export function allocateStacks(state: GameState, demands: StockDemand[]): StockAllocation {
  const pool = new Map<string, number>();
  for (const p of state.products) {
    if (p.quantity > 0) pool.set(`${p.id}|${p.quality}`, p.quantity);
  }
  const slices: StockSlice[] = [];
  for (const d of demands) {
    const stacks = qualifyingStacks(state, d.productId, d.minQuality);
    let need = d.qty;
    for (const st of stacks) {
      if (need <= 0) break;
      const key = `${st.id}|${st.quality}`;
      const left = pool.get(key) ?? 0;
      if (left <= 0) continue;
      const take = Math.min(left, need);
      pool.set(key, left - take);
      need -= take;
      slices.push({ productId: st.id, quality: st.quality, qty: take, effects: [...st.effects] });
    }
    if (need > 0) {
      const name = d.label ?? getProductDef(d.productId).name;
      const have = describeAvailable(state, d.productId, d.minQuality, pool);
      return {
        ok: false,
        slices,
        gap: `库存不足：需 ${name}×${d.qty}（品质≥${qualityName(d.minQuality)}），现有 ${have}`
      };
    }
  }
  return { ok: true, slices };
}

/** v2.24：把分配结果还原成「成品对象」，取该 ID 中品质最高的一堆（用于溢价词条判定） */
export function sliceProduct(slices: StockSlice[], productId: string): Product | undefined {
  const hits = slices.filter(s => s.productId === productId).sort((a, b) => b.quality - a.quality);
  if (!hits.length) return undefined;
  const best = hits[0];
  return {
    id: best.productId,
    name: getProductDef(best.productId).name,
    quality: best.quality,
    effects: [...best.effects],
    quantity: hits.reduce((n, h) => n + h.qty, 0)
  };
}

/** v2.24：把多段分配合并成运单快照（同一 ID + 同一品质合并数量） */
export function mergeSlices(slices: StockSlice[]): StockSlice[] {
  const out: StockSlice[] = [];
  for (const s of slices) {
    const hit = out.find(x => x.productId === s.productId && x.quality === s.quality);
    if (hit) {
      hit.qty += s.qty;
    } else {
      out.push({ productId: s.productId, quality: s.quality, qty: s.qty, effects: [...s.effects] });
    }
  }
  return out;
}
