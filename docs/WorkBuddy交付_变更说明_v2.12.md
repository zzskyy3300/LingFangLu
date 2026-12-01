# 《散修灵坊录》变更说明 v2.12

> 日期：2026-11-29
> 基线：v2.11
> 版本：2.12
> 依据：`D:\zs\WINproject\需求文档\灵坊录-修改意见2.docx`

## 一、本次变更总览

按修改意见 5 条逐项落地：①左侧菜单常驻；②药圃三态图片；③丹药按品阶加外框；④库存丹药同款外框 + 买家头像；⑤丹方录/炼丹台丹药图片与特性、品质图标。

流程严格按用户要求执行：**先生成 38 张占位图 → 修改程序 → 用本机 ComfyUI + MiniMax H3 Image 生成 38 张精细图 → 覆盖 `final/` → 重新编译打包**。

## 二、修改意见落地对照

| 意见 | 实现 |
|---|---|
| 左侧菜单常驻 | 新增 `src/components/NavRail.tsx`，在 `App.tsx` 中作为独立网格区域常驻；`AccountRoom` 移除原菜单，避免重复。18 个菜单按钮在所有游戏页面可见 |
| 药圃 1~3 状态图 | `HerbShop.tsx` 每块地按空地/种子/长叶/结果显示 `garden_seed` / `garden_leaf` / `garden_fruit` 图 |
| 每种丹药单独样子 + 品阶外框 | 复用现有 5 张丹药图；新增 5 张 `quality_frame_2~6`（铜/银/金/金辉/金白），`ProductIcon` 组件叠加；上品及以上加闪耀动画。劣品不叠框 |
| 库存丹药同上 + 买家图片 | `InventoryPanel`、`AccountRoom` 货卷用 `ProductIcon`；契约卡加 3 张势力买家头像，访客订单按 12 位访客名匹配头像 |
| 丹房丹药图 + 特性/品质特色图 | 丹方录丹药卡与炼丹台配方速查加丹药图（不叠品阶框）；丹方录特性 9 图标、品质 6 图标 |

## 三、新增图片（38 张）

- 药圃状态 3：`garden_seed` / `garden_leaf` / `garden_fruit`（128×128 RGBA）
- 品阶外框 5：`quality_frame_2` ~ `quality_frame_6`（128×128 RGBA）
- 买家头像 3：`buyer_sect` / `buyer_guild` / `buyer_ghost`（96×120 RGBA）
- 访客头像 12：`visitor_01` ~ `visitor_12`（96×120 RGBA）
- 特性图标 9：`effect_qingxin` 等（96×96 RGBA）
- 品质图标 6：`quality_1` ~ `quality_6`（96×96 RGBA）

规格与映射见 `docs/散修灵坊录_修改意见2_新增图片规格_v2.12.md`；预览见 `docs/修改意见2_新增精细图预览_38张.png`。占位图脚本 `scripts/gen_mod2_placeholder_assets.py` 保留备查，`placeholder/` 仍为兜底。

生图链路：本机 ComfyUI（`E:\AI_Video`，MiniMax H3 Image），提示词 `E:\AI_Video\_work\linfang_prompts_mod2.py`，脚本 `linfang_gen_mod2.py`，产物 `linfang_mod2_out/`（含 `_raw_*` 原图）。人物头像用 GrabCut + 连通域收紧抠成透明底；品阶框用背景色差生成空心透明环。

## 四、版本与验证

版本号 2.11 → 2.12：`package.json`、`version.json`、`initialState.json`、`state.ts`（migrate）、selfcheck / e2e / ui-audit 断言同步。

| 项目 | 结果 |
|---|---|
| TypeScript 类型检查 + vite build | 通过 |
| selfcheck | 276 PASS / 0 FAIL |
| e2e | 113 PASS / 0 FAIL |
| UI 巡检（打包版 exe，22 页 + 全部断言） | 0 失败；新增 5 项 v2.12 断言全绿 |
| 图片完整性 | `public`、`dist`、打包产物 `final/` 均 78 张；38 张新图三处 MD5 一致 |
| 左侧菜单 | 丹方录页仍保留 18 个按钮，位于主内容左侧 |

新增巡检断言：`[v2.12 常驻左侧菜单]`、`[v2.12 丹方录图标]`、`[v2.12 访客头像]`、`[v2.12 药圃状态图]`、`[v2.12 品阶外框与买家头像]`。

## 五、交付物

- `release/LingFang_v2.12/LingFang_v2.12.exe`（**整目录使用，勿单独拷 exe**）
- `docs/修改意见2_新增精细图预览_38张.png`
- `docs/散修灵坊录_修改意见2_新增图片规格_v2.12.md`
- `docs/WorkBuddy交付_变更说明_v2.12.md` — 本文档
