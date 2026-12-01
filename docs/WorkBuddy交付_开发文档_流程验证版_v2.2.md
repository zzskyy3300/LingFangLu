# 《散修灵坊录》流程验证版 v2.2 开发文档

> 状态：**已确认**（对应《需求文档 v2.2》CR-01，D-1~D-4 均取推荐项）
> 基线：v2.1 代码（C:/Users/zs/WorkBuddy/spaces/2026_11_24_15-02-08/sanxiu-flow-prototype）
> 日期：2026-11-25

---

## 1. CR-01 运单浮窗栏（ShipmentDock）

### 1.1 新组件 `src/components/ShipmentDock.tsx`

固定覆盖层组件，挂在 App.tsx 根节点（与 AssistantBoy 平级），props：`state`、`onNavigate`。

```
<div className="shipment-dock">          // position: fixed; left: 0; top: 80px
  {state.shipments.map(s => <ShipmentCard key={s.id} .../>)}   // 纵向 flex 列
  {arrivedFlash && <ArriveFlash .../>}   // 完成动画层（自动关闭）
</div>
```

**单个小窗结构**：
- 头部：货物名 + 方式图标（纸人 ✉ / 雇佣 🚶 / 灵兽 🐎，用文字/emoji 免资源）+ 近路/远路 + 押送/托管 tag；
- 动画区：高 46px 的 SVG 山路（虚线 path + 2 个山丘装饰），运货图标沿 path 按百分比定位（`offset-path` 或手动按路径比例取点，取简单方案：水平线性位移 + 上下微波动 keyframes）；
- 进度条：复用 `shipmentProgress(s)` / `shipmentDaysLeft(s)`，与驿传页同源不二算；
- 事件态：`s.pendingEvent` 存在时加 `.dock-alert` 类（红框 + 呼吸闪烁动画 + 「急报」角标），点击小窗 `onNavigate('courier')`。

**数据源**：直接读 `state.shipments`（spendDays 推进 elapsedDays 时自动重渲染），不新增状态、不加定时器——动画位移用 CSS transition 平滑跟随，避免跳变。

### 1.2 途中事件弹窗 + 指示线

- 现状：`App.tsx` 已有 `<JourneyEventModal shipment={journeyShipment} .../>`（NewModals.tsx），处理 `RESOLVE_EVENT`。**复用之，不改判定逻辑**。
- 增强：
  1. JourneyEventModal 打开时记录对应 `shipmentId`；
  2. ShipmentDock 中给该运单小窗计算锚点（`getBoundingClientRect`），渲染一条 SVG 连线（fixed 覆盖层 `<svg>` 内 `<line>` + 端点圆点 + 虚线动画 `stroke-dashoffset`），从弹窗左/下边缘连到小窗右边缘；
  3. 弹窗标题前加「📦 来自运单：XX榜文」文字双保险；
  4. `RESOLVE_EVENT` 后连线消失，动画继续。
- 若同一时刻多运单有事件（现状 modal 一次只处理一个），按 shipments 顺序排队处理，连线始终指向当前待处理者。

### 1.3 交货完成动画

- 现状：抵达结算在 spendDays 内完成，结果写入月志（ArrivalModal 弹抵达摘要）。
- 新增：`state.lastArrival`（或复用现有抵达弹窗触发时的数据）写入时，ShipmentDock 渲染一个完成卡片：
  - 图标滑到路径终点 → 绿色（履约）/黄色（折价）/红色（亏损）描边闪一下；
  - 结果标签：`履约成功 · 因果 +xxx` / `逾期折价成交 · 半价` / `亏损`；
  - `setTimeout` 3 秒（D-4 默认）后从本地组件状态移除（**只删展示态，不动 state**）；
  - 若同时抵达多批，纵向排队展示，各自计时关闭。
- 实现取舍：在 reducer 的 arrive 成功分支已有 `addMonthLog`；为避免改 state 结构，完成动画数据由 ShipmentDock 自行 diff（prevShipments vs 新 shipments，消失的运单 → 播完成动画，结果文本从最新月志中匹配）。这样零 state 改动、兼容存档。**采用 diff 方案**。

### 1.4 设置开关

- `state.settings.dockEnabled`（v2.1 设置页已有 settings 结构，加字段，migrate 默认 true）；
- SettingsPage 加一行「运单浮窗：开/关」；
- App.tsx：`{state.settings.dockEnabled && <ShipmentDock .../>}`。

### 1.5 样式（styles.css 追加）

```css
.shipment-dock { position: fixed; left: 10px; top: 80px; display: flex; flex-direction: column; gap: 10px; z-index: 60; width: 240px; pointer-events: none; }
.shipment-dock .dock-card { pointer-events: auto; background: var(--panel-bg); border: 1px solid var(--line); border-radius: 10px; padding: 8px 10px; box-shadow: 0 4px 16px rgba(0,0,0,.25); }
.dock-card.dock-alert { border-color: var(--danger); animation: dockPulse 1s infinite; }
@keyframes dockPulse { 0%,100% { box-shadow: 0 0 0 0 rgba(220,80,80,.0);} 50% { box-shadow: 0 0 0 4px rgba(220,80,80,.35);} }
.dock-walker { animation: bob 0.8s ease-in-out infinite alternate; }
@keyframes bob { from { transform: translateY(0);} to { transform: translateY(-3px);} }
.dock-line { stroke: var(--teal); stroke-dasharray: 6 4; animation: dash 0.8s linear infinite; }
@keyframes dash { to { stroke-dashoffset: -10; } }
```

（具体色值以现有 CSS 变量为准；浅色/深色主题都走变量。）

### 1.6 涉及文件清单

| 文件 | 改动 |
|---|---|
| `src/components/ShipmentDock.tsx` | **新增**：浮窗栏 + 动画 + 完成动画 diff + 指示线锚点 |
| `src/App.tsx` | 挂载 ShipmentDock；JourneyEventModal 时传 shipmentId 给 dock（经 context 或 props 提升） |
| `src/components/NewModals.tsx` | JourneyEventModal 加 `shipmentId` 透出（仅展示用） |
| `src/components/SettingsPage.tsx` | 加浮窗开关 |
| `src/types/game.ts` | settings 加 `dockEnabled?: boolean` |
| `src/engine/state.ts` | migrate 补 dockEnabled 默认 true |
| `src/styles.css`（或对应 css） | 追加 dock 样式 |
| `scripts/selfcheck.mjs` | 新增：settings 迁移含 dockEnabled、diff 完成动画判定函数单测 |
| `scripts/e2e.cjs` | 新增：DISPATCH 后 shipments 渲染断言（走 UI 巡检为主） |
| `scripts/ui-audit.mjs` | 新增巡检项：发货 → dock 出现；事件弹窗连线存在；抵达后 3 秒卡片消失 |

### 1.7 不改动的部分

- 途中事件概率/判定、抵达结算、黑市、托管等 v2.1 逻辑一律不动；
- 驿传页保留原样；
- 存档结构仅新增 settings.dockEnabled（可选字段，向后兼容）。

---

## 2. 测试计划

1. `tsc --noEmit` 通过；
2. selfcheck：新增 settings 迁移 + dock diff 单测，总 PASS ≥ 120；
3. e2e：新增发货→在途→抵达流程断言；
4. UI 巡检（对打包 exe）：发货后 dock 卡片出现、进度与驿传页一致、事件弹窗有连线元素、抵达后卡片自动移除；
5. 打包 LingFang_v2.2.exe，PowerShell 验证窗口标题版本号。

---

## 3. 版本

- `version.json` → `{"version": "2.2"}`；`initialState.json`、`state.ts` migrate 版本号同步 2.2；
- 产物：`release/LingFang_v2.2/LingFang_v2.2.exe`。
