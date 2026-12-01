# 《散修灵坊录》流程验证版 — 开发文档（最终基线 v2.0）

| 项目 | 内容 |
|---|---|
| 文档版本 | **v2.0（与需求文档 v2.0 配套）** |
| 修改时间 | **2026-11-25** |
| 开发基线 | `WorkBuddy交付_需求文档_流程验证版_v2.0.md`（自包含，唯一基线） |
| 当前工程 | `C:\Users\zs\WorkBuddy\spaces\2026_11_24_15-02-08\sanxiu-flow-prototype`（现为 v1.06） |
| 目标游戏版本 | **v2.0**：`version.json` = `2.0`，`package.json` = `2.0.0`，exe `LingFang_v2.0.exe`，标题页 V2.0 / © ZS |
| 开工条件 | 用户确认需求文档 v2.0 后开工；确认前不得改代码 |

---

## 0. 现状差距盘点（v1.06 → v2.0）

以下基于实际工程文件核对，作为改造起点：

| 领域 | v1.06 现状 | v2.0 目标 | 改造性质 |
|---|---|---|---|
| 月份 | `months.json` 8 条，`getMonthConfig()` 取模 | 12 条 + 季节事件字段，前 8 条 boost 不动 | 扩表 |
| 阶段 | `stages.json` 名为「初立灵坊/初入坊市/声名渐起/风起云涌/仙盟听证」 | 「初入坊市/小有名气/声名渐起/风起云涌/仙盟在望」+ `unlockBatch` | 改名 + 扩展 |
| 托管 | `trusteeship.json` 为 `rank1/2/3` 位阶制，`maxActivePerMonth: 1`；`settleTrusteeship()` 只在月初扣忠诚/掷失误，**不产出业务动作** | Stage 绑定动作 1/2/4/4、月费系数 1.0/1.5/2.0/2.5、`pref` 排班、安全库存、真实执行器 | **重构（最大改造块）** |
| 契约 | `contracts_template.json` 有 `rules`，无 `highValue`；超额固定 5 折 | 加 `highValue`；渐进折扣 8/6/5/5 | 扩展 |
| 途中事件 | `journey.ts` 已逐日掷事件并即时弹窗；`rollJourney()` 无押送/黑市参数 | 加押送 ×0.6、硬闯 +10pp、黑市 ×2、`min(p, 0.6)` | 扩展 |
| 黑市 | 不存在 | 26～30 日，抵达日判定，亲手 +8% 灵石 / +10% 声望，托管不享受 | 新增 |
| 季节事件 | 不存在 | 12 月各 1 个，幅度 ±20%～±30%，前 8 月 boost 不动 | 新增 |
| 奇方 | 5 张 `recipes.json` 严格配方匹配；`codexRewards.json` 15 条 | 8 个奇方 + `effect` 四枚举 + `npcStatus` 2 个月 | 新增 |
| 访客订单 / 声望榜 | 无；`state.reputation` 字段已存在 | 每日 ≤3 普通单、每月 ≤1 奇方求购单、本地榜前 10 | 新增 |
| 仙盟任职 | 无；听证选择后直接进结局 | 洗冤/建市后可任职，三职位、月度任务链、切换冷却 1 月 | 新增 |
| 设置页 | 无 | 话量三档、动画开关（均存 localStorage） | 新增 |
| 书童 | 8 话题、5 条引路已实现 | 六话题最小集 + **保留现有超集**；话量三档；黑市/季节/奇方文案 | 加法，禁止重做 |
| 版本 | `version.json` = 1.06 | 2.0 | 改配置 |

**关键约束**：托管重构会影响忠诚、叛门、失误后果、亲手 vs 托管收益差等既有机制，必须按 §11 回归矩阵重跑，不得只测新路径。

---

## 1. 参数集中化（先做，后续所有模块引用）

需求 §10 明确「统一以此为准、可配」。新建 `src/data/balance.json` 作为唯一参数源，`src/engine/data.ts` 统一导出；避免参数散落在多个 JSON 导致调参遗漏。

```json
{
  "trusteeship": {
    "actionsByStage": { "2": 1, "3": 2, "4": 4, "5": 4 },
    "feeMulByStage": { "2": 1.0, "3": 1.5, "4": 2.0, "5": 2.5 },
    "baseFee": { "purchase": 80, "brew": 120, "deliver": 100 },
    "failRate": 0.12,
    "failRateRange": [0.10, 0.15],
    "lowLoyaltyThreshold": 30,
    "lowLoyaltyFailMul": 2
  },
  "safetyStock": { "monthsWindow": 3, "multiplier": 1.5, "defaultBase": 20, "noHistoryMul": 2 },
  "overflowDiscount": [
    { "maxRatio": 0.10, "rate": 0.8 },
    { "maxRatio": 0.20, "rate": 0.6 },
    { "maxRatio": 0.30, "rate": 0.5 },
    { "maxRatio": null, "rate": 0.5, "hint": "该开拓新客源了" }
  ],
  "escort": { "chanceMul": 0.6, "fightBonus": 0.10 },
  "blackMarket": {
    "startDay": 26, "endDay": 30,
    "cleanBonus": 0.08, "cleanBonusRange": [0.05, 0.08],
    "reputationBonus": 0.10,
    "chanceMul": 2, "chanceCap": 0.60,
    "order": ["escortMul", "blackMarketMul", "cap60"]
  },
  "npcStatus": { "durationMonths": 2, "effects": ["float", "diarrhea", "glow", "sneeze"] },
  "oddRecipe": { "total": 8, "baseCount": 6, "linkedCount": 2 },
  "visitor": {
    "normalPerDay": 3, "priceMulMin": 1.10, "priceMulMax": 1.30, "expiryDays": 3,
    "oddPerMonth": 1, "oddPriceMulCap": 1.5, "oddExpiryDays": 3
  },
  "stageHold": { "evalPerMonth": 0.5, "evalCap": 1.5, "hintAfterMonths": 3 },
  "office": { "switchCooldownMonths": 1, "tasksPerMonth": 3 },
  "animation": { "durationMsMin": 3000, "durationMsMax": 5000, "enabledDefault": true }
}
```

`src/engine/data.ts` 增加 `export const BALANCE = balance;` 与 `overflowRateFor(ratio)`、`actionsForStage(stage)`、`feeMulForStage(stage)` 等辅助函数。

---

## 2. 实施顺序与批次门槛

需求 §14 写「一次性实现」，开发上按下列顺序推进，但**每阶段结束即跑测试门禁**，全绿才进下一阶段；最终一次性交付 v2.0。

| 阶段 | 内容 | 门禁 |
|---|---|---|
| P0 | 参数集中化 + 数据层扩表 + 类型扩展 + 存档迁移 | `tsc --noEmit` 通过；迁移测试通过 |
| P1 | 阶段制改名 / `unlockBatch` / 升阶弟子自动切换 / 黑市与季节框架 | 自检 + E2E 通过 |
| P2 | 托管执行器 + `pref` + 安全库存 + 动态视图数据 | 托管回归矩阵全跑 |
| P3 | 经济：渐进折扣、养客进度、亲手/托管收益、黑市加成、押送 | 经济断言全跑 |
| P4 | 炼丹反馈 + 8 奇方 + `effect` / `npcStatus` + 丹方录扩展 | 炼丹核心数值回归通过 |
| P5 | 访客订单 + 声望榜 + 任职层 + 设置页 | 隔离口径断言全跑 |
| P6 | UI 总装：新页面、动态视图与 2D 动画、书童加法 | 类型检查 + UI 巡检 |
| P7 | 测试脚本更新、版本号、构建打包、截图验收 | 四套测试全绿 |

---

## 3. 数据层改造（逐文件）

### 3.1 修改现有文件

| 文件 | 改动 |
|---|---|
| `src/data/months.json` | 增加第 9～12 月：`labelCn`、`name`、`boost`、可选 `formationBonusMultiplier` / `karmaPerMonth`；前 8 月原字段**逐字不动**。第 9～12 月 boost 建议值：`water / wood / metal / earth`（可配） |
| `src/data/stages.json` | 五项改名；增加 `unlockBatch`：Stage1=`A1`、Stage2=`A2`、Stage3=`A3`、Stage4=`A4`、Stage5=`A4`；Stage5 的 `unlock` 保留 `evidenceMin: 3`，任职为解锁内容而非进入条件 |
| `src/data/contracts_template.json` | `rules` 内以 `overflowDiscount` 替换单一 `overflowRate`（保留旧字段兼容读档）；每个契约模板增加 `highValue: boolean`，建议高价值=各类 rewardMax 档 1 个 |
| `src/data/trusteeship.json` | 由 rank 制改为 `{ actionsByStage, feeMulByStage, baseFee, failRate, lowLoyaltyThreshold, lowLoyaltyFailMul, kinds, spritePoints }`；具体数值统一来自 `balance.json`，本文件保留环节可用性与路径点 |
| `src/data/contacts.json` | 四人物增加 `npcStatus` 初值 `[]`（运行时数据由 `initialState.json` 承载） |
| `src/data/assistant.json` | 播报文案池增加：黑市开期、季节事件、奇方传闻 2～3 条、奇方调侃、升阶产能变化、提前 1 天现金预警、话量三档文案 |
| `src/data/codexRewards.json` | 增加 8 条奇方图鉴奖励（`id` 形如 `O_ODD01`），`text` 为叙事短评，`merit` 小额或不给（数值不强） |
| `src/data/initialState.json` | `version` = `2.0`；新增字段见 §4.1 |

### 3.2 新增文件

| 文件 | 内容 |
|---|---|
| `src/data/balance.json` | 见 §1 |
| `src/data/seasonalEvents.json` | 12 条：月份、名称、文案、幅度（±20%～±30%）、生效类型（`demandWeight` / `costMul` / `qualityMul` / `karmaAdd`） |
| `src/data/oddRecipes.json` | 8 条奇方：id、名称、药材组合（现有 12 味内）、荒诞副作用文案、`effect`（四枚举之一或 null）、`linked`（是否联动奇方）、`unlockHint` |
| `src/data/office.json` | 三职位定义、每职位 3 条循环任务（复用契约 faction / product 需求，不新增战斗） |
| `src/data/visitorNames.json` | 本地访客 NPC 名池与声望榜 NPC 坊市名池（纯本地，不联网） |

**奇方组合约束**：必须能被现有 `alchemy.ts` 的投料槽位（`main/side/lead`）表达；不得引入新药材 id，否则要联动改 `herbs.json` 与图鉴。

---

## 4. 类型层与状态迁移

### 4.1 `src/types/game.ts` 新增字段

```ts
// GameState 增量
unlockBatch: string;                       // 当前引导批次 A1~A4，前端用于渐进提示，不 gate 功能
npcStatus: Record<ContactKey, NpcStatus[]>; // 4 个人脉角色的叙事状态
office: {
  role: OfficeRole | null;
  switchedMonth: number;                   // 上次切换月份，用于 1 月冷却
  tasks: string[];                          // 本月任务链 id
} | null;
visitorOrders: VisitorOrder[];             // 普通 + 奇方求购，靠 type 区分
visitorOddEnabled: boolean;                // 奇方求购一键开关
visitorSeedDay: number;                    // 当日已生成数（跨天重置）
reputationBoard: { name: string; value: number; isPlayer?: boolean }[]; // 本地榜单缓存
stageEvalBonus: number;                    // 暂缓累积，封顶 1.5
blackMarketNoticeDay: number;              // 书童 26 日播报去重
```

```ts
interface NpcStatus { id: string; effect: 'float' | 'diarrhea' | 'glow' | 'sneeze'; remainingMonths: number; }
interface VisitorOrder {
  id: string; type: 'normal' | 'odd'; contractId?: string; productId: string;
  quality: number; price: number; expireDay: number; createdMonth: number;
}
type OfficeRole = 'regulator' | 'appraiser' | 'courierEnvoy';
```

`Trusteeship` 扩展：

```ts
interface Trusteeship {
  discipleId: string;
  kind: TrusteeKind;
  pref?: { herbClass?: string; route?: Route | 'highValue'; recipeId?: string };
  sprite?: string;            // 前端占位图映射，替换美术不改逻辑
  lastTarget?: string;        // 安全库存「同类连续第 2 次」判定
  task?: { label: string; etaDays: number; status: '采购中'|'开炉中'|'运货中'|'空闲'|'失误' };
  recentFail?: string;
}
```

`Shipment` 扩展：

```ts
escort: boolean;               // 高价值契约是否亲自押送
arrivalMonth?: number;         // 抵达判定用真实月份（见 §8.1）
arrivalDay?: number;           // 抵达判定用真实日（不被月底截断）
```

### 4.2 `src/engine/state.ts` 新增 Action

```ts
| { type: 'SET_TRUSTEE_PREF'; discipleId: string; pref: TrusteePref }
| { type: 'SET_ESCORT'; shipmentDraftEscort: boolean }
| { type: 'CLAIM_VISITOR'; id: string }
| { type: 'TOGGLE_VISITOR_ODD' }
| { type: 'SET_OFFICE'; role: OfficeRole | null }
| { type: 'DECLARE_ENDING' }          // 任职中主动宣告终局，回原结局页
| { type: 'SET_ASSISTANT_VERBOSITY'; level: 'more'|'normal'|'less' }  // 写 localStorage，不写存档
| { type: 'SET_ANIMATION'; enabled: boolean }                          // 同上
```

注意：`SET_ASSISTANT_VERBOSITY` / `SET_ANIMATION` 不进入 reducer 存档流，只在组件层写 localStorage 并触发本地 state；列入 Action 仅为统一调用签名，reducer 内直接返回 `state`。

### 4.3 存档迁移（v1.06 → v2.0）

`migrate(raw)` 增加：

- `version` 改写为 `2.0`。
- 新字段按默认值补齐；`migrate()` 内对象展开必须先写默认值再展开用户数据，避免 TS2783（既有踩坑：`{ ...defaults, ...(raw.foo ?? {}) }`）。
- 旧 `trusteeship[]`（仅 `{discipleId, kind}`）补 `pref`/`sprite`/`task` 默认；旧弟子 rank 不再决定产能，但保留 `rank` 字段用于环节可用性 gate。
- 旧 `monthLog` / `stats` / `contacts` / `evidence` 全部原样保留。
- `stages.json` 改名不影响 `state.stage` 数值 id（1～5），无需改存档。
- 迁移完成后立即 `saveGame()` 一次，避免下次启动重复迁移。

---

## 5. 引擎层改造（逐函数）

### 5.1 阶段与升阶 — `src/engine/stages.ts`

- `stageReady()` 沿用现有 `unlock` 判定；Stage5 的 `manual` 条件改为「证据 ≥3 且玩家主动申请」仍不自动升；证据 ≥2 时 `REQUEST_HEARING` 可提前触发听证（不改证据总数）。
- `advanceStage()` 增加：
  - 发放证据前 `includes()` 去重（既有逻辑保留）。
  - 触发 `syncTrusteeshipForStage()`（§5.3）——弟子产能与月费自动切换。
  - 写入 `flags.pendingStageUpgrade = { oldFee, newFee, actions }`，供书童播报一次。
  - 现金不足**不阻止**升阶；月费在账期扣款走破产救济路径。
- `stageHoldMonths` 月底累加逻辑保留；达到 3 个月触发一次软提示；每完整暂缓月 `stageEvalBonus += 0.5`，封顶 1.5，只用于听证文案与一次性奖励，**不进入结局判定**。

### 5.2 时间 — `src/engine/time.ts`

- `spendDays()` 保持现有行为（满 30 截断 + overflow），但**在抵达时写入真实抵达日**：
  - 在 shipment 上累计 `traveledTotal`，抵达时根据 `state.month / state.day` 与 overflow 计算真实 `(arrivalMonth, arrivalDay)` 写入 shipment。
  - 黑市判定必须读这两个字段，不得直接读截断后的 `state.day`（见 §8.1）。
- `costOf()` 为新的零耗时 Action（`SET_TRUSTEE_PREF` / `CLAIM_VISITOR` 若为纯领取可设 0，`TOGGLE_*` 设 0）返回 0；`CLAIM_VISITOR` 若要求跑腿可设 1 天，按需求「接令/交付/运货复用」取 1 天更合理。

### 5.3 托管执行器 — `src/engine/trusteeship.ts`（核心新增）

现有 `settleTrusteeship()` 只扣忠诚/掷失误，需补真实业务：

```ts
export function actionsForStage(stage: number): number;
export function feeMulForStage(stage: number): number;
export function monthlyFee(s, kind): number;      // baseFee[kind] × feeMulForStage(stage)
export function syncTrusteeshipForStage(s): void; // 升阶时刷新月费/次数，写播报 flag
export function executeTrusteeship(s): { kind: TrusteeKind; ok: boolean; detail: string }[];
export function pickTarget(s, t: Trusteeship): string; // 按 pref 选目标；安全库存切换
export function safeStockCap(s, herbClass): number;   // 近 3 月均消耗 ×1.5；无历史 ×2（默认 20）
```

执行器语义：

- 月初先扣月费（现金不足 → 记入 `flags.pendingReliefAtAudit`，账期按救济处理，不阻止升阶）。
- 每月每类执行 `actionsForStage(stage)` 次，每次：按 `pref` 选目标 → 掷 12% 失误 → 成功则产出真实业务动作，失败沿用既有失误后果并写 `recentFail`。
  - 采购：向 `inventory` 加对应品类药材（数量按现有 `BUY_HERB` 口径，不触发市价）。
  - 开炉：从已解锁丹方选一个，产出 1 件成品（品质按现有炼丹随机口径，不触发图鉴首炼奖励以免刷奖励）。
  - 运货：生成 `Shipment`（`escort: false`，`productIds` 填真实产品 id），走现有在途/抵达流程；**不触发议价、熟客赠品、快速送达、黑市加成**。
- 忠诚每次动作按现有 `loyaltyCost` 扣；归零叛门逻辑保留（移除弟子、清托管、`pendingBetrayal`）。
- 安全库存：同类连续采购第 2 次起检查，若该类库存 ≥ `safeStockCap()`，切换为「当前库存最低的已解锁品类」，并写动态视图标记「库存已满，已切换采购目标」。
- `setTrustee()` 由「每月最多 1 项」改为「三类各可设 1 人」，仍受弟子 `rank` 可托管环节限制 + Stage1 不开放。

### 5.4 经济 — `src/engine/market.ts`

- `settleReward()` 改为支持交付模式：

```ts
export function settleReward(
  state, c, reward, mode: 'hand' | 'trustee' = 'hand'
): { paid: number; lines: string[] };
```

- 未超额部分原价结算；超额部分 `cut` 按 `overflowRateFor(cut / budget)` 分档。
- `mode === 'trustee'`：跳过议价上浮与黑市加成，按基础价走同一预算/额度判定；`fulfilledQuota` 仍占用。
- `mode === 'hand'`：若抵达日为黑市窗口，灵石 ×(1 + 0.08)、声望 ×(1 + 0.10)；黑市加成在折扣**之后**作用于实付额，避免绕过预算判定。
- `sampleLoyal()` 保持不可用于托管交付。
- 新增 `sampleProgress(state, faction)` → `{ current, threshold, delta, approxOrders: number | null }`；关系增量固定时用「ceil((60-current)/increment)」计算，增量不固定时返回 `null`（书童只显示当前/阈值/最近增量，不编造）。

### 5.5 途中事件 — `src/engine/journey.ts`

```ts
export function journeyChance(s, shipment): number {
  let p = JOURNEY_CONFIG.baseChance[shipment.route];
  if (s.heat >= JOURNEY_CONFIG.heatThreshold) p += JOURNEY_CONFIG.heatBonus / 100;
  if (shipment.escort) p *= BALANCE.escort.chanceMul;       // 先押送
  if (isBlackMarketArrivalDay(s, shipment)) p *= BALANCE.blackMarket.chanceMul; // 再黑市
  return Math.min(p, BALANCE.blackMarket.chanceCap);        // 最后封顶 60%
}
```

- `rollJourney()` 使用 `journeyChance()`；黑市判定按途中当日是否落在 26～30（用真实日，同上）。
- `resolveJourney()` 中 `fightRoll` 硬闯成功率 `+0.10`（押送时），上限仍 0.9；选择结果写 `monthLog`。
- `isBlackMarketArrivalDay()` 共用工具，放在 `src/engine/time.ts` 或 `src/engine/blackMarket.ts`，供 market/journey/UI 复用，避免三处口径漂移。

### 5.6 炼丹反馈 — `src/engine/alchemy.ts`

- `AlchemyResult` 增加 `tastingLines: string[]`（投料短评）、`heatEstimate: string`（火候预估）、`revealNarration: string`（开炉叙事）。
- 投料短评基于既有药性冲突判定生成，不改数值；冲突时通过 `flags.pendingAssistantQuip` 让书童插话。
- 火候预估从既有 `heatDistance()` 的成丹率/品质结果导出文案，不新算公式。
- 奇方：`recipes.json` 精确匹配之外，增加对 `oddRecipes.json` 的匹配（优先级：奇方 → 常规配方 → 散丹）；奇方产出成品时：
  - 给 4 个人脉角色之一挂 `npcStatus`（按奇方 effect，持续 2 个月，月底递减，到期移除）。
  - 首次炼出解锁 `O_*` 图鉴并发一次性奖励。
  - 书童调侃播报；传闻文案从 `assistant.json` 池取。
- **不改任何成丹率 / 品质数值**（红线）。

### 5.7 奇方状态与访客 — 新增 `src/engine/npcStatus.ts`、`src/engine/visitors.ts`

- `tickNpcStatus(state)` 月末调用，`remainingMonths -= 1`，0 时移除。
- `rollVisitors(state)` 月初/每日调用：
  - 普通单每日 ≤3，出价 = 市场基准 ×(1.10～1.30)，保质期 3 天；过期从数组移除。
  - 奇方求购每月 ≤1，仅当 `visitorOddEnabled` 为真；出价 ≤ 基础价 ×1.5（**不以预算价为基准**）；不占普通单名额（总数可 4）；保质期 3 天。
  - 两者均不占榜文持有上限 3、不占熟客额度、不记关系；普通单仅计 `stats.fulfilledTotal`，奇方单另计声望。
- `claimVisitor(state, id)` 校验成品后结算，走独立预算，**不调用 `settleReward()`**（避免污染 `budgetUsed` / `fulfilledQuota`）。

### 5.8 声望榜与任职 — 新增 `src/engine/office.ts`

- `buildReputationBoard(state)`：取本地 NPC 名池 + 玩家 `reputation`，降序取前 10；不联网。
- `enterOffice(state, role)`：仅 `ending` 为 `redress`（洗冤）或 `market`（建市）且 `stage >= 5` 时可用；否则入口置灰。
- `office.tasks` 生成 3 条循环任务，复用现有契约模板（改 `faction` / `productId` 需求），不新增战斗。
- `switchOffice()` 检查 `switchedMonth` 冷却 1 月；`declareEnding()` 回到原结局页。
- `phase` 增加 `'office'`；注意 reducer 有「`phase !== 'playing'` 提前返回」的前置逻辑（v1.06 踩过听证卡死坑），所有任职相关 Action 必须**前置放行**，与 `SET_ENDING` 同样处理。

### 5.9 月底账期 — `src/engine/state.ts` `doAudit()` 顺序

在现有顺序中插入：

1. 寄放回流 → 因果积压业障 → `settleDebt()` → `checkRaid()`
2. `decideEvent()` + `runAudit()`
3. **`tickNpcStatus()`**（新增）
4. **`executeTrusteeship()` 结果汇总入账**（新增；月费不足写救济标记）
5. 契约跨月作废 → 月份推进、月初重置 → `resetMarket()`
6. **`rollVisitors()` 新月奇方求购重置**（新增）
7. 托管结算（忠诚/叛门）→ 阶段提示 / 软提示 → `stageEvalBonus` 累加
8. `pendingAuditResult`

---

## 6. UI 层改造（逐组件）

### 6.1 现有组件改造

| 组件 | 改动 |
|---|---|
| `TitleScreen.tsx` | V2.0；存档信息用 `monthLabel`；新档/读档兼容迁移 |
| `AccountRoom.tsx` | 顶栏加「第 X 月 · 第 N 天 · 阶段中文名 · 黑市期标识」；内嵌坊内动态视图；侧栏新增访客订单 / 声望榜 / 设置入口 |
| `AlchemyTable.tsx` | 投料即时短评、火候分段色条与预估文案 |
| `AlchemyResultModal.tsx` | 开炉分级动画 + 叙事短评；奇方解锁小节；图鉴新增条目 |
| `ContractBoard.tsx` | `highValue` 标记；契约详情双收益标注（托管基础价 / 亲手含议价） |
| `InventoryPanel.tsx` | 发货弹窗支持「普通在途 / 亲自押送」选择，仅高价值契约显示押送选项 |
| `CourierPage.tsx` | 抵达日黑市标识；押送标识；已有 `getProductDef` 容错保留（历史脏存档防白屏） |
| `MarketPanel.tsx` | 渐进折扣档位提示、养客进度、黑市窗口说明、救济入口 |
| `MeritHall.tsx` | 转化上限显示已有；保持 |
| `DisciplesPanel.tsx` | 由 rank 产能改为 Stage 产能；三类 `pref` 配置控件；月费、失误率、忠诚、叛门说明 |
| `CodexPage.tsx` | 新增「奇方」分类与 8 条奇方；已解锁配方显示推荐火候 |
| `ContactsPage.tsx` | 显示四人物 `npcStatus` 标签与剩余月份 |
| `StageModal.tsx` | 阶段新名称；Stage5 显示任职解锁提示；暂缓评价文案 |
| `AuditModal.tsx` | 「本月纪事」加入黑市 / 季节 / 奇方 / 访客 / 托管条目；中文月份 |
| `AssistantBoy.tsx` | **仅加法**：话量三档、黑市/季节/奇方/升阶/现金预警文案、养客进度；保留既有 8 话题与 5 引路；不重做主体 |

### 6.2 新增组件

| 组件 | 职责 |
|---|---|
| `WorkshopView.tsx` | 坊内动态视图：静态气泡层（必保留）+ 2D 占位动画层；进入账房播一次 3～5 秒，播完静止；空闲不播；关闭动画只去掉视觉层 |
| `VisitorPage.tsx` | 普通访客单 + 奇方求购单，倒计时，一键关闭奇方求购 |
| `ReputationPage.tsx` | 本地声望榜前 10 |
| `OfficePage.tsx` | 三职位选择、月度任务链、切换冷却、主动宣告终局 |
| `SettingsPage.tsx` | 话量三档、动画开关（localStorage）；只读展示其它设置占位 |
| `ReliefPage.tsx` | 破产救济四层独立页（可复用 `MarketPanel` 的救济控件，避免两套逻辑） |

### 6.3 页面路由与弹窗队列

- `App.tsx` 的 `Page` 枚举增加：`workshop`（可在账房内嵌，也可独立）、`visitor`、`reputation`、`office`、`settings`、`relief`。
- 弹窗优先级在现有「途中事件 → 抵达 → 天条突袭 → 月底结算 → 阶段推进 → 阶段软提示 → 叛门 → 普通事件」基础上，插入「升阶产能播报」「黑市开期播报」到阶段软提示之后、叛门之前；两者都进本地播报队列，不阻塞数值流程。
- 书童在 `title / prologue / hearing / ending` 页仍不显示（既有行为保留）；`office` 页显示为游戏中页面。

### 6.4 样式 — `src/styles/global.css`

新增：`.workshop-view`、`.workshop-point`、`.status-bubble`、`.sprite-move`（keyframes，3～5s）、`.float-number`（漂浮数字）、`.black-market-badge`、`.season-banner`、`.npc-status-tag`、`.visitor-card`、`.reputation-row`、`.office-card`、`.discount-tier`。

窄窗口 `@media (max-width: 900px)`：坊内动画区缩放或折叠，不遮挡主操作；书童退到主内容下方（既有规则保留）。

---

## 7. 存档与本地设置边界

| 数据 | 存储位置 | 说明 |
|---|---|---|
| 游戏状态（含 `npcStatus`、`visitorOrders`、`office`、`stageEvalBonus`） | `localStorage` 存档 `sanxiu_flow_save_v1`（沿用现有 key） | 迁移写入，读档兼容 |
| 话量三档、动画开关 | 独立 localStorage key（如 `sanxiu_ui_prefs`） | **不写核心存档**，符合需求 §8 / §4.5 |
| 书童收起/唤出 | React 组件 state | 仅本次会话有效，保留既有行为 |

---

## 8. 风险与边界（必须按此实现，否则验收会失败）

### 8.1 黑市抵达日判定（最易错）
`spendDays()` 满 30 会把 `state.day` 截断为 30，随后 `doAudit()` 才推进月份。若直接在抵达回调里读 `state.day`，「29 日发 / 2 天抵」会被误判成 30 日黑市，而真实抵达是次月 1 日（不算）。**必须**在 shipment 上记录真实 `(arrivalMonth, arrivalDay)`（用 overflow 还原），黑市判定、途中概率、结算加成三处共用同一工具函数。

### 8.2 书童超集优先
需求 §8 的六话题与三条引路是**最小集**。v1.06 已有 8 话题与 5 引路，红线「不重做书童主体，仅扩展」优先。开发时不得删除「在途与药圃」「救急与天条」及「去驿传/去药圃/去坊市」，否则视为回归失败。

### 8.3 阶段 gate 不得锁死救急
`stages.json` 的 `unlockBatch` 只用于渐进引导提示，**不得**用于 gate 药材购买与破产救济入口。第一阶段没钱时若被 gate，会重现破产死锁。

### 8.4 托管交付不得刷奖励
托管采购/开炉/运货不触发图鉴首炼奖励、不触发议价、不触发熟客赠品、不触发黑市加成；否则玩家可用托管无限刷钱/刷图鉴，经济回归必挂。

### 8.5 任职层不得卡死
`phase !== 'playing'` 的提前返回必须放过 `SET_OFFICE` / `DECLARE_ENDING` / `SET_ENDING`（v1.06 已有同类 bug 修复经验）。前置未达成时入口置灰，不抛错。

### 8.6 2D 动画降级
动画只做占位符层；若视觉效果不达标，直接关闭动画层、保留静态气泡与全部信息层，不视为失败。动画播放状态不写存档。

### 8.7 参数口径唯一
`overflowRate` 旧字段保留兼容但不再参与计算；`balance.json` 是唯一参数源。任何调参只改该文件。

---

## 9. 测试脚本更新点

### 9.1 `scripts/selfcheck.mjs`（现 61 PASS）

新增断言：

- 参数表：Stage 2/3/4/5 动作 1/2/4/4、月费 1.0/1.5/2.0/2.5、失误 12%、黑市窗口 26～30、盘查封顶 60%。
- 渐进折扣：`cut/budget` = 5%/15%/25%/35% → 8/6/5/5 折；未超额部分原价。
- 黑市：25 抵不算、26 抵算、30 发次月 1 抵不算；托管交付无加成；概率顺序 `min(0.6×2×p, 0.6)`。
- 托管执行器：三类每月动作次数正确；`pref` 每次生效；安全库存触发切换；月费按 Stage 系数；现金不足不阻止升阶。
- 奇方：8 个可炼出；4 枚举触发 `npcStatus`；2 个月后移除；首期状态不改数值。
- 访客：普通 ≤3/日、奇方 ≤1/月、不占持有上限与熟客额度、出价 ≤基础价 1.5、关闭开关生效。
- 任职：仅洗冤/建市可进、切换冷却 1 月、投魔/飞升不进。

### 9.2 `scripts/e2e.cjs`（现 40 PASS）

流程增补：

- 新档 → 接令 → 炼丹 → 发货（高价值契约押送选择）→ 途中事件 → 抵达（黑市/非黑市两种）→ 月底纪事 → 升阶（书童播报 flag）→ 听证 → 结局 → 任职 → 宣告终局。
- 回归：破产救济四层、证据总数 3、`productIds` 必须是产品 id（防 v1.06 bug 回归）、`SET_ENDING` 在 hearing 阶段生效（防卡死回归）。

### 9.3 `scripts/ui-audit.mjs`（现 17 页）

新增页面截图：坊内动态视图（动画开/关两态）、访客订单、声望榜、任职、设置、救济、奇方图鉴、黑市期账房。断言：无英文 ID、无 `undefined`、无白屏、书童右侧常驻、窄窗口布局。

`productIds` 注入值必须仍是合法产品 id（历史踩坑：填契约 id 导致驿传页白屏）。

---

## 10. 交付检查清单

- [ ] `npx tsc --noEmit` 0 错误
- [ ] `node scripts/selfcheck.mjs` 全绿
- [ ] `node scripts/e2e.cjs` 全绿
- [ ] `node scripts/ui-audit.mjs` 全绿 + 截图逐张目视确认
- [ ] 回归矩阵五项全部重跑并记录
- [ ] `version.json` = `2.0`、`package.json` = `2.0.0`
- [ ] 构建产物中版本字符串为 2.0，无 1.06 残留
- [ ] `npm run package` 产出 `release/LingFang_v2.0/LingFang_v2.0.exe`
- [ ] 窗口标题「散修灵坊录 · 流程验证版 v2.0」，标题页 V2.0 / © ZS
- [ ] 一次性调试脚本清理

---

## 11. 开工指令

待用户确认需求文档 v2.0 后，按 §2 的 P0→P7 顺序实施，每阶段跑门禁；发现问题时自行修复后继续，不得跳过测试。最终交付 `LingFang_v2.0.exe` 与 UI 巡检报告。
