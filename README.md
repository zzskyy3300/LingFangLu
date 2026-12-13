<p align="center">
  <img src="public/assets/final/bg_splash.webp" alt="散修灵坊录 · 水墨仙侠经营坊市" width="900">
</p>

# 散修灵坊录 · 预览版

一个单机运行的修仙「灵坊」经营模拟：接榜文、布阵开炉、炼丹出货、驿站履约、功德转换，月末结算考评，走向四种结局。

- **当前版本**：`v2.53` 预览版（`LingFang_PRV_v2.53.exe`）
- **技术栈**：Vite + React 18 + TypeScript + Electron 33
- **运行形态**：纯本地单机，无服务端、无账号、无联网上报

## 下载与运行

GitHub 页面的 Releases 里下载 **`LingFang_PRV_v2.53.zip`**，解压后双击 `LingFang_PRV_v2.53.exe` 即可。

> **必须解压整个目录再运行，不要只把 exe 单独拷出来。**
> 同目录的 `ffmpeg.dll`、`locales/`、`resources/` 等都是运行时必需文件，缺了会启动失败。
> 首次运行若出现 Windows SmartScreen 提示，选择「更多信息 → 仍要运行」（程序未做代码签名）。

## 快速开始

标题页 →「新开一局」→ 序幕 → 账房。有存档时标题页会显示「继续上次进度（槽位 N · 玉京历甲子年 · 一月 · 第 Y 幕）」以及「读档」「结局快照」。

```bash
npm install
npm run dev        # 浏览器版 http://localhost:5173
npm run electron   # Electron 桌面窗口（读 dev 服务）
```

## 存档

存档是 **exe 同级的 `sav/` 目录**，AES-256-GCM 加密。

| 文件 | 含义 |
|---|---|
| `01.sav`、`02.sav`、… | 手动槽，按数字连续排列，不跳号、不设上限 |
| `00_auto.sav` | 跨月快照，账期结算时写入，与手动槽互不覆盖 |
| `ending_NN.sav` | 结局快照，只读；选「结局继续」时会自动另开一个新槽，不覆盖原结局 |
| `00_index.sav` | 上次使用的槽位索引 |

关闭窗口会自动存档。复制 `sav/` 目录即可备份或迁移进度。

## 构建与打包

```bash
npm run build                              # tsc --noEmit + vite build → dist/
node scripts/package-portable.mjs --preview # 预览版 → release/LingFang_PRV_v2.53/
```

版本号以 `version.json` 为唯一源，发版时四处必须同步：

1. `version.json`
2. `package.json`
3. `src/data/initialState.json`
4. `src/engine/state.ts` 中 `migrate()` 的 `next.version`

此外 `scripts/selfcheck.mjs`、`scripts/e2e.cjs`、`scripts/ui-audit.mjs` 里写死的版本断言也要同步。v2.53 门禁基线：selfcheck 1164 PASS / e2e 158 PASS / asset-audit 315 在用 · 0 零引用。

## 玩法要点

- **12 个月，每月 30 天**。天数随操作消耗累加；满 30 天自动结算账期。
- **核心循环**：榜文墙接令 → 灵脉图布阵开炉 → 货卷指派信使履约 → 功德堂把因果转成香火 → 月末账期考评。
- **因果灵石不能直接买升级**，必须在功德堂转换成香火灵石。四种转换里「魔门快渠」香火多但加业障、降宗门关系。
- **布阵影响品质**：组件五行与格位相同 +1，相邻相生 +1 / 相克 −1，弟子灵根匹配 +1，天时加成（月蚀 ×2）。
- **接单有上限**：随幕次放开（3 / 4 / 5 / 6 / 6），在途运单同样占名额。
- **灵仆托管**：采购 / 炼丹 / 运货三个岗位，三岗都占满后第四名弟子才能与他人同岗；木灵根对口采购、火灵根对口炼丹、土灵根对口运货，各 +1 次动作。托管收益在当月各天分散到账，账期弹窗逐弟子列出次数、估值、实收、分成与月费；弟子运单会显示在玩家运单列表里并有独立底色。
- **书童播报**：每次运货 / 采购 / 炼丹产生收益会逐条提示，同类同弟子合并。
- **四种结局 + 一个失败收尾**：洗冤 / 建市 / 投魔 / 飞升 / 残账未清。证据 ≥2 可进听证，证据不足按「残账未清」收尾。

## 数值与数据

所有数值、文案、事件、结局都在 `src/data/*.json`，调数值不需要改代码：

| 文件 | 内容 |
|---|---|
| `initialState.json` | 初始状态 |
| `months.json` | 12 个月的天时（含月蚀加成与业障） |
| `components.json` / `products.json` / `grid.json` | 阵材、丹药、阵图 |
| `contracts_template.json` | 契约模板，由代码按月生成 |
| `contacts.json` | 20 位客户（人脉、势力、初始好感） |
| `meritActions.json` | 功德堂四种转换 |
| `events.json` | 剧情事件与选项效果 |
| `endings.json` | 四种结局 + 失败收尾 |
| `factions.json` | 五方势力初始值与阈值 |

## 图片与音频资源

- `public/assets/final/` — 正式图 **315 张**，v2.51 起为**唯一图片目录**（占位图目录已移除）
- 替换正式图只需放同名文件，**不用改代码**，文件名大小写必须一致；文件名写错会直接 404，发版前由资源审计拦住
- 页面横幅 `bg_*` 与弹窗切片 `modal_*` 为 WebP，其余为 PNG；统一要求不出现界面元素与乱码文字
- 音频 8 段在 `public/assets/audio/`（3 段 BGM + 5 个音效）
- 文件名映射统一走 `src/engine/assetNames.ts`，**组件里不要自己拼字符串**（资源审计靠静态扫描，模板拼接会被误判缺文件）

```bash
npm run audit:assets   # 图片审计：零引用 / 引用缺文件 / 规格不符 即 exit 1
```

## 自检与测试

```bash
npx tsc --noEmit              # 类型检查
node scripts/selfcheck.mjs    # 数据与配置自检（末尾自动调用图片审计）
node scripts/e2e.cjs          # 端到端流程
```

## 目录结构

```
src/
  engine/        游戏引擎（state / time / market / data / assetNames ...）
  components/    界面组件
  data/          全部数值与文案 JSON
  styles/        全局样式
electron/        主进程（main.cjs）
scripts/         自检、e2e、UI 巡检、资源审计、打包、素材生成
public/assets/   final 正式图 + audio
release/         打包产物与发布说明（不入库）
```

## 许可与声明

版权所有 © ZS. All Rights Reserved。**保留所有权利，未授予任何开源许可**。仓库根目录的 [`LICENSE`](LICENSE) 载明完整声明：作者欢迎个人学习研究，但这只是态度表达，不构成法律授权；二次开发、衍生发布或商业使用需事先取得书面许可。

本作品的**图形图像、音频音乐与程序代码均由 AI 辅助创作**，经作者筛选、修改与整合后定稿。AI 仅为辅助工具，作者对作品整体主张著作权。完整说明见发布包内 `版权与AI辅助声明.txt`。

程序内附带的 Electron / Chromium 许可证见发布包内 `LICENSE` 与 `LICENSES.chromium.html`。
