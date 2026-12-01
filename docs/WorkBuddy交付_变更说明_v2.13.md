# 《散修灵坊录》变更说明 v2.13

> 日期：2026-11-29
> 基线：v2.12
> 版本：2.13
> 依据：`D:\zs\WINproject\需求文档\灵坊录-修改意见3.docx`（16 条）
> 需求文档：`docs/WorkBuddy交付_需求文档_流程验证版_v2.13.md`

## 一、本次变更总览

按附件 16 条意见逐项落地，全部为 UI / 图片 / 文案 / 启动表现改动，**不含玩法数值、结算逻辑、结局条件改动**。用户已确认 7 项待确认事项（详见需求文档「六、待确认事项」）。

流程严格按用户要求执行：**先出需求文档确认 → 生成 70 张占位图 → 改程序 → 用本机 ComfyUI + MiniMax H3 Image 生成 70 张精细图 → 覆盖 `final/` → 重新编译打包**。

## 二、修改意见落地对照

| 意见 | 实现 |
|---|---|
| CR-01 术语改版 | 全局「账房」→「玄圃玉」（含剧情对白/结局文案）、「药材铺」→「药材园」、「弟子」→「灵仆」，共 125 处；书童介绍「账房小童」→「玄圃玉书童」，保留「阿墨」名字；42 个文件同步 |
| CR-02 玄圃玉分组框 | `NavRail.tsx` 用 `.nav-group` 把玄圃玉小世界 + 客卷/货卷/因果卷/丹卷/药材园/丹方录/灵仆圈成一组，CSS 加框与淡青绿底 |
| CR-03 药材图 | 12 味药材卡左侧各加 `herb_*.png`；`assetNames.ts` 新增 `herbImageName` 映射 |
| CR-04 药圃状态图 | 状态图移到地块卡片**右侧**；新增 `garden_empty.png`，空地也显示状态图 |
| CR-05 灵仆头像 | 在册卡与候选卡加 `servant_01~16.png`；按 `recruitNames.json` 顺序映射，未知名兜底第一张 |
| CR-06 全局文案 | 引擎日志、事件、结局、攻略文案中的旧术语全部替换，含剧情对白 |
| CR-07 奇方丹药图 | 丹方录 8 个奇方各加 `odd_p01~08.png`，不叠品阶框 |
| CR-08 人脉人物图 | 4 位人物卡加 `contact_01~04.png` |
| CR-09 救济选项图 | 功德堂 6（`merit_*`）+ 坊市·救急 4（`relief_*`）+ 破产救济 4（`aid_*`）共 14 张 |
| CR-10 榜文墙势力图 | 3 个势力分组头加 `faction_sect/guild/ghost.png` |
| CR-11 驿传图 | 新增 6 张在途状态图 `transit_*`；货物复用 `product_p01~p05`、信使复用 `transport_*`，不新增 |
| CR-12 书童半身像 | `portrait_assistant.png` 重做为 120×144 半身像，名字保留阿墨 |
| CR-13 设置图标 | 4 个选项标题前加 `setting_voice/anim/dock/lore.png` |
| CR-14 世界观弹窗 | 新增 `LoreModal.tsx`，首页「背景故事」与设置「阅读《玄圃玉》设定」统一为同一弹窗，点遮罩/×/关闭按钮退出 |
| CR-15 启动主题图 | 新增 `bg_splash.png`（水墨山径 + 程序叠加书法标题「散修灵坊录」），启动显示约 0.9 秒，可点击/按键提前跳过 |
| CR-16 精细图 | ComfyUI MiniMax H3 Image 生成，提示词/脚本/产物见 `E:\AI_Video\_work\linfang_*mod3*` |

## 三、新增图片（70 张，全部精细图已就位）

12 药材 + 1 空药圃 + 16 灵仆头像 + 8 奇方 + 4 人脉 + 6 功德堂 + 4 救急 + 4 破产救济 + 3 势力 + 6 在途状态 + 1 书童半身像 + 4 设置图标 + 1 启动主题图 = **70 张**。

规格与映射见 `docs/散修灵坊录_修改意见3_新增图片规格_v2.13.md`；70 张预览见 `docs/修改意见3_新增精细图预览_70张.png`。占位图脚本 `scripts/gen_mod3_placeholder_assets.py` 保留备查，`placeholder/` 仍为兜底。

生图链路：本机 ComfyUI（`E:\AI_Video`，MiniMax H3 Image），提示词 `E:\AI_Video\_work\linfang_prompts_mod3.py`，脚本 `linfang_gen_mod3.py`，产物 `linfang_mod3_out/`（含 `_raw_*` 原图）。启动图标题用 `linfang_finalize_mod3.py` 以书法字体程序叠加（AI 生图不出中文字）。

## 四、版本与验证

版本号 2.12 → 2.13：`version.json`、`package.json`、`initialState.json`、`state.ts`（migrate）、selfcheck / e2e / ui-audit 断言同步。

| 项目 | 结果 |
|---|---|
| TypeScript 类型检查 + vite build | 通过 |
| selfcheck | **283 PASS / 0 FAIL** |
| e2e | **113 PASS / 0 FAIL** |
| UI 巡检（打包版 exe，全部断言） | **0 失败 / 0 警告** |
| 图片完整性 | `public`、`dist`、打包产物 `final/` 均 147 张；70 张新图三处 MD5 一致 |
| v2.13 新增巡检 | 玄圃玉分组框、新增图片无破图、世界观弹窗 3 项全绿 |

## 五、交付物

- `release/LingFang_v2.13/LingFang_v2.13.exe`（**整目录使用，勿单独拷 exe**）
- `docs/WorkBuddy交付_需求文档_流程验证版_v2.13.md`
- `docs/散修灵坊录_修改意见3_新增图片规格_v2.13.md`
- `docs/修改意见3_新增精细图预览_70张.png`
- `docs/WorkBuddy交付_变更说明_v2.13.md` — 本文档
