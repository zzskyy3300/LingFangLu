import type {
  AlchemyResult, GameState, Heat, HerbSlot, InputItem, Product, Quality, Recipe, OddRecipe, BrewPlan
} from '../types/game';
import { RECIPES, ODD_RECIPES, ASSISTANT, clamp, getHerb, getProductDef, getHeat, weatherOf, getFurnace } from './data';
import { rng } from '../utils/rng';
import { resolveConflicts, grantCodex, codexIdFor } from './codex';
import { addMonthLog } from './time';
import { attachNpcStatus } from './npcStatus';
import { recordHerbConsumption } from './trusteeship';

export const HEAT_ORDER: Record<Heat, number> = { mild: 0, medium: 1, fierce: 2 };
/** 同种药材第 1/2/3 份的药效系数 */
const POTENCY = [1.0, 0.7, 0.4];

/**
 * 火候偏离度：0 选对 / 1 相邻 / 2 选错。
 * 以 FR-04.9 示例与开发文档 §5.3 速查表为准：回气丹（中火）改武火按选错 d=2 结算，
 * 改文火按相邻 d=1；文火配武火、武火配文火同样为 d=2。
 */
export function heatDistance(selected: Heat, recommended: Heat): number {
  if (selected === recommended) return 0;
  if (recommended === 'mild') return selected === 'medium' ? 1 : 2;
  if (recommended === 'medium') return selected === 'mild' ? 1 : 2;
  return selected === 'medium' ? 1 : 2;
}

export function countBySlot(inputs: InputItem[], slot: HerbSlot): Record<string, number> {
  const out: Record<string, number> = {};
  for (const i of inputs) if (i.slot === slot) out[i.herbId] = (out[i.herbId] ?? 0) + 1;
  return out;
}

/** 顺序无关、份数严格一致的比对 */
export function exactMatch(actual: Record<string, number>, expect: Record<string, number>): boolean {
  const ak = Object.keys(actual).sort();
  const ek = Object.keys(expect).sort();
  return ak.length === ek.length && ek.every(k => actual[k] === expect[k]);
}

/** 主药有效份数：同种第 n 份乘药效系数，四舍五入 */
export function effectiveMain(inputs: InputItem[]): number {
  const seen: Record<string, number> = {};
  let total = 0;
  for (const i of inputs) {
    if (i.slot !== 'main') continue;
    seen[i.herbId] = (seen[i.herbId] ?? 0) + 1;
    total += POTENCY[Math.min(seen[i.herbId], 3) - 1];
  }
  return Math.round(total);
}

/** 按主药集合（忽略份数）匹配唯一配方 */
export function findRecipe(inputs: InputItem[]): Recipe | null {
  const mainIds = Object.keys(countBySlot(inputs, 'main')).sort().join('|');
  return RECIPES.find(r => Object.keys(r.main).sort().join('|') === mainIds) ?? null;
}

/** 奇方匹配：主/辅/引三项严格一致，优先于常规配方 */
export function findOddRecipe(inputs: InputItem[]): OddRecipe | null {
  const main = countBySlot(inputs, 'main');
  const side = countBySlot(inputs, 'side');
  const lead = countBySlot(inputs, 'lead');
  return ODD_RECIPES.find(o =>
    exactMatch(main, o.main) && exactMatch(side, o.side) && exactMatch(lead, o.lead)
  ) ?? null;
}

/** v2.3 CR-02：图鉴 id → 配方定义（普通丹 P_Pxx / 奇方 O_Oxx） */
export function findBrewDefByCodexId(codexId: string): Recipe | OddRecipe | null {
  if (codexId.startsWith('P_')) {
    return RECIPES.find(r => `P_${r.productId}` === codexId) ?? null;
  }
  if (codexId.startsWith('O_')) {
    return ODD_RECIPES.find(o => `O_${o.id}` === codexId) ?? null;
  }
  return null;
}

/** v2.3 CR-02：把配方展开为投料清单，并计算库存缺口与购药金额 */
export function buildBrewPlan(def: Recipe | OddRecipe, inventory: Record<string, number>): BrewPlan {
  const inputs: InputItem[] = [];
  const missing: Record<string, number> = {};
  let cost = 0;
  const groups: [HerbSlot, Record<string, number>][] = [
    ['main', def.main], ['side', def.side], ['lead', def.lead]
  ];
  for (const [slot, need] of groups) {
    for (const [herbId, n] of Object.entries(need)) {
      const have = inventory[herbId] ?? 0;
      for (let i = 0; i < Math.min(n, have); i += 1) inputs.push({ herbId, slot });
      if (n > have) {
        const gap = n - have;
        missing[herbId] = gap;
        cost += gap * getHerb(herbId).cost;
      }
    }
  }
  return {
    inputs,
    heat: def.heat,
    missing,
    missingCount: Object.values(missing).reduce((a, b) => a + b, 0),
    cost
  };
}

/** 投药性冲突对：清心↔暴烈、化毒↔燥热、澄意↔燥热 */
const CONFLICT_PAIRS: [string[], string[]][] = [
  [['HERB_BILIANZI', 'HERB_HANTINGCAO'], ['HERB_LIHUOZHUGUO', 'HERB_ZAOYANGSUI']],
  [['HERB_GANLUGEN', 'HERB_QINGSHUANGGUO'], ['HERB_ZIXIAOZHI', 'HERB_GUYUANSHEN']],
  [['HERB_YUNLING', 'HERB_NINGLU'], ['HERB_ZIXIAOZHI', 'HERB_GUYUANSHEN']]
];

/** 投料即时短评：相合 / 相冲 / 中性，纯展示不改数值 */
export function tastingLines(inputs: InputItem[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < inputs.length; i++) {
    const cur = inputs[i].herbId;
    let clash = false;
    for (let j = 0; j < i; j++) {
      const prev = inputs[j].herbId;
      if (CONFLICT_PAIRS.some(([a, b]) =>
        (a.includes(cur) && b.includes(prev)) || (b.includes(cur) && a.includes(prev))
      )) { clash = true; break; }
    }
    out.push(`${getHerb(cur).name}：${clash ? '相冲' : i === 0 ? '中性' : '相合'}`);
  }
  return out;
}

/** 火候预估：不新算公式，只把既有判定转成文案 */
export function heatEstimateText(selected: Heat, recommended: Heat | null): string {
  if (!recommended) return '主药不成方，火候只影响成丹率。';
  const d = heatDistance(selected, recommended);
  const bias = HEAT_ORDER[selected] < HEAT_ORDER[recommended] ? '文' :
    HEAT_ORDER[selected] > HEAT_ORDER[recommended] ? '武' : '';
  if (d === 0) return `火候相合，成丹率 +3%，品质上品起步。`;
  if (d === 1) return `当前火候偏${bias}，成丹率持平，保底中品。`;
  return `当前火候偏${bias}，成丹率 -8%，可能带燥热。`;
}

/** 开炉叙事短评：替代纯数字弹窗 */
export function revealNarration(q: Quality | null, oddText?: string): string {
  if (oddText) return oddText;
  const lines: Record<number, string> = {
    6: '炉中药香凝成一线，开炉时满室生辉。',
    5: '丹成，光华内敛，堪称上品。',
    4: '丹香扑鼻，成色稳当，可拿去坊市交差。',
    3: '丹丸中规中矩，能用。',
    2: '火候略差，丹色斑驳，勉强入袋。',
    1: '炉中只余焦味，残丹一枚。'
  };
  return lines[q ?? 1] ?? '炉火渐息。';
}

/** 灵仆加成：在岗最高阶位，不叠加；与是否设置托管无关 */
export function discipleRateBonus(state: GameState): number {
  const ranks = state.disciples.filter(d => d.hired).map(d => Number(d.rank ?? 1));
  const top = ranks.length ? Math.max(...ranks) : 0;
  return top >= 3 ? 5 : top === 2 ? 2 : 0;
}

/** 开炉前置校验：返回库存不足的药材名称 */
export function missingHerbs(state: GameState): string[] {
  const counts: Record<string, number> = {};
  for (const i of state.brew.inputs) counts[i.herbId] = (counts[i.herbId] ?? 0) + 1;
  return Object.entries(counts)
    .filter(([id, n]) => (state.inventory[id] ?? 0) < n)
    .map(([id]) => getHerb(id).name);
}

/**
 * v2.42 V42-11：丹炉特性专用随机源。
 * 基于 seed + 档位 + 全局炼丹次数的确定性哈希，**不消耗 rng()**，
 * 保证 T1 / 旧流程的数值基线与 E2E 完全不变。
 */
export function furnaceRoll(state: GameState, tier: number, brewCount: number, salt = 0): number {
  const seed = Number((state.flags as Record<string, unknown> | undefined)?.seed) || 20261124;
  let h = (seed ^ Math.imul(tier, 2654435761) ^ Math.imul(brewCount + 1, 2246822519) ^ Math.imul(salt + 1, 3266489917)) >>> 0;
  h ^= h >>> 16; h = Math.imul(h, 2246822507) >>> 0;
  h ^= h >>> 13; h = Math.imul(h, 3266489909) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** 丹炉品质上浮与多份丹的共同计算 */
export function furnaceYield(state: GameState, tier: number, brewCount: number, success: boolean) {
  if (!success) return { qualityUp: false, quantity: 1 };
  const f = getFurnace(tier);
  const qualityUp = furnaceRoll(state, tier, brewCount, 1) < f.qualityUp;
  const r = furnaceRoll(state, tier, brewCount, 2);
  const quantity = f.tripleRate > 0 && r < f.tripleRate ? 3
    : r < f.tripleRate + f.doubleRate ? 2 : 1;
  return { qualityUp, quantity };
}

/**
 * 三步炼丹结算：成丹率 → 品质 → 特性/副作用 → 扣料/返还。
 * 直接修改传入 state（调用方需先 clone），返回展示用的结算明细。
 * v2.42 V42-11：tier / brewCount 仅用于炉档加成与独立多份丹判定，默认 T1 等价旧行为。
 */
export function resolveAlchemy(state: GameState, tier: 1 | 2 | 3 | 4 = 1, brewCount = 0): AlchemyResult {
  const furnace = getFurnace(tier);
  const inputs = state.brew.inputs;
  const lines: string[] = [];
  const tasting = tastingLines(inputs);
  const odd = findOddRecipe(inputs);
  // 奇方沿用同一套成丹率与品质公式，只替换名称/特性/文案，不改核心数值
  const recipe: Recipe | null = odd
    ? {
        productId: odd.id, main: odd.main, side: odd.side, lead: odd.lead,
        heat: odd.heat, mainEffect: '', sideEffect: null
      }
    : findRecipe(inputs);
  const mainActual = countBySlot(inputs, 'main');
  const sideActual = countBySlot(inputs, 'side');
  const leadActual = countBySlot(inputs, 'lead');

  // 1) 三项匹配（严格相等）
  const mainOK = !!recipe && exactMatch(mainActual, recipe.main);
  const sideOK = !!recipe && exactMatch(sideActual, recipe.side);
  const leadOK = !!recipe && (
    Object.keys(recipe.lead).length === 0
      ? Object.keys(leadActual).length === 0
      : exactMatch(leadActual, recipe.lead)
  );
  if (odd) lines.push(`奇方：${odd.name}（${odd.unlockHint}）`);
  else if (recipe) lines.push(`方案：${getProductDef(recipe.productId).name}`);
  else lines.push('主药不成方，只能出残丹。');
  if (recipe && !mainOK) lines.push('主药份数不符，无主药加成');

  // 2) 火候判定：文→中→武，序位差 0/1/2
  const d = recipe ? heatDistance(state.brew.heat, recipe.heat) : 2;
  lines.push(
    d === 0 ? '火候选对，品质上品起步。'
      : d === 1 ? '火候相邻，保底中品。'
        : '火候选错，成丹率下降，可能带燥热。'
  );

  // 3) 成丹率
  // v2.42 V42-32：残丹与奇方统一按正常炼丹公式（残丹无配方 → 主/辅/引加成全 0，火候固定 d=2）
  let rate = 58;
  if (mainOK) { rate += 6; lines.push('主药全对 +6%'); }
  if (sideOK) { rate += 4; lines.push('辅药全对 +4%'); }
  if (leadOK) { rate += 4; lines.push('药引匹配 +4%'); }
  rate += d === 0 ? 3 : d === 2 ? -8 : 0;
  // v2.1 CR-03：天气炉温修正只改成丹率
  const { weather, tempMod } = weatherOf(state.month);
  if (tempMod > 0) { rate += 3; lines.push(`${weather}，炉温偏旺，成丹率 +3%`); }
  else if (tempMod < 0) { rate -= 3; lines.push(`${weather}，炉温偏弱，成丹率 -3%`); }
  const dBonus = discipleRateBonus(state);
  if (dBonus) lines.push(`灵仆阶位加成 +${dBonus}%`);
  rate += dBonus;
  // v2.42 V42-11：炉档成丹率加成（clamp 前，T1 为 0 不改旧行为）
  if (furnace.rateBonus) { rate += furnace.rateBonus * 100; lines.push(`${furnace.name}成丹率 +${Math.round(furnace.rateBonus * 100)}%`); }
  // v2.42 V42-32：连败概率加成（≥3 次 +15）删除，改为下方「连续两次失败必成」直通判定
  const failStreak = Number(state.flags.failStreak ?? 0);
  rate = clamp(rate, 60, 95);
  lines.push(`成丹率 ${rate}%`);

  // 4) 成丹判定与保底
  // v2.42 V42-32：guaranteed 不再直通成功，只用于品质段；新增连败两次必成
  const guaranteed = mainOK && d <= 1;
  const streakGuaranteed = failStreak >= 2;
  const success = streakGuaranteed || rng() < rate / 100;
  // v2.3 CR-06：失败摘要供结果弹窗与炼丹日志共用
  const failReason = success ? undefined
    : !recipe ? '主药不成方，仅出残丹未成'
      : d === 2 ? '火候失宜，成丹率下降未掷中' : '成丹率未掷中';
  if (streakGuaranteed) lines.push('连续失败两次，本次必成');

  // 5) 品质：业障扣减在保底之前
  let q: Quality = 2;
  if (success) {
    const qr = rng();
    if (d === 0) q = qr < 0.01 ? 6 : qr < 0.06 ? 5 : 4;
    else if (d === 1) q = qr < 0.20 ? 4 : 3;
    else q = qr < 0.10 ? 3 : 2;
    if (state.resources.karma >= 70) { q = Math.max(1, q - 1) as Quality; lines.push('业障 ≥70，品质 -1（保底前）'); }
    if (guaranteed) q = Math.max(q, 3) as Quality;
    // v2.42 V42-11：高阶炉保底提升（T3 d=0 / T4 d≤1）
    if (furnace.guaranteedUp === 'd0' && d === 0 && guaranteed) q = Math.max(q, 4) as Quality;
    if (furnace.guaranteedUp === 'd1' && d <= 1 && guaranteed) q = Math.max(q, 4) as Quality;
    q = clamp(q, 1, 6) as Quality;
    // v2.42 V42-11：品质上浮用独立随机源，不消耗 rng()
    if (furnaceRoll(state, tier, brewCount, 1) < furnace.qualityUp && q < 6) {
      q = (q + 1) as Quality;
      lines.push(`${furnace.name}火候充盈，品质 +1`);
    }
  }

  // 6) 特性与副作用
  let effects: string[] = [];
  if (success && recipe && !odd) {
    const lv = effectiveMain(inputs);
    const roman = lv >= 3 ? 'iii' : lv === 2 ? 'ii' : 'i';
    effects.push(`${recipe.mainEffect}_${roman}`);
    if (sideOK && recipe.sideEffect) effects.push(`${recipe.sideEffect}_i`);
    const p1 = d === 2 ? 0.20 : 0;
    const p2 = recipe.productId === 'P05' ? 0.15 : 0;
    if (rng() < 1 - (1 - p1) * (1 - p2)) {
      effects.push('zaore');
      lines.push('生成副作用：燥热');
    }
    effects = resolveConflicts(effects, lines);
  }

  // 7) 扣料 / 返还（先按 herbId 汇总，再向上取整）
  const returned: Record<string, number> = {};
  let dregsGained = 0;
  if (success) {
    for (const i of inputs) {
      state.inventory[i.herbId] = (state.inventory[i.herbId] ?? 0) - 1;
      recordHerbConsumption(state, i.herbId, 1);
    }
    state.flags.failStreak = 0;
    lines.push('药材全额消耗，成品入货卷。');
  } else {
    const counts: Record<string, number> = {};
    for (const i of inputs) counts[i.herbId] = (counts[i.herbId] ?? 0) + 1;
    for (const [hid, n] of Object.entries(counts)) {
      const back = Math.ceil(n / 2);
      returned[hid] = back;
      state.inventory[hid] = (state.inventory[hid] ?? 0) + back;
    }
    // v2.42 V42-32：连败计数恒定 +1（原「连败加成生效那次清零」分支已随 +15 删除）
    state.flags.failStreak = failStreak + 1;
    state.flags.potionDregs = Number(state.flags.potionDregs ?? 0) + 1;
    dregsGained = 1;
    lines.push('炼丹失败：返还一半药材，获得药渣 ×1。');
  }

  const productId = odd?.id ?? recipe?.productId ?? 'P01';
  const def = getProductDef(productId);
  const finalQuality = success ? (recipe ? q : Math.min(q, 2) as Quality) : null;
  // v2.42 V42-11：多份丹独立判定（T3 5% 双份；T4 10% 双份 + 1% 三份，互斥）
  const r = furnaceRoll(state, tier, brewCount, 2);
  const quantity = success ? (furnace.tripleRate > 0 && r < furnace.tripleRate ? 3
    : r < furnace.tripleRate + furnace.doubleRate ? 2 : 1) : 1;
  if (success && quantity > 1) lines.push(`${furnace.name}炉火充盈，丹成 ×${quantity}`);
  const product: Product | null = success ? {
    id: productId,
    name: def.name,
    quality: finalQuality as Quality,
    effects: recipe ? effects : ['qingxin_i'],
    quantity,
    isResidue: !recipe
  } : null;

  // 8) 图鉴首炼奖励（仅成功成丹时）
  let codexUnlocked: string[] = [];
  if (success && product) {
    // v2.43 V43-11 方案 B：撤销 V39-06 的残丹过滤，残丹与真丹一样照常写图鉴并发奖。
    // 用户已确认接受取消「残丹不刷图鉴奖励」的防刷防线（残丹只产 1~2 品，本就要能点亮 Q_1/Q_2）。
    // 仍保留燥热 E_zaore 过滤（见 V39-28）。
    const ids = [
      odd ? `O_${odd.id}` : codexIdFor('product', product.id),
      ...effects.filter(e => codexIdFor('effect', e) !== 'E_zaore').map(e => codexIdFor('effect', e)),
      // v2.36 V36-05：炼出 1~6 品均解锁对应图鉴格（原先只有绝品会写）
      ...(finalQuality ? [codexIdFor('quality', String(finalQuality))] : [])
    ];
    codexUnlocked = grantCodex(state, ids);
    codexUnlocked.forEach(t => lines.push(`丹方录解锁：${t}`));
    if (codexUnlocked.length) addMonthLog(state, '丹方录', '首次炼成', codexUnlocked.join('；'));
  }

  // 奇方副作用：只挂叙事标签与传闻，不参与数值结算
  let oddEffect: AlchemyResult['oddEffect'] = null;
  if (success && odd?.effect) {
    attachNpcStatus(state, odd.effect);
    oddEffect = odd.effect;
    state.flags.pendingAssistantQuip = ASSISTANT.oddQuip ?? '公子这炉丹炼得别致。';
    lines.push(`奇方副作用：${odd.sideText}`);
  }

  state.brew.inputs = [];
  return {
    success, product, quality: finalQuality, rate, lines, returned, dregsGained, codexUnlocked,
    failReason,
    tastingLines: tasting,
    heatEstimate: heatEstimateText(state.brew.heat, recipe?.heat ?? null),
    revealNarration: revealNarration(finalQuality, odd?.sideText),
    oddText: odd?.sideText,
    oddEffect
  };
}
