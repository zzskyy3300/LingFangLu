# 《散修灵坊录》流程验证版 — 开发文档 v1.5

| 项目 | 内容 |
|---|---|
| 文档版本 | **v1.5（时间制与运货流程版）** |
| 修改时间 | **2026-11-25**（本次三处修改统一标注此日期，见文末附录 G） |
| 对应需求 | `WorkBuddy交付_需求文档_流程验证版_v1.5.md` |
| 技术栈 | Vite + React + TypeScript + Electron + JSON + localStorage |
| 当前代码版本 | v1.03（改动后升为 **v1.04**） |
| 状态 | **待用户确认；确认前不得改动工程代码** |
| 上游版本 | `WorkBuddy交付_开发文档_流程验证版_v1.4.md` |

> 本文只写 v1.5 的**变更部分**。三步炼丹、契约溢价算法、功德转换、势力阈值、证据与结局算法、占位图替换机制沿用 v1.4/v1.3 开发文档，不在本文重复。
> 与需求文档冲突时，以需求文档 FR-00 / FR-03 / FR-06 / FR-08 / FR-14 为准。

---

## 1. 改动总览

| 层 | 改动 | 文件 |
|---|---|---|
| 数据 | `months.json` 加 `labelCn`；`contracts_template.json` 加 `perFaction/minAvailable`；新增 `shipments.json`、`events.json` 加 2 条在途事件；`initialState.json` 加 `day/shipments/monthLog` | `src/data/*` |
| 类型 | 新增 `Shipment`、`MonthLogEntry`；`GameState` 加 `day/shipments/monthLog` | `src/types/game.ts` |
| 文案 | 新增 `monthLabel(n)` 工具，渲染层统一替换 `M{n}` | `src/engine/data.ts` + 全部 TSX |
| 引擎 | 新增 `time.ts`（消耗天数、推进在途、月底触发）；`contracts.ts` 扩容与补货；`fulfill` 拆为 `dispatch/arrive`；`economy.ts` 结算弹窗加纪事 | 新增/改 |
| 状态 | Action 加 `ADVANCE_DAYS`/`DISPATCH`/`RESOLVE_ARRIVAL` 等；读档迁移新增字段 | `src/engine/state.ts` |
| UI | 榜文墙扩容；客卷新增在途页签与进度条；抵达/异常弹窗；月末结算加纪事；全站月份中文化 | `src/components/*` |
| 测试 | 自检、E2E、UI 巡检覆盖补货、时间、在途、纪事，并加 `M[1-8]` 检测 | `scripts/*` |
| 版本 | `version.json` 1.03 → 1.04；exe 与标题页同步 | `version.json`、`electron/main.cjs` |

---

## 2. 数据模型（`src/types/game.ts`）

### 2.1 新增类型

```ts
/** 在途运单 */
export interface Shipment {
  id: string;                       // SH_{month}_{seq}
  contractId: string;
  courier: 'paper' | 'hire' | 'beast';
  route: 'short' | 'long';
  productIds: string[];             // 货卷中成品快照 id，抵达时按此交付
  departDay: number;                // 出发日（1..30）
  totalDays: number;                // 预计在途天数
  elapsedDays: number;              // 已过天数
  presetSuccess: boolean;           // 出发时预掷，抵达前不渲染
  note?: string;                    // 途中异常记录，抵达弹窗显示
}

/** 本月纪事一条 */
export interface MonthLogEntry {
  day: number;                      // 1..30
  title: string;                    // 事件/动作标题
  choice: string;                   // 玩家选择
  result: string;                   // 结果描述
}

/** 运货方式配置 */
export interface ShipmentMethod {
  id: 'paper' | 'hire' | 'beast';
  name: string;                     // 纸人信使 等
  unlockRank: number;               // 1=开局, 2=第二幕
  cost: number;                     // 每次香火成本（雇佣月费另计）
  baseRate: number;                 // 0.8 / 0.95 / 0.98
  daysShort: [number, number];      // 近路天数区间（含端点）
  daysLong: [number, number];       // 远路天数区间
  batch: number;                    // 一次可运契约数：1/1/3
  feature: string;                  // 界面特点文案
}
```

### 2.2 `GameState` 追加字段

```ts
export interface GameState {
  // ...v1.4 全部字段保留
  day: number;                      // 当月第几天，1..30
  shipments: Shipment[];            // 在途运单
  monthLog: MonthLogEntry[];        // 本月纪事，月底结算后清空
}
```

---

## 3. JSON 数据（可直接落地）

### 3.1 `src/data/months.json`（加 `labelCn`）

```json
[
  { "month": 1, "name": "水旺", "boost": "water",  "labelCn": "第一月" },
  { "month": 2, "name": "木盛", "boost": "wood",   "labelCn": "第二月" },
  { "month": 3, "name": "火旺", "boost": "fire",   "labelCn": "第三月" },
  { "month": 4, "name": "土厚", "boost": "earth",  "labelCn": "第四月" },
  { "month": 5, "name": "金肃", "boost": "metal",  "labelCn": "第五月" },
  { "month": 6, "name": "月蚀", "boost": "all", "formationBonusMultiplier": 2, "karmaPerMonth": 10, "labelCn": "第六月" },
  { "month": 7, "name": "水旺", "boost": "water",  "labelCn": "第七月" },
  { "month": 8, "name": "火旺", "boost": "fire",   "labelCn": "第八月" }
]
```

### 3.2 `src/data/shipments.json`（新增）

```json
[
  {
    "id": "paper", "name": "纸人信使", "unlockRank": 1, "cost": 0,
    "baseRate": 0.8, "daysShort": [2, 3], "daysLong": [5, 7], "batch": 1,
    "feature": "免费，但易损；被劫后本月事件优先「信使被劫」"
  },
  {
    "id": "hire", "name": "雇佣信使", "unlockRank": 1, "cost": 0,
    "baseRate": 0.95, "daysShort": [1, 2], "daysLong": [3, 4], "batch": 1,
    "feature": "需先雇佣（月费 20 香火），成功率高，稳定可靠"
  },
  {
    "id": "beast", "name": "灵兽商队", "unlockRank": 2, "cost": 15,
    "baseRate": 0.98, "daysShort": [1, 1], "daysLong": [2, 3], "batch": 3,
    "feature": "第二幕解锁，一次可运 3 份契约，最快且遇劫率极低"
  }
]
```

> 雇佣信使的月费 20 沿用 `state.courierHired` 与账期扣费逻辑；`cost:0` 表示派运时不再另收，费用只在月费体现。灵兽 `cost:15` 在派运时一次扣除。

### 3.3 `src/data/contracts_template.json`（追加字段）

在每个分类对象顶层加：

```json
"perFaction": 5,
"minAvailable": 3
```

> 为兼容现有读取，建议在文件根加 `"rules": { "perFaction": 5, "minAvailable": 3, "refillMin": 1, "refillMax": 2 }`，`generateContracts`/`refillContracts` 从 `rules` 读取。

### 3.4 `src/data/events.json`（新增 2 条在途事件）

在数组末尾追加（结构沿用现有 options/effects）：

```json
{
  "id": "ev_road_audit",
  "title": "天条拦路",
  "text": "巡逻的青衣修士拦住商路：『货物来历，验一验。』",
  "options": [
    { "id": "pass", "label": "接受查验（延误 1 天）", "effects": { "delay": 1, "log": "查验无误，队伍耽搁一日。" } },
    { "id": "bribe", "label": "塞 20 香火放行", "effects": { "clean": -20, "factions": { "officials": 5 }, "log": "坊官收钱，挥手放行。" } }
  ]
},
{
  "id": "ev_caravan_ambush",
  "title": "商队遇劫",
  "text": "山道风口窜出一伙散修，盯上了你的货箱。",
  "options": [
    { "id": "fight", "label": "护货硬闯", "effects": { "reputation": 3, "clean": -10, "log": "货保住了，人挂了彩。" } },
    { "id": "yield", "label": "弃货保人", "effects": { "reputation": -5, "log": "货箱被搬空，所幸人无大碍。" } }
  ]
}
```

> `delay`、在途失败改写由 `time.ts` 专门解释；`events.ts` 的 `applyEventEffects` 需支持 `delay` 字段（延长当前在途运单 `totalDays`）。

### 3.5 `initialState.json`（追加字段）

```json
{
  "version": "1.5",
  "day": 1,
  "shipments": [],
  "monthLog": []
}
```

---

## 4. 月份中文化实现

### 4.1 工具函数（`src/engine/data.ts`）

```ts
const CN_NUM = ['零','一','二','三','四','五','六','七','八','九','十'];
export function monthLabel(n: number): string {
  return `第${CN_NUM[n] ?? n}月`;
}
```

> 只覆盖 1–8；超出范围回退数字，避免调试面板跳到 9 月时崩溃。

### 4.2 渲染层替换点（全部 TSX）

| 文件 | 替换 |
|---|---|
| `ContractBoard.tsx` | `榜文墙 · M{state.month}` → `榜文墙 · {monthLabel(state.month)}`；`交期：M{c.dueMonth}` → `交期：{monthLabel(c.dueMonth)}` |
| `AccountRoom.tsx` | 顶栏 `M{month}` → `monthLabel(month)` |
| `AuditModal.tsx` | 标题与日志内 `M{n}` → `monthLabel(n)` |
| `DebugPanel.tsx` | 跳月按钮显示中文；内部 patch 仍写数字 |
| `state.ts` 的 `log()` 调用 | `M${auditMonth} 账期结算` → `${monthLabel(auditMonth)} 账期结算` |
| `PrologueScreen/HearingScreen/EndingScreen` | 所有 `M{n}` 字样 |

> **严禁**：内部 ID（`CT_3_sect_1`）、变量 `state.month`、存档键名随文案改动。UI 巡检加正则 `\bM[1-8]\b`。

---

## 5. 榜文扩容与补货（`src/engine/contracts.ts`）

### 5.1 生成函数改造

```ts
const RULES = { perFaction: 5, minAvailable: 3, refillMin: 1, refillMax: 2 };

/** 生成单份契约（抽取公共逻辑，供月初与补货复用） */
function makeContract(state: GameState, type: ContractFaction, seq: number): Contract {
  const tpl = CONTRACTS_TEMPLATE[type];
  const reward = randInt(tpl.rewardMin, tpl.rewardMax);
  const product = tpl.products[randInt(0, tpl.products.length - 1)];
  const pool = [...tpl.preferredEffects];
  const pickCount = rng() < 0.3 && pool.length >= 2 ? 2 : 1;
  const preferredEffects: string[] = [];
  for (let k = 0; k < pickCount && pool.length; k++) {
    preferredEffects.push(pool.splice(randInt(0, pool.length - 1), 1)[0]);
  }
  return {
    id: `CT_${state.month}_${type}_${seq}`,
    title: tpl.title, faction: type,
    requiredProduct: product, minQuality: tpl.minQuality,
    quantity: 1 + Math.floor(state.month / 3),
    dueMonth: state.month, rewardTainted: reward,
    karmaGain: tpl.karmaGain, requiredRank: tpl.requiredRank,
    status: 'available', preferredEffects
  };
}

/** 月初生成：三类各 5 份 */
export function generateContracts(state: GameState): Contract[] {
  const types: ContractFaction[] = ['sect', 'guild', 'ghost'];
  const list: Contract[] = [];
  let seq = 0;
  for (const rawType of types) {
    const type = (rawType === 'sect' && state.factions.sect <= 20) ? 'guild' : rawType;
    for (let i = 0; i < RULES.perFaction; i++) list.push(makeContract(state, type, seq++));
  }
  return list;
}
```

### 5.2 补货函数（接令后调用）

```ts
/** 接令后补货：保证可接 ≥3、单类 ≤5；随机补 1~2 份 */
export function refillContracts(state: GameState): number {
  const avail = state.contracts.filter(c => c.status === 'available');
  const acceptedCount = state.contracts.filter(c => c.status === 'accepted').length;
  if (avail.length >= RULES.minAvailable && acceptedCount < 2) return 0;

  const want = randInt(RULES.refillMin, RULES.refillMax); // 1~2
  const types: ContractFaction[] = ['sect', 'guild', 'ghost'];
  let added = 0;
  for (let i = 0; i < want; i++) {
    // 候选类型：当前可接数 < perFaction 的类
    const candidates = types.filter(t =>
      avail.filter(c => c.faction === t).length < RULES.perFaction
    );
    if (!candidates.length) break;
    const type = candidates[randInt(0, candidates.length - 1)];
    const seq = state.contracts.filter(c => c.faction === type).length;
    const c = makeContract(state, type, seq);
    // 唯一性兜底
    if (state.contracts.some(x => x.id === c.id)) c.id = `${c.id}_r${added}`;
    state.contracts.push(c); avail.push(c);
    added++;
  }
  // 保底：若补完仍 <3，强制补到 3
  while (avail.length < RULES.minAvailable) {
    const type = types[randInt(0, types.length - 1)];
    const c = makeContract(state, type, state.contracts.length);
    state.contracts.push(c); avail.push(c); added++;
  }
  return added;
}
```

> 注意 `seq` 仅作唯一性用途，重复时加后缀兜底；补货必须走 `rng()`，禁止 `Math.random()`。

### 5.3 `ensureContracts` 调整

```ts
function ensureContracts(state: GameState) {
  if (state.flags.contractsGeneratedForMonth !== state.month) {
    state.contracts = [
      ...state.contracts.filter(c => c.status === 'accepted'),
      ...generateContracts(state)
    ];
    state.flags.contractsGeneratedForMonth = state.month;
  }
}
```

---

## 6. 时间推进引擎（新增 `src/engine/time.ts`）

```ts
import type { GameState, MonthLogEntry } from '../types/game';
import { randInt } from '../utils/rng';
import { monthLabel } from './data';
import { applyEventEffects } from './events';

export const DAYS_PER_MONTH = 30;
const ACTION_COST: Record<string, number> = { /* 默认全部 1~2 随机，见 6.3 */ };

/** 记录本月纪事 */
export function addMonthLog(state: GameState, title: string, choice: string, result: string) {
  state.monthLog.push({ day: state.day, title, choice, result });
}

/** 消耗天数；返回是否触发月底 */
export function consumeDays(state: GameState, cost: number): { monthEnd: boolean; arrived: string[] } {
  state.day += cost;
  const arrived = advanceShipments(state);           // 先推进在途
  if (state.day >= DAYS_PER_MONTH) return { monthEnd: true, arrived };
  return { monthEnd: false, arrived };
}

/** 推进在途运单；抵达的返回其 id，结算在 state.ts 中做（需 UI 弹窗） */
function advanceShipments(state: GameState): string[] {
  const arrived: string[] = [];
  for (const s of state.shipments) {
    s.elapsedDays += 1;                              // 每次行动推进 1 天（按行动次数，不按消耗天数）
    if (s.elapsedDays >= s.totalDays) arrived.push(s.id);
  }
  return arrived;
}

/** 途中异常：在途期间按条件触发，返回待弹事件 id */
export function checkTravelEvent(state: GameState, s: Shipment): string | null {
  if (s.route === 'short' && state.factions.tianTiao >= 70 && !s.note) {
    s.note = '天条拦路查验';
    return 'ev_road_audit';
  }
  if (s.courier === 'paper' && !s.presetSuccess && !s.note) {
    s.note = '信使被劫';
    return 'ev_ambush';
  }
  if (s.courier === 'beast' && !s.presetSuccess && !s.note) {
    s.note = '商队遇劫';
    return 'ev_caravan_ambush';
  }
  return null;
}
```

### 6.1 天数推进口径（重要）

为避免「一次行动消耗 2 天却在途只推进 1 天」的不一致，采用统一口径：

- `consumeDays(state, cost)` 中 `cost = randInt(1,2)`；
- `state.day += cost`；
- 在途运单 `elapsedDays += cost`（**与天数同步**）；
- 若 `day + cost > 30`，先把在途推进到抵达、`day` 截断为 30 并触发月底；超出的天数计入下月 `day`（`day = (day + cost) - 30`），不丢失。

### 6.2 抵达结算（`src/engine/contracts.ts` 拆分）

```ts
/** 出发：只建运单 + 预掷，不结算 */
export function dispatch(
  state: GameState, contractIds: string[], courier: Courier, route: Route
): Shipment {
  const method = getShipmentMethod(courier);
  const days = route === 'short'
    ? randInt(...method.daysShort) : randInt(...method.daysLong);
  const rate = computeRate(state, courier, route);   // 沿用 v1.4 fulfill 的公式
  const success = rng() < rate;
  state.day += 0;                                   // 耗时由外层统一 consumeDays 处理
  const s: Shipment = {
    id: `SH_${state.month}_${state.shipments.length}`,
    contractId: contractIds[0], courier, route,
    productIds: contractIds, departDay: state.day,
    totalDays: days, elapsedDays: 0, presetSuccess: success
  };
  state.shipments.push(s);
  addMonthLog(state, `派出${method.name}（${route === 'short' ? '近路' : '远路'}）`,
    `${contractIds.length} 份契约`, `预计 ${days} 天抵达`);
  return s;
}

/** 抵达：按预掷结果调用原 fulfill 的成功/失败分支，写月志，返回弹窗数据 */
export function arrive(state: GameState, s: Shipment): FulfillResult {
  const ct = state.contracts.find(c => c.id === s.contractId)!;
  const product = state.products.find(p => p.id === ct.requiredProduct);
  // 成功分支：酬劳/功绩/势力/业障 完全沿用 v1.4 fulfill
  // 失败分支：声望 -10、势力 -5、ambushedThisMonth=true 完全沿用
  // 若散修盟≥70 救场，沿用 allianceWitnessUsedThisMonth
  const result = settleFromPreset(state, ct, product, s.presetSuccess, s.courier, s.route);
  state.shipments = state.shipments.filter(x => x.id !== s.id);
  addMonthLog(state, `${ct.title}抵达`,
    s.note ?? '一路无事',
    result.success ? `履约成功：因果 +${result.reward}` : '履约失败：货物损失，声望 -10');
  return result;
}
```

> `computeRate` 与 `settleFromPreset` 直接复用 v1.4 `fulfill()` 的公式与副作用，只把「掷骰」提前到 `dispatch`，把「写资源」延后到 `arrive`。避免重复实现导致数值漂移。

### 6.3 各 Action 的耗时（state.ts reducer）

```ts
function costOf(action: Action): number {
  if (['ACCEPT_CONTRACT','BUY_HERB','CRAFT','DO_MERIT','PROMOTE_DISCIPLE',
       'DISPATCH','SELL_DREGS'].includes(action.type)) return randInt(1, 2);
  if (action.type === 'RESOLVE_EVENT') return 1;      // 事件选项固定 1 天
  return 0;                                           // 翻卷、页面切换、关闭弹窗
}
```

> 在 reducer 末尾统一调用 `consumeDays(next, costOf(action))`，再按返回的 `arrived`/`monthEnd` 设置 `pendingArrival`/`pendingAudit` 标志供 UI 弹窗。**注意**：`RUN_AUDIT` 不再由玩家点击触发，改由 `monthEnd` 自动调用 `doAudit`。

---

## 7. 月底结算弹窗增强（`src/engine/economy.ts` + `AuditModal.tsx`）

### 7.1 `runAudit` 返回值扩展

```ts
export interface AuditResult {
  score: number;
  rating: '优' | '良' | '平' | '劣';
  details: string[];                 // 沿用 v1.4 明细
  ledger: string[];                  // 新增：本月流水（资源变化逐笔）
  chronicle: MonthLogEntry[];        // 新增：本月纪事（按 day 排序）
}
```

- `ledger` 来源：本月各 action 对 `resources` 的增减，在 reducer 中统一 `addLedger()` 记录。
- `chronicle` 来源：`state.monthLog`，`doAudit` 中按 `day` 排序后写入 `flags.pendingAuditResult`，随后 `state.monthLog = []`。
- 若 `monthLog` 为空，弹窗显示「本月平静，无大事发生」。

### 7.2 `AuditModal` 渲染结构

```text
第三月账期结算              评分 72 · 良
────────────────────────────
【考评分明细】 功绩 18×0.4 + 功德 12×0.3 + … = 72
【本月流水】
  第三月第 12 天  回气丹交付  因果灵石 +165
  第三月第 18 天  施粥棚      因果 -50 / 香火 +40
  第三月第 26 天  弟子月费    香火 -20
【本月纪事】
  第 9 天  派出雇佣信使（远路）  2 份回气丹  预计 4 天抵达
  第 13 天 天条拦路查验          接受查验（延误 1 天）  查验无误，耽搁一日
  第 21 天 商会大宗抵达          一路无事  履约成功：因果 +165
  第 24 天 师叔旧信              追查线索  获得证据「天条司受贿录」
────────────────────────────
[继续第四月]
```

> 字段名统一用中文「第X天」；日期来自 `MonthLogEntry.day` 与 `monthLabel`。

---

## 8. 状态机与存档

### 8.1 Action 变更

```ts
type Action =
  // v1.4 全部保留，但 FULFILL 语义改变
  | { type: 'DISPATCH'; contractIds: string[]; courier: Courier; route: Route }  // 新增：出发，建在途运单
  | { type: 'RESOLVE_EVENT'; optionId: string; shipmentId?: string }            // 扩展：在途异常作用于指定运单
  | { type: 'RESOLVE_ARRIVAL'; shipmentId: string }                             // 新增：抵达弹窗确认
  // 删除：原 FULFILL（立即结算），由 DISPATCH + 自动 arrive 取代
```

- `DISPATCH` 前置：契约处于 accepted、成品数量足够、方式已解锁（beast 需 `marketRank>=2`）、香火足够（beast 15）；批量 ≤ method.batch。
- 抵达弹窗由 UI 读取 `state.flags.pendingArrival`（存 shipmentId 数组）渲染，确认后 dispatch `RESOLVE_ARRIVAL`。
- 月底弹窗与抵达弹窗同时出现时，UI 用队列：`pendingArrival` 优先，全部确认后再显示 `pendingAuditResult`。

### 8.2 读档迁移（`loadGame` 内 `migrate`）

```ts
function migrate(raw: GameState): GameState {
  const next = { ...raw } as GameState;
  // v1.4 → v1.5：补时间字段
  if (typeof next.day !== 'number') next.day = 1;
  if (!Array.isArray(next.shipments)) next.shipments = [];
  if (!Array.isArray(next.monthLog)) next.monthLog = [];
  // 在途运单字段兜底（以防中途版本）
  next.shipments = next.shipments.map(s => ({
    ...s,
    elapsedDays: s.elapsedDays ?? 0,
    presetSuccess: s.presetSuccess ?? true,
    note: s.note ?? ''
  }));
  next.version = '1.5';
  return next;
}
```

> 迁移必须在 `seedFrom(...)` **之前**完成（沿用 v1.4 注意事项）。v1.4 的药材/词条迁移逻辑保留在前，本段追加在后。

---

## 9. UI 组件职责（变更部分）

| 组件 | 职责 |
|---|---|
| `ContractBoard` | 三类各 5 份分组显示（可折叠），顶部显示「可接 N · 持有 X/3」；接令后若补货，追加提示「榜文墙新贴出 N 份告示」；交期中文月份 |
| `AccountRoom` | 顶栏 `monthLabel(month)` + 天「第 X / 30 天」；角落「在途 N 批」角标；「月末账期」按钮置灰并提示「满 30 天自动结算」 |
| `ContractPanel`（客卷） | 新增「在途」页签：`Shipment` 列表，含契约名、方式、路线、进度条（百分比 + 分段刻度）、「第 X / 共 Y 天」；抵达弹窗入口 |
| `ShipmentModal`（新） | 出发前选方式（三选一，显示特点/成本/成功率/天数）与路线（近/远），批量勾选（灵兽 ≤3），显示「预计 N 天」 |
| `ArrivalModal`（新） | 抵达/异常提示：成功列酬劳与加成；失败列损失；异常写明遭遇与玩家选择；多份批量汇总 |
| `AuditModal` | 三段式：考评明细 / 本月流水 / 本月纪事；纪事按天排序，中文「第X天」 |
| `DebugPanel` | 新增「跳到第 X 天」「强制触发月底」「补货测试」开关；月份显示中文 |
| `EventModal` | 支持在途异常事件（携带 `shipmentId`），选项可含 `delay` 效果 |

**严禁出现**：`M1`–`M8`、`CT_3_sect_1` 等裸 ID、`SH_...`、`paper/hire/beast` 英文（用中文方式名）、裸 `day:12`。全部通过 `monthLabel`/`getName` 转中文。

---

## 10. 测试脚本更新点

| 脚本 | 改动 |
|---|---|
| `scripts/selfcheck.mjs` | 断言：①`generateContracts` 每月 15 份、三类各 5；②`refillContracts` 后 `avail>=3` 且单类 ≤5；③`consumeDays` 天数与在途同步、满 30 触发月底；④`dispatch` 预掷、`arrive` 才改资源；⑤`monthLabel` 返回中文；⑥三个方式天数区间与批量正确 |
| `scripts/e2e.cjs` | 全 8 月流程回归；新增：接令触发补货 → 派运 → 推进天数 → 抵达弹窗 → 月底纪事；断言界面无 `M[1-8]` |
| `scripts/ui-audit.mjs` | 新增页面：榜文墙扩容、客卷在途页签、运货弹窗、抵达弹窗、月末纪事弹窗；英文检测加 `\bM[1-8]\b`、`\bSH_\d`、`\bpaper\b|\bhire\b|\bbeast\b` |

> UI 巡检仍用 Electron 本体 + `env -u ELECTRON_RUN_AS_NODE ... --remote-debugging-port=9223 .`。

---

## 11. 开发任务拆解（确认后按此顺序执行）

| 阶段 | 任务 | 验收 |
|---|---|---|
| P0 | 数据层：`months/shipments/contracts_template/events/initialState` + 类型 + `data.ts` 读取 | `tsc --noEmit` 通过，JSON 全可解析 |
| P1 | 月份中文化：`monthLabel` + 全站 TSX 替换 | UI 无 `M[1-8]`，巡检正则通过 |
| P2 | 榜文扩容：`generateContracts` 每类 5 + `refillContracts` | 自检断言 15 份、补货保底 |
| P3 | 时间引擎：`time.ts`、Action 耗时、在途推进、月底自动触发 | 自检断言天数一致、满 30 结算 |
| P4 | 运货拆分：`dispatch`/`arrive`、在途页签、进度条、抵达/异常弹窗 | E2E 派运→抵达链路通 |
| P5 | 月末纪事：`audit` 加 ledger/chronicle、`AuditModal` 三段式 | 弹窗逐条可读，无事件时如实显示 |
| P6 | 读档迁移 + `version.json` → 1.04 | 旧存档可迁移，字段无缺失 |
| P7 | 自检 + E2E + UI 巡检 + 修复 | 全部 PASS，截图无异常 |
| P8 | 构建 Web + 打包 `LingFang_v1.04.exe` | exe 可运行，标题页 V1.04 / © ZS |

---

## 12. 风险与约束

1. **不改未提及系统**：三步炼丹、契约溢价算法、功德转换、势力阈值、证据与四结局保持 v1.4 原样。
2. **随机一致性**：补货、耗时、在途天数、预掷结果全部走 `rng.ts`；`seedFrom` 在读档迁移之后调用。
3. **时间与在途同步**：`elapsedDays` 必须与 `state.day` 按相同 `cost` 推进，避免「过了 2 天在途只走 1 天」。
4. **跨月边界**：天数溢出必须把超出部分计入下月，不能丢失；月底前先把在途推进到抵达再结算。
5. **弹窗队列**：抵达弹窗优先于月底弹窗，逐个确认，不合并、不跳过。
6. **预掷不泄露**：`presetSuccess` 不得渲染到界面，抵达前只显示成功率文案。
7. **旧文件兼容**：`fulfill` 可保留为内部函数供 `arrive` 复用，但不再由 `FULFILL` Action 直接调用。
8. **自动巡检必须跑**：完成后截图确认榜文墙、在途页签、抵达弹窗、月末纪事无英文 ID 与重叠。

---

## 附录 G 修订记录（v1.4 → v1.5）

| # | 修改时间 | v1.4 实现 | v1.5 改动 |
|---|---|---|---|
| 1 | 2026-11-25 | 渲染层 `M{n}` | `monthLabel(n)` → 「第X月」，加巡检正则 |
| 2 | 2026-11-25 | `generateContracts` 三类各 1 | 新增 `makeContract`，三类各 5 共 15 |
| 3 | 2026-11-25 | 无补货 | 新增 `refillContracts`，接令后补 1–2、可接 ≥3、单类 ≤5 |
| 4 | 2026-11-25 | `fulfill` 即时结算 | 拆 `dispatch`/`arrive`，新增 `Shipment` 在途状态 |
| 5 | 2026-11-25 | 无运货方式配置 | 新增 `shipments.json`，补特点/成本/在途天数/批量 |
| 6 | 2026-11-25 | 无进度 | 在途页签进度条 + 分段刻度 + 天数 |
| 7 | 2026-11-25 | 无天概念、手点账期 | 新增 `time.ts`、`consumeDays`、满 30 自动结算 |
| 8 | 2026-11-25 | `AuditResult` 仅数值 | 加 `ledger`/`chronicle`，`AuditModal` 三段式 |
| 9 | 2026-11-25 | 无 `day/shipments/monthLog` | `GameState` 加三字段 + `migrate` 兜底 |
| 10 | 2026-11-25 | 标题页 V1.03 | 升 V1.04 / `LingFang_v1.04.exe` |
