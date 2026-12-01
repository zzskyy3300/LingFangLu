import type { GameState, Element, Product, Quality, DiscipleRank } from '../types/game';
import { getComponent, getProductDef, getMonthConfig, GRID, clamp, rankName, elementName } from './data';
import { randInt } from '../utils/rng';

// 相生：wood→fire→earth→metal→water→wood
const SHENG: Record<Element, Element> = {
  wood: 'fire', fire: 'earth', earth: 'metal', metal: 'water', water: 'wood'
};
// 相克：wood→earth→water→fire→metal→wood
const KE: Record<Element, Element> = {
  wood: 'earth', earth: 'water', water: 'fire', fire: 'metal', metal: 'wood'
};

export function generates(a: Element, b: Element): boolean {
  return SHENG[a] === b;
}

export function overcomes(a: Element, b: Element): boolean {
  return KE[a] === b;
}

export function getOrthogonalNeighbors(index: number): number[] {
  const row = Math.floor(index / 3);
  const col = index % 3;
  const out: number[] = [];
  if (row > 0) out.push(index - 3);
  if (row < 2) out.push(index + 3);
  if (col > 0) out.push(index - 1);
  if (col < 2) out.push(index + 1);
  return out;
}

export function determineProduct(componentIds: string[]): string {
  const has = (id: string) => componentIds.includes(id);
  if (has('C_FURNACE') && has('C_RED') && has('C_THUNDER')) return 'P05';
  if (has('C_FURNACE') && has('C_THUNDER')) return 'P04';
  if (has('C_FURNACE')) return 'P03';
  if (has('C_WOOD_PLOT') && (has('C_MOON') || has('C_DRY_RACK'))) return 'P02';
  if (has('C_WOOD_PLOT')) return 'P01';
  return 'P01';
}

/** 品质加成明细（建议2：去重 + 上限衰减） */
interface QualityBreakdown {
  quality: number;
  lines: string[];
}

/**
 * 统一品质结算（v1.02 建议2）
 * - 格位匹配按五行去重（同五行多个组件只 +1）
 * - 相邻相生/相克按无序组件对去重，每对最多一次
 * - 灵仆灵根按灵仆去重（同一灵仆不因多个同灵根组件重复加分）
 * - 天时全局只计一次（月蚀 ×2 不再逐组件叠加）
 * - 正向加成上限 = min(3, 放置组件数)：单件最多中品、三件才可能极品
 */
function computeQuality(state: GameState, placed: NonNullable<GameState['formation']>[number][]): QualityBreakdown {
  const lines: string[] = [];
  const base = Math.max(2, ...placed.map(c => getComponent(c.componentId!).baseQuality));
  lines.push(`基础品质 ${base}（取组件基础值，最低 2）`);

  let positive = 0;
  let negative = 0;

  // 1) 格位匹配：按五行去重
  const matchedElements = new Set<Element>();
  for (const cell of placed) {
    const comp = getComponent(cell.componentId!);
    if (comp.element === cell.element && !matchedElements.has(comp.element)) {
      matchedElements.add(comp.element);
      positive += 1;
      lines.push(`格位五行匹配（${elementName(comp.element)}） +1`);
    }
  }

  // 2) 相邻相生/相克：按无序对去重，每对最多一次
  const seenPairs = new Set<string>();
  for (const cell of placed) {
    const comp = getComponent(cell.componentId!);
    for (const ni of getOrthogonalNeighbors(cell.index)) {
      const neighbor = (state.formation ?? []).find(c => c.index === ni);
      if (!neighbor?.componentId) continue;
      const key = cell.index < ni ? `${cell.index}-${ni}` : `${ni}-${cell.index}`;
      if (seenPairs.has(key)) continue;
      seenPairs.add(key);
      const nComp = getComponent(neighbor.componentId);
      if (generates(comp.element, nComp.element) || generates(nComp.element, comp.element)) {
        positive += 1;
        lines.push(`${comp.name} ↔ ${nComp.name} 相生 +1`);
      } else if (overcomes(comp.element, nComp.element) || overcomes(nComp.element, comp.element)) {
        negative -= 1;
        lines.push(`${comp.name} ↔ ${nComp.name} 相克 -1`);
      }
    }
  }

  // 3) 灵仆灵根：按灵仆去重
  const countedDisciples = new Set<string>();
  for (const cell of placed) {
    const comp = getComponent(cell.componentId!);
    const d = state.disciples.find(x => x.hired && x.affinity === comp.element && !countedDisciples.has(x.id));
    if (d) {
      countedDisciples.add(d.id);
      positive += 1;
      lines.push(`${d.name} 灵根匹配 +1（同一灵仆仅计一次）`);
    }
  }

  // 4) 天时：全局一次
  const ts = getMonthConfig(state.month);
  if (ts.boost === 'all' || placed.some(c => getComponent(c.componentId!).element === ts.boost)) {
    const bonus = ts.formationBonusMultiplier ?? 1;
    positive += bonus;
    lines.push(`天时「${ts.name}」加成 +${bonus}（全局仅计一次）`);
  }

  // 5) 业障
  if (state.resources.karma >= 70) {
    negative -= 1;
    lines.push('业障 ≥70 心魔 -1');
  }

  // 6) 正向加成上限：随组件数增长（1→+1，2→+2，3+→+3）
  const cap = Math.min(3, placed.length);
  const applied = Math.min(positive, cap);
  if (positive > cap) {
    lines.push(`正向加成 ${positive} 超出上限 +${cap}，按 +${cap} 结算`);
  }
  const quality = clamp(base + applied + negative, 1, 5);
  return { quality, lines };
}

/** 布阵品质结算（v1.2：组件免费、baseQuality 参与初始值） */
export function resolveFormation(state: GameState): Product | null {
  const placed = (state.formation ?? []).filter(c => c.componentId);
  if (placed.length === 0) return null;

  const { quality } = computeQuality(state, placed);

  const productId = determineProduct(placed.map(c => c.componentId!));
  const def = getProductDef(productId);
  return {
    id: def.id,
    name: def.name,
    quality: quality as Quality,
    effects: [...def.effects],
    quantity: 1
  };
}

/**
 * 建议5：灵仆分工。多组件配方需要更高阶的在岗灵仆主持。
 * 组件种类 1 → 无要求；2 → 需外门(1)；3 → 需内门(2)；4+ → 需执事(3)。
 * 取在岗灵仆中的最高阶位判定。
 */
export function requiredRankForComponents(componentCount: number): DiscipleRank {
  if (componentCount >= 4) return 3;
  if (componentCount === 3) return 2;
  if (componentCount === 2) return 1;
  return 1;
}

export function checkApprentice(state: GameState): { ok: boolean; reason: string } {
  const kinds = new Set(
    (state.formation ?? []).filter(c => c.componentId).map(c => c.componentId!)
  ).size;
  if (kinds === 0) return { ok: false, reason: '尚未放置组件' };
  const required = requiredRankForComponents(kinds);
  const best = state.disciples.filter(d => d.hired).reduce<DiscipleRank>(
    (max, d) => (d.rank > max ? d.rank : max), 1
  );
  if (best < required) {
    return {
      ok: false,
      reason: `此配方含 ${kinds} 种组件，需 ${rankName(required)}灵仆主持；当前最高 ${rankName(best)}`
    };
  }
  return { ok: true, reason: `${kinds} 种组件 · ${rankName(required)}灵仆可主持` };
}

/** 带明细的品质试算，供界面展示 */
export function previewFormation(state: GameState): { product: Product | null; lines: string[] } {
  const placed = (state.formation ?? []).filter(c => c.componentId);
  if (placed.length === 0) return { product: null, lines: ['尚未放置任何组件'] };

  const { quality, lines } = computeQuality(state, placed);
  const id = determineProduct(placed.map(c => c.componentId!));
  const def = getProductDef(id);
  return {
    product: { id, name: def.name, quality: quality as Quality, effects: [...def.effects], quantity: 1 },
    lines
  };
}

export function randomGridElements(): Element[] {
  return GRID.map(g => g.element);
}

export function craftCostHint(): string {
  return '组件免费 · 开炉不扣材料';
}

export function rollQuantity(month: number): number {
  return 1 + Math.floor(month / 3);
}

export function rollReward(min: number, max: number): number {
  return randInt(min, max);
}
