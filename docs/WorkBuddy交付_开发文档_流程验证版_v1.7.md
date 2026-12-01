# 《散修灵坊录》流程验证版 — 开发文档 v1.7

| 项目 | 内容 |
|---|---|
| 文档版本 | **v1.7（完整基线版：时间制 + 经济节流 + 破产救济）** |
| 修改时间 | **2026-11-25**（本次新增破产救济 FR-23 标注此日期，见文末附录 K） |
| 对应需求 | `WorkBuddy交付_需求文档_流程验证版_v1.7.md` |
| 技术栈 | Vite + React + TypeScript + Electron + JSON + localStorage |
| 当前代码版本 | v1.03（v1.5/v1.6 未开发，本次一步到位升为 **v1.05**） |
| 状态 | **全部修改意见已确认，可进入开发** |
| 上游版本 | v1.6 / v1.5 开发文档（均未实现，规则继承） |

> 本文是 v1.7 **完整基线实现说明**：v1.5 的月份中文化、榜文扩容/补货、在途运单/30 天制/纪事，v1.6 的八条经济与人物机制，以及本次 FR-23 破产救济，全部给出数据结构、算法与落点。三步炼丹核心算法、契约溢价、势力阈值、证据与结局算法沿用 v1.4/v1.3，不重复。
> 与需求文档冲突时，以需求文档 v1.7 的 FR-00 ～ FR-23 为准。

---

## 1. 改动总览

| 层 | 改动 | 文件 |
|---|---|---|
| 数据 | 沿用 v1.6 全部 JSON；新增 `relief.json`；`initialState.json` 加 `debt`/`reliefUsed` | `src/data/*` |
| 类型 | 沿用 v1.6 全部类型；新增 `Debt`、`ReliefUsed`；`GameState` 追加两字段 | `src/types/game.ts` |
| 引擎 | v1.6 六个引擎模块全部新建；新增 `relief.ts`（四层救济 + 债务结算） | `src/engine/*` |
| 状态 | Action 加 `SCAVENGE`、`DO_LABOR`、`PAWN_ASSET`、`TAKE_LOAN`；月末插入债务结算 | `src/engine/state.ts` |
| UI | 坊市面板新增「救急」区与债务显示；月底弹窗新增还款结果行 | `src/components/MarketPanel.tsx`、`AuditModal.tsx` |
| 测试 | 自检/E2E/UI 巡检覆盖四层救济与债务 | `scripts/*` |
| 版本 | `version.json` 1.03 → 1.05；exe 与标题页同步 | `version.json`、`electron/main.cjs` |

---

## 2. 沿用 v1.6 的实现（完整清单，开发时一并落地）

> 以下为 v1.6 已定义的规则落点，本文只列摘要，详细代码见 `WorkBuddy交付_开发文档_流程验证版_v1.6.md`，与本文冲突处以 v1.7 需求为准。

### 2.1 沿用类型与数据
- `ContactsState` / `GardenPlot` / `RaidChoice`；`Contract.loyal?`、`Product.customName?`。
- `GameState` 字段：`heat`、`convertUsed`、`budgetUsed`、`fulfilledQuota`、`contacts`、`garden`、`codex`、`recipeNames`。
- JSON：`contacts.json`、`heat.json`、`codexRewards.json`；`herbs.json` 加 `growthDays/seedCost`；`contracts_template.json` 加 `rules.budgetBase/quotaBase/loyalRank/loyalMultiplier/overflowRate`；`events.json` 加 `ev_raid`/`ev_ghost_contact`。

### 2.2 沿用引擎模块
- `market.ts`：`buyerBudget`（关系倍率 + 40 门槛 +0.2）、`settleReward`（额度满仅记功绩、预算超额五折）、`resetMarket`。
- `heat.ts`：`addHeat`、`checkRaid`（≥70）、`resolveRaid`（打点/硬扛）。
- `codex.ts`：`grantCodex`（首炼一次性奖励）、`recipeKey`、`displayName`。
- `garden.ts`：`plant` / `harvest`（3 块地，跨月保留，用绝对天数记 `readyDay`）。
- `contacts.ts`：`addContact`、`haggle`（三档议价概率）。
- `alchemy.ts`：`resolveConflicts`（三组冲突化燥热）。
- `market.ts` 熟客接入：`makeContract(forceLoyal)`，每类恰好 1 份，酬劳 ×1.5、偏好词条 2 个。
- `state.ts` 的 `applyMerit`：`convertQuota` 上限，含 `merit_demon`；月底因果积压业障 +1/100（封顶 +5）。

### 2.3 沿用 UI 与弹窗队列
- 坊市面板、驿传页、药圃页签、人脉页签、丹方录、天条突袭弹窗、议价控件、命名输入框。
- 弹窗队列：**抵达（含议价）→ 天条突袭 → 月底结算**，逐个确认。

### 2.4 沿用 v1.5 时间制
- `day` 1–30；`spendDays` 统一处理行动耗时与 `day ≥30` 触发月底；在途运单 `shipments` 按 `elapsedDays/totalDays` 推进；`monthLog` 记录本月纪事。

---

## 3. v1.7 新增类型（`src/types/game.ts`）

```ts
/** 债务：向魔门借贷产生的还款义务 */
export interface Debt {
  amount: number;        // 应还香火，固定 60
  dueMonth: number;      // 到期月份（当前月 + 1）
  source: 'magicPatron'; // 债主，固定魔门掌柜
}

/** 破产救济频次计数（跨月/跨局持久化，按字段含义重置） */
export interface ReliefUsed {
  scavengeDay: number;   // 上次拾药渣的游戏内绝对天数（(month-1)*30 + day）
  laborCount: number;    // 本月已用苦力令次数，月初归零
  pawnCount: number;     // 本月已典当次数，月初归零
  loanCount: number;     // 整局已借贷次数，不归零
}
```

### 3.1 `GameState` 追加字段

```ts
export interface GameState {
  // ...v1.4 原有字段 + v1.5 的 day/shipments/monthLog + v1.6 的八组字段
  debt: Debt | null;          // null = 无债务
  reliefUsed: ReliefUsed;
}
```

### 3.2 新增 Action

```ts
| { type: 'SCAVENGE' }                                   // 拾药渣
| { type: 'DO_LABOR' }                                   // 苦力令
| { type: 'PAWN_ASSET'; kind: 'product' | 'herb'; id?: string } // 典当
| { type: 'TAKE_LOAN' }                                  // 魔门借贷
```

> `PAWN_ASSET` 的 `id` 可省略：省略时引擎按需求文档 6.2 的规则自动选（优先最低品质成品，否则数量最多的药材 3 份）。UI 传入时用于玩家手动指定，引擎需校验。

---

## 4. 新增数据 `src/data/relief.json`

```json
{
  "triggerClean": 30,
  "scavenge": {
    "oncePerDay": true,
    "lowTierHerbs": ["HERB_GANLUGEN", "HERB_YUNLING", "HERB_QINGSHUANGUO"],
    "inventoryCap": 3,
    "amount": [1, 2],
    "days": 1
  },
  "labor": {
    "perMonth": 3,
    "baseClean": 10,
    "rankBonus": 2,
    "rankCap": 16,
    "days": [1, 2]
  },
  "pawn": {
    "perMonth": 2,
    "cleanTrigger": 20,
    "rate": 0.6,
    "cap": 50,
    "herbCount": 3,
    "productValuePerQuality": 12
  },
  "loan": {
    "perRun": 2,
    "cleanTrigger": 10,
    "minRelation": 10,
    "gain": 50,
    "repay": 60,
    "heat": 15,
    "merit": -5,
    "karmaPerTwentyShort": 1,
    "karmaCap": 5
  }
}
```

> 低阶药材 ID 需与 `herbs.json` 实际 ID 对齐（开发时核对 `甘露根/云苓/青霜果` 三味），若 ID 不同以 `herbs.json` 为准修正本表。

### 4.1 `initialState.json` 追加

```json
{
  "version": "1.7",
  "debt": null,
  "reliefUsed": { "scavengeDay": 0, "laborCount": 0, "pawnCount": 0, "loanCount": 0 }
}
```

---

## 5. 救济引擎（`src/engine/relief.ts` 新增）

```ts
import type { GameState, Debt } from '../types/game';
import { RELIEF } from './data';
import { randInt, rng } from '../utils/rng';
import { addHeat } from './heat';
import { addMonthLog } from './time';
import { spendDays } from './time';   // v1.5 统一耗时函数

/** 绝对天数，用于拾药渣的每日一次判定 */
const absDay = (s: GameState) => (s.month - 1) * 30 + s.day;

/** 是否显示救急区 */
export function reliefVisible(s: GameState): boolean {
  return s.resources.clean < RELIEF.triggerClean;
}

/** 一：拾药渣 */
export function scavenge(s: GameState): boolean {
  if (!reliefVisible(s)) return false;
  if (s.reliefUsed.scavengeDay === absDay(s)) return false;
  const low = RELIEF.scavenge.lowTierHerbs;
  const stock = low.reduce((n, id) => n + (s.inventory[id] ?? 0), 0);
  if (stock >= RELIEF.scavenge.inventoryCap) return false;

  const n = randInt(RELIEF.scavenge.amount[0], RELIEF.scavenge.amount[1]);
  for (let i = 0; i < n; i++) {
    const id = low[Math.floor(rng() * low.length)];
    s.inventory[id] = (s.inventory[id] ?? 0) + 1;
  }
  s.reliefUsed.scavengeDay = absDay(s);
  spendDays(s, RELIEF.scavenge.days);
  addMonthLog(s, '救急·拾药渣', '坊市后巷', `得低阶药材 ${n} 份，耗 1 天`);
  return true;
}

/** 二：苦力令（不占榜文名额、不计功绩与额度） */
export function doLabor(s: GameState): boolean {
  if (!reliefVisible(s) || s.reliefUsed.laborCount >= RELIEF.labor.perMonth) return false;
  const pay = Math.min(
    RELIEF.labor.rankCap,
    RELIEF.labor.baseClean + (s.marketRank - 1) * RELIEF.labor.rankBonus
  );
  s.resources.clean += pay;
  s.reliefUsed.laborCount += 1;
  spendDays(s, randInt(RELIEF.labor.days[0], RELIEF.labor.days[1]));
  addMonthLog(s, '救急·苦力令', '坊市短工', `香火 +${pay}，功绩 0`);
  return true;
}

/** 三：典当法器（估值 × 折价率，封顶） */
export function pawnAsset(s: GameState, kind?: 'product' | 'herb', id?: string): boolean {
  if (!reliefVisible(s) || s.resources.clean >= RELIEF.pawn.cleanTrigger) return false;
  if (s.reliefUsed.pawnCount >= RELIEF.pawn.perMonth) return false;

  let value = 0;
  let detail = '';
  if (kind === 'herb' || (!kind && !s.products.length)) {
    const herbs = Object.keys(s.inventory).filter(h => (s.inventory[h] ?? 0) > 0);
    if (herbs.length < 1) return false;
    const top = herbs.sort((a, b) => s.inventory[b] - s.inventory[a])[0];
    const take = Math.min(RELIEF.pawn.herbCount, s.inventory[top]);
    value = getHerb(top).cost * 3 * take;   // 三份药材估值
    s.inventory[top] -= take;
    if (s.inventory[top] === 0) delete s.inventory[top];
    detail = `当 ${getHerb(top).name} ×${take}`;
  } else {
    const sorted = [...s.products].sort((a, b) => a.quality - b.quality);
    const p = id ? sorted.find(x => x.id === id) : sorted[0];
    if (!p) return false;
    value = p.quality * RELIEF.pawn.productValuePerQuality;  // 现有 ProductDef 无 price 字段，按品质估值
    s.products = s.products.filter(x => x !== p);
    detail = `当 ${displayName(p)}（${qualityName(p.quality)}）`;
  }
  const paid = Math.min(RELIEF.pawn.cap, Math.round(value * RELIEF.pawn.rate));
  s.resources.clean += paid;
  s.reliefUsed.pawnCount += 1;
  addMonthLog(s, '救急·典当', detail, `香火 +${paid}（封顶 ${RELIEF.pawn.cap}）`);
  return true;
}

/** 四：魔门借贷 */
export function takeLoan(s: GameState): boolean {
  if (s.resources.clean >= RELIEF.loan.cleanTrigger) return false;
  if (s.contacts.magicPatron < RELIEF.loan.minRelation) return false;
  if (s.debt || s.reliefUsed.loanCount >= RELIEF.loan.perRun) return false;

  s.resources.clean += RELIEF.loan.gain;
  s.resources.merit += RELIEF.loan.merit;      // -5
  addHeat(s, 'loanMagic', `向魔门借贷，天条热度 +${RELIEF.loan.heat}`);
  s.debt = {
    amount: RELIEF.loan.repay,
    dueMonth: s.month + 1,
    source: 'magicPatron'
  } as Debt;
  s.reliefUsed.loanCount += 1;
  addMonthLog(s, '救急·魔门借贷', `香火 +${RELIEF.loan.gain}`,
    `功德 ${RELIEF.loan.merit}，下月还 ${RELIEF.loan.repay}`);
  return true;
}

/** 月初重置计数（在 doAudit 末尾调用，与 heat/convertUsed 一起） */
export function resetRelief(s: GameState) {
  s.reliefUsed.laborCount = 0;
  s.reliefUsed.pawnCount = 0;
  // scavengeDay 不重置（绝对天数天然每日一次）；loanCount 整局不重置
}
```

### 5.1 `heat.json` 追加热度来源

```json
"delta": {
  "dispatchShort": 8, "fulfillSuccess": 3, "fulfillGhost": 8,
  "meritDemon": 10, "meritVirtue": -6, "fulfailShort": -3, "fulfillLong": -2,
  "loanMagic": 15
}
```

> `addHeat` 的 `key` 类型随之扩展；`loanMagic` 走统一随机序列以外的固定 +15，但**仍写入 monthLog**。

---

## 6. 债务结算（并入月底账期）

在 `doAudit` 中，**先于**天条突袭判定、`后于`跨月字段重置之前的位置插入：

```ts
function settleDebt(s: GameState) {
  if (!s.debt || s.debt.dueMonth !== s.month) return;
  const due = s.debt.amount;                 // 60
  if (s.resources.clean >= due) {
    s.resources.clean -= due;
    addMonthLog(s, '债务', '魔门掌柜上门', `还 ${due} 香火，债务结清`);
    s.debt = null;
  } else {
    const short = due - s.resources.clean;
    s.resources.clean = 0;
    const karma = Math.min(
      RELIEF.loan.karmaCap,
      Math.ceil(short / 20) * RELIEF.loan.karmaPerTwentyShort
    );
    s.resources.karma += karma;
    addMonthLog(s, '债务', '魔门掌柜上门',
      `香火不足，欠 ${short}，业障 +${karma}（封顶 ${RELIEF.loan.karmaCap}）`);
    s.debt = null;   // 逾期一次后债务结清，不滚雪球
  }
}
```

**月底调用顺序（严格）**：

```ts
// time.ts / state.ts 的 monthEnd 分支
settleDebt(state);          // ① 债务结算（v1.7 新增，弹窗可见）
const raid = checkRaid(state);
if (raid) state.flags.pendingRaid = raid;   // ② 天条突袭
state.flags.pendingAudit = true;            // ③ 月底结算
addMonthLog(state, '账期', `第${monthLabel(state.month)}账期`, '本月结束');
```

> 债务结算**不发独立弹窗**，结果写入月底结算弹窗「本月流水」与「本月纪事」两处。若玩家在债务到期当月再次借贷（`dueMonth` 已是未来），旧债与新债不会并存（引擎限制 `s.debt` 只能有一笔）。

---

## 7. UI 落点

| 组件 | 改动 |
|---|---|
| `MarketPanel` | 底部新增「救急」区：`clean < 30` 时显示四层阶梯卡片；每张卡显示条件、收益、代价、剩余次数；不满足时按钮置灰并写明原因（如「低阶药材已有 3 份」「本月苦力已满」）。有债务时在面板顶部显示「欠魔门 60 香火，第X月到期」。 |
| `AuditModal` | 「本月流水」新增「救急所得」「债务结算」两行；「本月纪事」自动包含救济与还款记录。 |
| `HerbShop` | 拾药渣所得的低阶药材按正常库存显示，不新增特殊标记（救济只补资源）。 |
| 顶栏 | 无需新增角标；缺钱玩家靠坊市面板入口自行查看。 |

**严禁出现**：`M1`–`M8`、`SH_\d`、`CT_3_sect_1`、`paper/hire/beast`、`sectElder`、`magicPatron`、`scavengeDay`、`reliefUsed`、`debt.dueMonth`、裸 `day:12`。全部转中文显示（如「欠魔门 60 香火 · 第三月到期」）。

---

## 8. 状态机与交互约束

### 8.1 救急区状态

```
隐藏(clean≥30) ──clean<30──> 显示
  显示 ──任一救济成功──> 仍显示（直到 clean≥30）
  显示 ──花费后 clean≥30──> 隐藏
```

- 每次救济后立即 `saveGame`（与现有行动一致），防止刷新后计数丢失。
- `spendDays` 若触发 `day ≥30`，月底结算照常弹出，救济结果已进入 `monthLog`。

### 8.2 与既有弹窗队列的关系

- 救济是**主动行为**，玩家点按钮即结算，**不进入**「抵达 → 突袭 → 月底」队列。
- 若玩家在 `day=29` 借贷，`day` 不推进（借贷不耗天），当月账期正常触发债务判定（但 `dueMonth = month+1`，故当月不催）。

### 8.3 防刷校验（引擎内强制，不信任 UI）

```ts
// 所有救济入口都必须先过统一守卫
function canRelief(s: GameState, kind: 'scavenge'|'labor'|'pawn'|'loan'): boolean {
  if (!reliefVisible(s)) return false;
  switch (kind) {
    case 'scavenge': return s.reliefUsed.scavengeDay !== absDay(s)
                       && lowTierStock(s) < RELIEF.scavenge.inventoryCap;
    case 'labor':    return s.reliefUsed.laborCount < RELIEF.labor.perMonth;
    case 'pawn':     return s.resources.clean < RELIEF.pawn.cleanTrigger
                       && s.reliefUsed.pawnCount < RELIEF.pawn.perMonth;
    case 'loan':     return s.resources.clean < RELIEF.loan.cleanTrigger
                       && s.contacts.magicPatron >= RELIEF.loan.minRelation
                       && !s.debt && s.reliefUsed.loanCount < RELIEF.loan.perRun;
  }
}
```

---

## 9. 存档迁移（v1.03 → v1.7）

在现有 `migrate` 末尾追加：

```ts
// v1.6 → v1.7
if (next.debt === undefined) next.debt = null;
if (!next.reliefUsed || typeof next.reliefUsed !== 'object') {
  next.reliefUsed = { scavengeDay: 0, laborCount: 0, pawnCount: 0, loanCount: 0 };
} else {
  next.reliefUsed.scavengeDay = Number(next.reliefUsed.scavengeDay) || 0;
  next.reliefUsed.laborCount = Number(next.reliefUsed.laborCount) || 0;
  next.reliefUsed.pawnCount = Number(next.reliefUsed.pawnCount) || 0;
  next.reliefUsed.loanCount = Number(next.reliefUsed.loanCount) || 0;
}
if (next.debt && typeof next.debt.dueMonth !== 'number') next.debt = null;
next.version = '1.7';
```

> 迁移必须在 `seedFrom(...)` **之前**执行。`version.json` 升 `1.05`，`electron/main.cjs` 窗口标题升 `散修灵坊录 · 流程验证版 v1.05`，`index.html` 标题页显示 `V1.05 / © ZS`。

---

## 10. 完整开发任务拆解（确认后按此顺序执行）

| 阶段 | 任务 | 验收 |
|---|---|---|
| P0 | v1.5 数据层与类型（月份/榜文/运单/时间） | `tsc --noEmit` 通过 |
| P1 | v1.5 月份中文化与榜文扩容补货 | UI 无 `M1`–`M8`，可接 ≥3 |
| P2 | v1.5 时间引擎与在途、抵达/异常、月底纪事 | 30 天制、纪事逐条可见 |
| P3 | v1.6 数据层 + 类型（`contacts/heat/codexRewards/relief` 等） | JSON 全可解析 |
| P4 | `market.ts`：预算/额度/熟客 | 自检断言五折、满额、×1.5 |
| P5 | `applyMerit` 转化额度 + 因果积压业障 | 自检断言含魔门快渠 |
| P6 | `heat.ts` + 突袭弹窗 + 热度纪事 | E2E 覆盖两种选项 |
| P7 | `codex.ts` + 命名 + 词条冲突 | 首炼只发一次、冲突化燥热 |
| P8 | `garden.ts` + 药圃 UI | 成熟日、+2、跨月保留 |
| P9 | `contacts.ts` + 人脉页 + 议价 + E02 路径 | 证据唯一性 |
| P10 | **`relief.ts` 四层救济 + 债务结算** | 自检断言各频次、封顶、逾期业障 |
| P11 | UI 总装：坊市救急区、驿传、丹方录、各弹窗 | UI 巡检无英文 ID、无重叠 |
| P12 | 读档迁移 + 版本升 1.05 | 旧存档可读，新字段齐全 |
| P13 | 自检 + E2E + UI 巡检 + 修复；构建打包 | 全部 PASS，`LingFang_v1.05.exe` 可运行 |

---

## 11. 测试脚本更新点

| 脚本 | 断言 |
|---|---|
| `scripts/selfcheck.mjs` | v1.6 全部断言保留；新增：①`reliefVisible` 阈值；②拾药渣每日一次与库存门槛；③苦力令酬劳公式与次数；④典当折价封顶与优先最低品质；⑤借贷 +50/热度+15/功德-5/生成债务；⑥`dueMonth` 到期还款与不足时业障封顶；⑦救济不产生功绩/功德/关系 |
| `scripts/e2e.cjs` | 全 8 月流程；新增破产场景：把 `clean` 打到 <10 → 拾药渣 → 苦力令 → 借贷 → 下月债务结算 → 纪事可见；旧 v1.03 存档迁移出 `debt/reliefUsed` |
| `scripts/ui-audit.mjs` | 新增页面/控件：坊市救急区四张卡、债务提示、月底流水两行；英文检测加 `\bscavengeDay\b|\breliefUsed\b|\bdueMonth\b|\bdebt\b` |

---

## 12. 风险与约束

1. **不改未提及系统**：v1.4 炼丹数值、契约溢价、势力阈值、证据总数与四结局条件保持原样；借贷只改变达标难度。
2. **随机一致性**：补货、耗时、在途天数、预掷、议价、拾药渣药材种类全部走 `rng.ts`；`seedFrom` 在读档迁移之后调用。
3. **救济不破坏验收**：15 份榜文与可接 ≥3 不变；苦力令不占名额。
4. **弹窗队列**：抵达 → 天条突袭 → 月底结算；救济不入队；债务结果并入月底弹窗。
5. **债务不滚雪球**：逾期一次后 `debt = null`，业障封顶 +5，避免复利把玩家彻底锁死。
6. **跨月字段重置**：`heat/convertUsed/budgetUsed/fulfilledQuota/laborCount/pawnCount` 月初归零；`scavengeDay` 用绝对天数、`loanCount` 整局保留、药田 `readyDay` 不归零。
7. **命名只改显示**：`productId`、契约匹配、图鉴键都不读 `customName`。
8. **自动巡检必须跑**：完成后截图确认新增页面与弹窗无英文 ID、无重叠、无破图。

---

## 附录 K 修订记录（v1.6 → v1.7）

| # | 修改时间 | v1.6 实现 | v1.7 改动 |
|---|---|---|---|
| 1 | 2026-11-25 | 香火来源只有转换与卖药渣 | 新增 `relief.ts`：拾药渣/苦力令/典当/借贷四层，各带频次上限 |
| 2 | 2026-11-25 | 无债务 | 新增 `Debt` 类型、`settleDebt`、下月还款与逾期业障封顶 |
| 3 | 2026-11-25 | 无救济计数 | 新增 `ReliefUsed`，引擎守卫 `canRelief` 强制校验，不信任 UI |
| 4 | 2026-11-25 | 借贷不影响天条 | `heat.json.delta.loanMagic = 15`，借贷推高热度并降功德 |
| 5 | 2026-11-25 | v1.5/v1.6 规则分散在多份文档 | 本文合并为 v1.7 完整基线，状态改为「已确认，可开发」 |
| 6 | 2026-11-25 | 计划升 v1.05（v1.6 口径） | 沿用 v1.05，exe `LingFang_v1.05.exe`，标题页 V1.05 / © ZS |
