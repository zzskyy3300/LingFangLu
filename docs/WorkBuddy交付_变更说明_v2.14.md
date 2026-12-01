# 《散修灵坊录》v2.14 变更说明

> 版本：v2.14（基线 v2.13）
> 需求来源：`D:\zs\WINproject\需求文档\灵坊录-修改意见4.docx`（10 条 + 7 张截图，用户已确认全部 6 项待定事项）
> 交付目录：`D:\zs\WINproject\LinFangLu\release\LingFang_v2.14\`（整目录拷贝使用，勿单独拷 exe）

---

## 一、逐条落地（CR-01 ～ CR-10）

### CR-01 文字对比度修复 + 「学徒」→「灵仆」
- 弹窗选项按钮（`.ending-card`）：文字改深墨色并去白色描边，未选中态清晰可读（原先浅底金字仅 hover 可见）。
- 「玄圃玉小世界」分组标题：在 hub 页为深青底时改浅色字（`nav-group-title-active`），解决深字压深底。
- 运单详情/抵达弹窗标题（`.modal h2`）：去白描边、明确字重，消除加粗发虚。
- 坊内动态标题与正文（`.workshop-view`）：去白描边，加粗文字清晰。
- 全量替换用户可见「学徒」→「灵仆」（`trusteeship.ts`、`state.ts`、`WorkshopView.tsx`），保留访客姓名「铁匠铺学徒」（语义不同）。

### CR-02 启动画面加「进入游戏」按钮
- 移除 v2.13 的 0.9 秒自动关闭与任意点击/按键关闭逻辑。
- 主题图持续显示，底部中央新增醒目「进入游戏」按钮；仅点击该按钮才进入标题菜单。

### CR-03 清除英文显示
- 事件效果日志：势力英文 key（如 `tianTiao +8`）改用 `factionName()` 中文名（天条司 +8）。
- 结局日志 `终局：wash` → 中文结局名；丹药相冲判定英文 id → 中文词条名。
- `effectName` / `getContactName` / `trusteeKindName` 未知 id 的兜底由英文 key 改为中性中文（异效/故人/托管）。
- 标题页版权署名行按确认**保留**。

### CR-04 丹卷页丹药图
- 丹卷（炼丹台页签）的配方速查列表，每味丹药名前加 `ProductIcon`（复用 v2.13 的 5 张丹药图）。

### CR-05 炼丹台药材架加图
- 12 味药材卡片前加 `herb_*.png`（复用 v2.13 药材园图，无新增）。

### CR-06 药圃图片修正
- 重绘 `garden_empty.png` 为纯土地（无药材）；采集后地块回到 empty 状态即显示纯土地。
- 原带药苗的空地图改作成熟可收获图，覆盖 `garden_fruit.png`；`garden_seed`/`garden_leaf` 不变。

### CR-07 灵仆头像 + 信使/灵兽图
- 招募名单新增第 17 位「青芜」，新增 `servant_17.png`（青绿袍服文士半身像，风格同鹿鸣）。
- 「雇佣信使」「灵兽商队」两卡前加图，复用 `transport_hire.png` / `transport_beast.png`。

### CR-08 坊市·救急加图
- 四个区块标题前加图：`market_buyers` / `market_discount` / `market_heat` / `market_relief`（4 张新图）。
- 三类买家（拾云观宗门 / 凡人商会 / 鬼市）卡片前加图，复用 `buyer_sect/guild/ghost.png`。

### CR-09 声望榜势力图
- 每行势力名前加该势力图片，新增 11 张（10 对手 + 玩家灵坊），未知名兜底 `rep_player.png`。

### CR-10 背景音乐与效果音（本次重点新增）
- 采用用户确认的**方案 2（Python 程序合成古风旋律）**，脚本 `scripts/gen_mod4_audio.py`。
- 3 段 BGM 分段：首页/菜单（title）、玄圃玉小世界组内（xuanpu）、其他页面（game）；首页→菜单**同一曲目不中断**。
- 5 类效果音：按钮点击、开炉、采收、结算、运单抵达（按确认不增减）。
- 新增 `src/engine/audio.ts` 播放管理模块（原生 Audio，无外部依赖），设置页增 BGM/SFX 独立开关。

---

## 二、未改动范围

- 存档键与槽位、数值平衡、结局条件、账期评分、事件与契约逻辑。
- v2.13 已完成的术语改版（玄圃玉/药材园/灵仆）与 70 张精细图。
- 打包方式仍为整目录交付。

---

## 三、验证结果

| 项目 | 结果 |
|---|---|
| TypeScript 类型检查（`tsc --noEmit`） | 通过 |
| `selfcheck` | **300 PASS / 0 FAIL**（含 17 项 v2.14 新增断言） |
| `e2e` | **113 PASS / 0 FAIL** |
| `vite build` | 通过 |
| 打包版 UI 巡检（CDP） | **87 项 0 失败 0 警告**；新增玄圃玉分组框、世界观弹窗、音频开关、坊市/声望榜/灵仆新增图均无破图 |
| 资源一致性 | `public` / `dist` / 打包产物图片均 163 张（final+placeholder 各 163），音频 8 个；18 张新图三处 MD5 一致 |

---

## 四、交付物清单

- `release/LingFang_v2.14/` —— 打包程序（整目录拷贝）
- `docs/修改意见4_新增精细图预览_18张.png`
- `docs/散修灵坊录_修改意见4_新增图片与音频规格_v2.14.md`
- `docs/WorkBuddy交付_需求文档_流程验证版_v2.14.md`（已更新为已确认并开发完成）
- 本文件 `docs/WorkBuddy交付_变更说明_v2.14.md`

> 说明：版本升级涉及 `version.json`、`package.json`、`src/data/initialState.json`、`src/engine/state.ts` 四处版本源，以及 selfcheck/e2e/ui-audit 断言，均已同步为 2.14。
