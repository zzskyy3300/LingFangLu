# 《散修灵坊录》流程验证版 · 开发文档 v2.5

> 对应《需求文档 v2.5》CR-01~CR-11（D-1~D-7 全部按推荐确认）
> 状态：**待确认**（确认后开发）
> 基线：C:\Users\zs\WorkBuddy\spaces\2026_11_24_15-02-08（当前 v2.3.4）
> 日期：2026-11-26

---

## 〇、开发前准备

- 版本号三处 + 打包脚本来源：`version.json`（v2.5，package-portable.mjs 从此读）、`src/data/initialState.json`、`src/engine/state.ts` 的 `next.version = '2.5'`；
- 打包仍用 `node scripts/package-portable.mjs`（勿用 electron-builder 直出）；
- 测试脚本：`scripts/selfcheck.mjs`、`scripts/e2e.cjs`、`scripts/ui-audit.mjs`，版本号断言同步 2.5。

---

## 一、CR-01~03 阶段节奏（方案 A）

### 1.1 新解锁条件（src/data/stages.json）

```json
第2幕 unlock: { "fulfilled": 4, "cleanTotal": 400, "minMonths": 2 }
第3幕 unlock: { "marketRank": 3, "merit": 80, "anyFaction": 40, "minMonths": 4 }
第4幕 unlock: { "evidenceMin": 2, "anyFaction": 70, "marketRank": 4, "minMonths": 6 }
第5幕 unlock: { "evidenceMin": 3, "manual": true }
```

> `minMonths` 为新键：从开局起的月数门槛，用 `s.month` 直接判定（开局 month=1）。

### 1.2 stageReady 扩展（src/engine/stages.ts）

```ts
if (u.minMonths !== undefined && s.month < u.minMonths + 1) return false;
// 即"经营满 N 月"= s.month >= N+1（第 N+1 个月月初可推进）
```

其余判定保持。advanceStage 不动（证据仍由第 2/3/4 幕发放）。

### 1.3 条件透明化（AccountRoom.tsx 阶段进程条 + NewModals.tsx StageModal）

新增纯函数 `stageProgressText(s): string`（放 stages.ts），按下一幕 unlock 逐项拼：
`坊市身份 2/3 · 功德 55/80 · 最高势力 46/40 · 经营 3/4 月`；
StageModal 内展示同一文本，`推进`按钮 `disabled={!stageReady(s)}`，下方显示缺项文字。

### 1.4 旧档兼容

迁移函数 `migrate()`（state.ts）不改阶段值；stageReady 用 `>=` 判定，旧档已达标的不回退。加载旧档若 month 已超新门槛、阶段未推进 → 正常按新条件显示"可推进"。

---

## 二、CR-04 抵达弹窗结算预览（D-1 A：克隆预演）

### 2.1 预演纯函数（src/engine/contracts.ts）

```ts
export function previewArrival(state: GameState, shipment: Shipment): FulfillResult {
  const clone = structuredClone(state);       // Electron/Node 环境可用
  return arrive(clone, shipment);             // arrive 本身已返回 FulfillResult
}
```

`arrive()` 现有签名为 `(state, shipment) => FulfillResult`（内部改 state、返回 messages + 结算数据），克隆后调用无副作用；确认时 reducer 仍走原 `RESOLVE_ARRIVAL`，因为预演与正式用同一份纯逻辑 + 同一状态快照，结果一致。

> 注意：`arrive()` 内部若后续有新随机（如议价掷骰），预演与正式会分叉——目前议价在 `APPLY_HAGGLE` 阶段已掷过并把 `haggleFactor` 写入运单，`arrive` 无二次随机，安全。开发时需在 selfcheck 加断言锁定"无随机分歧"。

### 2.2 弹窗改造（src/components/NewModals.tsx ArrivalModal）

- 顶部加状态徽标：`✔ 履约成功` / `≈ 折价收货` / `❌ 履约失败`（依据 `preview.messages` 中关键字与 `presetSuccess`/`overdue` 判定，建议给 `FulfillResult` 增加 `status: 'success'|'discount'|'fail'` 字段，减少字符串匹配）；
- 明细区逐行显示：因果 +X、声望 +Y、功绩 +Z、关系变化、黑市/折价说明（从 `FulfillResult` 的 paid/gain/lines 取值）；
- 议价后 `onHaggle` 修改运单的 `haggleFactor`，组件重渲染时 `previewArrival` 重算 → 数字实时刷新；
- 按钮文案改为「确认结算并关闭」。

---

## 三、CR-05 因果积压提示 + 阿墨月末提醒（D-2 A）

### 3.1 纪事文案（state.ts doAudit）

```ts
addMonthLog(state, '因果积压', '未转因果灵石结算',
  `业障 +${karma}；手中因果每满 100 记业障 +1（每月上限 +5），可去功德堂化浊为清`);
```

### 3.2 阿墨弹窗提醒（AssistantBoy.tsx + App.tsx + NewModals.tsx）

- 触发：`state.day >= 29 && state.resources.tainted >= 100 && !state.flags.karmaReminderMonth`（flag 存月份，每月一次，月初 audit 清空）；
- 新组件 `KarmaReminderModal`：文案「还有两天账期结算，手中 XX 因果未转，月底每满 100 记 1 点业障，快去功德堂化浊为清！」+ 按钮「去功德堂」(`onNavigate('merit')`) / 「知道了」（仅关闭，写 flag）；
- App.tsx 渲染位置与 ArrivalModal 同层，优先级低于途中事件弹窗。

---

## 四、CR-06 听证二次确认弹窗

- 新增 `HearingConfirmModal`（NewModals.tsx）：入参 `state`、 `onCancel`、`onConfirm`；
- 参数区：证据数、功德、业障、宗门品阶、坊市身份、宗门/魔门/散修盟/天条关系（从 `getAvailableEndings` 用到的字段取）；
- 结局区：硬编码四条条件表，与 `src/engine/endings.ts` 的 `getAvailableEndings` **逐条对应**（避免两处口径漂移——开发时抽一个 `endingRules` 常量数组，供判定与展示共用）：
  - 洗冤：证据≥3 ✔/✘、功德≥60 ✔/✘、宗门≥60 ✔/✘
  - 建市：坊市身份≥4、散修盟≥70
  - 投魔：魔门≥75、业障≥60
  - 飞升：功德≥80、业障≤20、宗门编制≥4、证据≥3
  - 满 ✔ 的结局名加绿色「可达成」标签；四条全不满足 → 红字「残账未清：证据不足，师叔的名字洗不白，账房保住但旧案无解」；
- 账房「仙盟听证」按钮 `onClick` 改为先 `setHearingConfirm(true)`，确认后才 `onNavigate('hearing')`；`requestHearing` 不变。

---

## 五、CR-07 自由经营 + 结局快照（D-4 A）

### 5.1 自由经营（state.ts + EndingScreen.tsx）

- 新 Action `FREE_ROAM`：`next.phase = 'playing'; next.endingSnapshot = { id, month, stage, ... };`，保留全部数据；`office` 阶段也可触发（切回 playing）；
- EndingScreen 加按钮「自由经营模式」（`onFreeRoam` → dispatch FREE_ROAM），留在账房继续玩；此后可再次申请听证、改写结局；
- 自由经营态 `state.freeRoam = true`（用于结局快照只记第一次、界面显示「自由经营中」标签）。

### 5.2 结局快照存档位（CR-08 的槽位机制）

- 结局落定 `finalizeEnding()`：写一份**只含结局摘要**的对象进 localStorage 独立键 `sanxiu_ending_<slot>`：`{ ending, month, stage, merit, karma, marketRank, sectRank, evidence, savedAt }`；槽位即玩家当前档位（`state.saveSlot`）；
- 读档界面可选「结局快照」条目，载入后回放结局画面（不覆盖正常存档）；
- 结局快照与自由经营存档互不干扰。

---

## 六、CR-08~09 多存档位 + 关闭自动存档（D-3 A：3 槽）

### 6.1 存档层重构（src/engine/state.ts）

```ts
export const SAVE_KEY = 'sanxiu_flow_save_v1';        // 兼容旧键
export const SLOT_KEY = (n: number) => `sanxiu_flow_slot_${n}`; // n=1..3
export function saveGameToSlot(state: GameState, slot: number): void;
export function loadGameFromSlot(slot: number): GameState | null;
export function listSlots(): { slot, month, act, phase, ending?, savedAt }[];
export function migrateLegacySave(): void;  // 旧 SAVE_KEY → 槽位1，保留原键
```

- 存档对象增加 `saveSlot: number` 字段（迁移时默认 1）；
- `loadGame()` 保留为兼容入口（读槽位1/旧键）；
- `migrate()` 里补 `next.saveSlot ??= 1`，移除旧档 loyalty 字段（CR-10）。

### 6.2 开始界面（TitleScreen.tsx + App.tsx）

- Props 改为 `slots: SaveSlotInfo[]`、`onNew(slot)`、`onLoad(slot)`、`onContinue()`、`onLoadEndingSnapshot?`；
- 三槽列表：显示「槽位1 · 第X月 · 第X幕 · 结局名（若有） · 保存时间 / 无存档」；
- 「新开一局」→ 先选槽（弹槽位选择条）→ 确认覆盖 → `NEW_GAME` 带 slot；「读档」→ 选槽 → `LOAD_GAME_SLOT`；
- 「继续上次进度」读 `lastSlot`（localStorage 记最近使用槽位）；
- 旧档首次进入自动 `migrateLegacySave()` 到槽位1。

### 6.3 自动存档（App.tsx）

- `beforeunload` 里 `saveGameToSlot(state, state.saveSlot ?? 1)`（原 `saveGame` 调用替换）；
- 结局落定、FREE_ROAM 后 reducer 内各存一次；切标题页时存一次。

---

## 七、CR-10 去掉弟子忠诚

| 文件 | 改动 |
|---|---|
| src/types/game.ts | `Disciple` 接口删除 `loyalty` |
| src/engine/recruit.ts | 招募不生成 loyalty；候选人不带 loyalty |
| src/engine/trusteeship.ts | 删除扣忠诚段与叛门判定函数（或保留空函数避免调用点报错） |
| src/data/balance.json | 删 `loyaltyCostPerAction`、`loyaltyBySalary` |
| src/data/trusteeship.json | 各 rank 删 `loyaltyCost` |
| src/components/DisciplesPanel.tsx | 删三处「忠诚 X」展示与说明，改为「托管有失误风险，月费在账期扣除」 |
| src/engine/state.ts | 招募日志去忠诚；migrate 清旧档 loyalty 字段 |
| scripts/* | 相关断言更新 |

托管失误率与月费不动；测试补「托管不再扣忠诚、弟子不叛门」。

---

## 八、CR-11 世界观页面（方案 A）

### 8.1 设定文案（src/data/lore.json 新建）

结构化存：`intro`（开篇故事）、`table`（7 条机制对照：卖丹因果 / 买药香火 / 功德堂 / 药圃 / 弟子 / 天条热度 / 旧案三证）。文案按需求文档 CR-11 原文（「浊者留于人间，清者入我玄圃。因果为债，香火为粮」等），禁用「洗钱」等现代词。

### 8.2 展示组件（src/components/LorePage.tsx 新建）

- 复用 `.panel` / `.title-screen` 样式，含背景图与正文两栏；
- 入口：TitleScreen 加「背景故事」按钮（`onLore`）；SettingsPage 加「世界观」按钮（`onLore`）；App.tsx 用 `showLore` state 控制，两个入口共用组件；
- 悬停释义（title 属性）：AccountRoom 顶栏因果/香火两处、DisciplesPanel 弟子条目；文案分别「因果为债·卖丹所得，积压生业障」「香火为粮·玄圃买种聘灵所用」「灵气凝形·香火灵契，无忠诚之心」。

### 8.3 攻略文档

新建 `D:\Downloads\散修灵坊录_v2.5_游戏流程与攻略.md`（在 v2.0 版基础上新增世界观章节 + 本版机制更新），完成后上传资料库个人空间（替换旧版或新节点均可，以新节点为默认以便追溯）。

---

## 九、测试与验收

1. `npx tsc --noEmit`；
2. `node scripts/selfcheck.mjs`（新增断言：阶段 minMonths、条件文本、抵达预览一致性、因果纪事文案、结局判定表共用、存档槽位、忠诚移除）；
3. `node scripts/e2e.cjs`（新增：听证确认取消/确认、结局→自由经营、多槽新开/读档/旧档迁移、关闭自动存档、世界观入口）；
4. `scripts/ui-audit.mjs` 更新版本号与新增 6 项（条件进度条、抵达弹窗明细、听证弹窗、开始界面槽位、世界观页、弟子面板无忠诚），Electron 启动带防节流参数，截图卡住按既有排障流程处理；
5. 打包 `node scripts/package-portable.mjs`（先确认 `version.json` = 2.5，避免覆盖旧版本目录），窗口标题用 PowerShell `MainWindowTitle` 验证；
6. 整包压缩 `LingFang_v2.5.zip` 供分发（此前用户反馈单拷 exe 缺 dll）。

---

## 十、交付物

- `release/LingFang_v2.5/LingFang_v2.5.exe`（及整包 zip）
- `D:\Downloads\散修灵坊录_v2.5_游戏流程与攻略.md`（并上传资料库）
- 需求/开发文档 v2.5
