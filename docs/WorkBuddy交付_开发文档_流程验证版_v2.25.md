# 《散修灵坊录》WorkBuddy 交付开发文档 · 流程验证版 v2.25

日期：2026-11-30
基线：`release/LingFang_v2.24`（源码 `D:\zs\WINproject\LinFangLu`）
依据：`WorkBuddy交付_需求文档_流程验证版_v2.25.md`（Q1=A / Q2=A / Q3=A / Q4=B / Q5=A / Q6 随机 ±5% / Q7 数量按月份分档）
状态：**待用户确认后开发**

---

## 一、本次改动总览

| CR | 目标 | 主改文件 |
|---|---|---|
| CR-01 | 榜文品种概率化（主力50/常规40/奇方10，Q4=B 偏重） | `contracts_template.json`、`contracts.ts`、`data.ts` |
| CR-02 | 数量按月份分档 U(m)=min(3,1+⌊(m-1)/3⌋) | `contracts.ts` |
| CR-03 | 酬劳公式化 BASE×(1+品质0.1)×批量折扣×K随机 | `contracts.ts`、`contracts_template.json`、`data.ts` |
| CR-04 | 三类市场同规则（数据驱动，无额外代码） | — |
| CR-05 | 榜文取消 + 惩罚（声望-3/关系-2，货卷入口） | `game.ts`、`state.ts`、`InventoryPanel.tsx`、`App.tsx` |
| CR-06 | 自检 / E2E / 巡检断言 | 三个脚本 |
| CR-07 | 版本号四处 + 三脚本升 2.25 | 五个文件 |

**关键约束**：`makeContract()` 是唯一生成入口（`generateContracts` / `refillContracts` / `replenishContracts` 都调它），CR-01~03 集中改这一个函数即可全覆盖。

---

## 二、代码改动清单

### 2.1 `src/data/contracts_template.json`（CR-01 / CR-03）

保留现有字段（`title` / `products` / `minQuality` / `karmaGain` / `requiredRank` / `preferredEffects` / `highValueProducts` / `rewardMin` / `rewardMax`），**新增 3 个字段**（`rewardMin/Max` 保留但不再用于计算，仅存档兼容，可加注释说明）：

```jsonc
// sect：
"basePrice": 100,
"productWeights": {
  "main": ["P01"],                                  // 主力 50%
  "common": { "P02": 20, "P03": 8, "P04": 8, "P05": 4 },  // 常规 40%（Q4=B 偏重）
  "odd": 10                                         // 奇方 10%（权重值）
},
// guild：
"basePrice": 185,
"productWeights": {
  "main": ["P04"],
  "common": { "P03": 20, "P01": 8, "P02": 8, "P05": 4 },
  "odd": 10
},
// ghost：
"basePrice": 300,
"productWeights": {
  "main": ["P05"],
  "common": { "P04": 16, "P03": 12, "P02": 8, "P01": 4 },
  "odd": 10
}
```

- 三行常规权重各自合计 **40**，加 main 50 + odd 10 = 100；
- 奇方池不写死 ID，运行时从 `ODD_RECIPES` 全表等权抽 1（O01~O08）；
- 保留 `products` 字段（旧档/其他引用仍可能读），但 `makeContract` 不再用它取品种。

### 2.2 `src/engine/data.ts`（CR-01 / CR-03 类型）

`CONTRACTS_TEMPLATE` 的类型断言（当前第 53~65 行）补两个可选字段，避免 TS 报错：

```ts
basePrice: number;
productWeights: {
  main: string[];
  common: Record<string, number>;
  odd: number;
};
```

`ContractRules` 接口（第 690 行）按需补 `rewardRandomMin?: number` / `rewardRandomMax?: number`（可选，默认 0.95 / 1.05，不写进 JSON 也可，代码里取常量）。

### 2.3 `src/engine/contracts.ts`（CR-01 / CR-02 / CR-03 核心）

重写 `makeContract()`（当前第 48~85 行）三段：

**① 品种抽取（替换第 60 行 `tpl.products[randInt(...)]`）**

```
抽一个 0~99 的整数 r：
  r < 50                     → main 池等权抽 1（当前每类 main 只有 1 种）
  50 <= r < 90               → common：按权重值归一化抽 1（如 ghost：P04 16/40、P03 12/40…）
  r >= 90                    → odd：ODD_RECIPES 全表等权抽 1，product = Oxx
```

- **奇方分支（整段独立处理，不走通用熟客逻辑）**：
  - `preferredEffects = []`（强制空，**跳过**第 62~66 行的词条抽取，否则 `loyal` 会强制抽 2 个死词条）；
  - `minQuality = 3`，且**即使 loyal 也不执行 +1**（熟客奇方只给酬劳 ×1.5，品质恒 3，避免死榜）；
  - `highValue = false`；
  - 标题不加后缀，沿用 `tpl.title`（需求品名已由 `getProductDef(Oxx).name` 显示奇方名）；
  - `karmaGain` 沿用 tpl（鬼市奇方仍 +15 业障）；
  - 使用记得从 `./data` **补 import `ODD_RECIPES`**（当前 contracts.ts 未引入，第 4~7 行 import 段加 `ODD_RECIPES`）。
- 常规/主力分支保持现有 `preferredEffects` 抽取与熟客 `minQuality+1` 逻辑不变。

**② 数量分档（替换第 74 行 `quantity: 1 + Math.floor(state.month / 3)`）**

```ts
const maxQty = Math.min(3, 1 + Math.floor((state.month - 1) / 3));
const w = [40, 35, 25].slice(0, maxQty);            // 上限1→[40]；上限2→[40,35]；上限3→[40,35,25]
const total = w.reduce((a, b) => a + b, 0);
let roll = rng() * total;
let quantity = maxQty;
for (let i = 0; i < w.length; i++) { if (roll < w[i]) { quantity = i + 1; break; } roll -= w[i]; }
```

- 月份无限递增，第 7 月起 maxQty 恒 3（无回卷）；
- 该逻辑建议抽成具名函数 `rollQuantity(month: number): number`，便于自检直接调用验证分档。

**③ 酬劳公式（替换第 53~58 行的 `randInt` 与熟客倍率）**

```
单价     = tpl.basePrice × (1 + minQuality × 0.1)
批量系数 = quantity===1 ? 1 : quantity===2 ? 2×0.90 : 3×0.85
K        = 0.95 + rng() × 0.10
reward   = round(单价 × 批量系数 × K)
若 loyal → reward = round(reward × 1.5)；minQuality = min(6, minQuality+1)
```

**注意顺序**：需求文档 Q6 明确「K 在数量折扣后、熟客倍率前乘」。实现时先算 `minQuality`（常规/主力熟客 +1，**奇方例外恒 3**），再用它算单价，再乘批量系数、K、熟客 1.5。熟客 quality +1 应在单价计算**之前**，否则与需求算例（熟客同时享受品质加成与 ×1.5）不符；奇方熟客不 +1 但仍吃 ×1.5。

**导出**：在文件末尾新增 `export function rollQuantity(month: number): number`（供自检断言分档）；其余保持内部。

### 2.4 `src/types/game.ts`（CR-05）

1. 第 88 行 `ContractStatus` 增 `'cancelled'`；
2. 第 711 行附近 `Action` 联合类型增：

```ts
| { type: 'CANCEL_CONTRACT'; id: string }
```

3. `Contract` 接口无需新字段（状态机标记足够）。

### 2.5 `src/engine/state.ts`（CR-05）

在 reducer 中新增 case（建议紧邻 `ACCEPT_CONTRACT` 之后，约第 1013 行）：

```ts
case 'CANCEL_CONTRACT': {
  const ct = next.contracts.find(c => c.id === action.id && c.status === 'accepted');
  if (!ct || isContractInTransit(next, ct.id)) return state;   // 在途禁止
  ct.status = 'cancelled';
  next.reputation -= 3;
  applyFaction(next, factionKeyOf(ct.faction), -2);
  log(next, `撤令：${contractLabel(ct)} · 声望 -3，${factionName(factionKeyOf(ct.faction))} -2`);
  break;
}
```

- 需确认 `factionName` 已 import（当前 contracts.ts 有，state.ts 若无则从 `./data` 补 import）；若不想加 import，日志可直接写势力 key；
- `clamp` 由 `applyFaction` 内部保证关系不低于 0；声望可为负（与逾期同口径）；
- 不调用 `refillContracts`（取消不补榜文），不耗天（`costOverride` 不动）；
- `isContractInTransit` 已在 state.ts import（第 5 行附近），无需新增。

### 2.6 `src/components/InventoryPanel.tsx`（CR-05 UI）

1. `Props`（第 15~19 行）增 `onCancel: (id: string) => void`；
2. 解构参数增 `onCancel`；
3. 在「待履约契约」每张卡片的 `.actions` 区（第 115~126 行 `.meta` 下方）增按钮：

```tsx
<button className="small ghost" disabled={inTransit}
  title={inTransit ? '货已发出，无法撤令' : '撤令：声望 -3，关系 -2'}
  onClick={() => onCancel(c.id)}>撤令</button>
```

- 在途禁用（与引擎判定同源 `isContractInTransit`）；
- `cancelled` 状态契约因 `accepted` 过滤自然不再显示。

### 2.7 `src/App.tsx`（CR-05 接线）

第 357~362 行 `<InventoryPanel>` 调用处补：

```tsx
onCancel={(id) => dispatch({ type: 'CANCEL_CONTRACT', id })}
```

### 2.8 兼容性（无需改动项）

- `settleReward` / `estimateReward` / `premiumRate` 全部基于 `rewardTainted` 派生，新公式只改写入值，下游全部自动生效；
- v2.24 跨堆履约、运单快照、熟客赠礼、宗门≤20 替换、v2.19 榜文常满与逾期罚则均不改代码；
- 旧存档已有的 `contracts[]` 保留原 `rewardTainted`，不做追溯重算。

---

## 三、测试与验证

### 3.1 引擎自检（`node scripts/selfcheck.mjs`）

在 esbuild 导出段（第 19~21 行）补 `rollQuantity`。新增断言块（放在 v2.24 块之后）：

1. **Q7 数量分档**：`rollQuantity(1..3)===1`、`(4..6)===2`、`(7..30)===3`、`(31)===3`（不回卷）；
2. **Q7 权重**：对 month=5 跑 3000 次 → 1/2 占比约 53/47 ±4%；month=10 → 40/35/25 ±4%；month=2 → 恒 1；
3. **CR-01 品种概率**：固定种子生成 3000 份，三类市场主力/常规/奇方占比约 50/40/10 ±4%；
4. **Q4=B 偏重**：常规档内宗门 P02 约 50%、商会 P03 约 50%、鬼市 P04 约 40%（±4%）；
5. **奇方榜文**：Oxx 能生成，`preferredEffects` 为空，`getProductDef('Oxx')` 不抛错，`minQuality===3`；构造熟客奇方断言 `minQuality` 仍为 3（无 +1）、酬劳仍 ×1.5、`preferredEffects` 仍为空（无死词条）；
6. **CR-03 酬劳**：构造固定 rng 使 K=1，断言鬼市 minQuality=4 的 1/2/3 个分别为 420/756/1071；宗门 minQuality=2 为 120/216/306；熟客 ×1.5 正确；
7. **Q6 随机**：K 恒在 [0.95,1.05)；同规格不同种子酬劳有差异；
8. **CR-05 撤令**：`CANCEL_CONTRACT` 后 status=`cancelled`、声望 -3、关系 -2；在途契约 dispatch 被拒（不改状态）；撤销后榜文墙不显示；
9. **回归红线**：逾期作废仍声望 -5 + 关系 -5；v2.24 跨堆履约与运单快照不变；v2.19 榜文常满不变；版本四处为 2.25。

### 3.2 端到端（`node scripts/e2e.cjs`）

- 版本断言 `2.24 → 2.25`（第 38、235 行等）；
- 新增用例：注入存档（含 accepted 契约）→ 派发 `CANCEL_CONTRACT` → 断言资源与状态正确；
- 新增用例：在途契约撤令被拒。

### 3.3 打包版 UI 巡检（`AUDIT_PORT=9224 node scripts/ui-audit.mjs`）

- 注入存档版本 `2.24 → 2.25`（第 68 行），版本报告断言同步；
- 新增项：
  1. 奇方榜文卡片正常渲染、无破图、无死词条标签；
  2. 货卷「撤令」按钮存在，在途契约上禁用；点击后惩罚提示文本正确；
  3. 数量档位文案与月份一致（注入 month=2 / 5 / 10 存档，核对卡片「数量 N」）。

### 3.4 版本同步（CR-07）

四处版本号 + 三脚本断言全部 `2.24 → 2.25`：
`version.json`、`package.json`、`src/data/initialState.json`、`src/engine/state.ts` 的 `migrate()`（第 462 行 `next.version`）；
`scripts/selfcheck.mjs`、`scripts/e2e.cjs`、`scripts/ui-audit.mjs`。

### 3.5 测试命令

```bash
cd /d/zs/WINproject/LinFangLu
npx tsc --noEmit
node scripts/selfcheck.mjs
node scripts/e2e.cjs
npm run build
node scripts/package-portable.mjs        # → release/LingFang_v2.25/
# UI 巡检：先清 ELECTRON_RUN_AS_NODE 起打包版带 --remote-debugging-port=9224
AUDIT_PORT=9224 node scripts/ui-audit.mjs
```

---

## 四、风险与回归红线

| 风险 | 应对 |
|---|---|
| 品种权重表结构变化 | `as unknown as` 类型断言，旧档不读新字段也能跑 |
| 奇方 productId=Oxx 的图标 | 复用 `getProductDef` 与现有 `ProductIcon`，Oxx 走默认丹药图标；巡检确认无破图 |
| 熟客 quality+1 与单价顺序 | 先升 quality 再算单价（见 2.3），自检用熟客算例锁定 |
| 撤令在途判定 | 复用 `isContractInTransit`，与发货预检同源，界面按钮 disabled 与引擎双重拦截 |
| 经济膨胀 | Q7 分档使前 3 月恒 1 个，通胀推迟到 7 月后；若实机过快再下调 BASE（不改本次） |

**必须保持不变**：v2.24 跨堆履约/优先扣高品级/运单快照；v2.19 榜文常满、未接逾期作废、已接逾期声望 -5 关系 -5；熟客赠礼、宗门≤20 替换；证据恒 3、事件机制（v2.20）。

---

## 五、交付物

- 程序：`release/LingFang_v2.25/` 整目录（含 `ffmpeg.dll`，**不生成 zip**，整目录拷贝）；
- 文档：本开发文档 + `WorkBuddy交付_需求文档_流程验证版_v2.25.md`；
- 版本号：四处 + 三脚本一致为 2.25。
