# 《散修灵坊录》变更说明 v2.10

> 日期：2026-11-28
> 基线：v2.9
> 版本：2.10

## 一、本次变更总览

按用户要求：①给出书童阿墨与运输的精细图规格；②为图片偏少的画面先加占位图，待流程确定后用精细图替换。

核心机制不变：`AssetImage` 组件**优先读 `public/assets/final/同名文件`，失败回退 `placeholder/`**。本次新增的 15 张占位图同时写入两个目录的同名文件，因此后续替换精细图只需覆盖 `final/` 同名文件，**代码零改动**。

## 二、新增 15 张占位图

| 类别 | 文件名 | 规格 |
|---|---|---|
| 阿墨立绘 | `portrait_assistant.png` | 512×640 RGBA |
| 运输横幅 | `bg_courier.png` | 1280×720 |
| 运输方式图标 3 张 | `transport_paper.png` / `transport_hire.png` / `transport_beast.png` | 128×128 RGBA |
| 页面横幅 10 张 | `bg_visitor` / `bg_market` / `bg_herb_shop` / `bg_inventory` / `bg_codex` / `bg_contacts` / `bg_karma` / `bg_reputation` / `bg_relief` / `bg_office` | 1280×720 |

两目录各从 25 张增至 **40 张**；打包产物内 `final` 40 张齐全。

占位图由 `scripts/gen_placeholder_assets.py` 生成，带中文标注便于辨认。精细图替换后该脚本无需再跑。

## 三、代码改动

### 1. 书童阿墨头像改为图片驱动

`src/components/AssistantBoy.tsx`：删除原内联 SVG `BoyAvatar`，改为 `<AssetImage name="portrait_assistant.png" className="assistant-avatar" />`。`src/styles/global.css` 给 `.assistant-avatar` 加 `object-fit: cover` 与圆角，避免 512×640 图在 56×66 框内拉伸。折叠态按钮（64×74）同步生效。

### 2. 运输画面加图

- `src/components/CourierPage.tsx`：导入 `AssetImage`，页首加 `bg_courier.png` 横幅（高 110）；运单卡片标题加 26×26 圆形运输方式图标（按 `courier` 字段映射 paper/hire/beast）。
- `src/components/ShipmentDock.tsx`：运单浮窗的 emoji 行人改为 22×22 圆形 `AssetImage`，保留原有 `dockBob` 上下浮动动画与急报高亮。

### 3. 其他页面批量加横幅

新增 `src/components/PageBanner.tsx`（统一封装 AssetImage，默认高 92、objectFit cover）。10 个页面各插入一行 `<PageBanner />`：访客、破产救济、声望榜、仙盟任职、药材铺、坊市、丹方录、人脉、因果卷、货卷。均插在标题行之后，不遮挡正文。

### 4. 版本号 2.9 → 2.10

`package.json`、`version.json`、`initialState.json`、`state.ts`（migrate）、selfcheck/e2e/ui-audit 断言与输出目录全部同步，无残留。

## 四、验证结果

| 项目 | 结果 |
|---|---|
| TypeScript 类型检查 | 通过 |
| selfcheck | 276 PASS / 0 FAIL |
| e2e | 113 PASS / 0 FAIL |
| 构建 | 通过（js 333.34 kB） |
| UI 巡检（开发态） | 0 失败，v2.10 五条新断言全绿 |
| UI 巡检（打包版 exe） | 0 失败，版本 2.10 |
| 图片完整性 | 源目录/dist/打包产物 final 均 40 张 |

v2.10 新增巡检断言：

1. `[v2.10 页面横幅]` — 10 处横幅来自 final 且加载正常。
2. `[v2.10 阿墨头像]` — `.assistant-avatar` 为 IMG、来自 final、加载正常。
3. `[v2.10 运输图标]` — 运单卡运输图标来自 final 且加载正常。
4. 沿用 v2.9 的账房天气文案、正式图加载、版本号断言。

视觉抽查：打包版实机截图确认右栏阿墨立绘、运单浮窗圆形图标、驿传页横幅均正常显示。

## 五、交付物

- `release/LingFang_v2.10/LingFang_v2.10.exe`（整目录使用，勿单独拷 exe）
- `docs/散修灵坊录_精细图规格说明_v2.10.md` — **精细图规格与替换方法，供美术/用户制作精细图时参考**
- `docs/WorkBuddy交付_变更说明_v2.10.md` — 本文档
- `scripts/gen_placeholder_assets.py` — 占位图生成脚本（备查）

## 六、后续精细图替换流程

1. 按《精细图规格说明》制作 15 张精细图（阿墨、运输 4 张、页面横幅 10 张）。
2. 同名覆盖 `public/assets/final/` 下的占位图。
3. 重新运行 `node scripts/package-portable.mjs` 打包即可，无需改任何代码。

现有 25 张正式图不受影响，无需重做。
