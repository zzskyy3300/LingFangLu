# 《散修灵坊录》流程验证版 v2.6 开发文档

> 版本：v2.6
> 对应需求文档：`docs/WorkBuddy交付_需求文档_流程验证版_v2.6.md`
> 工程根目录：`D:\zs\WINproject\LinFangLu`
> 状态：**待确认**（确认后按本文档实施）

---

## 一、开发前基线

| 项 | 值 |
|---|---|
| 工程根 | `D:\zs\WINproject\LinFangLu` |
| 技术栈 | Vite + React 18 + TypeScript + Electron 33 |
| 当前版本 | 2.5（`version.json` / `package.json` / `src/data/initialState.json` 三处一致） |
| 类型检查 | `npx tsc --noEmit` |
| 构建 | `npm run build`（= tsc --noEmit && vite build） |
| 自检 | `node scripts/selfcheck.mjs` |
| 端到端 | `node scripts/e2e.cjs` |
| UI 巡检 | `node scripts/ui-audit.mjs`（需先起带 `--remote-debugging-port` 的 Electron） |
| 打包 | `node scripts/package-portable.mjs` → `release/LingFang_v2.6/` |

基线校验（迁移后已在新目录执行，均通过）：

```
npx tsc --noEmit   → 通过
npm run build      → dist/index.html 0.40 kB, css 24.91 kB, js 329.22 kB, built in 1.08s
```

---

## 二、CR-01 顶栏常驻化

### 2.1 改动文件清单

| 文件 | 改动类型 | 说明 |
|---|---|---|
| `src/components/GlobalInfoBar.tsx` | 重构 | 扩展为 4 行，新增行3 资源条、行4 证据+听证行 |
| `src/components/AccountRoom.tsx` | 删除 | 移除 `.topbar` 与 `.stage-strip` 两块 |
| `src/App.tsx` | 修改 | 给 `GlobalInfoBar` 传入 `onHearing` |
| `src/styles/global.css` | 修改 | 常驻栏样式、行3/行4 布局、浮窗避让 |
| `src/components/ShipmentDock.tsx` | 修改 | 默认位置避开常驻栏底部 |
| `src/data/initialState.json` | 修改 | `version` → `2.6` |
| `version.json` / `package.json` | 修改 | 版本 → `2.6` |
| `scripts/ui-audit.mjs` | 修改 | 输出目录 → `sanxiu-audit-v260`；新增 A-01/A-02/A-03/A-05 断言 |

### 2.2 GlobalInfoBar.tsx — 完整新实现

```tsx
import type { GameState } from '../types/game';
import { getStage, HEAT_CONFIG, monthLabel, weatherOf } from '../engine/data';
import { heatTooltip } from '../engine/heat';
import { stageProgressText } from '../engine/stages';
import { isBlackMarketDay } from '../engine/blackMarket';
import lore from '../data/lore.json';

/**
 * v2.6 CR-01：全局常驻信息栏（布局图红框 1）。
 * 4 行全部常驻：①月份/天数/天气/热度 ②阶段进程 ③资源条 ④证据 + 仙盟听证。
 * 作为 grid 流内元素占位（不覆盖页面内容），sticky 保证滚动时始终可见。
 */
export function GlobalInfoBar({ state, onHearing }: {
  state: GameState;
  onHearing: () => void;
}) {
  const { weather } = weatherOf(state.month);
  const canHear = state.evidence.length >= 2;
  return (
    <header className="global-info-bar" data-testid="global-info-bar">
      <div className="gib-row gib-row-1">
        <span>{monthLabel(state.month)}</span>
        <span>第 {state.day}/30 天</span>
        <span>{weather}</span>
        <span className="gib-heat" title={heatTooltip()}>
          天条热度 <b className={state.heat >= HEAT_CONFIG.threshold ? 'gib-danger' : ''}>{state.heat}</b>
          <small>/{HEAT_CONFIG.threshold}</small>
        </span>
      </div>
      <div className="gib-row gib-row-2">
        <span>阶段进程：</span>
        {[1, 2, 3, 4, 5].map(n => (
          <span key={n} className={`stage-dot ${n <= state.stage ? 'done' : ''}`}>第{n}幕</span>
        ))}
        <span className="muted">· {getStage(state.stage).name}</span>
      </div>

      {/* 行3：带边框资源条（布局图样式） */}
      <div className="gib-topbar">
        <span className="brand">散修灵坊录</span>
        <span className="res" title={lore.tooltips.tainted}><i className="res-icon tainted" /> 因果 <b>{state.resources.tainted}</b></span>
        <span className="res" title={lore.tooltips.clean}><i className="res-icon clean" /> 香火 <b>{state.resources.clean}</b></span>
        <span className="res"><i className="res-icon merit" /> 功德 <b>{state.resources.merit}</b></span>
        <span className="res"><i className="res-icon karma" /> 业障 <b>{state.resources.karma}</b></span>
        {isBlackMarketDay(state.day) && <span className="res black-market-badge">黑市暗涌期</span>}
      </div>

      {/* 行4：证据计数 + 仙盟听证 */}
      <div className="gib-strip">
        <span className="muted">证据 {state.evidence.length}/3</span>
        <span className="muted" data-testid="stage-progress" style={{ marginLeft: 12 }}>{stageProgressText(state)}</span>
        <button className="small" style={{ marginLeft: 'auto' }}
          disabled={!canHear}
          title={canHear ? '查看结局要求后申请仙盟听证' : '至少需 2 份证据'}
          data-testid="hearing-open"
          onClick={onHearing}>仙盟听证</button>
      </div>
    </header>
  );
}
```

要点：

- `stageProgressText` 从 `src/engine/stages.ts` 导入（v2.5 已有）。
- `isBlackMarketDay` 从 `src/engine/blackMarket.ts` 导入。
- `lore.tooltips.tainted / .clean` 沿用 v2.5 的世界观悬停释义。
- `data-testid="stage-progress"` 与 `data-testid="hearing-open"` 保留，UI 巡检脚本依赖。
- 组件内不再引入 `dispatch`，听证按钮改为回调，由 App 统一触发确认弹窗。

### 2.3 AccountRoom.tsx — 删除两块的精确改法

**删除块 A（行3 资源条）**，位于 `AccountRoom` 返回值开头：

```tsx
      <div className="topbar">
        <span className="brand">散修灵坊录</span>
        <span className="res" title={lore.tooltips.tainted}>…</span>
        <span className="res" title={lore.tooltips.clean}>…</span>
        <span className="res">… 功德 …</span>
        <span className="res">… 业障 …</span>
        {isBlackMarketDay(state.day) && <span className="res black-market-badge">黑市暗涌期</span>}
      </div>
```

**删除块 B（行4 证据/听证）**：

```tsx
      <div className="stage-strip">
        <span className="muted">证据 {state.evidence.length}/3</span>
        <span className="muted" data-testid="stage-progress" …>{stageProgressText(state)}</span>
        <button className="small" … data-testid="hearing-open" onClick={onHearing}>仙盟听证</button>
      </div>
```

连带清理：

- `AccountRoom` 的 `Props` 中 `onHearing: () => void` 保留（签名不变，避免大范围调用点改动），但组件内不再使用它 —— 若 `tsc` 报 `noUnusedLocals` 无影响（该项为 `false`），无需额外处理。
- 移除 `isBlackMarketDay` 与 `stageProgressText` 的 import（若已无其它引用）。
- `lore` import：检查 `AccountRoom` 内是否还有其它 `lore.` 使用；若仅此处使用则一并移除，否则保留。
- 账房「丹卷」页内的「证据 N/3（E01、E02…）」明细行**不动**。

### 2.4 App.tsx — 接线

单点改动：

```tsx
{showInfoBar && <GlobalInfoBar state={state} onHearing={() => setHearingConfirm(true)} />}
```

`hearingConfirm` 状态与 `<HearingConfirmModal>` 渲染逻辑完全沿用 v2.5，不动。

账房页的 `onHearing` 传参可保留（AccountRoom 内部已不再使用），也可一并删除该 prop 以免歧义——建议删除 `onHearing` prop 并同步修改 `AccountRoom` 的 Props 与 App 调用处，保持接口干净：

```tsx
{page === 'hub' && <AccountRoom state={state} dispatch={dispatch} onNavigate={navigate} />}
```

### 2.5 global.css — 样式改动

**2.5.1 常驻栏容器**（替换 `.app-shell.in-game .global-info-bar` 现有规则）：

```css
.app-shell.in-game .global-info-bar {
  grid-area: info;
  position: sticky; top: 0; z-index: 40;
  background: var(--paper);
  border-bottom: 1px solid var(--line);
  padding: 8px 0 10px; margin-bottom: 12px;
}
```

（与原规则基本一致，仅确认背景不透明 + 有下边框，避免滚动时内容从缝隙透出。）

**2.5.2 新增行3/行4 样式**：

```css
/* v2.6 CR-01：常驻区行3 资源条 / 行4 证据与听证 */
.gib-topbar {
  display: flex; align-items: center; gap: 18px; flex-wrap: wrap;
  width: 100%;
  margin: 6px 0 4px;
  padding: 10px 14px;
  border: 1px solid var(--line);
  background: #fbfaf5;
  border-radius: 4px;
}
.gib-topbar .brand { font-size: 20px; color: var(--teal-dark); letter-spacing: 3px; }
.gib-topbar .res { display: inline-flex; align-items: center; gap: 4px; font-size: 15px; color: var(--ink-soft); }
.gib-topbar .res b { color: var(--ink); font-size: 17px; }

.gib-strip {
  display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
  padding: 2px 0;
}
```

**2.5.3 响应式补充**（在 `@media (max-width: 900px)` 块内追加）：

```css
@media (max-width: 900px) {
  .app-shell.in-game .global-info-bar { position: static; margin: 0 0 12px; }
  .gib-topbar { gap: 12px; padding: 8px 10px; }
  .gib-topbar .brand { font-size: 17px; }
}
```

**2.5.4 `.stage-strip` 保留**

原 `.stage-strip` 规则被账房页删除后已无用，可保留（无害）或删除；建议保留以防其它组件复用——实施时用 grep 确认无其它引用再决定。

### 2.6 ShipmentDock.tsx — 默认位置避让

现状默认位置逻辑（`useLayoutEffect`）：

```tsx
const side = document.querySelector('.side-column')?.getBoundingClientRect();
if (side && side.width > 0 && side.right > 0) {
  setClampedPos(side.left, side.bottom + 12);
} else { … }
```

改为在两处候选位置计算后，统一与常驻栏底部取较大值：

```tsx
// v2.6 CR-01：默认位置避开顶部常驻栏，避免遮挡行3/行4
const barBottom = document.querySelector('.global-info-bar')?.getBoundingClientRect().bottom ?? 0;
const minY = Math.max(8, barBottom + 8);
```

具体改法：在 `useLayoutEffect` 内，`side` 分支改为

```tsx
const side = document.querySelector('.side-column')?.getBoundingClientRect();
if (side && side.width > 0 && side.right > 0) {
  setClampedPos(side.left, Math.max(minY, side.bottom + 12));
} else {
  const rect = document.querySelector('.assistant')?.getBoundingClientRect();
  if (rect && rect.width > 0 && rect.right > 0) setClampedPos(rect.left, Math.max(minY, rect.bottom + 12));
  else setClampedPos(Math.max(8, window.innerWidth - 278), Math.max(minY, 200));
}
```

用户手动拖动后的位置记忆（`POS_KEY`）逻辑不动。

---

## 三、CR-02 取消 zip

**不需要改动打包脚本**——`scripts/package-portable.mjs` 本身只产出目录，zip 是历史上额外加的后处理步骤。

本次开发中：

- 打包后**不再执行**压缩 zip 的步骤。
- 交付物直接指向 `release/LingFang_v2.6/` 目录。
- `package.json` 的 `build:win:zip` 脚本保持原样（不使用即可）。

若未来需要复查，交付时用以下命令确认目录内容完整：

```bash
ls release/LingFang_v2.6/ | head -20
# 需含 LingFang_v2.6.exe、ffmpeg.dll、resources/、locales/
```

---

## 四、CR-03 工程迁移

### 4.1 已完成

```bash
# 源码
cp -r <旧>/src <旧>/scripts <旧>/electron <旧>/public  D:/zs/WINproject/LinFangLu/
cp <旧>/{index.html,package.json,tsconfig.json,vite.config.ts,version.json,README.md}  D:/zs/WINproject/LinFangLu/
cp -r <旧>/node_modules  D:/zs/WINproject/LinFangLu/          # 607MB，36s 完成

# 历史文档（26 份）
cp D:/Downloads/WorkBuddy交付_*_流程验证版_*.md  D:/zs/WINproject/LinFangLu/docs/
cp D:/Downloads/散修灵坊录_v2.*_游戏流程与攻略.md   D:/zs/WINproject/LinFangLu/docs/
```

迁移后校验：`npx tsc --noEmit` 通过、`npm run build` 通过。

### 4.2 待改的脚本路径

`scripts/ui-audit.mjs` 第 9 行：

```js
const OUT = 'C:/Users/zs/AppData/Local/Temp/sanxiu-audit-v250';
```

改为：

```js
const OUT = 'C:/Users/zs/AppData/Local/Temp/sanxiu-audit-v260';
```

### 4.3 目录结构（新工程根）

```
D:\zs\WINproject\LinFangLu\
├─ src/            源码（96 文件）
├─ scripts/        自检/e2e/ui-audit/打包脚本（7 文件）
├─ electron/       Electron 主进程 main.cjs
├─ public/         静态资源与背景图
├─ docs/           全部需求/开发文档 + 攻略（26 → 28 份）
├─ dist/           构建产物
├─ release/        打包产物（本次新增 LingFang_v2.6/）
├─ node_modules/
└─ index.html / package.json / tsconfig.json / vite.config.ts / version.json / README.md
```

---

## 五、版本号与数据

三处版本号同步为 `2.6`：

| 文件 | 字段 |
|---|---|
| `version.json` | `"version": "2.6"` |
| `package.json` | `"version": "2.6"` |
| `src/data/initialState.json` | `"version": "2.6"` |

`src/engine/state.ts` 中 `migrate()` 里的 `next.version = '2.3.4'` 同步改为 `'2.6'`（迁移旧档时写入新版本号）。

**存档兼容性**：本次不改数据结构，旧档迁移逻辑不动，仅版本号字符串更新。

---

## 六、测试计划

### 6.1 自检（selfcheck.mjs）

现有 214 项断言全部应保持通过。**注意**：以下两处断言需同步更新版本号字符串：

- `ok(initial.version === '2.3.4', '初始存档版本为 2.3.4')` → 改为 `'2.6'`
- e2e 中 `ok(s.version === '2.3.4' …)` 两处 → 改为 `'2.6'`

**新增 v2.6 断言**（自检层面，能测纯逻辑的部分）：

```
✓ v2.6：初始状态版本为 2.6
✓ v2.6：GlobalInfoBar 结构含行1/行2/行3/行4 四类节点（data-testid 齐全）
```

### 6.2 端到端（e2e.cjs）

现有 96 项断言保持通过，版本号断言同步更新。

### 6.3 UI 巡检（ui-audit.mjs）

**新增 A-01/A-02/A-03/A-05 四项**：

**A-01 多页面 4 行齐全**——在巡检脚本中新增一个循环，对每个页面执行「点击导航 → 抓取 body.innerText → 断言四类文本齐全」：

```js
const GIB_ROWS = [
  { key: '行1-月份',   test: s => /第\s*\d+\/30\s*天/.test(s) },
  { key: '行2-阶段',   test: s => s.includes('阶段进程') && s.includes('第1幕') },
  { key: '行3-资源条', test: s => s.includes('散修灵坊录') && s.includes('香火') && s.includes('因果') },
  { key: '行4-证据',   test: s => /证据\s*\d+\/3/.test(s) && s.includes('仙盟听证') },
];
```

遍历页面清单（通过点击左侧导航按钮切换）：

```js
const PAGES = ['账房', '榜文墙', '药材铺', '功德堂', '坊市 · 救急', '驿传', '丹方录', '人脉', '弟子', '访客订单', '声望榜', '破产救济', '设置'];
```

每页断言 4 行全部命中 → 任一缺失即报 ❌。

**A-02 账房页无重复**：

```js
const brandCount = (body.match(/散修灵坊录/g) || []).length;
// 标题页标题也含「散修灵坊录」，故在账房页断言 brandCount === 1
```

**A-03 非账房页听证按钮可用**：

切到「丹方录」页 → 点击 `data-testid="hearing-open"` → 断言 `[data-testid=hearing-rules]` 出现 → 点「再想想」关闭。

**A-04 行3 视觉**：

```js
const box = await evaluate(`(()=>{const e=document.querySelector('.gib-topbar');if(!e)return null;const s=getComputedStyle(e);return {border:s.borderTopWidth, radius:s.borderTopLeftRadius, bg:s.backgroundColor, w:e.getBoundingClientRect().width};})()`);
// 断言 border >= 1px、radius > 0、宽度接近容器宽度
```

**A-05 滚动后仍常驻**：

```js
await evaluate(`window.scrollTo(0, 600)`);
await sleep(300);
const visible = await evaluate(`(()=>{const e=document.querySelector('[data-testid=global-info-bar]');if(!e)return false;const r=e.getBoundingClientRect();return r.top>=0 && r.bottom<=window.innerHeight+2;})()`);
```

### 6.4 交互回归（CDP 手工脚本）

沿用 v2.5 的弹窗交互测试模式（`C:/Users/zs/AppData/Local/Temp/` 下的临时脚本），新增两条：

- 切到非账房页后，证据 <2 时「仙盟听证」按钮为 `disabled`。
- 注入 `evidence: ['E01','E02','E03']` 后，非账房页按钮可点并弹出确认窗。

### 6.5 执行顺序

```bash
cd D:/zs/WINproject/LinFangLu
npx tsc --noEmit          # 1. 类型检查
node scripts/selfcheck.mjs  # 2. 自检（应全绿）
node scripts/e2e.cjs        # 3. 端到端（应全绿）
npm run build               # 4. 构建
node scripts/package-portable.mjs   # 5. 打包 → release/LingFang_v2.6/
# 6. 起 Electron（带调试端口）→ node scripts/ui-audit.mjs
```

---

## 七、交付物

| 交付物 | 路径 |
|---|---|
| 便携版（整目录） | `D:\zs\WINproject\LinFangLu\release\LingFang_v2.6\LingFang_v2.6.exe` |
| 需求文档 | `D:\zs\WINproject\LinFangLu\docs\WorkBuddy交付_需求文档_流程验证版_v2.6.md` |
| 开发文档 | `D:\zs\WINproject\LinFangLu\docs\WorkBuddy交付_开发文档_流程验证版_v2.6.md` |

**不再交付 zip**。交付说明需注明：整目录拷贝，勿单独拷 exe（缺 `ffmpeg.dll` 会启动失败）。

---

## 八、实施步骤清单

1. 版本号三处 + `migrate()` 统一改为 `2.6`。
2. 重写 `GlobalInfoBar.tsx` 为 4 行结构。
3. 精简 `AccountRoom.tsx`：删 `.topbar`、删 `.stage-strip`、清理 import、去掉 `onHearing` prop。
4. `App.tsx` 接线：`GlobalInfoBar` 传 `onHearing`；`AccountRoom` 去掉 `onHearing`。
5. `global.css` 新增 `.gib-topbar` / `.gib-strip` 样式与响应式补充。
6. `ShipmentDock.tsx` 默认位置避开常驻栏底部。
7. `ui-audit.mjs`：输出目录改 v260；新增 A-01~A-05 断言。
8. `selfcheck.mjs` / `e2e.cjs`：更新版本断言，新增 v2.6 结构断言。
9. 全量测试 → 构建 → 打包 → UI 巡检 → 交付。
10. 写入工作日志 `D:\zs\WINproject\LinFangLu\.workbuddy\memory\2026-11-26.md`。
