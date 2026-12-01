# 《散修灵坊录》v2.8 变更说明

> 基线版本：v2.7（功德堂消业）
> 变更日期：2026-11-26
> 交付目录：`D:\zs\WINproject\LinFangLu`

## 一、弟子解聘

- 弟子卡片新增「解聘」按钮，点击后先展开二次确认（「确认解聘」/「取消」），避免误操作。
- 解聘后该弟子从名册移除，其托管环节同时撤销（不再计月费、不再出现在坊内动态），日志写入「解聘弟子：XXX（聘礼不退，已撤销托管）」。
- 不退还聘礼；解聘本身不耗天。已付月费、已成丹药、在途运单均不受影响。
- 解聘不存在的弟子为无效操作，状态不变。

改动文件：`src/types/game.ts`（新增 `DISMISS_DISCIPLE`）、`src/engine/state.ts`（reducer 分支）、`src/components/DisciplesPanel.tsx`、`src/App.tsx`。

## 二、访客订单按钮按可交付条件灰显

- 新增 `visitorClaimBlocker(s, order)` 作为**唯一判定源**：订单过期、或无匹配成品（同为 `productId`、`quality >= 要求`、`quantity >= 要求`）时返回不可交货原因。
- `claimVisitor()` 复用该判定，UI 与引擎不会再出现「按钮可点但扣不到货」。
- 访客卡片「交货」按钮在不可交付时禁用（灰显），悬停有原因提示，卡片下方显示「库存缺 XX（品级以上）×N」；可交付时按钮正常可点。

改动文件：`src/engine/visitors.ts`、`src/components/VisitorPage.tsx`。

## 三、修复坊内动态显示原始 ID（截图 bug）

截图中小石头卡片显示「采购HERB_GANLUGEN·预计1天」。同类问题共三处，已全部改为中文名：

| 托管环节 | 修改前 | 修改后 |
|---|---|---|
| 采购 | `采购${herbId}` | `采购甘露根`（从 `HERBS` 取中文名） |
| 开炉 | `开炉${productId}` | `开炉清心丹`（`getProductDef().name`） |
| 运货 | `运货${contractId}` | `运货${contract.title}` |

顺带修复弟子页「炼丹托管」偏好下拉把 `P01` 等原始 ID 直接显示的问题，改为丹药中文名。

改动文件：`src/engine/trusteeship.ts`、`src/components/DisciplesPanel.tsx`。

## 四、版本号与存档

- 版本从 2.7 升至 **2.8**：`package.json`、`version.json`、`src/data/initialState.json`、migrate 内版本号已同步。
- 存档键不变；旧档读入自动升级到 2.8，原有业障、弟子、运单数据不清空。
- 新增字段：无（本次不新增存档字段）。

## 五、验证结果

| 项目 | 结果 |
|---|---|
| `npx tsc --noEmit` | 通过 |
| `node scripts/selfcheck.mjs` | **275 PASS / 0 FAIL** |
| `node scripts/e2e.cjs` | **113 PASS / 0 FAIL** |
| UI 巡检（开发态） | 0 失败；新增 8 条 v2.8 断言全绿 |
| 打包版实机巡检 | 0 失败；版本号 2.8，解聘与访客按钮断言全绿 |
| 打包版实机点击 | 访客交货因果 120→231（+111），订单与货物正确扣除 |

新增断言覆盖：解聘只移除目标弟子并撤销托管、无效解聘不改状态、访客四种可交付判定与交货成功/失败、三类任务文案中文名、UI 解聘二次确认与按钮灰显。

## 六、交付物

- `release/LingFang_v2.8/LingFang_v2.8.exe`（整目录使用，勿单独拷贝 exe）
- 本文档
