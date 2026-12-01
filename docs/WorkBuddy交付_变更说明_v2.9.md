# 《散修灵坊录》变更说明 v2.9

> 日期：2026-11-28
> 基线：v2.8.1
> 版本：2.9

## 一、本次变更

### 1. 25 张占位图全部替换为正式图（用户完成素材替换）

用户已按项目需求与设计，将 `public/assets/final/` 下 25 张占位图替换为精细正式图，代码未改动——`AssetImage` 组件原本就优先读取 `public/assets/final/` 同名文件，加载失败才回退 `placeholder/`。本次仅随版本打包进交付物，无需修改任何代码。

正式图清单（25 张）：

| 类别 | 文件 |
|---|---|
| 背景图 8 张 | bg_account_room / bg_alchemy / bg_contract_wall / bg_ending / bg_formation / bg_hearing / bg_merit_hall / bg_title |
| 组件图 7 张 | component_dry_rack / component_furnace / component_moon / component_red / component_spring / component_thunder / component_wood |
| 资源图标 4 张 | icon_clean / icon_karma / icon_merit / icon_tainted |
| 人物 1 张 | portrait_disciple |
| 丹药成品 5 张 | product_p01 ~ product_p05 |

核对结果：源目录 `public/assets/final/` 与构建产物 `dist/assets/final/` 逐文件比对完全一致（均 25 张）；打包版 `release/LingFang_v2.9/resources/app/dist/assets/final/` 同样 25 张齐全。UI 巡检新增断言验证正式图来自 final、无占位回退。

### 2. 修复账房天气文案过时（此前约定的待办）

**问题**：`src/components/AccountRoom.tsx` 炼丹页顶部写「当前天时：XXX（仅作氛围提示，不参与炼丹数值）」，但自 v2.1 CR-03 起，天气炉温实际会影响成丹率（`alchemy.ts` 中 `tempMod > 0 → +5%`，`< 0 → -5%`），丹房页 `AlchemyTable.tsx` 的提示已正确，只有账房页这处文案与实现不符。

**修复**：在 `AccountRoom` 组件顶部计算 `weather` 与 `tempMod`，文案改为动态显示：

- 炉温 +10% → 「当前天时：骄阳灼灵（炉温 +10%，成丹率 +5%，影响开炉成丹率）」
- 炉温 -10% → 「…（炉温 -10%，成丹率 -5%，影响开炉成丹率）」
- 炉温持平 → 「…（炉温持平，影响开炉成丹率）」

实际代码文案为「（{weatherHint}，影响开炉成丹率）」，`weatherHint` 按 `tempMod` 三态取上述值。仅文案变更，不改变任何数值或玩法。

### 3. 版本号 2.8.1 → 2.9

四处同步升级：`package.json`、`version.json`、`src/data/initialState.json`、`src/engine/state.ts`（migrate 的 `next.version`）；测试与巡检脚本的版本断言同步更新（selfcheck / e2e / ui-audit 输出目录与报告标题）。存档键不变，旧档读入自动升级到 2.9，数据不清空。

## 二、验证结果

| 项目 | 结果 |
|---|---|
| TypeScript 类型检查 | 通过 |
| selfcheck | 276 PASS / 0 FAIL |
| e2e | 113 PASS / 0 FAIL |
| 构建（npm run build） | 通过，js 333.31 kB |
| UI 巡检（开发态） | 0 失败，新增 2 条 v2.9 断言全绿 |
| UI 巡检（打包版 exe） | 0 失败，版本 2.9、文案与图片断言全绿 |
| 正式图完整性 | 源目录 / dist / 打包产物三处均 25 张、文件名完全一致 |

v2.9 新增巡检断言：

1. `[v2.9 账房天气文案]` — 天气提示与成丹率关联，无「仅作氛围提示」过时文案。
2. `[v2.9 正式图加载]` — 当前页图片均来自 `final`，无 `placeholder` 回退。

## 三、交付物

- `release/LingFang_v2.9/LingFang_v2.9.exe`（整目录使用，含全部依赖 DLL 与 25 张正式图；勿单独拷 exe）
- 本文档

## 四、存档兼容

存档键（`sanxiu_flow_slot_*` / `sanxiu_flow_save_v1`）不变。旧档读入后由 migrate 自动补默认值并将版本号升为 2.9，原有业障、弟子、库存等数据不清空。
