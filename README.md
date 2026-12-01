# 散修灵坊录 · 流程验证版

一个单机运行的修仙宗门「灵坊」经营模拟：接榜文、布阵开炉、炼丹出货、驿站履约、功德转换，月末结算考评，走向四结局。

- **技术栈**：Vite + React 18 + TypeScript + Electron 33
- **当前可玩版本**：`v2.25`
- **进行中**：`v2.26`（需求与开发文档已定稿，程序尚未开发，见 [`docs/`](docs/)）
- **运行形态**：纯本地单机，数据存 `localStorage`，无服务端、无联网

## 快速开始

```bash
npm install
npm run dev        # 浏览器版 http://localhost:5173
npm run electron   # 以 Electron 桌面窗口运行（读 dev 服务或 dist）
```

首次进入：标题页 →「新开一局」→ 序幕 → 账房。检测到存档时标题页会显示「继续上次进度（槽位 N · 第 X 月 · 第 Y 幕）」与「新开一局」。关闭窗口自动存档。

## 构建与打包

```bash
npm run build        # tsc --noEmit + vite build → dist/
npm run build:win    # 构建 + 打包为 release/LingFang_v<版本号>/
npm run release      # 版本号 +0.01 后构建打包（日常发版用这条）
npm run package      # 只打包，不加版本号
```

> **交付方式：整目录拷贝 `release/LingFang_vX.Y/`，不要只拷 exe。**
> 单拷 exe 会缺失同目录的 `ffmpeg.dll` 等运行时文件，启动即失败。

## 版本号

`version.json` 是唯一版本源，标题页小字与产物目录名都读它。发版时以下四处必须同步，否则会出现「界面写 v2.25、存档写 v2.26」的错位：

1. `version.json`
2. `package.json`
3. `src/data/initialState.json`
4. `src/engine/state.ts` 的 `migrate()` 版本判断

`npm run release` 会自动处理，手动改版时注意别漏。

## 玩法要点

- **12 个月，每月 30 天**。天数按操作消耗累加，超过 30 天溢出到下月；满 30 天自动结算账期（左侧菜单「月末账期（自动）」）。
- **核心循环**：榜文墙接令 → 灵脉图布阵开炉 → 货卷指派信使履约 → 功德堂把因果转成香火 → 月末账期考评。
- **因果灵石不能直接买升级**，必须在功德堂转换成香火灵石。四种转换里「魔门快渠」香火多但加业障、降宗门关系。
- **布阵影响品质**：组件五行与格位相同 +1，相邻相生 +1 / 相克 −1，弟子灵根匹配 +1，天时加成（月蚀 ×2）。
- **接单有上限**：随幕次放开（3 / 4 / 5 / 6 / 6），在途运单同样占名额。
- **四结局 + 一个失败收尾**：洗冤 / 建市 / 投魔 / 飞升 / 残账未清。证据 ≥2 可进听证，证据不足按「残账未清」收尾。
- **开发者面板**：按 `~` 或标题页「调试」按钮，可改月份、资源、势力、证据、强制结局。

## 存档

- 键名：`sanxiu_flow_slot_1` ~ `sanxiu_flow_slot_6`（`SLOT_COUNT = 6`）
- **槽 6 为每月自动存档**，其余为手动槽
- 旧单键 `sanxiu_flow_save_v1` 会在启动时自动迁移到槽 1
- 结局快照另存于 `sanxiu_ending_<槽号>`

## 数值与数据

所有数值、文案、事件、结局都在 `src/data/*.json`，改数值不需要改代码：

| 文件 | 内容 |
|---|---|
| `initialState.json` | 初始状态 |
| `months.json` | 12 个月的天时（含月蚀加成与业障） |
| `components.json` / `products.json` / `grid.json` | 阵材、丹药、阵图 |
| `contracts_template.json` | 契约模板，由代码按月生成 |
| `contacts.json` | 20 位客户（人脉、势力、初始好感） |
| `meritActions.json` | 功德堂四种转换 |
| `events.json` | 剧情事件与选项效果 |
| `endings.json` | 四结局 + 失败收尾 |
| `factions.json` | 五方势力初始值与阈值 |

## 图片与音频资源

- `public/assets/final/` — 正式图，**218 张**；`public/assets/placeholder/` — 同名占位图，**218 张**
- 程序优先读 `final`，失败自动回退 `placeholder`。替换正式图只需放同名文件，**不用改代码**，文件名大小写必须一致
- 页面横幅 `bg_*` 为 **WebP**（final 有损 q90 / placeholder 无损）；其余仍是 PNG，统一要求 RGBA 透明底
- 音频 8 段在 `public/assets/audio/`（3 段 BGM + 5 个音效）
- 文件名映射统一走 `src/engine/assetNames.ts`，**组件里不要自己拼字符串**
- 资源台账（每张图用在哪、什么尺寸）见需求文档 §九

```bash
npm run audit:assets   # 图片审计：零引用 / 引用缺文件 / 规格不符 即 exit 1
```

## 自检与测试

```bash
npx tsc --noEmit              # 类型检查
node scripts/selfcheck.mjs    # 数据与配置自检（含上面的图片审计，末尾自动调用）
node scripts/e2e.cjs          # 端到端流程
```

### 自动 UI 巡检（截图 + 自动发现显示 bug）

先用调试模式启动打包产物：

```bash
cd release/LingFang_v2.25
# Windows，先清掉 ELECTRON_RUN_AS_NODE 环境变量
LingFang_v2.25.exe --remote-debugging-port=9224
```

另开终端（需 Node 20+，自带 WebSocket）：

```bash
AUDIT_PORT=9224 node scripts/ui-audit.mjs
```

脚本会注入测试存档，遍历标题页与各卷共 9 个页面逐页截图，并检测英文 ID 泄露（`C_XXX` / `P02` / `ev_xxx`）、破图、`undefined` / `NaN` 等异常文本。

## 文档与 GitHub 同步

`docs/` 是文档的唯一存放地，全部为纯文本 Markdown，因此**同步到 GitHub 就是 `git add` + `commit` + `push`**，不需要额外步骤。

| 目录 / 文件 | 作用 |
|---|---|
| `docs/WorkBuddy交付_需求文档_流程验证版_vX.Y.md` | 需求定稿（本轮 CR 清单 + 定稿项） |
| `docs/WorkBuddy交付_开发文档_流程验证版_vX.Y.md` | 开发改法（逐文件、逐函数、断言） |
| `docs/WorkBuddy交付_变更说明_vX.Y.md` | 已发版本的变更记录 |
| `docs/_archive_*/` | 归档的废弃资源，不参与运行 |

每次迭代的固定流程：

```bash
git add docs/                                  # 1. 文档先入库
git commit -m "docs: v2.26 需求与开发文档定稿"
git push

# 2. 开发完成后
git add -A
git commit -m "feat: v2.26 实现（CR-01~CR-28）"
git push

# 3. 给这一版打标记，方便日后对照
git tag v2.26
git push --tags
```

更多说明见 [`docs/GitHub同步说明.md`](docs/GitHub同步说明.md)。

## 目录结构

```
src/
  engine/        游戏引擎（state / time / market / data / assetNames ...）
  components/    界面组件
  data/          全部数值与文案 JSON
  styles/        全局样式
electron/        主进程（main.cjs）
scripts/         自检、e2e、UI 巡检、资源审计、打包、占位图生成
docs/            全部需求 / 开发 / 变更文档
public/assets/   final 正式图 + placeholder 占位图 + audio
release/         打包产物（不入库）
```

## 许可

© ZS. All Rights Reserved.
