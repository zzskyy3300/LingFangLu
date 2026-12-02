# 《散修灵坊录》v2.36 开发文档 —— 修改意见 17 八项（已确认）

> 日期：2026-12-02
> 依据：`docs/WorkBuddy交付_需求文档_流程验证版_v2.36.md`（**已确认版**，§八 5 项全部按默认）
> 基线：v2.35（`selfcheck 709/0`、`e2e 151/0`、`ui-audit 148 条/0 ❌`、`asset-audit 293 在用/0/0`）
> 用户原话：「需求全部按默认，生成开发文档，自动核对无误后，自动进行开发」
> 纪律：自动复核 → 直接开发 → 全量回归 → 打包复验 → 提交。**不中途停等确认。**

---

## 1. 版本与范围

| 项 | 值 |
|---|---|
| 版本号 | **2.36**（四处同步：`version.json`、`package.json`、`src/data/initialState.json`、`src/engine/state.ts` 的 `next.version`） |
| 打包目录 | `release/LingFang_v2.36/LingFang_v2.36.exe` |
| 新增素材 | `visitor_13.png` 一组（600×900 RGBA，`final` + `placeholder`） |
| 总原则 | **不改玩法数值**：成功率、失败判定、价格、扣罚、托管费用/概率、押送效果、丹方与火候判定全部保持 v2.35 原值 |

---

## 2. 文件改动表

| # | 文件 | 改动 | 对应需求 |
|---|---|---|---|
| 1 | `src/data/visitorNames.json` | `visitors` **末尾**追加「鬼市牙人」（第 13 位） | V36-01 |
| 2 | `src/engine/visitors.ts` | 奇方访客名字段改为引用名单常量，避免再次硬编码漏登记 | V36-01 |
| 3 | `public/assets/final/visitor_13.png`、`public/assets/placeholder/visitor_13.png` | 新增 600×900 鬼市牙人半身像 | V36-01 |
| 4 | `src/styles/grammar-v228.css` | 新增 `button:hover:not(:disabled)::before` 全幅底纹；`button::after` 原 1px 高光**保留不动**；`button.seal:hover` 底色保持 v2.34 压深值不动；补 `button.danger:hover` 边框/深度重声明；禁用态 `cursor:not-allowed` | V36-02 |
| 5 | `src/styles/global.css` | 阿墨 `assistant-topic` / `assistant-more` / `assistant-quick` 复用同一 hover 底纹变量 | V36-02 |
| 6 | `src/engine/trusteeship.ts` | 导出 `trusteeActionsFor(s, discipleId, kind)`（复用 `actionsForStage` + 阶位修正 + 木灵根加成 + 下限 1），`executeTrusteeship` 改调该函数，避免两处公式漂移 | V36-03 |
| 7 | `src/components/DisciplesPanel.tsx` | 托管说明段落（三类动作/费用/分成/失误/职位维持费）；把 `actionsForStage(stage)` 改为按灵仆显示**实际 N 与构成**；删「月费 16 香火」旧 salary 字段 | V36-03 |
| 8 | `src/engine/data.ts` | `EFFECT_TOOLTIP` 补 5 条文案（清心/化毒/回气/护脉/暴烈增伤） | V36-04 |
| 9 | `src/components/CodexPage.tsx` | 导入 `effectTooltip`；特性卡 `{effectName(e.id)}` → `{effectTooltip(e.id)}`；品质页顶部提示改「炼出对应品质即解锁」；奇方已解锁格加精确丹方详情（主/辅/引 + 火候） | V36-04/05/07 |
| 10 | `src/engine/alchemy.ts` | 图鉴解锁 `finalQuality === 6 ? [Q_6]` → `finalQuality ? [Q_<n>]`（成功成丹时） | V36-05 |
| 11 | `src/data/codexRewards.json` | 补 `Q_1` ~ `Q_5` 条目（少量 merit / clean 奖励） | V36-05 |
| 12 | `src/components/ContractBoard.tsx` | 高价值契约卡加「高价值·可押送」标签 + 判定口径小字 | V36-06 |
| 13 | `src/components/NewModals.tsx` | 押送区不可押送原因按四类分别写明；可押送时写明具体丹药种类 | V36-06 |
| 14 | `src/components/AlchemyTable.tsx` | 「奇方传闻」区已解锁项显示精确丹方与火候；新增 3 行口径说明（奇方须三项 exact、无差方记忆、成丹即入册） | V36-07 |
| 15 | `src/components/AlchemyResultModal.tsx` | 丹药图标加 `reveal-spin` 旋转入场 class（约 .8s） | V36-08 |
| 16 | `src/styles/anim-v232.css` | 新增 `.reveal-spin` 与 `@keyframes spinIn`；`prefers-reduced-motion` 下退化为静态；新增动效关闭时的静态图示样式 | V36-08 |
| 17 | `src/components/AlchemyTable.tsx`、`src/components/SettingsPage.tsx` | 炼丹台与设置页写明动画清单与触发条件（动效开关 / 小屏 / 系统减少动态效果） | V36-08 |
| 18 | `scripts/ui-audit.mjs` | 版本 2.35→2.36；新增 10 条断言 | 全版 |
| 19 | `scripts/selfcheck.mjs`、`scripts/e2e.cjs` | 写死版本号 2.35→2.36；补品质写入/奇方数量断言 | 全版 |
| 20 | `version.json`、`package.json`、`src/data/initialState.json`、`src/engine/state.ts` | 版本号四处同步 2.36 | 全版 |
| 21 | `E:\AI_Video\_work\linfang_prompts_v236.py`、`linfang_gen_v236.py` | 鬼市牙人画像的生成脚本 | 批次 0 |

> 需求文档 §三 写「原有 1px 高光移到 `::before`，`::after` 作底纹」；**实施时改为反向**（`::after` 高光保持原位、`::before` 作底纹），原因是 `.assistant-typing::after` 等既有伪元素动画依赖 `::after`，改动风险更高。效果等同，已在 §9 复核记录中注明。

---

## 3. 逐项施工细节

### 3.1 V36-01 · 第 13 位访客

```jsonc
// src/data/visitorNames.json —— 只在末尾追加，不能插队
"visitors": [ "游方郎中", ..., "南巷药娘", "鬼市牙人" ]
```

- `visitorImageName()` 逻辑不变，第 13 位自动映射 `visitor_13.png`。
- `visitors.ts:49` 当前 `visitorName: '鬼市牙人'` 改为 `visitorName: VISITOR_NAMES.visitors[12]`（或导出常量 `ODD_VISITOR_NAME`），保证名单与逻辑同源。
- `scripts/asset-audit.mjs:96-97` 已按名单长度展开，新增文件后自动从 12 变 13，**无需改脚本**。
- 形象：青灰斗笠压半脸、墨绿对襟短褐、左手托黑漆木匣；与「游方郎中」（红巾老者 + 药箱）剪影/配色/道具明显区分；透明底、半身、无文字无印章。

### 3.2 V36-02 · hover 底纹

```css
/* grammar-v228.css —— button::after 的 1px 高光保持不动 */
button::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  background-image: linear-gradient(135deg, rgba(255,247,224,.16) 25%, transparent 25%,
                    transparent 50%, rgba(255,247,224,.14) 50%, rgba(255,247,224,.14) 75%, transparent 75%);
  background-size: 8px 8px;
  opacity: 0;
  transition: opacity var(--dur-fast) var(--ease-out);
}
button:hover:not(:disabled)::before { opacity: 1; }
/* seal 的 --btn-face 保持 v2.34 压深值 #b5473a/#8e2f25，不动 */
button.danger:hover:not(:disabled) { --btn-edge: var(--gold-pale); --btn-depth: #5c1e18; }
button:disabled { cursor: not-allowed; }
```

- 对比度须 ≥4.5:1，改动后用 `ui-audit.mjs` 原有 WCAG 断言复核。
- 禁用态不做底纹动画，避免误导可点；`title` 原因保留。

### 3.3 V36-03 · 托管说明与实际动作次数

- 在 `trusteeship.ts` 导出：
  ```ts
  export function trusteeActionsFor(s: GameState, rank: number, kind: TrusteeKind): number {
    return Math.max(1, actionsForStage(s.stage) + (rank - 2)
      + (kind === 'purchase' && /* 木灵根 */ true ? 1 : 0));
  }
  ```
  实际实现多传 `affinity` 参数，避免函数内查灵仆。`executeTrusteeship` 的 `:141` 改调它。
- `DisciplesPanel.tsx:38-39` 的「每类每月 {actionsForStage(stage)} 次」改为在灵仆卡片上显示各自的 `{N} 次（阶段 {base} + 阶位 {rank-2} + 木灵根 {+1}）`；顶部总览保留阶段基数但改标签为「阶段基数」。
- 托管说明文案（逐条）：
  - 采购：每月 N 次，每次入库 1 份库存最低药材，不额外花香火，每次分成 = 进价 ×5%。
  - 开炉：每月 N 次，每次产 1 份中品丹药，不扣药材，每次分成 = 基础价值 ×10%。
  - 运货：每月 N 次，每次发 1 单（纸人近路、基础价结算、不押送），每次分成 = 实收 ×5%。
  - 费用与风险：月费 = 基数 × 阶段系数，月初与上月分成、职位维持费（若任职 200 香火/月）一次扣；每次动作独立判失误 5%/8%/10%，采购失误 -15 香火、开炉降一档品质、运货业障 +3。
- 删除 `:66` 的 `月费 {d.salary} 香火`。

### 3.4 V36-04/05 · 图鉴

- `data.ts` 补 5 条 tooltip（原文案照抄需求 §2.4）。
- `CodexPage.tsx:53` 改 `effectTooltip(e.id)`；未发现分支不动。
- `alchemy.ts:312` 改：
  ```ts
  ...(finalQuality ? [codexIdFor('quality', String(finalQuality))] : [])
  ```
- `codexRewards.json` 的 `Q_1`~`Q_5` 建议：劣品 `{merit:1,clean:2}`、下品 `{merit:2,clean:4}`、中品 `{merit:3,clean:6}`、上品 `{merit:4,clean:8}`、极品 `{merit:5,clean:10}`，text 格式参照 `Q_6`。
- 品质页顶部提示：改为「首次炼成丹药、对应品质或特性时自动记入丹方录」。

### 3.5 V36-06 · 高价值标签

- `ContractBoard.tsx` 标题行加：
  ```tsx
  {c.highValue && <span className="tag q3" style={{marginLeft:6}}>高价值·可押送</span>}
  ```
- 同卡片底部加小字：「高价值 = 非奇方且为解毒丹/护脉丹/暴烈丹的单份契约，与出价高低无关。」
- `NewModals.tsx:345-364` 不可押送原因按：① 多份 ② 奇方单 ③ 非指定丹药 三类分别写明（第四条「单份高价值但引擎拒绝」属异常兜底）。

### 3.6 V36-07 · 奇方详情

- `AlchemyTable.tsx` 的「奇方传闻（8）」区：
  - 已解锁（`state.codex.includes('O_<id>')`）显示 `主：… 辅：… 引：… 火候：<名>`；
  - 未解锁仍只显示 `unlockHint`。
- `CodexPage.tsx` 奇方已解锁格同样展示精确丹方（一行紧凑文案）。
- 材料中文名用 `getHerb(id).name`，火候用 `getHeat(o.heat).name`，**不写死中文**。
- 炼丹台加 3 行说明：奇方须三项与火候完全一致；系统不记住上次差方，速查列的是所有已入册丹方；成丹即入册，后续不改。

### 3.7 V36-08 · 动画

- 结果弹窗 `ProductIcon` 外包一层 `<span className={animOn ? 'reveal-spin' : ''}>`；`reveal-spin` 用 `spinIn .8s ease-out both`。
- 炉火关闭动效时的静态兜底：在 `AlchemyTable.tsx` 渲染 `<i className="flame-static" />`（CSS 画静态火焰形，不新增素材），与 `animOn` 的 `.flame` 二选一。
- 设置页与炼丹台说明动画清单与三种降级条件。
- 现有 `.reveal-*` 的 `animation:none!important` 规则不动，**只新增** `.reveal-spin` 的降级声明。

---

## 4. 断言设计（新增 10 条）

| # | 断言 | 位置 |
|---|---|---|
| 1 | 13 个访客名映射唯一；`visitor_13.png` 存在且 600×900 | `ui-audit.mjs` |
| 2 | `button.seal` / `.assistant-topic` hover 前后 `::before.opacity` 不同；禁用态 `cursor==='not-allowed'` | `ui-audit.mjs` |
| 3 | 托管说明含「不额外花香火」「月初扣除」「职位维持费」；N 与公式一致；无旧 salary | `ui-audit.mjs` |
| 4 | 2 条特性 tooltip 生效且不等于名称 | `ui-audit.mjs` |
| 5 | `alchemy.ts` 无 `finalQuality === 6` 硬编码；`codexRewards.json` 含 Q_1~Q_5 | `ui-audit.mjs` |
| 6 | 高价值标签与 `highValue` 同源；不可押送原因文案可见 | `ui-audit.mjs` |
| 7 | 8 条奇方详情齐全、火候与 `oddRecipes.json` 一致 | `ui-audit.mjs` |
| 8 | 品质 5 存档 → `reveal-narration` 含 `reveal-gold` 且动画名非 `none` | `ui-audit.mjs` |
| 9 | 点 `.herb-name` → `.herb-flying` 出现、约 470ms 后消失 | `ui-audit.mjs` |
| 10 | 关闭动效时静态图示在位、文字数字完整 | `ui-audit.mjs` |

> 开发期若遇与需求文档基线不符的既有断言，按「只增不减」原则修正断言使其反映新真实行为，**不得删除断言**。

---

## 5. 风险与对策

| 风险 | 对策 |
|---|---|
| 按钮 hover 底纹破坏 WCAG 对比度 | 用半透明斜纹 `::before` 不改字色；跑既有对比度断言复核 |
| `button::before` 与既有伪元素冲突 | 保留 `::after` 高光不动，只新增 `::before`；检查 `.assistant-typing::after` 不受影响 |
| 访客名单加人导致前 12 张错位 | 只在**末尾**追加；`asset-audit` 按名单长度展开，数量不符即红 |
| 品质 Q_1~Q_5 奖励造成资源膨胀 | 奖励取极低值（merit 1~5 / clean 2~10），一次性首炼奖励 |
| 托管说明与实际公式漂移 | `trusteeActionsFor()` 单一来源，UI 与执行器共用 |
| 奇方详情写死中文后数据变动不同步 | 一律 `getHerb().name` / `getHeat().name` 动态取 |
| CDP 截图在 Windows 上挂起（v2.35 已知环境问题） | 用脚本既有 `NO_SHOTS=1` 跑 DOM/源码断言，视觉证据用素材拼图或静态核对 |
| 版本号漏改导致假红 | 四处源码 + 两个测试脚本的写死版本号一起翻，跑门禁复核 |

---

## 6. 验收映射

| 需求 | 开发文档 | 门禁 |
|---|---|---|
| V36-01 | §3.1 | 断言 1 + `asset-audit` |
| V36-02 | §3.2 | 断言 2 + 既有 WCAG 断言 |
| V36-03 | §3.3 | 断言 3 + `selfcheck` 托管数值 |
| V36-04 | §3.4 | 断言 4 |
| V36-05 | §3.4 | 断言 5 |
| V36-06 | §3.5 | 断言 6 |
| V36-07 | §3.6 | 断言 7 |
| V36-08 | §3.7 | 断言 8 / 9 / 10 |

**全量回归**：`selfcheck 709+/0`、`e2e 151+/0`、`ui-audit 148+10/0 ❌`、`asset-audit 294 在用/0/0`；`tsc --noEmit` + `vite build` 通过；打包版标题页 `V2.36` + 全量巡检 0 ❌。

---

## 7. 施工批次

| 批次 | 内容 |
|---|---|
| 0 | 生成并安装 `visitor_13.png`（final + placeholder），`asset-audit` 复核 |
| 1 | V36-01 / V36-02 / V36-03（名单、按钮样式、托管说明与动作次数） |
| 2 | V36-04 / V36-05（tooltip、品质解锁与奖励） |
| 3 | V36-06 / V36-07 / V36-08（标签、奇方详情、动画与断言） |
| 4 | 版本号同步、四项门禁、构建打包、打包版巡检、清理、git 提交、记忆日志 |

---

## 8. 自动复核记录

本节在「自动复核」步骤完成后填写：逐项列出发现的问题与更正。

### 9.1 复核发现并已更正（2026-12-02）

1. **设置页文件名写错**：改动表原写 `src/components/SettingsPanel.tsx`，实核为 `src/components/SettingsPage.tsx`（`usePref('sanxiu_anim')` 在 `:19`，开关在 `:60`），已更正。
2. **`effectTooltip` 导入遗漏**：`CodexPage.tsx:3` 当前只导入 `effectName`，改为 `effectTooltip` 必须同步导入，已补进改动表第 9 行。
3. **`visitor_13.png` 计数口径**：`asset-audit` 的 `EXPAND['visitor_']` 按 `visitorNames.json` 长度展开（`scripts/asset-audit.mjs:96-97`），名单加人后自动从 12 张变 13 张；`asset-audit` 的「在用」按 basename 计，293 → **294**，不是 295。需求文档已修正。
4. **hover 伪元素方位调整**：需求 §2.2 原写「`::after` 高光移到 `::before`、`::after` 作底纹」；实核 `.assistant-typing::after` 等既有动画依赖 `::after`（`anim-v232.css`），改为保留 `::after` 高光、新增 `::before` 底纹，效果等同且风险更低，见 §2 表下注。
5. **版本号断言基线**：`scripts/ui-audit.mjs:813` 当前写死 `2.35`、`scripts/e2e.cjs:38/235/251` 与 `scripts/selfcheck.mjs` 多处写死 `2.35`，必须随四处源码一起翻到 `2.36`，否则假红。已列入改动表第 18/19 行。
6. **代码事实抽查通过**：`CodexPage.tsx:75-90` 奇方格 / `:59-73` 品质格插入点、`AlchemyTable.tsx:263-270` 奇方传闻区、`AlchemyResultModal.tsx:38` 丹药图标、`DisciplesPanel.tsx:38-39,66,71` 托管文案、`getHerb/getHeat` 可从 `data.ts` 直接导入、`button::after` 在 `grammar-v228.css:140-147` —— 与开发文档描述一致。
7. **需求/开发文档映射一致**：8 条需求 ↔ 8 组实现 ↔ 10 条断言 ↔ 4 个批次，无遗漏、无多余；§八 5 项全部按默认，无备选落地。
8. **朱砂按钮 hover 提亮会破坏对比度（施工中更正）**：`grammar-v228.css:803-807` 的 `button.seal:hover` 在 v2.34 被刻意压深到 `#b5473a/#8e2f25`（注释写明原 `#c95845` 配近白字仅 3.85:1，压深后 4.87:1），而 `ui-audit.mjs` 的悬停对比度断言门槛为 4.5:1。若按需求原方案提亮会假红。实现改为**保持压深底色不动**，悬停反馈完全由 `::before` 斜纹底纹 + `danger` 的边框/深度变化提供；需求 §2.2 与开发 §3.2 已同步更正。
9. **实测基线**：打包版 `NO_SHOTS=1` 全量巡检 **158 条 / 0 ❌**（148 基线 + 10 新断言）；`selfcheck 709/0`、`e2e 151/0`、`asset-audit 294 在用/0/0`；标题页读出 `V2.36`。CDP 截图仍受 v2.35 已记录的 Windows 桌面窗口状态影响，按既有开关跳过，不影响 DOM/源码断言。
