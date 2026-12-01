import type { GameState, ContactKey } from '../types/game';
import { rng } from '../utils/rng';
import { clamp } from './data';

/** 调整人物关系，钳制在 0~100 */
export function addContact(state: GameState, key: ContactKey, delta: number) {
  state.contacts[key] = clamp(state.contacts[key] + delta, 0, 100);
}

/** 三档议价：关系越高越易接受；返回是否接受与倍率 */
export function haggle(
  state: GameState,
  tier: 0 | 1 | 2,
  npc: ContactKey
): { accepted: boolean; factor: number } {
  const chance = Math.min(0.95, 0.75 + state.contacts[npc] / 400 - 0.12 * tier);
  const accepted = rng() < chance;
  addContact(state, npc, accepted ? 5 : -5);
  return { accepted, factor: accepted ? [1, 1.2, 1.4][tier] : 1 };
}

/** 议价锚点：随关系浮动 */
export function haggleAnchor(state: GameState, reward: number, npc: ContactKey): number {
  return Math.round(reward * (1 + state.contacts[npc] / 200));
}
