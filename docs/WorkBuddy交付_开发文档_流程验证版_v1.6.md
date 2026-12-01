# 《散修灵坊录》流程验证版 — 开发文档 v1.6

| 项目 | 内容 |
|---|---|
| 文档版本 | **v1.6（经济节流与人物关系版）** |
| 修改时间 | **2026-11-25**（本次八条修改统一标注此日期，见文末附录 I） |
| 对应需求 | `WorkBuddy交付_需求文档_流程验证版_v1.6.md` |
| 技术栈 | Vite + React + TypeScript + Electron + JSON + localStorage |
| 当前代码版本 | v1.03（v1.5 未开发，本次一步到位升为 **v1.05**） |
| 状态 | **待用户确认；确认前不得改动工程代码** |
| 上游版本 | `WorkBuddy交付_开发文档_流程验证版_v1.5.md`（未实现，规则继承） |

> 本文写 v1.6 的**增量实现**。v1.5 的月份中文化、榜文扩容/补货、在途运单/30 天制/纪事弹窗见 v1.5 开发文档，本文只在衔接处标注，不重复代码。三步炼丹核心算法、契约溢价、势力阈值、证据与结局算法沿用 v1.4/v1.3。
> 与需求文档冲突时，以需求文档 FR-15 ～ FR-22 为准。

---

## 1. 改动总览

| 层 | 改动 | 文件 |
|---|---|---|
| 数据 | `herbs.json` 加 `growthDays/seedCost`；`contracts_template.json` 加 `rules.budgetBase/quotaBase/loyalRank/loyalMultiplier`；新增 `contacts.json`、`heat.json`；`events.json` 加 2 条；`initialState.json` 加 8 组字段 | `src/data/*` |
| 类型 | 新增 `ContactsState`、`GardenPlot`、`RaidChoice`；`Contract` 加 `loyal?`；`GameState` 追加字段 | `src/types/game.ts` |
| 引擎 | 新增 `market.ts`（预算/额度/熟客）、`heat.ts`（热度/突袭）、`garden.ts`（药圃）、`codex.ts`（图鉴/命名）；`applyMerit` 加转化额度；`alchemy.ts` 加冲突处理；`contracts.ts` 接熟客与议价 | 新增/改 |
| 状态 | Action 加 `PLANT_HERB`、`HARVEST_PLOT`、`NAME_RECIPE`、`RESOLVE_RAID`、`HIRE` 沿用；月末流程插入突袭 | `src/engine/state.ts` |
| UI | 坊市面板、驿传页、药圃页签、人脉页签、丹方录、天条突袭弹窗、议价控件、转化额度提示、命名输入框 | `src/components/*` |
| 测试 | 自检/E2E/UI 巡检覆盖八条新机制 | `scripts/*` |
| 版本 | `version.json` 1.03 → 1.05；exe 与标题页同步 | `version.json`、`electron/main.cjs` |

---

## 2. 数据模型（`src/types/game.ts`）

### 2.1 新增类型

```ts
/** 四人物关系 */
export interface ContactsState {
  sectElder: number;        // 宗门执事
  official: number;         // 坊官
  magicPatron: number;      // 魔门掌柜
  allianceWitness: number;  // 散修盟证人
}
export type ContactKey = keyof ContactsState;

/** 药田 */
export interface GardenPlot {
  herbId: string | null;    // null = 空地
  plantedDay: number;       // 播种当日 1..30
  readyDay: number;         // 成熟日（可跨月，超过 30 时按绝对天数记录）
}

/** 天条突袭选项结果 */
export interface RaidChoice {
  option: 'bribe' | 'resist';
  detail: string;           // 写入 monthLog 的结果文本
}
```

### 2.2 既有类型扩展

```ts
export interface Contract {
  // ...v1.4/v1.5 字段全部保留
  loyal?: boolean;          // 熟客榜文标记，仅影响酬劳与展示
}

export interface Product {
  // ...v1.4 字段全部保留
  customName?: string;      // 玩家自创丹方名，仅显示，productId 不变
}
```

### 2.3 `GameState` 追加字段

```ts
export interface GameState {
  // ...v1.4 字段 + v1.5 的 day/shipments/monthLog
  heat: number;                                   // 本月天条热度 0..100
  convertUsed: number;                            // 本月已转换的 tainted 数量
  budgetUsed: Record<ContractFaction, number>;    // 本月各类已付因果灵石
  fulfilledQuota: Record<ContractFaction, number>;// 本月各类已履约份数
  contacts: ContactsState;
  garden: GardenPlot[];                           // 固定 3 块
  codex: string[];                                // 已发现条目 id
  recipeNames: Record<string, string>;            // 组合键 → 自创名
}
```

---

## 3. JSON 数据（可直接落地）

### 3.1 `src/data/herbs.json`（每味追加两个字段）

```json
{ "id": "HERB_ZIXIAOZHI", "name": "紫霄芝", "slots": ["main"], "cost": 12,
  "hint": "九窍生霞", "growthDays": 4, "seedCost": 6 }
```

> 全部 12 味的推荐值：紫霄芝 4/6、固元参 3/4、甘露根 2/3、云苓 2/3、太阴凝露 3/4、碧莲籽 4/5、寒汀草 3/4、续脉根 4/6、青霜果 2/3、望月华 4/7、离火朱果 4/9、燥阳穗 2/3（格式 `growthDays/seedCost`）。`seedCost` 必须等于 `ceil(cost*0.5)`。

### 3.2 `src/data/contracts_template.json`（rules 追加）

```json
"rules": {
  "perFaction": 5, "minAvailable": 3, "refillMin": 1, "refillMax": 2,
  "budgetBase": { "sect": 180, "guild": 220, "ghost": 260 },
  "quotaBase": 5, "loyalRank": 60, "loyalMultiplier": 1.5, "overflowRate": 0.5
}
```

### 3.3 `src/data/contacts.json`（新增）

```json
[
  { "id": "sectElder", "name": "宗门执事 · 玄真", "faction": "sect",  "initial": 20, "desc": "掌宗门采购令的批文" },
  { "id": "official",  "name": "坊官 · 赵平",     "faction": "guild", "initial": 15, "desc": "管坊市席位与查验" },
  { "id": "magicPatron","name": "魔门掌柜 · 夜娘", "faction": "ghost", "initial": 10, "desc": "鬼市密契的中间人" },
  { "id": "allianceWitness","name": "散修盟证人 · 柳瓢", "faction": null, "initial": 30, "desc": "听证时的关键证人" }
]
```

### 3.4 `src/data/heat.json`（新增）

```json
{
  "threshold": 70,
  "bribeCost": 30,
  "delta": {
    "dispatchShort": 8, "fulfillSuccess": 3, "fulfillGhost": 8,
    "meritDemon": 10, "meritVirtue": -6, "fulfailShort": -3, "fulfillLong": -2
  },
  "convertQuotaBase": 120, "convertQuotaPerMerit": 5,
  "karmaPerHundredTainted": 1, "karmaCap": 5
}
```

### 3.5 `src/data/events.json`（追加 2 条）

```json
{
  "id": "ev_raid",
  "title": "天条司上门",
  "text": "青衣修士叩响坊门：『有人递了状纸，说你这里账目不清。』",
  "options": [
    { "id": "bribe", "label": "塞 30 香火打点（坊官 +5）", "effects": { "clean": -30, "contacts": { "official": 5 }, "log": "银钱过手，状纸压了下来。" } },
    { "id": "resist", "label": "硬扛（没收最高品质成品 1 份，业障 +5）", "effects": { "karma": 5, "log": "货箱被抬走，天条记了一笔。" } }
  ]
},
{
  "id": "ev_ghost_contact",
  "title": "鬼市熟人",
  "text": "夜娘递来一卷旧抄本：『你要找的东西，第六月我给你个说法。』",
  "options": [
    { "id": "accept", "label": "收下人情", "effects": { "log": "约定第六月交货，证据改由鬼市渠道取得。" } }
  ]
}
```

> `ev_ghost_contact` 只在 `contacts.magicPatron >= 85` 且月份为 6 时出现，且**仅替代 E02 的获得途径**，不得重复发放证据。`effects.contacts` 由 `events.ts` 新增加解释。

### 3.6 `src/data/initialState.json`（追加字段）

```json
{
  "version": "1.6",
  "heat": 0,
  "convertUsed": 0,
  "budgetUsed": { "sect": 0, "guild": 0, "ghost": 0 },
  "fulfilledQuota": { "sect": 0, "guild": 0, "ghost": 0 },
  "contacts": { "sectElder": 20, "official": 15, "magicPatron": 10, "allianceWitness": 30 },
  "garden": [
    { "herbId": null, "plantedDay": 0, "readyDay": 0 },
    { "herbId": null, "plantedDay": 0, "readyDay": 0 },
    { "herbId": null, "plantedDay": 0, "readyDay": 0 }
  ],
  "codex": [],
  "recipeNames": {}
}
```

---

## 4. 坊市预算 / 额度 / 熟客（`src/engine/market.ts` 新增）

```ts
import type { GameState, Contract, ContractFaction, ContactKey } from '../types/game';

const NPC_OF: Record<ContractFaction, ContactKey> = {
  sect: 'sectElder', guild: 'official', ghost: 'magicPatron'
};

export function npcOf(f: ContractFaction): ContactKey { return NPC_OF[f]; }

/** 买家预算：关系越高市场容量越大 */
export function buyerBudget(state: GameState, f: ContractFaction): number {
  const base = RULES.budgetBase[f];
  const r = state.contacts[NPC_OF[f]];
  return Math.round(base * (1 + r / 100 + (r >= 40 ? 0.2 : 0)));
}

/** 履约结算：返回实付因果灵石与说明（在 arrive 成功后调用，替代直接加 rewardTainted） */
export function settleReward(state: GameState, c: Contract, reward: number) {
  const f = c.faction;
  const quota = Math.min(8, RULES.quotaBase + state.marketRank - 1);
  if (state.fulfilledQuota[f] >= quota) {
    return { paid: 0, lines: [`${factionName(f)}本月额度已满，仅记功绩`] };
  }
  state.fulfilledQuota[f] += 1;

  const budget = buyerBudget(state, f);
  const used = state.budgetUsed[f];
  const full = Math.max(0, Math.min(reward, budget - used));
  const cut = reward - full;
  const paid = full + Math.round(cut * RULES.overflowRate);
  state.budgetUsed[f] += paid;
  const lines: string[] = [];
  if (cut > 0) lines.push(`${factionName(f)}本月预算已尽，余款 ${cut} 按五折结算`);
  return { paid, lines };
}

/** 月初重置市场计数 */
export function resetMarket(state: GameState) {
  state.budgetUsed = { sect: 0, guild: 0, ghost: 0 };
  state.fulfilledQuota = { sect: 0, guild: 0, ghost: 0 };
}
```

### 4.1 熟客榜文接入 `contracts.ts`

在 `makeContract` 增加参数 `forceLoyal: boolean`：

```ts
const npc = NPC_OF[type];
const loyal = forceLoyal || state.contacts[npc] >= RULES.loyalRank;
let reward = randInt(tpl.rewardMin, tpl.rewardMax);
let minQuality = tpl.minQuality;
if (loyal) {
  reward = Math.round(reward * RULES.loyalMultiplier);
  minQuality = Math.min(5, minQuality + 1) as Quality;
}
const pickCount = loyal || (rng() < 0.3 && pool.length >= 2) ? 2 : 1;
return { /* ...原字段 */, loyal, rewardTainted: reward, minQuality, preferredEffects };
```

- `generateContracts` 中每个类型**第一个**契约传 `forceLoyal = state.contacts[npc] >= 60`，其余传 false（保证恰 1 份）。
- `refillContracts` 新生成的契约不强制熟客，但若该类别当前无 `loyal` 契约且关系 ≥60，则本次补货的第一份置为熟客。
- UI 显示 `c.loyal ? `${contactName(npc)} · 熟客` : ''`（字段名即 `loyal`）。

---

## 5. 功德堂转化上限（改 `src/engine/state.ts` 的 `applyMerit`）

```ts
function convertQuota(state: GameState): number {
  const cfg = HEAT_CONFIG;
  return cfg.convertQuotaBase + Math.floor(state.meritPoints / cfg.convertQuotaPerMerit);
}

function applyMerit(state: GameState, actionId: string) {
  const def = MERIT_ACTIONS.find(a => a.id === actionId);
  if (!def || state.resources.tainted < def.taintedCost) return;
  if (state.convertUsed + def.taintedCost > convertQuota(state)) {
    log(state, '本月功德堂转化额度已尽，下月恢复');
    return;                                   // 不部分执行
  }
  state.convertUsed += def.taintedCost;       // 含 merit_demon
  // ...原有加减资源与势力逻辑保持不变
}
```

- 月底 `doAudit` 中追加：`const idle = Math.floor(state.resources.tainted / 100); state.resources.karma += Math.min(HEAT_CONFIG.karmaCap, idle);` 并 `addMonthLog(state,'因果积压','未转因果灵石结算',`业障 +${...}`)`；随后 `state.convertUsed = 0`、`resetMarket(state)`、`state.heat = 0`。
- 功德堂组件：每个动作按钮读 `canConvert(state, def)` 置灰，显示「本月可转 X / 共 Y」。

---

## 6. 天条热度与突袭（`src/engine/heat.ts` 新增）

```ts
import type { GameState } from '../types/game';
import { addMonthLog } from './time';

export function addHeat(state: GameState, key: keyof typeof HEAT_CONFIG.delta, detail: string) {
  const d = HEAT_CONFIG.delta[key];
  state.heat = Math.max(0, Math.min(100, state.heat + d));
  addMonthLog(state, '天条热度', detail, `${d > 0 ? '+' : ''}${d} → ${state.heat}/100`);
}

/** 月末热力判定：返回需弹窗的事件 id */
export function checkRaid(state: GameState): 'ev_raid' | null {
  return state.heat >= HEAT_CONFIG.threshold ? 'ev_raid' : null;
}

/** 弹窗选项确认后调用（选项效果中的 clean/karma/contacts 已由 events.ts 处理） */
export function resolveRaid(state: GameState, choice: 'bribe' | 'resist') {
  if (choice === 'resist') {
    const best = [...state.products].sort((a, b) => b.quality - a.quality)[0];
    if (best && best.quantity > 0) {
      best.quantity -= 1;
      if (best.quantity === 0) state.products = state.products.filter(p => p !== best);
    } else {
      state.resources.clean = Math.max(0, state.resources.clean - 40);
    }
  }
  state.factions.tianTiao = Math.min(100, state.factions.tianTiao + 5);
  addMonthLog(state, '天条司上门', choice === 'bribe' ? '缴纳 30 香火打点' : '硬扛',
    choice === 'bribe' ? '坊官 +5，货未失' : '没收最高品质成品 1 份，业障 +5');
}
```

**调用时机**（在 `time.ts` 的月底分支）：

```ts
if (monthEnd) {
  const raid = checkRaid(state);
  if (raid) state.flags.pendingRaid = raid;   // UI 队列：抵达 → 突袭 → 月底
  state.flags.pendingAudit = true;
}
```

`events.ts` 的 `applyEventEffects` 需支持 `contacts` 与 `delay`；突袭确认时 dispatch `RESOLVE_RAID`，先 `resolveRaid()` 再进入月底结算。

> 热度**不改** `computeRate`；「天条≥70 且近路 -10%」仍读 `state.factions.tianTiao`。

---

## 7. 丹方录 / 首炼奖励 / 命名（`src/engine/codex.ts` 新增）

```ts
export function codexIdFor(kind: 'product'|'effect'|'quality', value: string): string {
  return kind === 'product' ? `P_${value}` : kind === 'effect' ? `E_${value}` : `Q_${value}`;
}

/** 返回本次新解锁项及奖励文本；已解锁则只返回空数组 */
export function grantCodex(state: GameState, ids: string[], menu: CodexReward[]): string[] {
  const opened: string[] = [];
  for (const id of ids) {
    if (state.codex.includes(id)) continue;
    state.codex.push(id);
    const r = menu.find(m => m.id === id);
    if (!r) continue;
    state.resources.merit += r.merit ?? 0;
    state.resources.clean += r.clean ?? 0;
    state.reputation += r.reputation ?? 0;
    opened.push(`${r.name}：${r.text}`);
  }
  return opened;
}
```

- `menu` 数据写在 `src/data/codexRewards.json`：五丹各 `{merit:5,clean:10}`；九正向词条各 `{merit:3}`；`Q_6` 为 `{reputation:10,clean:30}`。
- 炼丹成功分支调用：`grantCodex(state, [codexIdFor('product', productId), ...effects.map(base), ...(q===6?['Q_6']:[])], MENU)`，结果写入 `lastAlchemyResult.codexUnlocked` 供弹窗显示。
- 命名键：`recipeKey(productId, effects) = `${productId}|${effects.map(e=>e.replace(/_[i]+$/,'')).sort().join(',')}``；`NAME_RECIPE` Action 校验 ≤8 字符后写 `state.recipeNames[key]`；`displayName(p)` 在渲染层统一查表。

---

## 8. 药圃（`src/engine/garden.ts` 新增）

```ts
export function plant(state: GameState, plotIndex: number, herbId: string) {
  const plot = state.garden[plotIndex];
  const herb = getHerb(herbId);
  if (!plot || plot.herbId || state.resources.clean < herb.seedCost) return false;
  state.resources.clean -= herb.seedCost;
  plot.herbId = herbId;
  plot.plantedDay = state.day;
  plot.readyDay = state.day + herb.growthDays;   // 允许 >30，跨月仍有效
  addMonthLog(state, '药圃播种', herb.name, `第 ${plot.readyDay} 天成熟`);
  return true;
}

export function harvest(state: GameState, plotIndex: number) {
  const plot = state.garden[plotIndex];
  if (!plot?.herbId || state.day < plot.readyDay) return false;
  state.inventory[plot.herbId] = (state.inventory[plot.herbId] ?? 0) + 2;
  addMonthLog(state, '药圃采收', getHerb(plot.herbId).name, '收获 2 份');
  plot.herbId = null; plot.plantedDay = 0; plot.readyDay = 0;
  return true;
}
```

- Action：`PLANT_HERB { plotIndex, herbId }`、`HARVEST_PLOT { plotIndex }`，两者都走 `costOf` 返回 1 天。
- 跨月：`readyDay` 使用绝对天数（记 `month*30 + day` 更稳妥），跨月后不重置；UI 显示「还需 N 天」。

---

## 9. 词条冲突（改 `src/engine/alchemy.ts`）

```ts
const CONFLICTS: [string, string][] = [
  ['qingxin', 'baolie'], ['huadu', 'zaore'], ['chengyi', 'zaore']
];

export function resolveConflicts(effects: string[], lines: string[]) {
  const base = (e: string) => e.replace(/_[i]+$/, '');
  for (const [a, b] of CONFLICTS) {
    const ia = effects.findIndex(e => base(e) === a);
    const ib = effects.findIndex(e => base(e) === b);
    if (ia < 0 || ib < 0) continue;
    const later = ia > ib ? ia : ib;
    const other = effects[later];
    if (effects.some(e => e === 'zaore' && e !== other)) effects.splice(later, 1);
    else effects[later] = 'zaore';
    lines.push(`药性相冲：${effectName(other)}化为燥热`);
  }
}
```

- 调用点：在 alchemy.ts 第 6 步「特性与副作用」`effects` 构造完成后、写回 Product 之前。
- 注意 `zaore` 本身也是副作用来源，重复时只保留一份，避免结算弹窗出现两个「燥热」。

---

## 10. 人脉与议价（`src/engine/contacts.ts` 新增 + `contracts.ts` 接入）

```ts
export function addContact(state: GameState, key: ContactKey, delta: number) {
  state.contacts[key] = Math.max(0, Math.min(100, state.contacts[key] + delta));
}

export function haggle(state: GameState, tier: 0|1|2, npc: ContactKey): { accepted: boolean; factor: number } {
  const chance = Math.min(0.95, 0.75 + state.contacts[npc] / 400 - 0.12 * tier);
  const accepted = rng() < chance;
  addContact(state, npc, accepted ? 5 : -5);
  return { accepted, factor: accepted ? [1, 1.2, 1.4][tier] : 1 };
}
```

- 触发条件写在 `ArrivalModal`：`s.courier !== 'beast' && s.route === 'short' && contractIds.length === 1`。
- 议价结果乘在 `settleReward` 的 `reward` 上（先乘 factor 再算预算），对话文本写入抵达弹窗与 `monthLog`。
- `ev_ghost_contact` 在 `decideEvent` 中加条件分支：第六月、`contacts.magicPatron >= 85`、且 `evidence` 尚未含 E02；选择后只走原有 E02 发放函数一次。

---

## 11. 存档迁移与版本

```ts
function migrate(raw: GameState): GameState {
  const next = { ...raw } as GameState;
  // v1.4 → v1.5（保留原逻辑）
  if (typeof next.day !== 'number') next.day = 1;
  if (!Array.isArray(next.shipments)) next.shipments = [];
  if (!Array.isArray(next.monthLog)) next.monthLog = [];
  // v1.5 → v1.6
  if (typeof next.heat !== 'number') next.heat = 0;
  if (typeof next.convertUsed !== 'number') next.convertUsed = 0;
  next.budgetUsed = { sect: 0, guild: 0, ghost: 0, ...(next.budgetUsed ?? {}) };
  next.fulfilledQuota = { sect: 0, guild: 0, ghost: 0, ...(next.fulfilledQuota ?? {}) };
  next.contacts = { sectElder: 20, official: 15, magicPatron: 10, allianceWitness: 30, ...(next.contacts ?? {}) };
  if (!Array.isArray(next.garden) || next.garden.length !== 3) {
    next.garden = [0, 1, 2].map(() => ({ herbId: null, plantedDay: 0, readyDay: 0 }));
  }
  if (!Array.isArray(next.codex)) next.codex = [];
  if (!next.recipeNames || typeof next.recipeNames !== 'object') next.recipeNames = {};
  (next.contracts ?? []).forEach(c => { if (typeof c.loyal !== 'boolean') c.loyal = false; });
  next.version = '1.6';
  return next;
}
```

> 迁移必须在 `seedFrom(...)` **之前**执行；`version.json` 升 `1.05`，`electron/main.cjs` 窗口标题升 `散修灵坊录 · 流程验证版 v1.05`，`index.html` 标题页显示 `V1.05 / © ZS`。

---

## 12. UI 组件职责（变更部分）

| 组件 | 职责 |
|---|---|
| `AccountRoom` | 顶栏加「天条热度 X/100」色条、天数、在途角标；新增「坊市」可点面板（预算/额度/熟客）；新增「驿传」入口 |
| `MarketPanel`（新） | 三类买家「已付/预算」「已履约/额度」进度条与熟客标记 |
| `CourierPage`（新，驿传） | 替代客卷在途页签，按 App 列表样式显示在途运单、进度、异常记录 |
| `ContractBoard` | 熟客榜文高亮与人物名；显示预算/额度提示，避免玩家误以为无限收益 |
| `HerbShop` | 新增「药圃」页签：3 块地、播种选药、倒计时、采收按钮 |
| `AlchemyResultModal` | 新增「图鉴解锁」小节与命名输入框（≤8 字，新组合才显示） |
| `CodexPage`（新，丹方录） | 五丹/六品质/十词条发现网格，未发现「？」 |
| `MeritHall` | 每动作显示转化额度占用；超额置灰并提示 |
| `ContactsPage`（新，因果卷页签） | 四人关系条、门槛提示、关系变动记录 |
| `ArrivalModal` | 近路单份增加三档议价；结果显示接受/拒绝对话与人脉变化 |
| `RaidModal`（新） | 天条司上门二选一；确认后继续月底结算 |
| `AuditModal` | 三段式保留；「本月纪事」追加热度变动、突袭、议价、图鉴与药圃记录 |

**严禁出现**：`M1`–`M8`、`SH_\d`、`CT_3_sect_1`、`paper/hire/beast`、`sectElder`、裸 `day:12`、`heat:80`。全部转中文显示。

---

## 13. 测试脚本更新点

| 脚本 | 断言 |
|---|---|
| `scripts/selfcheck.mjs` | ①`buyerBudget` 随关系提升、`settleReward` 超额五折与满额仅记功绩；②`convertQuota` 公式与超额拒绝；③`addHeat` 上下限、`checkRaid` 阈值、`resolveRaid` 没收/打点；④`grantCodex` 只发一次；⑤`plant/harvest` 天数与产量、跨月保留；⑥`resolveConflicts` 三组冲突化燥热；⑦`haggle` 概率公式与关系变动；⑧v1.5 原有断言全部保留 |
| `scripts/e2e.cjs` | 全 8 月流程；新增：熟客榜文履约→预算打折→额度满→月末突袭→纪事；魔门≥85 第六月 E02 只发一次；旧 v1.03 存档迁移 |
| `scripts/ui-audit.mjs` | 新增页面：坊市面板、驿传、药圃、丹方录、人脉、突袭弹窗、议价控件、命名输入框；英文检测加 `\bsectElder\b|\bmagicPatron\b|\bbudgetUsed\b|\bconvertUsed\b` |

---

## 14. 开发任务拆解（确认后按此顺序执行）

| 阶段 | 任务 | 验收 |
|---|---|---|
| P0 | v1.5 数据层与类型（月份/榜文/运单/时间） | 沿用 v1.5 P0 |
| P1 | v1.5 月份中文化与榜文扩容补货 | 沿用 v1.5 P1–P2 |
| P2 | v1.5 时间引擎与在途运单、抵达/异常、月底纪事 | 沿用 v1.5 P3–P5 |
| P3 | v1.6 数据层：`herbs/contacts/heat/codexRewards/events/initialState` + 类型 | `tsc --noEmit` 通过，JSON 全可解析 |
| P4 | `market.ts`：预算/额度/熟客接入生成与抵达 | 自检断言五折、满额、熟客 ×1.5 |
| P5 | `applyMerit` 转化额度 + 月底积压业障 | 自检断言超额拒绝、含魔门快渠 |
| P6 | `heat.ts` + 突袭弹窗 + 热度纪事 | E2E 覆盖阈值与两种选项 |
| P7 | `codex.ts` + 命名 + 词条冲突 | 自检断言首炼只发一次、冲突化燥热 |
| P8 | `garden.ts` + 药圃 UI | 自检断言成熟日、+2、跨月保留 |
| P9 | `contacts.ts` + 人脉页 + 议价 + E02 替代路径 | E2E 覆盖关系门槛与证据唯一性 |
| P10 | UI 总装：坊市面板、驿传页、丹方录、各弹窗 | UI 巡检无英文 ID、无重叠 |
| P11 | 读档迁移 + 版本升 1.05 | 旧存档可读，新字段齐全 |
| P12 | 自检 + E2E + UI 巡检 + 修复；构建并打包 exe | 全部 PASS，截图无异常，`LingFang_v1.05.exe` 可运行 |

---

## 15. 风险与约束

1. **不改未提及系统**：三步炼丹的成功率/品质/返还、契约溢价算法、势力阈值、证据总数与四结局条件保持原样；E02 只是多了获取路径。
2. **随机一致性**：补货、耗时、在途天数、预掷、议价全部走 `rng.ts`；`seedFrom` 在读档迁移之后调用。
3. **预算与熟客不破坏 v1.5 验收**：15 份榜文与可接 ≥3 不变；预算只影响收益，不阻止接令与运货。
4. **弹窗队列**：抵达（含议价）→ 天条突袭 → 月底结算，逐个确认，不合并、不跳过。
5. **证据唯一性**：`ev_ghost_contact` 必须检查 `evidence` 是否已含 E02，防止重复发放。
6. **跨月字段重置**：`heat/convertUsed/budgetUsed/fulfilledQuota` 月初归零；药田 `readyDay` 不归零。
7. **命名只改显示**：`productId`、契约匹配、图鉴键都不读 `customName`。
8. **自动巡检必须跑**：完成后截图确认新增页面与弹窗无英文 ID、无重叠、无破图。

---

## 附录 I 修订记录（v1.5 → v1.6）

| # | 修改时间 | v1.5 实现 | v1.6 改动 |
|---|---|---|---|
| 1 | 2026-11-25 | 契约酬劳直接入账 | 新增 `market.ts`：预算随关系膨胀、超额五折、月度额度 |
| 2 | 2026-11-25 | 无熟客 | `Contract.loyal`，关系 ≥60 必出 1 份、酬劳 ×1.5 |
| 3 | 2026-11-25 | `applyMerit` 无上限 | `convertQuota` + `convertUsed`，月底因果积压加业障 |
| 4 | 2026-11-25 | 静态天条值 | 新增 `heat.ts`、`ev_raid`、`RaidModal`、热度纪事 |
| 5 | 2026-11-25 | 无图鉴 | 新增 `codex.ts`、`codexRewards.json`、`CodexPage`、首炼奖励 |
| 6 | 2026-11-25 | 药材只能买 | 新增 `garden.ts`、`herbs.growthDays/seedCost`、药圃 UI |
| 7 | 2026-11-25 | 词条固定 | `resolveConflicts` 三组冲突化燥热；`recipeNames` 自创命名 |
| 8 | 2026-11-25 | 五方数值 | 新增 `contacts.json`、`contacts.ts`、`ContactsPage`；E02 替代路径 |
| 9 | 2026-11-25 | 在途挂客卷 | 新增 `CourierPage`（驿传）与 `haggle` 议价 |
| 10 | 2026-11-25 | 计划升 v1.04 | 一次到位升 **v1.05** / `LingFang_v1.05.exe` |
