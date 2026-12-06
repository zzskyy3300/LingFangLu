# 《散修灵坊录》v2.37 需求文档 —— 动效说明、账房精细图、寄放时点、入口补齐、月末事件清单、换幕顺序与账期明细按钮（默认方案）

> 日期：2026-12-06
> 上一版：v2.36（开发完成并已交付 `release/LingFang_v2.36/LingFang_v2.36.exe`）
> 基线：`D:\zs\WINproject\LinFangLu`，`version.json = 2.36`
> 依据：用户 2026-12-06 反馈（截图七张 + 口述九条），原话见 §〇
> 施工图：`docs/WorkBuddy交付_需求文档_流程验证版_v2.36.md`、`docs/WorkBuddy交付_开发文档_流程验证版_v2.36.md`
> 参考包：`docs/二次开发包V1.02`（10 份文档，含需求 / 系统设计 / 开发规范 / 数据字典 / 玩法规则 / 测试验收 / 美术音频清单 / 已知问题 / 版本演进 / README）
> 状态：**默认方案 + 用户已拍板。** 用户 2026-12-06 22:14 确认「给出开发文档，自动复核无误后进行开发」——开发文档已出，V37-01 ~ V37-09（含 03a / 03b / 03c）**代码、断言、版本同步、开发文档与打包全部完成**（2026-12-06，`release/LingFang_v2.37/LingFang_v2.37.exe`）。此前提出的「奇方真前置」「香火消耗渠道」「事件图标去 emoji」等仍属**未拍板提案**，暂不占号、未写入逐条需求。
> 出图通道：**本地 ComfyUI + MiniMax H3 Image**（`E:\AI_Video`，与 v2.34 ~ v2.36 同源）。

---

## 〇、意见原文逐条对照

| # | 意见原文（2026-12-06） | 配图 | 判定 | 落在哪一条 |
|---|---|---|---|---|
| 1 | 「这动画打钩了显示什么动画，不太明白」 | 「坊内动态」面板，`动画` 勾选框已打钩 | **不是动画缺失，是文案误导**：勾选框的 `title` 只写「开关灵仆走动动画」，实际它是**全局动效总开关**（与设置页共用），且坊内这一处的可见演出只有「灵仆走动一次 + 飘字」与「账房 +N 香火飘字」，时长 2~4 秒、只播一次，极易错过 | **V37-01** |
| 2 | 「账房前面还是有表情符号，应是要换成精细图的」 | 同上，账房行首为 `🧮` | **属实**：`WorkshopView.tsx:92` 硬编码 `🧮`，与全库 `ui_*` 精细图体系不一致 | **V37-02** |
| 3 | 「寄放因果灵石（买时间），是不是自动保存一个月……应该是当月寄存的，下个月 1 号就归还了」 | 功德堂「寄放因果灵石（买时间）」卡片 | **时点口径已正确**：按**月末账期**归还（第 N 月任意日寄存 → 第 N+1 月第 1 天回流），无「寄存日 +30 天」计时器。但发现**真实缺陷**：`doAudit()` 先回流再算积压业障，导致文案承诺的「免当期积压业障」失效（实测寄放与不寄放均 karma +2）；且玩法手册「回流 ×(1−8%)」与代码「全额回流 + 另扣 8% 香火」口径不一致 | **V37-03** |
| 4 | 「再药材园下面增加一个炼丹台」 | 左栏菜单，药材园高亮，下方为灵仆 | **入口缺口**：`page === 'alchemy'` 路由、`ui_nav_alchemy.png` 图标均已存在，唯 `NavRail` 的 `INNER_LINKS` 没列入；此前只能从「丹卷」tab 的「进入炼丹台 →」按钮进入 | **V37-04** |
| 5 | 「在炼丹台下面增加一个库房，进去之后是这个页面」 | ①左栏菜单；②「货卷 · 成品与发货」页（成品库存 + 待履约契约） | **入口缺口 + 需要独立图标**：截图页即既有 `inventory` 页（`InventoryPanel`），路由齐备但左栏无入口；且 `ui_nav_goods.png`（宝箱）已被「货卷」tab 占用，库房需另出一张不同轮廓的精细图 | **V37-05** |
| 6 | 「在玄圃玉小世界下面加一个粗一点的横杠，表示这个是个大类，下面是小类。然后在丹卷下面加个细一点的横杠，表示上面四类和下面的几类不一样的」 | 左栏菜单，框内 玄圃玉小世界 / 客卷 / 货卷 / 因果卷 / 丹卷 / 丹方录 / 药材园 / 灵仆 / 功德堂 | **视觉分组缺口**：标题只有 1px 虚线承上启下，四类小卷与小类入口之间没有分隔；需两道不同粗细的横杠表达层级 | **V37-06** |
| 7 | 「每个月底的这个事件给个清单列表」 | 月末账期事件选择弹窗 | **查阅入口缺失**：16 条月末事件在 `src/data/events.json`，但界面只在月中随机弹一条，玩家无处预览全部事件与选项 | **V37-07** |
| 8 | 「切换到下一幕的时候，等这个选择完成之后再出现换幕时候的那张图片。免得除了这个选择还没有选就出现换幕的图片，然后图片关闭之后还是这个选择窗口」 | 同上，月末事件选择窗 + 换幕过场图 | **演出顺序缺陷**：`actIntro` 只看 `state.stage` 变化，月底事件选择还在时先播过场图；图关掉后选择窗仍在，顺序颠倒 | **V37-08** |
| 9 | 「月末结算时候，点了中间那个『展开账期明细』把明细打开后，最下面这行的『展开明细』按钮要自动变没有，只保留继续第X月按钮」 | 月末账期弹窗 | **按钮状态缺陷**：底部 `展开明细` 按钮只看 `animOn && sceneState === 'play'`，不看 `expanded`；中间明细展开后仍与「继续第X月」并排 | **V37-09** |

---

## 一、本版定位

1. 本版是**说明 + 素材替换 + 文案口径修复 + 入口补齐版**，与 v2.36 同一纪律：**不改任何成功率、失败判定、价格、扣罚、托管费用与概率数值，不改动画时长与触发条件**。
2. V37-01 是「机制有、文案没讲清」：只补 UI 说明与断言，动画行为本身保持原样（已落地）。
3. V37-02 是「素材口径不一致」：把 emoji 换成与既有 `ui_*` 同规格的精细图，已按默认方案落地。
4. V37-03 分三小条：**03a 归还时点说明**（口径本就正确，只补界面文案，不改机制）；**03b 寄放免业障顺序修复**（真实缺陷，会改变业障数值，用户 2026-12-06 21:01 已拍板同意改代码）；**03c 手册口径统一**（用户一并同意）。三条均已落地。
5. V37-04 是「入口缺失」：只加一个左栏按钮，`alchemy` 页与图标都已存在，不改炼丹台本身。
6. V37-05 是「入口缺失 + 图标缺口」：左栏加「库房」指向既有 `inventory` 页，另出一张 `ui_nav_storage.png`（因 `ui_nav_goods.png` 宝箱已被「货卷」占用）；不新增页面、不改 InventoryPanel 本身。
7. V37-06 是「纯视觉分组」：只加两道 CSS 横杠（大类粗 / 小类细），不改任何按钮、路由、文字与交互。
8. V37-07 是「查阅入口缺失」：在既有「丹方录」页增加**只读**的月末事件清单（16 条标题 + 正文 + 选项），不改事件池、概率与效果。
9. V37-08 是「演出顺序缺陷」：复用现有弹窗判据 `hasPendingDecision` 门控 `ActIntro`，**所有待决弹窗关完再播换幕图**，不改弹窗队列本身、不改 stage 推进条件。
10. V37-09 是「按钮状态缺陷」：底部「展开明细」按钮增加 `!expanded` 条件，中间明细一展开就自动隐藏；不删按钮、不改折叠动画与结算流程。
11. 所有现状核查均为**只读实核**，行号见附录 B。
12. 本版不新增存档字段、不引入新依赖；除 V37-03b 外不新增机制。

---

## 二、逐条需求

### 2.1 V37-01 · 坊内动态「动画」勾选框：把总开关的真实范围讲清楚（已落地）

**现状证据（2026-12-06 实核）**

- `src/components/WorkshopView.tsx:49-52`：勾选框 `title="开关灵仆走动动画"`，`checked={enabled}`，`onChange` 写 `sanxiu_anim`。
- `src/utils/prefs.ts:48-59`：`sanxiu_anim` 是**全局开关**，`animOn()` / `useAnim()` 供 10 个组件共用；`src/styles/anim-v232.css:5-10` 注释列明受控动效：资源弹跳、开炉光效、运单移动、阿墨表情、坊内视图、事件图标、月末场景共 7 类（设置页 `SettingsPage.tsx:61` 按 8 项口径展开，把「炉火与投料」单列）。
- `src/components/SettingsPage.tsx:56-66`：**设置页已写明**清单、一键配料绕过飞入、小屏 / reduced-motion 降级；坊内动态这一处却没有对应说明。
- 坊内动态里勾选后**实际可见**的只有两处：
  1. 进入玄圃玉且存在未完成任务时，灵仆 badge 播一次 `spriteWalk`（`global.css:498-504`，`translateX` 0→14px→7px→0，4 秒一次），同时飘 `+1 药材` / `成丹×1` / `已送达`（`WorkshopView.tsx:63-85`，`.float-number` 2 秒）；
  2. 香火灵石变动时账房飘 `+N 香火`（`WorkshopView.tsx:31-38,98-101`，2.4 秒）。
- 降级条件三重叠加，任一命中即停：`sanxiu_anim=false`（`prefs.ts:53-60`，直接不挂 class）；窗口 ≤900px（`global.css:566-569` 将 `.sprite-move` 置 `animation:none`）；系统 `prefers-reduced-motion: reduce`（`anim-v232.css:321-331`）。**数字与文字一律保留**。

**方案（默认，已执行）**

1. 改 `WorkshopView.tsx` 的 `title`：由「开关灵仆走动动画」改为「全局界面动效总开关（与设置页共用）：坊内可见灵仆走动一次 + 任务飘字约 4 秒、账房 +N 香火飘字约 2.4 秒，均不循环；小屏或系统减少动态效果时不播」。全局范围沿用设置页 8 项口径，不再重复堆砌清单。
2. 面板内（`workshop-points` 首行）新增 `muted` 说明行 `.workshop-anim-note`：「动画 = 全局界面动效总开关（与设置页共用），不是只管坊内。坊内可见两处演出：灵仆走动一次 + 任务飘字（约 4 秒）、账房 +N 香火飘字（约 2.4 秒），都不循环；小屏（≤900px）或系统开启『减少动态效果』时自动停用，关闭后文字与数字仍然保留。」
3. `grammar-v235.css` 末尾补 `.workshop-anim-note`（`--fs-micro` / `line-height:1.55` / `text-shadow:none`），沿用既有色板，不新增依赖。
4. 说明文案与设置页 `SettingsPage.tsx:61-64` 同源（全局开关 + 降级规则），两处不矛盾；不动任何动画 class、keyframes、时长、触发条件与开关存储键。

**验收（已实测）**：悬停勾选框可读到「全局界面动效总开关」；面板内可见两处演出时长与降级条件；关闭开关 / 小屏 / reduced-motion 时数字文字仍完整；`selfcheck` §36 新增 3 条静态断言校验 tooltip、说明行与共用开关（含 CSS 落盘）。

---

### 2.2 V37-02 · 账房行首 emoji → 本地 MiniMax 精细图（已落地）

**现状证据**

- `WorkshopView.tsx:92`（改前）为 `<span className="wp-zone-ledger" aria-hidden="true">🧮</span>`，`anim-v232.css:192` 仅 `font-size:15px`，与全库 `ui_*` 128×128 RGBA 精细图体系不一致。
- `scripts/asset-audit.mjs`：要求 `ui_*` 为 128×128 且 PNG `colorType=6`（RGBA）；`final/` 与 `placeholder/` 必须同名同规格成对存在。

**方案（默认，已执行）**

1. 以 `public/assets/final/ui_nav_merit.png` 作风格参考，用 `scripts/minimax_image.py` 走本地 ComfyUI（6 步 / CFG 1 / euler / simple）生成 512×512 古朴木质算盘图。
2. 复用 `scripts/v233_cutout.py` 的 `cutout()` 把棋盘格假透明底还原为真 alpha，裁切居中后缩放到 **128×128 RGBA**。
3. 落盘 `public/assets/final/ui_ledger_abacus.png` 与 `public/assets/placeholder/ui_ledger_abacus.png`（双胞胎）。
4. `WorkshopView.tsx:5` 引入 `AssetImage`；`:93` 改为 `<AssetImage name="ui_ledger_abacus.png" className="wp-zone-ledger" alt="" />`。
5. `anim-v232.css:192-193` 的 `.wp-zone-ledger` 改为 `width:17px; height:17px; flex:none; object-fit:contain; vertical-align:-3px`。

**验收**：界面账房行首为精细算盘图而非 emoji；`asset-audit` 仍 0 待接线 / 0 零引用 / 规格合规；`selfcheck` 只增不减。

---

### 2.3 V37-03 · 寄放因果灵石：时点口径正确，但「免当期业障」未兑现

**现状证据（2026-12-06 实核 + 引擎模拟）**

- 寄存（`relief.ts:139-149` `escrowTainted()`）：`tainted` 全额转入 `s.escrow`，`tainted=0`；手续费 `ceil(amount × 0.08)` 从**香火**另扣（截图「当前需 110 香火」即此）。`state.escrow` 是**单个数字，没有任何按天计时器**（`game.ts:543`、`initialState.json:92`）。
- 回流只在月末结算 `doAudit()`（`state.ts:683-688`）发生：`tainted += escrow; escrow = 0`；随后 `state.month += 1; state.day = overflow + 1`（`:736-737`）。
- **实测（esbuild 打包引擎，静修跨月，250 因果 / 第 29 天寄存）**：
  - 寄存后：`month=1, day=29, tainted=0, escrow=250`；
  - 跨月后：`month=2, day=1, tainted=250, escrow=0` ⇒ **第 N 月寄存 → 第 N+1 月第 1 天回流**，无「下月同一天才还」。
- **缺陷**：`doAudit()` 中回流（`:683-688`）排在积压业障判定（`:690-698`）**之前**，回流的因果在同一场月末结算里又被计入业障。对照模拟（同种子、250 因果）：不寄放 karma **+2**，寄放 karma **也 +2** ⇒ 界面承诺的「免当期『积压业障』判定」实际失效。
- **口径不一致**：`二次开发包V1.02/05_玩法规则手册.md:43` 写「寄放回流 = 上月寄存 ×(1−8%)」，但代码是**全额回流 + 另扣 8% 香火**（界面 `MeritHall.tsx:130` 与代码一致，手册不一致）。

**用户拍板（2026-12-06 21:01）**：原话「同意」——同意补文档、同意改代码（含业障数值变化）、同意手册口径一并统一。V37-03a / 03b / 03c 全部**已实施**。

**实施结果**

1. **V37-03a 时点说明（已落地）**：`MeritHall.tsx:130-132` 的说明补入「归还按月末账期结算：当月任意日寄存，均在下月第 1 天回流，不是『寄存日一个月后』」。机制、数值未动。
2. **V37-03b 免业障顺序（已落地）**：`state.ts` 的 `doAudit()` 把寄放回流块整体移到积压业障判定**之后**；寄存当月按 `tainted=0` 判业障、回流因果自第 N+1 月起才计入。回流时点（月末账期 → 下月第 1 天）不变。
3. **V37-03c 手册口径（已落地）**：`05_玩法规则手册.md:43` 改为「上月寄存全额回流（8% 手续费于寄存时以香火另扣，不从回流量扣）；按月末账期，下月第 1 天到账」；`:79-81` 的 §1.6 寄放条目同步补全时点与免业障说明。

**验收（已实测）**：`selfcheck.mjs` 新增 §35 四条断言全绿 —— 不寄放跨月 karma **+2** / 寄放跨月 karma **+0** / 下月第 1 天全额回流且 escrow 归零 / 8% 手续费以香火另扣且回流不减量；当时 `selfcheck` **713 PASS / 0 FAIL**（本版收尾后为 725 PASS，见 §4.2）、`e2e` **151 PASS / 0 FAIL**、`npm run build` 通过。手册与界面/代码口径一致。

---

### 2.4 V37-04 · 左栏「药材园」下新增「炼丹台」入口（已落地）

**现状证据**

- `src/components/NavRail.tsx:21-26` 的 `INNER_LINKS` 原为「丹方录 → 药材园 → 灵仆 → 功德堂」，**没有炼丹台**。
- 炼丹台其实已具备全部条件：`App.tsx:58` 的 `Page` 含 `alchemy`；`:462-469` 有 `page === 'alchemy' && <AlchemyTable .../>` 完整路由；`assetNames.ts:236-256` 的 `NAV_ICON_IDS` 已有 `alchemy: 'ui_nav_alchemy.png'`，且 `final/` 与 `placeholder/` 两张图都在；`ICON_FOR_PAGE.alchemy='alchemy'` 也已登记。
- 此前唯一入口是「丹卷」tab 内的「进入炼丹台 →」按钮（`AccountRoom.tsx:115,166`），需两步点击。

**方案（默认，已执行）**

1. `NavRail.tsx` 的 `INNER_LINKS` 在 `{ page: 'herbShop', label: '药材园' }` 之后插入 `{ page: 'alchemy', label: '炼丹台' }`，组内顺序变为「丹方录 → 药材园 → 炼丹台 → 灵仆 → 功德堂」。
2. 复用现有 `ui_nav_alchemy.png`，不新增素材。
3. `scripts/selfcheck.mjs:1361-1371` 的组内顺序断言同步改为含 `alchemy` 的五元序列，断言文案标为「v2.19 CR-01 / v2.37 V37-04」（已执行；V37-05 再扩为六元序列）。
4. 不改 `AlchemyTable` 本身、不改「丹卷」tab 的既有入口（两个入口并存）。

**验收**：左栏药材园下方出现「炼丹台」且图标正常加载；点击进入 `alchemy` 页；`build` / `selfcheck`（当时含 V37-03b 四断言共 713 PASS / 0 FAIL，最终 725 PASS 见 §4.2）/ `asset-audit` 均通过（2026-12-06 实测；最终 296 张全通过见 §2.5）。

---

### 2.5 V37-05 · 左栏「炼丹台」下新增「库房」入口（已落地）

**现状证据**

- 用户给的第二张截图即既有 `inventory` 页：`InventoryPanel.tsx:42` 标题「货卷 · 成品与发货」，`:49`「成品库存」，`:75`「待履约契约 · 勾选后发货」。`App.tsx:58` 的 `Page` 含 `inventory`、`:472-480` 有完整路由；`AccountRoom.tsx:116` 的「履约与封装 →」与 `App.tsx:603` 的 `onGoGoods` 都能进，**唯左栏无入口**。
- `NavRail.tsx` 的 `INNER_LINKS` 原无 `inventory`；`ICON_FOR_PAGE` 也无 `inventory` 键。
- `ui_nav_goods.png`（宝箱）已被「货卷」tab 使用（`ICON_FOR_PAGE.goods='goods'`），不宜复用；`NAV_ICON_IDS` 无 `storage` 键。

**方案（默认，已执行）**

1. 以 `ui_nav_goods.png` 作风格参考，用 `scripts/minimax_image.py` 生成 512×512 古朴中式库房（木货架 + 丹药罐 + 仓门 + 无字木牌），`v233_cutout.cutout()` 抠底缩放 128×128 RGBA，落盘 `public/assets/{final,placeholder}/ui_nav_storage.png`（双胞胎）。轮廓与宝箱明显不同。
2. `NavRail.tsx` 的 `INNER_LINKS` 在 `{ page: 'alchemy', label: '炼丹台' }` 之后插入 `{ page: 'inventory', label: '库房' }`，组内顺序变为「丹方录 → 药材园 → 炼丹台 → 库房 → 灵仆 → 功德堂」。
3. `ICON_FOR_PAGE` 加 `inventory: 'storage'`；`assetNames.ts` 的 `NAV_ICON_IDS` 加 `inventory: 'ui_nav_storage.png'`。
4. `scripts/selfcheck.mjs:1369-1371` 组内顺序断言同步为六元序列，标为「v2.37 V37-05」。
5. 不改 `InventoryPanel`、不改页面标题（仍为「货卷 · 成品与发货」，与用户截图一致）；原有「履约与封装 →」入口保留。

**验收**：左栏炼丹台下方出现「库房」且图标正常加载；点击进入既有 `inventory` 页，画面与用户截图一致；`build` / `selfcheck`（当时 713 PASS / 0 FAIL，最终 725 PASS 见 §4.2）/ `asset-audit`（**296 张**全通过）均通过（2026-12-06 实测）。

---

### 2.6 V37-06 · 左栏两道分组横杠（大类粗 / 小类细，已落地）

**现状证据**

- `NavRail.tsx` 的 `.nav-group` 内依次为：标题按钮 `.nav-group-title` → `.tabs`（客卷 / 货卷 / 因果卷 / 丹卷）→ `INNER_LINKS`。
- 标题原带 `border-bottom: 1px dashed`（`global.css:911`，被 `grammar-v228.css:970` 的 `1px solid rgba(176,139,62,.34)` 覆盖），只有一道细线；四卷与下方小类之间**无任何分隔**。
- 既有 `.nav-rail .divider` 是 1px 渐变线，位于整个 `nav-group` 之后（`NavRail.tsx` 的 `</div>` 后），作用域不同，不能复用。

**方案（默认，已执行）**

1. `NavRail.tsx` 在标题按钮之后插入 `<div className="nav-rule-major" aria-hidden="true" />`，在 `.tabs` 之后插入 `<div className="nav-rule-minor" aria-hidden="true" />`；两者都不是按钮，不影响菜单计数。
2. `grammar-v235.css`（最后加载的样式层）新增：
   - `.nav-rule-major`：`height:3px` 金色渐变（两端透明，`--gold-hair-strong`）—— 表示「玄圃玉小世界」是大类、下面四卷是小类；
   - `.nav-rule-minor`：`height:1px` 同色渐变 —— 表示四卷与下方小类分组不同；
   - 覆盖 `.nav-group-title { border-bottom:none; padding-bottom:4px }`，避免标题原虚线与粗横杠叠成两道；
   - `@media (max-width:900px)` 下两道横杠 `display:none`、标题恢复虚线，与既有 `.divider` 的移动端隐藏行为一致。
3. 不改任何按钮、文字、路由、交互；不新增素材。

**验收**：桌面视图标题下为 3px 粗横杠、丹卷下为 1px 细横杠；小屏横排导航不显示横杠；`build` / `e2e`（151 PASS / 0 FAIL）均通过（2026-12-06 实测；最终 selfcheck 725 PASS 见 §2.8）。

---

### 2.7 V37-07 · 月末事件清单列表（已落地）

**现状证据**

- `src/data/events.json` 实存 **16 条**月末事件（`ev_audit`、`ev_ambush`、`ev_bribe_disciple`、`ev_magic_offer`、`ev_alliance_help`、`ev_caravan`、`ev_inner_demon`、`ev_tax`、`ev_old_letter`、`ev_eclipse`、`ev_ghost_client`、`ev_road_audit`、`ev_caravan_ambush`、`ev_raid`、`ev_ghost_contact`、`ev_betrayal`），每条都有 `id` / `title` / `text` / `options`，实测无缺项。
- `src/engine/data.ts:48` 已有 `export const EVENTS = eventsJson as GameEvent[]`；此前只在月末账期随机抽一条，`events.json` 的内容无处集中查阅。

**方案（默认，已执行）**

1. `CodexPage.tsx:3` 的 import 增加 `EVENTS`（与 `RECIPES` / `ODD_RECIPES` 同一来源）。
2. 在丹方录页现有内容之后加只读清单区：`<h3>月末事件（{EVENTS.length}）</h3>` + 说明「每月账期可能触发的事件与可选项，全部列出供查阅；本月实际发生哪一件，在月末账期弹窗中显示」+ `.grid-2` 卡片列表。
3. 每张卡片展示 `ev.title`、`ev.text`、`ev.options.map(o => · o.label)`，`key` 分别用 `ev.id` / `o.id`；不新增按钮、不改事件抽取逻辑与效果。
4. 不改 `events.json` 一条数据；清单只是查阅视图，不能从清单直接选择或触发事件。

**验收（已实测）**：丹方录页底部可见「月末事件（16）」并列出 16 张卡片，每条含标题/正文/选项；`selfcheck` §36 新增 4 条断言（数据完整性、导出与引用、逐条字段、清单标题计数）全绿。

---

### 2.8 V37-08 · 换幕过场图排在待决弹窗之后（已落地）

**现状证据**

- `App.tsx:346-355`：`actIntro` 由 `useEffect` 监听 `state.stage` 上升触发；首次进入 / 读档（`prev === null`）不播。
- 原渲染在弹窗队列之外，只看 `actIntro !== null`。月底事件 `pendingEventId` 尚未选择时若 stage 已推进，`ActIntro` 会抢先出现；关掉过场图后选择窗仍在，与用户截图描述完全一致。
- 弹窗队列判据已存在（`journeyShipment` / `journeyResult` / `arrivalShipment` / `showRaid` / `auditResult` / `showStage` / `showStageHint` / `showBetrayal` / `pendingEventId` / `showKarmaReminder` / `alchemyResult` / `shipmentDraft` / `hearingConfirm` / `closeConfirm` / `debugOpen`），可复用而不新造状态。

**方案（默认，已执行）**

1. `App.tsx` 在弹窗队列判据之后新增 `hasPendingDecision`，把上述 15 项待决状态合并为一个布尔值；其中 `pendingEventId` 直接覆盖用户提到的「月末事件选择未完成」。
2. `ActIntro` 唯一渲染点改为 `{actIntro !== null && !hasPendingDecision && <ActIntro act={actIntro} onDone={() => setActIntro(null)} />}`。
3. `actIntro` 仍在 stage 上升那一刻写入 state，**不丢过场**：选择完成后 `hasPendingDecision` 变 false，同一张图自动接上，只在全部待决弹窗关闭后播一次。
4. 不改弹窗队列优先级、不改 `state.stage` 推进条件、不改 `ActIntro` 组件本身。

**验收（已实测）**：月末事件选择未完成时不再出现换幕图；选完并关闭所有弹窗后过场图正常出现且只播一次；读档进第二幕仍不重播。`selfcheck` §36 新增 3 条断言（门控覆盖 `pendingEventId` / `auditResult` / `journeyShipment`、渲染条件含 `!hasPendingDecision`、全文件只有一处 `ActIntro` 渲染）。`npm run build` 通过；`selfcheck` **725 PASS / 0 FAIL**、`e2e` **151 PASS / 0 FAIL**、`asset-audit` **296 在用 / 0 零引用 / 296 规格合规**（2026-12-06 实测）。

---

### 2.9 V37-09 · 账期明细展开后隐藏底部「展开明细」按钮（已落地）

**现状证据**

- `AuditModal.tsx:74-75`：中间是受控 `<details open={expanded}>`，`<summary>` 点击 `setExpanded(v => !v)`，是明细的唯一真源。
- `AuditModal.tsx:110-120`：底部另有一个 `data-testid="audit-skip-anim"` 的「展开明细」按钮，原条件只有 `animOn && sceneState === 'play'`，点击后淡出四区演出并 `setExpanded(true)`。
- 结果：玩家点中间 `展开账期明细` 后，底部按钮仍在，与「继续第X月」并排，语义重复——用户反馈要求此时只保留「继续第X月」。

**方案（默认，已执行）**

1. 底部按钮渲染条件改为 `animOn && sceneState === 'play' && !expanded`（`AuditModal.tsx:110`）；`expanded` 由中间 `<summary>` 或底部按钮任一入口置 true，置 true 后底部按钮立即从 DOM 移除。
2. 中间 `<details>` / `<summary>`、`.audit-details-body` 高度过渡、`--d = i * 0.5s` 的 2.2 秒四区演出与 320ms 淡出一律不动。
3. 「继续第X月」按钮无条件常驻；未展开时底部按钮仍保留（用于跳过演出并展开明细），`ui-audit.mjs:1396-1399` 的默认态断言不受影响。
4. 不改结算数据、存档与弹窗队列。

**验收（已实测）**：默认进账期弹窗仍可见两个入口；点中间「展开账期明细」后底部按钮消失、只剩「继续第X月」；点底部按钮跳演出后同样只剩继续按钮。`selfcheck` §37 新增 2 条静态断言，`selfcheck` **725 PASS / 0 FAIL**。

---

## 三、素材清单

| 文件 | 尺寸 | 用途 | 生成方式 |
|---|---|---|---|
| `ui_ledger_abacus.png` | 128×128 RGBA | 坊内动态账房区行首图标 | 本地 MiniMax H3 Image t2i，以 `ui_nav_merit.png` 作风格参考；`v233_cutout.cutout()` 抠底 + 缩放到 128×128 |
| `ui_nav_storage.png` | 128×128 RGBA | 左栏「库房」入口图标 | 本地 MiniMax H3 Image t2i，以 `ui_nav_goods.png` 作风格参考；`v233_cutout.cutout()` 抠底 + 缩放到 128×128 |

**形象设定**：古朴中式算盘，深色木框、墨绿木珠嵌铜杆，正面平视、物件居中完整；无文字、无印章、无人物、无照片写实 / 3D 渲染痕迹；与既有 `ui_nav_*` / `ui_res_*` 同一套雕刻质感。

- 正式图同步一份 `placeholder/`（同名同规格，已落盘）。
- 原始生成图 `public/assets/gen/ui_ledger_abacus_raw.png`、`public/assets/gen/ui_nav_storage_raw.png`（512×512）保留备查，不进 `final/` / `placeholder/`。
- `ui_nav_storage.png` 形象设定：古朴中式库房局部，深褐木货架与仓门、架上陶瓷丹药罐与木箱、门楣挂无字木牌；墨绿 + 深棕配色、旧铜包角；正面平视、物件居中完整；无文字、无印章、无人物；与宝箱图标轮廓明显区分。

---

## 四、验收标准

### 4.1 逐条验收

| 编号 | 验收点 | 手段 |
|---|---|---|
| **V37-01** | **（已实施）** 勾选框 tooltip 含「全局界面动效总开关」；面板内可见两处演出的时长说明；设置页与坊内口径一致 | CDP + 截图 + `selfcheck` §36 三断言 |
| **V37-02** | 账房行首为 128×128 算盘精细图，无 `🧮`；小屏下仍清晰 | CDP + 截图 + `asset-audit` |
| **V37-03a** | 功德堂寄放卡片可见「当月寄存 → 下月第 1 天回流（按月末账期）」说明 | CDP + 截图 |
| **V37-03b** | **（已实施）** 寄放 250 因果跨月后 karma 增量 0；不寄放对照 +2 | 引擎模拟 + `selfcheck` §35 四条断言 |
| **V37-03c** | 玩法手册回流口径与界面/代码一致（全额回流 + 8% 香火另扣） | 文档核对 |
| **V37-04** | 左栏药材园下出现「炼丹台」且图标正常；点击进入 `alchemy` 页；原有「丹卷 → 进入炼丹台」入口仍在 | CDP + 截图 + `selfcheck` |
| **V37-05** | 左栏炼丹台下出现「库房」且 128×128 图标正常；点击进入「货卷 · 成品与发货」页（成品库存 + 待履约契约）；原有「履约与封装 →」入口仍在 | CDP + 截图 + `asset-audit` + `selfcheck` |
| **V37-06** | 标题下 3px 粗横杠、丹卷下 1px 细横杠；标题无重复虚线；小屏横排下两道横杠隐藏 | CDP computed style + 截图 |
| **V37-07** | **（已实施）** 丹方录页出现「月末事件（16）」，16 张卡片均含标题/正文/选项；清单不可点选触发事件 | 截图 + `selfcheck` §36 四断言（含 `events.json` 完整性） |
| **V37-08** | **（已实施）** 月末事件未选完时不出现换幕图；全部待决弹窗关闭后过场图出现且只播一次；读档不重播 | 手动流程 + `selfcheck` §36 三断言 |
| **V37-09** | **（已实施）** 默认两个入口；点中间「展开账期明细」后底部按钮消失、只剩「继续第X月」；点底部跳演出后同样 | 手动流程 + `selfcheck` §37 两断言（`ui-audit` 默认态断言未受影响，本轮未启 Electron 调试端口故未重跑） |

### 4.2 全量回归红线（v2.36 实测基线）

| 脚本 | v2.36 基线 | 本版要求 |
|---|---|---|
| `selfcheck.mjs` | **709 PASS / 0 FAIL** | 只增不减，0 FAIL（v2.37 V37-03b 新增 §35 四条 → 713；V37-01/07/08 新增 §36 十条 → 723；V37-09 新增 §37 两条 → **725 PASS / 0 FAIL**） |
| `e2e.cjs` | **151 PASS / 0 FAIL** | 只增不减，0 FAIL |
| `ui-audit.mjs` | **148 条 / 0 ❌** | 只增不减，0 ❌ |
| `asset-audit.mjs` | 293 在用 / 0 待接线 / 0 零引用（v2.36 交付时） | 新增 `ui_ledger_abacus.png` + `ui_nav_storage.png` 两组后 **296 在用**，仍 0 待接线 / 0 零引用 / 296 规格合规（2026-12-06 实测） |

`tsc --noEmit` 与 `vite build` 必须通过（2026-12-06 实测 `npm run build` 通过）；打包版标题页读出 `V2.37` 后再跑一次全量巡检 0 ❌。

### 4.3 本版新增断言（已全部落盘：§35 四条 + §36 十条 + §37 两条 = 16 条）

**`selfcheck.mjs` §35（V37-03b，4 条，引擎行为实测）**

1. 不寄放跨月（250 因果）karma **+2**（对照组）；
2. 寄放跨月 karma **+0**（免当期积压业障已兑现）；
3. 下月第 1 天全额回流（`tainted=250` / `escrow=0`）；
4. 8% 手续费以香火另扣（`1000 → 980`），回流不减量。

**`selfcheck.mjs` §36（V37-01/07/08，10 条，静态 + 数据校验）**

5. 坊内「动画」勾选框 `title` 含「全局界面动效总开关」；
6. 面板说明含「灵仆走动一次 + 任务飘字」「账房 +N 香火飘字」「2.4 秒」「900px」；
7. 坊内与设置页都写 `setPref('sanxiu_anim')`，说明行 CSS 已落盘；
8. `events.json` 恰好 16 条且每条有 `id` / `title` / `text` / 非空 `options`；
9. `EVENTS` 由 `data.ts` 导出且被 `CodexPage.tsx` 引用；
10. 清单逐条渲染 `ev.title` / `ev.text` / `ev.options.map`；
11. 清单标题显示 `{EVENTS.length}`（实时跟随事件总数）；
12. `hasPendingDecision` 门控覆盖 `pendingEventId` / `auditResult` / `journeyShipment`；
13. `ActIntro` 渲染条件含 `!hasPendingDecision`；
14. 全文件只有一处 `<ActIntro`，不存在绕过门控的第二入口。

**`selfcheck.mjs` §37（V37-09，2 条，静态）**

15. 底部「展开明细」按钮渲染条件含 `!expanded`；
16. 中间 `<summary>` 仍可 `setExpanded(v => !v)`，且「继续{monthLabel(state.month)}」按钮常驻。

**既有断言沿用（未额外新增）**：`NavRail.tsx` 的 `INNER_LINKS` 六元顺序（丹方录 → 药材园 → 炼丹台 → 库房 → 灵仆 → 功德堂）与 `ui_*` 128×128 RGBA 双胞胎校验，分别由 `selfcheck` 与 `asset-audit` 覆盖。

---

## 五、施工批次

| 批次 | 内容 | 状态 / 产出 |
|---|---|---|
| 0 | 生成 `ui_ledger_abacus.png`（final + placeholder），跑 `asset-audit` | ✅ 已完成（2026-12-06） |
| 1 | V37-02 替换 `🧮` 为 `AssetImage` + CSS | ✅ 已完成：`WorkshopView.tsx`、`anim-v232.css` |
| 2 | V37-04 左栏加「炼丹台」入口 + `selfcheck` 顺序断言同步 | ✅ 已完成：`NavRail.tsx`、`selfcheck.mjs` |
| 3 | V37-03a 寄放时点说明（功德堂文案） | ✅ 已完成：`MeritHall.tsx` |
| 4 | V37-03b 寄放免业障顺序（用户已拍板）+ `selfcheck` §35 四断言；V37-03c 手册口径统一 | ✅ 已完成：`state.ts`、`selfcheck.mjs`、`05_玩法规则手册.md` |
| 5 | V37-05 生成 `ui_nav_storage.png`（final + placeholder）+ 左栏加「库房」+ `ICON_FOR_PAGE` / `NAV_ICON_IDS` + `selfcheck` 六元顺序断言 | ✅ 已完成：`NavRail.tsx`、`assetNames.ts`、`selfcheck.mjs`、2 张素材 |
| 6 | V37-06 标题下粗横杠 + 丹卷下细横杠 + 小屏隐藏 | ✅ 已完成：`NavRail.tsx`、`grammar-v235.css` |
| 6a | V37-01 改 tooltip + 加说明行 + `.workshop-anim-note` 样式 + `selfcheck` §36 三断言 | ✅ 已完成：`WorkshopView.tsx`、`grammar-v235.css`、`selfcheck.mjs` |
| 7 | V37-07 丹方录月末事件清单 + V37-08 `hasPendingDecision` 门控 `ActIntro` + `selfcheck` §36 七断言 | ✅ 已完成：`CodexPage.tsx`、`App.tsx`、`selfcheck.mjs` |
| 8 | V37-09 底部「展开明细」按钮加 `!expanded` + `selfcheck` §37 两断言 | ✅ 已完成：`AuditModal.tsx`、`selfcheck.mjs` |
| 9 | 版本号四处同步（`version.json` / `package.json` / `initialState.json` / `state.ts`）+ 三个脚本版本号、开发文档、构建打包、写记忆日志 | ✅ 已完成（2026-12-06）：`release/LingFang_v2.37/LingFang_v2.37.exe`，包内 622 个文件 md5 一致 |

> 执行纪律：用户 2026-12-06 22:14 已确认出开发文档并继续开发——本版 V37-01~09 全部收口，开发文档 `docs/WorkBuddy交付_开发文档_流程验证版_v2.37.md` 已出，版本同步与打包已完成。

---

## 六、明确不做（本版默认）

- 不改任何**成功率、失败判定、价格、扣罚、托管费用与概率、押送效果、丹方与火候判定**；
- 不改动画 class、keyframes、时长、触发条件与 `sanxiu_anim` 存储键；
- 不让「坊内动态」勾选框变成局部开关（它必须与设置页共用全局开关）；
- 不删除 v2.34 ~ v2.36 已交付的任何素材与断言；
- 不动「收起 / 展开坊内动态」按钮行为；
- 不把 `ui_ledger_abacus_raw.png` 原始生成图塞进 `final/` / `placeholder/`（保留在 `gen/` 备查即可）。

---

## 七、交付与版本

- 文档：`docs/WorkBuddy交付_需求文档_流程验证版_v2.37.md`（本文件）、`docs/WorkBuddy交付_开发文档_流程验证版_v2.37.md`（已出）；
- 证据图：用户 2026-12-06 提供的「坊内动态」截图（对话内，未落盘到 docs）；
- 素材：`public/assets/{final,placeholder}/ui_ledger_abacus.png`（已落盘）；
- 程序：`release/LingFang_v2.37/LingFang_v2.37.exe`（已打包，包内 622 个文件 md5 一致）；
- 版本同步：v2.36 → v2.37，四处（`version.json`、`package.json`、标题页显示、`release` 目录）保持一致。

---

## 附录 A：编号对照表

| 本版 | 用户原文（摘） | 主题 | 类型 |
|---|---|---|---|
| V37-01 | 「这动画打钩了显示什么动画，不太明白」 | 动画勾选框说明 | 文案说明 + 断言（已落地） |
| V37-02 | 「账房前面还是有表情符号，应是要换成精细图的」 | 账房行首图标 | 素材替换（已落地） |
| V37-03a | 「是不是自动保存一个月……应该是当月寄存的，下个月 1 号就归还了」 | 寄放归还时点说明 | 文案说明（机制已正确） |
| V37-03b | 同上（核查中发现的缺陷） | 寄放免当期业障失效 | 顺序修复（**已拍板并落地，改数值**） |
| V37-03c | 同上（手册口径不一致） | 回流金额口径 | 文档统一 |
| V37-04 | 「再药材园下面增加一个炼丹台」 | 左栏炼丹台入口 | 入口补齐（已落地） |
| V37-05 | 「在炼丹台下面增加一个库房，进去之后是这个页面」 | 左栏库房入口 + 独立图标 | 入口补齐 + 素材（已落地） |
| V37-06 | 「玄圃玉小世界下面加粗横杠，丹卷下面加细横杠」 | 左栏分组横杠 | 纯视觉分组（已落地） |
| V37-07 | 「每个月底的这个事件给个清单列表」 | 月末事件查阅清单 | 只读清单（已落地） |
| V37-08 | 「切换到下一幕的时候，等这个选择完成之后再出现换幕时候的那张图片」 | 换幕演出顺序 | 门控修复（已落地，不改机制） |
| V37-09 | 「展开账期明细打开后，最下面的展开明细按钮要自动变没有，只保留继续第X月」 | 账期弹窗按钮状态 | 条件渲染修复（已落地） |

## 附录 B：本版引用的一手材料与实测数据

1. **用户反馈（2026-12-06）**：截图七张（①坊内动态面板，`动画` 已勾选 + 账房行首 `🧮`；②功德堂「寄放因果灵石（买时间）」卡片；③左栏菜单，药材园高亮；④⑤左栏菜单 + 「货卷 · 成品与发货」页；⑥左栏菜单，玄圃玉小世界高亮；⑦月末事件选择窗与换幕顺序问题），口述八条，见 §〇。
2. **代码事实（2026-12-06 实核，均为只读）**：
   - `WorkshopView.tsx:49-52`（`title="开关灵仆走动动画"`，`setPref('sanxiu_anim')`）、`:15`（`usePref('sanxiu_anim')`）、`:20`（`useAnim()`）、`:22-29`（进入玄圃玉播一次 4s）、`:31-38` + `:98-101`（香火 +N 飘字 2.4s）、`:63-85`（收获飘字）、`:93`（新 `AssetImage`）；
   - `prefs.ts:48-59`（全局开关 `animOn()` / `useAnim()`）；`anim-v232.css:5-10`（受控动效清单）、`:192-193`（`.wp-zone-ledger` 新样式）、`:305-331`（小屏 / reduced-motion 降级）；
   - `global.css:498-504`（`spriteWalk` keyframes）、`:505-513`（`floatUp`）、`:566-569`（≤900px 停 `.sprite-move`）；
   - `SettingsPage.tsx:56-66`（设置页 8 项清单与降级说明，V37-01 需与之同源）；
   - `newAssets.ts:17-27`（`assetUrl` 绝对地址修复）、`AssetImage.tsx:14-31`（final 优先 / placeholder 回退）；
   - `scripts/minimax_image.py`（本地出图，6 步 / CFG 1 / euler / simple）、`scripts/v233_cutout.py`（棋盘格抠图 → RGBA）、`scripts/asset-audit.mjs`（`ui_*` 128×128 RGBA + 双胞胎校验）；
   - `relief.ts:139-149`（`escrowTainted()` 全额转 escrow + 8% 香火手续费）、`game.ts:543` + `initialState.json:92`（`escrow` 单数字存档字段）、`state.ts:683-688`（月末回流）、`:690-698`（积压业障判定，排在回流之后）、`:736-737`（月推进）、`time.ts:4,12-38`（`DAYS_PER_MONTH=30`、`spendDays()` 月底判定）、`MeritHall.tsx:124-135`（寄放卡片文案）、`二次开发包V1.02/05_玩法规则手册.md:43,79-81`（回流口径「×(1−8%)」）；
   - `NavRail.tsx:19-30`（`INNER_LINKS` 现六项）、`:44-64`（`ICON_FOR_PAGE`，含 `inventory:'storage'`）、`:78-92`（`.nav-group` 内两条 `nav-rule-major` / `nav-rule-minor`）、`App.tsx:58`（`Page` 含 `alchemy` / `inventory`）、`:462-469`（`page==='alchemy'` 路由）、`:472-480`（`page==='inventory'` 路由）、`:603`（`onGoGoods`）、`assetNames.ts:236-256`（`NAV_ICON_IDS` 含 `alchemy` / `inventory`）、`AccountRoom.tsx:115,166`（原「进入炼丹台 →」）、`:116`（「履约与封装 →」）、`InventoryPanel.tsx:42,49,75`（「货卷 · 成品与发货」/「成品库存」/「待履约契约 · 勾选后发货」）、`grammar-v235.css` 末尾（V37-06 两条横杠样式 + 标题去虚线 + 小屏隐藏；V37-01 `.workshop-anim-note`）、`selfcheck.mjs:1369-1371`（组内顺序断言，已同步六元序列）；
   - `WorkshopView.tsx:49-53`（V37-01 新 tooltip）、`:60-64`（`.workshop-anim-note` 说明行）、`SettingsPage.tsx:56-65`（同源 8 项口径）；
   - `data.ts:48`（`export const EVENTS`）、`events.json`（16 条，字段完整）、`CodexPage.tsx:3` + `:100-116`（V37-07 清单）；
   - `App.tsx:346-355`（stage 上升触发 `actIntro`）、`:400-405`（V37-08 `hasPendingDecision`）、`:640`（`ActIntro` 唯一渲染点带 `!hasPendingDecision`）；
   - `AuditModal.tsx:74-75`（受控 `details` + `summary` 切换 `expanded`）、`:110-120`（V37-09 底部按钮条件增加 `!expanded`）、`:121`（「继续第X月」常驻）；`ui-audit.mjs:1396-1399`（默认态仍可见「展开明细」）。
3. **引擎模拟（2026-12-06，esbuild 打包真实引擎，静修跨月，250 因果 / 第 29 天寄存）**：
   - 寄存后 `month=1, day=29, tainted=0, escrow=250`；跨月后 `month=2, day=1, tainted=250, escrow=0` ⇒ 归还按月末账期，落在第 N+1 月第 1 天，非「寄存日 +30 天」；
   - 业障对照（同种子）：不寄放 karma **+2** / 寄放 karma **+2** ⇒ 「免当期积压业障」文案未兑现（V37-03b 依据）。
4. **复测结果（2026-12-06，V37-09 收尾后重跑）**：`npm run build` 通过；`node scripts/asset-audit.mjs` **296 在用** / 0 待接线 / 0 零引用 / 规格合规 296 张（V37-05 新增 `ui_nav_storage.png` 一组）；`node scripts/selfcheck.mjs` **725 PASS / 0 FAIL**（§35 四条 + §36 十条 + §37 两条，共新增 16 条）；`node scripts/e2e.cjs` **151 PASS / 0 FAIL**。
5. **口径提醒**：v2.36 的 V36-08 已处理**炼丹**动画的可见性说明与静态回退；本版 V37-01 只处理**坊内动态**勾选框的文案说明，两者范围不同、互不覆盖。V37-03b 涉及业障数值变化，已由用户 2026-12-06 21:01 拍板同意后实施。
