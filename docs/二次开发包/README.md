# 《散修灵坊录》二次开发文档包 · 总纲

> 面向"拿到这份文档包即可从 0 开始二次开发"的目标编制。
> 全部内容以现有实现（v2.24）为事实基准反推整理，可独立于原始仓库阅读。

---

## 一、这套文档是什么

《散修灵坊录》是一款**单人经营模拟 + 仙侠叙事**的 Windows 桌面游戏。玩家扮演一名散修，在坊市经营一间灵坊：炼丹、接单、走镖、积功德、修桥、救人，最终走向四种结局之一。

本目录提供**完整的二次开发资料包**，包含：

| 文档 | 内容 | 主要读者 |
|---|---|---|
| `README.md`（本文件） | 文档地图、阅读顺序、项目骨架、里程碑 | 所有人，先读这个 |
| `01_产品需求文档.md` | 世界观、角色、核心循环、全部玩法系统需求、数值设计原则、UI/UX 需求、验收标准 | 策划 / 产品 / 新接手开发者 |
| `02_系统设计文档.md` | 技术栈、工程结构、状态机与 reducer 规范、模块依赖、时间管线、事件挂起管线、存档与迁移、构建打包 | 开发者 |
| `03_开发规范与流程.md` | 编码约定、版本同步、Git 流程、需求→开发→交付的完整 SOP、checklist | 开发者 / 协作者 |
| `04_数据字典.md` | 全部 JSON 数据表字段说明 + 全部可调数值的完整清单 | 策划（改数值）/ 开发者 |
| `05_玩法规则手册.md` | 每一套系统的详细规则与公式：炼丹、经济、契约、在途、事件、月末、阶段、结局 | 策划 / QA |
| `06_测试与验收规范.md` | 三层测试体系（自检 / 端到端 / UI 巡检）、断言写法、回归清单、发布前检查表 | QA / 开发者 |
| `07_美术与音频资源清单.md` | 全部图片/音频资源清单、命名规范、规格要求、回退策略 | 美术 / 音频 |
| `08_已知问题与重构建议.md` | 已核实的 20 处实现缺陷与死代码，附成因、影响面与修复方案 | 开发者（接手后优先看） |

---

## 二、阅读顺序建议

### 路线 A：全新接手，不看原代码
```
第 1 步  01_产品需求文档        建立完整世界观与玩法认知
第 2 步  05_玩法规则手册        吃透每一条数值规则与公式
第 3 步  04_数据字典            知道每个可调参数在哪、改什么
第 4 步  02_系统设计文档        理解代码怎么组织、状态怎么流转
第 5 步  03_开发规范与流程      知道怎么提交、怎么发版
第 6 步  06_测试与验收规范      知道改完怎么验证
第 7 步  08_已知问题与重构建议  知道哪些坑已经在路上
第 8 步  07_美术与音频资源清单  需要补图/补音时再看
```

### 路线 B：要在原工程上改
```
01 产品需求 → 08 已知问题 → 02 系统设计 → 03 开发规范 → 06 测试规范
```

### 路线 C：只想加一个新玩法
```
05 玩法规则手册（相邻系统的规则）
→ 04 数据字典（加数据表）
→ 02 系统设计文档 的「新增模块接入流程」
→ 03 开发规范 的 CR 编号与发版流程
```

---

## 三、项目骨架（从 0 开始的最小可运行工程）

### 3.1 技术栈

| 层 | 选型 | 版本 | 说明 |
|---|---|---|---|
| UI 框架 | React | 18.3 | 函数组件 + Hooks，无 Redux 等全局库 |
| 语言 | TypeScript | 5.6 | `strict: true`，`noEmit` 只做类型检查 |
| 构建 | Vite | 5.4 | `base: './'` 相对路径，供 Electron `file://` 加载 |
| 桌面壳 | Electron | 33.2 | `nodeIntegration:false` + `contextIsolation:true` |
| 打包 | 自研脚本 `scripts/package-portable.mjs` | — | 手工组装便携目录，规避 electron-builder 的符号链接权限问题 |
| 测试 | esbuild + CDP | 0.21.5 / Node 20+ | 无测试框架依赖，自研断言体系 |

**运行时依赖只有两个**：`react`、`react-dom`。这是本项目可维护性高的关键 —— 没有引入状态管理库、没有 UI 框架、没有网络层、没有后端。

### 3.2 目录结构

```
LinFangLu/
├─ index.html                  入口 HTML（lang=zh-CN，挂载 #root）
├─ package.json                依赖与脚本；"type":"module"
├─ version.json                ★ 版本唯一真相源（bump 脚本只改这里）
├─ tsconfig.json               strict / ES2020 / Bundler 解析 / noEmit
├─ vite.config.ts              base:'./' + 注入 __APP_VERSION__
├─ electron/
│  ├─ main.cjs                 主进程：窗口、IPC、退出前 localStorage 刷写
│  └─ preload.cjs              contextBridge 暴露 window.desktopApp / window.testSaves
├─ scripts/
│  ├─ selfcheck.mjs            第一层测试：引擎单元断言（~450 条）
│  ├─ e2e.cjs                  第二层测试：完整 reducer 流程（136 条）
│  ├─ ui-audit.mjs             第三层测试：CDP 真实界面巡检（88 项 + 18 页）
│  ├─ package-portable.mjs     便携版打包
│  ├─ bump-version.mjs         版本号 +0.01（只改 version.json）
│  └─ ending-scenarios.mjs     五种结局存档自动生成
├─ src/
│  ├─ main.tsx                 React 挂载入口
│  ├─ App.tsx                  ★ 根组件：页面路由 + 弹窗挂起管线
│  ├─ vite-env.d.ts            __APP_VERSION__ 与 window 扩展声明
│  ├─ types/game.ts            ★ 全部类型定义与 Action 联合类型
│  ├─ engine/                  ★ 纯逻辑层（无 React 依赖，可独立测试）
│  │  ├─ state.ts              reducer / doAudit / 存档读写 / 迁移（~1389 行）
│  │  ├─ stock.ts              统一库存分配（v2.24 新增，跨堆履约）
│  │  ├─ contracts.ts          契约生成/接单/发货/抵达结算
│  │  ├─ alchemy.ts            炼丹结算
│  │  ├─ economy.ts            月末账期评分与评级
│  │  ├─ time.ts               时间推进与在途
│  │  ├─ data.ts               JSON 汇总 + 工具函数
│  │  └─ ...（共 31 个模块）
│  ├─ components/              纯展示组件（39 个）
│  ├─ data/                    ★ JSON 数据表（29 个）
│  ├─ styles/global.css        全局样式与 CSS 变量
│  └─ utils/rng.ts             LCG 可重放随机数
├─ public/assets/
│  ├─ final/                   167 张正式图（程序优先）
│  ├─ placeholder/             167 张占位图（回退）
│  └─ audio/                   3 段 BGM + 5 段 SFX
├─ tests/ending-saves/         5 种结局存档样本（供测试存档加载器）
├─ docs/                       历史交付文档 + 本二次开发包
└─ release/LingFang_vX.Y/      打包产物（整目录）
```

### 3.3 最小启动步骤

```bash
npm install
npm run dev          # 浏览器开发，5173 端口
npm run build        # tsc --noEmit && vite build → dist/
npm run electron     # 以 Electron 跑（需先 build）
npm run build:win    # 构建 + 打包便携版 → release/LingFang_vX.Y/
```

### 3.4 从 0 重建的推荐顺序

若要完全从零重写（不用原代码），建议按此顺序，每步都能独立跑通：

| 阶段 | 交付 | 验收 |
|---|---|---|
| M0 骨架 | Vite + React + TS + Electron 空壳，标题页能显示版本号 | 双击 exe 看到标题页 |
| M1 状态核心 | `types/game.ts` + `state.ts` 的 reducer 骨架 + localStorage 存取 | 自检能读写 6 槽位 |
| M2 时间与存档 | `time.ts` + 月末结算 `doAudit` + 迁移链 | 30 天制推进正确，旧档能读 |
| M3 炼丹 | `alchemy.ts` + 药材/配方数据 + 炼丹台 UI | 品质分布符合 05 手册 |
| M4 契约与在途 | `contracts.ts` + `stock.ts` + 榜文墙 + 驿传 | 能接单、发货、抵达结算 |
| M5 经济与事件 | `economy.ts` + `events.ts` + `heat.ts` + 功德堂 | 月末评级正确 |
| M6 人与势力 | 灵仆、访客、任职、交情、图鉴 | 各页面可用 |
| M7 阶段与结局 | `stages.ts` + `endings.ts` + 听证 + 结局页 | 4 种结局可达 |
| M8 表现层 | 全部美术资源 + BGM/SFX + 浮窗 | UI 巡检 0 失败 |
| M9 打磨 | 存档槽位体验、退出保存、首屏门闩 | 全部验收项通过 |

---

## 四、核心设计原则（改代码前必读）

这 7 条是从 v1.0 迭代到 v2.24 沉淀下来的**硬约束**，破坏其中任何一条都会引发连锁 bug：

### 原则 1：引擎层必须零 React 依赖
`src/engine/**` 全部是纯函数 + 纯数据，**不允许 import React**。这是三层测试体系能够独立运行的前提（esbuild 直接打包 TS 源码成 Node ESM 执行）。任何在 engine 里写 `useState` 的改动都会破坏自检。

### 原则 2：界面判定与引擎判定必须同源
v2.24 之前最大的 bug 就是「界面能勾选、引擎静默拒发」——界面用"数量够才算能发"，引擎用"只取第一堆"。修复方式是把判定下沉到 `engine/stock.ts` 的 `allocateStacks()`，界面与引擎共用。
**新增任何判定逻辑时，务必让 UI 直接调用 engine 的函数，不要在组件里重写一遍。**

### 原则 3：时间只能通过 `spendDays()` 推进
所有耗时动作必须经由 `engine/time.ts` 的 `spendDays(state, cost)`，它负责：推进 `day`、累加在途运单的 `elapsedDays`、还原真实抵达日、判定跨月。绕过它直接改 `state.day` 会导致运单进度与抵达日错乱。

### 原则 4：决策型事件一律"挂起"，不阻塞 reducer
月末事件、天衡突袭、途中事件等需要玩家选择的内容，引擎只写 `flags.pending*` 标记并返回，由 `App.tsx` 的弹窗挂起管线按固定优先级串行弹出。这样引擎保持纯函数、可测。
**新增事件类型时**：引擎写 flag → 在 `App.tsx` 的守卫链里加一档 → 弹窗消费后 dispatch 对应的 `RESOLVE_*`。

### 原则 5：所有可调数值必须进 JSON 数据表
禁止在 `.ts` 里硬编码数值（`0.12`、`500`、`80` 这类）。当前已硬编码的少数几处已在 `08_已知问题与重构建议.md` 列出。新增系统时，先建 JSON 表。

### 原则 6：随机必须可重放
`src/utils/rng.ts` 是 LCG，种子存 `state.flags.seed`（初始 20261124），每次读档后用档内种子重置。**禁止使用 `Math.random()`**。这保证"同一个存档读到同一个结果"，是自动化测试与结局回归的基础。

### 原则 7：每次操作后自动存档
`reducer` 末尾对几乎所有分支调用 `saveGame(next)`。存档键为 6 槽 + 自动槽 + 结局快照。任何新 Action 若不期望立即落盘，需显式说明。

---

## 五、版本号同步（最容易漏的一步）

版本号一共**四处**必须一致，`npm run bump` 只改第一处：

| # | 文件 | 字段 |
|---|---|---|
| 1 | `version.json` | `version` ← bump 脚本自动改 |
| 2 | `package.json` | `version` |
| 3 | `src/data/initialState.json` | `version` |
| 4 | `src/engine/state.ts` | `migrate()` 中的 `next.version = 'X.Y'` |

另需同步 3 个测试脚本内的版本断言：
- `scripts/selfcheck.mjs`（2 处常量 + 读 `version.json` 的断言）
- `scripts/e2e.cjs`（3 处）
- `scripts/ui-audit.mjs`（注入存档的 `version` 字段）

**自检脚本里有断言守着这四处**，漏改会直接红。详见 `03_开发规范与流程.md` 第 3 章。

---

## 六、交付物形态

打包产物是**目录**而非单文件：

```
release/LingFang_v2.24/
├─ LingFang_v2.24.exe        ← 重命名后的 electron.exe
└─ resources/
   ├─ app/                   ← main.cjs / preload.cjs / version.json / package.json / dist/
   ├─ resources.pak, snapshot_blob.bin, ...
   └─ ffmpeg.dll, *.dll, locales/
```

⚠️ **交付时必须整目录拷贝，不能只拷 exe** —— 缺 `ffmpeg.dll` 会启动失败。

---

## 七、这份文档包的边界

- 本包描述的是 **v2.24 的实际实现**，不是理想设计。有若干处实现与文档/注释不一致，已全部记录在 `08_已知问题与重构建议.md`。
- 阵法系统（`engine/formation.ts`、`components.json`、`grid.json`、`FormationGrid.tsx`、相关 CSS）是 v1.x 遗留死代码，**已无任何效果**，本文档只在第 8 章作为"可复用素材"提及，不作为功能描述。
- 所有数值都会随平衡调整变化。第 04、05 章给出的是 **v2.24 的基线值**，改数值前请先读 `03_开发规范与流程.md` 的平衡性守则。
