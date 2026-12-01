# 《散修灵坊录》流程验证版 v2.7 开发文档

> 版本：v2.7
> 对应需求文档：`docs/WorkBuddy交付_需求文档_流程验证版_v2.7.md`
> 工程根目录：`D:\zs\WINproject\LinFangLu`
> 状态：**待确认**（确认后按本文档实施）

---

## 一、开发前基线

| 项 | 值 |
|---|---|
| 工程根 | `D:\zs\WINproject\LinFangLu` |
| 技术栈 | Vite + React 18 + TypeScript + Electron 33 |
| 当前版本 | 2.6（`version.json` / `package.json` / `src/data/initialState.json` 三处一致，`scripts/selfcheck.mjs:292` 断言 2.6） |
| 类型检查 | `npx tsc --noEmit` |
| 构建 | `npm run build`（= tsc --noEmit && vite build） |
| 自检 | `node scripts/selfcheck.mjs` |
| 端到端 | `node scripts/e2e.cjs` |
| UI 巡检 | `node scripts/ui-audit.mjs`（需先起带 `--remote-debugging-port` 的 Electron） |
| 打包 | `node scripts/package-portable.mjs` → `release/LingFang_v2.7/`（只产目录，不产 zip；历史 rar 是 v2.6 的，本次不沿用） |

### 已核对的代码事实（避免文档与实现脱节）

| 事实 | 位置 |
|---|---|
| `applyMerit()` 已有 `if (def.karmaGain) state.resources.karma += def.karmaGain;` —— 支持负数，但**无下限保护** | `src/engine/state.ts:461` |
| `convertQuota()` = `convertQuotaBase + floor(merit / convertQuotaPerMerit)` | `src/engine/state.ts:435-437` |
| `convertUsed` 的 migrate 补默认值在 `state.ts:238`，月初重置在 `state.ts:536` | 同左 |
| `MeritHall` 遍历 `MERIT_ACTIONS` 渲染全部卡片，当前无 `kind` 概念 | `src/components/MeritHall.tsx:33-51` |
| `MERIT_ACTIONS` 由 `meritActions.json` 导入，`HEAT_CONFIG` 由 `heatRules.json` 导入 | `src/engine/data.ts:9,15,46,68` |
| `DO_MERIT` action 只带 `actionId`，可直接复用 | `src/types/game.ts:702` |
| 阿墨业障提示在 `AssistantBoy.tsx` 的 `karma >= 60` 分支 | `src/components/AssistantBoy.tsx:71-72` |
| v2.6 顶栏常驻化已开发完成（GlobalInfoBar 已有行3/行4，AccountRoom 已删 topbar），**不受本次改动影响** | `src/components/GlobalInfoBar.tsx` |

---

## 二、CR-01/CR-02 改动文件清单

| 文件 | 改动类型 | 说明 |
|---|---|---|
| `src/data/meritActions.json` | 追加 | 末尾新增 2 条消业善行定义 |
| `src/data/heatRules.json` | 追加字段 | 新增 `absolveQuotaBase` / `absolveQuotaPerMerit` |
| `src/data/initialState.json` | 修改 | 新增 `absolveUsed: 0`，`version` → `2.7` |
| `src/types/game.ts` | 修改 | `MeritActionDef` / `HeatRules` / `GameState` 增字段；Action 无需新增 |
| `src/engine/state.ts` | 修改 | migrate 补字段、新增 `absolveQuota()`、改造 `applyMerit()`、月初重置 |
| `src/components/MeritHall.tsx` | 修改 | 新增消业额度显示与消业善行分区 |
| `src/data/lore.json` | 修改 | 功德堂问答补充消业说明 |
| `src/components/AssistantBoy.tsx` | 修改 | 业障 ≥60 提示改为可执行指引 |
| `package.json` / `version.json` | 修改 | 版本 → `2.7` |
| `scripts/selfcheck.mjs` | 修改 | 版本断言 → 2.7；新增消业断言组 |
| `scripts/e2e.cjs` | 修改 | 新增消业流程断言 |
| `scripts/ui-audit.mjs` | 修改 | 输出目录 → `sanxiu-audit-v270`；新增消业 UI 断言 |
| `docs/散修灵坊录_v2.7_游戏流程与攻略.md` | 新增 | 从 v2.6 攻略衍生，补消业玩法 |
| `docs/WorkBuddy交付_变更说明_v2.7.md` | 新增 | 变更清单 |

---

## 三、数据与类型改动

### 3.1 `src/data/meritActions.json`

在数组末尾追加（保留现有 4 条不动）：

```json
{ "id": "merit_confess", "name": "诵经悔过", "kind": "absolve", "taintedCost": 60, "cleanCost": 25, "cleanGain": 0, "meritGain": 4, "karmaGain": -10, "absolveQuotaCost": 10, "factionDelta": { "tianTiao": 2 }, "desc": "业障 -10 · 功德 +4 · 天条 +2 · 香火 -25" },
{ "id": "merit_ritual", "name": "礼忏大典", "kind": "absolve", "taintedCost": 150, "cleanCost": 80, "cleanGain": 0, "meritGain": 10, "karmaGain": -25, "absolveQuotaCost": 25, "factionDelta": { "tianTiao": 6 }, "desc": "业障 -25 · 功德 +10 · 天条 +6 · 香火 -80" }
```

### 3.2 `src/data/heatRules.json`

在 `convertQuotaPerMerit` 之后追加：

```json
"absolveQuotaBase": 30,
"absolveQuotaPerMerit": 10
```

### 3.3 `src/data/initialState.json`

- `"version": "2.6"` → `"version": "2.7"`
- 顶层新增 `"absolveUsed": 0`（紧邻 `convertUsed`）

### 3.4 `src/types/game.ts`

```ts
// MeritActionDef（约 570 行）增加 3 个可选字段
export interface MeritActionDef {
  id: string;
  name: string;
  taintedCost: number;
  cleanGain: number;
  meritGain: number;
  factionDelta: Partial<FactionState>;
  karmaGain?: number;
  kind?: 'convert' | 'absolve';   // 缺省视为 convert，旧配置零改动兼容
  cleanCost?: number;             // 消业的香火成本
  absolveQuotaCost?: number;      // 占用的消业额度（业障点数）
  desc: string;
}

// HeatRules（约 629 行）增加 2 个字段
export interface HeatRules {
  // ...原有字段...
  absolveQuotaBase: number;
  absolveQuotaPerMerit: number;
}

// GameState（约 439 行）增加 1 个字段（紧邻 convertUsed）
absolveUsed: number;

// Action：无需新增，复用 { type: 'DO_MERIT'; actionId: string }
```

---

## 四、引擎改动（`src/engine/state.ts`）

### 4.1 migrate（约 238 行与 353 行）

**两处改动**：

1. 紧邻 `convertUsed` 补默认值：

```ts
if (typeof next.absolveUsed !== 'number') next.absolveUsed = 0;
```

> 只补默认值，不得改动 `state.resources.karma`（旧档业障值原样保留）。

2. **【开发中发现的 v2.6 遗留 bug】** `state.ts:353` 的 `next.version = '2.6'` 必须同步改为 `'2.7'`：

```ts
next.version = '2.7';
```

> **问题**：v2.6 在 migrate 末尾硬编码了版本号。若升 v2.7 时不改，任何旧档读入后都会被强制降级为 2.6，UI 巡检显示「存档版本 2.6」，且后续版本判断逻辑错乱。这是必须修复项，已补 selfcheck 断言防止再漏。

### 4.2 新增额度函数（紧邻 `convertQuota()`，约 437 行后）

```ts
function absolveQuota(state: GameState): number {
  return HEAT_CONFIG.absolveQuotaBase + Math.floor(state.resources.merit / HEAT_CONFIG.absolveQuotaPerMerit);
}
```

### 4.3 改造 `applyMerit()`（439-467 行）

完整新实现（保留 convert 分支原有行为，仅新增 absolve 分支与 karma 下限）：

```ts
function applyMerit(state: GameState, actionId: string) {
  const def = MERIT_ACTIONS.find(a => a.id === actionId);
  if (!def || state.resources.tainted < def.taintedCost) return;
  const isAbsolve = def.kind === 'absolve';
  const cost = isAbsolve ? (def.absolveQuotaCost ?? def.taintedCost) : def.taintedCost;
  const quota = isAbsolve ? absolveQuota(state) : convertQuota(state);
  const used = isAbsolve ? state.absolveUsed : state.convertUsed;

  if (used + cost > quota) {
    log(state, isAbsolve ? '本月消业额度已尽，下月恢复' : '本月功德堂转化额度已尽，下月恢复');
    return;
  }
  if (isAbsolve && state.resources.clean < (def.cleanCost ?? 0)) return;
  if (isAbsolve && state.resources.karma <= 0) return;

  if (isAbsolve) state.absolveUsed += cost;
  else state.convertUsed += cost;

  state.resources.tainted -= def.taintedCost;
  if (isAbsolve) state.resources.clean -= (def.cleanCost ?? 0);

  let cleanGain = def.cleanGain;
  if (def.id === 'merit_demon' && state.factions.magic >= 70) {
    cleanGain = Math.round(cleanGain * 1.2);
    log(state, '魔门≥70：魔门快渠香火 +20%');
    addHeat(state, 'meritDemon', '魔门快渠转换');
  } else if (def.meritGain > 0) {
    addHeat(state, 'meritVirtue', `${def.name}行善`);
  }
  state.resources.clean += cleanGain;
  state.stats.cleanLifetime += cleanGain;
  state.resources.merit += def.meritGain;
  state.monthlyVirtueGain += def.meritGain;
  if (def.karmaGain) {
    state.resources.karma = Math.max(0, state.resources.karma + def.karmaGain);
  }
  for (const [key, delta] of Object.entries(def.factionDelta)) {
    const k = key as keyof GameState['factions'];
    state.factions[k] = clamp(state.factions[k] + (delta ?? 0), 0, 100);
  }
  log(state, isAbsolve
    ? `${def.name}：因果 -${def.taintedCost}，香火 -${def.cleanCost ?? 0}，业障 ${def.karmaGain ?? 0}，功德 +${def.meritGain}`
    : `${def.name}：香火 +${cleanGain}${def.meritGain ? `，功德 +${def.meritGain}` : ''}`);
}
```

**关键点**：
- `karmaGain` 为负时 `Math.max(0, ...)` 保证不为负。
- convert 分支的 `convertUsed += def.taintedCost`、魔门加成、行善降热度、日志文案保持原样。
- absolve 分支的 `cleanGain = 0`，`state.stats.cleanLifetime += 0` 无副作用。

### 4.4 月初重置（约 536 行）

紧邻 `state.convertUsed = 0;` 追加：

```ts
state.absolveUsed = 0;
```

---

## 五、UI 改动（`src/components/MeritHall.tsx`）

### 5.1 顶部计算

```ts
const absolveQuotaTotal = HEAT_CONFIG.absolveQuotaBase + Math.floor(state.resources.merit / HEAT_CONFIG.absolveQuotaPerMerit);
const absolveRemain = Math.max(0, absolveQuotaTotal - state.absolveUsed);
```

### 5.2 说明段（28-31 行）

在现有「本月可转 X / 共 Y」后追加一句：

```tsx
本月可消业 <b>{absolveRemain}</b> / 共 {absolveQuotaTotal}
```

### 5.3 消业分区（插在 52 行 `</div>` 与 54 行 `<div className="divider-line" />` 之间）

```tsx
<div className="divider-line" />
<h3 style={{ margin: '4px 0 10px' }}>礼忏消业（化解已有业障）</h3>
<div className="grid-2">
  {MERIT_ACTIONS.filter(a => a.kind === 'absolve').map(a => {
    const hasKarma = state.resources.karma > 0;
    const affordable = state.resources.tainted >= a.taintedCost && state.resources.clean >= (a.cleanCost ?? 0);
    const withinQuota = state.absolveUsed + (a.absolveQuotaCost ?? 0) <= absolveQuotaTotal;
    const ok = hasKarma && affordable && withinQuota;
    return (
      <div className="card" key={a.id}>
        <div className="title">{a.name}</div>
        <div className="meta">
          消耗因果 <b>{a.taintedCost}</b> · 香火 <b>{a.cleanCost ?? 0}</b> → 业障 <b>{a.karmaGain ?? 0}</b><br />
          {a.desc}
          {!hasKarma && <><br /><span className="muted">业障已净，无须消业</span></>}
          {!withinQuota && <><br /><span className="warn-text">本月消业额度已尽，下月恢复</span></>}
        </div>
        <div className="actions">
          <button className="small" disabled={!ok} onClick={() => dispatch({ type: 'DO_MERIT', actionId: a.id })}>执行</button>
        </div>
      </div>
    );
  })}
</div>
```

> **必须把转化区的 `MERIT_ACTIONS.map(...)` 改为 `MERIT_ACTIONS.filter(a => a.kind !== 'absolve').map(...)`**（第 33 行），否则新增的两条消业善行会出现在转化区、且额度判断误用 `convertUsed`（500+），导致一个月内清空业障。消业区用 `filter(a => a.kind === 'absolve')` 单独渲染。两个分区互不混用。

### 5.4 数据测试标识（供 UI 巡检）

- 消业卡片容器：`data-testid="absolve-section"`
- 额度显示：`data-testid="absolve-quota"`
- 每张消业卡片按钮：`data-testid={"absolve-" + a.id}`

---

## 六、文案与版本改动

### 6.1 `src/data/lore.json`

`table` 中「功德堂做什么？」条目（约 20-22 行）的 `a` 字段改为：

> 化浊为清。善行消解因果中的浊气，余下清净愿力凝为香火；以香火行善、以功德礼忏，亦可化解既有业障。转化有每月额度，消业另有额度——旧业不清，新债又积，业障便会拖累开炉品质。

### 6.2 `src/components/AssistantBoy.tsx`

`karma >= 60` 分支（约 71-72 行）改为可执行指引，例如：

> 业障已过六十，开炉品质要受拖累。去功德堂做诵经悔过或礼忏大典，本月还能消 N 点；别等成丹率跟着遭殃。

其中 `N = HEAT_CONFIG.absolveQuotaBase + Math.floor(state.resources.merit / HEAT_CONFIG.absolveQuotaPerMerit) - state.absolveUsed`（需在该组件导入 `HEAT_CONFIG`，若未导入则补上）。

### 6.3 版本号三处

- `package.json` version → `2.7`
- `version.json` → `{"version": "2.7"}`
- `src/data/initialState.json` version → `2.7`

### 6.4 攻略文档

复制 `docs/散修灵坊录_v2.6_游戏流程与攻略.md` 为 `docs/散修灵坊录_v2.7_游戏流程与攻略.md`，在功德堂一节新增：

- 两种消业善行数值表
- 消业额度公式与示例
- 三条路线（飞升 / 投魔 / 承受惩罚）的策略提示

---

## 七、测试方案

### 7.1 `scripts/selfcheck.mjs`

- 第 292 行版本断言 `initial.version === '2.6'` → `'2.7'`
- 新增断言组「24) v2.7 功德堂消业」，至少覆盖：

| # | 断言 | 期望 |
|---|---|---|
| 1 | 诵经悔过 | 业障 -10、因果 -60、香火 -25、功德 +4、天条 +2、absolveUsed +10 |
| 2 | 礼忏大典 | 业障 -25、因果 -150、香火 -80、absolveUsed +25 |
| 3 | 业障 5 执行礼忏 | 业障 = 0（不为负） |
| 4 | 业障 0 执行消业 | 状态不变 |
| 5 | 香火不足 | 状态不变 |
| 6 | 额度不足 | 状态不变，日志含「消业额度已尽」 |
| 7 | `absolveQuota` 公式 | 功德 0→30、50→35、100→40 |
| 8 | 月初重置 | `absolveUsed` 归 0 |
| 9 | migrate 旧档 | 缺 `absolveUsed` 补 0，业障不变 |
| 10 | 消业降热度 | `meritVirtue` 规则生效（heat -6） |
| 11 | convert 回归 | 四种原转换行为不变（尤其魔门快渠仍 +25） |

### 7.2 `scripts/e2e.cjs`

新增消业流程：进入功德堂 → 读额度 → 执行诵经悔过 → 断言业障/额度/日志变化；再执行至额度耗尽 → 断言按钮禁用 / 状态不变。

### 7.3 `scripts/ui-audit.mjs`

- 输出目录 `sanxiu-audit-v260` → `sanxiu-audit-v270`
- 断言 `absolve-section`、`absolve-quota`、`absolve-merit_confess`、`absolve-merit_ritual` 可见
- 断言消业卡片与转化卡片分区正确（消业卡片不在转化区）

### 7.4 验收命令序列

```bash
cd D:/zs/WINproject/LinFangLu
npx tsc --noEmit
npm run build
node scripts/selfcheck.mjs
node scripts/e2e.cjs
# UI 巡检需先起 Electron（env -u ELECTRON_RUN_AS_NODE ./node_modules/electron/dist/electron.exe . --remote-debugging-port=9222）
node scripts/ui-audit.mjs
node scripts/package-portable.mjs
```

---

## 八、风险与注意点

1. **`MERIT_ACTIONS.map` 必须改 filter**：否则消业卡片会混入转化区，且额度判断走 `convertUsed`（500+），导致一月清空业障——这是本机制最大的实现陷阱。
2. **karma 下限**：`state.resources.karma += def.karmaGain` 必须改为 `Math.max(0, ...)`，否则会出现负业障。
3. **migrate 不动业障**：旧档补 `absolveUsed = 0` 即可，严禁顺手清理 `karma`。
4. **存档键不变**：继续用 `sanxiu_flow_save_v1` + 槽位键，不新增键名。
5. **v2.6 顶栏常驻化不受影响**：本次只改功德堂与数值，不碰 `GlobalInfoBar` / `AccountRoom`。
6. **打包目录**：本次产出 `release/LingFang_v2.7/`，不会覆盖 v2.6 目录与 rar。

---

## 九、实施顺序

1. 配置与类型（json ×3、game.ts）
2. 引擎（migrate、absolveQuota、applyMerit、月初重置）
3. UI（MeritHall）与文案（lore、AssistantBoy）
4. 版本号三处 + 攻略文档
5. 测试脚本断言 → 跑全绿
6. 打包 `release/LingFang_v2.7/` → 实机跑通消业 → 输出变更说明
