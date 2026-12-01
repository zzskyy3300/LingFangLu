# 《散修灵坊录》v2.29 需求文档 · 资源接线与结局页重制

> 工程：`D:\zs\WINproject\LinFangLu`
> 版本：v2.28 → **v2.29**
> 交付形态：`release/LingFang_v2.29/`（整目录拷贝，勿单拷 exe——会缺 `ffmpeg.dll` 启动失败）
> 开发文档：`docs/WorkBuddy交付_开发文档_流程验证版_v2.29.md`
> 实拍证据：`docs/v2.29_落地实拍/`

---

## 一、本轮要解决的问题

v2.28 建立了视觉语法层，但工程里仍有一批**已入库却完全未接线的资源**，其中四张 1920×1080 的结局插画是最大的浪费——结局页还用着 v2.27 之前的旧版式，四种结局共用一张 `bg_ending.webp`，文字直接压在图上。

本轮目标：

1. 把已入库未接线的资源全部接上（结局插画 ×4、仙盟/魔门印章 ×2、真宣纸纹、灵坊全景）
2. 把结局页重制为 v2.28 的叙事卷轴语法
3. 玄圃玉主页换成山坳灵坊全景，把「灵坊就在纸后」的纵深做实

---

## 二、方案确认记录

用户回复「按推荐，继续」，确认上一轮列出的全部四项：

| # | 项目 | 确认结论 |
|---|---|---|
| ① | 结局页插画 `ending_*` | **接线**：四结局各用各的插画，配对应印鉴 |
| ② | 印章 `seal_xianmeng` / `seal_momen` | **接线**：结局页 + 仙盟听证窗 + 魔门债务卡 |
| ③ | `tile_paper` 宣纸纹底 | **接线**：真纸纹铺底，保留 `sanxiu_paper` 开关 |
| ④ | `panorama_lingfang` 灵坊全景 | **接线**：玄圃玉主页主场景 |

---

## 三、功能需求

### CR-46 结局页重制

**现状问题**：结局页固定用 `bg_ending.webp` 铺满，四结局无差别；结局名、正文、元数据直接压在图上，没有载体；排版是旧版 `.title-screen` + `.prologue-text`，与 v2.28 叙事卷轴语法脱节。

**四张插画的构图差异**（已逐张核图，这决定了版式方案）：

| 结局 | 画面 | 视觉重心 | 适合的留白区 |
|---|---|---|---|
| 洗冤 | 松林溪流、石桥、木筏 | 中部偏下 | 上方天空 |
| 建市 | 暮色河市、屋顶灯笼、人流 | 中右 | 左上远山 |
| 投魔 | 暗室祭案、红幔垂落、血色烛火 | 左侧 | 右侧暗部 |
| 飞升 | 云海仙山、悬阶、松树 | 中上 | 下部云海 |

**结论**：四图重心各不相同，**文字不能固定压在图上**。必须用一块居中的卷轴笺承载全部文字，插画只做氛围层。

**新版式**：

```
全幅结局插画（ending_<id>.webp，压暗 + 四周渐晕）
  └ 居中卷轴笺 .ending-scroll（上下铜轴 + 四角留白 + 宣纸底）
      ├ 「终 章」小字
      ├ 结局名（52px 深金）
      ├ 印鉴（右上角，92px，轻微旋转 -4°）
      ├ 金线分隔 + 菱形节点
      ├ 结局正文（15px / 行高 2.05，两端对齐）
      ├ 账目表（三行，虚线分隔，账页语汇）
      ├ [自由经营模式] [再走一遍]
      └ 自由经营说明
```

**印鉴对应**：

| 结局 | 印鉴 | 语义 |
|---|---|---|
| 洗冤 | `seal_xianmeng` | 仙盟听证翻案 |
| 建市 | `seal_lingfang` | 灵坊自印 |
| 投魔 | `seal_momen` | 魔门骨牌 |
| 飞升 | `seal_xianmeng` | 仙盟令牌 |
| 残账未清 | **无印鉴** | 失败态不盖章，视觉上「没落定」 |

**数据接线**：用 `endingImageById(state.ending)`（按 id 取图，未知 id 回退 wash），**不用** `endingImageByName`（按中文名匹配，而 state 存的是 id）。印鉴走 `sealName(id)` 映射函数，不硬编码文件名。

**必须保留的 DOM 契约**：`data-testid="free-roam"`、「再走一遍」按钮文本、结局名文本、「（失败收尾态 · 不计入四结局）」提示。

---

### CR-47 仙盟与魔门印章接线

| 印章 | 位置 | 层级 |
|---|---|---|
| `seal_xianmeng` | 仙盟听证行前确认窗右上 | `.modal-seal`，top: 132px（在场景切片之下） |
| `seal_momen` | 坊市「魔门债务」卡右上 | `.debt-seal`，52×52，opacity .52 |
| `seal_xianmeng` / `seal_momen` / `seal_lingfang` | 结局页卷轴右上 | `.ending-seal`，92×92 |
| `seal_lingfang` | 标题页 | 已有，不动 |

全部走 `sealName()` 映射函数。印鉴 `pointer-events: none`，不拦点击。

---

### CR-48 真宣纸纹底铺设

**现状**：`.paper-tex` 用的是纯 CSS 程序化渐变（四层 `repeating-linear-gradient` + `radial-gradient`），`tile_paper.png`（512×512 纸纤维纹）虽在库里但从未引用。

**改法**：真纸纹**独立成层**，不与程序化纹理混在一条 `background-image` 列表里：

| 层 | z-index | 内容 | 混色 | 透明度 |
|---|---|---|---|---|
| `.paper-tile` | 4 | 真纸纹（`tile_paper.png` 平铺 512×512） | multiply | .46 |
| `.paper-tex` | 5 | 程序化渐变纹理（v2.27 原样） | multiply | .42（略降，补偿叠加） |

真纸纹在内容**之下**，只乘在纸面底色上，给底色真实纤维感；程序化纹理仍在内容之上，保留 v2.27「纸纹覆字」的质感。

**实现约束（关键）**：
- Electron `file://` 下 CSS 绝对路径图片失效 → 真图必须由 `PaperPanel.tsx` 以 inline style 注入。
- **CSS 里的相对 `url()` 按「样式表地址」解析**（`dist/assets/index.css` + `./assets/final/...` → 多一层 `assets`，404）；
  **只有 inline style 的 `url()` 按「文档地址」解析**。
- 因此**绝不能通过 `var()` 把 url 塞进 CSS 规则的 `background-image` 列表**——var() 展开后的 url() 仍按样式表解析。
- 保留 `sanxiu_paper` 开关（两层都跟着开关）、`data-testid="paper-tex"`、`mix-blend-mode: multiply`。

---

### CR-49 灵坊全景接线

**全景图构图**（2016×864，21:9）：左侧 40% 是主殿 + 凉亭 + 层叠药圃 + 木桥溪流（视觉主体，暖色调）；右侧 60% 是远山云海（大量高亮留白）。

**接线**：
- `SCENE_MAP` 新增 `lingfang: 'panorama_lingfang.webp'`；
- `PAGE_SCENE.hub` 从 `'account_room'` 改为 `'lingfang'`；
- 账房内景 `bg_account_room.webp` 仍由 settings / disciples 使用，不受影响；
- `SceneBackdrop` 打 `data-pano="1"` 标记，`object-position: 22% center` 把左侧主殿推到画面中部偏左；
- 压暗度 `.46` → `.54`（全景比室内亮）；
- **玄圃玉这一页的纸面从 .90 调到 .84**（`data-scene='lingfang'`），让全景从纸下透出来——全景本身是淡雅山景，透出后不干扰文字，反而有「灵坊就在纸后」的纵深。

---

### CR-50 图片审计收口

`ending_*` 与 `seal_*` 此前因是模板前缀引用（`ending_${id}.webp` / `seal_${id}.png`）无法穷举，长期挂在 PENDING 白名单里。本轮给 `asset-audit.mjs` 的 `EXPAND` 表补上展开函数：

```js
'ending_': () => ['wash', 'market', 'demon', 'ascend'].map(e => `ending_${e}.webp`),
'seal_':   () => ['lingfang', 'xianmeng', 'momen'].map(s => `seal_${s}.png`),
```

并从 PENDING 白名单移除这 7 张 + `tile_paper.png`。

**结果**：在用图片 170 → **177**，零引用 **0**，PENDING 从 78 降到 71（剩余为 `act_*` 与 `portrait_npc_*` 等后续项）。

---

### CR-51 版本号同步

四处 + 三脚本全部 `2.28` → `2.29`（`version.json` / `package.json` / `initialState.json` / `state.ts` 的 `migrate()` / selfcheck / e2e / ui-audit）。脚本里 `v2.28：` 这类标签文本不受影响。

---

## 四、验收结果

| 检查 | 结果 |
|---|---|
| `npx tsc --noEmit` | ✅ 0 错误 |
| `node scripts/selfcheck.mjs` | ✅ **542 PASS / 0 FAIL**；图片审计通过（在用 177 / 零引用 0 / 规格合规 248 张） |
| `node scripts/e2e.cjs` | ✅ **138 PASS / 0 FAIL** |
| `AUDIT_PORT=9224 node scripts/ui-audit.mjs` | ✅ **108 项全过 / 0 失败**（视口 1920×1080） |
| `npm run build` | ✅ built |
| 打包产物冒烟 | ✅ 视口 1920×1080；结局插画 1920×1080 加载正常；魔门印鉴 512×512 加载正常；`file://` 下真纸纹 512×512 加载正常 |

**实拍核对**（`docs/v2.29_落地实拍/`，硬要求，断言查不出纸纹脏不脏这类问题）：

| 实拍 | 结论 |
|---|---|
| `01_玄圃玉_全景_纸纹` | 全景已换为山坳灵坊图并从纸下透出；左栏装裱、主区、书童三级按钮均正常；文字仍在卡片内清晰可读 |
| `02_结局_洗冤` / `建市` / `投魔` / `飞升` | 四图各出各的插画，印鉴对应正确，卷轴上下铜轴可见且固定在边缘 |
| `03_结局_残账未清` | 无印鉴（失败态不盖章），提示文案在位 |
| `04_打包产物_结局投魔` | 打包 exe 中插画与印鉴均正常加载 |

**实拍中修掉的三个问题**：

1. **结局页两侧露白** —— v2.28 把 `.app-shell.shell-bare` 的 `max-width: none` 覆盖成了 1840px，标题页与结局页在 1920 视口里各露 40px。v2.29 改回 `none`。
2. **结局名与账目表在米白纸面上发虚** —— `--gold` 与 `--ink-faint` 在纸面上对比不足。结局名改用深金 `#8a6420` + 白色底描边，「终章」与账目标签改用 `--ink-soft`。
3. **真纸纹 404** —— 见 CR-48 的实现约束，`var()` 注入导致路径多一层。

---

## 五、交付物清单

### 新增文件

```
src/styles/grammar-v229.css          结局页卷轴/印鉴/真纸纹/全景 + 满幅修正
docs/WorkBuddy交付_开发文档_流程验证版_v2.29.md
docs/WorkBuddy交付_需求文档_流程验证版_v2.29.md   本文档
docs/v2.29_落地实拍/                   7 张实拍证据
```

### 修改文件

```
src/components/EndingScreen.tsx      重做：插画 + 印鉴 + 卷轴笺 + 账目表
src/components/PaperPanel.tsx        拆出独立的真纸纹层
src/components/NewModals.tsx         听证窗盖仙盟印鉴
src/components/MarketPanel.tsx       魔门债务卡盖魔门印鉴
src/components/SceneBackdrop.tsx     全景标记与压暗度
src/components/App.tsx                PAGE_SCENE.hub 换全景 + app-shell 打 data-scene
src/engine/assetNames.ts             SCENE_MAP 新增 lingfang
src/styles/grammar-v229.css          新增
src/main.tsx                          引入 grammar-v229.css
scripts/asset-audit.mjs               EXPAND 补 ending_/seal_ + PENDING 收口
scripts/selfcheck.mjs                 新增第 13 节 v2.29 断言 21 条
scripts/e2e.cjs / ui-audit.mjs        版本号
version.json / package.json / initialState.json / state.ts   版本号四处
```

### 新增自检断言（v2.29，21 条）

覆盖：grammar-v229 引入、结局页用 `endingImageById`、印鉴走 `sealName`、`free-roam` 契约、失败态文案、卷轴样式与铜轴实现方式（断言「未使用 absolute+bottom 定位」）、四张结局插画在库、三枚印章在库、听证窗与债务卡盖印、PaperPanel 以 inline style 注入且未用 var()、真纸纹独立图层且保留 multiply、`tile_paper.png` 在库、SCENE_MAP 登记全景、hub 改用全景、SceneBackdrop 标记全景、版本号四处同步。

---

## 六、风险与已知限制

| 风险 | 说明 | 缓解 |
|---|---|---|
| 真纸纹在低分屏显脏 | 512px 图平铺 + multiply | 实拍核对通过；`.paper-tile` opacity .46，程序化层降 .42 补偿 |
| 玄圃玉纸面调薄后文字对比下降 | .90 → .84 | 实拍确认正文与表格仍在白色卡片内，不受影响 |
| 全景压暗不足抢文字 | 全景比室内亮 | 压暗 .54 + 纸面 .84 + 渐晕三层叠加，实拍确认可读 |
| 结局页溢出小屏 | 卷轴 880px 宽 + max-height | `min(880px, 86vw)` + `max-height: calc(100vh - 72px)` + 内层滚动 |
| `act_*` / `portrait_npc_*` 仍待接线 | 模板前缀无法穷举审计 | 保留在 PENDING 白名单，后续接线时一并收口 |

---

## 七、下一步（待确认后执行）

1. **`act_*` 五张幕间插画正式审计收口** —— ActIntro 已用，但前缀无法穷举，仍挂 PENDING
2. **`portrait_npc_*` 三张 NPC 立绘** —— 执事 / 魔门使者 / 助手少年，接线到 PortraitSlot
3. **`ui_*` 40 张图标** —— 资源条、品质、天气、导航图标，可替换现有 CSS 图标
4. **`contact_*` 16 张新客户头像** —— 待扩 CONTACT_IDS 为 20 条
5. **`component_*` 7 张阵材图** —— 待接 FormationGrid
6. **灵坊全景延伸** —— 可考虑用在标题页或结局页背景
