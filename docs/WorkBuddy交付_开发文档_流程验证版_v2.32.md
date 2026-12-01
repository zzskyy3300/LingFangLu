# 《散修灵坊录》v2.32 开发文档 —— 一次性全量补做 v2.26 欠账（落地施工图）

> 日期：2026-12-01
> 对应需求：`docs/WorkBuddy交付_需求文档_流程验证版_v2.32.md`（26 条 V32-01~26，用户已确认方案 C 一版全补）
> 基线：`release/LingFang_v2.31`（源码 `D:\zs\WINproject\LinFangLu`，`version.json = 2.31`，git HEAD `d896501`）
> 施工图：`docs/WorkBuddy交付_开发文档_流程验证版_v2.26.md`（2475 行，A1~A13 已定稿）
> 复核依据：`docs/v2.26_需求完成度复核报告.md`
> 状态：**待确认后开发。本文只写开发方案，代码与编译产物未动。**

---

## 〇、本文怎么用（与 v2.26 施工图的关系）

v2.26 开发文档已经是**完整、可直接照抄的代码施工图**（配置、类型、引擎、UI、脚本、A1~A13 处理结果全齐）。本版不重画施工图，只做三件事：

1. **订正基线**：v2.26 施工图行号基于 v2.25，本文全部改成 **v2.31 实核行号**（见附录 B），落点以符号名为准。
2. **写清差异**：版本号 `2.25→2.26` 改为 `2.31→2.32`；断言编号 `CR-xx` 改为 `V32-xx`；新增三处基线修复（§二）、contacts 四处同扩 20 键（§2.3）、git 收编（§九）。
3. **锁定执行顺序**：一版全补必须按 §八 五阶段推进，每阶段跑一次自检，不能跳步。

> **阅读约定**：凡本文只给"改动要点 + 落点"而未展开完整代码条的条目，**照抄 v2.26 开发文档对应章节**（附录 A 给出 V32↔V26 章节映射），数值一字不改。本文展开的代码片段均为 v2.31 实核后的最终形态。
>
> **唯一例外（用户 2026-12-01 调整）**：V32-02 的发货天数与封顶改为「近最低 3 天起、远 6~8 天、意外封顶 12 天」。v2.26 开发文档 §1.3/§2.7/§2.8 里的 `5-6/9-10`、`max(4,…)`、`MAX_SHIPMENT_DAYS=20`、"二十日"**一律不照抄**，以本文 §3.3 为准；`factionDistance` 系数 `sect 0.9 / guild 1.0 / ghost 1.2` 不变。

---

## 一、文件改动总览（按 V32 编号）

| 阶段 | 文件 | 改动摘要 | V32 条目 |
|---|---|---|---|
| 0 | `scripts/selfcheck.mjs:438` | 断言 `MAX_SHIPMENT_DAYS===10` → `===12`，描述前缀 `CR-07` → `V32-02` | §二.1 |
| 0 | `src/engine/state.ts` / `contracts.ts` | 两处落点口径写死（本文 §二.2），照 v2.31 实际位置改 | §二.2 |
| 0 | `src/data/contacts.json`、`src/types/game.ts`、`src/data/initialState.json`、`src/engine/npcStatus.ts`、`src/engine/assetNames.ts` | contacts 四处同扩 20 键 | §二.3 / V32-21 |
| 1 | `src/data/heatRules.json` | `highConvertRatio 0.8→0.7`；新增三级表、rank/声望倍率、`factionDistance`、`journeyHeatBonus` | V32-01/02/04/05 |
| 1 | `src/types/game.ts` | `HeatRules` 增 6 字段；`Contract` 增 `clientId/allowResidue`；`OfficeState` 增 `impeachedUntilMonth` | V32-01/05/21/24/11 |
| 1 | `src/data/shipments.json` | 三运力天数改 4-5/7-8、3-4/6-7、3/6 | V32-02 |
| 1 | `src/engine/state.ts` | `getWellLevel()`/`totalMultiplier()` 导出；`convertQuota`/`applyMerit`/`doAudit`/`BUILD_WISHING_WELL`/`migrate` 改写 | V32-01/04/05 |
| 1 | `src/engine/contracts.ts` | `dispatch()` 买家远近系数；`MAX_SHIPMENT_DAYS` 封顶 | V32-02 |
| 1 | `src/engine/journey.ts` / `events.ts` / `time.ts` | 常量 10→12；events.delay 补封顶；"十二日"文案 | V32-02 |
| 1 | `src/components/MeritHall.tsx` | 删本地倍率副本；许愿池 Lv0~3 UI | V32-04/05 |
| 1 | `src/components/NewModals.tsx` | 天数文案同源 + 买家系数提示 | V32-02 |
| 2 | `src/engine/time.ts:45 costOf()` | 10 类活动 `randInt(1,2)` → `1`；`APPLY_RECIPE` autoBuy→1 | V32-25 |
| 2 | `src/data/journeyEvents.json` / `relief.json` | 绕路 +2→+1；`labor.days=[1,1]` | V32-25 |
| 2 | `src/engine/contracts.ts` | 新增 `acceptedLimit()`/`heldLimit()`；导出共用 | V32-26 |
| 2 | `src/engine/state.ts:1003` `ACCEPT_CONTRACT` | 双条件判定（待发 + 在册），删字面量 3 | V32-26 |
| 2 | `src/components/ContractBoard.tsx` | 同源文案「待发/在途/在册」；按钮「待发已满」 | V32-26 |
| 3 | `src/data/clients.json`（**新增**）、`contracts_template.json` | 18 客户档案；`budgetTopQuality` 显式配置 | V32-21/22 |
| 3 | `src/engine/data.ts` / `contracts.ts` | 导入客户表；`makeContract()` 客户化；`canFulfill()` 残丹；`batchFactor`/`quantityCap` 导出 | V32-21/22/24 |
| 3 | `src/engine/market.ts` | `buyerBudget()` 按势力吞吐量；`settleReward()` 次数渐进折扣 | V32-22 / V32-09 |
| 3 | `src/engine/assetNames.ts` + `public/assets/**/contact_05~20.png` | 头像 20 键一对一 | V32-21 |
| 4 | `src/engine/contracts.ts` | `qualityPremiumRate()` + `estimateReward()` 加法叠加；`arrive()` 托管不涨交情 + 批量结算真修复 | V32-08/23/24 |
| 4 | `src/engine/trusteeship.ts` / `economy.ts` / `balance.json` | 产能参数化、失误率分层、分成；删 salary 双扣 | V32-07 |
| 4 | `src/engine/office.ts` / `office.json` / `OfficePage.tsx` | 保证金、声望线、弹劾冷却 | V32-11 |
| 4 | `src/engine/season.ts` / `heat.ts` / `journey.ts` | 季节权重接线；heatBonus 读 heatRules | V32-10 |
| 4 | `src/data/assistant.json` | 相冲调侃、买家播报、超额提示、月末总结文案 | V32-06/09/19/24 |
| 5 | `GlobalInfoBar.tsx` / `AlchemyTable.tsx` / `AlchemyResultModal.tsx` / `AssistantBoy.tsx` / `WorkshopView.tsx` / `CourierPage.tsx` / `ShipmentDock.tsx` / `EventModal.tsx` / `AuditModal.tsx` / `SettingsPage.tsx` / `global.css` | 七类动效统一开关、文字保留、巡检兼容 | V32-13~20 |
| 5 | `src/engine/eventVisuals.ts`（**新增**） | `eventVisualOf()` 场景映射 | V32-18 |
| 全 | `scripts/selfcheck.mjs` / `e2e.cjs` / `ui-audit.mjs` | 四批断言合并、V32 编号、版本 2.31→2.32 | V32-03/12/20/24 |
| 全 | `version.json`、`package.json`、`src/data/initialState.json`、`src/engine/state.ts:462` | 版本 2.31 → 2.32（标题页由 vite 读 version.json 自动跟随） | §九 |

---

## 二、三处基线修复（阶段 0，先做）

> 复核报告 §4.2 点名三处，实核**三处均未修**。这三处不先落地，后续自检必然红或埋隐性 bug。

### 2.1 自检断言 10 → 12

`scripts/selfcheck.mjs:438` 现状：

```js
ok(E.MAX_SHIPMENT_DAYS === 10, 'CR-07：运单硬上限常量为 10 天');
```

改为：

```js
ok(E.MAX_SHIPMENT_DAYS === 12, 'V32-02：运单硬上限常量为 12 天');
```

- 描述前缀 `CR-07` → `V32-02`，与 v2.31 的 `CR-53+` 断言族隔离。
- **禁止**只改常量不改断言，也禁止注释屏蔽旧断言；常量改动在阶段 1（V32-02），本阶段先改断言文本，阶段 1 改常量后即转绿。

### 2.2 两处落点写死（照 v2.31 实核，不照抄 v2.26 的错误路径）

| 条目 | v2.26 原文写法 | **本版落点（v2.31 实核）** |
|---|---|---|
| 活动耗时 | `state.ts` | **`src/engine/time.ts:45 costOf()`**（`state.ts` 只调用，不改） |
| 逾期到达 | `state.ts` | **`src/engine/contracts.ts:436 arrive()`** |

- `V32-25` 只改 `time.ts:45`；`V32-24` 只改 `contracts.ts:436`。
- 若照 v2.26 去 `state.ts` 找 `costOf`/`arrive`，会找不到符号而误判"已实现"。

### 2.3 contacts 四处同扩 20 键

本版一版全补，**不再推迟**。四处缺一不可：

| # | 文件 | 现状（v2.31） | 目标 |
|---|---|---|---|
| 1 | `src/data/contacts.json` | 4 条 | 20 条（复用 `sectElder`/`magicPatron`，新增 16 键，A9） |
| 2 | `src/types/game.ts` | `ContactKey` 4 键 | 20 键 |
| 3 | `src/data/initialState.json` | `contacts`/`npcStatus` 各 4 组 | 各 20 组（`contacts.<id>=10`、`npcStatus.<id>=[]`） |
| 4 | `src/engine/npcStatus.ts:5` `CONTACT_KEYS`、`:12` 初始化对象、`src/engine/assetNames.ts` `CONTACT_IDS` | 4 键/4 图 | 20 键/20 图一对一 |

- 图：`public/assets/final/`、`public/assets/placeholder/` 各补 `contact_05.png`~`contact_20.png`（96×120 RGBA，已生成入仓，A11）。
- 只改其中几处 → 新客户 NPC 状态走 `undefined`，或头像全部兜底到 `contact_01`。
- 接线后资源审计「待接线」应从 19 降到 **3**（仅剩 `portrait_npc_*`）。

> 阶段 0 完成后跑一次 `npm run selfcheck`：断言 438 因常量仍 10 会红（**预期**），其余全绿；记录该红条为阶段 1 的验收目标。

---

## 三、阶段 1 · 附件 A 经济底座（V32-01~05）

> 本阶段全部代码见 v2.26 开发文档 §1.1/1.2/1.3/1.4b、§2.1~2.8、§3.1/3.2。下列为 v2.31 实核后的关键片段与差异。

### 3.1 `heatRules.json` 与类型（V32-01/02/04/05）

照抄 v2.26 开发文档 §1.1 与 §1.2，新增字段清单：

```jsonc
{
  "highConvertRatio": 0.7,                                   // 0.8 → 0.7
  "wishingWellLevelCosts": [0, 300, 500, 700],               // 新增
  "wishingWellLevelQuota": [0, 500, 1000, 1500],             // 新增
  "wishingWellLevelMultipliers": [1, 2, 4, 6],               // 新增
  "meritRankBonusPerRank": 0.1,                              // 新增
  "meritReputationBonusPer50": 0.1,                          // 新增
  "factionDistance": { "sect": 0.9, "guild": 1.0, "ghost": 1.2 }, // 新增
  "journeyHeatBonus": 10                                     // 新增（供 journey.ts 读，删 journeyEvents.json 的 heatBonus）
}
```

- 旧三字段 `wishingWellCost/QuotaBonus/Multiplier` **保留**（值 = Lv1），仅兼容读取。
- `HeatRules` 接口同步追加 6 字段（v2.26 §1.2）。`flags` 为宽松 Record，`wishingWellLevel` 无需改类型。

### 3.2 `state.ts` 四处引擎改写（V32-01/04/05）

**① 新增 `getWellLevel()`**（放在 `convertQuota()` 之前，v2.26 §2.1 原文照抄）：

```ts
export function getWellLevel(state: GameState): 0 | 1 | 2 | 3 {
  const raw = Number((state.flags as Record<string, unknown>).wishingWellLevel);
  if (Number.isInteger(raw) && raw >= 0 && raw <= 3) return raw as 0 | 1 | 2 | 3;
  return state.flags.wishingWellBuilt === true ? 1 : 0;
}
```

**② 替换 `convertQuota()`（v2.31 现为 564 行三段式）**：

```ts
export function convertQuota(state: GameState): number {
  const wellQuota = HEAT_CONFIG.wishingWellLevelQuota[getWellLevel(state)] ?? 0;
  const rankPart = (state.marketRank - 1) * 200;
  const repPart = Math.floor(Math.max(0, state.reputation) / 10) * 50;
  const meritPart = Math.floor(state.resources.merit / HEAT_CONFIG.convertQuotaPerMerit);
  return HEAT_CONFIG.convertQuotaBase + wellQuota + rankPart + repPart + meritPart;
}
```

> 算例：rank2/声望50/功德30/Lv0 = 500+0+200+250+6 = **956**；rank4/声望100/功德150/Lv3 = 500+1500+600+500+30 = **3130**。

**③ 白名单扩四项 + `totalMultiplier()`**（v2.31 现为 571 行三项）：

```ts
const WISHING_WELL_BOOST_IDS = new Set([
  'merit_porridge', 'merit_bridge', 'merit_shrine', 'merit_demon'
]);

export function totalMultiplier(state: GameState, id: string): number {
  if (!WISHING_WELL_BOOST_IDS.has(id)) return 1;
  const level = getWellLevel(state);
  if (level < 1) return 1;
  const well = HEAT_CONFIG.wishingWellLevelMultipliers[level] ?? 1;
  const rankPart = (state.marketRank - 1) * HEAT_CONFIG.meritRankBonusPerRank;
  const repPart = Math.floor(Math.max(0, state.reputation) / 50) * HEAT_CONFIG.meritReputationBonusPer50;
  return well * (1 + rankPart + repPart);
}
```

**④ `applyMerit()`（v2.31 现为 577 行）**：把 `boosted ? wishingWellMultiplier : 1` 换成 `totalMultiplier(state, def.id)`；`taintedCost` 与 `cleanGain` 统一 `Math.round`；魔门 ×1.2 在最后一步一次乘（v2.26 §2.3 原文照抄）。**`def.meritGain`/`karmaGain`/`factionDelta`/散修盟 +8 交情不乘倍率**，`cost=isAbsolve?…:taintedCost` 不变。

**⑤ `doAudit()`（v2.31 现为 697–706 行）**：删 `else { highConvertStreak = 0; }`，改累计语义：

```ts
const quotaForAudit = convertQuota(state);
if (state.convertUsed >= Math.ceil(quotaForAudit * HEAT_CONFIG.highConvertRatio)) {
  const prev = Number(state.flags.highConvertStreak ?? 0) || 0;
  state.flags.highConvertStreak = Math.min(prev + 1, HEAT_CONFIG.highConvertMonths);
  if (Number(state.flags.highConvertStreak) >= HEAT_CONFIG.highConvertMonths) {
    state.flags.canBuildWishingWell = true;
  }
}
```

> 判定在月初 `convertUsed = 0` **之前**，顺序不动；每次按当月额度独立比较。

**⑥ `BUILD_WISHING_WELL`（v2.31 现为 1181–1189 行）**：整段替换为 v2.26 §2.5 原文。**关键**：新代码必须同时清 `highConvertStreak` 与 `canBuildWishingWell`——v2.31 现状只置 `wishingWellBuilt`，不清两标志，可绕过"累计 2 个月"连升。

**⑦ `migrate()`**：按字段检测写 `wishingWellLevel`（`wishingWellBuilt===true` 且无 level → 1），`next.version='2.32'`。**禁止 `parseFloat(version)` 比较**——"2.31" > "2.9" 会误判。

### 3.3 发货时间 + 封顶（V32-02）

> 本节全部数值为 2026-12-01 用户调整后的口径，**不照抄** v2.26 开发文档对应章节。

- `shipments.json`：paper `[4,5]/[7,8]`、hire `[3,4]/[6,7]`、beast `[3,3]/[6,6]`（近路 3~5、远路 6~8，档位差为纸人最慢 / 雇佣中速 / 灵兽最快）。
- `contracts.ts:361 dispatch()`：按 v2.26 §2.7 加 `factionDistance` 系数，`days = Math.max(3, Math.round(base*factor))`，批量取第一份契约势力（与 `computeRate` 同口径）。**不设远路 6 天保底**（宗门 ×0.9 后远路最低 `round(6×0.9)=5` 天已确认接受）。
  - 日常上限 `round(8×1.2)=10` 天（鬼市 × 纸人远路）；下限 `max(3, round(3×0.9))=3` 天（宗门 × 灵兽近路）。乘系数后实际 3~10 天。
- `time.ts:43` `MAX_SHIPMENT_DAYS = 12`；`journey.ts:44` 逻辑不动、文案改"十二日"。
- `events.ts:123-126`：顶部补 `import { MAX_SHIPMENT_DAYS } from './time';`（v2.31 该文件**未导入**），`effects.delay` 补 `Math.min(before+delay, MAX_SHIPMENT_DAYS)`（封顶 12，v2.26 §2.8 原文照抄但常量取本版值）。
- `NewModals.tsx` 约 242–244 行：天数文案由 `getShipmentMethod()` 动态生成，加一行「买家远近会影响实际天数：宗门 ×0.9 / 商会 ×1.0 / 鬼市 ×1.2」。

### 3.4 三脚本断言（V32-03）

照抄 v2.26 开发文档 §4.1/4.2/4.3，编号前缀换 `V32-`：

- `selfcheck.mjs`：额度 rank/声望/许愿池各档、门槛累计可中断、倍率四项白名单、天数基准（`daysShort[0]>=3`、`daysLong` 6~8）、买家系数（sect<guild<ghost、`days>=3` 且最大 10）、`MAX_SHIPMENT_DAYS===12`（含 events.delay）。
- `e2e.cjs`：单次转化、许愿池逐级升级（费用与倍率）、发货天数落区间；**门槛可达性实测**——Lv3 满配门槛 `ceil(3130×0.7)=2191` 因果/月（约 2 个鬼市大单 1071×2）须可达，不可达则回退调整门槛或系数（需求 §十 #7 兜底）。
- `ui-audit.mjs`：弹窗天数与 JSON 一致、系数提示可见、许愿池等级与按钮文案可见；沿用 v2.31 英文 ID 检测规则。

### 3.5 UI（V32-04/05）

`MeritHall.tsx`：删本地倍率副本，改读 `totalMultiplier()`；顶部按 Lv0~3 显示说明；按钮 Lv0「修建（300）」/Lv1「升至 Lv2（500）」/Lv2「升至 Lv3（700）」/Lv3「已满级」禁用；disabled = `!canBuildWishingWell || level>=3 || 香火不足`。照抄 v2.26 开发文档 §3.1。

> **阶段 1 门禁**：`npx tsc --noEmit && node scripts/selfcheck.mjs` 全绿（含断言 438 转绿）；额度五档算例 500/956/1820/2430/3130 与倍率五档 ×1/×2.4/×5.6/×9/×10.2 逐条打印通过。

---

## 四、阶段 2 · 活动耗时与接单上限（V32-25 / V32-26）

> 先于客户扩编：18 客户必须等 `acceptedLimit()` 到位才不堵榜文墙（需求 §七）。

### 4.1 活动耗时恒 1 天（V32-25）

`time.ts:45 costOf()`（v2.31 实核：10 类为 `randInt(1,2)`，`APPLY_RECIPE` 为 `action.autoBuy ? randInt(1,2):0`）：

```ts
    case 'CRAFT': case 'DO_MERIT': case 'PROMOTE_DISCIPLE': case 'DISPATCH':
    case 'SELL_DREGS': case 'SCAVENGE': case 'DO_LABOR': case 'PAWN_ASSET':
    case 'NAME_RECIPE': case 'SAMPLE_LOYAL':
      return 1;                              // v2.32 V32-25：原 randInt(1,2)
    case 'APPLY_RECIPE':
      return action.autoBuy ? 1 : 0;         // v2.32 V32-25
```

- 删 `time.ts` 顶部 `import { randInt }`（改后死引用）。
- `journeyEvents.json`：`ev_bandit.detour.days 2→1`，文案「绕路（多耗 1 天）」。
- `relief.json`：`labor.days [1,2]→[1,1]`（死配置对齐，**不要**接进 `DO_LABOR`，否则双份天数来源）。
- **不改**：静修 1~10 天、运单在途 3~10 天（意外封顶 12）、0 天操作（A10）。

### 4.2 接单上限（V32-26）

`contracts.ts` 新增导出（`isContractInTransit` 已在此文件）：

```ts
export function acceptedLimit(state: GameState): number {
  return Math.min(6, 2 + state.marketRank);
}
export function heldLimit(state: GameState): number {
  return acceptedLimit(state) + 3;
}
```

`state.ts:1003 ACCEPT_CONTRACT`（v2.31 现为 `acceptedCount >= 3` 硬编码）改：

```ts
const pending = next.contracts.filter(
  c => c.status === 'accepted' && !isContractInTransit(next, c.id)).length;
const held = next.contracts.filter(c => c.status === 'accepted').length;
if (pending >= acceptedLimit(next) || held >= heldLimit(next)) return state;
```

**两句都要**，缺一则会无限囤单或照样堵死。`state.ts` 顶部 import 补 `acceptedLimit`/`heldLimit`/`isContractInTransit`。

`ContractBoard.tsx`（v2.31 现 26/42/97 行有字面量 3）：文案改 `待发 {pending}/{limit} · 在途 {inTransit} · 在册 {held}/{limit+3}`；按钮「待发已满」/「在途过多」；删所有字面量 3。`refillContracts` 的 `acceptedCount<2` 不动（补货频率，另一变量）。

> **阶段 2 门禁**：10 类活动耗时断言恒 1；`acceptedLimit()` 3/4/5/6、在途不占待发、在册封顶 limit+3；e2e 远路在途 3 单时仍可接新单。

---

## 五、阶段 3 · 附件 D 买家系统（V32-21~24）

> 照抄 v2.26 开发文档 §1.7/1.8/1.10、§2.9/2.11/2.14、§3.3。关键差异：contacts 已在阶段 0 扩完，本阶段只补客户档案与预算公式。

### 5.1 客户档案与榜文（V32-21）

- `clients.json` 新增 18 条（每势力 6），字段 `id/name/shortName/faction/contactId/unlockStage/minQuality/dueRange/preferredEffects/allowResidue/allowOddOnly/karmaGain/titleTemplate`；**不写 `budgetBase`/`budgetGrowth`**。
- 逐条档案见 v2.26 需求 CR-22 表。玄真 `contactId:'sectElder'`、夜娘 `contactId:'magicPatron'`（A9 复用）；原 4 键联系人全保留。
- `makeContract()` 按 `stage>=unlockStage` 筛人随机选，客户参数覆盖势力模板（minQuality/交期/偏好/karmaGain/allowResidue/allowOddOnly/clientId/title），旧契约无 `clientId` 回退 `tpl.title`、结算用 `NPC_OF[f]` 兜底。
- 阶段解锁 6/12/15/18；**不改 `requiredRank` 与可接门槛**。
- 头像 20 键一对一（`contact_05~20`），不得以按势力轮换 4 张代替（A11）。

### 5.2 预算公式（V32-22）

`contracts_template.json.rules` 增 `budgetTopQuality: { sect:5, guild:4, ghost:4 }`（**显式配置，不从 CLIENTS 推导**——A1：推导会得 6/6/6，与封顶算例全冲突）。

`market.ts buyerBudget()` 整段替换（v2.26 §2.11 原文照抄），`batchFactor`/`quantityCap` 必须从 `contracts.ts` 导出共用，禁止预算侧另写。`budgetBase` 保留但不再参与预算。

算例：单笔封顶 sect 602 / guild 1040 / ghost 1687；预算池五档 602/1040/1687 → 1204/2080/3374 → 1806/3120/5061 → 2408/4160/6748 → **3010/5200/8435**（rank5 封顶 5 单）。**客户人数变化不影响预算**；原"2.5 倍收益断言"作废。

### 5.3 批量真修复与交情（V32-23/24）

- `contracts.ts:436 arrive()`：`applyFaction(...)` 包进 `if (!shipment.trusteed)`（亲手涨 +5、托管不涨），散修盟救场分支同改；逾期 -5 仍执行。
- **A2 真修复**：`arrive()` 循环内第 506 行 `return` 导致第二份起从未结算——改为收集全部结果、循环结束后统一返回，运单只移除一次（v2.26 §2.13(b) 原文照抄）。e2e 用 2 份以上契约实测 `paid` 为之和、两份 `status` 均 `done`。
- `canFulfill()`：`p.isResidue && !ct.allowResidue → false`（仅孙牙人可交残丹）。
- 无名客 `allowOddOnly=true`：**不扩大 `ODD_RECIPES` 池、不改 `productWeights.odd`**，断言改"奇方池条目数不变、全品类可覆盖"（A6）。
- 业障 `karmaGain` 下沉到客户（5 位鬼市客户各自值，不再恒 +15）。
- `CourierPage.tsx`/`InventoryPanel.tsx` 发货处提示「托管交付按基础价结算，不涨交情」。

> **阶段 3 门禁**：18 客户配置齐全、榜文具名标题、阶段解锁 6/12/15/18；20 个 `ContactKey` 无缺失、`CONTACT_IDS` 20 图一对一、96×120 RGBA 无破图；预算五档算例通过；批量 2 单结算完整；资源审计待接线 19→3。

---

## 六、阶段 4 · 附件 B 经营反馈（V32-06~12）

> 照抄 v2.26 开发文档 §1.5/1.6、§2.10/2.12/2.15/2.16/2.17/2.18、§3.1/3.3/3.4。本阶段依赖阶段 1/3 的数值与客户表稳定。

### 6.1 品质溢价（V32-08）

`contracts.ts` 新增（v2.26 §2.10 原文照抄）：

```ts
export function qualityPremiumRate(q: Quality): number {
  return q >= 6 ? 0.10 : q === 5 ? 0.05 : 0;
}
export function estimateReward(contract: Contract, product: Product | undefined): number {
  if (!product) return contract.rewardTainted;
  return contract.rewardTainted
    + Math.round(contract.rewardTainted * premiumRate(contract, product))
    + Math.round(contract.rewardTainted * qualityPremiumRate(product.quality));
}
```

**加法叠加**：`180+27+18=225`（乘会得 228，错）。托管走 `ct.rewardTainted` 基础价不叠加（品质固定 3）。`ContractBoard.tsx` 三行收益取自同一 `estimateReward()`（注入品质 3/6 虚拟体），展示值与结算值同源。

### 6.2 托管产线化（V32-07）

- `balance.json`：`failRateByRank {1:0.05,2:0.08,3:0.10}`、`shareRateByKind {purchase:0.05,brew:0.10,deliver:0.05}`、`actionsByStage {2:1,3:2,4:4,5:4}`（v2.26 §1.5）。
- `trusteeship.ts`：动作数 `baseActions + rankAdjust(-1/0/+1) + affinityBonus(wood+1)`；失误率按 rank；累计分成计数。
- 采购分成基数 = **成功采购次数 × 药材 cost**（不额外扣香火——采购分支是 `inventory+=1`，取"实际支出"恒 0，A3）。
- `economy.ts` 删 `disciple.salary` 重复扣费；`state.ts` 月初 `totalMonthlyFee()` 统一含 baseFee + 分成；信使 20、商队 30 独立费用不删。现金流不足沿用 `pendingReliefAtAudit`，不滚雪球。

### 6.3 超额折扣、漏洞、弹劾（V32-09/10/11）

- `market.ts settleReward()` 按绝对超单数 1~2→0.8 / 3~4→0.6 / 5~6→0.5 / 7+→0.5+提示；先次数折扣、后预算折扣，可叠加；超额单仍走功绩/关系/热度（v2.26 §2.12）。
- 商队 15 香火在 `dispatch()` 扣（余额不足不发货不扣费）；`journey.ts:15` heatBonus 读 `heatRules.journeyHeatBonus/100 = 0.10`，删 `journeyEvents.json.heatBonus`；季节权重接线（`seasonDemandWeight`/`seasonHeatMul`）。
- `office.json` 三职位 `maintenanceFee:200`、`minReputation 60/70/50`；月初 < 线 → `office=null`、声望/评价 -10、任务链作废、`impeachedUntilMonth` 3 月冷却；`OfficeState` 增 `impeachedUntilMonth?` 并 migrate 补 0。

### 6.4 断言收口（V32-12）

四批断言合并；版本号 `2.31→2.32`（原 v2.26 的 `2.25→2.26` 按本版改，v2.26 §五）。

> **阶段 4 门禁**：托管整月净现金流为正、`salary` 只扣一次；品质溢价 `180+27+18=225` 且三行同源；超额 1/3/5/7 单按 8/6/5/5 折；批量结算两份全入账；弹劾冷却生效。

---

## 七、阶段 5 · 附件 C 视觉反馈层（V32-13~20）

> 照抄 v2.26 开发文档 §3.5~3.13、§4.7、§9.3~9.7。**共同边界**：只换反馈形态，不改引擎、不改数值、不引入新依赖；叙事文本一字不改；数值明细折叠不删；CSS keyframes 优先。

| V32 | 组件 | 要点（详见 v2.26 对应章节） |
|---|---|---|
| 13 | `GlobalInfoBar.tsx` | `useRef` 存上帧四项资源，diff 挂 `res-changed/up/down`（约 600ms 清除），飘 `±N`、`aria-hidden`；只读不写 state |
| 14 | `AlchemyTable.tsx` + `AlchemyResultModal.tsx` | 与 V32-06 合并开发：投料位移、炉火变色/大小（仅 CSS）、开炉光效 1~6 分级；**火候步数值不动**（Q17） |
| 15 | `CourierPage.tsx` / `ShipmentDock.tsx` / `NewModals.tsx` | 路线图两图标 + 线、位移 3–5 秒绑 `shipmentProgress()`、抵达飘字取结算数据 |
| 16 | `AssistantBoy.tsx` | 4 表情（不新增生图）、打字机 20–35ms、**`data-fulltext` 巡检兼容**、紧急抖动/闲聊歪头 |
| 17 | `WorkshopView.tsx` | 岗位标区域、灵田飘 `+N <药材名>`、账房飘 `+N 香火`；保持折叠/开关/小屏降级 |
| 18 | `EventModal.tsx` + `eventVisuals.ts`（新） | 场景图标默认映射 + `eventVisuals.json` 覆盖；选项图标；结果 tone 读 `effects.resultTone` 显式字段（16 条逐选项标注，A8），不解析中文；**选项 id 与 effects 不变** |
| 19 | `AuditModal.tsx` | 四区场景飘字 2–3 秒、阿墨总结；原三段文字移入 `<details>` 默认收起、**不删**；**巡检兼容**：`textContent` 可读或先展开再断言；跳过按钮 |
| 20 | `SettingsPage.tsx` + `global.css` | `sanxiu_anim` 文案改「界面动效」；七类动效全读同一开关；≤900px 与 `prefers-reduced-motion` 降级；文字保留红线 |

> **阶段 5 门禁**：开关关闭后七类动效全停但数字/文字/明细/按钮可用；打字机 `data-fulltext` 与源文本一致；月末三段展开后齐全；16 条事件每选项有 `resultTone`（或兜底）；选项 id/effects 未变；UI 巡检 108 项全通过。

---

## 八、五阶段执行顺序（硬要求）

| 阶段 | 条目 | 依赖理由 | 完成门禁 |
|---|---|---|---|
| 0 | §二 三处基线修复 | 先修断言与落点，否则后续自检必红 | 断言 438 按 §二.1 改，contacts 四处 20 键齐 |
| 1 | V32-01~05（附件 A） | 经济底座；V32-22 预算、V32-23 交情都依赖它 | 额度/倍率五档算例 + 天数/封顶断言全绿 |
| 2 | V32-25/26 | 改全局时间与名额，先于客户扩编 | 活动恒 1；`acceptedLimit()` 三档生效 |
| 3 | V32-21~24（附件 D） | 18 客户需 V32-26 的 `acceptedLimit()` 才不堵榜文墙 | 客户/头像/预算/批量结算断言全绿 |
| 4 | V32-06~12（附件 B） | 托管月费双扣、品质溢价、批量真修复需前面数值稳定 | 现金流/溢价/折扣/弹劾断言全绿 |
| 5 | V32-13~20（附件 C） | 纯反馈层最后做，不动数值，回归风险最低 | 七类动效开关 + 巡检兼容全绿 |

**每阶段结束跑一次** `npx tsc --noEmit && node scripts/selfcheck.mjs`，红条定位到阶段再进下一步。一版全补 26 条，任一条自检红必须能定位到阶段，故本顺序不可跳步（需求 §七）。

---

## 九、版本、交付与 git

| 项 | 口径 |
|---|---|
| 版本号 | `2.31 → 2.32`：手改四处 `version.json` / `package.json` / `src/data/initialState.json` / `src/engine/state.ts:462`；标题页由 `vite.config.ts` 读 version.json 自动显示 V2.32，无需手改；三脚本断言同步 |
| exe | `release/LingFang_v2.32/LingFang_v2.32.exe`（整目录含 `ffmpeg.dll`，不生成 zip） |
| Web 版 | `dist/` 同步重建 |
| git | 完成后**补一次 commit**，把 v2.28~v2.32 一并入库，消除 HEAD 停在 `d896501`(v2.27) 的历史悬空（需求 §二 #6） |
| 全绿门槛 | tsc / selfcheck / e2e / build / UI 巡检全通过；需求 §六 26+9 条验收逐条打勾 |
| 证据链 | 只引用 `D:\zs\WINproject\LinFangLu`；旧工作区不作验收证据 |

---

## 十、风险与对策（需求 §七 8 项逐条落地）

| # | 风险 | 对策 |
|---|---|---|
| 1 | V32-02 动经济数值，连带 e2e 所有天数/月份断言 | 阶段 1 单独跑自检 + e2e，逐条比对变动断言；远路 6~10 天、封顶 12 为新基线，不改回 6 天保底 |
| 2 | V32-05 倍率改造，`MeritHall.boostOf()` 不同步会"按钮写 160、实际扣 192" | 引擎 UI 共用 `totalMultiplier()`，删 MeritHall 本地副本；断言比对按钮文案与实扣数 |
| 3 | V32-04 升级标志清理：现 reducer 只置布尔不清标志 | 新代码同清 `highConvertStreak` + `canBuildWishingWell`，断言连升被拦 |
| 4 | 门槛可达性：Lv3 满配 2191 因果/月可能不可达 | e2e 实测；不可达则回退调整门槛或加成系数（需求 §十 #7），不留纸面功能 |
| 5 | V32-22 `topQuality` 从 CLIENTS 推导会得 6/6/6 | 取 `contracts_template.json.rules.budgetTopQuality` 显式配置；断言封顶 602/1040/1687 |
| 6 | V32-24 `arrive()` 循环内提前 return 隐性丢钱 | 收集后统一返回；e2e 2 份以上契约实测 paid 之和 |
| 7 | V32-19/16 巡检读到半截文本 | 折叠用 `textContent` 可读或先展开；打字机写 `data-fulltext` |
| 8 | 一版全补回归面大 | §八 五阶段各跑一次自检，红条定位到阶段；回归红线（需求 §6.5）全绿 |

### 10.1 明确不做（避免误改，对应需求 §八）

- **不改品阶角标**：`ProductIcon.tsx` 已接 `qualityIconName`、`quality≥1` 也显示，v2.31 现状正确；复核报告验收 27 作废。`showFrame={false}` 的 3 处是有意不显示，不补。
- **不改三步炼丹核心数值、四结局条件（证据恒 3）、词条溢价 +15%/+30%**：这些是回归红线基石。
- **不动 v2.31 已接线的 52 张资源与资源审计在用 229 / 零引用 0 口径**；待接线 19→3 仅来自 V32-21 头像是预期变化。
- **不重做阿墨主体**：只按 V32-16 加表情/打字机、V32-24 加播报文案。
- **不引入新依赖**：CSS keyframes 优先，保持零依赖手动打包。
- **不做 V26-CR-28**（40 张 `ui_*` 接线已在 v2.31 完成），不重做。
- **不扩大 `ODD_RECIPES` 池、不改全局奇方权重**（A6）。
- **不改静修、运单在途、0 天操作**（A10）；不设远路 6 天保底（V32-02 已确认）。
- **不改 `requiredRank` 与榜文可接门槛**，客户解锁只决定"出现谁"。
- **`relief.json labor.days=[1,1]` 是死配置对齐，不要接进 `DO_LABOR`**（否则双份天数来源）。

---

## 十一、验收对照（需求 §六 → 脚本断言）

| 需求验收组 | 条数 | 主要落点 |
|---|---|---|
| 6.1 附件 A（V32-01~05） | 9 | selfcheck 额度/倍率/天数/封顶段 + e2e 门槛可达性 |
| 6.2 附件 B（V32-06~12） | 6 | selfcheck 托管/溢价/折扣段 + e2e 现金流 + ui-audit 三行收益 |
| 6.3 附件 C（V32-13~20） | 5 | ui-audit 动效/折叠/打字机/resultTone + 开关关闭断言 |
| 6.4 附件 D + 第五/六批（V32-21~26） | 6 | selfcheck 客户/预算/头像/接单段 + e2e 批量结算 |
| 6.5 全量回归红线 | 9 类 | 自检 564 基线不回退、e2e 138、UI 巡检 108、资源审计 229/3/0、版本四处一致 |

---

## 附录 A：V32 ↔ v2.26 开发文档章节映射

| V32 | 需求原 CR | 开发文档 v2.26 章节 |
|---|---|---|
| V32-01/05 | CR-01/06 | §1.1、§1.2、§2.1、§2.2、§2.3、§3.1 |
| V32-02 | CR-02 | §1.1、§1.3、§2.7、§2.8、§3.2 |
| V32-03 | CR-03 | §4.1、§4.2、§4.3 |
| V32-04 | CR-05 | §1.1、§2.4、§2.5、§2.6、§3.1 |
| V32-06 | CR-07 | §2.15（部分）、§3.6、§3.7 |
| V32-07 | CR-08 | §1.5、§2.15、§2.16 |
| V32-08 | CR-09 | §2.10、§3.3 |
| V32-09 | CR-10 | §1.5、§2.12 |
| V32-10 | CR-11 | §1.4、§2.18 |
| V32-11 | CR-12 | §1.6、§2.17、§3.14 |
| V32-12 | CR-13 | §4.5、§5 |
| V32-13 | CR-14 | §3.5 |
| V32-14 | CR-15 | §3.6、§3.7 |
| V32-15 | CR-16 | §3.10 |
| V32-16 | CR-17 | §3.8、§4.7 |
| V32-17 | CR-18 | §3.9 |
| V32-18 | CR-19 | §3.11 |
| V32-19 | CR-20 | §3.12、§4.7 |
| V32-20 | CR-21 | §3.13 |
| V32-21 | CR-22 | §1.7、§1.8、§1.10、§2.14、§3.3 |
| V32-22 | CR-23 | §1.4b、§2.9、§2.11 |
| V32-23 | CR-24 | §2.13(a)、§3.4 |
| V32-24 | CR-25 | §2.13(b)、§2.19、§3.8 |
| V32-25 | CR-26 | §2.20、§4.9 |
| V32-26 | CR-27 | §2.21、§3.14、§4.11 |

> 原 `CR-04` 已并入 `CR-13`（V32-12）；`CR-28`（40 张 `ui_*` 接线）已在 v2.31 完成，本版不重做。

## 附录 B：v2.31 实核代码事实（2026-12-01）

| 符号 | 实核位置 | 现状 |
|---|---|---|
| `MAX_SHIPMENT_DAYS` | `time.ts:43` | `= 10` |
| `costOf()` | `time.ts:45` | 10 类 `randInt(1,2)`、APPLY_RECIPE 同 |
| `convertQuota()` | `state.ts:564` | 三段式（base + 布尔500 + merit/5） |
| `WISHING_WELL_BOOST_IDS` | `state.ts:571` | 3 项（无 `merit_porridge`） |
| `applyMerit()` | `state.ts:577` | `mul = boosted ? wishingWellMultiplier : 1`，无 round |
| `doAudit()` 许愿池计数 | `state.ts:697-706` | 连续 2 月，有 else 清零 |
| `BUILD_WISHING_WELL` | `state.ts:1181-1189` | 只置 `wishingWellBuilt`，不清标志 |
| `ACCEPT_CONTRACT` | `state.ts:1003-1004` | 硬编码 `acceptedCount >= 3` |
| `dispatch()` | `contracts.ts:361` | 用原始天数，无买家系数 |
| `arrive()` | `contracts.ts:436` | 循环内第 506 行提前 return（批量丢钱） |
| `settleReward()` | `market.ts:21` | `paid=0` 硬归零 |
| events `delay` | `events.ts:123-126` | 无 12 天封顶（目标值，本版修订） |
| `CONTACT_KEYS` | `npcStatus.ts:5` | 4 键 |
| 自检断言 | `selfcheck.mjs:438` | `MAX_SHIPMENT_DAYS===10` |
| `contacts.json` | — | 4 条 |
| `shipments.json` | — | 旧天数 2-3/5-7 等 |
| `version.json` | — | `2.31` |
| git HEAD | — | `d896501`（v2.27） |
