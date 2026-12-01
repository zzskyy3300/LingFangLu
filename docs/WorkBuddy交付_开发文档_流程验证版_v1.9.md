# 《散修灵坊录》流程验证版 — 开发文档 v1.9

| 项目 | 内容 |
|---|---|
| 文档版本 | **v1.9（完整基线 · 含书童助理版）** |
| 修改时间 | **2026-11-25**（本次新增 FR-30 技术口径与基线实施顺序，见文末附录 O） |
| 对应需求 | `WorkBuddy交付_需求文档_流程验证版_v1.9.md` |
| 技术栈 | Vite + React + TypeScript + Electron + JSON + localStorage |
| 当前代码版本 | v1.03（含 FR-30 书童助理；FR-01~29 未实现） |
| 目标代码版本 | **v1.06**（本次一次到位） |
| 状态 | **全部修改意见已确认，可进入开发** |
| 上游版本 | v1.8 开发文档（增量规则继承） |

> 本文是 **v1.9 完整基线的实施总纲**：规定从当前 v1.03 到 v1.06 的完整开发顺序、各版本的落地文件、存档一次性迁移、以及 FR-30 书童助理的保留与适配。具体算法细节沿用 v1.5–v1.8 各自开发文档，本文不重复全文，只在关键衔接处给出约束。
> 与需求文档冲突时，以需求文档 v1.9 的 FR-01~30 为准。

---

## 1. 现状盘点（动手前必读）

### 1.1 代码里已有什么
- **v1.03 实际已实现**：三步炼丹（`alchemy.ts`/`herbs.ts`）、`herbs/recipes/heat/products` 数据、药材铺、结算弹窗、旧存档迁移、标题页 V1.03。
- **FR-30 书童助理已实现**：
  - `src/components/AssistantBoy.tsx` — 组件（内联 SVG 头像、气泡、六话题、引路、收起/唤出）
  - `src/data/assistant.json` — 名字/话题/闲聊句池/兜底提示文案
  - `src/types/game.ts` — `AssistantDef` 类型
  - `src/engine/data.ts` — `export const ASSISTANT`
  - `src/App.tsx` — `app-shell.with-assistant` grid 布局，`<AssistantBoy state onNavigate />`
  - `src/styles/global.css` — `.assistant*` 样式与响应式
  - `scripts/ui-audit.mjs` — 已加「小童常驻可见」「话题切换正常」两项断言
- **代码里没有**：`time.ts` / `market.ts` / `heat.ts` / `codex.ts` / `garden.ts` / `contacts.ts` / `relief.ts` / `stages.ts` / `trusteeship.ts` / `journey.ts`；在途运单、议价、救济、阶段、托管、途中事件全部未实现。

### 1.2 结论
- **FR-30 不要重写**。v1.06 开发中对它做**加法适配**即可（见 §4）。
- **FR-01~29 全部待开发**，按 §3 的 P0→P11 顺序执行。

---

## 2. 版本演进映射（需求编号 → 落地文件）

| 需求 | 落地模块（新增/改造） | 数据文件 | 来源文档 |
|---|---|---|---|
| FR-01~05 时间与月份 | `src/engine/time.ts`（新增）、`state.ts` 行动耗时、`monthLabel` | `months.json` | v1.5 开发文档 |
| FR-06~08 榜文扩容 | `contracts.ts`（生成/补充逻辑） | `contracts_template.json` | v1.5 |
| FR-09~14 在途运货 | `time.ts`（Shipment/派送/抵达/纪事）、`InventoryPanel`/新驿传页 | 新增 `shipments` 字段 | v1.5 |
| FR-15~16 需求额度/熟客 | `src/engine/market.ts`（新增） | `contacts.json` | v1.6 |
| FR-17~18 热度突袭 | `src/engine/heat.ts`（新增） | `heat.json` 追加 | v1.6 |
| FR-19 丹方录 | `src/engine/codex.ts`（新增） | 新增 `codex.json` | v1.6 |
| FR-20 药圃 | `src/engine/garden.ts`（新增） | 新增 `garden.json` | v1.6 |
| FR-21 命名与冲突 | `alchemy.ts`（词条冲突）、`Product.customName` | — | v1.6 |
| FR-22 人脉议价 | `market.ts` + `contacts.ts` | `contacts.json` | v1.6 |
| FR-23 破产救济 | `src/engine/relief.ts`（新增） | 新增 `relief.json` | v1.7 |
| FR-24 阶段制 | `src/engine/stages.ts`（新增）、`state.ts` 删三处硬编码 | 新增 `stages.json` | v1.8 |
| FR-25 托管 | `src/engine/trusteeship.ts`（新增） | 新增 `trusteeship.json` | v1.8 |
| FR-26 途中事件 | `src/engine/journey.ts`（新增） | 新增 `journeyEvents.json` | v1.8 |
| FR-27~29 三处放宽 | `contracts.ts` / `market.ts` / `state.ts` | `contacts.json` | v1.8 |
| **FR-30 书童** | **保留 `AssistantBoy.tsx`，做 §4 适配** | `assistant.json` | v1.9 |

---

## 3. 实施顺序（v1.03 → v1.06）

| 阶段 | 任务 | 验收关口 |
|---|---|---|
| P0 | 数据层：新增 `time/market/heat/codex/garden/relief/stages/trusteeship/journeyEvents` 与配套 JSON；`types/game.ts` 补全全部类型与字段 | `tsc --noEmit`，所有 JSON 可解析 |
| P1 | `time.ts`：30 天制、行动耗时、在途运单 Shipment、抵达揭晓、本月纪事 | 自检覆盖 30 天结算与在途天数 |
| P2 | `contracts.ts`：榜文三类各 5 + 自动补充；需求额度/熟客/议价；`market.ts` | 自检覆盖可接 ≥3、预算、议价概率 |
| P3 | `heat.ts` + 月末突袭；`codex.ts` 首炼；`garden.ts` 药圃；`alchemy.ts` 命名与冲突 | 自检覆盖热度阈值、首炼奖励、成熟天数、冲突词条 |
| P4 | `relief.ts` 破产救济四层 + 债务月底结算 | 自检覆盖四层条件、频次、封顶 |
| P5 | `stages.ts` + `state.ts` 删 `month>8`/`monthToAct`/第5·6·8月证据；天时取模；主动听证 | 自检五阶段与证据总数 3 |
| P6 | `trusteeship.ts` + 叛门事件 + 弟子面板托管 UI | 自检阶位门槛/忠诚/失误 |
| P7 | `journey.ts` + 途中事件弹窗 + 驿传页 | E2E 三类事件、批量只掷一次 |
| P8 | UI 总装：账房/榜文/药材铺/功德堂/因果卷/驿传页/弹窗全部接新机制 | UI 巡检无异常 |
| P9 | **FR-30 书童适配**（见 §4）+ 存档一次性迁移 + 版本升 1.06 | 书童在新状态下无报错 |
| P10 | 自检 + E2E + UI 巡检 + 打包 | 全部 PASS，`LingFang_v1.06.exe` 可运行 |

> 每一步完成后立即跑 `npx tsc --noEmit`，不要攒到最后。

---

## 4. FR-30 书童助理的保留与适配（本版新增技术口径）

> 修改时间：**2026-11-25**。原则：**保留现有实现，只做适配**。

### 4.1 不改的部分
- 组件结构、内联 SVG 头像、气泡/话题/引路/收起唤出的交互、`assistant.json` 文案结构、`.assistant*` 样式全部保留。
- `App.tsx` 中 `app-shell.with-assistant` 布局保留；书童只在 `phase === 'playing'` 渲染。

### 4.2 需要适配的点
1. **主动提示优先级扩展**（`AssistantBoy.tsx` 的 `idleTip`）：v1.5–v1.8 新增状态后，在现有优先级前插入两条更高优先级的局势提示：
   - 有在途运单发生途中事件未处理 → 提示「驿传有急报」。
   - 阶段达标可推进 / 天条突袭待处理 → 提示「阿墨建议您去账房处理」。
   - 原有五条（香火<30 / 业障≥60 / 无契约 / 货备齐 / 缺货）顺序不变，作为兜底。
2. **话题内容读取新字段**（保持只读）：
   - 「账房速览」：月份改用 v1.5 `monthLabel`（中文）；隐式读 `stage` 显示中文阶段名（如「第三幕 · 声名渐起」），**不得显示裸 `stage`/`M3`**。
   - 「榜文交期」：交期用中文月份；若有熟客榜文，可标注「熟客」。
   - 「坊市风向」：新增的天条热度可加一行「天条热度 X」，≥70 提示注意。
   - 「眼下要务」：读破产救济状态，若可拾药渣/借贷，给一句提示（不代为执行）。
3. **快捷引路扩展**：在「去榜文墙/去炼丹台/回账房」基础上，按已实现页面增加「去驿传」「去药圃」，按钮文案避免与现有巡检按钮重名（沿用「去 X」前缀）。
4. **不新增游戏状态字段**：书童只读 `state`，不写存档；`assistant.json` 只放文案与话题定义。

### 4.3 断言更新
- `ui-audit.mjs` 保留现有两项，新增：阶段名中文显示检查、英文检测模式追加 `\bstage\b|\bescrow\b|\bheat\b|\bstageHold\b`。
- E2E 加一条：进入新阶段/在途事件状态下，书童气泡文案正确且不报错。

---

## 5. 存档迁移（v1.03 → v1.06，一次性）

```ts
function migrate(raw: GameState): GameState {
  const next = { ...raw } as GameState;
  // v1.4 既有迁移（formation 删除、rank/preferredEffects 兜底）保留
  // v1.5：day / shipments / monthLog 兜底
  // v1.6：heat/convertUsed/budgetUsed/contacts/codex/garden 兜底
  // v1.7：debt / reliefUsed 兜底
  // v1.8：
  if (typeof next.stage !== 'number') next.stage = Math.min(5, next.act ?? 1) as StageId;
  if (typeof next.stageHold !== 'boolean') next.stageHold = false;
  if (!Array.isArray(next.trusteeship)) next.trusteeship = [];
  if (typeof next.escrow !== 'number') next.escrow = 0;
  if (!next.stats || typeof next.stats !== 'object') next.stats = { fulfilledTotal: 0, cleanLifetime: 0 };
  // 旧档按 month 补证据仅用于迁移兜底，新逻辑不再按月份发证据
  if (next.month >= 5 && !next.evidence.includes('E01')) next.evidence.push('E01');
  if (next.month >= 6 && !next.evidence.includes('E02')) next.evidence.push('E02');
  if (next.month >= 8 && !next.evidence.includes('E03')) next.evidence.push('E03');
  next.act = Math.min(5, next.stage) as 1|2|3|4|5;
  // FR-30：书童不写存档，无需迁移字段；读档后默认展开
  next.version = '1.06';
  return next;
}
```

> 迁移必须在 `seedFrom(...)` 之前。`version.json` 升 `1.06`，`electron/main.cjs` 标题升 `散修灵坊录 · 流程验证版 v1.06`，标题页 `V1.06 / © ZS`。

---

## 6. 随机一致性与跨月重置

- 途中事件、托管失误、议价、救济判定全部走 `utils/rng.ts` 的 `rng()`/`seedFrom()`；`seedFrom` 在读档迁移之后调用，保证复现一致。
- 月初归零：`day`、`convertUsed`、`budgetUsed`、`fulfilledQuota`、`heat`（天条热度本月增量）、`laborCount`、`pawnCount`、`sampleUsedThisMonth`。
- 月底：`escrow` 回流后清零；借债按 v1.7 结算；`stage` 只升不降。
- 弹窗队列优先级：抵达/途中事件 → 天条突袭 → 月底结算 → 阶段推进提示；书童提示为常驻气泡，不进队列、不阻塞。

---

## 7. 测试脚本更新点

| 脚本 | 断言 |
|---|---|
| `scripts/selfcheck.mjs` | 覆盖 v1.5~v1.8 全部引擎断言（见各版开发文档）+ FR-30 只读约束（调用书童数据函数不改变 state） |
| `scripts/e2e.cjs` | 全阶段流程 + 暂缓软提示 + 第 12 月不终局 + 旧 v1.03 存档迁移；书童六个话题逐步点开无报错 |
| `scripts/ui-audit.mjs` | 全部新页面/弹窗 + 书童常驻与话题切换 + 阶段中文；英文检测加 `\bstage\b|\bescrow\b|\bev_check\b|\bev_patrol\b|\bE01\b` |

---

## 8. 风险与约束

1. **不改未提及系统**：v1.4 炼丹数值、契约溢价、势力阈值、四结局条件、证据总数保持原样。
2. **FR-30 只做加法**：书童只读状态、只跳转页面，任何"帮玩家执行操作"的冲动都要否决。
3. **存档兼容**：v1.03 存档必须能读入 v1.06；证据迁移兜底不得重复发放。
4. **随机一致**：所有新随机走 `rng.ts`；迁移先于 seed。
5. **UI 文案**：严禁 `M1`–`M8`、`stage:3`、`E01` 裸 ID、英文运货/环节字段；书童与所有页面一致。
6. **自动巡检必跑**：完成截图确认新增页面与弹窗无英文 ID、无重叠、无破图。

---

## 附录 O 修订记录（v1.8 → v1.9）

| # | 修改时间 | v1.8 实现 | v1.9 改动 |
|---|---|---|---|
| 1 | 2026-11-25 | 增量文档，未整体开发 | v1.9 定位为完整基线实施总纲，给出 v1.03→v1.06 的 P0→P11 顺序 |
| 2 | 2026-11-25 | 不含书童 | 新增 §1 现状盘点、§4 FR-30 保留与适配（只读扩展、引路扩展、不变部分） |
| 3 | 2026-11-25 | 迁移到 v1.8 | 迁移目标改为 v1.06 一次性到位，保留 v1.03 存档兼容 |
| 4 | 2026-11-25 | — | 测试断言与英文检测模式同步扩充，覆盖书童与阶段中文 |
