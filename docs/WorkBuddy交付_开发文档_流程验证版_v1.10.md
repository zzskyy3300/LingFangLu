# 《散修灵坊录》流程验证版 — 开发文档 v1.10

| 项目 | 内容 |
|---|---|
| 文档版本 | **v1.10（增量开发文档 · 基于 v1.06 已完成代码）** |
| 修改时间 | **2026-11-25**（可执行性评估、D1~D4 口径确认均标注此日期） |
| 日期 | 2026-11-25 |
| 配套需求文档 | `WorkBuddy交付_需求文档_流程验证版_v1.10.md` |
| 上游基线 | v1.9 完整基线 → **已实现为 v1.06（`LingFang_v1.06.exe`）** |
| 目标版本 | **v1.07**，`LingFang_v1.07.exe`，标题页 V1.07 / © ZS |
| 实施原则 | 批次 A → B → C；每批次独立全量回归，A 未全绿不得进 B |
| 技术栈 | Vite + React + TypeScript + Electron + JSON + localStorage |

---

## 1. 现状盘点（动手前必读）

### 1.1 代码里已有什么

| 模块 | 现状 | 对 v1.10 的意义 |
|---|---|---|
| `src/engine/trusteeship.ts` | `setTrustee()` 只写 `{discipleId, kind}`；`settleTrusteeship()` 只扣忠诚、掷失误、叛门，**不产生任何业务动作** | **D1 执行器必须新建**，否则 CR-02/03/05 不成立 |
| `src/engine/market.ts` | `settleReward()` 用单一 `CONTRACT_RULES.overflowRate = 0.5` | CR-04 改这里 |
| `src/engine/contacts.ts` | `addContact()` 支持关系增量 | CR-06 直接读，不改规则 |
| `src/engine/journey.ts` | 途中事件**已是文字三选一**，`resolveJourney()` 支持 days/clean/heat/karma/cargo/fightRoll | CR-10 只加押送增益，不重做弹窗 |
| `src/data/journeyEvents.json` | 三类事件，选项正好是绕路 / 行贿 / 硬闯 | 保持现状 |
| `src/data/months.json` | 8 条，取模循环，含 `boost` / `formationBonusMultiplier` / `karmaPerMonth` | CR-09 扩到 12，前 8 条不动 |
| `src/data/stages.json` | 5 阶段，含 `unlock` / `evidence` / `hint` | CR-01 加 `unlockBatch` |
| `src/data/recipes.json` | 5 张配方，`findRecipe()` 精确匹配 main/side/lead | CR-11 加 6 条奇方配方 |
| `src/components/AssistantBoy.tsx` | 八话题、播报、引路已实现 | CR-01/04/06/09/11/12/13 全部做**加法**，不重做 |
| `src/engine/state.ts` | `doAudit()` 已含寄放回流、债务、突袭、月中事件、月初重置、托管结算、阶段提示 | D1 执行器接入点在 `settleTrusteeship()` 之后 |
| 测试脚本 | selfcheck 61 PASS、e2e 40 PASS、ui-audit 17 页截图 | 每批次扩展，不得让 PASS 数倒退 |

### 1.2 关键结论

1. **托管是空壳**：这是本版最大的技术债。CR-02/03/05 不能靠 UI 硬编状态糊弄，必须补执行器。
2. **途中事件已经是选择式**：CR-10 文档里"普通在途自动掷定"与现状相反，按 D3 保持现状。
3. **书童只做加法**：所有书童相关 CR 都在 `AssistantBoy.tsx` 与 `assistant.json` 上加分支，不动主体结构。
4. **红线不可碰**：炼丹数值、契约溢价、四结局、证据总数（3）全部回归。

---

## 2. 版本演进映射（CR → 落地文件）

| CR | 主要落地文件 | 新增文件 |
|---|---|---|
| CR-01 | `stages.json`、`App.tsx`、`AccountRoom.tsx`、`AssistantBoy.tsx`、`assistant.json` | `src/engine/unlocks.ts` |
| CR-02 | `AccountRoom.tsx`、`trusteeship.ts`、`state.ts` | `src/components/WorkshopView.tsx` |
| CR-03 | `trusteeship.ts`、`types/game.ts`、`DisciplesPanel.tsx`、`trusteeship.json` | `src/engine/trusteeExecutor.ts`（与 D1 共用） |
| CR-04 | `market.ts`、`contracts_template.json`、`AssistantBoy.tsx` | — |
| CR-05 | `trusteeExecutor.ts`、`contracts.ts`、`InventoryPanel.tsx`、`market.ts` | — |
| CR-06 | `AssistantBoy.tsx` | — |
| CR-07 | `state.ts`、`EndingScreen.tsx`、`AccountRoom.tsx`、`types/game.ts` | `src/engine/office.ts`、`src/components/OfficePage.tsx`、`src/data/offices.json` |
| CR-08 | `state.ts`、`HearingScreen.tsx`、`types/game.ts` | — |
| CR-09 | `months.json`、`herbs.ts`、`contracts.ts`、`AssistantBoy.tsx` | `src/engine/season.ts`、`src/data/seasonalEvents.json` |
| CR-10 | `contracts.ts`、`types/game.ts`、`journey.ts`、`NewModals.tsx`、`contracts_template.json` | — |
| CR-11 | `recipes.json`、`codex.ts`、`AlchemyResultModal.tsx`、`AssistantBoy.tsx` | `src/data/oddRecipes.json`（或并入 `recipes.json`） |
| CR-12 | `state.ts`、`types/game.ts`、`AssistantBoy.tsx` | `src/engine/visitors.ts`、`src/components/Leaderboard.tsx` |
| CR-13 | `AssistantBoy.tsx`、`state.ts`、`types/game.ts` | — |

---

## 3. 实施顺序（v1.06 → v1.07）

```
批次 A：D1 执行器 → CR-01 → CR-02 → CR-03 → CR-04 → CR-05 → CR-06
        ↓ 全量回归（tsc + selfcheck + e2e + ui-audit + 截图）
批次 B：CR-07 → CR-08 → CR-09 → CR-10
        ↓ 全量回归
批次 C：CR-11 → CR-12 → CR-13
        ↓ 全量回归 → 打包 v1.07
```

每批次结束都必须跑：

```bash
npx tsc --noEmit
node scripts/selfcheck.mjs
node scripts/e2e.cjs
node scripts/ui-audit.mjs     # 需 Electron 在 9223 端口运行
npm run build
npm run package
```

---

## 4. D1 最小托管执行器（本版核心，批次 A 先行）

### 4.1 数据结构扩展

```ts
// src/types/game.ts
export interface Trusteeship {
  discipleId: string;
  kind: TrusteeKind;
  /** CR-03 排班配置，未配置时用默认优先级 */
  pref?: {
    herbTier?: 'low' | 'mid' | string;   // 采购：优先药材类别
    route?: 'short' | 'long' | 'highValue'; // 运货：优先线路/契约类型
    recipeId?: string;                    // 开炉：优先丹方
  };
}
```

`GameState.flags` 增加轻量标记（类型已允许 `boolean | number | string | string[]`）：

- `pendingOverflowHint?: boolean`（CR-04）
- `guideSeen?: string[]`（CR-01，可用 localStorage 替代）
- `lastAcceptedDay?: number`（CR-13）

### 4.2 执行器函数

新建 `src/engine/trusteeExecutor.ts`：

```ts
import type { GameState, TrusteeKind } from '../types/game';
import { HERBS, RECIPES, getHerb } from './data';
import { dispatch } from './contracts';
import { brewOnce } from './alchemy';
import { addMonthLog } from './time';

/** 月初结算后执行：每个未失误的托管动作各做 1 件事，返回日志行 */
export function executeTrusteeship(
  s: GameState,
  results: { kind: TrusteeKind; failed: boolean }[]
): string[];
```

执行规则：

| kind | 动作 | 数值约束 |
|---|---|---|
| `purchase` | 按 `pref.herbTier` 选 1~2 味药，按 `herb.cost` 扣香火并入库存 | **不改价格公式**；余额不足则跳过并记日志 |
| `brew` | 按 `pref.recipeId`（默认首张已解锁配方）用推荐火候炼 1 炉，产物入 `products` | **直接复用现有 `alchemy` 引擎**，不改成功率/品质公式 |
| `deliver` | 按 `pref.route` 从已备货契约中选 1 份，调 `dispatch(s, [id], courier, route, false)` | **不设议价标记** → CR-05 基础价结算；用现有在途机制 |

关键：**只有 `settleTrusteeship()` 返回 `failed === false` 的项才执行**；失误项记日志但不产出。

### 4.3 接入点

`src/engine/state.ts` 的 `doAudit()` 中，在 `const trusteeResults = settleTrusteeship(state);`（现约 269 行）之后插入：

```ts
const execLines = executeTrusteeship(state, trusteeResults);
execLines.forEach(line => addMonthLog(state, '托管执行', '坊内动态', line));
```

### 4.4 坊内动态视图派生（CR-02）

新建 `src/components/WorkshopView.tsx`，嵌入 `AccountRoom.tsx` 的账房页：

| kind | 派生位置 | 状态 | 预计完成 |
|---|---|---|---|
| `purchase` | 药圃 / 药材铺 | 本月已执行 ? "空闲" : "采购中" | 下次月底结算 |
| `brew` | 炼丹台 | 本月已执行 ? "空闲" : "开炉中" | 1 天 |
| `deliver` | 驿传点 | 有关联在途运单 ? "运货中" : "空闲" | 对应 `shipment` 剩余天数（`shipmentDaysLeft`） |
| 失误 | 原位置 | "失误" | — |

- 无托管显示"暂无弟子受雇"。
- 点击弟子弹简详情（当前任务 / 目标 / 预计完成 / 最近失误）。
- 窄窗口 ≤900px 时改为纵向堆叠，不遮挡主操作。
- **不新增状态字段**：全部从 `trusteeship`、`shipments`、`disciples` 与本月 `monthLog` 派生。

### 4.5 排班配置 UI（CR-03）

`DisciplesPanel.tsx` 在已雇佣弟子的托管开关旁增加下拉，调用 `SET_TRUSTEE` 时把 `pref` 一并传入。`setTrustee()` 扩展第三参数：

```ts
export function setTrustee(
  s: GameState, discipleId: string, kind: TrusteeKind | null, pref?: Trusteeship['pref']
): boolean
```

未解锁系统（如 stage < 4 的驿传）时对应下拉置灰。

---

## 5. 各 CR 技术实现要点

### CR-01 分批释放

- `stages.json` 每条加 `unlockBatch: 0 | 1 | 2 | 3`（阶段 1=0，阶段 2=1，阶段 3=2，阶段 4=3，阶段 5=3）。
- 新建 `src/engine/unlocks.ts`：

```ts
export type Feature = 'quota' | 'loyal' | 'codex' | 'garden' | 'rename' | 'contacts' | 'courier' | 'haggle';
export function isUnlocked(s: GameState, f: Feature): boolean;  // 查 stage 对应 unlockBatch
```

- `App.tsx` 侧栏与 `AccountRoom.tsx` 内嵌入口按 `isUnlocked` 置灰或隐藏。
- **救急豁免**：`MarketPanel.tsx` 的救济区与 `HerbShop.tsx` 的买药页签**不加 gate**。坊市页只 gate 预算 / 额度 / 熟客区。
- 引导气泡：`assistant.json` 加 `unlockGuides: Record<string, string>`；`AssistantBoy.tsx` 检测 stage 变化时弹一次，标记存 `localStorage['sanxiu_guide_seen_v107']`。

### CR-04 渐进折扣

`contracts_template.json` 的 `rules` 加：

```json
"overflowTiers": [
  { "max": 0.10, "rate": 0.8 },
  { "max": 0.20, "rate": 0.6 },
  { "max": 0.30, "rate": 0.5 },
  { "max": 99,    "rate": 0.5 }
]
```

`market.ts` 的 `settleReward()`：

```ts
const ratio = budget > 0 ? cut / budget : 1;
const rate = CONTRACT_RULES.overflowTiers.find(t => ratio <= t.max)!.rate;
const paid = full + Math.round(cut * rate);
if (ratio > 0.30) state.flags.pendingOverflowHint = true;
```

`overflowRate: 0.5` 保留作兜底。文案按档位显示"八折 / 六折 / 五折"，不再写死"五折"。

### CR-05 收益差

- `dispatch()` 增加 `escorted?: boolean` 参数，D1 的 deliver 传 `false` 且不设 `haggled`。
- `InventoryPanel.tsx` / 契约详情用现有 `computeRate()` 与基础价算出两个预估值并排显示。
- 熟客试用赠品是玩家主动 action，托管路径不调用 `sampleLoyal()`。

### CR-06 养客进度

`AssistantBoy.tsx` 的 `factions` 分支增加：

```
关系值 X / 阈值 60 / 差值 (60-X)
```

预计单数：若 `addContact` 单次增量固定则用 `Math.ceil(diff / delta)`；否则显示"按最近增量估算"。关系取自 `state.contacts[NPC_OF[f]]`。

### CR-07 仙盟任职

- `types/game.ts` 加：

```ts
export interface OfficeState {
  id: 'marketWarden' | 'elixirJudge' | 'courierEnvoy';
  sinceMonth: number;
  cooldownUntilMonth: number;
  taskProgress: [boolean, boolean, boolean];
}
// GameState: office: OfficeState | null
```

- `src/data/offices.json` 配三职位名称、三条月度任务模板、奖励文案。
- `src/engine/office.ts`：`takeOffice()`、`resignOffice()`、`refreshMonthlyTasks()`、`completeOfficeTask()`。
- `EndingScreen.tsx`：结局为 `redress` / `market`（洗冤 / 建市）时显示"接受仙盟任职"按钮 → `phase: 'playing'` 且 `office` 非空；另保留"宣告终局"按钮。
- `HearingScreen.tsx` 与 `EndingScreen.tsx` 均需经 `npx tsc` 核对结局 id 常量。
- 月度任务复用现有契约：在月初按任务模板生成/计数，不新增战斗与独立结算路径。

### CR-08 暂缓评价

- `GameState` 加 `hearingRating: number`（初始 0）。
- `doAudit()` 中当 `stageHold === true` 时：`state.hearingRating = Math.min(1.5, +(state.hearingRating + 0.5).toFixed(1))`；否则不加。
- `HearingScreen.tsx` 显示评价档位与一次性奖励（建议香火 `+40 × 档位`，写进配置）。
- 第 3 月软提示逻辑（`stageHoldMonths >= 3 && !flags.stageHintShown`）**保持原样**。

### CR-09 12 月季节

- `months.json` 扩到 12 条，**前 8 条的 `boost` / `formationBonusMultiplier` / `karmaPerMonth` 原样复制**，只追加第 9~12 月。
- 新增 `seasonalEvents.json`，每月一条：`{ id, name, text, effect: { key, value } }`。
- `src/engine/season.ts`：`seasonFactor(s, key)` 返回当月乘数 / 加值，无配置返回中性值。
- 接入点：
  - 采购价 +20%：药材购买处乘 `seasonFactor(s, 'herbPrice')`
  - 丹药需求 +30%：榜文生成时提高该类 `productId` 权重，**不改 reward**
  - 远程在途 +1 天：`dispatch()` 计算 `totalDays` 后加 `seasonFactor(s, 'longRouteDays')`
- `AssistantBoy.tsx` 月初播报 `getMonthConfig(month).season.text`。

### CR-10 亲自押送

- `Shipment` 加 `escorted?: boolean`；`dispatch()` 加参数。
- `journey.ts` 的 `rollJourney()`：`if (shipment.escorted) chance *= 0.6`；`resolveJourney()` 的 `fightRoll` 成功率 `+0.10`（封顶 0.95）。
- `NewModals.tsx` 的发货弹窗：仅当契约 `highValue === true` 显示"亲自押送"勾选。
- 普通在途**不改**，仍弹文字选择。

### CR-11 奇方

- `src/data/oddRecipes.json` 配 6 条荒诞组合（药材 id 数组 + 叙事副作用文案）。
- `alchemy.ts` 在 `findRecipe()` 未命中时先检查奇方组合；命中则产出低阶丹（不提高品质 / 不改成功率），并在 `AlchemyResult` 加 `oddFlavor?: string`。
- `AlchemyResultModal.tsx` 显示副作用文案；`codex.ts` 把奇方 id 纳入图鉴"奇方"分类。
- `AssistantBoy.tsx` 首次炼出时调侃播报；命名复用 `NAME_RECIPE`（≤8 字）。

### CR-12 访客订单 + 声望榜

- `GameState` 加：

```ts
visitorOrders: VisitorOrder[];        // { id, productId, minQuality, quantity, price, expiresDay }
visitorBudgetUsed: number;            // 独立预算，与 budgetUsed 完全分离
```

- `src/engine/visitors.ts`：每日最多生成 3 条，`price = 基础价 × (1.1~1.3)`，`expiresDay = absoluteDay + 3`；过期移除。
- **隔离断言**：接单交付只加 `stats.fulfilledTotal` 与独立预算，**不调用** `settleReward()`、`addContact()`、`sampleLoyal()`，不占用 `state.contracts` 的持有上限。
- `src/components/Leaderboard.tsx` 嵌入坊市页，本地生成 9 个 NPC 坊市 + 玩家，按声望排序取前 10。
- `AssistantBoy.tsx` 有访客订单时播报"今日有客到访"（受 CR-13 话量控制）。

### CR-13 书童节流

- `AssistantBoy.tsx` 的 `idleTip`：`accepted.length === 0` 分支改为判断 `state.day - (flags.lastAcceptedDay ?? 0) >= 3`。
- 每条播报带 `priority: 1 | 2 | 3`；话量设置从 `localStorage['sanxiu_verbosity']` 读取：
  - `quiet`：只显示 priority ≤ 2
  - `normal`：全部
  - `chatty`：全部 + 氛围句（`assistant.json.chats`）
- 设置入口放在标题页或账房设置区，**不写核心存档**。

---

## 6. 存档迁移（v1.06 → v1.07）

`src/engine/state.ts` 的 `migrate()` 末尾补默认值（保留既有 v1.03→v1.06 迁移逻辑）：

```ts
if (typeof next.hearingRating !== 'number') next.hearingRating = 0;
if (!Array.isArray(next.visitorOrders)) next.visitorOrders = [];
if (typeof next.visitorBudgetUsed !== 'number') next.visitorBudgetUsed = 0;
if (next.office === undefined) next.office = null;
if (!next.flags.pendingOverflowHint) next.flags.pendingOverflowHint = false;
// trusteeship 旧项无 pref，直接沿用；setTrustee 新写入时补
next.trusteeship = next.trusteeship.map(t => ({ ...t, pref: t.pref ?? {} }));
```

`version.json` / `package.json` / `electron/main.cjs` 版本号统一改 `1.07` / `1.0.7`。

---

## 7. 随机一致性与跨月重置

- D1 执行器内部调用 `rng()`（炼丹 / 运货掷定），必须放在 `doAudit()` 固定位置，避免测试随机序列漂移。
- 月初 `resetMarket()` 增加 `state.visitorBudgetUsed = 0`（访客预算按月重置，与榜文预算一致）。
- `hearingRating` **跨月累积、不重置**；`office.cooldownUntilMonth` 按月比较。
- 季节事件当月生效、月底自动失效（通过 `getMonthConfig(month)` 取模查询，无需显式清理）。

---

## 8. 测试脚本更新点

| 脚本 | 新增断言 |
|---|---|
| `scripts/selfcheck.mjs` | D1 三类执行器各产出 1 次；失误项不产出；排班 pref 影响目标选择；CR-04 四档折扣 8/6/5/5；CR-10 押送概率与成功率增益；CR-12 隔离规则（不调用 `settleReward`/`addContact`/不占持有上限）；CR-08 评价封顶 1.5 |
| `scripts/e2e.cjs` | CR-01 stage gate 与救急豁免；CR-07 任职进入 / 辞任 / 冷却 / 主动终局；CR-09 12 月取模与季节生效；CR-11 奇方可炼出且原数值不变；读档迁移 v1.06→v1.07 |
| `scripts/ui-audit.mjs` | 注入含托管 / 任职 / 访客单的完整存档；巡检账房坊内视图、仙盟任职页、坊市声望榜、设置话量；书童新话题无英文 ID；截图覆盖新增页面 |

每批次 PASS 数不得倒退（当前基线：selfcheck 61、e2e 40、ui-audit 17 页）。

---

## 9. 风险与约束

1. **最大风险：托管执行器改变经济产出**。D1 会让玩家每月白得药材 / 丹药 / 履约，可能稀释难度。缓解：执行器各只做 1 个动作，且失误率与忠诚衰减沿用现有配置，不改数值公式。
2. **阶段 gate 与救急死锁**：必须保证第一阶段可买药、可救急，否则玩家无解。
3. **任职层与四结局**：严格按 D2，只在洗冤 / 建市后进入，且可主动宣告终局；任何情况下证据总数仍为 3。
4. **季节事件红线**：只改权重 / 价格 / 天数，不改炼丹公式与契约酬劳。
5. **书童不重做**：所有 CR 在 `AssistantBoy.tsx` 上加分支，保留八话题与引路主体。
6. **批次纪律**：A 未全绿不得进 B；每批截图交付。

---

## 附录 Q 修订记录（v1.9 → v1.10）

| 版本 | 时间 | 说明 |
|---|---|---|
| v1.9 | 2026-11-25 | v1.06 完整实现基线 |
| **v1.10** | **2026-11-25** | 基于变更单做可执行性评估，确认 D1~D4 四项口径；新增 D1 最小托管执行器设计；形成 A/B/C 三批次实施映射、存档迁移、测试更新点与风险约束；目标版本 v1.07 |
