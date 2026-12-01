# 《散修灵坊录》WorkBuddy 交付需求文档 · 流程验证版 v2.20

日期：2026-11-30
基线：`release/LingFang_v2.19`（v2.19 流程验证版，源码在 `D:\zs\WINproject\LinFangLu`）
来源：v2.19 交付后用户追问「这种随机信息一共有多少种，不同的选择会有什么后果」。逐条核查事件系统时发现死代码、条件写反、空档率过高三类问题。
状态：**已确认并完成开发（2026-11-30）**

---

## 一、问题来源与用户原始提问

> @image#1:Clipboard_Screenshot.png 这种随机信息一共有多少种，不同的选择会有什么后果

核查范围：`src/data/events.json`、`src/data/journeyEvents.json`、`src/engine/events.ts`、`src/engine/state.ts`、`src/engine/journey.ts`、`src/engine/heat.ts`、`src/App.tsx`、`src/data/stages.json`、`src/data/months.json`、`src/data/heatRules.json`。

核查结论已向用户报告（19 个定义 / 13 个可触发 / 36 条有效选项分支），并指出三个问题。用户回复：「好的，先出需求文档」。

---

## 二、现状核查结论（已逐条比对 v2.19 源码）

### 2.1 事件总量与可触发性

| 数据源 | 定义数 | 可触发 | 死代码 |
|---|---|---|---|
| `events.json`（月末事件 + 特殊） | 16 | 10 | 6 |
| `journeyEvents.json`（途中急报） | 3 | 3 | 0 |
| **合计** | **19** | **13** | **6** |

可触发的 13 个 = 月末基础池 8（`ev_audit` / `ev_ambush` / `ev_bribe_disciple` / `ev_magic_offer` / `ev_alliance_help` / `ev_caravan` / `ev_inner_demon` / `ev_tax`）+ 固定触发 2（`ev_ghost_contact` 魔门掌柜≥85 且无 E02；`ev_raid` 天衡警戒≥70）+ 途中 3（`ev_check` / `ev_bandit` / `ev_patrol`）。

> 更正说明：`ev_ghost_contact`（鬼市熟人）在 `events.ts:20` 有明确触发条件，**不是**死事件；上一轮报告中也未将其列入死代码，此处再次确认以免误改。

### 2.2 死事件逐条定位（6 个）

| ID | 标题 | 触发点现状 | 附带内容 |
|---|---|---|---|
| `ev_old_letter` | 师叔旧信 | 仅在 `events.json` 定义，引擎无任何引用 | 选项「追查线索」给证据 **E02** |
| `ev_eclipse` | 月蚀天晦余波 | 同上 | 三选项（设坛/魔符/硬扛） |
| `ev_ghost_client` | 鬼市来客 | 同上 | 选项「验抄伪契」给证据 **E03** |
| `ev_road_audit` | 天衡拦路 | 同上 | 延误 1 天 / 塞 20 香火 |
| `ev_caravan_ambush` | 商队遇劫 | 同上 | 声望±、香火 -10 |
| `ev_betrayal` | 灵仆叛门 | `App.tsx:239,401` 有 UI 分支，但 `flags.pendingBetrayal` **从未被置 true**，永不弹出 | 两选项 |

合计 **6 段已写好但玩家看不到的剧情、2 份用不上的证据、13 条死选项分支**。

### 2.3 心魔发作条件写反

`src/engine/events.ts:24-31`：

```ts
const pool = [...NORMAL_EVENTS];   // 含 ev_inner_demon
...
if (state.resources.karma >= 70) pool.push('ev_inner_demon');
```

- `NORMAL_EVENTS`（第 7-10 行）已包含 `ev_inner_demon`，所以**业障低时照样能抽到它**；
- 注释写的是「业障≥70 才触发」，实际效果是**高业障时权重翻倍**（1/8 → 2/9）；
- 文案「因果簿上的字迹开始蠕动，像在数你欠下的债」明显是高压事件，条件与叙事不一致。

### 2.4 月末事件 50% 空档

`src/engine/events.ts:31`：`if (rng() < 0.5) return pick(pool); return null;`

即每月有一半概率**完全不发事件**。叠加「无灵仆时剔除灵仆事件」和池子偏小，玩家体感是「事件很少」。

### 2.5 附带缺陷：叛门弹窗不应用选项效果

`src/App.tsx:401-403`：

```tsx
<EventModal state={state} eventId="ev_betrayal"
  onResolve={() => dispatch({ type: 'DEBUG_SET', patch: { flags: { ...state.flags, pendingBetrayal: false } } })} />
```

`onResolve` 未接收 `optionId`，也没有走 `RESOLVE_EVENT` → `applyEventEffects`。即使把 `pendingBetrayal` 置 true，**选项效果也不会生效**（「托散修盟追回」的香火 -20、散修盟 +5 全部丢失）。

### 2.6 证据恒 3 红线（必须保留）

`events.ts:12-15` 注释明确：阶段制取消按月份强制发证据，证据只由阶段解锁发放，总数恒 3。`src/data/stages.json`：阶段 2→E01、3→E02、4→E03、5 无。`advanceStage()` 用 `includes` 去重，重复发放不会叠加。

若激活带证据的两个死事件，必须保证：
- 提前拿到 E02/E03 后，阶段推进时**不重复发放**；
- 证据总数**仍为 3**（E01/E02/E03 各一份，不新增 ID）；
- 不破坏阶段 4 的 `evidenceMin:2`、阶段 5 的 `evidenceMin:3` 门槛判定。

---

## 三、需求条目（v2.20）

### CR-01 · 补齐 6 个死事件的触发点

在 `decideEvent()` 中实现「**固定/条件事件优先 → 普通池兜底**」的两层判定。固定事件沿用现有 `ev_ambush`、`ev_ghost_contact` 的优先级写法；新增条件事件各带一次性标记，避免每月重复霸占弹窗。

| 事件 | 建议触发条件 | 一次性标记 | 说明 |
|---|---|---|---|
| `ev_old_letter` 师叔旧信 | `stage >= 2` 且未持有 E02 且宗门关系 ≥ 40 | `flags.eventOldLetterDone` | 宗门线的 E02 **提前获取**路径；不新增证据 |
| `ev_eclipse` 月蚀天晦余波 | `getMonthConfig(month).weather === '月蚀天晦'`（即 6、18、30… 月） | 按月触发，每年一次 | 与 `months.json` 的月蚀设定对齐，呼应「天晦过后」文案 |
| `ev_ghost_client` 鬼市来客 | `stage >= 3` 且未持有 E03 且魔门关系 ≥ 50 | `flags.eventGhostClientDone` | 魔门线的 E03 **提前获取**路径；与鬼市熟人（E02）分属不同证据 |
| `ev_road_audit` 天衡拦路 | 月末有在途运单且天衡警戒 ≥ 40 | `flags.eventRoadAuditDone` | 归属待确认（月末事件 / 迁入途中池，见 Q4） |
| `ev_caravan_ambush` 商队遇劫 | 月末有在途运单且黑市期或声望 ≥ 50 | `flags.eventAmbushDone` | 归属待确认（同上） |
| `ev_betrayal` 灵仆叛门 | 有已雇灵仆且 `month >= 4` 且门下有人已满 2 月 | `flags.pendingBetrayal`（置 true 走现有 UI） | 需同时修 CR-04 的选项效果 |

**约束**：
- 条件事件的优先级低于现有强制事件（`ev_ambush`、`ev_raid`、`ev_ghost_contact`），不得挤掉它们；
- 一次性标记写入 `flags`，兼容旧档（缺省视为 false）；
- 带证据的两个事件只提供**提前获取**，不得新增证据 ID、不得突破总数 3。

### CR-02 · 修正心魔发作条件

按 Q3 确认的方案二选一：
- **方案 A（推荐）**：从 `NORMAL_EVENTS` 移除 `ev_inner_demon`，仅在 `karma >= 70` 时加入池子 —— 严格符合注释与文案，心魔变成「高压专属事件」；
- **方案 B**：保留在基础池，仅删除 `pool.push('ev_inner_demon')` —— 取消权重翻倍，低业障仍可触发。

无论选哪个，都要同步修正注释，消除「注释与代码不符」。

### CR-03 · 调整月末事件空档率

按 Q2 确认的概率替换 `rng() < 0.5`：
- **方案 A**：提高到 0.75（25% 空档）；
- **方案 B**：提高到 1.0（每月必发事件）。

注意：月末已有 `AuditModal`（结算弹窗），`App.tsx` 中 `EventModal` 被 `!auditResult` 挡住，会等结算弹窗关闭后再弹，**不会重叠**。但每月必发会让事件密度翻倍，需权衡。

### CR-04 · 叛门弹窗选项效果落地

`App.tsx` 的 `ev_betrayal` 分支改为：
- `onResolve` 接收 `optionId`；
- 调用 `applyEventEffects(state, option.effects)` 后再清 `flags.pendingBetrayal`；
- 走与 `RESOLVE_EVENT` 一致的效果通道，保证香火 -20、散修盟 +5 等数值生效。

### CR-05 · 自检与巡检断言（防回归）

`scripts/selfcheck.mjs`：
- 断言 6 个死事件 ID 在 `events.ts` 或 `journey.ts` 中均有引用（源码级）；
- 断言 `NORMAL_EVENTS` 与 `karma>=70` push 的组合符合 CR-02 选定方案；
- 断言月末事件概率常量符合 CR-03 选定值；
- 断言 `App.tsx` 的叛门分支调用 `applyEventEffects`；
- 运行引擎模拟：连续 14 个月，证据总数恒 3、E01/E02/E03 各最多一份。

`scripts/e2e.cjs`：
- 注入「stage=2、宗门关系 60、无 E02」存档，推进月末，断言 `ev_old_letter` 可触发且 E02 只加一次；
- 注入「有灵仆、month=4」存档，断言 `pendingBetrayal` 可被置 true 且选项效果生效。

`scripts/ui-audit.mjs`：
- 巡检新增事件弹窗渲染（标题、选项按钮、无破图）；
- 巡检弹窗优先级：途中急报 > 抵达 > 天衡上门 > 月末结算 > 阶段 > 叛门 > 普通事件，不得同屏叠加。

### CR-07 · 版本号与交付

- 版本号四处同步：`version.json`、`package.json`、`src/data/initialState.json`、`src/engine/state.ts` 的 `migrate()` 全部升到 **2.20**；
- `scripts/selfcheck.mjs`、`scripts/e2e.cjs`、`scripts/ui-audit.mjs` 内的版本断言同步；
- 构建后交付 `release/LingFang_v2.20/` 整目录（不生成 zip，保留 `ffmpeg.dll`）。

### CR-08 · 设置页新增「回到主界面」「退出游戏」按钮

> 用户追加修改意见（2026-11-30）：在设置页面里，增加回到主界面和退出游戏的按钮，退出时候自动保存当前进度。

| 按钮 | 位置 | 行为 |
|---|---|---|
| 回到主界面 | 设置页「主界面与退出」区 | 先把当前进度保存到当前槽位，再回到标题菜单（不是玄圃玉内页）；保留「返回玄圃玉」按钮原有行为 |
| 退出游戏 | 设置页「主界面与退出」区 | 先把当前进度保存到当前槽位，再退出 Electron 进程；浏览器环境兜底调用 `window.close()` |

约束：
- 两个按钮都必须**先存档后动作**；存档走现有 `saveGame(state)` / 当前槽位，不新增存档格式；
- 测试存档模式（只读内存）下不得写玩家本地存档；
- Electron 通过 preload IPC 调用主进程 `app.quit()`，浏览器环境无 IPC 时静默降级；
- 两个按钮加 `data-testid`，供 UI 巡检覆盖。

---

## 四、改动范围与风险

| 文件 | 改动 | 风险 |
|---|---|---|
| `src/engine/events.ts` | 新增 6 个死事件触发条件、修心魔条件、改空档率 | 条件事件优先级若写错会挤掉强制事件，需断言覆盖 |
| `src/engine/state.ts` | 月末推进时设置 `pendingBetrayal`；版本号 migrate | 旧档缺省 flag 需兼容 |
| `src/App.tsx` | 叛门弹窗走 `applyEventEffects` | 与现有 `RESOLVE_EVENT` 通道保持一致 |
| `src/data/events.json` | 原则上不改数据；仅当 Q4 选「迁入途中池」时迁移两条 | 迁移需保证 effects 字段兼容 `resolveJourney` |
| `scripts/selfcheck.mjs` / `e2e.cjs` / `ui-audit.mjs` | 新增断言 | 概率类断言需固定种子 |
| 版本号四处 + 三脚本 | 升 2.20 | 漏改任一处自检会报错 |

**回归红线（必须保留）**：
1. 证据总数恒 3，E01/E02/E03 各最多一份；
2. 强制事件 `ev_ambush`（被劫）、`ev_ghost_contact`（魔门掌柜≥85）、`ev_raid`（天衡警戒≥70）优先级不变；
3. 途中事件只影响当前运单，货全损则运单失败、契约保留可重发；
4. 月末「已接榜文逾期」仍扣声望 -5、关系 -5；未接逾期榜文直接作废（v2.19 CR-05）；
5. 所有事件选项均不消耗游戏天数（除明确写了「延误」的途中事件）。

---

## 五、验收标准

1. 6 个死事件全部有可观测触发路径；连续模拟 24 个月，每个事件至少触发 1 次（在满足条件时）；
2. 心魔发作条件符合 Q3 选择，注释与代码一致；
3. 月末事件空档率符合 Q2 选择；
4. 叛门事件选项效果生效，香火/关系数值正确变动；
5. 证据总数恒 3，阶段推进不重复发放；
6. `npx tsc --noEmit` 通过；`node scripts/selfcheck.mjs`、`node scripts/e2e.cjs` 全绿；打包版 `ui-audit` 全绿；
7. 交付目录 `release/LingFang_v2.20/` 含 `ffmpeg.dll`，版本号四处一致为 2.20；
8. 设置页可见「回到主界面」「退出游戏」两个按钮；点击「回到主界面」后回到标题菜单且当前槽位存档已更新；点击「退出游戏」时先存档再退出。

---

## 六、已确认事项（2026-11-30 用户拍板）

以下 4 项已确认，开发按此执行：

| 编号 | 议题 | 确认结果 |
|---|---|---|
| Q1 | 带证据的两个死事件是否允许提前获取证据 | **A** — 允许提前获取，作为阶段解锁之外的路径；证据总数仍恒 3，不重复发放 |
| Q2 | 月末事件空档率 | **A** — 50% → **75%**（保留 25% 空档） |
| Q3 | 心魔发作条件 | **A** — 从基础池移除，仅业障 ≥70 才触发；同步修正注释 |
| Q4 | 天衡拦路 / 商队遇劫的归属 | **A** — 作为月末事件激活，沿用现有 `applyEventEffects`，不改 `journeyEvents.json` |

---

## 七、开发文档

确认本需求（含 Q1～Q4 选择）后，另出《WorkBuddy交付_开发文档_流程验证版_v2.20》，写到可直接照做的粒度（具体改哪个文件、哪一段、改成什么、断言怎么写），再进入开发。
