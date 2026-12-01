# 《散修灵坊录》变更说明 v2.11

> 日期：2026-11-28
> 基线：v2.10
> 版本：2.11

## 一、本次变更总览

按用户要求，使用本机 `E:\AI_Video` 已安装的 **ComfyUI + MiniMax H3 Image** 生图能力，把 v2.10 新增的 15 张占位图全部替换为精细图。游戏逻辑不变，仅替换 `public/assets/final/` 下的同名图片。

生图链路：ComfyUI 服务 `http://127.0.0.1:8188`（MiniMax H3 Image / `minimax_h3_image_pruned_int8_convrot.safetensors`），提示词与批处理脚本位于：

- `E:\AI_Video\_work\linfang_prompts_v2_10.py` — 15 张图的中文意图与英文提示词
- `E:\AI_Video\_work\linfang_gen_v2_10.py` — 调 API、裁切、圆形透明图标、阿墨抠图
- `E:\AI_Video\_work\linfang_v2_10_out\` — 成品 15 张 + `_raw_*` 原始生成图

## 二、替换的 15 张精细图

| 类别 | 文件 | 规格 | 说明 |
|---|---|---|---|
| 书童阿墨 | `portrait_assistant.png` | 512×640 RGBA 透明 | 青绿色小书童抱卷立绘；GrabCut 抠图去除米色背景，透明背景干净 |
| 驿传横幅 | `bg_courier.png` | 1280×720 | 古风驿道、马队、驿站、晨雾 |
| 运输图标 3 张 | `transport_paper.png` / `transport_hire.png` / `transport_beast.png` | 128×128 RGBA 透明 | 书信 / 挑夫 / 灵兽，圆形构图，22px 仍可辨 |
| 页面横幅 10 张 | `bg_visitor` / `bg_market` / `bg_herb_shop` / `bg_inventory` / `bg_codex` / `bg_contacts` / `bg_karma` / `bg_reputation` / `bg_relief` / `bg_office` | 1280×720 | 全部水墨淡彩、主体居中、无文字水印 |

画风沿用已成稿的 25 张正式图：宣纸水墨、青绿/赭金/朱砂矿物颜料、仙侠氛围；所有图均不含文字、签名、水印或边框。`placeholder/` 目录保留原占位图作为加载失败兜底，不再被正常读取。

## 三、版本与代码改动

- 版本号 2.10 → 2.11：`package.json`、`version.json`、`src/data/initialState.json`、`src/engine/state.ts`（migrate）、selfcheck / e2e / ui-audit 版本断言同步。
- 业务代码零改动：`AssetImage` 仍按 `final/ → placeholder/` 顺序读图。
- 新增 `docs/正式图预览_40张.png`：25 张原有正式图 + 15 张新精细图总览。

## 四、验证结果

| 项目 | 结果 |
|---|---|
| TypeScript 类型检查 + vite build | 通过 |
| selfcheck | 276 PASS / 0 FAIL |
| e2e | 113 PASS / 0 FAIL |
| UI 巡检（打包版 exe，22 页 + 全部断言） | 0 失败；10 处横幅、阿墨头像、运输图标均命中 `final` 且无破图 |
| 图片完整性 | `public/assets/final/`、`dist/assets/final/`、打包产物三处均 40 张 |
| 显示尺寸抽查 | 横幅裁 110px 后主体清晰；阿墨 56×66 可辨；运输图标 22px 可区分 |
| 版本号 | 存档与巡检报告均为 2.11 |

## 五、交付物

- `release/LingFang_v2.11/LingFang_v2.11.exe`（**整目录使用，勿单独拷 exe**）
- `docs/正式图预览_40张.png` — 全部正式图总览
- `docs/散修灵坊录_精细图规格说明_v2.10.md` — 规格与替换方法（已注明 v2.11 完成替换）
- `docs/WorkBuddy交付_变更说明_v2.11.md` — 本文档

原始生图与脚本保留在 `E:\AI_Video\_work\`，如需微调某张图，可改提示词/种子后运行：

```bat
E:\AI_Video\ComfyUI_windows_portable\python_embeded\python.exe E:\AI_Video\_work\linfang_gen_v2_10.py --force --only bg_visitor
```
