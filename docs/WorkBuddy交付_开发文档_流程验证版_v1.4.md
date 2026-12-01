# 《散修灵坊录》流程验证版 — 开发文档 v1.4

| 项目 | 内容 |
|---|---|
| 文档版本 | **v1.4（炼丹简化版）** |
| 对应需求 | `WorkBuddy交付_需求文档_流程验证版_v1.4.md` |
| 技术栈 | Vite + React + TypeScript + Electron + JSON + localStorage |
| 当前代码版本 | v1.02（改动后升为 **v1.03**） |
| 状态 | **待用户确认；确认前不得改动工程代码** |
| 上游版本 | `WorkBuddy交付_开发文档_流程验证版_v1.3.md` |

> 本文只写 v1.4 的**变更部分**。技术选型、脚手架、构建脚本、事件 JSON、账期/履约/功德/势力/结局算法、占位图替换机制、调试面板等**沿用 v1.3 开发文档**，不在本文重复。
> 与需求文档冲突时，以需求文档 FR-04 / FR-04A / FR-04B / FR-13 为准。

---

## 1. 改动总览

| 层 | 改动 | 文件 |
|---|---|---|
| 数据 | 新增 12 味药材、5 张配方、3 档火候文案；产品表换名换词条 | `herbs.json`（新）、`recipes.json`（新）、`heat.json`（新）、`products.json`（改） |
| 数据 | **契约偏好词条池必须同步替换**（旧值 huichun/ningshen/fengrui/baoyan 会导致契约永远命中不了新丹药） | `contracts_template.json`（改） |
| 数据 | 组件/九宫格数据**保留文件但不再读取** | `components.json`、`grid.json` |
| 类型 | 品质扩到 6 档；新增 `HerbSlot`/`Heat`/`BrewState`/`Herb`；`Product` 加特性等级与副作用 | `src/types/game.ts` |
| 引擎 | `formation.ts` → **`alchemy.ts`**（三步结算）；`materials.ts` → **药材采购/药渣出售** | 新增/替换 |
| 状态 | `CRAFT` 语义改为三步结算；新增投料/火候/药渣动作；读档迁移 | `src/engine/state.ts` |
| UI | `FormationGrid.tsx` → **`AlchemyTable.tsx` + `AlchemyResultModal.tsx`**；`MaterialShop.tsx` → **`HerbShop.tsx`** | `src/components/` |
| 图片 | `bg_formation.png` → `bg_alchemy.png` | `public/assets/` |
| 测试 | 自检、E2E、UI 巡检同步改写 | `scripts/*.mjs|cjs` |
| 版本 | `version.json` 1.02 → 1.03；exe 与标题页同步 | `version.json`、`electron/main.cjs` |

---

## 2. 工程结构（变更部分）

```text
src/
├─ data/
│  ├─ herbs.json          # 新增：12 味药材
│  ├─ recipes.json        # 新增：5 张配方
│  ├─ heat.json           # 新增：3 档火候文案与序位
│  ├─ products.json       # 改：5 种丹药，名称/词条全换
│  ├─ components.json     # 保留，不再读取
│  ├─ grid.json           # 保留，不再读取
│  └─ materials.json      # 删除或保留均可，不再读取
├─ engine/
│  ├─ alchemy.ts          # 新增，替代 formation.ts 的职责
│  ├─ herbs.ts            # 新增，替代 materials.ts 的职责
│  ├─ formation.ts        # 保留文件但不再被 state.ts 引用（避免外部引用断链）
│  └─ materials.ts        # 同上
├─ components/
│  ├─ AlchemyTable.tsx        # 新增：投料 + 火候 + 开炉
│  ├─ AlchemyResultModal.tsx  # 新增：逐条判定理由
│  ├─ HerbShop.tsx            # 新增（可由 MaterialShop.tsx 改名）
│  └─ FormationGrid.tsx       # 不再挂载，可保留文件
└─ types/game.ts
```

---

## 3. 数据模型（`src/types/game.ts`）

### 3.1 新增与修改的类型

```ts
export type Quality = 1 | 2 | 3 | 4 | 5 | 6; // 劣/下/中/上/极/绝

export type HerbSlot = 'main' | 'side' | 'lead';
export type Heat = 'mild' | 'medium' | 'fierce';   // 文火 / 中火 / 武火

export interface Herb {
  id: string;                 // HERB_ZIXIAOZHI 等
  name: string;               // 紫霄芝
  slots: HerbSlot[];          // 可投区域；甘露根/寒汀草为 ['main','side']
  cost: number;               // 香火灵石单价
}

export interface Recipe {
  productId: string;          // P01..P05
  main: Record<string, number>;   // { HERB_ZIXIAOZHI: 2, HERB_GUYUANSHEN: 1 }
  side: Record<string, number>;   // { HERB_GANLUGEN: 1, HERB_YUNLING: 1 }
  lead: Record<string, number>;   // { HERB_NINGLU: 1 } 或 {} 表示不放
  heat: Heat;
  mainEffect: string;         // huiqi
  sideEffect: string | null;  // guyuan
}

export interface InputItem {
  herbId: string;
  slot: HerbSlot;
}

export interface BrewState {
  inputs: InputItem[];        // 每一项代表 1 份，上限 6 项
  heat: Heat;                 // 默认 'medium'
}

export interface Product {
  id: string;
  name: string;
  quality: Quality;
  effects: string[];          // 如 ['huiqi_iii','guyuan_i','zaore']
  quantity: number;
  isResidue?: boolean;        // 主药不对时的残丹
}

export interface AlchemyResult {
  success: boolean;
  product: Product | null;
  quality: Quality | null;
  rate: number;               // 本次成丹率（百分数，已 clamp）
  lines: string[];            // 逐条判定理由，直接渲染到结算弹窗
  returned: Record<string, number>;  // 失败时返还的药材
  dregsGained: number;
}
```

`GameState` 变更：

```ts
export interface GameState {
  // ...v1.3 全部字段保留
  inventory: Record<string, number>; // key 改为 12 味药材 ID
  brew: BrewState;                   // 新增
  formation?: unknown;               // 旧字段保留可选，读档迁移时删除
  flags: Record<string, boolean | number | string>; // 新增 failStreak / potionDregs
}
```

---

## 4. JSON 数据（可直接落地）

### 4.1 `src/data/herbs.json`

```json
[
  { "id": "HERB_ZIXIAOZHI",    "name": "紫霄芝",   "slots": ["main"],        "cost": 12 },
  { "id": "HERB_GUYUANSHEN",   "name": "固元参",   "slots": ["main"],        "cost": 8  },
  { "id": "HERB_GANLUGEN",     "name": "甘露根",   "slots": ["main", "side"],"cost": 5  },
  { "id": "HERB_YUNLING",      "name": "云苓",     "slots": ["side"],        "cost": 6  },
  { "id": "HERB_NINGLU",       "name": "太阴凝露", "slots": ["lead"],        "cost": 8  },
  { "id": "HERB_BILIANZI",     "name": "碧莲籽",   "slots": ["main"],        "cost": 10 },
  { "id": "HERB_HANTINGCAO",   "name": "寒汀草",   "slots": ["main", "side"],"cost": 7  },
  { "id": "HERB_XUMAIGEN",     "name": "续脉根",   "slots": ["main"],        "cost": 12 },
  { "id": "HERB_QINGSHUANGGUO","name": "青霜果",   "slots": ["main"],        "cost": 6  },
  { "id": "HERB_YUEHUA",       "name": "望月华",   "slots": ["lead"],        "cost": 14 },
  { "id": "HERB_LIHUOZHUGUO",  "name": "离火朱果", "slots": ["main"],        "cost": 18 },
  { "id": "HERB_ZAOYANGSUI",   "name": "燥阳穗",   "slots": ["side"],        "cost": 5  }
]
```

### 4.2 `src/data/recipes.json`（5 张，唯一配方来源）

```json
[
  {
    "productId": "P01", "main": { "HERB_BILIANZI": 2, "HERB_HANTINGCAO": 1 },
    "side": { "HERB_GANLUGEN": 1, "HERB_YUNLING": 1 },
    "lead": { "HERB_NINGLU": 1 }, "heat": "mild",
    "mainEffect": "qingxin", "sideEffect": "chengyi"
  },
  {
    "productId": "P02", "main": { "HERB_GANLUGEN": 2, "HERB_QINGSHUANGGUO": 1 },
    "side": { "HERB_HANTINGCAO": 1, "HERB_YUNLING": 1 },
    "lead": { "HERB_NINGLU": 1 }, "heat": "mild",
    "mainEffect": "huadu", "sideEffect": "huhun"
  },
  {
    "productId": "P03", "main": { "HERB_ZIXIAOZHI": 2, "HERB_GUYUANSHEN": 1 },
    "side": { "HERB_GANLUGEN": 1, "HERB_YUNLING": 1 },
    "lead": { "HERB_NINGLU": 1 }, "heat": "medium",
    "mainEffect": "huiqi", "sideEffect": "guyuan"
  },
  {
    "productId": "P04", "main": { "HERB_XUMAIGEN": 2, "HERB_GUYUANSHEN": 1 },
    "side": { "HERB_YUNLING": 1, "HERB_GANLUGEN": 1 },
    "lead": { "HERB_YUEHUA": 1 }, "heat": "medium",
    "mainEffect": "humai", "sideEffect": "ninggang"
  },
  {
    "productId": "P05", "main": { "HERB_LIHUOZHUGUO": 3 },
    "side": { "HERB_ZAOYANGSUI": 1, "HERB_GANLUGEN": 1 },
    "lead": {}, "heat": "fierce",
    "mainEffect": "baolie", "sideEffect": null
  }
]
```

### 4.3 `src/data/heat.json`

```json
[
  { "id": "mild",   "name": "文火", "order": 0, "hint": "温和、清心、解毒" },
  { "id": "medium", "name": "中火", "order": 1, "hint": "回气、护脉、通用" },
  { "id": "fierce", "name": "武火", "order": 2, "hint": "暴烈、增伤、猛药" }
]
```

### 4.4 `src/data/products.json`

```json
[
  { "id": "P01", "name": "清心丹", "effects": ["qingxin", "chengyi"] },
  { "id": "P02", "name": "解毒丹", "effects": ["huadu", "huhun"] },
  { "id": "P03", "name": "回气丹", "effects": ["huiqi", "guyuan"] },
  { "id": "P04", "name": "护脉丹", "effects": ["humai", "ninggang"] },
  { "id": "P05", "name": "暴烈丹", "effects": ["baolie"] }
]
```

### 4.5 词条中文名映射（`src/engine/data.ts` 内常量或 `effects.json`）

```ts
export const EFFECT_NAMES: Record<string, string> = {
  qingxin: '清心', chengyi: '澄意', huadu: '化毒', huhun: '护魂',
  huiqi: '回气', guyuan: '固元', humai: '护脉', ninggang: '凝罡',
  baolie: '暴烈增伤', zaore: '燥热'
};
// 带等级：huiqi_iii → 回气 Ⅲ；转换时按后缀 _i/_ii/_iii 映射 Ⅰ/Ⅱ/Ⅲ
// 副特性 tooltip：澄意（心境澄明，心魔幻术难侵）/ 护魂（毒性不侵神魂）/
//               固元（真元内敛，不易散逸）/ 凝罡（罡气自生，护住体表）
```

### 4.6 `contracts_template.json` 词条池替换（**必须做，否则溢价机制失效**）

```json
{
  "sect":  { "preferredEffects": ["qingxin", "chengyi", "huadu", "huhun"] },
  "guild": { "preferredEffects": ["huiqi", "guyuan", "humai", "ninggang"] },
  "ghost": { "preferredEffects": ["baolie"] }
}
```

> 现有文件写的是 `["qingxin","huichun"]`、`["ningshen","fengrui"]`、`["baoyan","fengrui"]`，均为 v1.02 旧词条。不改则生成的契约偏好词条无法被新成品命中，v1.02 已实现的溢价功能等于失效。`zaore`（燥热）**不得**加入任何池。鬼市池仅 1 个词条：原「抽 2 个」逻辑去重后仍为 1 个偏好词条，鬼市契约溢价上限即为 +15%，无需修改生成代码。

### 4.7 `initialState.json` 变更片段

```json
{
  "version": "1.4",
  "resources": { "tainted": 0, "clean": 100, "merit": 0, "karma": 0 },
  "inventory": {
    "HERB_ZIXIAOZHI": 2, "HERB_GUYUANSHEN": 2, "HERB_GANLUGEN": 3,
    "HERB_YUNLING": 2, "HERB_NINGLU": 2, "HERB_BILIANZI": 2,
    "HERB_HANTINGCAO": 1, "HERB_XUMAIGEN": 0, "HERB_QINGSHUANGGUO": 0,
    "HERB_YUEHUA": 0, "HERB_LIHUOZHUGUO": 0, "HERB_ZAOYANGSUI": 0
  },
  "brew": { "inputs": [], "heat": "medium" },
  "flags": {
    "seed": 20261124, "failStreak": 0, "potionDregs": 0
  }
}
```

> 弟子 `rank` 字段、契约 `preferredEffects` 字段沿用 v1.02 现有结构，只换词条取值池。

---

## 5. 核心算法（`src/engine/alchemy.ts`）

### 5.1 辅助函数

```ts
const HEAT_ORDER: Record<Heat, number> = { mild: 0, medium: 1, fierce: 2 };
const POTENCY = [1.0, 0.7, 0.4]; // 同种药材第 1/2/3 份的药效系数

/** 按 slot 统计投入份数 */
function countBySlot(inputs: InputItem[], slot: HerbSlot): Record<string, number> {
  const out: Record<string, number> = {};
  for (const i of inputs) if (i.slot === slot) out[i.herbId] = (out[i.herbId] ?? 0) + 1;
  return out;
}

/** 严格相等比对：顺序无关，份数必须一致 */
function exactMatch(actual: Record<string, number>, expect: Record<string, number>): boolean {
  const ak = Object.keys(actual).sort(), ek = Object.keys(expect).sort();
  return ak.length === ek.length && ek.every(k => actual[k] === expect[k]);
}

/** 主药有效份数：同种第 n 份乘 POTENCY[n-1]，四舍五入 */
function effectiveMain(inputs: InputItem[]): number {
  const seen: Record<string, number> = {};
  let total = 0;
  for (const i of inputs) {
    if (i.slot !== 'main') continue;
    seen[i.herbId] = (seen[i.herbId] ?? 0) + 1;
    total += POTENCY[Math.min(seen[i.herbId], 3) - 1];
  }
  return Math.round(total);
}

/** 按主药集合（忽略份数）匹配配方；找不到则返回 null */
function findRecipe(inputs: InputItem[]): Recipe | null {
  const mainIds = Object.keys(countBySlot(inputs, 'main')).sort().join('|');
  return RECIPES.find(r => Object.keys(r.main).sort().join('|') === mainIds) ?? null;
}

/** 弟子加成：在岗最高阶位，不叠加 */
function discipleRateBonus(state: GameState): number {
  const ranks = state.disciples.filter(d => d.hired).map(d => Number(d.rank ?? 1));
  const top = ranks.length ? Math.max(...ranks) : 0;
  return top >= 3 ? 6 : top === 2 ? 3 : 0;
}
```

### 5.2 主结算函数

```ts
export function resolveAlchemy(state: GameState): AlchemyResult {
  const inputs = state.brew.inputs;
  const lines: string[] = [];
  const recipe = findRecipe(inputs);
  const mainActual = countBySlot(inputs, 'main');
  const sideActual = countBySlot(inputs, 'side');
  const leadActual = countBySlot(inputs, 'lead');

  // 1) 三项匹配判定（严格相等）
  const mainOK = !!recipe && exactMatch(mainActual, recipe.main);
  const sideOK = !!recipe && exactMatch(sideActual, recipe.side);
  const leadOK = !!recipe && (
    Object.keys(recipe.lead).length === 0
      ? Object.keys(leadActual).length === 0      // 配方不放药引，玩家也没放 → 匹配
      : exactMatch(leadActual, recipe.lead)
  );
  if (recipe) lines.push(`方案：${getProductDef(recipe.productId).name}`);
  else lines.push('主药不成方，只能出残丹。');

  // 2) 火候判定
  const heat = HEAT_ORDER[state.brew.heat];
  const d = recipe ? Math.abs(heat - HEAT_ORDER[recipe.heat]) : 2;
  lines.push(d === 0 ? '火候选对，品质上品起步。'
           : d === 1 ? '火候相邻，保底中品。'
           : '火候选错，成丹率下降，可能带燥热。');

  // 3) 成丹率
  let rate = 85;
  if (mainOK) { rate += 5; lines.push('主药全对 +5%'); }
  else if (recipe) lines.push('主药份数不符，无加成');
  if (sideOK) { rate += 5; lines.push('辅药全对 +5%'); }
  if (leadOK) { rate += 5; lines.push('药引匹配 +5%'); }
  rate += d === 0 ? 5 : d === 2 ? -15 : 0;
  const dBonus = discipleRateBonus(state);
  if (dBonus) lines.push(`弟子阶位加成 +${dBonus}%`);
  rate += dBonus;
  const failStreak = Number(state.flags.failStreak ?? 0);
  if (failStreak >= 3) { rate += 15; lines.push('连续失败三次，下次成丹率 +15%'); }
  rate = clamp(rate, 40, 95);
  lines.push(`成丹率 ${rate}%`);

  // 4) 成丹判定与保底
  const guaranteed = mainOK && d <= 1;
  const roll = rng();
  const success = guaranteed || roll < rate / 100;
  if (guaranteed) lines.push('主药对且火候未选错 → 保底成丹。');

  // 5) 品质（先业障惩罚，再保底）
  let q = 2;
  if (success) {
    const qr = rng();
    if (d === 0)      q = qr < 0.01 ? 6 : qr < 0.06 ? 5 : 4;
    else if (d === 1) q = qr < 0.20 ? 4 : 3;
    else              q = qr < 0.10 ? 3 : 2;
    if (state.resources.karma >= 70) { q -= 1; lines.push('业障 ≥70，品质 -1'); }
    if (guaranteed) q = Math.max(q, 3);
    q = clamp(q, 1, 6) as Quality;
  }

  // 6) 特性与副作用
  const effects: string[] = [];
  if (success && recipe) {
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
  }

  // 7) 扣料 / 返还（先按 herbId 汇总，再 ceil(n/2)，不得逐项累加）
  const returned: Record<string, number> = {};
  let dregsGained = 0;
  if (success) {
    for (const i of inputs) state.inventory[i.herbId] -= 1;
    state.flags.failStreak = 0;
    lines.push('药材全额消耗，成品入货卷。');
  } else {
    const counts: Record<string, number> = {};
    for (const i of inputs) counts[i.herbId] = (counts[i.herbId] ?? 0) + 1;
    for (const [hid, n] of Object.entries(counts)) {
      returned[hid] = Math.ceil(n / 2);
      state.inventory[hid] += returned[hid];
    }
    state.flags.failStreak = failStreak + 1;
    state.flags.potionDregs = Number(state.flags.potionDregs ?? 0) + 1;
    dregsGained = 1;
    lines.push('炼丹失败：返还一半药材，获得药渣 ×1。');
  }

  const productId = recipe?.productId ?? 'P01';
  const def = getProductDef(productId);
  const product: Product | null = success ? {
    id: productId,
    name: def.name,
    quality: q,
    effects,
    quantity: 1,
    isResidue: !recipe
  } : null;

  if (success && !recipe) {
    product!.quality = Math.min(product!.quality, 2) as Quality; // 残丹只出劣/下品
    product!.effects = ['qingxin_i'];
  }
  state.brew.inputs = [];
  const finalQuality = success ? (recipe ? q : Math.min(q, 2) as Quality) : null;
  return { success, product, quality: finalQuality, rate, lines, returned, dregsGained };
}
```

> **实现注意**：① 失败返还必须先按 `herbId` 汇总再 `ceil(n/2)`，逐项累加会翻倍；② 残丹的 `quality` 在返回对象中也应取限制后的值（`success ? (recipe ? q : Math.min(q,2)) : null`），避免结算弹窗与货卷显示不一致；③ 成功时 `effects` 带等级后缀，失败时为空。

### 5.3 成丹率速查（自检脚本用固定种子验证）

前提：**在岗弟子为外门（+0）**，辅药与药引均全对（+10%），主药全对时再 +5%。

| 情形 | 火候差 | 原始值 | 成丹率 | 保底 | 品质倾向 |
|---|---|---|---|---|---|
| 回气丹主药全对 + 中火 | d=0 | 85+5+5+5+5=105 | **95%**（封顶） | 是 | 上品起，5% 极品 / 1% 绝品 |
| 回气丹主药全对 + 文火 | d=1 | 85+5+5+5=100 | **95%**（封顶） | 是 | 中品起，20% 上品 |
| 回气丹主药全对 + 武火 | d=2 | 85+5+5+5-15=85 | **85%** | 否 | 多为下品，燥热概率 20% |
| 主药集合对但份数错 + 中火 | d=0 | 85+0+5+5+5=100 | **95%** | 否（主药不全对） | 按 d=0 品质，但无保底 |
| 连续失败 3 次后全对 + 中火 | d=0 | 105+15=120 | **95%**（封顶） | 是 | 上品起 |
| 执事弟子全对 + 中火 | d=0 | 105+6=111 | **95%**（封顶） | 是 | 上品起 |

> 自检脚本应断言：① 三档火候品质分布正确；② 主药全对且 d≤1 必成丹且品质 ≥3；③ 成丹率不超过 95%；④ 失败返还按 herbId 汇总后 `ceil(n/2)`；⑤ 12 味药材 ID 全覆盖；⑥ 5 张配方主药/药引能被正确匹配。

---

## 6. 状态机与存档

### 6.1 Action 变更

```ts
type Action =
  // v1.3 全部保留
  | { type: 'ADD_HERB'; herbId: string; slot: HerbSlot }   // 新增：投 1 份
  | { type: 'REMOVE_HERB'; herbId: string; slot: HerbSlot } // 新增：撤 1 份
  | { type: 'SET_HEAT'; heat: Heat }                        // 新增：选火候
  | { type: 'SELL_DREGS' }                                  // 新增：卖全部药渣，3 香火/份
  | { type: 'CRAFT' }                                       // 语义改为 resolveAlchemy
  // 删除：PLACE_COMPONENT
  | { type: 'BUY_HERB'; herbId: string; qty: 1 | 5 };       // 由 BUY_MATERIAL 改名
```

- `ADD_HERB` 校验：药材存在 → `herb.slots` 含目标槽位 → 该槽位当前总份数 < 上限（main 3 / side 2 / lead 1）→ 库存 > 0；全部通过才 push 到 `state.brew.inputs`。
- `REMOVE_HERB` 从 `inputs` 末尾移除首个匹配的项，**不立即返还库存**（开炉时统一扣/返；撤回只是没投进去）。
- `CRAFT` 前置：`inputs.length >= 2` 且 `state.resources` 足够（投料时已校验库存，此处再兜底）；成功后由 `resolveAlchemy` 扣料并写 `state.products`。
- 结算弹窗由 UI 读取最近一次 `AlchemyResult`（存在 React state 即可，不进存档）。

### 6.2 读档迁移（`loadGame` 内）

```ts
function migrate(raw: GameState): GameState {
  // 用字段检测而非 parseFloat 比较：旧存档 version 可能是 "1.2"/"1.3"，
  // parseFloat("1.3")=1.3 > parseFloat("1.03")，按版本号比较会误判为无需迁移。
  const isNew = !!raw.brew && !!raw.inventory
             && Object.prototype.hasOwnProperty.call(raw.inventory, 'HERB_ZIXIAOZHI')
             && !(raw as any).formation;
  if (isNew) return raw;
  const next: GameState = { ...raw, version: '1.4' };
  delete (next as any).formation;
  next.inventory = { ...INITIAL_INVENTORY };              // 12 味启动药材
  next.brew = { inputs: [], heat: 'medium' };
  next.flags = {
    ...next.flags,
    failStreak: 0,
    potionDregs: Number((next.flags as any).potionDregs ?? 0)
  };
  const OLD_EFFECT: Record<string, string> = {
    qingxin: 'qingxin', huichun: 'huadu', ningshen: 'huiqi',
    fengrui: 'humai', baoyan: 'baolie'
  };
  const OLD_NAME: Record<string, string> = {
    P01: '清心丹', P02: '解毒丹', P03: '回气丹', P04: '护脉丹', P05: '暴烈丹'
  };
  next.products = (next.products ?? []).map(p => ({
    ...p,
    name: OLD_NAME[p.id] ?? p.name,
    effects: p.effects.map(e => OLD_EFFECT[e] ?? e)
  }));
  next.contracts = (next.contracts ?? []).map(c => ({
    ...c,
    preferredEffects: (c.preferredEffects ?? []).map(e => OLD_EFFECT[e] ?? e)
  }));
  return next;
}
```

> 迁移必须在 `seedFrom(Number(parsed.flags.seed))` **之前**完成，保证随机序列一致。

---

## 7. UI 组件职责（变更部分）

| 组件 | 职责 |
|---|---|
| `AlchemyTable` | 三区投料（显示每味药材图标、份数、单价）、撤回按钮、火候三选一（序位与推荐提示）、开炉按钮（库存不足置灰并列出缺料）；**双槽位药材（甘露根/寒汀草）必须提供「投主药 / 投辅药」切换控件**，否则解毒丹辅药寒汀草无法正确投放；底部口诀「主药定丹·辅药提成功率·药引改变异·火候定品质」 |
| `AlchemyResultModal` | 渲染 `AlchemyResult.lines`；成功时显示品质档位（绝品专属样式）、特性等级、副作用标红；失败时显示返还清单与药渣数 |
| `HerbShop` | 12 味药材单价/库存、买 ×1/×5、药渣出售（3 香火/份）、香火不足置灰；明确标注因果灵石不可直购 |
| `AccountRoom` | 「灵脉图」→「炼丹台」，「材料铺」→「药材铺」；背景图换 `bg_alchemy.png` |
| `DisciplesPanel` | 阶位与晋升保留；删「灵根匹配格位品质 +1」，改为「阶位提升开炉成功率（外门 +0 / 内门 +3% / 执事 +6%）」 |
| `InventoryPanel` | 显示特性等级（回气 Ⅲ）、副作用标红、绝品专属样式；契约偏好命中预估沿用 v1.02 |
| `DebugPanel` | 新增「设置失败连击」「直接给药渣」开关，便于验收保底机制 |

**严禁出现**：`C_FURNACE` 等组件 ID、`P02` 等裸产品 ID、英文 `wood`/`water`/`mild`、九宫格 UI。全部通过 `getName()` / `EFFECT_NAMES` 转中文。

---

## 8. 测试脚本更新点

| 脚本 | 改动 |
|---|---|
| `scripts/selfcheck.mjs` | 删除 `resolveFormationCells`，改为 `resolveAlchemy` 复刻版；断言：三档火候品质、主药对保底、95% 封顶、失败返还向上取整、12 味药材 ID 全覆盖、5 张配方与主药/药引一致 |
| `scripts/e2e.cjs` | 布阵步骤改为 `ADD_HERB` ×4 / `SET_HEAT` / `CRAFT`；断言产出 P03、成功入货卷、履约可交付；全 8 月流程回归 |
| `scripts/ui-audit.mjs` | 新增页面：药材铺、炼丹台（投满+选中火）、结算弹窗（注入固定 seed 保底成功）；扩充英文 ID 检测正则：`C_[A-Z_]+`、`HERB_[A-Z_]+`、`wood|fire|water|metal|earth`、`\\bP0\\d\\b` |

> UI 巡检仍使用 Electron 本体 + `env -u ELECTRON_RUN_AS_NODE ... --remote-debugging-port=9223 .`，避免环境变量把 Electron 当 Node 跑。

---

## 9. 开发任务拆解（确认后按此顺序执行）

| 阶段 | 任务 | 验收 |
|---|---|---|
| P0 | 数据层：4 个新/改 JSON + 类型 + `data.ts` 读取函数 | `tsc --noEmit` 通过，JSON 全可解析 |
| P1 | `alchemy.ts` 结算引擎 + `herbs.ts` 采购/药渣 | 自检脚本覆盖三档火候与保底 |
| P2 | state reducer + 读档迁移 + `version.json` → 1.03 | 旧存档可迁移，字段无缺失 |
| P3 | 炼丹台 UI + 结算弹窗 + 药材铺 UI | 三次点击内开炉，理由逐条可读 |
| P4 | 弟子/货卷/榜文墙文案同步（词条池、阶位、绝品） | 无旧文案残留 |
| P5 | `bg_alchemy.png` 生成与替换 | 无破图 |
| P6 | 自检 + E2E + UI 巡检 + 修复发现的问题 | 全部 PASS，截图无异常 |
| P7 | 构建 Web + 打包 `LingFang_v1.03.exe` | exe 可运行，标题页 V1.03 / © ZS |

---

## 10. 风险与约束

1. **不得改动未提及系统**：契约报价、履约、功德、账期、事件、证据、结局、势力阈值保持 v1.3 原样。
2. **随机一致性**：所有随机必须走 `rng.ts`，禁止 `Math.random()`；`failStreak` 影响成丹率后必须清零。
3. **严格相等比对**：主药/辅药/药引份数用 `exactMatch`，不是 `>=`；放第 3 份不会算「全对」。
4. **返还去重**：失败返还是在按 `herbId` 汇总后算 `ceil(n/2)`，不是逐项累加。
5. **保底优先级**：业障 -1 在保底之前，`max(q,3)` 之后不可再被扣。
6. **旧文件保留**：`formation.ts` / `components.json` / `grid.json` 保留但不引用，防止历史脚本断链。
7. **自动巡检必须跑**：完成后需截图确认炼丹台、结算弹窗无英文 ID 与重叠。

---

## 附录 E 修订记录（v1.3 → v1.4）

| # | v1.3 实现 | v1.4 改动 |
|---|---|---|
| 1 | `formation.ts` 九宫格 + `resolveFormation` | 新增 `alchemy.ts` / `resolveAlchemy`，`state.ts` 不再引用 `formation.ts` |
| 2 | 7 组件 + 5 五行材料 + `materials.ts` | 12 药材 + `herbs.json` / `herbs.ts`；`BUY_MATERIAL` → `BUY_HERB` |
| 3 | `Quality = 1..5` | `Quality = 1..6`，`qualityName` 加绝品 |
| 4 | `PLACE_COMPONENT` / `formation` 字段 | `ADD_HERB` / `REMOVE_HERB` / `SET_HEAT` / `brew` 字段；读档删除 `formation` |
| 5 | 弟子灵根品质 +1 | `discipleRateBonus` 取最高阶位 +0/+3/+6% 成丹率 |
| 6 | 必成丹、无药渣、无连败 | `failStreak`、失败返还、`potionDregs`、`SELL_DREGS` |
| 7 | 旧产品词条池 | `EFFECT_NAMES` 新池 + 等级后缀 `_i/_ii/_iii`；旧存档映射迁移 |
| 8 | `bg_formation.png` | `bg_alchemy.png` |
| 9 | 自检/E2E/巡检围绕九宫格 | 全部改为投料/火候/结算流程，英文检测加 `HERB_`/五行英文 |
| 10 | 标题页 V1.02 / exe v1.02 | 升到 V1.03 / `LingFang_v1.03.exe` |
| 11 | 药材/词条沿用现实中药名 | `herbs.json`、`recipes.json`、`products.json`、`EFFECT_NAMES`、`contracts_template.json`、`initialState.json`、迁移映射全部同步新 ID（HERB_ZIXIAOZHI 等）；**单价、槽位、配方份数、火候均不变**；副特性改为 chengyi/huhun/guyuan/ninggang，迁移映射 `huichun→huadu` |
