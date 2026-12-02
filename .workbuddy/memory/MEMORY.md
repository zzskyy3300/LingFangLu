# 《散修灵坊录》项目长期记忆

## 工程约定（用户明确要求，长期生效）

- **唯一开发根目录**：`D:\zs\WINproject\LinFangLu`。
  旧目录 `C:/Users/zs/WorkBuddy/spaces/2026_11_24_15-02-08/sanxiu-flow-prototype` 已迁移，**不再在其中开发或构建**。
  子目录约定：`src/` 源码、`scripts/` 自检/e2e/ui-audit/打包、`docs/` 全部需求+开发文档+攻略、`release/` 打包产物。
- **不再生成 zip 打包**：直接交付 `release/LingFang_vXX/` 整目录。
  交付说明必须提示「整目录拷贝，勿单独拷 exe」（单拷 exe 会缺 `ffmpeg.dll` 启动失败）。
- **修改流程**：先出需求文档，必要时出开发文档，**确认后才改程序**（用户多次强调）。
  文档写入 `docs/`，命名 `WorkBuddy交付_需求文档_流程验证版_vX.Y.md` / `WorkBuddy交付_开发文档_流程验证版_vX.Y.md`。
- **【素材政策 v2.33 起】所有新增图片 / 视频素材一律用本地 MiniMax 生成**（`ImageGen`），
  不再向外部索图，也**不以「素材未就位」作为降级交付的理由** —— 需求里写死「必须完整交付」。
  多帧动作序列按逐帧出图 → 一致性校验 → 入库 `public/assets/final/` → 再接线。
- **【文案口径 v2.33 起】不要在界面上堆解释性文字**：
  用户两次明确「没有必要提示太多」。凡是需要靠加注脚/tooltip 才能解释清楚的交互，
  优先让**行为本身自解释**（点下去立刻有可见变化），而不是补一句说明。
  本条已写进 v2.33 需求文档 §六 红线 + §4.2 负向断言。

## 样式层叠顺序（v2.28 起，勿改乱）

```
global.css → theme-v227.css → tokens.css → grammar-v228.css → grammar-v229.css
```

- `theme-v227.css` 是 v2.27 的唯回滚点；`tokens.css`（135行，设计Token）+ `grammar-v228.css`（996行，视觉语法）
  是 v2.28 新增；`grammar-v229.css`（结局页/印鉴/真纸纹/全景）是 v2.29 新增。
  **删掉 main.tsx 里对应 import 即逐级回滚。**
- 令牌来源只有 `tokens.css`；旧变量名（`--paper`/`--teal`/`--gold`/`--red`/`--line`）在 tokens.css 里映射到新值，
  `global.css` 保持原样零改动。

## 【关键坑】CSS 相对 url() 的解析基准

- **CSS 规则里的相对 `url()` 按「样式表地址」解析**：样式表在 `dist/assets/index.css`，
  `url(./assets/final/x.png)` → `dist/assets/assets/final/x.png`（**多一层 assets，404**）。
- **inline style 的 `url()` 按「文档地址」解析**：→ `dist/assets/final/x.png`（正确）。
- **`var()` 不能绕过**：url 塞进自定义属性再 `var()` 展开，展开后仍属于样式表，照样多一层。
- 所以：**背景图必须在组件里写 inline style，且独立成层**，不能靠 CSS 规则或 var() 注入。
- Electron `file://` 下 CSS 绝对路径也失效，只能用 `import.meta.env.BASE_URL` 相对路径。
- 定位方法：`getComputedStyle(el).backgroundImage` 返回已解析的绝对 URL，一眼看出多/少哪层。
- `<img src>` 一律走 `AssetImage` 组件（final 优先、placeholder 回退），不要自己拼路径。

## 视觉语法要点（v2.28）

- 按钮三档：默认漆木（3px 厚度、按下降 3px）/ `.ghost` 纸片描边 / `.seal` 朱砂印泥 / `.danger`。
  **`.seal` 只用于接令/交货/发货三个承诺动作**，稀缺才有分量。
- 密度分级：`App.tsx` 在 `.app-shell` 上打 `data-density`，经营页 `dense`、剧情页 `calm`。
- 弹窗切片与铜轴一律用 `background-image` 实现，**不要用 `position:absolute` + `overflow:auto`**——
  绝对定位元素会随内容滚动，轴线会卡在弹窗中间（左栏 nav-rail 铜轴同理）。
- Electron 窗口用 `frame:false` + 固定 1920×1080 + `resizable:false`，**不要用 `fullscreen:true`**
  （会跟显示器原生分辨率走，4K 屏 CSS 视口 2560+，破坏 1840 栅格基准）。F11 临时真全屏、Esc 退回。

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
- **【v2.30 血泪】改 `position` 必须连带审计 `top/right/bottom/left`**：
  `static`→`top` 无效 / `relative`→**真实位移** / `sticky`→吸附阈值 / `absolute/fixed`→距包含块·视口。
  v2.28 把 `.nav-rail` 从 `sticky` 改成 `relative` 却漏清 `top:150px`，左栏被整体下推 150px、顶部空一块。
- **层叠规则**：后写的样式层（`grammar-v228.css` 在 `global.css` 之后）+ 相同特异性 → 后者覆盖前者。
  改 `global.css` 的属性时，要检查后续层有没有同名选择器把它盖掉。
- **顶栏高度是动态的**（169px ↔ 223px，随 NoticeBar 通知条出现/消失）：
  左/右栏吸附偏移用 `--gib-h`（`App.tsx` 的 `ResizeObserver` 实测注入），**禁止写死数值**。
  ResizeObserver 不在元素被移除时触发，effect 依赖数组要含 `showInfoBar/showTitle/playing`。

## 调试手法（v2.30 沉淀，定位 CSS 根因的标准做法）

- **对照实验法**：怀疑某条属性时，用 CDP `Runtime.evaluate` 注入 CSS 覆盖变量（`top:0` / `top:auto` /
  `position:static` / `position:relative` / `sticky+top:0`）逐个量 `getBoundingClientRect()`。
  「差值恰好等于被怀疑的数值」即闭合根因，比读代码猜可靠。
- **注入必须替换整个 `<style>` 元素**，不能连续 `append`——后者会覆盖前一条规则，
  导致造长页面的 `min-height` 消失、`scrollY` 恒 0，误判成「页面不可滚动」。
  多条规则拼进同一 CSS 字符串一次注入。
- **selfcheck 正则只认声明行**：`/^\s*top:\s*150px\s*;/m`。写成 `/top:\s*150px/` 会匹配到注释里的说明文字而误报。

## 生图坑位

- ComfyUI 的 `ResolutionSelector` 不接受 `4:1`，会静默走缓存**不产图**；超宽横幅用合法的 `21:9`。
- 生图脚本位于 `E:\AI_Video\_work\linfang_gen_*.py`，用 `E:\AI_Video\ComfyUI_windows_portable\python_embeded\python.exe` 执行；ComfyUI 未启动时先在后台起服务。


## 坑位补充（v2.28 新增）

- **无头 Chrome 截图**：`--virtual-time-budget=6000~8000` + `--window-size` 要给足，首张常为空白；
  必要时加大窗口高度再裁切。路径含中文要 URL 编码。
- **打包产物冒烟**：标题页有两道门闩——启动页「进入游戏」→ 标题菜单「新开一局」→ 槽位「翻开玄圃玉」，
  少点一步会停在标题页，误判成「布局没生效」。
- **AI 生图 vs 代码绘制**：回纹/云纹这类精确线条 AI 容易断线，用 PIL 绘制更利落
  （与既有朱印/纸纹同一套做法）；场景图用 ComfyUI。
- ComfyUI `ResolutionSelector` 不接受 `4:1`（会静默走缓存不产图），超宽用合法的 `21:9`。

## 视觉语法要点（v2.28 ~ v2.29）

- 按钮三档：默认漆木（3px 厚度、按下降 3px）/ `.ghost` 纸片描边 / `.seal` 朱砂印泥 / `.danger`。
  **`.seal` 只用于接令/交货/发货三个承诺动作**，稀缺才有分量。
- 密度分级：`App.tsx` 在 `.app-shell` 上打 `data-density`，经营页 `dense`、剧情页 `calm`。
- 弹窗切片与铜轴一律用 `background-image` 实现，**不要用 `position:absolute` + `overflow:auto`**——
  绝对定位元素会随内容滚动，轴线会卡在弹窗中间（左栏 nav-rail 铜轴、结局卷轴铜轴同理）。
- Electron 窗口用 `frame:false` + 固定 1920×1080 + `resizable:false`，**不要用 `fullscreen:true`**
  （会跟显示器原生分辨率走，4K 屏 CSS 视口 2560+，破坏 1840 栅格基准）。F11 临时真全屏、Esc 退回。
- **米白纸面上深色文字对比不足**：`--gold` 与 `--ink-faint` 会发虚。
  纸面标题用深金 `#8a6420` + `text-shadow: 0 1px 0 rgba(255,255,255,.45)`，标签用 `--ink-soft`。
- `.app-shell.shell-bare` 必须 `max-width: none`（标题页/结局页满幅），
  v2.28 误改成 1840px 导致两侧露白，v2.29 已修。
- 宣纸纹分两层：`.paper-tile`（z-index 4，真图 inline style，multiply .46，只乘在纸面底色）
  + `.paper-tex`（z-index 5，程序化渐变，multiply .42，压在内容上保留「纸纹覆字」质感）。

## 图片审计（asset-audit.mjs）

- PENDING 白名单里的图算「待接线」，非空即代表图片体系没收口，接线完必须清空。
- 模板前缀引用（如 `ending_${id}.webp`）无法穷举 → 在 `EXPAND` 表里补展开函数才能移出 PENDING。
- 当前展开表已有：effect_ / quality_ / quality_frame_ / odd_p / faction_ / visitor_ / servant_ /
  product_p0 / garden_ / **ending_ / seal_**（v2.29 补）/ act_ / ui_weather_ / ui_quality_（v2.31 补）。
- **v2.33 V33-13：PENDING 已清空（零豁免）**，`portrait_npc_` 模板前缀随三位固定 NPC 立绘撤除一并消失
  —— 现在没有任何「无法穷举的模板前缀」。此后任何新入仓但未被引用的图都会让审计直接失败。
- 统计口径：在用 251 / 待接线 0 / 零引用 0 / 规格合规 251（v2.33 V33-13）。
- ⚠ 断言写法坑：取 PENDING 数组体要用**正则整体匹配** `/const PENDING = \[([\s\S]*?)\];/`，
  不能逐行找 `];` —— 空数组 `[];` 是单行，逐行找会一路越过后面的 EXPAND 表，把无关内容圈进断言范围。

## 当前版本状态

- **v2.33**（2026-12-02）：依据《灵坊录-修改意见14.docx》11 条意见 + 8 张配图 + 用户口头追加第 12 条，
  产出**需求文档** `docs/WorkBuddy交付_需求文档_流程验证版_v2.33.md`（V33-01~12，已确认版）
  与**开发文档** `docs/WorkBuddy交付_开发文档_流程验证版_v2.33.md`（完整施工图）。
  **已于 2026-12-02 按开发文档分 5 个阶段全部开发完毕**（V33-01~12 全落地，未中途停等确认）。
  交付 `release/LingFang_v2.33/LingFang_v2.33.exe`。
  验证：tsc+build 通过 / selfcheck **707 PASS** / e2e **151 PASS** /
  ui-audit **163 项 0 个 ❌**（dev 版与打包版各跑一遍）/
  hover-contrast-probe **常态 0/31 · 悬停 0/31** / asset-audit 通过。
  git commit 链 `abc9ba9` → `74329e2` → `da79f48` → `12a1ace` → `d79c2bb` → `1197e28`（阶段 0 素材）→ v2.33 开发收口。
  核心判断：这批意见是**上线后实机复盘整改**，性质是**回撤 v2.32 做过头的地方**——
  V32-15 运单简版路线图盖住了 v2.28 的精细驿道图、V32-16 emoji 角标顶替阿墨精细表情。
  三条新发现：
  ① `monthLabel(10)` 返回「第10月」（`CN_DIGITS[10]` 为 undefined 走了 `?? n`），
     正是用户看到的交期混写；另有 6 处硬编码阿拉伯数字月绕过 `monthLabel`。
  ② hover 深底深字病灶：全局 `button:hover` **只换底不换字**，
     浅底深字族按钮 hover 后变深底深字（实测 30/37 跌破 3:1）。
  ③ 启动页「进入游戏」hover 右移 **95.2px ≈ 2.52cm**，且**点击落空**（见下）。
  ⚠ 另：真正的罪魁是 `global.css:42` 的 `button:hover:not(:disabled){ background: var(--teal) }`（特异性 (0,2,1)），
  **不是**最初推演的 `grammar-v228.css:147` —— 已由 `scripts/hover-contrast-probe.mjs` 实测定案并改完。
- **v2.32**（2026-12-02）：v2.26 复核发现「文档齐备、代码 0/27 条落地」，
  按用户方案 C（26 条一版全补）分五阶段补齐 V32-01~26。
  交付 `release/LingFang_v2.32/`；文档 `docs/WorkBuddy交付_{需求,开发}文档_流程验证版_v2.32.md`。
  验证：tsc+build 通过 / selfcheck **667 PASS** / e2e **143 PASS** / ui-audit **123 项 0 个 ❌**（dev 版与打包版各跑一遍）。
  git commit `2af79a6` 把 v2.28~v2.32 一并入库，HEAD 不再停在 v2.27。
- **v2.31**（2026-12-01）：左栏顶对齐修复 + 右栏遮挡修复 + 52 张新图标接线 + 头像扩到 20 键。
  交付 `release/LingFang_v2.31/`；实拍 `docs/v2.31_资源接线/`。
- **v2.30**（2026-12-01）：左栏顶对齐修复 + 右栏遮挡修复。
  交付 `release/LingFang_v2.30/`；文档 `docs/WorkBuddy交付_{需求,开发}文档_流程验证版_v2.30.md` + `docs/WorkBuddy交付_变更说明_v2.30.md`；
  实拍 `docs/v2.30_左栏对齐/`。
  验证：selfcheck 548 PASS / e2e 138 PASS / ui-audit 0 个 ❌ / 打包产物冒烟通过。
- 下一轮候选（已了结，v2.33 V33-13）：`portrait_npc_*`(3 张) **已撤除**（final+placeholder 共 6 张），
  理由是 CR-30 规划的「三位固定 NPC」从未安排登场位、`PortraitSlot` 的 `npc` 属性全库零调用点，
  且与 v2.27 起的人脉立绘路线（20 位具名人物 + 访客）功能重叠；
  同批撤除 `portrait_assistant.png`（旧版阿墨半身像，V33-04 后零引用）。
  `NpcKey` / `npcPortraitName` 两个导出与 `PortraitSlot` 的 `npc` prop 一并清除，无悬空接口。
- ⚠ `FormationGrid` + `engine/formation.ts`（347 行）是**零 import 死代码**，阵材玩法从未上线，接线它等于新增玩法模块。

## v2.32 沉淀的坑位

- **材料相冲的分组语义**：`CONFLICT_PAIRS` 每组是「两个数组」，
  冲突条件 = `a.includes(cur) && b.includes(prev) || b.includes(cur) && a.includes(prev)`
  —— 即**分处同组两侧**才冲，同组内部不冲。
  例：`碧莲籽`与`寒汀草`同组不冲，`碧莲籽`与`离火朱果`才冲。写相冲用例时别随手取同组两味。
- **巡检断言写在模板串 `${}` 里时，反斜杠不二次转义**：
  `` `... ${x && /a\\b/.test(y) ? '✅' : '❌'}` `` 里的 `\\b` 是**正则里的字面反斜杠**，
  永远匹配不上。要么写单反斜杠，要么干脆别用反斜杠（`/^因果 \+[0-9]+$/` 这种）。
  症状：断言恒红，但把值单独打出来看着完全正常 —— 先怀疑断言本身，不是产品。
- **飘字类元素有 1.2s 自动摘除**（`GlobalInfoBar` 的 `res-float`）：取样必须紧跟操作，
  过了窗口就只剩空字符串。
- **炉火高度只读火候三档**：文火 30px / 中火 46px / 武火 64px（`--flame-h`），
  相冲红 `flame-clash`、相合橙 `flame-harmony`、单味中性 `flame-normal`；
  改火候不改变任何判定或数值。

## v2.33 沉淀的坑位

- **【v2.33 血泪】巡检必须对着「可见窗口」跑**：
  Electron 窗口被遮挡/最小化时 `document.visibilityState === 'hidden'`，
  浏览器**会停掉 `requestAnimationFrame`** → 依赖 rAF 的逻辑全部失真：
  运单浮窗定位（`useLayoutEffect` + `requestAnimationFrame(place)`）不执行、
  左栏 sticky 判定失准、关动效后的重载复位错乱。
  实测：同一份代码，hidden 时 **3 项假红**，visible 时 **123 项 0 失败**。
  已在 `scripts/ui-audit.mjs` 开头加可见性自检：非 visible 直接 exit 2 并提示，
  **不要让断言在假红里把排查方向带偏**。
  另外用 CDP 派发 `Input.dispatchMouseEvent` 只能触发 `:hover`，
  **不能用 `dispatchEvent(new MouseEvent('mouseover'))`** —— 那样 `:hover` 根本不生效。
- **hover 对比度实测要点**：
  ① 底色必须**从 `background-image` 渐变首色取**，不能只读 `backgroundColor`
     （渐变按钮的 `backgroundColor` 是 `transparent`，只读它会把底色算成页面底，全部误判）。
  ② 半透明层要**逐层 alpha 合成**到页面底，否则深底半透明按钮的对比度算高。
  ③ 用 CDP `Input.dispatchMouseEvent` 移真实鼠标到元素中心触发 `:hover`，
     再用 `document.querySelectorAll(':hover')` 找元素并 `.closest('button')` 取色。
- **`monthLabel` 的边界 bug（已在 v2.33 需求里修）**：
  `CN_DIGITS` 只有 0–9，`CN_DIGITS[10]` 是 undefined 走了 `?? n` → `monthLabel(10)` 返回「第10月」。
  中文月份标准写法：1–10 冠"第"（第十月），11 起不冠"第"（十一月、二十月）。
- **「加一个信息」类需求，先查同源页面是否已有**：
  本次意见要求"待履约契约加截止月份"，而客卷页 `AccountRoom.tsx` 早就有交期 ——
  两页不一致才是真问题，落点是让发货页对齐客卷页，不是新造一套。
- **【v2.33 血泪】全局 `button:hover` 覆盖 `transform` 会让按钮从鼠标底下跑掉**：
  `transform` 是**单值属性**，后写的整条覆盖，不是叠加。
  `.splash-enter` 靠 `transform: translateX(-50%)` 居中，
  而 `grammar-v228.css:147` 的全局 `button:hover { transform: translateY(-1px) }`
  把 `translateX(-50%)` **整条顶掉** → `left:50%` 失去修正 → 按钮右移半个身位。
  实测：常态 `matrix(1,0,0,1,-95.2,0)` → hover `matrix(1,0,0,1,0,-1)`，left 864.8 → 960（**95.2px ≈ 2.52cm**）。
  **更致命的是点击落空**：鼠标停在按钮左侧不动，`elementFromPoint()` 由 `BUTTON` 变成 `IMG`
  —— 按钮自己从鼠标底下溜走了；此时 `mousedown`/`mouseup` 之间几何位置变了，
  浏览器判定 click 的 target 变了 → **事件不派发到按钮** → 「点得快进不了主界面」。
  实测点正中成功、点左半部落空。
  修法：局部补回 `transform: translateX(-50%) translateY(-1px)`（治标）+
  全局 hover/active 改用 `translate` 独立属性不覆盖定位 transform（根治）。
  ⚠ `transform` 与 `translate` 是**两个独立属性**，可以共存 —— 根治方案就是利用这点。
- **⚠「上次修过了」要先核实修的是不是同一个东西**：
  用户说"之前提到过是因为没有加载完引起的，修改过但也没解决"——
  实测 v2.23 CR-01 的 `bootReady` 门闩**是有效的**（未就绪时 disabled=true、文案「正在准备游戏…」）。
  上次修的是**加载态**，这次的真病灶是**按钮就绪之后的 hover 位移**，两者无关。
  需求文档 §六 因此专门写了红线：「不得把门闩当成进不了主界面的原因再改一遍」。
- **月末四区演出的实际时长（v2.33 实测）**：
  `anim-v232.css:278-282` `.audit-scene` 是 `auditScenePop .7s`，
  `AuditModal.tsx:44` 逐个延迟 `--d = i * 0.5s` → 末位 1.5s 起、**2.2s 止**，整段约 2.2 秒。
  ⚠ **用户 2026-12-02 二次拍板：演出时长维持原 2.2 秒，不压到 1 秒**（答复里"改为 1 秒"作废）。
  理由：四区是精细美术依次登场，0.5s 间隔是看清每一格的关键；压到 1 秒会把四格挤成一团，
  与本版"有精细美术处不再叠简化动效"相悖。偏长的问题由「展开明细」按钮的即时跳过解决。
  → 通用教训：**答复不是圣旨，定稿前允许用户二次改口径**；改口径要同步全部相关条目
  （§〇 对照表 / §2.9 正文 / §4.1 验收 / §4.2 红线 / §六 红线 / §八 确认记录 / 附录 A）。
  v2.33 需求文档因此加了「二次修订」抬头 + 第 9 项追记。

- **⚠ CSS 层叠：`var()` 替换发生在特异性决胜「之后」**（v2.33 实测定案）：
  一条 `(0,2,1)` 的 `button:hover { background: var(--teal) }` 会**越过** `(0,0,1)` 的
  `button { background: var(--btn-face) }` → 悬停时 `--btn-face` 根本没被读进去。
  **变量改了没人读，等于没改** —— grammar 层那几条改 `--btn-face` 的 hover 规则全在空转。
  → 排查"某个 hover 底色不对"时，**先查所有声明 `background`（而不是 `--btn-face`）的规则，按特异性排序**，
  再去看变量声明。特别注意 `:not(X)` 取参数 `X` 的特异性（`:not(:disabled)` = (0,1,0)），
  `button:hover:not(:disabled)` 是 **(0,2,1)** 不是 (0,1,1)。
- **⚠ 层叠推演极容易推错，必须实测兜底**（v2.33 教训）：
  同一个问题我先后推错两轮（先怪 `grammar-v228.css:147`，再怪「同特异性比加载顺序」）。
  最终靠**真实 Chromium + CDP `Input.dispatchMouseEvent` 实测**才定案。
  → 涉及 CSS 层叠的结论，**一律要有一条可复现的实测数据**支撑，不能只写推演。
- **⚠ 悬停对比度实测探针的三条硬规则**（`scripts/hover-contrast-probe.mjs` 已固化）：
  ① 背景链从 `el.parentElement` 起，**不要**把按钮自己算进去（半透明族会被二次合成，对比度算低一大截）；
  ② 祖先底色要**同时**看 `backgroundColor` 与 `backgroundImage`（`.nav-rail` / `.notice-bar` 是用背景**图**画的深色渐变）；
  ③ 窗口 `visibilityState === 'hidden'` 时 `Input.dispatchMouseEvent` 被渲染器节流，
     单次派发要等好几秒（31 个按钮跑 2 分多钟）→ 先 `Emulation.setFocusEmulationEnabled` +
     `Page.setWebLifecycleState('active')`，立刻回落到毫秒级。
- **⚠ 启动 Electron 必须 `unset ELECTRON_RUN_AS_NODE`**：
  该环境变量一旦为 1，`electron .` 会退化成普通 node 跑，
  报错 `Cannot read properties of undefined (reading 'handle')`（`ipcMain` 为 undefined），现象很像"Electron 坏了"。
  另一个坑：直接 `npx electron .` 在本机会失败，要用 `./node_modules/electron/dist/electron.exe .`。
- **⚠ AI 出图的「透明背景」不可信**（v2.33 血泪）：
  ① `background:"transparent"` 返回的往往是**白/浅灰棋盘格**，PNG 头却是 `colorType=2`（无 alpha）；
     更糟的是**棋盘格纹理会被画进人物脸里**（实测脸部 31% 像素是纯格色），抠图后脸上一堆方块。
     → 一律用 `background:"opaque"` + 提示词写死「纯白平涂、无网格无棋盘格无纹理」+ 负面词加「网格、棋盘格」。
  ② 抠图（纯白底）必须用**真正的 4 邻接 BFS**，不能用「膨胀后求交」近似 ——
     3×3 膨胀会穿透 1 像素障碍物，泛洪会顺着人物高光缝隙爬进内部挖空脸部。
  ③ 多图归一化到同一画幅时：**统一 scale + 锚点用「头顶」（bbox 上边界）**。
     各按自己脸高缩放会忽大忽小；脸心会随表情飘，也不能当锚点。
  ④ 「序列帧/兜底帧」是**有语义的**，兜底帧必须体现该动作（例：作揖兜底帧必须是合十前倾，不是持笔站立）。
  → 工具已固化在 `scripts/v233_cutout.py`（纯白底 + 棋盘格双模式，改脚本前先读注释）。
- **⚠ `animation` 简写里含 `var()` → CSSOM 长属性读空**（v2.33 血泪）：
  `.audit-scene { animation: auditScenePop .7s var(--ease-out) 1 both; }` 里 `var()` 让整个简写进入
  pending-substitution，`rule.style.getPropertyValue('animation-duration')` 返回**空串**（不是 `0.7s`）。
  → 读「设计值」必须读**构建产物 CSS 原文**（`dist/assets/index-*.css` 的 `animation:auditScenePop .7s ...`），
  「即时表现」才用 `getComputedStyle(el).animationDuration`。
  症状：断言拿到 `null`/`''`，误以为「时长被改成 0 了」。
- **⚠ `pendingArrival` 是「载入即结算」，不是「点确认才结算」**：
  巡检里若把顶栏因果基数取在 `injectSave()` **之后**，读到的已是结算后的数，前后必然相等 → 断言恒红。
  → 基数必须取在注入**之前**。
- **⚠ 带 `disabled={bowLock}` 的按钮会静默吞掉连点的第二次点击**：
  v2.33 V33-04 的作揖序列锁按钮约 720ms（3 帧 × 180ms + 180ms）。
  巡检连点两个按钮时第二个仍 disabled → 状态没切换 → 假红。
  → `ui-audit.mjs` 的 `clickText()` 已改成「返回 'locked' 就等解禁再点」（最多等 ~2s）。
- **⚠ `monthLabel()` 三位数要单独守卫**：`CN_DIGITS` 只到 9，
  `monthLabel(100)` 会拼出 `undefined十月` → 加 `if (n > 99) return \`第${n}月\`;`。
- **⚠ selfcheck 断言正则会命中 CSS 注释里的旧写法** → 断言前先 `stripCssComment()` 剥注释再匹配。
- **⚠ heredoc 会吞掉正则反斜杠**：`cat > f << 'EOF'` 里的 `\s` / `\(` 会变成 `/s*var/` / `/(--teal/)`，
  写完直接 `node --check` 才发现 → **写正则一律用 Edit 工具或 node 脚本，不用 heredoc**。
- **⚠ 本机有两份「散修灵坊录」**：
  `C:\Users\zs\WorkBuddy\spaces\2026_11_24_15-02-08\sanxiu-flow-prototype` 是**只到 v2.5 的旧副本**，
  真实项目是 `D:\zs\WINproject\LinFangLu`。改文件前先 `cat version.json` 核对。
- **⚠ `restResume` 续跑会被 reducer 的早退路径绕过**：
  `DISMISS_JOURNEY_RESULT` / `DEBUG_SET` 都在 reducer 尾部之前 return。
  → 把续跑抽成独立函数 `resumeRestIfPending(state)`，在 reducer 尾部 + 这两处显式调用。
- **⚠ 概率型造数在 LCG 小种子上极不可靠**：
  静修遇途中事件的概率只有 3.3% / 7.3%，遍历 400 个种子仍 0 命中。
  → 放弃概率造数，改用 `DEBUG_SET` 注入 `restResume` **确定性**构造挂起态。
