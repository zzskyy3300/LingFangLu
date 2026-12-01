# 《散修灵坊录》v2.28 需求文档 · 视觉语法层

> 工程：`D:\zs\WINproject\LinFangLu`
> 版本：v2.27 → **v2.28**
> 交付形态：Electron 桌面程序，无边框 1920×1080 固定窗口（F11 可临时切真全屏，Esc 退回）
> 回滚点：删掉 `src/main.tsx` 里 `tokens.css` / `grammar-v228.css` 两行 import，即整体回到 v2.27

---

## 一、本轮要解决的问题

用户在 v2.27 落地后提出的原话：

> 里面的榜文、交货、通知、书童右边的栏目、按钮，等等页面，感觉还是不太有高级感。

同时给出了**明确的参考方法论**——不模仿任何一家，而是从每家抽取一个最匹配灵坊录现状的手法，组合成自己的视觉语法：

| 参考对象 | 抽取的手法 | 用在灵坊录的哪里 |
|---|---|---|
| 光荣 | 材质细节的层次感 + 图案填充的装饰语言 + 和纸/绢帛的温润基调 | 面板的宣纸纹底、边框的纹样填充、章节分隔的金色细线、整体「温润的历史感」定调 |
| 原神 | 叙事性 UI 框架 + 明度层级原则 + 场景转场推镜 + 克制的留白 | 场景大图的明度压暗与留白、弹窗顶部的叙事切片、页面切换的推镜动效、大图定调不塞信息 |
| 鹰角 / Atlus | 极致的色彩统一与平面层级 | 全局设计 Token 与按钮/面板规范 |
| Supergiant | 材质化动效与清晰的两级字体系统 | 炼丹开炉的「重量感」反馈 |
| 香草社 | 用 UI 形态切换服务叙事节奏 | 经营页（高密度） vs. 剧情页（低干扰） |
| 开罗 / 星露谷 | 统一的材质纹理 + 即时清晰的反馈 | 面板纹理 Token 与资源飘字 |
| Moon Studios | 用色彩引导替代冗余 UI 元素 | 灵坊全景 / 驿路卷轴的沉浸式呈现 |

**核心判断**：用户要的不是「再加美术资源」，而是「建立一套被严格遵守的视觉规则」。
所以本轮的主产出是 **Token 层 + 语法层**，而不是零散的美化。

---

## 二、方案确认记录

本轮共出 8 份效果图，逐项确认后才动程序。最终确认结果：

| # | 主题 | 确认结论 |
|---|---|---|
| ① | 朱砂印泥钮的使用范围 | **A**：接令 / 交货 / 发货三处用印泥；另两档为漆木（默认）、纸片描边（ghost） |
| ② | 榜文墙页首 | **A**：左下叠字 + 渐隐融纸 |
| ③ | 势力三色 | **A**：宗门青 / 商会金 / 鬼市紫 |
| ④ | 通知条 | **A**：深墨底 + 朱砂印块 + 可关闭；形态为顶栏下方长条；设置页加「即时通知条」开关（默认开）；资源飘字 +N/−N 一并做 |
| ⑤ | 书童右栏 | **A**：立轴化（铜轴 / 玉环 / 笺纸 / 签条 / 簿行） |
| ⑥ | 通用弹窗 | **A**：叙事卷轴（场景切片 + 铜轴 + 四角回纹 + 金线 + 两级字重） |
| ⑦ | 途中急报 | **A**：驿路急票（驿路切片 + 朱印「急」+ 运单状态票 + 处置签带倾向色点） |
| ⑧ | 红色指示线 | **C 改造版**：**取消连线**，改为对应运单卡朱边 1.8 秒呼吸闪动；**不保留**弹窗底部「急报运单在此 →」文字 |
| ⑨ | 运输状态窗 | **A**：驿路行程牌（铜轴牌头 + 骑缝印号 + 驿道底图 + 状态四色），**进度用「驿道行旅」**：微缩驿道图 + 货物小像 + 细金线菱形节点 + 当前站朱点；**去掉方框与红色竖条** |
| ⑩ | 月度事件窗 | **A**：来报笺（按事件类型复用 4 张切片，选项改签条） |
| ⑪ | 信息确认窗 | **A**：账页 + 印鉴（虚线行改账表、状态改印鉴、确认键朱砂） |
| ⑫ | 默认全屏 | **A**：无边框 1920×1080 固定窗口（真全屏会跟随显示器原生分辨率，破坏 1840 栅格基准） |
| ⑬ | 按钮立体感 | **A**：漆木浮雕（顶缘高光 + 底缘暗面 + 3px 厚度 + 按下内陷） |
| ⑭ | 左侧菜单栏 | **A**：装裱立轴（铜轴 + 金线分组 + 当前项朱砂印点） |
| ⑮ | 书童按钮分级 | **A**：话题 4 个 + 引路 5 个常驻，其余收进「更多话题 ▾」「其他去处 ▾」 |
| ⑯ | 新增精细图片 | **全保留** 14 张；道路底图用**空路版**，三枚运输标记全保留 |

---

## 三、功能需求

### CR-33 设计 Token 层（`src/styles/tokens.css`）

**目的**：让色彩、间距、字号、动效、阴影全站只有一处来源，杜绝「同类元素长得不一样」。

**内容**：

| 类别 | 变量 |
|---|---|
| 材质 | `--silk` / `--silk-warm` / `--silk-deep` / `--silk-shade`、`--ink` / `--ink-soft` / `--ink-faint` |
| 金 | `--gold-leaf` / `--gold-pale` / `--gold-hair` / `--gold-hair-strong` |
| 朱 | `--seal` / `--seal-deep` |
| 青玉 | `--jade` / `--jade-deep` / `--jade-pale` |
| 兼容映射 | 旧名 `--paper` / `--paper-deep` / `--teal` / `--teal-dark` / `--gold` / `--red` / `--line` 映射到新值，`global.css` 零改动 |
| 明度层级 | `--lv-scene` → `--lv-float`（六级），原神手法 |
| 间距 | `--sp-1` … `--sp-7`（4 的倍数） |
| 两级字体 | `--fs-display:20` / `--fs-sub:17` / `--fs-body:15` / `--fs-note:13` / `--fs-micro:12`；`--fw-display:500` / `--fw-body:400` |
| 动效 | `--ease-out` / `--ease-material`（带过冲回弹）/ `--dur-fast` / `--dur-mid` / `--dur-slow` |
| 阴影 | `--sh-sheet` / `--sh-panel` / `--sh-card` / `--sh-float` / `--sh-press`（绢帛软塌：inset 高光 + 扩散投影） |

**密度分级**（香草社手法，由 `App.tsx` 在 `.app-shell` 上打 `data-density`）：

```css
.app-shell[data-density='dense'] { --pad-panel:14px; --pad-card:10px; --gap-stack:9px;  --lh-body:1.66; }
.app-shell[data-density='calm']  { --pad-panel:22px; --pad-card:16px; --gap-stack:16px; --lh-body:1.86; }
```

- `dense`（经营页）：hub / contract / alchemy / inventory / market / courier / codex / disciples
- `calm`（剧情页）：visitor / hearing / office / ending 等

**验收**：
- 字重全站只有 400 / 500 两级（自检断言正则校验）
- `global.css` 中所有旧变量名仍可用，无 undefined 引用
- 经营页与剧情页的 `--pad-panel` 实际取值不同

---

### CR-34 按钮三档规范（鹰角/Atlus + Supergiant 材质化）

**默认（漆木浮雕）**：

```css
button {
  --btn-face: linear-gradient(180deg, #3c625a, #204840);
  --btn-edge: rgba(176, 139, 62, .62);
  --btn-depth: #17332e;
  box-shadow: 0 1px 0 rgba(255,255,255,.16) inset,   /* 顶缘高光 */
              0 3px 0 var(--btn-depth),               /* 3px 厚度 */
              0 6px 12px rgba(20,26,24,.26);          /* 扩散投影 */
}
button:active { transform: translateY(3px); box-shadow: ... 0 0 0 var(--btn-depth) ...; }
```

**三档语义**：

| 档 | 类名 | 用途 | 视觉 |
|---|---|---|---|
| 漆木 | 默认 | 普通操作 | 深青绿渐变 + 金边 + 3px 厚度 |
| 纸片 | `.ghost` | 次要操作、返回 | 浅纸底 + 描边，无厚度 |
| 印泥 | `.seal` | **接令 / 交货 / 发货**（关键承诺动作） | 朱砂渐变 + 印泥边 |
| 警示 | `.danger` | 撤令、移除 | 深朱底 |

**规则**：朱砂档**只用于三个关键承诺动作**，稀缺才有分量。

**验收**：`button:active` 必须有 `translateY(3px)`，按下时厚度消失。

---

### CR-35 面板材质与章节金线（光荣）

- `.panel::before` 顶缘 1px 金线，inset 14px 起止。
- `.section-head::after` 延伸金色细线 + `.rule-gold` 菱形节点。
- `.app-shell.in-game::after` 四角回纹（`--corner-art` 变量注入 `ornament_corner.png`，opacity .30）。
- `.paper-tex` 宣纸纹底：`mix-blend-mode: multiply`（v2.27 断言保留）。

**验收**：`--corner-art` 必须在 `App.tsx` 注入；四角回纹只装饰、不拦截点击（`pointer-events: none`）。

---

### CR-36 场景推镜与弹窗叙事切片（原神）

**推镜**：新增 `.scene-frame` 包裹层，`key={page}` 强制换场景时重挂载：

```css
.scene-frame { animation: scenePush 1.1s var(--ease-out) 1; }
@keyframes scenePush { from { transform: scale(1.11); opacity: 0; } to { transform: scale(1); opacity: 1; } }
```

`SceneBackdrop` 的 `--scene-dim` 默认值由 `.34` 调向 `--scene-dim-default: .46`（明度压暗 + 留白）。

**弹窗切片**：`.modal[data-art]` 用 `--modal-art` 作背景图，顶部 104~124px 场景裁片 + 渐变融纸。

**关键实现约束**：切片**用 background-image 实现**，不用 `position:absolute` 的铜轴子元素——绝对定位元素在 `overflow:auto` 容器里会随内容滚动，导致轴线卡在内容中间（此坑已在效果图阶段用无头浏览器截图复核并规避）。

**验收**：`SceneBackdrop.tsx` 必须含 `.scene-frame`；`grammar-v228.css` 不得出现 `.modal::after` + `position:absolute` + `bottom:0` 的组合。

---

### CR-37 通知条与资源飘字（开罗/星露谷）

**通知条**：深墨底 + 朱砂「示」印方块 + 可关闭 ×，位于**常驻栏下方、游戏内容上方**（`.global-info-bar` 内部，`<NoticeBar>`）。

- 设置页新增「即时通知条」开关（pref key `sanxiu_notice`，默认开）。
- 关闭后不再出现，书童气泡仍照常播报。
- 组件：`src/components/NoticeBar.tsx`；`data-testid="notice-bar"` / `"notice-close"`。

**资源飘字**：顶栏四个资源（因果 / 香火 / 功德 / 业障）数值变化时浮出 `+18` / `−30`，1.2 秒后消失，不改任何数值。

**验收**：通知条关闭后再次触发同一文本需能重新出现（`hiddenFor` 按 text 记忆，不写 localStorage）。

---

### CR-38 榜文墙重构（光荣 + Moon 色彩引导）

- 页首：`.board-hero` 用 `bg_contract_wall.webp` 186px 章节画 + 左下叠字 + 渐隐融纸。
- 势力分区：`.board-group[data-faction]`，宗门青 / 商会金 / 鬼市紫；`.faction-chip` 显示势力名。
- 酬劳：`.reward-line` 放大为朱砂大号数字，成为卡片唯一焦点。
- 按钮：`接令` 改 `.seal` 印泥档。
- **保留不变**：`data-available-count={list.length}`、「下月再议」文案、按钮文本（selfcheck / ui-audit 断言依赖）。

---

### CR-39 交货页与发货页（光荣 + 鹰角）

- 访客交货按钮改 `.seal`；保留 `data-testid={`visitor-claim-${o.id}`}` 与 `disabled={!!blocker}`。
- 库存发货按钮改 `.small .seal`；保留 `.card-with-avatar` 内「撤令」结构。
- 访客卡改金边纸条（`.visitor-card`），立绘降为气氛层。

---

### CR-40 书童右栏立轴化与按钮两级（香草社 + 光荣）

**立轴化**：铜轴（上下）、头像玉环、气泡笺纸、话题改方角签条、坊内动态改值守簿行、字重只留 400/500。

**按钮两级**：

| 组 | 常驻 | 收进二级 |
|---|---|---|
| 话题 | 眼下要务 / 玄圃玉速览 / 榜文交期 / 炼丹提示 | 在途与药圃 / 救急与天衡 / 坊市风向 / 闲聊两句 |
| 引路 | 榜文墙 / 炼丹台 / 交货 / 药圃 / 玄圃玉 | 驿传 / 坊市 / 访客 |

- 两组各自独立开合，按钮文案 `更多话题 ▾` ↔ `收起话题 ▴`、`其他去处 ▾` ↔ `收起去处 ▴`。
- 展开用**内联纸条**（`.assistant-more-row`），不用浮层，避免遮住下方「坊内动态」。
- 折叠状态**不写 localStorage**，每次进游戏默认收起（避免测试与存档状态漂移）。

---

### CR-41 弹窗系统统一（六个弹窗）

| 弹窗 | 组件 | 语法 |
|---|---|---|
| 通用 | 所有 `.modal` | 叙事卷轴：场景切片 + 上下铜轴 + 四角回纹 + 金线 + 两级字重 |
| 途中急报 | `JourneyEventModal` | 驿路急票：驿路切片 + 朱印「急」+ 运单状态票 + 三个处置签带倾向色点 |
| 月度事件 | `EventModal` | 来报笺：按事件类型复用 4 张切片，选项改签条 |
| 信息确认 | `ArrivalModal` / `HearingConfirmModal` / `JourneyResultModal` | 账页 + 印鉴：虚线行改账表、状态改印鉴、确认键朱砂 |
| 账房 | `AuditModal` | `modal_audit` 切片 |
| 阶段推进 | `StageModal` | `modal_stage` 切片 |
| 开炉 | `AlchemyResultModal` | `modal_brew` 切片 + `.brew-heavy` 重量感动效 |

**保留不变**：所有 `data-testid`、选项点击链、`EventModal` 的 `handle()` 流程、`NewModals` 的 `onChoose` / `onConfirm` 契约。

**开炉重量感**（Supergiant）：

```css
.brew-heavy { animation: brewDrop .34s var(--ease-material) both, brewSettle .5s var(--ease-out) .3s both; }
@keyframes brewDrop { from { transform: translateY(-14px) scaleY(1.06); opacity: 0; } }
@keyframes brewSettle { from { transform: scale(1.03); } to { transform: scale(1); } }
```

---

### CR-42 取消红色指示线（用户明确要求）

**现状**：`.dock-line` 用朱红 #b8452f、2px、7/4 虚线、0.7 秒无限跑马灯，从弹窗连到左侧运单浮窗。问题不在颜色，在「像系统告警」。

**改成**：

- **整条 SVG 连线删除**（`ShipmentDock.tsx` 移除 `line` state、`useLayoutEffect` 定位逻辑、`.dock-line-svg` 渲染）。
- 对应运单卡朱边 **1.8 秒缓慢呼吸闪动**。
- **不保留**弹窗底部「急报运单在此 →」文字（用户明确要求去掉）。

**验收**：`ShipmentDock.tsx` 中不得再出现 `dock-line`、`dock-line-svg`、`dock-line-dot`。

---

### CR-43 运输状态窗：驿道行旅（Moon 色彩引导）

**运单卡**：铜轴牌头 + 竖排骑缝印号 + 驿道微缩图 + 朱砂旗标 + 状态四色（在途青 / 急报朱 / 失败墨 / 抵达金）。

**进度（用户明确要求去掉方框与红色竖条）**：

```
驿道微缩底图（AI 生成的精细空路驿道图）
+ 货物小像落在路上（圆形金边精细插画 26px）
+ 下方一条细金线串五枚菱形节点
+ 当前站朱砂点带柔光
```

**组件**：新建 `src/components/JourneyProgress.tsx`，浮窗与驿传页共用。

**移除**：原 `.faction-bar` 进度条（就是「方框 + 红色竖条」的来源）。

**资源**：

| 文件 | 用途 |
|---|---|
| `road_strip_empty.webp` | 空路版驿道底图（**采用**，标记压在路面上不与画中行人重复） |
| `road_strip_fine.webp` | 有行人版（备选） |
| `marker_paper.png` | 纸人信使标记 |
| `marker_hire.png` | 雇佣信使标记 |
| `marker_beast.png` | 灵兽商队标记 |

原 `transport_*.png` 三枚圆形金边插画仍在工程中继续使用（驿传页在途卡）。

**驿传页整页背景**改用 `scroll_road.webp`（21:9 驿路卷轴）。

---

### CR-44 全屏画布与左栏装裱

**Electron 窗口**（`electron/main.cjs`）：

```js
width: 1920, height: 1080,
minWidth: 1920, minHeight: 1080,
maxWidth: 1920, maxHeight: 1080,
frame: false, resizable: false, center: true,
```

- **不用 `fullscreen: true`**——那会跟着显示器原生分辨率走（4K 屏上 CSS 视口变 2560+），破坏 1840 栅格基准。
- `F11` 临时切真全屏（解除最大尺寸限制）；`Esc` 退回 1920×1080 无边框窗。

**栅格**：`.app-shell` max-width `1280` → `1840px`，`padding: 18px 28px 44px`。

**左栏装裱立轴**：

- `.nav-rail` 上下铜轴做在 `background-image` 上（**不是 absolute 元素**——左栏本身可滚动，绝对定位轴会跟着内容跑）。
- `.nav-group` 金线描边 + 极淡金底。
- `.nav-group-title` 金线下划线 + 字距 .14em。
- 当前项右侧朱砂菱形印点 + 柔光。

**保留不变**：`nav-group` 结构与按钮文本（selfcheck / ui-audit 均断言）。

---

### CR-45 新增 14 张精细图片

**AI 生成**（ComfyUI，v2.27 水墨工笔淡彩风格：青绿/赭金/黛蓝/朱砂 + 米白纸底）：

| 文件 | 尺寸 | 用途 |
|---|---|---|
| `modal_brew.webp` | 弹窗切片 | 开炉 |
| `modal_audit.webp` | 弹窗切片 | 账房 |
| `modal_stage.webp` | 弹窗切片 | 仙盟殿堂 |
| `modal_visitor.webp` | 弹窗切片 | 访客 |
| `panorama_lingfang.webp` | 21:9 超宽 | 灵坊全景 |
| `scroll_road.webp` | 21:9 超宽 | 驿路卷轴 |
| `road_strip_empty.webp` | 1024×256 | 驿道底图（空路版） |
| `road_strip_fine.webp` | 1024×256 | 驿道底图（有行人版） |
| `marker_paper.png` | 圆形金边 RGBA | 纸人信使 |
| `marker_hire.png` | 圆形金边 RGBA | 雇佣信使 |
| `marker_beast.png` | 圆形金边 RGBA | 灵兽商队 |

**代码绘制**（PIL，回纹这类精确线条 AI 容易断线，与既有朱印/纸纹同一套做法）：

| 文件 | 用途 |
|---|---|
| `ornament_corner.png` | 四角回纹角花 |
| `ornament_divider.png` | 云纹分隔 |
| `ornament_border.png` | 缠枝带 |

**安装位置**：`public/assets/final/` 与 `public/assets/placeholder/` **双目录**齐全（asset-audit 会校验零引用为零）。

**资源映射**：新建 `src/engine/newAssets.ts` 统一导出（`MODAL_ART` / `ROAD_STRIP` / `ROAD_STRIP_ALT` / `MARKER_IMG` / `PANORAMA` / `ORNAMENT`）。

---

## 四、版本号同步

四处 + 三脚本：

| 文件 | 变更 |
|---|---|
| `version.json` | `2.27` → `2.28` |
| `package.json` | `2.27` → `2.28` |
| `src/data/initialState.json` | `2.27` → `2.28` |
| `src/engine/state.ts` 的 `migrate()` | `next.version = '2.28'` |
| `scripts/selfcheck.mjs` | 全部 `'2.27'` 断言 → `'2.28'` |
| `scripts/e2e.cjs` | 同上 |
| `scripts/ui-audit.mjs` | `version: '2.28'` + 展示文案 |

---

## 五、新增自检断言（`scripts/selfcheck.mjs` 第 12 节，30 条）

覆盖：

1. Token 层与语法层均已在 `main.tsx` 引入
2. 字重只有 400 / 500 两级
3. 材质化回弹曲线与场景压暗度已定义
4. 经营/剧情两档密度变量已定义
5. 按钮有漆木/纸片/印泥三档且按下下沉 3px
6. 场景推镜转场已定义
7. 弹窗叙事切片 + 四角回纹（背景实现，无滚动位移隐患）
8. 通知条与资源飘字已定义
9. 榜文墙章节画与势力三色已定义
10. 红色指示线已删，运单卡呼吸 + 菱形节点已定义
11. 新增动效尊重 `prefers-reduced-motion`
12. App 已打密度标记与回纹角花
13. 通知条接在常驻栏下方，资源飘字已接线
14. 设置页有「即时通知条」开关
15. Electron 默认无边框 1920×1080，F11 可切真全屏
16. 外壳放宽到 1840 适配全屏
17. 榜文墙 hero / 势力签 / 酬劳焦点 / 朱砂接令已接线
18. 交货与发货已统一朱砂印泥钮
19. 书童按钮两级化已接线（4 话题 + 5 引路常驻）
20. 途中急报与确认窗已换叙事语法
21. 月度事件窗按题材复用四张切片
22. `ShipmentDock` 已彻底移除红色指示线
23. 驿道行旅进度组件已接线
24. 开炉结果有重量感动效
25. 14 张新图 final/placeholder 双目录齐全
26. 版本号四处同步

**同时更新 2 条旧断言**（原断言已不适用）：
- 浮窗行程轨道断言从 `dock_road.png` 改为 `road_strip_empty.webp`
- 运输图标断言从 `/final/transport_` 改为 `/final/marker_`

---

## 六、验收结果

| 检查 | 结果 |
|---|---|
| `npx tsc --noEmit` | ✅ 0 错误 |
| `node scripts/selfcheck.mjs` | ✅ **521 PASS / 0 FAIL**；图片审计通过（在用 170 / 零引用 0 / 规格合规 248 张） |
| `node scripts/e2e.cjs` | ✅ 全部通过 |
| `AUDIT_PORT=9224 node scripts/ui-audit.mjs` | ✅ **108 项全过 / 0 失败**（视口 1920×1080） |
| `npm run build` | ✅ built，无警告 |

**巡检中 3 条 `[warn] 未找到按钮: 返回 / 返回玄圃玉`** 为**既有项**，非本轮回归——`clickText` 的 `exact=true` 匹配不到带「← 」前缀的按钮文案（记忆坑位已记录）。断言本身走 `exact=false` 分支，不影响结果。

---

## 七、风险与已知限制

| 风险 | 说明 | 缓解 |
|---|---|---|
| 纹理在低分屏显脏 | `tile_paper` / 回纹在 1080p 下近看有颗粒 | 角花 opacity .30，背景图尺寸 34px；`mix-blend-mode: multiply` 压住对比 |
| 真全屏下栅格拉伸 | F11 后 CSS 视口可能 > 1920 | 默认不开真全屏；F11 为临时手段，Esc 一键退回 |
| 卷轴运单多时拥挤 | 21:9 背景 + 多张运单卡 | 驿传页背景已压暗，不抢信息 |
| 剧情页变长 | `calm` 密度行高 1.86 | 仅剧情页启用，经营页保持 `dense` |
| 剧情页 `calm` 与 `dense` 的密度差 | 部分页面归属需人工确认 | 当前按页面白名单划分，可后续调整 |

---

## 八、交付物清单

### 新增文件

```
src/styles/tokens.css              135 行  设计 Token 层
src/styles/grammar-v228.css        996 行  视觉语法层（14 节）
src/components/NoticeBar.tsx        23 行  深墨通知条
src/components/JourneyProgress.tsx  30 行  驿道行旅进度
src/engine/newAssets.ts             63 行  新资源映射
```

### 修改文件（28 个）

```
electron/main.cjs                   无边框 1920×1080 + F11/Esc
src/main.tsx                        引入两个新样式层
src/App.tsx                         密度标记 + 回纹注入 + 通知条接线
src/utils/prefs.ts                  新增 sanxiu_notice
src/components/SceneBackdrop.tsx    推镜包裹层
src/components/GlobalInfoBar.tsx    资源飘字 + 通知条挂载
src/components/SettingsPage.tsx     通知条开关
src/components/ContractBoard.tsx    榜文墙
src/components/VisitorPage.tsx      交货印泥
src/components/InventoryPanel.tsx   发货印泥
src/components/AssistantBoy.tsx     立轴化 + 两级按钮
src/components/WorkshopView.tsx     值守簿行
src/components/ShipmentDock.tsx     删指示线 + 驿道行旅
src/components/CourierPage.tsx      驿路卷轴背景
src/components/NewModals.tsx        六个弹窗语法
src/components/EventModal.tsx       来报笺
src/components/AuditModal.tsx       账房切片
src/components/StageModal.tsx       殿堂切片
src/components/AlchemyResultModal.tsx  开炉重量感
scripts/selfcheck.mjs               30 条新断言 + 2 条旧断言更新
scripts/e2e.cjs                     版本号
scripts/ui-audit.mjs                版本号 + 资源断言更新
version.json / package.json / initialState.json / state.ts   版本号四处
```

### 新增图片（14 张 × 2 目录）

```
public/assets/final/      与      public/assets/placeholder/
  modal_brew.webp              modal_audit.webp
  modal_stage.webp             modal_visitor.webp
  panorama_lingfang.webp       scroll_road.webp
  road_strip_empty.webp        road_strip_fine.webp
  marker_paper.png             marker_hire.png
  marker_beast.png
  ornament_corner.png          ornament_divider.png
  ornament_border.png
```

---

## 九、下一步（待确认后执行）

1. **结局页插画** `ending_*` —— 结局快照已有 `sanxiu_ending_<slot>` 存储，缺专属插画
2. **印章正式接线** `seal_xianmeng` / `seal_momen` —— 仙盟与魔门印记
3. **`tile_paper` 正式接线** —— 宣纸纹底目前只作 Token 声明，未大面积铺设
4. **灵坊全景 `panorama_lingfang`** —— 玄圃玉主场景背景（当前已生成未接线）

> 本文档为**需求文档**。开发文档与最终打包产物待需求确认后补齐。
