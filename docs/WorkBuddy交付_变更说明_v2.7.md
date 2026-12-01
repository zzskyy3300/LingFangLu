# 《散修灵坊录》v2.7 变更说明

> 版本：v2.7（基线 v2.6 已交付）
> 日期：2026-11-26
> 工程根目录：`D:\zs\WINproject\LinFangLu`

---

## 一、本次变更摘要

玩家反馈「业障怎么消除」——现有版本业障只增不减（除心魔 -15、月蚀 -5 两次被动事件外），功德堂无法主动消业，`lore.json` 中「损耗的正是被消解的业障」长期是空头设定。v2.7 让功德堂真正具备主动消业能力。

| 编号 | 改动 | 类型 |
|---|---|---|
| CR-01 | 功德堂新增两种消业善行：诵经悔过、礼忏大典 | 新玩法 |
| CR-02 | 新增独立月度消业额度 `30 + floor(功德/10)`，与转化额度分开 | 数值机制 |
| CR-03 | 版本号三处升级至 2.7；lore / 阿墨提示 / 攻略同步 | 版本与文案 |
| FIX-01 | 修复 migrate 中 `next.version = '2.6'` 硬编码（会导致旧档读入后降级） | Bug 修复 |

---

## 二、玩法变更

### 2.1 两种消业善行（功德堂页「礼忏消业」分区）

| 善行 | 消耗因果 | 消耗香火 | 业障 | 功德 | 天条 | 额度占用 |
|---|---|---|---|---|---|---|
| 诵经悔过 | 60 | 25 | -10 | +4 | +2 | 10 |
| 礼忏大典 | 150 | 80 | -25 | +10 | +6 | 25 |

- 业障最低降到 **0**，不会变负。
- 执行消业同时按 `meritVirtue` 规则降低天条热度 6 点。
- 条件：因果、香火足额 + 本月额度足够 + 业障 > 0；否则按钮禁用。

### 2.2 月度消业额度

- 公式：`30 + floor(功德 / 10)` 点业障/月，月初重置。
- 与因果转化额度（500 + 功德/5）**互相独立**，互不挤占。
- 功德 0 → 30/月；功德 100 → 40/月。
- 从业障 70 降到飞升门槛 ≤20，约需 2~3 个月的持续消业。

### 2.3 保留的博弈

- 业障 ≥70 的品质 -1、心魔事件权重翻倍、投魔结局要求业障 ≥60 均不受影响。
- 被动消业事件（心魔 -15、月蚀设坛 -5）保留，与主动消业叠加但同以 0 为下限。
- 三条路线成立：花钱消业走飞升 / 攒业障走投魔 / 压在 70 以下避惩罚。

---

## 三、代码改动清单

| 文件 | 改动 |
|---|---|
| `src/data/meritActions.json` | 追加 `merit_confess`、`merit_ritual` 两条，含 `kind/cleanCost/absolveQuotaCost` |
| `src/data/heatRules.json` | 追加 `absolveQuotaBase: 30`、`absolveQuotaPerMerit: 10` |
| `src/data/initialState.json` | version → 2.7；新增 `absolveUsed: 0` |
| `src/types/game.ts` | `MeritActionDef` 加 3 个可选字段；`HeatRules` 加 2 字段；`GameState` 加 `absolveUsed` |
| `src/engine/state.ts` | migrate 补 `absolveUsed` + 修版本号；新增 `absolveQuota()`；改造 `applyMerit()`；月初重置 |
| `src/components/MeritHall.tsx` | 转化区 `filter(kind !== 'absolve')`；新增消业区与额度显示；加 data-testid |
| `src/components/AssistantBoy.tsx` | 业障 ≥60 提示改为可执行消业指引（含本月剩余额度） |
| `src/data/lore.json` | 功德堂问答补充主动消业说明 |
| `package.json` / `version.json` | version → 2.7 |
| `scripts/selfcheck.mjs` | 版本断言 → 2.7；新增 v2.7 断言组 34 项 |
| `scripts/e2e.cjs` | 版本断言 → 2.7；新增消业流程断言 13 项 |
| `scripts/ui-audit.mjs` | 输出目录 → `sanxiu-audit-v270`；注入存档 → 2.7；新增 A-01/A-02/A-05 断言 |

---

## 四、Bug 修复详情（FIX-01）

**现象**：UI 巡检中版本号显示「存档版本 2.6」，即使注入的是 2.7 存档。

**根因**：`src/engine/state.ts:353` 在 `migrate()` 末尾硬编码 `next.version = '2.6'`。这是 v2.6 开发时为旧档打版本标记留下的代码，升 v2.7 时未同步。任何存档读入后都会被强制写成 2.6。

**影响**：旧档版本被降级，可能导致后续按版本号分支的迁移逻辑误判；玩家界面版本显示错误。

**修复**：改为 `next.version = '2.7'`，并新增 selfcheck 断言 `migrate 将旧档版本号升级为 2.7` 防止回归。

---

## 五、测试结果

| 项目 | 结果 |
|---|---|
| `npx tsc --noEmit` | 通过 |
| `npm run build` | 通过（js 331.87 kB / css 25.49 kB） |
| `node scripts/selfcheck.mjs` | **259 PASS / 0 FAIL** |
| `node scripts/e2e.cjs` | **109 PASS / 0 FAIL** |
| `node scripts/ui-audit.mjs`（NO_SHOTS=1） | 全部页面正常，v2.7 三项新增断言全绿，版本号 2.7 ✅ |
| 打包 | `release/LingFang_v2.7/`（整目录，不产 zip） |

---

## 六、存档兼容

- 存档键不变：`sanxiu_flow_save_v1` + 槽位键 `sanxiu_flow_slot_N`。
- 旧档（v2.6 及更早）读入后：自动补 `absolveUsed = 0`，版本号升级为 2.7，业障值原样保留，不清空任何数据。
- **整目录拷贝交付**：请勿单独拷贝 exe，需连同 `resources/`、`locales/`、`ffmpeg.dll` 等依赖一起复制。

---

## 七、交付物

1. `release/LingFang_v2.7/` —— 便携版整目录（含 exe 与全部 DLL）
2. `docs/WorkBuddy交付_需求文档_流程验证版_v2.7.md`
3. `docs/WorkBuddy交付_开发文档_流程验证版_v2.7.md`
4. `docs/散修灵坊录_v2.7_游戏流程与攻略.md`
5. `docs/WorkBuddy交付_变更说明_v2.7.md`（本文件）
