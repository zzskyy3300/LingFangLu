# 《散修灵坊录》WorkBuddy 交付开发文档 · 流程验证版 v2.21

日期：2026-11-30
需求依据：`docs/WorkBuddy交付_需求文档_流程验证版_v2.21.md`（A1/A2/A3/A3b/A3c 已由用户拍板）
基线：`release/LingFang_v2.20`
状态：**执行中**

---

## 〇、已确认决策摘要

| 编号 | 决策 | 落实位置 |
|---|---|---|
| A1 | 新开一局：槽 1 空 → 直接进；有档 → 进选槽界面 | `TitleScreen` / `App.tsx` 的 `onNew` |
| A2 | 自动槽写 `originSlot`，从槽 6 读档退出写回归属手动槽 | `state.ts` 存档函数 / `App.tsx` 退出钩子 |
| A3 | `convertQuotaBase` 500→1000，仍叠加功德/5 | `heatRules.json` / `MeritHall.tsx` 限额公式统一 |
| A3b | 三项消耗与香火同时翻倍，功德/交情不变 | `applyMerit()` 白名单 |
| A3c | 魔门快渠业障 +25、热度 +10 不变 | `applyMerit()` 保持不变 |
| A4 | 折叠态保留红框/角标，不显示文字 | `ShipmentDock.tsx` / `global.css` |
| A5 | 静修免费、不回复资源 | `REST_DAYS` 不额外产出 |

---

## 一、存档系统（CR-01~CR-04）

### 1.1 槽位 3→6（`state.ts`）

```
SLOT_COUNT = 6
export const AUTO_SLOT = 6;              // 每月自动槽
export const MANUAL_SLOT_COUNT = 5;
SLOT_KEY(n) 沿用 sanxiu_flow_slot_n
```

迁移要点：
- `migrate()` 中 `saveSlot` 钳制 1..6；旧档 `saveSlot>3` 不会出现。
- `listSlots()` 循环 1..6；读自动槽时若不存在返回空条目。
- `lastSlot()` 钳制 1..6。
- `saveGameToSlot(state, slot)` 增加：写盘时把 `savedAt`（本机 ISO/格式化）、`saveMonth`、`saveDay` 写入序列化对象；槽 6 额外写 `originSlot`。
- 所有 `saveGame(next)` 调用点不变（内部取 `state.saveSlot`）。

### 1.2 存档时间字段

`SaveSlotInfo`（`types/game.ts`）扩展：

```ts
savedAt: string;       // 真实写入时刻 YYYY-MM-DD HH:mm
saveMonth: number;     // 游戏内月
saveDay: number;       // 游戏内日
originSlot: number;    // 仅自动槽有意义
isAuto: boolean;
```

`listSlots()` 从存档 JSON 读上述字段；旧档缺字段 → `savedAt:''`、`saveMonth/saveDay` 回落到存档解析值、其他给默认，UI 不显示时间而非报错。`TitleScreen.slotText()` 在月/幕之后追加 `第X月Y日 · 存 YYYY-MM-DD HH:mm`。

### 1.3 新开分流（CR-01）

`App.tsx` 的 `onNew` 改为：

```
if (slots.every(s => s.month === 0)) dispatch(NEW_GAME slot=1)
else setPanel('new')   // 走选槽面板
```

选槽面板保留，槽行数由 `slots` 决定（6 行），槽 6 在"新开"面板中禁用（不允许玩家覆盖自动槽）。

### 1.4 每月自动保存（CR-03）

`doAudit()` 跨月推进后（`state.month += 1; state.day = overflow+1` 之后）调用：

```ts
if (!isSaveSuppressed()) {
  const current = next.saveSlot ?? 1;
  const manual = current === AUTO_SLOT ? (manualFromAuto(next) ?? 1) : current;
  saveGameToSlot({ ...next, saveSlot: AUTO_SLOT, originSlot: manual }, AUTO_SLOT);
  // 不改变 next.saveSlot
}
```

`manualFromAuto(state)` = `state.flags.originSlot` 或 `state.originSlot`，缺省 1。

### 1.5 退出归属槽（CR-02）

`App.tsx` 退出/回主菜单前调用 `saveCurrentOrAuto()`：

```ts
const slot = state.saveSlot === AUTO_SLOT ? (state.flags.originSlot ?? 1) : state.saveSlot;
saveGameToSlot(state, slot);
```

读档时（`LOAD_GAME_SLOT(slot=6)`）把 `originSlot` 写入 `next.saveSlot` 之外的字段（如 `next.flags.originSlot`），保证退出写回手动槽。测试存档模式仍由 `setSaveSuppressed` 拦截。

### 1.6 自动槽样式

`TitleScreen.tsx` 槽 6 行加 class `slot-auto`，文案后缀"（每月自动）"；`global.css` 增加 `.slot-row.slot-auto` 背景/边框色（区别于普通槽）。

---

## 二、静修（CR-05）

### 2.1 Action

`types/game.ts`：

```ts
| { type: 'REST_DAYS'; days: number; toMonthEnd?: boolean }
```

`time.ts costOf()` 对 `REST_DAYS` 返回 0（由 reducer 专门处理，不走统一耗天）。

### 2.2 reducer 实现

在 `reducer` 的 `phase === 'playing'` 分支、`switch` 之前单独拦截（与 `START_PLAY` 同级）：

```
case REST_DAYS:
  - 计算实际天数：toMonthEnd ? (30 - day + 1) : clamp(days, 1, 10)
  - 逐日循环：
      spendDays(next, 1)
      rollJourneyEvents(next)
      collectArrivals(next, t.arrived)
      黑市播报判定
      if (t.monthEnd) { doAudit(next, t.overflow); 自动槽已在 doAudit 写入 }
      检查挂起集合 → 有则 break
  - 生成摘要写入 flags.restSummary（含 plan/actual/matured/arrived/events/interrupted）
  - saveGame(next)
```

挂起集合：`pendingEventId / pendingJourney / pendingArrival / pendingRaid / auditResult(monthEnd) / pendingStage / pendingStageHint / pendingBetrayal / pendingBlackMarket / pendingJourneyResult`。

**月末处理**：`doAudit` 返回的是新 state（非原地），需按现有 reducer 调用方式 `next = doAudit(next, overflow)`；`doAudit` 内部会写自动槽。静修到月底时，在函数末尾把 `day` 维持在下月 1（月末结算结果），保证摘要正确。

### 2.3 UI

`AccountRoom.tsx` 新增"功课学问"卡片，四个按钮 `静修1天 / 3天 / 10天 / 到月底`，`data-testid="rest-1/3/10/end"`。禁用条件：任一挂起、`phase!=='playing'`、测试存档模式。摘要通过 `flags.restSummary` 显示在卡片内，并在顶部信息条提示一次。

---

## 三、许愿池（CR-06）

### 3.1 数据

`heatRules.json`：`convertQuotaBase: 1000`（A3），新增 `wishingWellCost: 300`、`highConvertRatio: 0.8`、`highConvertMonths: 2`、`wishingWellMultiplier: 2`。

`MeritHall.tsx`：限额公式改为调用统一 `convertQuota(state)`（从 `engine/state.ts` 导出或抽到 `engine/quota.ts`），避免两处漂移。`applyMerit()` 同样调用该函数。

### 3.2 连续计数

`doAudit()` 在 `state.convertUsed = 0` 之前：

```ts
const quota = convertQuota(state);
if (state.convertUsed >= Math.ceil(quota * 0.8)) state.flags.highConvertStreak = (Number(state.flags.highConvertStreak)||0)+1;
else state.flags.highConvertStreak = 0;
if (streak >= 2) state.flags.canBuildWishingWell = true;
```

修建后保留标记（可继续显示"已修建"）。

### 3.3 修建 Action

`types/game.ts`：`{ type: 'BUILD_WISHING_WELL' }`。

`reducer`：`if (!canBuild || clean<300 || built) return state; clean-=300; flags.wishingWellBuilt=true; log; saveGame`。

### 3.4 翻倍

`applyMerit()` 在读取 def 后：

```ts
const boosted = !!state.flags.wishingWellBuilt && ['merit_bridge','merit_shrine','merit_demon'].includes(def.id);
const taintedCost = boosted ? def.taintedCost * 2 : def.taintedCost;
const cleanGain = boosted ? def.cleanGain * 2 : def.cleanGain;   // A3b
// meritGain / factionDelta / karmaGain / 热度 全部沿用原值 → A3c 不变
// 魔门≥70 的 ×1.2 在 cleanGain 翻倍之后再乘
```

`convertUsed` 累加用 `taintedCost`（翻倍后的值），保证大额转换正确占用额度。

`MeritHall.tsx` 显示翻倍后的 `taintedCost/cleanGain`，并加"许愿池×2"角标。

---

## 四、魔门借贷（CR-07）

`relief.json`：`loan.perRun` → `loan.perMonth: 2`（保留 `perRun` 兼容读取，逻辑用 `perMonth`）。

`relief.ts`：`canRelief('loan')` 用 `s.reliefUsed.loanCount < RELIEF.loan.perMonth`。

`doAudit()` 月初：`state.reliefUsed.loanCount = 0`（整局不限）。

`migrate()`：旧档 `loanCount>=2` 不报错，月初自然重置。

---

## 五、运单浮窗折叠（CR-08）

`ShipmentDock.tsx`：

```
const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sanxiu_dock_collapsed')==='1');
```

拖拽头：`<span className="dock-drag-title">运单浮窗</span><button className="dock-collapse" onClick={...}>{collapsed?'▼':'▲'}</button>`
（保留可拖拽区域，按钮 `onPointerDown` 需 `stopPropagation` 避免拖动）。

`className` 追加 `shipment-dock${collapsed?' dock-collapsed':''}`。
`ShipmentCard` 接收 `collapsed`，折叠态仅渲染 `.dock-track`；急报仍显示红框（CSS `.dock-card.dock-alert`），不显示文字 badge。

`global.css`：`.shipment-dock.dock-collapsed` 缩小 padding/宽度；`.dock-collapse` 按钮样式。

---

## 六、版本与测试

1. 版本号四处：`version.json`、`package.json`、`src/data/initialState.json`、`state.ts migrate` → `2.21`。
2. `scripts/selfcheck.mjs`：初始版本断言、migrate 版本断言、CR-07 版本号断言；新增：
   - 槽位 6 / 自动槽 / originSlot / savedAt
   - REST_DAYS 逐日与跨月、遇事即停、摘要
   - 许愿池连续计数、修建、翻倍、保持不变项
   - 借贷月度重置
3. `scripts/e2e.cjs`：版本断言同步 2.21；新增存档/静修/许愿池 e2e。
4. `scripts/ui-audit.mjs`：版本 2.21；新增静修四按钮、许愿池修建、浮窗折叠巡检。
5. `npx tsc --noEmit` → `node scripts/selfcheck.mjs` → `node scripts/e2e.cjs` → `npm run build` → `npm run package`。
6. 打包版 UI 巡检：9225 端口启动，0 失败。

---

## 七、验收

`release/LingFang_v2.21/LingFang_v2.21.exe`，版本四处一致 2.21，全部测试通过。
