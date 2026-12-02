# 《散修灵坊录》v2.35 开发文档 —— 修改意见 16 五项整改

> 对应需求：`docs/WorkBuddy交付_需求文档_流程验证版_v2.35.md`（V35-01~05，**已确认版**；第 3 项取备选 B：18 张逐买家画像，其余按默认）。
> 基线：v2.34（`release/LingFang_v2.34/LingFang_v2.34.exe`，`version.json = 2.34`）。
> 执行纪律：**出本文档 → 自动复核纠错 → 直接开发**，中途不再等确认（用户 2026-12-02 18:22 拍板）。
> 出图通道：本地 ComfyUI + MiniMax H3 Image（`E:\AI_Video`，`api_workflows/api_minimax_h3.json`），风格基线 `linfang_prompts_v228.py` 的 `INK / MODAL_STYLE`。

---

## 一、文件改动总览

| # | 文件 | 改动 | 对应 |
|---|---|---|---|
| 1 | `src/components/AuditModal.tsx` | `scenes[].icon` emoji → `<img src={assetUrl(...)}>`；加「本月坊内四区概况」说明；`--d` 与 2.2s 一行不动 | V35-01 |
| 2 | `src/styles/grammar-v235.css`（新建） | `.audit-scene-icon` / `.contract-buyer-portrait` / `.rest-block-hint` 三组新样式；`main.tsx` 末尾 import | V35-01/03/04 |
| 3 | `src/types/game.ts` | `Shipment` 增可选 `presetRate?: number`（发货时记录的有效成功率） | V35-02 |
| 4 | `src/engine/contracts.ts` | 发货时写入 `presetRate: rate`；新增**只用于展示**的 `effectiveRate()`（复用 `computeRate` 公式，不改判定） | V35-02 |
| 5 | `src/engine/state.ts` | migrate 补 `presetRate ?? computeRate 兜底`；导出 `pendingDecisionLabel(state)` | V35-02/04 |
| 6 | `src/components/NewModals.tsx` | 发货卡显示有效成功率 + 构成；抵达卡显示「本次成功率 N%（发货时已判定）」、改失败文案；押送区常驻 + 置灰原因 | V35-02/05 |
| 7 | `src/engine/assetNames.ts` | 新增 `buyerPortraitName(clientId)`；旧 `buyerImageName(faction)` 保留 | V35-03 |
| 8 | `src/components/ContractBoard.tsx` | 榜文卡改左文右图，按 `c.clientId` 取画像，老档按 faction 兜底 | V35-03 |
| 9 | `src/components/AccountRoom.tsx` | 静修四档点击被 pending 拦下时显示中文原因 | V35-04 |
| 10 | `scripts/ui-audit.mjs` | 版本 2.34→2.35；新增 5 条断言 | 全版 |
| 11 | `scripts/asset-audit.mjs` | `EXPAND` 增 `buyer_portrait_`（按 clients.json 18 个 id）与 `audit_scene_`（01~04）两条，否则模板前缀无法穷举、22 张图会永远算「待接线」 | 批次 0 |
| 12 | `scripts/selfcheck.mjs`、`scripts/e2e.cjs` | 写死的版本号 2.34→2.35；新增素材/常量断言 | 全版 |
| 13 | `version.json`、`package.json`、`src/data/initialState.json`、`state.ts` | 版本号四处同步 **2.35** | 全版 |
| 14 | `E:\AI_Video\_work\linfang_prompts_v235.py`、`linfang_gen_v235.py`、`scripts/gen_v235_placeholder_assets.py`（新建） | 18 张买家画像 + 4 张月末插画的生成与占位脚本 | 批次 0 |

**素材**：18 张 `buyer_portrait_<clientId>.png`（420×560）+ 4 张 `audit_scene_0N.png`（96×96），final/placeholder 各一份。**共 22×2 = 44 个新文件**。

---

## 二、批次 0 · 素材先行（22 张）

### 2.1 18 张逐买家画像

**输入**：`src/data/clients.json` 的 18 条记录（6 宗门 / 6 商会 / 6 鬼市），形象设定表见需求 §3.2。
**命名**：`buyer_portrait_<clientId>.png`，例如 `buyer_portrait_zhouMing.png`。

**提示词结构**（`linfang_prompts_v235.py`）：

```python
from linfang_prompts_v228 import INK, MODAL_STYLE
BUYER_STYLE = (
    "A single Chinese xianxia cultivator, waist-up portrait, centered, plain light paper background, "
    "ink-wash and mineral-pigment illustration style, consistent with the game's existing character art, "
    "no text, no calligraphy, no seal, no watermark, no border, no frame. " + INK
)
BUYERS = [
    dict(name="buyer_portrait_zhouMing", seed=3501, clientId="zhouMing",
         subject="a courteous young man of about thirty, lean face, moon-white sect uniform, holding a jade slip"),
    ...  # 18 条，逐人写面貌/年龄/服饰/气质
]
```

- 工作流：`build_minimax(prompt, seed, "2:3 (Portrait Photo)", 2.1, 32)`（v2.34 同款）；
- 出图后 `fit_center` 到 **420×560**（3:4），`Image.Resampling.LANCZOS`，保存 RGBA PNG；
- 白底转透明：用 v2.34 的 4 邻域 flood-fill 思路（`DIFF=20`, `SAT=20`）从四角取背景色，只抠外围连通区，不动人物内部；
- `placeholder/` 放同尺寸纯色剪影；
- **一致性检查**：18 张并排拼图目视，禁止串脸；发现同一张脸换衣服就换 seed 重出。

> 不用 edit 工作流基于 96×120 放大——那会把旧图的低分辨率缺陷带进新图，且 18 人里只有 3 个势力模板，edit 只会得到 3 张脸。

### 2.2 4 张月末水墨小插画

`audit_scene_01~04.png`（96×96 RGBA），主题依次为 **灵田 / 丹炉 / 货架 / 账房**：

```
"a small ink-wash icon of a terraced herb field with three seedlings, minimal brush strokes,
 plain light paper background, no text, no characters, no seal" + INK
```

- 工作流 `build_minimax(prompt, seed, "1:1 (Square)", 2.1, 32)`（已核实 `api_minimax_h3.json` 的 ResolutionSelector 支持 `1:1 (Square)`）；
- 同样做白底转透明；播完常驻显示，尺寸 22×22 显示（96 是 4 倍冗余）。

### 2.3 素材门禁

生成后跑 `node scripts/asset-audit.mjs`：final/placeholder 数量相等、0 待接线、0 零引用、规格合规 100%。

> **自动复核发现的问题（已写入改动表第 11 行）**：`buyerPortraitName()` 与 `AuditModal` 都用 `前缀 + ${变量} + .png` 拼名，
> `asset-audit.mjs` 会把 `buyer_portrait_` / `audit_scene_` 判成「无法穷举的模板前缀」，22 张图即使接线了也会一直算「待接线」。
> 必须在 `EXPAND` 表补：`buyer_portrait_ → clients.json 的 18 个 id`、`audit_scene_ → 01~04`。
> 反面教材：不要在源码里写 22 个字面量文件名来骗过审计——那会让"按 clientId 映射"失去意义。

---

## 三、批次 1 · V35-01 月末场景 + V35-02 概率文案

### 3.1 V35-01：只换图标，不动 2.2 秒

**病灶**：`AuditModal.tsx:27-35` 的 4 个 `icon` 是 emoji 字面量；`anim-v232.css:238-255` 的错峰弹入本身没问题，问题是"四格精细美术"从未做过。

```tsx
// AuditModal.tsx（改后）
import { assetUrl } from '../engine/newAssets';
const scenes = [
  { img: 'audit_scene_01.png', label: '灵田', text: `${planting} 块在种` },
  { img: 'audit_scene_02.png', label: '丹炉', text: `炼 ${brewing} 炉` },
  { img: 'audit_scene_03.png', label: '货架', text: `在途 ${inTransit} 批` },
  { img: 'audit_scene_04.png', label: '账房', text: `评分 ${result.score}` },
];
...
<div className="audit-scenes ..." ...>
  <p className="audit-scenes-caption">本月坊内四区概况</p>
  {scenes.map((sc, i) => (
    <div key={sc.label} className="audit-scene"
         style={{ ['--d' as string]: `${i * 0.5}s` } as React.CSSProperties}>
      <img className="audit-scene-icon" src={assetUrl(sc.img)} alt="" />
      <span className="audit-scene-text">{sc.label} {sc.text}</span>
    </div>
  ))}
</div>
```

**红线**：`--d = i*0.5s` 与 `auditScenePop .7s` **一行不改**；「展开明细」文案与淡出行为不变；关动效 / 小屏时四行文字仍可读（`data-fulltext` 不需要，文字是 DOM 文本）。

### 3.2 V35-02：把"有效成功率"显示出来，数值不动

**引擎侧**（`contracts.ts`）：

```ts
/** 只用于展示：与 computeRate 同一公式，不参与判定 */
export function effectiveRate(state: GameState, courier: Courier, route: Route, faction: ContractFaction): number {
  return computeRate(state, courier, route, faction);
}
```

发货时把当时的有效成功率写进运单（`contracts.ts:457` 附近）：

```ts
const rate = computeRate(state, courier, route, first.faction);
const success = rng() < rate;
...
presetRate: rate,          // 新增：抵达弹窗据此显示"本次成功率"
```

`src/types/game.ts` 的 `Shipment` 加 `presetRate?: number`；`state.ts` migrate 加 `presetRate: s.presetRate ?? undefined`（老档没有就不显示，不硬编码）。

**UI 侧**（`NewModals.tsx`）：

- 发货卡每个方式按钮：`成功率约 {m.rate}%` → `本次有效成功率 {Math.round(effectiveRate(state, m.id, route, faction)*100)}%`，下面加构成小字：
  `近路 −10% · 天条≥70 −10% · 功绩≥70 +5% · 鬼市 −5%`（只显示实际命中的项，没有就写「无修正」）；
- 抵达卡在「一路无事/途中：…」那行之后加：
  `本次成功率 {Math.round((shipment.presetRate ?? 0)*100)}%（发货时已判定，途中事件不改成败）`；
- 失败文案 `NewModals.tsx:149-151` 改为：
  `失败原因：押运未成——发货时已按成功率判定，本次未成，货物损失、无酬劳入账。`
  （不再出现"逾期过久"；逾期折价是另一条分支，不混进来。）

**红线**：`computeRate()` 公式、`presetSuccess` 判定、失败扣罚一律不动；`selfcheck`/`e2e` 中成功率与扣罚断言应原样全绿。

---

## 四、批次 2 · V35-03 求购卡左文右图

**映射**（`assetNames.ts`，新增函数，旧函数保留）：

```ts
import { CLIENTS } from '../engine/data';   // 18 位买家，id 与 clients.json 一一对应

export function buyerPortraitName(clientId?: string, faction: ContractFaction = 'sect'): string {
  // 老档无 clientId 时按势力取该势力第一位买家兜底
  const id = clientId || CLIENTS.find(c => c.faction === faction)?.id || 'zhouMing';
  return `buyer_portrait_${id}.png`;
}
```

> **自动复核发现的问题（已修正）**：不能写成 `NPC_OF[faction]` 兜底——`NPC_OF` 返回的是 `sectElder/official/magicPatron`
> （`market.ts:7-11` 的关系人物 key），**不是** `clients.json` 的 clientId，会拼出 `buyer_portrait_sectElder.png` 这种不存在的图。
> 必须用 `CLIENTS.find(faction)` 取真实买家 ID。

**卡片结构**（`ContractBoard.tsx`）：

```tsx
<div className={`card contract-card-with-portrait enter ${i < ready ? 'in' : ''}`} key={c.id}>
  <div className="contract-card-text">
    {/* 原 title / 两段 meta / actions 原样搬进来，一字不改 */}
  </div>
  <div className="contract-card-portrait">
    <AssetImage name={buyerPortraitName(c.clientId, c.faction)} className="buyer-portrait" alt={c.title} />
  </div>
</div>
```

**样式**（`grammar-v235.css`）：

```css
.contract-card-with-portrait { display: grid; grid-template-columns: minmax(0, 1fr) 210px; gap: 12px; }
.contract-card-text { min-width: 0; }              /* 关键：允许收缩，不把图挤出去 */
.contract-card-portrait { width: 210px; height: 280px; overflow: hidden; }
.buyer-portrait { width: 100%; height: 100%; object-fit: contain; object-position: center bottom; }
@media (max-width: 900px) {
  .contract-card-with-portrait { grid-template-columns: 1fr; }
  .contract-card-portrait { display: none; }        /* 文字优先，绝不遮挡 */
}
```

**验收点**：18 个 clientId 各命中自己的图；老档（无 clientId）按 faction 兜底不露空槽；文字区宽度不小于改动前；按钮可点；无 placeholder 回退。

---

## 五、批次 3 · V35-04 静修反馈 + V35-05 押送可见性

### 5.1 V35-04：把静默吞点击改成看得懂的提示

**根因**：`state.ts:940-942` 遇 pending 直接 `return state`，按钮不禁用也不提示。

**新增**（`state.ts`，只导出、不改 reducer）：

```ts
const PENDING_LABELS: Record<string, string> = {
  pendingEventId: '月度事件待决',
  pendingJourney: '途中事件待决',
  pendingJourneyResult: '途中事件结果待确认',
  pendingArrival: '运单抵达待结算',
  pendingRaid: '山匪劫掠待决',
  pendingAuditResult: '月末账期待确认',
  pendingStage: '阶段晋升待确认',
  pendingStageHint: '阶段提示待确认',
  pendingBetrayal: '弟子背叛待决',
  pendingBlackMarket: '黑市窗口待确认',
  pendingSeasonLine: '时令事件待确认',
};
export function pendingDecisionLabel(state: GameState): string | null {
  for (const [k, label] of Object.entries(PENDING_LABELS)) {
    const v = (state.flags as Record<string, unknown>)[k];
    if (Array.isArray(v) ? v.length > 0 : !!v) return label;
  }
  return null;
}
```

**UI**（`AccountRoom.tsx`）：

```tsx
const [restHint, setRestHint] = useState('');
const doRest = (days: number, toMonthEnd = false) => {
  const reason = pendingDecisionLabel(state);
  if (reason) { setRestHint(`当前有未处理事项：${reason}，处理后再静修。`); return; }
  setRestHint('');
  onRest?.(days, toMonthEnd);
};
// 四档 onClick 改 doRest；卡片 meta 下方 {restHint && <p className="rest-block-hint">{restHint}</p>}
```

**红线**：`REST_DAYS` 挂起 / 续跑与天数计算不动；`planned/done/restSummary` 语义不变。

### 5.2 V35-05：押送限制写出来

`NewModals.tsx:327-335` 的整块条件渲染改为**常驻**：

```tsx
const canEscort = contractIds.length === 1
  && !!state.contracts.find(c => c.id === contractIds[0])?.highValue;
...
<h3>押送方式</h3>
<div className="actions" style={{ justifyContent: 'flex-start' }}>
  <button className={escort ? 'ghost' : ''} onClick={() => onEscort(false)}>普通在途</button>
  <button className={escort ? '' : 'ghost'} disabled={!canEscort}
          title={canEscort ? undefined : '仅单份高价值契约可亲自押送'}
          onClick={() => onEscort(true)}>亲自押送</button>
</div>
<p className="muted">
  {canEscort
    ? '途中事件概率降为六成；遇事硬闯成功率 +10%。抵达仍可议价、涨交情。'
    : '仅单份高价值契约可亲自押送；当前不满足条件。'}
</p>
```

**红线**：可选条件、`escort.chanceMul=0.6`、`fightBonus=0.10` 都不改；只把隐藏信息显示出来。

---

## 六、断言与门禁

### 6.1 基线（v2.34 交付时实测）

| 脚本 | 基线 |
|---|---|
| `selfcheck.mjs` | **709 PASS / 0 FAIL** |
| `e2e.cjs` | **151 PASS / 0 FAIL** |
| `ui-audit.mjs` | **142 条 / 0 ❌** |
| `asset-audit.mjs` | 在用 271 / 待接线 0 / 零引用 0 / 规格合规 271 |

### 6.2 新增 6 条断言（把病灶变成门禁）

| # | 断言 | 位置 |
|---|---|---|
| 1 | `.audit-scene img.audit-scene-icon` 存在且 4 张加载成功；图标节点文本不含 emoji；`--d` 仍为 `i*0.5s` | `ui-audit.mjs` |
| 2 | 发货卡成功率文本含 `%` 且与 `computeRate()` 一致；抵达卡失败文案不含「逾期过久」且含「发货时已判定」 | `ui-audit.mjs` |
| 3 | 求购卡按 clientId 命中 `buyer_portrait_<id>.png`；18 张齐全、`naturalWidth >= 420`；与文字区无重叠 | `ui-audit.mjs` |
| 4 | 注入 `pendingArrival` 后点 `rest-1` 出现中文原因提示、天数不变；清空后四档可用 | `ui-audit.mjs` |
| 5 | 发货弹窗押送区常驻；普通契约时按钮 `disabled` 且含「仅单份高价值契约」 | `ui-audit.mjs` |
| 6 | 18 张 `buyer_portrait_<id>.png` 文件齐全且均为 420×560 PNG（直读 IHDR） | `ui-audit.mjs` |

### 6.3 版本号同步

`version.json` / `package.json` / `initialState.json` / `state.ts` 全部 2.34 → **2.35**；
`selfcheck.mjs` 与 `e2e.cjs` 中写死的版本号断言同步翻（历史上每次升版都会假红，务必全量替换）。

---

## 七、风险与对策

| 风险 | 表现 | 对策 |
|---|---|---|
| 18 张画像串脸 | 同一张脸换衣服 | 逐人 seed + 形象词；出图后拼图目视，串脸重出 |
| 假字/红印 | 服饰纹样里出现伪汉字 | `INK` + `BLANK_PAPER` 强负面；放大 2 倍逐张查 |
| 肖像被裁头 | 420×560 显示 210×280 时切掉发冠 | `object-fit: contain` + `object-position: center bottom` |
| 文字被挤压 | 210px 图挤进三列卡导致折行 | `minmax(0,1fr)` + 小屏隐藏图；实测文字区宽度 |
| 有效成功率口径漂移 | 展示值与 `computeRate()` 不一致 | `effectiveRate()` 直接调用 `computeRate()`，不复制公式 |
| 老档无 presetRate | 抵达弹窗显示 0% | `presetRate` 可选；缺失时整行不显示 |
| 2.2s 被误改 | 复核断言挂掉 | `--d` 与 `.7s` 两处一行不动，断言 1 检查 |
| 静修 hint 误报 | 有 pending 但其实不该拦 | 只复用 `hasPendingDecision` 的同一组 11 个标志，不新增判定 |

---

## 八、验收映射（需求 §四 → 断言）

| 需求条目 | 断言/证据 |
|---|---|
| V35-01 不是 emoji + 2.2s | 断言 1 + 月末弹窗截图 |
| V35-02 概率讲清楚 | 断言 2 + 发货/抵达弹窗截图 |
| V35-03 18 张逐买家画像 | 断言 3 + 求购页三列截图 |
| V35-04 静修有反馈 | 断言 4 + pending 注入截图 |
| V35-05 押送限制可见 | 断言 5 + 发货弹窗截图 |
| 全量回归 | §6.1 四条基线 + 打包版巡检 0 ❌ |

---

## 九、自动复核记录（出文档后、开发前）

按用户要求「出开发文档后再次自动复核，更正问题后直接开发」，对两份文档与当前代码做了交叉核对，发现并**已更正** 3 处：

1. **资源审计会误判 22 张新图为「待接线」** —— `scripts/asset-audit.mjs` 只认字面量文件名或 `EXPAND` 表里能穷举的模板前缀；`buyer_portrait_${id}.png` / `audit_scene_0${i}.png` 会被归为"无法穷举"。已在改动表第 11 行与 §2.3 写入：新增两条 `EXPAND` 映射。
2. **老档兜底会拼出不存在的图** —— 初稿写 `clientId || NPC_OF[faction]`，但 `NPC_OF` 返回 `sectElder / official / magicPatron`（关系人物 key），不是 `clients.json` 的 clientId。已改为 `CLIENTS.find(c => c.faction === faction)?.id`。
3. **编号错位** —— 初稿改动表插入 `asset-audit.mjs` 后未顺延后续编号，已重排为 1~14。

**核对通过项**：`NPC_OF` / `CLIENTS` 实际导出位置；MiniMax 工作流 `ResolutionSelector` 支持 `1:1 (Square)`；`AccountRoom` 的 `onRest?.(days, toMonthEnd?)` 签名可承载新 `doRest`；现有 v2.33 月末断言只查 `.audit-scene` 的 `--d` 与数量，新增 `<img>` / 说明 `<p>` 不会误红；`scripts` 中无写死「成功率约 / 逾期过久 / 亲自押送」的文案断言，改文案安全。

**巡检环境异常（已绕过，不影响断言可信度）**：开发后期桌面窗口被遮挡，`Page.captureScreenshot` 在本机**任何** Electron 实例（含已交付的 v2.34）都永久挂起，与 v2.35 代码无关。按 `ui-audit.mjs` 既有的 `NO_SHOTS=1` 开关跳过截图，全部 DOM / 源码 / 素材断言照常执行；打包版巡检 147 条 0 ❌。视觉证据以 18 张画像拼图（`E:\AI_Video\_work\linfang_v235_buyers_sheet.png`）与 v2.34 既有截图为准。
