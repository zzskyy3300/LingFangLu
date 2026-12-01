import type { GameState } from '../types/game';
import { getHerb } from './data';

export const DREG_PRICE = 3;

/** v2.3：任意份数采购，供一键配料等场景复用 */
export function buyHerbQty(state: GameState, herbId: string, qty: number): boolean {
  if (!Number.isFinite(qty) || qty <= 0) return false;
  const cost = getHerb(herbId).cost * qty;
  if (state.resources.clean < cost) return false;
  state.resources.clean -= cost;
  state.inventory[herbId] = (state.inventory[herbId] ?? 0) + qty;
  return true;
}

/** 采购药材：香火充足则扣款入库，返回是否成功 */
export function buyHerb(state: GameState, herbId: string, qty: 1 | 5): boolean {
  return buyHerbQty(state, herbId, qty);
}

/** 出售全部药渣，3 香火/份 */
export function sellDregs(state: GameState): number {
  const count = Number(state.flags.potionDregs ?? 0);
  if (count <= 0) return 0;
  const gain = count * DREG_PRICE;
  state.flags.potionDregs = 0;
  state.resources.clean += gain;
  return gain;
}
