# 《散修灵坊录》流程验证版 — 开发文档 v1.8

| 项目 | 内容 |
|---|---|
| 文档版本 | **v1.8（动态阶段与爽点回补版）** |
| 修改时间 | **2026-11-25**（本次两项修改统一标注此日期，见文末附录 M） |
| 对应需求 | `WorkBuddy交付_需求文档_流程验证版_v1.8.md` |
| 技术栈 | Vite + React + TypeScript + Electron + JSON + localStorage |
| 当前代码版本 | v1.03（v1.5–v1.8 未开发，本次一步到位升为 **v1.06**） |
| 状态 | **全部修改意见已确认，可进入开发** |
| 上游版本 | v1.7 开发文档（未实现，规则继承） |

> 本文写 v1.8 的**增量实现**。v1.5 时间制、v1.6 经济节流、v1.7 破产救济见各自开发文档，本文只写改动与衔接。三步炼丹、契约溢价、势力阈值、四结局算法沿用 v1.4/v1.3。
> 与需求文档冲突时，以需求文档 v1.8 的 FR-24 ～ FR-29 为准。

---

## 1. 改动总览

| 层 | 改动 | 文件 |
|---|---|---|
| 数据 | 新增 `stages.json`/`trusteeship.json`/`journeyEvents.json`；`heat.json`/`initialState.json` 追加字段 | `src/data/*` |
| 类型 | 新增 `StageDef`、`Trusteeship`、`JourneyEvent`；`GameState` 加 `stage/stageHold/trusteeship/escrow` | `src/types/game.ts` |
| 引擎 | 新增 `stages.ts`（阶段判定/证据/听证）、`trusteeship.ts`（托管/叛门）、`journey.ts`（途中事件）；`state.ts` 移除 `month>8` 与 `monthToAct`、改证据发放；`contracts.ts` 改议价/熟客；`state.ts` 的 `applyMerit` 加寄放 | `src/engine/*` |
| 状态 | Action 加 `ADVANCE_STAGE`、`HOLD_STAGE`、`REQUEST_HEARING`、`SET_TRUSTEE`、`SAMPLE_LOYAL`、`ESCROW_TAINTED`、`RESOLVE_JOURNEY` | `src/engine/state.ts` |
| UI | 阶段进度条/提示弹窗、听证入口、弟子托管开关、途中事件弹窗、熟客试用按钮、寄放控件 | `src/components/*` |
| 测试 | 自检/E2E/UI 巡检覆盖全部新机制 | `scripts/*` |
| 版本 | `version.json` 1.03 → 1.06；exe 与标题页同步 | `version.json`、`electron/main.cjs` |

---

## 2. 类型定义（`src/types/game.ts`）

```ts
export type StageId = 1 | 2 | 3 | 4 | 5;

export interface Trusteeship {
  discipleId: string;
  kind: 'purchase' | 'brew' | 'deliver';   // 外门采购 / 内门开炉 / 执事运货
}

export interface GameState {
  // ...v1.7 全部字段
  stage: StageId;                 // 当前幕，独立于 month
  stageHold: boolean;             // 达标后玩家选择暂缓
  trusteeship: Trusteeship[];     // 当前托管配置，每月最多 1 项生效
  escrow: number;                 // 寄放中的因果灵石数量
}
```

### 2.1 Action 追加

```ts
| { type: 'ADVANCE_STAGE' }
| { type: 'HOLD_STAGE' }
| { type: 'REQUEST_HEARING' }
| { type: 'SET_TRUSTEE'; discipleId: string; kind: Trusteeship['kind'] | null }
| { type: 'SAMPLE_LOYAL'; faction: ContractFaction }
| { type: 'ESCROW_TAINTED' }
| { type: 'RESOLVE_JOURNEY'; choiceId: string }
```

---

## 3. 数据文件

### 3.1 `src/data/stages.json`（新增）

```json
[
  { "id": 1, "name": "初立灵坊", "unlock": null, "evidence": null,
    "hint": "破账房起步，先接一单糊口。" },
  { "id": 2, "name": "初入坊市",
    "unlock": { "fulfilled": 1, "cleanTotal": 80 }, "evidence": "E01",
    "hint": "坊市有人打听你的丹药了。" },
  { "id": 3, "name": "声名渐起",
    "unlock": { "marketRank": 2, "merit": 40 }, "evidence": "E02",
    "hint": "宗门执事递来了帖子。" },
  { "id": 4, "name": "风起云涌",
    "unlock": { "evidenceMin": 2, "anyFaction": 60 }, "evidence": "E03",
    "hint": "听证的风声传到了坊市。" },
  { "id": 5, "name": "仙盟听证", "unlock": { "evidenceMin": 3, "manual": true },
    "evidence": null, "hint": "是时候去仙盟说清楚了。" }
]
```

### 3.2 `src/data/trusteeship.json`（新增）

```json
{
  "rank1": { "kinds": ["purchase"], "loyaltyCost": 3, "feeMul": 1, "failRate": 0.05 },
  "rank2": { "kinds": ["purchase", "brew"], "loyaltyCost": 5, "feeMul": 1, "failRate": 0.08 },
  "rank3": { "kinds": ["purchase", "brew", "deliver"], "loyaltyCost": 8, "feeMul": 1.5, "failRate": 0.10 },
  "lowLoyaltyThreshold": 30,
  "lowLoyaltyFailMul": 2,
  "maxActivePerMonth": 1
}
```

### 3.3 `src/data/journeyEvents.json`（新增）

```json
{
  "baseChance": { "short": 0.10, "long": 0.22 },
  "heatBonus": 0.10,
  "heatThreshold": 70,
  "events": [
    { "id": "ev_check", "title": "路引稽查", "text": "巡卒拦下车队，要查路引。",
      "options": [
        { "id": "show", "label": "出示路引（耗 1 天）", "effects": { "days": 1 } },
        { "id": "bribe", "label": "塞 20 香火", "effects": { "clean": -20, "heat": 5 } },
        { "id": "rush", "label": "硬闯", "effects": { "cargo": -1, "heat": 15 } }
      ] },
    { "id": "ev_bandit", "title": "山匪劫掠", "text": "山道上跳出一伙匪人。",
      "options": [
        { "id": "detour", "label": "绕路（多耗 2 天）", "effects": { "days": 2 } },
        { "id": "drop", "label": "弃货（损失 1 份）", "effects": { "cargo": -1 } },
        { "id": "fight", "label": "御敌", "effects": { "fightRoll": true } }
      ] },
    { "id": "ev_patrol", "title": "天条巡骑", "text": "青衣修士勒马盘问。",
      "minHeat": 60,
      "options": [
        { "id": "inspect", "label": "接受盘查", "effects": { "heat": -10 } },
        { "id": "bribe30", "label": "行贿 30 香火", "effects": { "clean": -30 } },
        { "id": "refuse", "label": "拒检", "effects": { "heat": 20, "karma": 5 } }
      ] }
  ]
}
```

### 3.4 `heat.json` 追加

```json
{ "journeyHeatThreshold": 70, "journeyHeatBonus": 10 }
```

### 3.5 `initialState.json` 追加

```json
{
  "version": "1.8",
  "stage": 1,
  "stageHold": false,
  "trusteeship": [],
  "escrow": 0
}
```

---

## 4. 阶段引擎（`src/engine/stages.ts` 新增）

```ts
import type { GameState, StageDef } from '../types/game';
import { STAGES } from './data';
import { addMonthLog } from './time';

/** 检查当前阶段解锁条件是否满足（manual 阶段除外） */
export function stageReady(s: GameState): boolean {
  const def = STAGES[s.stage - 1];
  const u = def.unlock;
  if (!u || u.manual) return false;
  if (s.stage >= 5) return false;
  if (u.fulfilled !== undefined && s.stats.fulfilledTotal < u.fulfilled) return false;
  if (u.cleanTotal !== undefined && s.stats.cleanLifetime < u.cleanTotal) return false;
  if (u.marketRank !== undefined && s.marketRank < u.marketRank) return false;
  if (u.merit !== undefined && s.resources.merit < u.merit) return false;
  if (u.evidenceMin !== undefined && s.evidence.length < u.evidenceMin) return false;
  if (u.anyFaction !== undefined) {
    const f = s.factions;
    if (![f.sect, f.guild, f.ghost, f.magic, f.alliance].some(v => v >= u.anyFaction!)) return false;
  }
  return true;
}

/** 推进阶段：发证据、派生 act、清暂缓 */
export function advanceStage(s: GameState) {
  if (s.stage >= 5 || !stageReady(s)) return;
  const next = (s.stage + 1) as StageId;
  const def = STAGES[next - 1];
  s.stage = next;
  s.stageHold = false;
  s.act = Math.min(5, next) as 1|2|3|4|5;   // 派生，不再由 month 算
  if (def.evidence && !s.evidence.includes(def.evidence)) s.evidence.push(def.evidence);
  addMonthLog(s, '阶段推进', def.name, def.evidence ? `获得证据 ${def.evidence}` : '进入新阶段');
}

/** 玩家申请听证：沿用 canEnterHearing（证据≥2），不自动触发 */
export function requestHearing(s: GameState): boolean {
  if (s.evidence.length < 2) return false;
  s.phase = 'hearing';
  return true;
}
```

### 4.1 关键改动点（`src/engine/state.ts`）

**删除**：
- `if (auditMonth === 5 && !state.evidence.includes('E01')) ...` 三行硬编码证据。
- `state.act = monthToAct(state.month);` 改为 `state.act = Math.min(5, state.stage) as ...`。
- 整个 `if (state.month > 8) { ... }` 强制终局分支。

**替换**（月底结算末尾）：

```ts
// 阶段推进检查（替代月数推进）
if (stageReady(next) && !next.stageHold) {
  next.flags.pendingStage = true;    // UI 弹「阶段推进」提示
}
// 软提示：暂缓满 3 个月
if (next.stageHold) {
  next.stageHoldMonths = (next.stageHoldMonths ?? 0) + 1;
  if (next.stageHoldMonths >= 3 && !next.flags.stageHintShown) {
    next.flags.pendingStageHint = true;
    next.flags.stageHintShown = true;
  }
} else next.stageHoldMonths = 0;
```

**`FULFILL` 与 `TOGGLE_BEAST_CARAVAN` 的条件改写**：
- `if (action.courier === 'beast' && next.act < 2)` → `if (action.courier === 'beast' && next.stage < 2)`
- `if (next.act < 2)` → `if (next.stage < 2)`

### 4.2 天时循环（月份取模）

`getMonthConfig(month)` 改为：

```ts
export function getMonthConfig(month: number): MonthDef {
  return MONTHS[((month - 1) % 8 + 8) % 8];
}
```

`monthLabel` 继续用中文数字，跨轮显示「第三十一月 · 水旺」。

### 4.3 `stats` 统计字段（新增）

`GameState.stats: { fulfilledTotal: number; cleanLifetime: number }`，在履约成功与香火入账处累加，用于阶段条件判定；`cleanLifetime` 统计**累计获得**的香火（不含当前持有），因此花掉也能达标。

---

## 5. 执事托管（`src/engine/trusteeship.ts` 新增）

```ts
export function setTrustee(s: GameState, discipleId: string, kind: Trusteeship['kind'] | null) {
  const d = s.disciples.find(x => x.id === discipleId && x.hired);
  if (!d) return false;
  const cfg = TRUSTEESHIP[`rank${d.rank}`];
  if (kind && !cfg.kinds.includes(kind)) return false;   // 阶位不足
  if (kind && s.trusteeship.length >= cfg.maxActivePerMonth) return false;
  s.trusteeship = kind ? [{ discipleId, kind }] : [];
  return true;
}

/** 每月月初结算托管代价 + 掷失误 */
export function settleTrusteeship(s: GameState) {
  for (const t of s.trusteeship) {
    const d = s.disciples.find(x => x.id === t.discipleId);
    if (!d) continue;
    const cfg = TRUSTEESHIP[`rank${d.rank}`];
    d.loyalty = Math.max(0, d.loyalty - cfg.loyaltyCost);
    let fail = cfg.failRate * (d.loyalty < cfg.lowLoyaltyThreshold ? cfg.lowLoyaltyFailMul : 1);
    if (rng() < fail) {
      if (t.kind === 'purchase') { /* 买贵 20% 或买错药材 */ }
      if (t.kind === 'brew') { /* 成丹品质 -1 */ }
      if (t.kind === 'deliver') { /* 赔 1 份货或业障 +3 */ }
      addMonthLog(s, '托管失误', d.name, `${t.kind} 环节失误`);
    }
    if (d.loyalty === 0) {
      addMonthLog(s, '叛门', d.name, '忠诚归零，弟子离队');
      s.disciples = s.disciples.filter(x => x.id !== d.id);
      s.trusteeship = s.trusteeship.filter(x => x.discipleId !== d.id);
      s.flags.pendingBetrayal = true;   // 叛门事件弹窗
    }
  }
}
```

- 托管环节的实际执行点在 `buyHerb`/alchemy 结算/`FULFILL`：若对应 kind 有托管弟子，自动调用原函数并跳过手动步骤（UI 层隐藏对应按钮或显示"由 XX 托管"）。
- 叛门事件由 `events.ts` 解释 `s.flags.pendingBetrayal`，根据 affinity 与 `marketRank` 决定散修盟/投魔线影响。

---

## 6. 途中事件（`src/engine/journey.ts` 新增）

```ts
export function rollJourney(s: GameState, shipment: Shipment): JourneyEvent | null {
  const cfg = JOURNEY_EVENTS;
  let chance = cfg.baseChance[shipment.route];
  if (s.heat >= cfg.heatThreshold) chance += cfg.heatBonus / 100;
  if (rng() >= chance) return null;
  const pool = cfg.events.filter(e => !e.minHeat || s.heat >= e.minHeat);
  return pool[Math.floor(rng() * pool.length)];
}

/** 玩家选择后应用效果；批量运单只影响其中 1 份 */
export function resolveJourney(s: GameState, shipment: Shipment, ev: JourneyEvent, choiceId: string) {
  const opt = ev.options.find(o => o.id === choiceId);
  if (!opt) return;
  const fx = opt.effects;
  if (fx.days) shipment.totalDays += fx.days;
  if (fx.clean) s.resources.clean = Math.max(0, s.resources.clean + fx.clean);
  if (fx.heat) addHeat(s, 'journey', `${ev.title}：${opt.label}`, fx.heat);
  if (fx.karma) s.resources.karma += fx.karma;
  if (fx.cargo) applyCargoLoss(s, shipment, Math.abs(fx.cargo));
  if (fx.fightRoll) { /* 用成品抵，成功率随最高阶位弟子 */ }
  addMonthLog(s, '途中事件', ev.title, opt.label);
}
```

- 调用时机：`advanceShipments` 每推进 1 天，对每份未抵达运单调用 `rollJourney`；命中则设 `shipment.pendingEvent`，UI 在驿传页弹窗，选择后调 `resolveJourney` 再继续推进。
- 弹窗队列优先级：抵达/途中事件 → 天条突袭 → 月底结算；途中事件与抵达同批时先处理途中事件。
- `addHeat` 扩展签名支持直接传数值（第三个参数 `delta`），供途中事件使用。

---

## 7. 议价扩面 / 熟客试用 / 脏钱寄放

### 7.1 议价扩面（`contracts.ts` / `ArrivalModal`）
- 触发条件从 `courier !== 'beast' && route === 'short' && ids.length === 1` 改为 `route === 'short' && ids.length === 1`（去掉非灵兽限制，但只要单份）。
- 基准锚：`const anchor = Math.round(reward * (1 + s.contacts[npc] / 200));`；三档 `[anchor, Math.round(anchor*1.15), Math.round(anchor*1.3)]`。
- `haggle` 概率公式不变：`min(0.95, 0.75 + 关系/400 - 0.12*tier)`。

### 7.2 熟客试用（`market.ts` / `ContractBoard`）
```ts
export function sampleLoyal(s: GameState, faction: ContractFaction): boolean {
  if (s.sampleUsedThisMonth[faction]) return false;
  const p = s.products.find(x => x.quality >= 3);  // 中品以上
  if (!p) return false;
  p.quantity -= 1;
  if (p.quantity <= 0) s.products = s.products.filter(x => x !== p);
  addContact(s, NPC_OF[faction], 10);
  s.sampleUsedThisMonth[faction] = true;
  s.flags.forceLoyalNext[faction] = true;          // 本月必出 1 份熟客榜文
  return true;
}
```
- `game.ts` 追加 `sampleUsedThisMonth: Record<ContractFaction, boolean>`、`forceLoyalNext: Record<ContractFaction, boolean>`；月初重置。
- `makeContract` 读 `forceLoyalNext`：强制置 `loyal=true` 后清标志；词条数按赠品品质（中品 2、上品 3）。

### 7.3 脏钱寄放（`state.ts` 的 `applyMerit` 附近）
```ts
export function escrowTainted(s: GameState): boolean {
  const amount = s.resources.tainted;
  if (amount <= 0) return false;
  const fee = Math.ceil(amount * 0.08);
  if (s.resources.clean < fee) return false;
  s.resources.clean -= fee;
  s.escrow += amount;
  s.resources.tainted = 0;                 // 移出"未转因果"基数
  addMonthLog(s, '寄放', '因果灵石', `${amount} 延至下月，手续费 ${fee}`);
  return true;
}
```
- 月底 `doAudit` 中：`s.resources.tainted += s.escrow; s.escrow = 0;`（寄放的下月回流，重新计入转化额度与业障判定）。
- 注意：寄放只是延后一个月，不免除业障总量；这是"用香火买时间"，与转化额度配合。

---

## 8. 存档迁移（v1.03 → v1.8）

```ts
function migrate(raw: GameState): GameState {
  const next = { ...raw } as GameState;
  // ...v1.4/v1.5/v1.6/v1.7 全部迁移逻辑保留
  if (typeof next.stage !== 'number') next.stage = Math.min(5, next.act ?? 1) as StageId;
  if (typeof next.stageHold !== 'boolean') next.stageHold = false;
  if (!Array.isArray(next.trusteeship)) next.trusteeship = [];
  if (typeof next.escrow !== 'number') next.escrow = 0;
  if (!next.stats || typeof next.stats !== 'object') {
    next.stats = { fulfilledTotal: 0, cleanLifetime: 0 };
  }
  // 旧存档按 month 补证据（迁移兜底，新逻辑不再用月份发证据）
  if (next.month >= 5 && !next.evidence.includes('E01')) next.evidence.push('E01');
  if (next.month >= 6 && !next.evidence.includes('E02')) next.evidence.push('E02');
  if (next.month >= 8 && !next.evidence.includes('E03')) next.evidence.push('E03');
  // act 由 stage 派生，不再 monthToAct
  next.act = Math.min(5, next.stage) as 1|2|3|4|5;
  next.version = '1.8';
  return next;
}
```

> 迁移必须在 `seedFrom(...)` 之前执行。`version.json` 升 `1.06`，`electron/main.cjs` 标题升 `散修灵坊录 · 流程验证版 v1.06`，`index.html` 标题页 `V1.06 / © ZS`。

---

## 9. UI 组件职责（变更部分）

| 组件 | 职责 |
|---|---|
| `AccountRoom` | 顶栏加阶段进度条「第X幕 · 阶段名」与「仙盟听证」入口（证据≥2 可点）；月份显示保留 |
| `StageModal`（新） | 阶段达标提示：「进入下一幕」/「暂缓」；显示解锁条件与获得的证据 |
| `StageHintModal`（新） | 软提示：人脉角色一句话，仅一次 |
| `DisciplesPanel` | 弟子卡加忠诚条与托管开关（按阶位显示可用环节）；叛门事件弹窗 |
| `CourierPage` | 运单卡加途中事件记录；`JourneyEventModal`（新）即时二选一/三选一 |
| `ContractBoard` | 榜文卡加「试用赠品」按钮（≥中品成品）与熟客标记 |
| `MeritHall` | 新增「寄放」控件，显示寄放中数量与手续费 |
| `ArrivalModal` | 议价扩到所有近路单份，锚随关系浮动 |
| `AuditModal` | 三段式保留；「本月纪事」追加阶段推进、托管失误/叛门、途中事件、寄放记录 |

**严禁出现**：`M1`–`M8`、`stage:3`、`stageHold`、`E01/E02/E03` 裸 ID、`ev_check`、`SH_\d`、`CT_3_sect_1`、裸字段名。证据在 UI 显示为中文（如「线索一 · 账册残页」）。

---

## 10. 开发任务拆解（确认后按此顺序执行）

| 阶段 | 任务 | 验收 |
|---|---|---|
| P0 | v1.5 数据/时间/在途/月底纪事 | 沿用 v1.5 |
| P1 | v1.6 经济节流 + 人物关系 | 沿用 v1.6 |
| P2 | v1.7 破产救济 + 债务 | 沿用 v1.7 |
| P3 | v1.8 数据层：`stages/trusteeship/journeyEvents` + 类型 + `stats` | `tsc --noEmit`，JSON 可解析 |
| P4 | `stages.ts`：阶段判定/证据绑定/听证主动/天时取模；删 `month>8` | 自检覆盖五阶段与证据总数 3 |
| P5 | 月中条件即时检查 + 软提示 + 暂缓 | E2E 覆盖暂缓 3 个月提示一次 |
| P6 | `trusteeship.ts` + 叛门事件 + 弟子 UI | 自检覆盖阶位门槛/忠诚/失误 |
| P7 | `journey.ts` + 途中事件弹窗 | E2E 覆盖三类事件与批量只掷一次 |
| P8 | 议价扩面 + 熟客试用 + 寄放 | 自检覆盖概率/赠品/手续费 |
| P9 | UI 总装 + 存档迁移 + 版本升 1.06 | 旧存档可读，新字段齐全 |
| P10 | 自检 + E2E + UI 巡检 + 打包 | 全部 PASS，`LingFang_v1.06.exe` 可运行 |

---

## 11. 测试脚本更新点

| 脚本 | 断言 |
|---|---|
| `scripts/selfcheck.mjs` | ①`stageReady` 各条件边界；②证据只在阶段解锁时发且总数 3；③第 9 月天时回到第 1 月配置；④托管阶位门槛/忠诚月耗/失误率/叛门；⑤途中事件概率与阈值、批量只掷一次；⑥议价锚随关系浮动；⑦熟客试用限次；⑧寄放手续费与下月回流 |
| `scripts/e2e.cjs` | 全阶段流程：一→二（首单+80香火，E01）→三（身份2+功德40，E02）→四（证据2+势力60，E03）→主动听证；暂缓3个月软提示一次；第 12 月仍可经营不终局；旧 v1.03 存档迁移出 stage/escrow |
| `scripts/ui-audit.mjs` | 新增：阶段进度条、阶段弹窗、听证入口、托管开关、途中事件弹窗、试用按钮、寄放控件；英文检测加 `\bstageHold\b|\bescrow\b|\bev_check\b|\bE01\b` |

---

## 12. 风险与约束

1. **不改未提及系统**：v1.4 炼丹数值、契约溢价、势力阈值、四结局条件、证据总数保持原样。
2. **随机一致性**：途中事件、托管失误、议价全部走 `rng.ts`；`seedFrom` 在读档迁移之后调用。
3. **弹窗队列**：抵达/途中事件 → 天条突袭 → 月底结算，逐个确认；阶段推进提示在月底结算之后。
4. **旧存档兜底**：旧档按 month 补证据仅用于迁移，之后证据只由阶段发放；不得重复发放。
5. **证据唯一性**：`advanceStage` 与 `ev_ghost_contact` 都必须检查 `evidence.includes()`，总数恒 3。
6. **跨月字段重置**：`heat/convertUsed/budgetUsed/fulfilledQuota/laborCount/pawnCount/sampleUsedThisMonth` 月初归零；`escrow` 在月底回流后清零；`stage` 只升不降。
7. **托防挂机**：每月最多 1 项托管生效，忠诚归零叛门，失误写纪事。
8. **自动巡检必须跑**：完成后截图确认新增页面与弹窗无英文 ID、无重叠、无破图。

---

## 附录 M 修订记录（v1.7 → v1.8）

| # | 修改时间 | v1.7 实现 | v1.8 改动 |
|---|---|---|---|
| 1 | 2026-11-25 | `act=monthToAct(month)`、`month>8` 强制终局 | 新增 `stages.ts` 与 `stage`，条件驱动、可暂缓、只升不降 |
| 2 | 2026-11-25 | 证据第 5/6/8 月硬编码 | `advanceStage` 按阶段发 E01/E02/E03，总数 3 |
| 3 | 2026-11-25 | 无主动听证 | `REQUEST_HEARING` 由玩家触发，证据≥2 可申请 |
| 4 | 2026-11-25 | 8 个月天时配置越界 | `getMonthConfig` 取模循环复用 |
| 5 | 2026-11-25 | 无自动化 | 新增 `trusteeship.ts` 三阶位托管 + 叛门事件 |
| 6 | 2026-11-25 | 风险仅月末判定 | 新增 `journey.ts` 途中事件逐日掷定 |
| 7 | 2026-11-25 | 议价窄/熟客单一/脏钱硬罚 | 议价扩面、`sampleLoyal`、`escrowTainted` |
| 8 | 2026-11-25 | 计划升 v1.05 | 因 v1.5–v1.8 均未开发，一次到位升 **v1.06** |
