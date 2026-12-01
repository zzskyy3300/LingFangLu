# 散修灵坊录 · 变更说明（v2.15）

> 交付日期：2026-11-29 · 基线：v2.14 · 状态：已完成并通过
> 本次仅新增**游戏内测试存档读取器**，不改玩法数值、音频、美术与既有 3 槽存档逻辑。

## 一、需求确认

用户明确：要的是**游戏内直接加载无限存档的入口**，不通过命令行改 localStorage；在游戏界面里翻页读取任意测试存档。

落地结果：在游戏内「调试面板」新增「测试存档」页签，直接分页浏览 `tests/ending-saves/` 下的 144 份存档，点击「载入」立刻进入对应月份/结局状态继续运行；全程**不写 localStorage**。

## 二、入口与操作

1. 进入游戏后，在页面底部点击 **调试面板**（或按 `~`）；标题页也有「调试面板」按钮。
2. 切到 **测试存档** 页签。
3. 用「方案 / 阶段 / 搜索」筛选，翻页（每页 10 份，共 15 页）找到目标存档。
4. 点击该行 **载入**。面板自动关闭，游戏直接进入该存档状态。
5. 左下角出现 **测试存档：… · 本地 3 槽未改动** 横幅；点「退出测试」回到标题页。

每行显示：方案名、目标结局、阶段（经营中 / 结局达成 / 结局后续）、月份、功德 / 业障 / 证据、文件名；若已达成结局还会显示「实际：结局名」。

## 三、关键实现

| 文件 | 变更 |
|---|---|
| `src/components/DebugPanel.tsx` | 新增「测试存档」页签：分页、方案/阶段筛选、搜索、载入、刷新、选择目录 |
| `src/engine/testSaves.ts` | 测试存档桥类型、`_meta` 类型、浏览器文件兜底解析 |
| `src/engine/state.ts` | `setSaveSuppressed()` 拦截全部持久化写入；新增只读 `LOAD_TEST_SAVE` action |
| `src/types/game.ts` | Action 联合类型新增 `LOAD_TEST_SAVE` |
| `src/App.tsx` | 测试模式状态、载入处理、左下角横幅、游戏内可见调试入口、卸载时跳过存档 |
| `electron/main.cjs` | IPC：`test-saves:list` / `load` / `pick-dir` / `get-dir`，递归扫描 JSON、路径越界校验 |
| `electron/preload.cjs` | `contextBridge` 暴露只读 `window.testSaves` |
| `scripts/package-portable.mjs` | 打包时复制 main/preload/version 与 144 份测试存档到 `resources/app` |
| `src/styles/global.css` | 调试面板宽版、存档列表、分页器、测试模式横幅样式 |
| `scripts/selfcheck.mjs` | 新增 9 条 v2.15 断言 |
| `scripts/test-save-loader-ui.mjs` | CDP 端到端验证：桥、存档数、分页、载入、localStorage 零改动 |

### localStorage 保护

- `saveSuppressed` 开启后，`saveGameToSlot`、`migrateLegacySave`、`saveEndingSnapshot`、槽位 last 写入全部直接返回。
- `LOAD_TEST_SAVE` 只把文件里的 `state` 放进内存 reducer，不调用任何存档函数。
- `beforeunload` 自动保存也判断 `testMode`，退出测试模式后恢复。
- 退出测试模式直接回标题页，不保存测试状态。

### 不限数量与目录切换

默认扫描随包内置的 `resources/app/tests/ending-saves`（源码运行时为项目 `tests/ending-saves`）。点「选择目录」可指向任意外部文件夹，里面有多少 JSON 就能翻多少页；文件式存储，不再受游戏 3 槽限制。浏览器预览（无 Electron）时自动降级为「选择 JSON 文件（可多选）」。

## 四、验证结果

- `tsc --noEmit`：通过
- `selfcheck`：**309 PASS / 0 FAIL**（含新增 9 条）
- `e2e`：**113 PASS / 0 FAIL**
- `ui-audit`：78 ✅ / 0 ❌（既有 1 条 warn 为历史项）
- 游戏内读取器 CDP 验证：**15 PASS / 0 FAIL**
  - IPC 桥注入、144 份存档、默认目录、元信息标注
  - 每页 10 份、1/15 → 2/15 翻页
  - 点击载入、横幅出现、面板关闭、localStorage 载入前后完全一致
- **打包版复核**：`release/LingFang_v2.15/LingFang_v2.15.exe` 启动后重复上述 15 项验证全部通过。

## 五、交付路径

```
release/LingFang_v2.15/
├── LingFang_v2.15.exe
└── resources/app/
    ├── dist/                 前端产物（v2.15）
    ├── main.cjs              Electron 主进程（含测试存档 IPC）
    ├── preload.cjs           只读桥
    ├── version.json
    └── tests/ending-saves/   144 份测试存档 + manifest.json
```

命令行版读取器 `scripts/test-save-tool.mjs` 保留不变，适合自动化跑引擎；游戏内面板适合边玩边翻档调试。
