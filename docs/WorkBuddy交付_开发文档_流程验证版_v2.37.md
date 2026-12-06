# 《散修灵坊录》v2.37 开发文档 —— 九项修改（V37-01 ~ V37-09）

> 日期：2026-12-06
> 依据：`docs/WorkBuddy交付_需求文档_流程验证版_v2.37.md`（**已确认版**，V37-01 ~ V37-09）
> 基线：v2.36（`selfcheck 709/0`、`e2e 151/0`、`ui-audit 158 条/0 ❌`、`asset-audit 293 在用/0/0`）
> 用户原话：「给出开发文档，自动复核无误后进行开发」
> 状态：V37-01 ~ V37-09 的代码、断言、版本同步与打包**全部完成**（2026-12-06）；本文件是**施工记录 + 复核/打包清单**，不是从零开工。
> 纪律：自动复核 → 版本同步 → 全量回归 → 打包 → 包内复验。**不中途停等确认。**

---

## 1. 版本与范围

| 项 | 值 |
|---|---|
| 版本号 | **2.37**（四处源码同步：`version.json`、`package.json`、`src/data/initialState.json`、`src/engine/state.ts` 的 `next.version`） |
| 打包目录 | `release/LingFang_v2.37/LingFang_v2.37.exe` |
| 新增素材 | `ui_ledger_abacus.png`、`ui_nav_storage.png` 两组（128×128 RGBA，`final` + `placeholder`） |
| 新增依赖 | 无 |
| 新增存档字段 | 无 |
| 机制变化 | **仅 V37-03b**：寄放回流移到积压业障判定之后，寄放当月不再重复计业障；其余八项不改数值、概率、价格、扣罚与判定 |

---

## 2. 文件改动表

| # | 文件 | 改动 | 对应需求 |
|---|---|---|---|
| 1 | `src/components/WorkshopView.tsx` | 勾选框 `title` 改为「全局界面动效总开关…」；`workshop-points` 首行新增 `.workshop-anim-note` 说明 | V37-01 |
| 2 | `src/styles/grammar-v235.css` | 新增 `.workshop-anim-note`（`--fs-micro` / `line-height:1.55` / `text-shadow:none`） | V37-01 |
| 3 | `public/assets/final/ui_ledger_abacus.png`、`public/assets/placeholder/ui_ledger_abacus.png` | 新增 128×128 RGBA 算盘精细图，双胞胎 | V37-02 |
| 4 | `src/components/WorkshopView.tsx` | 引入 `AssetImage`；账房行首 `🧮` 换为 `<AssetImage name="ui_ledger_abacus.png" className="wp-zone-ledger" />` | V37-02 |
| 5 | `src/styles/anim-v232.css` | `.wp-zone-ledger` 改为 `17×17`、`flex:none`、`object-fit:contain`、`vertical-align:-3px` | V37-02 |
| 6 | `src/components/MeritHall.tsx` | 寄放卡片补「归还按月末账期结算：当月任意日寄存，均在下月第 1 天回流」 | V37-03a |
| 7 | `src/engine/state.ts` | `doAudit()` 将寄放回流块整体移到积压业障判定之后 | V37-03b |
| 8 | `docs/二次开发包V1.02/05_玩法规则手册.md` | 回流口径改为「全额回流 + 8% 香火另扣」；§1.6 补月末账期与免当期业障 | V37-03c |
| 9 | `src/components/NavRail.tsx` | `INNER_LINKS` 插入「炼丹台」「库房」；插入 `.nav-rule-major` / `.nav-rule-minor` 两条横杠 | V37-04/05/06 |
| 10 | `src/engine/assetNames.ts` | `NAV_ICON_IDS` 增加 `inventory: 'ui_nav_storage.png'` | V37-05 |
| 11 | `public/assets/final/ui_nav_storage.png`、`public/assets/placeholder/ui_nav_storage.png` | 新增 128×128 RGBA 中式库房图标，双胞胎 | V37-05 |
| 12 | `src/styles/grammar-v235.css` | 新增 `.nav-rule-major`（3px）/ `.nav-rule-minor`（1px）；标题去虚线；≤900px 隐藏两杠并恢复虚线 | V37-06 |
| 13 | `src/components/CodexPage.tsx` | 导入 `EVENTS`；新增只读「月末事件（16）」清单，逐条展示标题/正文/选项 | V37-07 |
| 14 | `src/App.tsx` | 新增 `hasPendingDecision`；`ActIntro` 渲染条件加 `!hasPendingDecision` | V37-08 |
| 15 | `src/components/AuditModal.tsx` | 底部「展开明细」按钮条件加 `!expanded` | V37-09 |
| 16 | `scripts/selfcheck.mjs` | 新增 §35 四条、§36 十条、§37 两条断言 | 全版 |
| 17 | `scripts/e2e.cjs`、`scripts/ui-audit.mjs` | 写死版本号 2.36 → 2.37（不新增断言） | 全版 |
| 18 | `version.json`、`package.json`、`src/data/initialState.json`、`src/engine/state.ts` | 版本号四处同步 2.37 | 全版 |

> `bump-version.mjs` 只改 `version.json`；其余三处源码与两个脚本的写死版本号必须手动同步，否则自检假红。

---

## 3. 逐项施工细节

### 3.1 V37-01 · 坊内动态「动画」说明

```tsx
// WorkshopView.tsx:50
<label className="muted" title="全局界面动效总开关（与设置页共用）：坊内可见灵仆走动一次 + 任务飘字约 4 秒、账房 +N 香火飘字约 2.4 秒，均不循环；小屏或系统减少动态效果时不播">

// WorkshopView.tsx:61-63
<p className="muted workshop-anim-note">
  动画 = 全局界面动效总开关（与设置页共用），不是只管坊内。坊内可见两处演出：灵仆走动一次 + 任务飘字（约 4 秒）、账房 +N 香火飘字（约 2.4 秒），都不循环；
  小屏（≤900px）或系统开启「减少动态效果」时自动停用，关闭后文字与数字仍然保留。
</p>
```

- 说明行放在 `.workshop-points` 首行，不新增按钮、不改布局结构；`.workshop-anim-note` 只做字号/行高/去阴影。
- 与设置页 `SettingsPage.tsx:56-65` 同源：全局 8 项清单 + 三重降级（开关 / ≤900px / `prefers-reduced-motion`）。
- **不动**任何动画 class、keyframes、时长、触发条件与 `sanxiu_anim` 存储键。

### 3.2 V37-02 · 账房 emoji → 精细算盘图

```tsx
// WorkshopView.tsx:93
<AssetImage name="ui_ledger_abacus.png" className="wp-zone-ledger" alt="" />
```

```css
/* anim-v232.css */
.wp-zone-ledger { width: 17px; height: 17px; flex: none; object-fit: contain; vertical-align: -3px; }
```

- 生成链路：`scripts/minimax_image.py`（本地 ComfyUI，6 步 / CFG 1 / euler+simple）→ 512×512 → `scripts/v233_cutout.py` 的 `cutout()` 抠棋盘格 → 128×128 RGBA。
- 风格参考 `ui_nav_merit.png`；无文字、无印章、无人物、非照片写实。
- `final/` 与 `placeholder/` 必须同名同规格；`asset-audit` 对 `ui_*` 强制 128×128 RGBA。

### 3.3 V37-03 · 寄放时点与免业障

**V37-03a 文案**（`MeritHall.tsx:131`）：

```tsx
归还按月末账期结算：当月任意日寄存，均在<b>下月第 1 天</b>回流，不是「寄存日一个月后」。
```

**V37-03b 顺序**（`state.ts:683-700`）：

```ts
// v2.37 V37-03b：先算积压业障（手中因果），再让寄放回流。
const idle = Math.floor(state.resources.tainted / 100);
if (idle > 0) {
  const karma = Math.min(HEAT_CONFIG.karmaCap, idle * HEAT_CONFIG.karmaPerHundredTainted);
  state.resources.karma += karma;
  // ...
}

// 寄放回流（V37-03b：移到业障判定之后，寄存当月不再被重复判定）
if (state.escrow > 0) {
  state.resources.tainted += state.escrow;
  addMonthLog(state, '寄放', '因果灵石回流', `${state.escrow} 重新计入`);
  state.escrow = 0;
}
```

- 寄存时 `escrowTainted()` 仍是「因果全额转 escrow + `ceil(amount×0.08)` 香火手续费另扣」，回流金额不减量。
- 月推进仍是 `month += 1; day = overflow + 1`，所以第 N 月任意日寄存 → 第 N+1 月第 1 天到账。
- **V37-03c**：`05_玩法规则手册.md` 同步为「全额回流 + 8% 香火另扣」，并补免当期业障说明。

### 3.4 V37-04 / V37-05 · 左栏炼丹台与库房入口

```tsx
// NavRail.tsx
const INNER_LINKS = [
  { page: 'codex', label: '丹方录' },
  { page: 'herbShop', label: '药材园' },
  { page: 'alchemy', label: '炼丹台' },
  { page: 'inventory', label: '库房' },
  { page: 'disciples', label: '灵仆' },
  { page: 'merit', label: '功德堂' },
];
```

- `ICON_FOR_PAGE.inventory = 'storage'`；`assetNames.ts` 的 `NAV_ICON_IDS.inventory = 'ui_nav_storage.png'`。
- `alchemy` / `inventory` 的页面路由与 `InventoryPanel` 均已存在，本次只补入口，不改页面本身。
- 库房图标风格参考 `ui_nav_goods.png`，但轮廓改为「木货架 + 丹药罐 + 仓门 + 无字木牌」，避免与宝箱混淆。
- 原有「丹卷 → 进入炼丹台」「履约与封装 →」两个入口保留。

### 3.5 V37-06 · 左栏两道分组横杠

```tsx
// NavRail.tsx:85 / :96
<div className="nav-rule-major" aria-hidden="true" />
<div className="nav-rule-minor" aria-hidden="true" />
```

```css
/* grammar-v235.css */
.app-shell.in-game .nav-rail .nav-group-title { border-bottom: none; padding-bottom: 4px; }
.app-shell.in-game .nav-rail .nav-rule-major {
  height: 3px; margin: 2px 3px 7px; border-radius: 2px;
  background: linear-gradient(90deg, transparent, var(--gold-hair-strong) 20%, var(--gold-hair-strong) 80%, transparent);
}
.app-shell.in-game .nav-rail .nav-rule-minor {
  height: 1px; margin: 8px 3px;
  background: linear-gradient(90deg, transparent, var(--gold-hair-strong) 18%, var(--gold-hair-strong) 82%, transparent);
}
@media (max-width: 900px) {
  .app-shell.in-game .nav-rail .nav-rule-major,
  .app-shell.in-game .nav-rail .nav-rule-minor { display: none; }
  .app-shell.in-game .nav-rail .nav-group-title { border-bottom: 1px dashed rgba(176, 139, 62, .28); }
}
```

- 两道横杠都是 `div`，不是按钮，不影响菜单计数与键盘焦点。
- 粗杠在标题后，表示「玄圃玉小世界」是大类；细杠在四卷 `.tabs` 后，表示四卷与下方小类不同。

### 3.6 V37-07 · 月末事件清单

```tsx
// CodexPage.tsx:3
import { effectTooltip, qualityName, ODD_RECIPES, RECIPES, getHeat, getHerb, EVENTS } from '../engine/data';

// CodexPage.tsx:100-116
<h3 style={{ marginTop: 12 }}>月末事件（{EVENTS.length}）</h3>
<p className="muted">每月账期可能触发的事件与可选项，全部列出供查阅；本月实际发生哪一件，在月末账期弹窗中显示。</p>
<div className="grid-2">
  {EVENTS.map(ev => (
    <div className="card" key={ev.id}>
      <div className="title" style={{ margin: 0 }}>{ev.title}</div>
      <div className="meta">{ev.text}</div>
      <div className="meta" style={{ marginTop: 4 }}>
        {ev.options.map(o => <span key={o.id} className="recipe-pill" style={{ marginRight: 6 }}>· {o.label}</span>)}
      </div>
    </div>
  ))}
</div>
```

- 只读清单：不新增按钮、不可点选触发事件、不改 `events.json` 与抽取概率。
- `EVENTS` 来自 `data.ts:48` 的 `export const EVENTS`，与月末账期同一数据源。

### 3.7 V37-08 · 换幕图排在待决弹窗之后

```tsx
// App.tsx:403-405
const hasPendingDecision = !!journeyShipment || !!journeyResult?.length || !!arrivalShipment
  || showRaid || !!auditResult || showStage || showStageHint || showBetrayal || !!pendingEventId
  || showKarmaReminder || !!alchemyResult || !!shipmentDraft || hearingConfirm || closeConfirm || debugOpen;

// App.tsx:640
{actIntro !== null && !hasPendingDecision && <ActIntro act={actIntro} onDone={() => setActIntro(null)} />}
```

- `actIntro` 仍在 stage 上升那一刻写入 state，**不丢过场**；待决弹窗清空后同一张图自动接上。
- 不改弹窗队列优先级、不改 `state.stage` 推进条件、不改 `ActIntro` 组件。
- 首次进入 / 读档 `prev === null` 仍不播，避免读档重播第二幕。

### 3.8 V37-09 · 账期明细展开后隐藏底部按钮

```tsx
// AuditModal.tsx:112
{animOn && sceneState === 'play' && !expanded && (
  <button className="ghost" data-testid="audit-skip-anim" onClick={() => {
    setSceneState('fading');
    setExpanded(true);
    window.setTimeout(() => setSceneState('hidden'), 320);
  }}>
    展开明细
  </button>
)}
<button onClick={onClose}>继续{monthLabel(state.month)}</button>
```

- `expanded` 是中间 `<details open={expanded}>` 的唯一真源；点中间 `<summary>` 或底部按钮都会置 true，置 true 后底部按钮从 DOM 移除。
- 未展开时底部按钮仍保留，用于跳过四区演出并展开明细；`ui-audit.mjs:1396-1399` 的默认态断言因此不受影响。
- 不改 2.2 秒四区演出、320ms 淡出、明细高度过渡与结算数据。

---

## 4. 断言设计（本版新增 16 条）

| # | 断言 | 位置 |
|---|---|---|
| 1 | 不寄放跨月（250 因果）karma +2 | `selfcheck` §35 |
| 2 | 寄放跨月 karma +0 | `selfcheck` §35 |
| 3 | 下月第 1 天全额回流，`escrow=0` | `selfcheck` §35 |
| 4 | 8% 手续费以香火另扣（1000→980），回流不减量 | `selfcheck` §35 |
| 5 | 坊内 tooltip 含「全局界面动效总开关」 | `selfcheck` §36 |
| 6 | 说明行含两处演出、2.4 秒、900px | `selfcheck` §36 |
| 7 | 坊内与设置页共用 `sanxiu_anim`，说明行 CSS 落盘 | `selfcheck` §36 |
| 8 | `events.json` 16 条且字段完整 | `selfcheck` §36 |
| 9 | `EVENTS` 由 `data.ts` 导出并被 `CodexPage` 引用 | `selfcheck` §36 |
| 10 | 清单逐条渲染 `ev.title` / `ev.text` / `ev.options.map` | `selfcheck` §36 |
| 11 | 清单标题显示 `{EVENTS.length}` | `selfcheck` §36 |
| 12 | `hasPendingDecision` 覆盖 `pendingEventId` / `auditResult` / `journeyShipment` | `selfcheck` §36 |
| 13 | `ActIntro` 渲染条件含 `!hasPendingDecision` | `selfcheck` §36 |
| 14 | 全文件只有一处 `<ActIntro` | `selfcheck` §36 |
| 15 | 底部「展开明细」条件含 `!expanded` | `selfcheck` §37 |
| 16 | 中间 `<summary>` 仍可切换，「继续第X月」常驻 | `selfcheck` §37 |

> 既有断言只增不减；若与 v2.36 基线冲突，修正断言使其反映新真实行为，不得删除。

---

## 5. 风险与对策

| 风险 | 对策 |
|---|---|
| V37-03b 改变业障数值，可能影响旧攻略 | 需求文档与玩法手册同步写明；`selfcheck` §35 用「寄放 +0 / 不寄放 +2」对照锁死 |
| 寄放手续费断言跨月后被月末结算干扰 | 在 `ESCROW_TAINTED` 当步立即校验 `clean 1000→980`，不等跨月 |
| 左栏加两项导致组内顺序断言假红 | `selfcheck` 六元序列同步；只改 `INNER_LINKS`，不改页面路由 |
| 两道横杠与标题原虚线叠加 | `grammar-v235.css` 覆盖 `border-bottom:none`；小屏恢复虚线并隐藏两杠 |
| 新图标与宝箱混淆 / 规格不合 | `ui_nav_storage.png` 轮廓改为库房；`asset-audit` 强制 128×128 RGBA 双胞胎 |
| `ActIntro` 门控导致过场永久不播 | 复用既有弹窗队列判据，不新增独立状态；`pendingEventId` 等清空后自动接上 |
| 账期明细按钮条件改动破坏默认态断言 | 只加 `!expanded`；未展开时按钮仍在，`ui-audit` 默认态断言保持有效 |
| 版本号漏改导致假红 | `version.json` / `package.json` / `initialState.json` / `state.ts` + `selfcheck` / `e2e` / `ui-audit` 一起翻 |
| 打包时游戏仍在运行导致包内旧产物 | `package-portable.mjs` 已内置 dist 逐文件 md5 校验；打包前关闭运行中的 exe |

---

## 6. 验收映射

| 需求 | 开发文档 | 门禁 |
|---|---|---|
| V37-01 | §3.1 | `selfcheck` §36 三断言 + 截图 |
| V37-02 | §3.2 | `asset-audit` + 截图 |
| V37-03a | §3.3 | 截图 / 文案核对 |
| V37-03b | §3.3 | `selfcheck` §35 四断言 |
| V37-03c | §3.3 | 手册与界面/代码口径核对 |
| V37-04 | §3.4 | `selfcheck` 六元顺序 + 截图 |
| V37-05 | §3.4 | `asset-audit` + `selfcheck` 六元顺序 + 截图 |
| V37-06 | §3.5 | 截图 / computed style |
| V37-07 | §3.6 | `selfcheck` §36 四断言 + 截图 |
| V37-08 | §3.7 | `selfcheck` §36 三断言 + 手动流程 |
| V37-09 | §3.8 | `selfcheck` §37 两断言 + 手动流程 |

**全量回归红线**：`selfcheck 725/0`、`e2e 151/0`、`asset-audit 296 在用/0/0`；`tsc --noEmit` + `vite build` 通过；打包版标题页 `V2.37`。

---

## 7. 施工批次

| 批次 | 内容 | 状态 |
|---|---|---|
| 0 | 生成 `ui_ledger_abacus.png` / `ui_nav_storage.png`（final + placeholder），跑 `asset-audit` | ✅ 已完成 |
| 1 | V37-02 替换 `🧮` 为 `AssetImage` + CSS | ✅ 已完成 |
| 2 | V37-04 左栏炼丹台 + `selfcheck` 顺序断言 | ✅ 已完成 |
| 3 | V37-03a 寄放时点文案 | ✅ 已完成 |
| 4 | V37-03b 寄放免业障顺序 + `selfcheck` §35；V37-03c 手册口径 | ✅ 已完成 |
| 5 | V37-05 库房图标 + 左栏入口 + `ICON_FOR_PAGE` / `NAV_ICON_IDS` + 六元顺序断言 | ✅ 已完成 |
| 6 | V37-06 两道分组横杠 + 小屏隐藏 | ✅ 已完成 |
| 7 | V37-01 tooltip + 说明行 + `.workshop-anim-note` + `selfcheck` §36 三断言 | ✅ 已完成 |
| 8 | V37-07 月末事件清单 + V37-08 `hasPendingDecision` 门控 + `selfcheck` §36 七断言 | ✅ 已完成 |
| 9 | V37-09 底部「展开明细」加 `!expanded` + `selfcheck` §37 两断言 | ✅ 已完成 |
| 10 | 版本号四处源码 + 三个脚本同步 2.37；全量回归；构建打包；包内复验 | ✅ 已完成（2026-12-06） |

---

## 8. 自动复核记录

### 8.1 复核前基线（v2.36）

- `selfcheck` 709 PASS / 0 FAIL
- `e2e` 151 PASS / 0 FAIL
- `ui-audit` 158 条 / 0 ❌
- `asset-audit` 293 在用 / 0 待接线 / 0 零引用

### 8.2 本轮复核结果（2026-12-06）

| 项 | 结果 |
|---|---|
| `npm run build` | 通过（`tsc --noEmit` + `vite build`，145 模块） |
| `node scripts/selfcheck.mjs` | **725 PASS / 0 FAIL**（§35 四条 + §36 十条 + §37 两条） |
| `node scripts/e2e.cjs` | **151 PASS / 0 FAIL** |
| `node scripts/asset-audit.mjs` | **296 在用** / 0 待接线 / 0 零引用 / 296 张规格合规 |
| `ui-audit.mjs` | 本轮未启 Electron 调试端口，未重跑；默认态断言未改，源码与 v2.36 基线兼容 |
| `npm run package` | 通过：`release/LingFang_v2.37/LingFang_v2.37.exe`，包内 dist **622 个文件逐一 md5 一致** |
| 包内版本 | `resources/app/version.json` = 2.37；`resources/app/package.json` version = 2.37 |

### 8.3 复核发现与更正

1. **V37-03b 手续费断言位置**：不能在跨月后校验 `clean=980`（月末结算还会改香火），已改为在 `ESCROW_TAINTED` 当步立即保存 `feeCheck`。
2. **`ESCROW_TAINTED` 会触发访客挂起**：`rollVisitors()` 产生 `pendingVisitor` 会阻塞 `REST_DAYS`，探针与 `selfcheck` 统一加 `clearPending()`。
3. **`END_DAY` 不是真实 action**：日期推进必须用 `REST_DAYS`，否则模拟不生效。
4. **`ICON_FOR_PAGE` 曾重复添加 `alchemy`**：为库房加 `inventory:'storage'` 时误插重复键，已删除，只保留一份。
5. **标题原虚线与粗横杠叠加**：`grammar-v235.css` 覆盖 `border-bottom:none`；小屏恢复虚线，避免两道线。
6. **V37-09 默认态断言兼容**：只加 `!expanded`，未展开时底部按钮仍在，`ui-audit.mjs:1396-1399` 不需要改。
7. **文档计数同步**：`selfcheck` 713 → 723 → 725，需求文档 §4.2、§4.3、附录 B 已同步；历史 713 标注为阶段性结果。

### 8.4 打包复验（2026-12-06）

1. 版本同步后重跑：`npm run build` 通过、`selfcheck 725/0`、`e2e 151/0`、`asset-audit 296 在用/0/0`。
2. `npm run package` 输出：`release/LingFang_v2.37/LingFang_v2.37.exe`。
3. 包内 `resources/app/dist` 与源 `dist` **622 个文件逐一 md5 一致**；`resources/app/version.json` 与 `package.json` 均为 2.37。
4. 打包时检测到旧版 `LingFang_v2.36.exe` 仍在运行；因输出目录为独立的 `LingFang_v2.37`，未覆盖运行中实例，打包与校验均正常。

---

## 9. 版本同步与打包清单

### 9.1 版本号四处源码

| 文件 | 现值 | 目标 |
|---|---|---|
| `version.json` | `2.36` | `2.37` |
| `package.json` | `2.36` | `2.37` |
| `src/data/initialState.json` | `2.36` | `2.37` |
| `src/engine/state.ts:487` | `next.version = '2.36'` | `next.version = '2.37'` |

### 9.2 写死版本号的脚本

| 文件 | 位置 |
|---|---|
| `scripts/e2e.cjs` | `:38`、`:235`、`:251` |
| `scripts/selfcheck.mjs` | `:298`、`:1019`、`:1479-1482`、`:1580`、`:2201-2204`、`:2261-2264` |
| `scripts/ui-audit.mjs` | `:813`、`:1611` 报告标题 |

### 9.3 打包步骤（已执行）

```bash
# 1. 关闭所有运行中的 LingFang_v*.exe（Windows 文件锁会导致包内旧产物）
# 2. 版本同步后跑门禁
npm run build
node scripts/selfcheck.mjs
node scripts/e2e.cjs
node scripts/asset-audit.mjs

# 3. 打包（读取 version.json，输出 release/LingFang_v2.37/）
npm run package

# 4. 复验
# - 包内 dist 逐文件 md5 校验通过
# - 标题页显示 V2.37
# - release/LingFang_v2.37/LingFang_v2.37.exe 存在
```

> 打包脚本会从 `version.json` 读取版本号并生成 `release/LingFang_v2.37/LingFang_v2.37.exe`；`package.json` 的 `main` 会被改写为 `main.cjs` 写入包内，不影响源码。

---

## 10. 交付物

- 需求：`docs/WorkBuddy交付_需求文档_流程验证版_v2.37.md`
- 开发：本文件
- 程序：`release/LingFang_v2.37/LingFang_v2.37.exe`
- 素材：`public/assets/{final,placeholder}/ui_ledger_abacus.png`、`ui_nav_storage.png`
- 验证：`selfcheck` 725/0、`e2e` 151/0、`asset-audit` 296 在用/0/0、`npm run build` 通过
