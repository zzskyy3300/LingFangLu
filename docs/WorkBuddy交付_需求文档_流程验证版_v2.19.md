# 《散修灵坊录》WorkBuddy 交付需求文档 · 流程验证版 v2.19

日期：2026-11-30
基线：`release/LingFang_v2.18`（v2.18 流程验证版，源码在 `D:\zs\WINproject\LinFangLu`）
来源：附件 `D:\zs\WINproject\需求文档\灵坊录-修改意见7.docx`（含 2 张游戏截图）
状态：**待确认，确认后开发**

---

## 一、附件原文逐条转录

### 第 1 条

> 1、左边菜单的功德堂也归类到玄圃玉小世界栏里。

配图 1（截图 A）：左侧导航栏「玄圃玉小世界」框内依次为 客卷 / 货卷 / 因果台 / 丹仓 / 丹方录 / 药材田 / 灵作；框外「修玄观」栏第一个就是 **功德堂**。

### 第 2 条

> 2、红圈标起来的字看不清，应该是使用了加粗引起的，以后不要用加粗字体了。再查找一下有没有其他类似的问题。还有上面的黑市暗涌期几个字也是不太清楚，是不是也是加粗字体的原因，还是加了白色边框的原因？
>
> 另外运单浮窗以前是有虚线表示运输道路的，没有了虚线以后，用MiniMax生成一张精细图片道路图片表示道路。

配图 1（截图 A）中两处红圈/红箭头标注：
- **红圈 1**：驿传页运单卡片标题行最右端的紫底标签「黑市暗涌」—— 白字压深紫底，字形糊成一团。
- **红箭头**：右下角运单浮窗的深青绿标题条「运单浮窗」—— 白字压深底同样发糊。
- 顶栏资源条右端的「黑市暗涌期」紫底标签，用户也点名「不太清楚」。

### 第 3 条

> 3、会有没有榜单的情况，查询一下是什么原因。另外有些榜单的交货期已经为当月之前的，接了交货就会过期，就直接作废掉，不要出现。

配图 2（截图 B）：榜文墙「第五月」，三个分类标题都显示 **「可接 0 份」**，正文却仍列出三张卡片（拾云观宗门 / 凡人商会 / 鬼市各一张），且每张卡片的「交期」都写着已经过去的月份。

---

## 二、现状核查结论（已逐条比对 v2.18 源码）

### 2.1 第 1 条：功德堂归组 —— 属实，需要改

`src/components/NavRail.tsx` 现状：

| 分组 | 成员 |
|---|---|
| 玄圃玉小世界（框内） | 客卷 / 货卷 / 因果台 / 丹卷（HUB_TABS）+ 丹方录 / 药材园 / 灵仆（INNER_LINKS） |
| 框外并列（LINKS） | 榜文墙 / **功德堂** / 坊市·救急 / 驿传 / 人脉 / 访客订单 / 声望榜 / 破产救济 / 设置 |

功德堂（`page: 'merit'`）确实在框外，需移入 `INNER_LINKS`。截图 A 显示的成员名（因果台 / 丹仓 / 灵作）与当前代码略有出入（因果卷 / 丹卷 / 灵仆），属截图版本差异，**本次只按文字意见调整归组，不改菜单文案**。

### 2.2 第 2 条：字看不清 —— 属实，根因已定位

**根因不是「加粗」一个因素，而是三个叠加**：

1. **全局白色描边（主因）**
   `src/styles/global.css` 第 19–29 行给 `html, body, #root` 设了白色描边：

   ```css
   text-shadow:
     1px 1px 0 rgba(255,255,255,.95), -1px 1px 0 rgba(255,255,255,.95),
     1px -1px 0 rgba(255,255,255,.95), -1px -1px 0 rgba(255,255,255,.95),
     0 0 5px rgba(255,255,255,.9);
   ```

   白字本身就接近白色，1px 白色描边 + 5px 白色辉光会**从四周吃掉笔画**，深底上尤其明显（浅底深字上这层描边是有益的，所以不能全局删）。

2. **深底浅字元素没有关闭描边**
   扫描全部「深底浅字」规则，共 11 处，其中 8 处**未设 `text-shadow: none`**，在深底上直接吃了上面的白色描边：

   | 选择器 | 底色 | 字色 | 现状 |
   |---|---|---|---|
   | `.black-market-badge`（顶栏「黑市暗涌期」） | `#4a2340` 深紫 | `#ffe6a8` | 吃描边 → 用户点名 |
   | `.dock-badge`（浮窗「急报」） | `#b8452f` 朱红 | `#fff` | 吃描边 |
   | `.dock-drag-handle`（浮窗标题条「运单浮窗」） | `--teal-dark` | `#fffdf6` | 吃描边 → 红箭头指向处 |
   | `.count-chip` | `--teal-dark` | `#fff` | 吃描边 |
   | `.workshop-point .sprite` | `--teal` | `#fff` | 吃描边 |
   | `.dock-failed-tag` | `--red` | `#fff` | 吃描边 |
   | `.tabs button.active` / `button.assistant-topic.active` | `--gold` | `#fff` | 吃描边 |
   | `button`（全局按钮） | `--teal-dark` | `#f5f2e8` | 已有 `text-shadow: none`（第 44 行），✅ |

   注：`.dock-badge`（朱红底）与 `.black-market-badge`（深紫底）就是截图 A 里红圈标的两个紫底/红底标签。

3. **加粗加重笔画粘连（次因）**
   截图 A 红圈标签与浮窗标题条同时叠加了 `font-weight: 700`。`.dock-drag-title` 第 685 行确实是 `font-weight: 700`。

**用户「以后不要用加粗字体了」的诉求落点**：指**深底浅字的小字号标签**不再用加粗；正文与标题的加粗属于正常排版层级（`.panel h2`、`.card .title` 等），不应一刀切删除，否则全站层级会塌掉。需求文档按此口径写。

### 2.3 第 2 条附项：运单浮窗道路图 —— 属实，需要新资源

v2.17 已移除浮窗内的 SVG 虚线曲线（`ShipmentDock.tsx` 第 80 行注释、`.dock-track svg { display: none; }`），改为「运输工具图标压在进度条上」。用户希望**用一张精细道路图替代原来的虚线示意**，明确要求用 MiniMax 生成。

本机已有生图环境：`E:\AI_Video\ComfyUI_windows_portable` + MiniMax H3 Image，v2.17 的 `dock_sect/guild/ghost.png` 三张即由此产出（脚本 `E:\AI_Video\_work\linfang_gen_mod6.py`）。

### 2.4 第 3 条：榜单问题 —— 属实，**根因是致命级 bug，已实测复现**

用真实引擎跑了 14 个月模拟，结果：

```
月1: 可接=15 (sect5/guild5/ghost5)   交期已过的可见榜文=0
月3: 可接=15                          交期已过的可见榜文=1
月5: 可接=12 (sect4/guild4/ghost4)   交期已过的可见榜文=4
月7: 可接=5  (sect0/guild3/ghost2)   交期已过的可见榜文=3
月9: 可接=0  (sect0/guild0/ghost0)   expired 累计=15
```

**根因 1（导致「可接 0 份」）——跨月不补榜文**

`src/engine/state.ts` 第 433–440 行：

```ts
function ensureContracts(state: GameState) {
  if (!state.flags.contractsGeneratedForMonth || state.flags.contractsGeneratedForMonth !== state.month) {
    const generated = generateContracts(state);
    const existing = state.contracts.filter(c => c.status === 'available' || c.status === 'accepted');
    state.contracts = [...existing, ...generated];
    state.flags.contractsGeneratedForMonth = state.month;
  }
}
```

`ensureContracts` **只在 `START_PLAY`（开局）调用一次**（state.ts:743）。每月的 `doAudit` 只把过期的榜文标成 `expired`，**从不重新生成新榜文**。于是：开局 15 份 → 每月到期作废一批、少一批 → 第 9 月榜墙彻底空掉。

另外 `generateContracts` 生成时 `dueMonth = state.month + randInt(1, 6)`，即交期最短 1 个月；而月末作废判定是 `c.dueMonth < auditMonth`。两者叠加，旧榜文不断累积过期，可接池持续枯竭。

**根因 2（导致「交期已过还挂着」）——榜文墙不过滤过期项**

`src/components/ContractBoard.tsx` 第 21 行：

```ts
const available = state.contracts.filter(c => c.status === 'available');
```

只按 `status` 过滤，**不过滤 `dueMonth`**。所以交期已过的榜文仍显示为「可接」，玩家接了必然在抵达时按 `overdue` 半价结算（`contracts.ts` 第 282 行 `const overdue = ct.dueMonth < state.month;`），凭空损失一半酬劳并背声望 -5、关系 -5。

**根因 3（截图 B 的显示矛盾）——计数与列表不同源**

截图 B 里标题写「可接 0 份」但下面还有三张卡片。`ContractBoard.tsx` 第 51 行标题用 `list.length`（该分类 available 数量），而卡片渲染用同一个 `list`——**理论上应一致**。实际矛盾来自：截图 B 是旧版本（或渲染竞态）截图。当前代码两者同源，但**在「某分类为 0」时，第 62 行会显示「此类暂无可接榜文。」**，而截图中三个分类都列了卡片却都标 0 份，说明截图版本里计数与列表来自两套过滤逻辑。

**结论：第 3 条必须修，且属于影响可玩性的 P0 级问题——玩家在第 9 个月会看到空榜墙，此后游戏无法推进。**

---

## 三、需求条目（v2.19）

### CR-01 · 功德堂归入「玄圃玉小世界」栏

- **改动点**：`src/components/NavRail.tsx`
- 把 `{ page: 'merit', label: '功德堂' }` 从 `LINKS` 移入 `INNER_LINKS`。
- 放在 `INNER_LINKS` 的**最后一位**（`丹方录 → 药材园 → 灵仆 → 功德堂`）——**已确认（Q1 = A）**。
- `LINKS` 剩余项与顺序不变。
- **不改任何菜单文案**。

### CR-02 · 深底浅字标签可读性修复

**总原则：深底浅字一律「关白色描边 + 不用加粗 + 字号不小于 12px」。**

> **已确认口径（Q2 = A）**：仅**深底浅字的小标签**去加粗并关闭白色描边；正文与标题的加粗保留，层级不塌陷。配色**不改为浅底深字**。

具体：

| 编号 | 选择器 | 现状 | 目标 |
|---|---|---|---|
| CR-02-a | `.black-market-badge` | 吃全局白描边 | 加 `text-shadow: none`；字号 12 → 13；**底色 `#4a2340` 与字色 `#ffe6a8` 保持不变**（Q2 口径不改配色） |
| CR-02-b | `.dock-badge` | 吃全局白描边 | 加 `text-shadow: none`；底色 `#b8452f` → 保持红但字改深色不现实（红底白字语义清晰），改为**加 `text-shadow: none` + 字号 12 → 13**即可（红底白字对比足够） |
| CR-02-c | `.dock-drag-handle` / `.dock-drag-title` | 吃全局白描边 + `font-weight: 700` | 加 `text-shadow: none`；`.dock-drag-title` 的 `font-weight: 700` → `500`；字号 14 保持 |
| CR-02-d | `.dock-failed-tag` | 吃全局白描边 | 加 `text-shadow: none` |
| CR-02-e | `.count-chip` | 吃全局白描边 | 加 `text-shadow: none` |
| CR-02-f | `.workshop-point .sprite` | 吃全局白描边 | 加 `text-shadow: none`；字号 11 → 12 |
| CR-02-g | `.tabs button.active` / `button.assistant-topic.active` | 吃全局白描边 | 加 `text-shadow: none` |

**全局描边一律不动**（浅底深字场景需要它）。改为**把描边从「全局继承」收窄为「仅浅底场景生效」**：在 `html, body, #root` 保留描边，但在上述深底元素上逐一 `text-shadow: none`。

**另外排查项（用户要求「再查找一下有没有其他类似的问题」）**：
- 全站扫描「深底 + 浅字 + 字号 ≤ 13px」的元素，确认没有遗漏。
- 检查 `.tag` 系列（浅底深字）不受影响。
- 检查 `CourierPage` 运单卡片的 `警告文本`、`.warn-text`（红字浅底）不受影响。

**明确不改**：
- `.panel h2` / `.card .title` / `.modal h2` 等**标题**的加粗保留（层级需要）。
- `.dock-name`（运单名，14px 深青字浅底）保留加粗。

### CR-03 · 运单浮窗道路精细图（MiniMax 生成）

- **产出**：1 张道路图，替代 v2.17 移除的虚线曲线，作为浮窗内行程轨道的视觉载体。
- **风格（已确认 Q3 = A）**：古风山驿道横向长条，与 `dock_sect/guild/ghost.png` 同套水墨淡彩。
- **文件名**：`dock_road.png`
- **规格**：
  | 项目 | 规格 |
  |---|---|
  | 尺寸 | **1024 × 256 px**（横向长条，4:1） |
  | 格式 | PNG，不透明 |
  | 内容 | 古风驿道/山道，俯视略带透视，路面居中横贯，两侧山石草木；**画面中央一条可行走路径由左至右延伸** |
  | 风格 | 与 `dock_sect/guild/ghost.png` 同套水墨淡彩，主体居中、四周留白 |
- **用法**：浮窗 `.dock-track` 区域改为「道路图铺底 + 运输工具图标按 `pct` 沿路移动 + 底部细进度条」。
  - 道路图作为 `.dock-track` 的背景（`background-size: cover` 或 `100% 100%`），高度 34px。
  - 运输工具图标保留在进度百分比位置（现有 `.dock-walker` 逻辑不变）。
  - 原进度条 `.faction-bar` 保留在下方。
- **生图方式**：本机 `E:\AI_Video\ComfyUI_windows_portable` + MiniMax H3 Image，参照 `linfang_gen_mod6.py` 的流程与后处理（提亮/降饱和，保证图标与文字压在上方可读）。
- **落位**：同时放入 `public/assets/final/dock_road.png` 与 `public/assets/placeholder/dock_road.png`。

> 备注：若生图环境（ComfyUI 服务）当次不可用，降级方案为用 CSS 绘制一条静态道路纹理，但**优先走 MiniMax 出图**，以满足用户「用 MiniMax 生成一张精细图片」的明确要求。

### CR-04 · 跨月补榜文（修复「可接 0 份」P0 缺陷）

- **改动点**：`src/engine/state.ts` + `src/engine/contracts.ts`
- **现状**：`ensureContracts` 只在 `START_PLAY` 调用一次。
- **目标**：每月 `doAudit` 推进月份后，**重新生成当月的新榜文**，保证榜墙永不空。
- **具体规则**：
  1. `ensureContracts` 的调用点从「仅开局」扩展到「**每次进入榜文墙时 + 每月月末推进后**」。
  2. 生成前先清理：`status === 'expired'` 的榜文从 `state.contracts` 中移除（避免数组无限膨胀，当前 14 个月已累积到 15 条 expired）。
  3. 生成后校验：**每个分类（宗门/商会/鬼市）至少 1 份可接**。若某分类因 `factions.sect <= 20` 被替换成 guild（`contracts.ts` 第 87 行）而导致该分类为 0，则该分类需补齐或隐藏（见 CR-05）。
  4. 保留原有「每类 5 份」与「接令后自动补货（`refillContracts`）」机制不变。
  5. **交期口径**：生成的榜文 `dueMonth` 必须在**当前月之后**，且到期后不再挂榜（见 CR-05）。

### CR-05 · 过期榜文即时作废（修复「交期已过还挂着」）

- **改动点**：`src/components/ContractBoard.tsx` + `src/engine/contracts.ts`
- **规则**：`dueMonth <= state.month`（交期已到或已过）的榜文，**从榜文墙的可接列表中剔除**，不再显示、不可接。
- **作废方式**：接入既有的 `expired` 状态与作废流程（`state.contracts` 中标记 `status: 'expired'`），并按用户要求「**直接作废掉，不要出现**」。
- **不施加惩罚**：本条作废**只针对玩家还没接的榜文**（`status: 'available'` 且交期已过）。玩家**已接**的榜文逾期，仍按 v2.1 CR-02 现行规则处理（声望 -5、关系 -5、月志记「榜文逾期」），**不改动**。
- **标题计数同步**：`ContractBoard` 的「可接 N 份」必须与实际列表**同源**（都用过滤后的 `list`），杜绝截图 B 中「可接 0 份却列出卡片」的矛盾。额外加一条自检断言锁死这一点。
- **空榜显示（已确认 Q4 = C）**：某分类一份榜文都没有时，**保留该分类标题与「可接 0 份」计数**，在下方显示 **「下月再议」** 提示文案（替代现有的「此类暂无可接榜文。」）。

### CR-06 · 榜单自检与巡检断言（防回归）

- `scripts/selfcheck.mjs` 新增断言：
  1. 连续模拟 12 个月后，榜文墙可接榜文数量 **> 0**（CR-04 防回归）。
  2. 榜文墙列表中 **不存在** `dueMonth <= 当前月` 的条目（CR-05 防回归）。
  3. 「可接 N 份」的 N 与实际渲染条目数一致（CR-05 防回归）。
  4. 全站深底浅字规则均含 `text-shadow: none`（CR-02 防回归，静态扫描 CSS）。
  5. `NavRail` 中 `merit` 归属 `INNER_LINKS`（CR-01 防回归）。
- `scripts/ui-audit.mjs` 新增巡检项：
  1. 顶栏「黑市暗涌期」与浮窗标题条的**实际渲染可读性**（取 `getComputedStyle` 断言 `text-shadow === 'none'`、`font-weight` 非 700）。
  2. 左侧导航中「功德堂」位于「玄圃玉小世界」框内（DOM 归属判定）。
  3. 榜文墙「可接 N 份」与卡片数一致。

### CR-07 · 版本号与交付

- 版本号统一升到 **2.19**，四处同步：`version.json` / `package.json` / `src/data/initialState.json` / `src/engine/state.ts` 的 `migrate()`；`scripts/selfcheck.mjs`、`scripts/e2e.cjs`、`scripts/ui-audit.mjs` 中的版本断言同步更新。
- 交付 `release/LingFang_v2.19/` 整目录，**不生成 zip**（沿用 v2.6 起的约定）。
- 交付说明必须提示「整目录拷贝，勿单独拷 exe」。

---

## 四、改动范围与风险

| 编号 | 类型 | 影响面 | 风险 |
|---|---|---|---|
| CR-01 | UI 结构调整 | `NavRail.tsx` | 低。仅改数组归属，`page: 'merit'` 路由与 `MeritHall` 不动 |
| CR-02 | CSS | `global.css`（7 处深底规则） | 低。**逐处 `text-shadow: none`，不动全局描边**；改完须用 UI 巡检确认浅底页面文字没有回退 |
| CR-03 | 新增资源 + UI | `ShipmentDock.tsx`、`.dock-track` 样式、`public/assets/` | 中。需先出图；道路图若过暗会影响图标可读性，后处理提亮 |
| CR-04 | **引擎逻辑** | `state.ts`、`contracts.ts` | **高**。触碰每月发牌与过期结算两条主链路，**必须全量回归 e2e**，重点验「逾期罚则仍生效」「接令补货仍生效」「熟客锁定仍生效」 |
| CR-05 | 引擎 + UI | `ContractBoard.tsx`、`contracts.ts` | **中**。与 CR-04 耦合，需确保「已接榜文逾期」与「未接榜文过期」两条路径互不干扰 |
| CR-06 | 测试 | 3 个脚本 | 低 |
| CR-07 | 版本 | 7 个文件 | 低 |

> **Q2 口径下，CR-02 明确不改配色**（黑市暗涌期仍为深紫底浅黄字），只做「关白色描边 + 去加粗 + 字号微调」三项。深底浅字本身对比度足够，白描边才是糊字的元凶。

**必须保留的既有行为（回归红线）**：
1. v2.1 CR-02：已接榜文逾期 → 月末作废 + 声望 -5 + 关系 -5 + 月志「榜文逾期」。
2. v2.1 CR-01：接令后 `refillContracts` 自动补货，每类 ≤ 5 份。
3. v2.3：熟客榜文锁定（`forceLoyalNext`）+ 赠礼熟客试用（每月每类一次）。
4. v2.1 CR-02：宗门关系 ≤ 20 时宗门榜文替换为商会大宗。

---

## 五、验收标准

| 项 | 标准 |
|---|---|
| 类型检查 | `npx tsc --noEmit` 通过 |
| 引擎自检 | `node scripts/selfcheck.mjs` 全绿，新增断言 ≥ 5 条 |
| 端到端 | `node scripts/e2e.cjs` 全绿，**逾期与发牌相关用例一条不能少** |
| UI 巡检 | `node scripts/ui-audit.mjs` 全绿，含新增 3 项 |
| 榜墙不空 | 连续 12 个月模拟，可接榜文恒 > 0 |
| 过期不显示 | 榜文墙无 `dueMonth <= 当前月` 的条目 |
| 深底可读 | 7 处深底元素 `text-shadow: none` 且无 `font-weight ≥ 700`（截图复核） |
| 道路图 | `dock_road.png` 落位 `final/` 与 `placeholder/`，浮窗行程轨道可见 |
| 菜单归组 | 「功德堂」在 DOM 上属于「玄圃玉小世界」框内 |
| 打包 | `release/LingFang_v2.19/` 整目录，窗口标题为「散修灵坊录 · 流程验证版 v2.19」 |

---

## 六、已确认事项（2026-11-30 用户拍板）

以下 4 项已确认，开发按此执行：

| 编号 | 议题 | 确认结果 |
|---|---|---|
| Q1 | 功德堂在「玄圃玉小世界」框内的位置 | **A** — 置于灵仆之后：`丹方录 → 药材园 → 灵仆 → 功德堂` |
| Q2 | 「以后不要用加粗字体了」的范围 | **A** — 仅深底浅字标签去加粗并关白色描边（7 处）；正文/标题加粗保留；配色不改浅底深字 |
| Q3 | 道路精细图风格 | **A** — 古风山驿道横向长条 1024×256，与现有三张 dock 背景图同套水墨淡彩 |
| Q4 | 某分类无榜文时的显示 | **C** — 保留标题与「可接 0 份」，下方显示「下月再议」 |

---

## 七、开发文档

确认本需求后，另出《WorkBuddy交付_开发文档_流程验证版_v2.19》，写到可直接照做的粒度（具体改哪个文件、哪一行、改成什么、断言怎么写）。
