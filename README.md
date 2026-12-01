# 散修灵坊录 · 流程验证版

版本 v1.2 · 对应《WorkBuddy交付_需求文档_流程验证版_v1.2.md》与《WorkBuddy交付_开发文档_流程验证版_v1.2.md》。

## 快速开始

```bash
npm install
npm run dev        # 浏览器版，http://localhost:5173
```

首次进入：标题页 →「新开一局」→ 序幕 → 账房。若检测到已有存档，标题页会显示「继续进度（第 N 幕）」与「新开一局」两个选项；关闭窗口/页面时自动保存进度。

## 构建

```bash
npm run build           # Web 版 dist/
npm run build:win       # 构建 + 打包为 release/LingFang_v版本号/LingFang_v版本号.exe
```

## 版本号

`version.json` 是唯一版本源（当前 `1.01`），标题页小字与 exe 文件名都读取它。

- **每次有改动**：运行 `npm run release`，会自动把版本号 +0.01（如 1.01 → 1.02），重新构建并打包出新命名的 exe。
- 也可手动：`npm run bump` 只加版本号、`npm run package` 只打包。
- 标题页在标题下方依次显示 `V版本号` 与 `© ZS. All Rights Reserved. Developed with WorkBuddy.`。

> Electron 首次打包需要下载约 100MB 的运行时，输出 portable 文件夹约 100–200MB 属正常。
> `build:win` 使用手动组装（绕开 electron-builder 需符号链接权限的签名步骤），输出目录与 exe 均带版本号。

## 玩法要点

- **8 个游戏月**：序幕 + 五幕，月末必须回账房点击「月末账期」才推进月份。
- **核心循环**：榜文墙接令 → 灵脉图布阵开炉 → 货卷指派信使履约 → 功德堂转换因果为香火 → 月末账期考评。
- **因果灵石不能直接购买升级**，必须在功德堂转换成香火灵石。
- **布阵位置影响品质**：组件五行与格位相同 +1，相邻相生 +1 / 相克 -1，弟子灵根匹配 +1，天时加成（月蚀 ×2）。
- **功德与魔门是两条路**：功德堂四种转换中，魔门快渠高香火但加业障、降宗门关系。
- **四结局**：洗冤 / 建市 / 投魔 / 飞升。证据 ≥2 可进听证，证据不足为「残账未清」收尾。
- **开发者面板**：按 `~` 或标题页「调试」按钮打开，可改月份、资源、势力、证据、强制结局。

## 占位图替换

所有图片为程序化生成的水墨风格占位图，放在 `public/assets/placeholder/`。

替换为正式图时：把**同名** PNG 放进 `public/assets/final/`，程序优先读取 final，失败自动回退 placeholder，无需改代码。文件名大小写必须一致。

清单（24 张）：

- 场景：bg_title / bg_account_room / bg_contract_wall / bg_formation / bg_merit_hall / bg_hearing / bg_ending / portrait_disciple
- 图标：icon_tainted / icon_clean / icon_merit / icon_karma
- 产品：product_p01 – product_p05
- 组件：component_wood / component_dry_rack / component_furnace / component_spring / component_thunder / component_moon / component_red

## 数值与数据

所有数值、文案、事件、结局均在 `src/data/*.json`，改数值无需改代码：

- `initialState.json` 初始状态
- `components.json` / `products.json` / `grid.json` 布阵与产品
- `contracts_template.json` 契约模板（由代码按月份生成）
- `months.json` 天时（含月蚀加成翻倍与业障）
- `meritActions.json` 功德堂四种转换
- `events.json` 11 个事件（含强制剧情事件与选项 effects）
- `endings.json` 四结局 + 失败收尾
- `factions.json` 五方势力初始值与阈值说明

**账期评分**：`功绩(本月增量)×0.4 + 功德(本月增量)×0.3 + (散修盟+宗门)/2×0.2 - 业障×0.1`，阈值 48 优 / 32 良 / 16 平。幕推进只由月份决定，评级不阻塞剧情。

## 存档

浏览器版使用 `localStorage`，键名 `sanxiu_flow_save_v1`。每次操作及账期结算后自动存档，关闭窗口时也会自动保存。启动时标题页会检查存档：无存档只显示「新开一局」，有存档则可「继续进度」或「新开一局」（覆盖旧档前会二次确认）。

## 自检

```bash
node scripts/selfcheck.mjs
```

验证数据完整性、P05 阵法可达性、评分阈值、证据事件与四结局配置。

### 自动 UI 巡检（截图 + 自动发现显示 bug）

先用调试模式启动打包程序：

```bash
cd release/win-unpacked
散修灵坊录.exe --remote-debugging-port=9223
```

另开终端运行（需 Node 20+，内置 WebSocket）：

```bash
node scripts/ui-audit.mjs
```

脚本会注入测试存档、自动遍历标题页与账房各卷/榜文墙/功德堂/弟子/灵脉图共 9 个页面，逐页截图到 `%TEMP%/sanxiu-audit/shots/`，并自动检测：英文 ID 泄露（`C_XXX` / `P02` / `ev_xxx`）、破图、`undefined`/`NaN` 等异常文本，结果输出到 `%TEMP%/sanxiu-audit/巡检报告.txt`。
