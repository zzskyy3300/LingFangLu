# 《散修灵坊录》v2.39 需求文档 —— 待发货契约卡片加求购丹药图

> 日期：2026-12-07
> 上一版：v2.38（**已编译成功**，已提交并同步 GitHub `4330c94`，`release/LingFang_v2.38/LingFang_v2.38.exe` 为正式最新版）
> 依据：用户 2026-12-07 00:52 原话「在每条契约的右边空白的地方加上求购入的图片，缩小到原来契约相称的高度，不要拉高原来契约的高度」；经澄清位置为「运单的待发货的契约卡片上」，尺寸约束答「对」。
> 归属变更：本条最初于 00:52 写入 v2.38（V38-17），因 v2.38 已编译封版，**按用户后续要求从 v2.38 撤回、改立 v2.39**，编号 V39-01。v2.38 需求文档已恢复为不含本条的定稿。
> 状态：**只定义需求与验收，不动代码、不出开发文档**。等用户输入「进行开发」再出 `WorkBuddy交付_开发文档_流程验证版_v2.39.md`，自复核无误后才施工。
> 基线：v2.38（`selfcheck 850/0`、`e2e 151/0`、`asset-audit 299 在用/0/0`，均实测通过）

---

## 〇、需求原文逐条对照

| # | 原文 | 判定 | 落在哪一条 |
|---|---|---|---|
| 1 | 「在每条契约的右边空白的地方加上求购入的图片」 | 在待发货契约卡片右侧空白区显示该契约求购的丹药图 | V39-01 |
| 2 | 「缩小到原来契约相称的高度」 | 图片缩到与现有卡片内容相称的高度（42×52px 量级，与买家头像同高） | V39-01 |
| 3 | 「不要拉高原来契约的高度」 | 加图前后卡片 DOM 高度必须一致，图片不得撑高行高 | V39-01（硬约束） |
| 4 | 澄清「在运单的待发货的契约卡片上」 | 位置唯一锁定「货卷 · 成品与发货」页「待履约契约 · 勾选后发货」卡片 | V39-01 |
| 5 | 澄清尺寸约束答「对」 | 确认按「缩小、不拉高」执行 | V39-01 |

---

## 一、本版定位

1. 本版只有**一条展示型需求**：在待发货契约卡片右侧加一张求购丹药图，让玩家一眼看出「这张单子求购哪味丹药」。
2. **不改任何判定与数值**：履约判定、酬劳估算、交期、勾选/发货/撤令行为全部不动。
3. **不新增素材**：复用已有 `product_p01.png`~`product_p05.png`，不改 `assetNames.ts` 映射。
4. 唯一硬约束是**不拉高原契约卡片高度**——这是本版的验收红线。
5. v2.38 已编译封版并交付，本版**独立施工、独立出包**（`LingFang_v2.39.exe`），不与 v2.38 混合。

---

## 二、现状核查（2026-12-07 实核）

| 项 | 现状 |
|---|---|
| 卡片结构 | `src/components/InventoryPanel.tsx:88-143`：「待履约契约 · 勾选后发货」卡片，`.card.card-with-avatar`（在途加 `.contract-in-transit`），内部只有「左买家头像 `buyer-avatar`（42×52px）+ 右文字 `<div>`（flex:1）」两段，右端留白 |
| 卡片布局 | `src/styles/global.css:875-882`：`.buyer-avatar` 42×52px，`object-fit:cover`；`.card-with-avatar { display:flex; gap:10px; align-items:flex-start }`，`> div:last-child { flex:1; min-width:0 }`——**flex 行内加第三段会抬高整卡**，这是「不拉高」要重点防的 |
| 求购丹药 | 每张契约的 `c.requiredProduct` 是丹药 id；`src/engine/assetNames.ts:7-10` `productImageName()` 映射到 `product_p01.png`~`product_p05.png`（`public/assets/final/` 与 `placeholder/` 均在） |
| 已有组件 | `src/components/ProductIcon.tsx`：`product-icon` 固定尺寸 + 底图 + 品阶外框 + 品阶角标；库存卡 `InventoryPanel.tsx:53` 已用 `size={52}` |

**为何不是别的位置**：榜文墙 `ContractBoard.tsx` 卡片右侧已有 210px 买家画像、是「接令」不是「发货」；`NewModals.tsx` 的 `ShipmentModal` 只有文字列表；`ShipmentDock.tsx` / `CourierPage.tsx` 显示的是**已发出的在途运单**。用户澄清的「运单的待发货的契约卡片」唯一对应 `InventoryPanel.tsx` 的这段。

---

## 三、需求条目

### 3.1 V39-01 · 待发货契约卡片加求购丹药图

**定案**

| 项 | 定案 |
|---|---|
| 位置 | 卡片的**右侧空白区**，排在 buyer-avatar 与文字 `<div>` 之后，作为 flex 行第三段；或包进右文字区的右上角（具体由开发文档定案） |
| 内容 | 该契约 `c.requiredProduct` 对应的丹药图，展示「这张单子求购哪味丹药」 |
| 图片来源 | 复用现有 `product_p0N.png`，**不新增素材**；用 `ProductIcon` 或 `AssetImage + productImageName()`，不改 `assetNames.ts` |
| 品阶框 | 展示的是「求购什么」，不是库存里的某一炉丹药，**不叠加品阶外框/角标**（`showFrame={false}`），避免误读为已持有该品阶 |
| 尺寸 | 缩到与卡片相称的高度：建议 **42×52px 量级**（与 `buyer-avatar` 同高），`object-fit: contain`，`flex: 0 0 auto`；具体数值由开发文档定，但**必须小于卡片原内容高度** |
| **不拉高卡片（硬约束）** | 加图前后卡片高度必须一致。用「等高 flex 子项 + `object-fit:contain`」把图片塞进现有行内，**不得**因图片更高/换行/`min-height` 把卡片撑高；图片自身不得引入 margin/padding 撑开行高 |
| 窄窗 | ≤900px 时若卡片变窄，图片应缩小或让文字区收缩，仍**不换行、不撑高、不溢出** |
| 状态一致 | 在途（`contract-in-transit`）、运送失败可重发的卡片**同样显示**求购图，样式一致 |
| 不改的 | 勾选/发货/撤令行为、履约判定、数量品质交期文案、`canFulfill`/`estimateReward`/`allocFor` 全部不动；不改 buyer-avatar、不改全局 CSS 里其它 `.card-with-avatar` 用法 |

**建议新增断言（开发文档细化）**

1. 每张待履约契约卡片都渲染求购丹药图，且 `productImageName(c.requiredProduct)` 命中现有素材；
2. 图片 `size` 不超过 `buyer-avatar` 高度，求购图 `showFrame={false}`（无品阶外框）；
3. 加图前后卡片 DOM 高度不变（源码级：图片容器无 `min-height`、无撑高 margin，配合实测）；
4. 在途/失败卡片同样渲染求购图；
5. `ui-audit` / `selfcheck` / `e2e` / `asset-audit` 不低于基线（图片复用已有素材，asset-audit 不新增在用数）。

**验收**

- 待发货契约卡片右侧出现求购丹药图，与卡片高度相称；
- 加图前后卡片高度一致，窄窗不换行不溢出；
- 在途/失败卡片同样显示；勾选、发货、撤令照旧；
- 全量门禁不降低（850 / 151 / 299 基线）。

---

## 四、验收标准

| 编号 | 验收点 | 手段 |
|---|---|---|
| **V39-01** | 待发货契约卡片右侧显示求购丹药图、尺寸与卡片相称；加图前后卡片高度一致；在途/失败卡同样显示、窄窗不溢出；勾选发货撤令照旧 | 自检 + 实测 |

**回归红线**

| 脚本 | v2.38 基线 | 本版要求 |
|---|---|---|
| `selfcheck.mjs` | 850 PASS / 0 FAIL | 只增不减，0 FAIL |
| `e2e.cjs` | 151 PASS / 0 FAIL | 只增不减，0 FAIL |
| `asset-audit.mjs` | 299 在用 / 0 待接线 / 0 零引用 | 不降低（本版不新增素材） |
| `npm run build` | 通过 | 通过 |

---

## 五、施工批次

| 批次 | 内容 | 状态 |
|---|---|---|
| 0 | 需求文档（本文件） | ✅ |
| 1 | V39-01 待发货契约卡片加求购丹药图 + 断言 + 全量回归 + 打包 `LingFang_v2.39.exe` | ⏳ 待开发命令 |

---

## 附录 A：编号对照

| 本版 | 用户原话 | 主题 | 类型 |
|---|---|---|---|
| V39-01 | 00:52「在每条契约的右边空白的地方加上求购入的图片，缩小到原来契约相称的高度，不要拉高原来契约的高度」；澄清「在运单的待发货的契约卡片上」 | 待发货契约卡片右侧加求购丹药图（不拉高卡片） | UI |

## 附录 B：现状证据

- `src/components/InventoryPanel.tsx:88-143`：「待履约契约 · 勾选后发货」卡片，`.card.card-with-avatar`，当前仅「买家头像 + 文字」两段，右端留白。
- `src/components/InventoryPanel.tsx:53`：库存卡已用 `<ProductIcon size={52}>`（求购图参照此尺寸，但 `showFrame={false}`）。
- `src/styles/global.css:875-882`：`.buyer-avatar` 42×52px、`.card-with-avatar { display:flex; align-items:flex-start }`、右文字区 `flex:1`——加第三段图片会抬高整卡，是「不拉高」的防点。
- `src/engine/assetNames.ts:7-10`：`productImageName()` → `product_p01.png`~`p05.png`（final/ 与 placeholder/ 均在，无需新增素材）。
