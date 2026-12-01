# 《散修灵坊录》WorkBuddy 交付开发文档 · 流程验证版 v2.19

日期：2026-11-30
基线：v2.18（`release/LingFang_v2.18`）
对应需求：`docs/WorkBuddy交付_需求文档_流程验证版_v2.19.md`
状态：**已确认，执行中**

---

## 零、总改动清单

| 编号 | 文件 | 动作 |
|---|---|---|
| CR-01 | `src/components/NavRail.tsx` | 移 1 行 |
| CR-02 | `src/styles/global.css` | 改 8 条规则 |
| CR-03 | `public/assets/final/dock_road.png`（新）<br>`public/assets/placeholder/dock_road.png`（新）<br>`src/components/ShipmentDock.tsx`<br>`src/styles/global.css` | 新资源 + 样式 |
| CR-04 | `src/engine/state.ts`<br>`src/engine/contracts.ts` | 引擎逻辑 |
| CR-05 | `src/components/ContractBoard.tsx`<br>`src/engine/contracts.ts` | 引擎 + UI |
| CR-06 | `scripts/selfcheck.mjs`<br>`scripts/e2e.cjs`<br>`scripts/ui-audit.mjs` | 断言 |
| CR-07 | `version.json`<br>`package.json`<br>`src/data/initialState.json`<br>`src/engine/state.ts`<br>`scripts/*.mjs` | 版本号 |

---

## 一、CR-01 功德堂归组

### 1.1 `src/components/NavRail.tsx`

**改 1**：第 17–21 行 `INNER_LINKS` 数组，末尾追加功德堂：

```ts
/** v2.13：玄圃玉小世界组内的子项（丹方录、药材园、灵仆在此组内）
 *  v2.19 CR-01：功德堂归入本组 */
const INNER_LINKS: { page: string; label: string }[] = [
  { page: 'codex', label: '丹方录' },
  { page: 'herbShop', label: '药材园' },
  { page: 'disciples', label: '灵仆' },
  { page: 'merit', label: '功德堂' },
];
```

**改 2**：第 24–34 行 `LINKS` 数组，**删除** `{ page: 'merit', label: '功德堂' }` 这一行，其余项与顺序不变：

```ts
const LINKS: { page: string; label: string; count?: boolean }[] = [
  { page: 'contract', label: '榜文墙' },
  { page: 'market', label: '坊市 · 救急' },
  // ... 其余不变
];
```

> `page: 'merit'` 的路由与 `MeritHall` 组件**不动**。DOM 上 `.nav-group[data-testid="nav-group-xuanpu"]` 内出现「功德堂」按钮即为通过。

---

## 二、CR-02 深底浅字可读性

### 2.1 判定口径

- **全局描边不动**（`html, body, #root` 的白色描边保留，浅底深字场景依赖它）。
- **深底浅字元素**逐处关闭描边：`text-shadow: none`。
- **深底浅字标签**去加粗：`font-weight` 从 700 降到 500。
- 字号 < 12px 的提到 12–13px。
- 配色**不改**。

### 2.2 `src/styles/global.css` 逐条改动

| 行号 | 选择器 | 原值 | 新值 |
|---|---|---|---|
| 151 | `.tabs button.active` | `background: var(--gold); border-color: var(--gold); color: #fff;` | 追加 `text-shadow: none; font-weight: 500;` |
| 362 | `button.assistant-topic.active` | `background: var(--gold); border-color: var(--gold); color: #fff;` | 追加 `text-shadow: none; font-weight: 500;` |
| 430–434 | `.count-chip` | 12px / `--teal-dark` / `#fff` | 追加 `text-shadow: none;`（字号保持 12） |
| 464–467 | `.workshop-point .sprite` | 11px / `--teal` / `#fff` | 追加 `text-shadow: none;`，字号 11 → 12 |
| 490–493 | `.black-market-badge` | 12px / `#4a2340` / `#ffe6a8` | 追加 `text-shadow: none; font-weight: 500;`，字号 12 → 13 |
| 557 | `.dock-badge` | 12px / `#b8452f` / `#fff` | 追加 `text-shadow: none; font-weight: 500;`，字号 12 → 13 |
| 583 | `.dock-failed-tag` | `background: var(--red); color: #fff;` | 追加 `text-shadow: none; font-weight: 500;` |
| 678–685 | `.dock-drag-handle` / `.dock-drag-title` | 14px / `--teal-dark` / `#fffdf6` / `font-weight:700` | `.dock-drag-handle` 追加 `text-shadow: none;`；`.dock-drag-title` 的 `font-weight: 700` → `500`；`.dock-drag-grip` 的 `font-weight: 700` → `500` |

**写法示例**（`.black-market-badge`）：

```css
/* v2.19 CR-02：深底浅字，关白色描边、去加粗、字号微调，避免笔画被吃掉 */
.black-market-badge {
  display: inline-block; padding: 2px 8px; border-radius: 10px;
  background: #4a2340; color: #ffe6a8; font-size: 13px;
  text-shadow: none; font-weight: 500;
}
```

### 2.3 明确不改

- `.panel h2` / `.card .title` / `.modal h2` / `.dock-name` 等标题与正文的加粗**保留**。
- `.tag` 系列（浅底深字）**不动**。
- `.warn-text` 等红字浅底**不动**。
- 浅底场景的全局白描边**保留**。

---

## 三、CR-03 运单浮窗道路图

### 3.1 生图

**脚本**：`E:\AI_Video\_work\linfang_gen_road.py`（新建，参照 `linfang_gen_mod6.py` 的流程）

- 模型：MiniMax H3 Image（`build_minimax`）
- 尺寸：**1024 × 256**（4:1 横向长条）
- 输出：`_work/linfang_road_out/dock_road.png`
- 后处理：提亮 1.10 / 降饱和 0.78 / 降对比 0.86（同 mod6，保证浮窗文字压得住）

**提示词要点**：古风山驿道，路面自左向右横贯中央，两侧山石草木，主体居中，浅色水墨淡彩，无任何文字。

### 3.2 落位

同时复制到：
- `D:\zs\WINproject\LinFangLu\public\assets\final\dock_road.png`
- `D:\zs\WINproject\LinFangLu\public\assets\placeholder\dock_road.png`

### 3.3 `src/styles/global.css` — `.dock-track`

```css
/* v2.19 CR-03：浮窗行程轨道改用古风驿道精细图铺底 */
.dock-track {
  position: relative; height: 34px; margin: 2px 0;
  background-image: url('/assets/final/dock_road.png');
  background-size: 100% 100%; background-position: center; background-repeat: no-repeat;
  border-radius: 3px;
}
.dock-track::before {
  content: ''; position: absolute; inset: 0; border-radius: 3px;
  background: linear-gradient(90deg, rgba(255,253,247,.62) 0%, rgba(255,253,247,.18) 100%);
  pointer-events: none;
}
.dock-track svg { display: none; }
.dock-walker { position: absolute; bottom: 6px; ... }  /* 不变 */
```

> `.dock-walker` 的 `left: calc(pct% - 11px)` 逻辑**不变**，仍压在道路图上沿百分比移动。

### 3.4 `src/components/ShipmentDock.tsx`

`.dock-track` 的 JSX **不变**（仍只有 `.dock-walker`）。仅更新注释：

```tsx
{/* v2.19 CR-03：行程轨道改为古风驿道精细图铺底（CSS background），运输工具图标仍按进度压在路上 */}
```

---

## 四、CR-04 + CR-05 榜文引擎（核心）

### 4.1 `src/engine/contracts.ts` 新增导出

在 `generateContracts` 之后新增：

```ts
/**
 * v2.19 CR-05：未接榜文交期已到（dueMonth <= 当前月）→ 直接作废，不惩罚。
 * 已接榜文不在此处理（仍由 doAudit 的逾期罚则处理）。
 * 返回被作废的条数。
 */
export function expireStaleContracts(state: GameState): number {
  let n = 0;
  for (const c of state.contracts) {
    if (c.status === 'available' && c.dueMonth <= state.month) {
      c.status = 'expired';
      n++;
    }
  }
  return n;
}
```

在 `refillContracts` 之后新增：

```ts
/**
 * v2.19 CR-04：跨月补榜文。
 * 1) 清理 expired（避免数组无限膨胀）
 * 2) 补足每类至 perFaction 份可接（交期必须在当前月之后）
 * 3) 若某分类因宗门关系 <= 20 被替换为商会大宗导致为空，则该分类补 1 份（保持分类存在）
 * 返回新增条数。
 */
export function replenishContracts(state: GameState): number {
  // 清理过期
  state.contracts = state.contracts.filter(c => c.status !== 'expired');

  const types: ContractFaction[] = ['sect', 'guild', 'ghost'];
  let added = 0;
  for (const rawType of types) {
    const avail = state.contracts.filter(c => c.status === 'available' && c.faction === rawType);
    const need = Math.max(0, CONTRACT_RULES.perFaction - avail.length);
    for (let i = 0; i < need; i++) {
      const c = makeContract(state, rawType, state.contracts.length + added, false);
      // 交期必须严格晚于当前月
      if (c.dueMonth <= state.month) c.dueMonth = state.month + randInt(1, 3);
      state.contracts.push(c);
      added++;
    }
  }
  return added;
}
```

> **注意**：`replenishContracts` 按 `faction` 字段分类补货，**不**走 `generateContracts` 的「宗门 ≤20 替换为 guild」逻辑，因此宗门分类永远有榜文，不会出现空分类。

### 4.2 `src/engine/state.ts` — `ensureContracts` 改造

原实现（第 433–440 行）只在开局调用，且不清理过期。改为：

```ts
/** v2.19 CR-04：进入榜文墙 / 跨月时补榜文；CR-05：过期未接榜文即时作废 */
function ensureContracts(state: GameState) {
  // CR-05：交期已到/已过的未接榜文直接作废，不显示、不惩罚
  expireStaleContracts(state);
  // CR-04：清理 expired + 补足每类
  const added = replenishContracts(state);
  if (added > 0) log(state, `榜文墙新贴出 ${added} 份榜文`);
  state.flags.contractsGeneratedForMonth = state.month;
}
```

> 这里**不再用 `contractsGeneratedForMonth` 做闸门**，改为每次调用都保证「每类满额」。这保证：
> - 开局：3 类 × 5 = 15 份；
> - 跨月：旧榜文逐步过期作废，新榜文补进来，每类恒为 5 份。

### 4.3 `src/engine/state.ts` — `doAudit` 挂接

在 `doAudit` 内，**月份推进之后**（`state.month += 1` 之后）调用 `ensureContracts(state)`，这样新月份的榜文立刻就位。

```ts
  // 月份推进（天时取模循环，无月数上限）
  state.month += 1;
  state.day = overflow + 1;
  ...
  // v2.19 CR-04/CR-05：跨月补榜文（新月榜文立即到位，榜墙不空）
  ensureContracts(state);
```

### 4.4 `src/engine/state.ts` — `START_PLAY` 调用点

保持 `ensureContracts(next)` 调用不变（新开局即为满额）。

### 4.5 `src/engine/state.ts` — 导入

```ts
import {
  generateContracts, refillContracts, dispatch as dispatchShipment, arrive,
  canAccept, contractLabel, applyFaction, factionKeyOf, isContractInTransit,
  expireStaleContracts, replenishContracts
} from './contracts';
```

### 4.6 已接榜文逾期罚则（**不动**）

`doAudit` 中原有的：

```ts
state.contracts.forEach(c => {
  const overdue = c.dueMonth < auditMonth;
  if (c.status === 'accepted' && overdue) { c.status = 'expired'; 声望 -5; 关系 -5; 月志 }
  else if (c.status === 'available' && overdue) { c.status = 'expired'; }
});
```

**保留**（这是回归红线）。只是 `available` 分支的 `status = 'expired'` 现在会被 `replenishContracts` 清理掉，不再堆积。

> 注意 `doAudit` 中 `available` 的作废条件是 `c.dueMonth < auditMonth`（严格小于），而 `expireStaleContracts` 用 `<= state.month`。两者口径的差异：`dueMonth === state.month`（本月到期）应当**仍可接**（本月内交付不算逾期）。所以 `expireStaleContracts` 的条件改为 **`c.dueMonth < state.month`**（严格小于，与引擎逾期判定一致）。

> **修正**：CR-05 最终口径 = **交期已过（`dueMonth < 当前月`）才作废**；本月内到期（`dueMonth === 当前月`）仍显示可接。这与「抵达时 `ct.dueMonth < state.month` 才算逾期」的判定**完全同源**，避免玩家接到当月到期的榜文却被判逾期。

```ts
export function expireStaleContracts(state: GameState): number {
  let n = 0;
  for (const c of state.contracts) {
    if (c.status === 'available' && c.dueMonth < state.month) {
      c.status = 'expired';
      n++;
    }
  }
  return n;
}
```

### 4.7 `src/components/ContractBoard.tsx`

```tsx
// v2.19 CR-05：只显示「未过期且可接」的榜文，计数与列表同源
const available = state.contracts.filter(c => c.status === 'available' && c.dueMonth >= state.month);
```

空分类文案（Q4 = C）：

```tsx
{list.length === 0 && <div className="muted">下月再议</div>}
```

「可接 N 份」继续用 `list.length`（已与渲染列表同源）。

### 4.8 「可接 0 份却列出卡片」的根因修复

现状代码中标题用 `list.length`、渲染也用 `list`，二者本就同源；截图 B 的矛盾来自旧版本。v2.19 额外加一条**结构化防回归**：`ContractBoard` 把过滤后的列表放进 `data-available-count` 属性，UI 巡检据此断言标题数字 == 卡片数。

```tsx
<div className="section-head" data-available-count={list.length} data-faction={g.key}>
```

---

## 五、CR-06 自检与巡检断言

### 5.1 `scripts/selfcheck.mjs`

**新增导出**（在 esbuild `stdin.contents` 里加一行）：

```
export { expireStaleContracts, replenishContracts } from './src/engine/contracts.ts';
```

**新增断言块**（放在 v2.18 断言之后）：

```js
// ===== v2.19 CR-01~CR-07 =====
{
  // CR-01：功德堂在 INNER_LINKS
  const navSrc = readFileSync(resolve(root, 'src/components/NavRail.tsx'), 'utf8');
  const innerBlock = navSrc.slice(navSrc.indexOf('const INNER_LINKS'), navSrc.indexOf('const LINKS'));
  const linksBlock = navSrc.slice(navSrc.indexOf('const LINKS'), navSrc.indexOf('export function NavRail'));
  ok(innerBlock.includes("page: 'merit'") && !linksBlock.includes("page: 'merit'"),
    'v2.19 CR-01：功德堂已归入玄圃玉小世界组（INNER_LINKS）');

  // CR-02：深底浅字规则均含 text-shadow: none
  const css = readFileSync(resolve(root, 'src/styles/global.css'), 'utf8');
  const deepDarkSelectors = ['.black-market-badge', '.dock-badge', '.dock-drag-handle', '.dock-failed-tag', '.count-chip', '.tabs button.active', 'button.assistant-topic.active'];
  for (const sel of deepDarkSelectors) {
    const i = css.indexOf(sel);
    const block = i >= 0 ? css.slice(i, css.indexOf('}', i) + 1) : '';
    ok(block.includes('text-shadow: none'), `v2.19 CR-02：${sel} 已关闭白色描边`);
  }
  ok(/\.workshop-point \.sprite\s*\{[^}]*text-shadow:\s*none/.test(css), 'v2.19 CR-02：.workshop-point .sprite 已关闭白色描边');
  ok(!/\.dock-drag-title\s*\{[^}]*font-weight:\s*700/.test(css), 'v2.19 CR-02：.dock-drag-title 已去加粗');

  // CR-03：道路图落位
  ok(existsSync(join('public/assets/final', 'dock_road.png')), 'v2.19 CR-03：dock_road.png 已落位 final/');
  ok(existsSync(join('public/assets/placeholder', 'dock_road.png')), 'v2.19 CR-03：dock_road.png 已落位 placeholder/');

  // CR-04：连续 12 个月，榜墙恒不空
  const s = E.freshState();
  E.expireStaleContracts(s);
  E.replenishContracts(s);
  let empties = 0;
  for (let m = 1; m <= 12; m++) {
    s.month = m;
    E.expireStaleContracts(s);
    E.replenishContracts(s);
    const avail = s.contracts.filter(c => c.status === 'available');
    const byFaction = ['sect', 'guild', 'ghost'].map(f => avail.filter(c => c.faction === f).length);
    if (avail.length === 0 || byFaction.some(n => n === 0)) empties++;
  }
  ok(empties === 0, 'v2.19 CR-04：连续 12 个月榜文墙每类恒有可接榜文');

  // CR-05：榜文墙不含交期已过的可接榜文
  const s2 = E.freshState();
  s2.month = 6;
  E.expireStaleContracts(s2);
  E.replenishContracts(s2);
  const stale = s2.contracts.filter(c => c.status === 'available' && c.dueMonth < s2.month);
  ok(stale.length === 0, 'v2.19 CR-05：可接榜文中不含交期已过的条目');

  // CR-07：版本号四处同步
  ok(read('version.json').version === '2.19', 'v2.19 CR-07：version.json 为 2.19');
  ok(read('package.json').version === '2.19', 'v2.19 CR-07：package.json 为 2.19');
  ok(initial.version === '2.19', 'v2.19 CR-07：initialState.json 为 2.19');
  ok(migrateSeg.includes("next.version = '2.19'"), 'v2.19 CR-07：migrate 升级版本号为 2.19');
}
```

### 5.2 `scripts/e2e.cjs`

- 版本断言 `'2.18'` → `'2.19'`（3 处：第 38、170、186 行）。
- **新增**端到端用例：用真实 reducer 推进 12 个月，每个月断言榜墙可接榜文 > 0，且榜墙中无 `dueMonth < month` 的 available 榜文。

### 5.3 `scripts/ui-audit.mjs`

- 版本 `'2.18'` → `'2.19'`（第 58、474、589 行）。
- **新增巡检项**：
  1. `.black-market-badge` / `.dock-drag-title` 的 `getComputedStyle` 断言 `textShadow === 'none'` 且 `fontWeight !== '700'`；
  2. 「功德堂」按钮的 DOM 祖先中存在 `[data-testid="nav-group-xuanpu"]`；
  3. 榜文墙每个 `.section-head[data-available-count]` 的数字 == 该分类下 `.card` 数量；
  4. `.dock-track` 的 `background-image` 含 `dock_road.png`。

---

## 六、CR-07 版本号四处同步

| 文件 | 改法 |
|---|---|
| `version.json` | `"version": "2.18"` → `"2.19"` |
| `package.json` | `"version": "2.18"` → `"2.19"` |
| `src/data/initialState.json` | `"version": "2.18"` → `"2.19"` |
| `src/engine/state.ts` | `next.version = '2.18';` → `next.version = '2.19';`（第 364 行） |
| `scripts/selfcheck.mjs` | 第 292、1002 行断言改 `2.19` |
| `scripts/e2e.cjs` | 第 38、170、186 行改 `2.19` |
| `scripts/ui-audit.mjs` | 第 58、474、589 行改 `2.19` |

窗口标题在 `electron/main.cjs`，读取 `version.json`，**通常无需改**；打包后确认标题为「散修灵坊录 · 流程验证版 v2.19」。

---

## 七、回归红线（一条都不能破）

1. **已接榜文逾期**：月末作废 + 声望 -5 + 关系 -5 + 月志「榜文逾期」（`doAudit` 原有分支）。
2. **接令补货**：接令后 `refillContracts` 自动补货，每类 ≤ 5 份。
3. **熟客锁定**：`forceLoyalNext` + 赠礼熟客试用，每月每类一次。
4. **宗门关系 ≤ 20**：宗门榜文替换为商会大宗（`generateContracts` 原有逻辑不变）。
5. **抵达逾期半价**：`ct.dueMonth < state.month` 时酬劳 ×50%。

---

## 八、执行顺序

1. CR-01（NavRail）
2. CR-02（global.css）
3. CR-04/CR-05（contracts.ts + state.ts + ContractBoard.tsx）
4. CR-03（生图 + 落位 + CSS + 注释）
5. CR-07（版本号四处）
6. CR-06（三个脚本断言）
7. `npx tsc --noEmit` → `node scripts/selfcheck.mjs` → `node scripts/e2e.cjs` → `npm run build`
8. `node scripts/package-portable.mjs` → `release/LingFang_v2.19/`
9. UI 巡检（`AUDIT_PORT=9224 node scripts/ui-audit.mjs`）

---

## 九、交付说明模板

> **《散修灵坊录》流程验证版 v2.19**
>
> 交付目录：`release/LingFang_v2.19/`（**整目录拷贝，不要单独拷 exe**）
>
> 本版改动：
> 1. 左侧菜单「功德堂」归入「玄圃玉小世界」栏
> 2. 深底浅字标签全部关闭白色描边、去加粗，字迹更清晰
> 3. 运单浮窗行程轨道改用古风驿道精细图
> 4. 跨月自动补榜文，榜文墙不再空
> 5. 交期已过的未接榜文直接作废，不再显示
