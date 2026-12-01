# 散修灵坊录 · 结局自动化测试说明（v2.14）

> 交付日期：2026-11-29 · 基线：v2.14 · 状态：已完成并通过

## 一、本次交付内容

1. **运单抵达音效改用编钟**：`sfx_arrive.wav` 由原竹笛双音改为编钟（非谐波金属泛音、余音袅袅），已同步 `public/`、`dist/`、打包产物三处（MD5 一致）。其他音频未改动。
2. **5 方案结局自动化测试**：脚本 `scripts/ending-scenarios.mjs` 自动跑完 4 个正式结局 + 1 个失败收尾，每月导出一份存档，结局达成后继续跑两年。
3. **不限数量测试存档读取器**：`scripts/test-save-tool.mjs`，独立调试工具，可列出/查看/继续运行/导出任意测试存档，不受游戏 3 槽位限制。

> **v2.15 补充**：已新增游戏内调试面板「测试存档」页签，可在游戏界面直接翻页浏览 144 份存档并点击载入，全程不写 localStorage。详见 `docs/WorkBuddy交付_变更说明_v2.15.md`。

## 二、5 种方案与达成条件

结局判定规则见 `src/engine/endings.ts`，测试脚本用 `DEBUG_SET` 注入条件、`SET_ENDING` 触发结局。

| 方案 ID | 名称 | 达成条件 | 注入值 | 结局页 |
|---|---|---|---|---|
| `wash` | 洗冤昭雪 | 证据≥3 且 功德≥60 且 宗门≥60 | 证据3 / 功德65 / 宗门65 | 第4月 |
| `market` | 建市立坊 | 坊市身份≥4 且 散修盟≥70 | 坊市4 / 散修盟72 | 第3月 |
| `demon` | 投魔问道 | 魔门≥75 且 业障≥60 | 魔门78 / 业障65 | 第5月 |
| `ascend` | 飞升仙盟 | 功德≥80 且 业障≤20 且 宗门编制≥4 且 证据≥3 | 功德85 / 业障15 / 编制4 / 证据3 | 第4月 |
| `fallback` | 残账未清（失败收尾） | 无自动条件，条件不满足时手动选 | 证据0 / 功德10 / 各项不达标 | 第3月 |

**结局后继续运行**：每个方案在结局落地后自动 `FREE_ROAM` 解锁自由经营，再推进 **24 个月（两年）**。测试断言 `ending` 字段全程不被后续月份覆盖。

## 三、存档输出

目录：`tests/ending-saves/`

```
tests/ending-saves/
├── manifest.json                      汇总索引（总份数、方案、每份存档路径与标注）
├── wash/
│   ├── 第01_结局wash_经营中.json
│   ├── 第04_结局wash_结局达成.json
│   ├── 第05_结局wash_结局后续.json
│   └── ...（共 29 份）
├── market/ ...（28 份）
├── demon/  ...（30 份）
├── ascend/ ...（29 份）
└── fallback/ ...（28 份）
```

每份存档为 `{ _meta, state }` 结构：

- `_meta`：方案、目标结局 ID/名称、阶段（经营中/结局达成/结局后续）、月份、实际结局、功德/业障/证据快照、生成时间——**每份都注明属于哪种结局**。
- `state`：完整 `GameState`（61 字段，version 2.14），与游戏存档同构，去掉运行时临时字段 `lastAlchemyResult`。

本次共生成 **144 份存档**（经营中 19 + 结局达成 5 + 结局后续 120）。

## 四、调试工具用法

`node scripts/test-save-tool.mjs <命令> [参数]`

| 命令 | 说明 | 示例 |
|---|---|---|
| `list` | 列出全部存档（带序号，方案分组） | `node scripts/test-save-tool.mjs list` |
| `info <序号或路径>` | 查看单份存档摘要与关键字段 | `node scripts/test-save-tool.mjs info 1` |
| `run <序号或路径> [月数]` | 载入存档到引擎继续推进 N 月，打印每月摘要 | `node scripts/test-save-tool.mjs run 1 6` |
| `grep <关键词>` | 按方案/结局/阶段筛选 | `node scripts/test-save-tool.mjs grep demon` |
| `export <序号或路径> <槽位1-3>` | 导出为游戏槽位 JSON | `node scripts/test-save-tool.mjs export 1 2` |
| `json <序号或路径>` | 输出原始存档 JSON | `node scripts/test-save-tool.mjs json 1` |

“序号或路径”支持：`list` 里的序号、相对 `tests/ending-saves/` 的路径、绝对路径。存档数量**不受限制**（文件系统存储，非游戏 3 槽）。

`run` 命令会加载真实引擎 reducer，若存档非 playing 阶段会自动 `FREE_ROAM` 解锁，再逐月 `RUN_AUDIT`——可直接验证任意存档后续走向。

## 五、重新生成测试存档

```bash
cd D:/zs/WINproject/LinFangLu
node scripts/ending-scenarios.mjs
```

脚本会先清空 `tests/ending-saves/` 再重建。若要改方案条件，编辑脚本顶部 `SCENARIOS` 数组（`patch` 为注入字段、`preMonths` 为结局前经营月数、`target` 为目标结局）；`POST_MONTHS` 控制结局后继续月数（默认 24）。

## 六、验证结果

- `tsc --noEmit`：通过
- `selfcheck`：**300 PASS / 0 FAIL**
- `e2e`：**113 PASS / 0 FAIL**
- `ending-scenarios`：5 方案全部通过，144 份存档生成，无失败项
- 断言覆盖：条件满足判定、结局落地、结局后 24 月 `ending` 不被覆盖

## 七、相关文件

| 文件 | 说明 |
|---|---|
| `scripts/ending-scenarios.mjs` | 5 方案自动化测试脚本 |
| `scripts/test-save-tool.mjs` | 不限数量测试存档读取/调试工具 |
| `scripts/gen_mod4_audio.py` | 音频合成（含编钟音色与编钟版运单抵达音效） |
| `src/engine/endings.ts` | 结局判定规则（唯一口径） |
| `src/engine/state.ts` | reducer / 存档 / 结局落地 / FREE_ROAM |
| `tests/ending-saves/` | 生成的 144 份测试存档 |
