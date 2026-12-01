# 《散修灵坊录》项目长期记忆

## 工程约定（用户明确要求，长期生效）

- **唯一开发根目录**：`D:\zs\WINproject\LinFangLu`。
  旧目录 `C:/Users/zs/WorkBuddy/spaces/2026_11_24_15-02-08/sanxiu-flow-prototype` 已迁移，**不再在其中开发或构建**。
  子目录约定：`src/` 源码、`scripts/` 自检/e2e/ui-audit/打包、`docs/` 全部需求+开发文档+攻略、`release/` 打包产物。
- **不再生成 zip 打包**：直接交付 `release/LingFang_vXX/` 整目录。
  交付说明必须提示「整目录拷贝，勿单独拷 exe」（单拷 exe 会缺 `ffmpeg.dll` 启动失败）。
- **修改流程**：先出需求文档，必要时出开发文档，**确认后才改程序**（用户多次强调）。
  文档写入 `docs/`，命名 `WorkBuddy交付_需求文档_流程验证版_vX.Y.md` / `WorkBuddy交付_开发文档_流程验证版_vX.Y.md`。

## 技术要点

- Vite + React 18 + TS + Electron 33；数据为 JSON + localStorage；30 天制、跨月溢出。
- 关键 action：`spendDays` / `costOf` / `doAudit` / `arrive` / `dispatch` / `stageReady` / `FREE_ROAM`。
- 存档槽：`sanxiu_flow_slot_1~3`，旧单键 `sanxiu_flow_save_v1` 自动迁移到槽 1；结局快照 `sanxiu_ending_<slot>`。
- 版本号四处须同步：`version.json` / `package.json` / `src/data/initialState.json` / `src/engine/state.ts` 的 `migrate()`。
  同时 `scripts/selfcheck.mjs`、`scripts/e2e.cjs`、`scripts/ui-audit.mjs` 内的版本断言也要改。

## 测试与打包命令

```bash
cd D:/zs/WINproject/LinFangLu
npx tsc --noEmit                    # 类型检查
node scripts/selfcheck.mjs          # 自检
node scripts/e2e.cjs                # 端到端
npm run build                       # 构建
node scripts/package-portable.mjs   # 打包 → release/LingFang_vX.Y/
AUDIT_PORT=9224 node scripts/ui-audit.mjs   # UI 巡检（需先起带 --remote-debugging-port 的 Electron）
```

Electron 启动须清环境变量：`env -u ELECTRON_RUN_AS_NODE ./release/LingFang_vX.Y/LingFang_vX.Y.exe --remote-debugging-port=9224 --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling`

## 巡检坑位

- 注入存档前须先 reload 回标题页（showTitle=true 时 beforeunload 不自动存档），再写 localStorage 并 reload，否则被自动存档覆盖。
- 进入游戏按钮文案是「继续上次进度」。
- 「忠诚」全词禁用会误报：世界观文案含「无忠诚之心」，应检测「忠诚 <数字>」与「叛门」。
- 「证据 N/3 唯一」不能全页计数：右侧坊市动态面板本就有 `证据 3/3`，须按区块（顶栏 vs `.game-main`）判定。
- **断言必须落在真正渲染该内容的页面**：v2.19 踩过两次——「新增图片」断言原本落在玄圃玉主页（该页无 `herb_/servant_/merit_` 前缀图），已改到「灵仆」页；「空榜文案」原要求页面必现「下月再议」，但补货后三类恒满该文案不出现，已改为只断言「旧文案已移除」。
- `clickText` 的 `exact=true` 匹配不到带前缀箭头的按钮（页面按钮常是「← 返回玄圃玉」），要设 `exact=false`。

## CSS 坑位

- **深底浅字**：全局 `text-shadow` 白色描边 + 辉光会吃掉笔画。深底标签需 `text-shadow: none` 且字重降到 500；浅底正文与标题的字重不要动。
- **特异性覆盖**：顶栏元素若同时带多个类，高特异性规则会盖掉字色。如 `.gib-topbar .res` 会把 `.black-market-badge` 的浅黄字改成深灰，需另写 `.gib-topbar .res.black-market-badge` 夺回。
- Electron `file://` 下 CSS 绝对路径图片会失效，资源背景图要走组件内联或相对 `assets/` 路径。

## 生图坑位

- ComfyUI 的 `ResolutionSelector` 不接受 `4:1`，会静默走缓存**不产图**；超宽横幅用合法的 `21:9`。
- 生图脚本位于 `E:\AI_Video\_work\linfang_gen_*.py`，用 `E:\AI_Video\ComfyUI_windows_portable\python_embeded\python.exe` 执行；ComfyUI 未启动时先在后台起服务。

