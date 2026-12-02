# 《散修灵坊录》v2.34 需求文档 —— 修改意见 15 四项整改（已确认版）

> 日期：2026-12-02
> 上一版：v2.33（开发完成并已交付 `release/LingFang_v2.33/LingFang_v2.33.exe`）
> 基线：`D:\zs\WINproject\LinFangLu`，`version.json = 2.33`
> 依据：`D:\zs\WINproject\需求文档\灵坊录-修改意见15.docx`（4 条意见 + 4 张配图，已逐条提取原文与配图）
> 施工图：`docs/WorkBuddy交付_需求文档_流程验证版_v2.33.md`、`docs/WorkBuddy交付_开发文档_流程验证版_v2.33.md`
> 状态：**已确认（2026-12-02）。** 用户已拍板 §八 全部 5 项：**第 3 项取备选 600×900，其余按默认**。下一步出开发文档，随后按 §五 分四批施工。
> 出图通道：**本地 ComfyUI + MiniMax H3 Image**（`E:\AI_Video`，工作流 `api_workflows/api_minimax_h3.json`，风格基线沿用 v2.28 的 `INK + MODAL_STYLE`）。
> 本版自带一份**版式效果对比图**：`docs/v2.34_弹窗切片版式对比.png`（A 全幅 / B 上半图+渐变 / D 线上现状 / C 修好路径但参数不动）

---

## 〇、意见原文逐条对照

| # | 意见原文 | 配图 | 我的判定 | 落在哪一条 |
|---|---|---|---|---|
| 1 | 每月的事件弹出的对话窗口，上面都是空白的，做一批跟事件相关的精细图作为背景，或者只是上一面一部分有图片，下面渐变空白。看看哪种效果好。 | 无（配图在下面那句） | **不是"没做图"，是图根本没加载出来**（见 §2.1 根因） | **V34-01** |
| 2 | 还有其他哪些对话窗口，看看有没有类似的？是不是也可以同上处理？比如下面这种窗口： | 炼丹结果窗（顶部整块空白） | 同一个根因，全站 **12 个**弹窗一起中招 | **V34-01** |
| 3 | 访客立绘分辨率太低，在大图显示时候比较模糊，根据实际大小重新生成适合大小的访客立绘 | 无 | 素材 96×120，被拉到 **200×400** 显示（3.3 倍）+ 叠了 `blur(1.2px)` | **V34-02** |
| 4 | 这个 × 按钮位置改为如下图所示： | 主界面右上角，红圈圈住行 4 的 ×，红箭头指向窗口右上角 | 位置要从"行 4 右端"挪到"窗口右上角" | **V34-03** |
| 5 | 这两张底图之前用的是没有人，只有道路的图，怎么现改成了有人的图了。 | 驿传页道路条 + 运单浮窗（都是 5 个行旅人物的精细版） | **v2.33 V33-03 换错了图**，要回撤成无人空路版 | **V34-04** |

> 意见 1 与意见 2 是**同一件事的两次追问**：用户先看到每月事件弹窗顶部空白，再追问"其他窗口是不是也这样"，并顺手贴了炼丹结果窗。答案是：**全站 12 个带顶部切片的弹窗，一个都没画出来**，因为病灶在公共路径上，不在某一个弹窗。
>
> 意见 5 是 v2.33 的**一次理解偏差**：V33-03 里我按"以前道路加标识的精细图片"选了 `road_strip_fine.webp`（带 5 个行旅人物），而用户指的"以前"是 v2.28~v2.32 的 `road_strip_empty.webp`（**没有人，只有石板路 + 里程碑**）。本版回撤。

---

## 一、本版定位

### 1.1 这批意见的性质

修改意见 15 是**纯呈现层返工**，不动任何玩法、数值、流程：

| 类型 | 条数 | 编号 | 特征 |
|---|---|---|---|
| **渲染缺陷（根因级）** | 1（覆盖 12 处） | V34-01 | 公共路径拼错，所有"顶部叙事切片"静默 404 |
| **素材精度返工** | 1 | V34-02 | 12 张访客立绘分辨率只有展示尺寸的 1/3 |
| **交互位置调整** | 1 | V34-03 | 关闭按钮从行 4 挪到窗口右上角 |
| **视觉回撤** | 1 | V34-04 | 道路底图从"有人"退回"无人" |

### 1.2 与 v2.33 的关系：一处误解 + 一处位置不对

| 本版意见 | 指向的 v2.33 实现 | 性质 |
|---|---|---|
| 意见 4（× 位置） | V33-10 把 × 放在**行 4 右端、仙盟听证左侧** | 位置定错，功能没错，只挪位置 |
| 意见 5（道路底图有人） | V33-03 把底图换成 `road_strip_fine.webp`（带 5 个行旅人物） | **理解偏差**，回撤到 `road_strip_empty.webp` |

> 这两条都**不动功能**：× 的三键确认窗（回到主界面 / 退出游戏 / 取消）行为保持 V33-10 原样；道路条上的 5 枚菱形节点、朱砂当前站、金边信使标记全部保留，只是换一张底图。

### 1.3 四项总览

| 编号 | 一句话需求 | 类型 | 主要落点 |
|---|---|---|---|
| **V34-01** | 弹窗顶部切片修根因 + 逐事件出图 + 版式定为"上半图 + 下方渐变" | 渲染缺陷 | `newAssets.ts` + `grammar-v228.css` + 19 张新图 |
| **V34-02** | 12 张访客立绘按展示尺寸重出，去掉兜底模糊 | 素材精度 | `visitor_01~12.png` + `theme-v227.css` |
| **V34-03** | × 关闭按钮挪到窗口右上角 | 交互位置 | `GlobalInfoBar.tsx` + CSS |
| **V34-04** | 两张道路底图恢复"无人空路"版 | 视觉回撤 | `newAssets.ts` + 回库 1 张图 |

---

## 二、需求正文（V34-01 ~ V34-04）

### 2.1 V34-01 · 弹窗顶部切片：修根因 + 逐事件出图 + 版式二选一

**意见原文**：每月的事件弹出的对话窗口，上面都是空白的，做一批跟事件相关的精细图作为背景，或者只是上一面一部分有图片，下面渐变空白。看看哪种效果好。／还有其他哪些对话窗口，看看有没有类似的？是不是也可以同上处理？

#### 现状（代码事实 + CDP 实测）

**这是本版最重要的一条：不是"没做图"，是图 100% 没加载。**

v2.28 起，弹窗顶部本来就有"叙事切片"设计（112px 高的场景图 + 融纸渐变），素材 `modal_brew / modal_audit / modal_stage / modal_visitor / scroll_road` 五张齐全（1440×810，171~241KB），代码里也正确挂在了 12 个弹窗上。

问题出在**图片地址的解析**上：

```ts
// src/engine/newAssets.ts:9-11
export function assetUrl(name: string) {
  return `${import.meta.env.BASE_URL}assets/final/${name}`;   // → './assets/final/modal_brew.webp'
}
// :25-27
export function modalArtVar(name: string) {
  return { '--modal-art': `url(${assetUrl(name)})` };          // 相对地址塞进 CSS 变量
}
```

而消费这个变量的 CSS 规则，在打包后住在 `dist/assets/index-*.css` 里：

```css
/* grammar-v228.css:295-333 */
.modal[data-art] { background-image: …, var(--modal-art); }
```

`url()` 写在**自定义属性**里、由**另一张样式表**里的规则取用时，Chrome 是按**那张样式表的所在目录**去解析相对地址的。于是实测（2026-12-02，打包版 v2.33 + CDP `Runtime.evaluate` 读 `getComputedStyle`）：

| 项 | 实测值 |
|---|---|
| `document.baseURI` | `file:///…/LingFang_v2.33/resources/app/dist/index.html` |
| `--modal-art` 变量值 | `url(./assets/final/modal_brew.webp)` |
| **实际解析出的地址** | `…/resources/app/dist/`**`assets/assets/`**`final/modal_brew.webp` ← **多了一层 `assets/`** |
| 该地址 | **404**（文件真实位置是 `dist/assets/final/modal_brew.webp`） |
| 同一张图用 `new Image()` 直接加载 `./assets/final/modal_brew.webp` | **OK，1440×810**（说明图没问题，是路径被二次拼接了） |

**同样的病灶还有第二处**（顺带一起中招，一起修）：

```ts
// src/App.tsx:322 —— 四角回纹
const cornerArt = Array.from({ length: 4 }, () => `url(${assetUrl(ORNAMENT_CORNER)})`).join(', ');
```

实测 `.app-shell.in-game::after` 的 `background-image` 同样解析成 `dist/assets/assets/final/ornament_corner.png` → 404。**也就是说 v2.28 以来的"装裱纸面四角回纹"也从来没显示过**。

> 只有这两处是"图地址走 CSS 变量"的写法。另外三处直接写 `style={{ backgroundImage: url(...) }}`（`CourierPage` 的驿路卷轴、`JourneyProgress` 的道路条、`PaperPanel` 的纸纹）解析基准是文档本身，**一直正常**——这也解释了为什么"背景纸有纹、道路条有图、只有弹窗顶上空白"。

**受影响范围（12 个弹窗，全部中招）**

| 组件 | 弹窗 | 现用切片 |
|---|---|---|
| `EventModal` | 每月事件 · 来报笺 | 按题材复用 4 张（`eventArt()` 正则判定） |
| `AlchemyResultModal` | 炼丹结果（用户配图就是这个） | `modal_brew` |
| `AuditModal` | 月末账期 | `modal_audit` |
| `RaidModal` | 天衡司上门 | `modal_stage` |
| `JourneyEventModal` | 途中急报 | `modal_stage` |
| `ArrivalModal` | 抵达结算 | `modal_stage`（`data-kind="confirm"`） |
| `KarmaReminderModal` | 业障提醒 | `modal_audit` |
| `HearingConfirmModal` | 仙盟听证确认 | `modal_stage` |
| `ShipmentModal` | 发货 / 运单 | `scroll_road` |
| `CloseConfirmModal` | 关闭确认（v2.33 新加） | `modal_stage` |
| `StageModal` | 阶段推进 | `modal_stage` |
| `StageModal`（访客） | 访客登场 | `modal_visitor` |

**第二个病灶：112px 把整幅画压扁了**

`.modal[data-art]` 的 `background-size: 100% 112px` 把 1440×810（宽高比 1.78）硬压进 660×112（宽高比 5.89），**横向拉伸 3.3 倍**，画里的主体只剩一条糊影；再叠上 68→112px 的融纸渐变，下半截又被盖掉。所以就算路径修好，按现在的参数也仍然是"白得发空"。

#### 需求

**① 修根因：图片地址必须是绝对地址（或不经 CSS 变量）**

- 首选：`assetUrl()` 返回**绝对地址** —— `new URL(`assets/final/${name}`, document.baseURI).href`。这样无论被谁消费、在哪张样式表里解析，结果都一样；
- 备选：`modalArtVar()` / `cornerArt` 不再走 CSS 变量，改成直接给元素写 `backgroundImage`（与 `JourneyProgress` 同一写法）；
- **两处都要修**：`--modal-art`（12 个弹窗）与 `--corner-art`（四角回纹）；
- 修完必须用 CDP 断言"解析出的地址里不出现 `assets/assets/`"（见 §4.3）。

**② 版式：定为「上半有图 + 下方渐变留白」，即变体 B**

对比图已出（`docs/v2.34_弹窗切片版式对比.png`，四个变体同一张事件图、同一段文案）：

| 变体 | 做法 | 观感 | 结论 |
|---|---|---|---|
| **A 全幅铺满** | 图 `cover` 铺满整个弹窗，正文压在图的下缘 | 气势足，但标题落在图上，对比度靠渐变硬压；长弹窗（炼丹明细 20+ 行）会被拉到很高，图被拉花 | **不做**（除非用户改口） |
| **B 上半图 + 渐变（推荐）** | 图占顶部 **176px**，`background-size: 100% auto`（**不压扁**，只露图的上半部），96→176px 渐隐到纸面；正文全部落在纯纸面上 | 图"在场"但不抢字，卷轴感保持；任意长度的弹窗都成立 | **本版采用** |
| C 修好路径、参数不动 | 112px 压扁整幅 | 一条糊影 | 否（这是现状参数） |
| D 线上现状 | 图 404 | 纯空白（= 用户截图） | 否（这是要修的） |

B 的具体参数：

| 项 | 值 |
|---|---|
| 顶部留白（padding-top） | **176px** |
| 图尺寸 | `background-size: 100% auto`，`background-position: center top` |
| 融纸渐变 | `0 → 96px` 透明，`146px` 处 72% 纸色，`176px` 处纯纸色 |
| 上铜轴 | 保留（1px 金线，`left top`） |
| 下铜轴 | 保留（1px 金线，`left bottom`） |
| 四角回纹 | 保留（修好路径后即恢复） |

**③ 逐事件出图：19 张（16 个月度事件 + 3 个途中事件）**

用户明确要"跟事件相关的精细图"，因此不再用"4 张切片按正则复用"的老办法，改为**逐事件一张**：

| 组 | 张数 | 事件 |
|---|---|---|
| 月度事件 | 16 | 天衡查账 / 信使被劫 / 灵仆被收买 / 魔门拉拢 / 散修盟求助 / 商队到访 / 心魔发作 / 坊官收税 / 师叔旧信 / 月蚀天晦余波 / 鬼市来客 / 天衡拦路 / 商队遇劫 / 天衡司上门 / 鬼市熟人 / 灵仆叛门 |
| 途中事件 | 3 | 路引稽查 / 山匪劫掠 / 天衡巡骑 |

> **备选方案（成本更低）**：只做 6 张题材图（官差稽查 / 山匪劫道 / 魔门鬼市 / 商队访客 / 旧信月蚀 / 驿道途中），按 `eventVisuals.json` 的 `color` 归类复用。是否采用见 §八 第 2 项，**默认走 19 张逐事件**。
>
> 现有 4 张通用切片（`modal_brew / modal_audit / modal_stage / modal_visitor`）**保留不动**，继续给炼丹 / 账期 / 阶段 / 听证 / 访客 / 抵达这些**非事件弹窗**用；`scroll_road` 继续给发货弹窗用。

**④ 出图规范（19 张统一）**

| 项 | 要求 |
|---|---|
| 尺寸 | 1440×810（与现有切片同规格），WebP，≤260KB |
| 构图 | **主体在上方 45% 内**，下方 55% 是干净留白/云雾，**不要**画满 | 
| 底部留白 | 必须能自然过渡到纸色 `#FBFAF5`，不得出现硬边、深色底 |
| 色调 | 与现有 `modal_brew` 一致的工笔淡彩；**不要**写实、不要高饱和 |
| 主体位置 | 居中偏左（标题在左，右侧留给画面主体呼吸） |
| 禁用元素 | 不出现文字、印章、边框、UI 元素 |

**⑤ 出图前先做 2 张样张**

- 先出 **天衡查账**（官差题材）与 **商队到访**（商队题材）两张，落到弹窗里实拍给用户看；
- 用户点头后再批量出剩下 17 张，避免 19 张集体返工。

#### 验收

- CDP 读取任一 `data-art` 弹窗的 `getComputedStyle().backgroundImage`，**地址中不含 `assets/assets/`**，且用 `new Image()` 加载该地址 `naturalWidth = 1440`；
- 12 个弹窗顶部**都**能看到切片（逐页截图核对，不再是纯空白）；
- 顶部切片**不被压扁**：渲染高度 176px，图片按原比例缩放（`background-size` 含 `auto`）；
- 16 个月度事件各显示自己的图（`eventArt()` 改为按 id 直查表，不再正则复用）；
- 四角回纹恢复显示（`.app-shell.in-game::after` 的地址同样不含 `assets/assets/`）。

---

### 2.2 V34-02 · 12 张访客立绘按展示尺寸重出

**意见原文**：访客立绘分辨率太低，在大图显示时候比较模糊，根据实际大小重新生成适合大小的访客立绘。

#### 现状（代码事实 + 实测）

`public/assets/final/visitor_01.png ~ visitor_12.png` 全部是 **96×120**，而展示位 `.portrait-slot` 是 **200×400**：

| 项 | 实测值（2026-12-02，打包版 v2.33 访客订单页 CDP） |
|---|---|
| 容器 `.portrait-slot` | 200 × 400 |
| `<img>` 原始尺寸 | **96 × 120** |
| `<img>` 渲染尺寸 | **200 × 400**（`object-fit: cover`，纵向被拉 3.33 倍、横向 2.08 倍） |
| 额外滤镜 | `filter: blur(1.2px)`（`.portrait-slot--fallback .portrait-img`） |
| 实拍 | `docs/v2.34_访客立绘放大实拍.png` |

模糊是**两个原因叠加**：分辨率不足 3 倍放大 + 又主动叠了 1.2px 高斯模糊。

> `blur(1.2px)` 的来历：v2.27 的立绘位有两档（900×1350 全身立绘 / 头像放大兜底），模糊是给"头像放大"兜底档用的，避免小头像放大后显得廉价。v2.33 V33-13 把三张 900×1350 全身立绘当死资源删了，`PortraitSlot` 从此**恒走兜底档**（`portrait-slot--fallback`），模糊就变成了"所有立绘一律模糊"。
>
> 对照：人脉立绘 `contact_01~20.png` 是 **192×240**，是访客的 2 倍，同一展示位下也偏软，但不在本次意见范围内，**本版不动**。

#### 需求

1. **重出 12 张访客立绘**，尺寸 **600×900**（2:3，展示位 200×400 的 **3 倍**；`object-fit: contain` 下渲染 200×300，上下留白由 mask 淡出吃掉）；**已确认取备选 600×900**（不是 2 倍的 400×600）；
2. **透明底 PNG**，人物半身到膝，头部占画幅 22%~26%，与现有 12 张**同一批人物的相貌特征保持一致**（同一个人，只是重画清晰版）；
3. **去掉兜底模糊**：`.portrait-slot--fallback .portrait-img` 的 `filter: blur(1.2px)` 与 `opacity: .8` 删除；
   - 若仍需"头像放大"兜底（`contactId` 无专属立绘时），把模糊收敛到**只作用于兜底分支**（新增 `.portrait-img--blur` 修饰类），不要污染正常立绘；
4. `object-fit` 由 `cover` 改为 `contain`，`object-position: bottom center`，避免裁掉头肩；
5. 12 张图的文件名、`visitorImageName()` 映射**一律不变**（不新增、不改名，asset-audit 白名单保持为空）；
6. 与 V33-05 的交叉淡入淡出**不冲突**：叠放模式（`portrait-img--stack`）继续生效，600ms 过渡不动。

#### 验收

- 访客订单页右栏立绘 `naturalWidth = 600`、`naturalHeight = 900`；
- 立绘无 `blur` 滤镜（`getComputedStyle(img).filter === 'none'`）；
- 悬停第 2/3 张访客卡，立绘 600ms 淡入淡出正常（V33-05 不回归）；
- 12 张图逐张目视：清晰、无白边、无锯齿、人物与旧版一致。

---

### 2.3 V34-03 · × 关闭按钮挪到窗口右上角

**意见原文**：这个 × 按钮位置改为如下图所示：（红圈圈住行 4 的 ×，红箭头指向窗口右上角）

#### 现状（代码事实）

```tsx
// GlobalInfoBar.tsx:120-127  —— v2.33 V33-10 放的位置
<div className="gib-strip" data-testid="gib-strip">
  <span className="muted">证据 {state.evidence.length}/3</span>
  <span className="muted">…阶段进度…</span>
  <button className="gib-close" style={{ marginLeft: 'auto' }} …>×</button>   {/* ← 行4 右端 */}
  <button className="small" data-testid="hearing-open">仙盟听证</button>
</div>
```

- 当前在**第 4 行右端、「仙盟听证」左侧**（实拍：`docs/v2.34_关闭按钮位置现状.png`）；
- 样式：26×24、金边方形、深底浅字（`.gib-close`，`grammar-v228.css:217`）；
- 窗口是 `frame: false`（`electron/main.cjs:115`）—— **没有系统标题栏，也就没有系统关闭按钮**，所以这个 × 事实上承担"窗口关闭"的角色，位置应当在窗口右上角。

#### 需求

1. 把 × 从**第 4 行**移到**第 1 行（`gib-row-1`）最右端**，即窗口右上角：
   - 距窗口上沿、右沿各 **10px** 内（贴合窗口圆角内侧，不压边）；
   - 与第 1 行的「天衡警戒 N/70」同一水平线，右对齐；
2. **尺寸与样式不变**：26×24、金边方形描边、深底浅字、hover 有金边（沿用 `.gib-close` 现有规则）；
3. `data-testid="gib-close"`、`title="关闭游戏"`、`aria-label="关闭游戏"` **一律不变**（巡检与 e2e 依赖）；
4. 点击行为**完全不变**：仍是 V33-10 的三键确认窗（回到主界面 / 退出游戏 / 取消，Esc 可关，两个动作都先存档）；
5. 不得遮挡第 1 行内容：窄窗口下若「天衡警戒」与 × 抢位，**优先保证 × 可见**（「天衡警戒」允许换行）；
6. `--gib-h`（顶栏实测高度，v2.30 CR-01 用于左/右栏 sticky 吸附）的测量逻辑**不得受影响**——× 用绝对定位或 flex 尾部，不得把行高撑大。

#### 验收

- 截图比对：× 位于窗口右上角，与窗口上/右边缘距离 ≤10px，与「天衡警戒」同一水平线；
- 行 4 不再有 ×，「仙盟听证」回到行 4 右端；
- 点击 × → 三键确认窗照旧弹出；「回到主界面」「退出游戏」均先存档；
- 顶栏高度 `--gib-h` 与 v2.33 一致（±2px），左栏/右栏 sticky 不漂移（巡检断言）。

---

### 2.4 V34-04 · 两张道路底图恢复"无人空路"版

**意见原文**：这两张底图之前用的是没有人，只有道路的图，怎么现改成了有人的图了。

#### 现状（代码事实）

v2.33 V33-03 把道路底图换成了"带行旅人物"的版本：

```ts
// src/engine/newAssets.ts:37-40
/** v2.33 V33-03：底图改为带行旅人物与里程碑的精细版 */
export const ROAD_STRIP = 'road_strip_fine.webp';   // ← 画里有 5 个行旅人物
export const LEGACY_ROAD = 'dock_road.png';
```

`ROAD_STRIP` 被 `JourneyProgress` 使用，而 `JourneyProgress` 有**两个挂载点**，正好对应用户说的"这两张底图"：

| 挂载点 | 位置 | 尺寸 |
|---|---|---|
| `CourierPage.tsx:88` | 驿传页 · 在途运单卡（大图） | 660×165 左右 |
| `ShipmentDock.tsx:81` | 运单浮窗（`compact`） | 320×80 左右 |

图片对照：

| 文件 | 画面 | 现状 |
|---|---|---|
| `road_strip_fine.webp`（1024×256） | 山道上 **5 个背行囊的行旅人物** + 里程碑 | **当前在用** |
| `road_strip_empty.webp`（1024×256） | **无人**，只有石板路、山石松树、一块里程碑 | v2.28~v2.32 在用；**v2.33 V33-13 当"死资源"删除**（commit `7c238eb`） |
| `dock_road.png`（1024×256） | 无人，青绿山景 + 石板路 + 多块里程碑（更早的一版） | 保留为 `LEGACY_ROAD` 兜底，**未被引用** |

#### 需求

1. **`ROAD_STRIP` 指回 `road_strip_empty.webp`**（无人空路版，即用户说的"以前"）；
2. 该文件从 git 历史 `2af79a6` 取回并入库 `public/assets/final/`（原文件就是 1024×256 WebP，无需重画、无需重新生成）；
3. **同时恢复 placeholder 双胞胎** `public/assets/placeholder/road_strip_empty.webp`（`asset-audit` 要求 final / placeholder 同名同规格）；
4. `LEGACY_ROAD`（`dock_road.png`）继续保留为兜底，但**不得**作为默认底图；
5. 道路条上的**其他元素全部不变**：5 枚菱形节点、当前站朱砂点、金边信使标记（`marker_*.png`）、暂停闪烁、关动效落位；
6. `road_strip_fine.webp` **不删**（保留在库，将来做"有人/无人"切换时可用），但**不得**再被 `ROAD_STRIP` 引用；
7. 修正 `newAssets.ts` 里"带行旅人物"的注释，避免下一个人又按注释选错图。

#### 验收

- `grep -r "road_strip" src` 结果为 `road_strip_empty.webp`（+ 注释里的 fine）；
- 驿传页在途运单卡与运单浮窗，底图上**看不到人物**（截图比对，与 v2.32 的 `docs/v2.19_运单浮窗道路图效果.png` 同款）；
- 信使标记、菱形节点、进度数字行位置与 v2.33 一致（只换图，不动布局）；
- `asset-audit` 通过：final / placeholder 两侧同名同规格，白名单仍为空。

---

## 三、素材需求清单

### 3.1 新出图（31 张，全部本地 MiniMax 生成）

**A. 事件切片 19 张（V34-01）**

| 文件名 | 内容 | 尺寸 |
|---|---|---|
| `modal_ev_audit.webp` | 天衡查账：官差在账房翻账册 | 1440×810 |
| `modal_ev_ambush.webp` | 信使被劫：山道翻倒的信篓、散落文书 | 1440×810 |
| `modal_ev_bribe_disciple.webp` | 灵仆被收买：廊下递出的一包香火 | 1440×810 |
| `modal_ev_magic_offer.webp` | 魔门拉拢：紫黑符箓与礼盒 | 1440×810 |
| `modal_ev_alliance_help.webp` | 散修盟求助：盟中散修立于门外 | 1440×810 |
| `modal_ev_caravan.webp` | 商队到访：驼队与货箱入院 | 1440×810 |
| `modal_ev_inner_demon.webp` | 心魔发作：镜中扭曲的影子 | 1440×810 |
| `modal_ev_tax.webp` | 坊官收税：税吏持册、铜钱 | 1440×810 |
| `modal_ev_old_letter.webp` | 师叔旧信：案上泛黄信笺与旧砚 | 1440×810 |
| `modal_ev_eclipse.webp` | 月蚀天晦：暗红月轮、蒙尘灵田 | 1440×810 |
| `modal_ev_ghost_client.webp` | 鬼市来客：鬼面客提灯 | 1440×810 |
| `modal_ev_road_audit.webp` | 天衡拦路：驿道上的执役与路障 | 1440×810 |
| `modal_ev_caravan_ambush.webp` | 商队遇劫：散落货箱与断绳 | 1440×810 |
| `modal_ev_raid.webp` | 天衡司上门：官差踏进坊门 | 1440×810 |
| `modal_ev_ghost_contact.webp` | 鬼市熟人：暗巷低语的两个身影 | 1440×810 |
| `modal_ev_betrayal.webp` | 灵仆叛门：空荡的仆房与半开的后门 | 1440×810 |
| `modal_jr_check.webp` | 路引稽查：驿道关卡验引 | 1440×810 |
| `modal_jr_bandit.webp` | 山匪劫掠：山道匪影 | 1440×810 |
| `modal_jr_patrol.webp` | 天衡巡骑：道上巡骑扬尘 | 1440×810 |

**B. 访客立绘 12 张（V34-02，已确认 600×900）**

| 文件名 | 内容 | 尺寸 |
|---|---|---|
| `visitor_01.png` ~ `visitor_12.png` | 现有 12 位访客的同人清晰版（半身至膝、透明底） | **600×900** |

### 3.2 回库素材（1 张，不重新生成）

| 文件名 | 来源 | 说明 |
|---|---|---|
| `road_strip_empty.webp` + placeholder 双胞胎 | git `2af79a6` | 无人空路版，1024×256，原样取回 |

### 3.3 素材规范

- **风格**：工笔淡彩 / 水墨，与现有 `modal_brew.webp`、`contact_01.png` 同一视觉语言；
- **构图（事件切片）**：主体在上 45%，下 55% 留白能融进纸色；不得画满、不得有硬边；
- **构图（访客立绘）**：半身至膝、人物居中、头部占画幅 22%~26%、四周留裁切余量；
- **透明底**：访客立绘必须 PNG 透明底，边缘无白边；事件切片为不透明 WebP；
- **一致性**：同一访客的新旧版本必须是"同一个人"（发型、服饰、配饰一致），只提升清晰度；
- **生成后逐张过校验**（同 v2.33 §3.2）：风格漂移、比例失真、出现文字印章的，一律重出。

### 3.4 交付位置

`public/assets/final/`（+ `public/assets/placeholder/` 同名双胞胎）；文件名统一登记到 `newAssets.ts` / `assetNames.ts`，**组件内不出现裸文件名**。

---

## 四、验收标准

### 4.1 逐条验收（4 条）

| 编号 | 验收点 | 判定方式 |
|---|---|---|
| **V34-01** | 12 个弹窗顶部都能看到切片；地址不含 `assets/assets/`；图不压扁（176px + `auto`）；16 个事件各用自己的图；四角回纹恢复 | CDP 断言 + 逐页截图 |
| **V34-02** | 访客立绘 **600×900**（已确认备选尺寸）、无 blur、`contain` 不裁头；12 张目视清晰 | CDP 断言 + 截图 |
| **V34-03** | × 在窗口右上角（距边 ≤10px）；行 4 不再有 ×；三键确认窗行为不变；`--gib-h` 不漂移 | 截图 + e2e |
| **V34-04** | `ROAD_STRIP = road_strip_empty.webp`；两处底图无人；节点与标记不变 | grep + 截图 |

### 4.2 全量回归红线（强制）

1. `tsc --noEmit` 无错误；
2. `npm run build` 通过；
3. `scripts/selfcheck.mjs` 全部 PASS（v2.33 基线 **709 PASS**，本版不得下降）；
4. `scripts/e2e.cjs` 全部 PASS（v2.33 基线 **151 PASS**，本版不得下降）；
5. `scripts/ui-audit.mjs` 0 个 `❌`（v2.33 原文写「163 项」，实测报告条目为 **142 条 0 失败**；本版按实测「只增不减」）；
6. `scripts/asset-audit.mjs`：在用素材 / 待接线 0 / 零引用 0 / 规格合规 100%；
7. 打包版 exe 冒烟：标题页读出 `V2.34` + 版权行，打包版 UI 巡检同样 0 失败；
8. **巡检环境纪律不变**：必须先确认 `document.visibilityState === 'visible'`（窗口不可见时 rAF 被停，产生假红）。

### 4.3 新增断言（4 条，把本版病灶变成门禁）

| # | 断言 | 实现 |
|---|---|---|
| 1 | **切片地址合法**：任一 `.modal[data-art]` 的 `getComputedStyle().backgroundImage` 中，不得出现 `assets/assets/`；且用 `new Image()` 加载该 url，`naturalWidth === 1440` | `ui-audit.mjs` 新增 |
| 2 | **切片不压扁**：`backgroundSize` 中切片层必须含 `auto` 或与图片等比（宽高比 ≈ 1.78），不得是 `100% 112px` 这类固定拉伸值 | `ui-audit.mjs` 新增 |
| 3 | **访客立绘分辨率**：`[data-testid=portrait-slot] img` 的 `naturalWidth >= 600` 且 `getComputedStyle().filter === 'none'` | `ui-audit.mjs` 新增 |
| 4 | **底图无人版**：`JourneyProgress` 的 `background-image` 必须包含 `road_strip_empty.webp`，不得包含 `road_strip_fine.webp` | `ui-audit.mjs` 新增 |

---

## 五、实施顺序

分四批，每批结束各跑一次自检 + e2e + 巡检，全绿再进下一批。

| 批次 | 内容 | 理由 |
|---|---|---|
| **第 1 批** | V34-01 的 ①（修 `assetUrl` 绝对地址 + 四角回纹）→ ②（版式改 176px + `auto`） | **先让图能显示出来**，否则后面出的图都验证不了。此批完成后弹窗立刻不再空白（先用现有 4 张切片顶着） |
| **第 2 批** | V34-01 的 ③④⑤（先出 2 张样张 → 用户确认 → 再出 17 张 → 接线 `eventArt` 查表） | 素材批量出图，风险在"风格不一致"，所以先样张后批量 |
| **第 3 批** | V34-02（12 张访客立绘重出 + 去 blur）→ V34-04（底图回库 + 指向改回） | 两条都是"换图"，互不耦合，可并行 |
| **第 4 批** | V34-03（× 挪位）→ 全量回归 → 打包 v2.34 | 位置调整动的是顶栏，最后做，避免前几批截图基线反复变 |

---

## 六、明确不做（真正的红线）

- **不改任何事件文案、选项、effects 与数值**：V34-01 只换背景图，`events.json` 一个字不动；
- **不改 V33-10 的三键确认窗行为**：V34-03 只挪位置，回到主界面 / 退出游戏 / 取消三个动作、存档语义、Esc 关闭全部原样；
- **不重画现有 4 张通用切片**（`modal_brew / modal_audit / modal_stage / modal_visitor`）与 `scroll_road`：它们本来是对的，只是没显示出来；继续服务非事件弹窗；
- **不改立绘位尺寸**：`.portrait-slot` 仍是 200×400，改的是图片精度，不是布局；
- **不动人脉立绘**（`contact_01~20.png`，192×240）：不在本次意见范围内；
- **不删 `road_strip_fine.webp`**：留库备用，只是不再被引用；
- **不做全幅版式 A**：除非用户在 §八 第 1 项改口；
- **不在界面新增解释性小字 / tooltip**（沿用 v2.33 统一口径）；
- **不改任何经济数值、`MAX_SHIPMENT_DAYS`、买家系统、`bootReady` 门闩**；
- **不引入新依赖**（图片处理仍用本地 Python/Electron 脚本，不引图形库）。

---

## 七、交付与版本

| 项 | 口径 |
|---|---|
| 版本号 | `2.33` → `2.34`（四处同步：`version.json` / `package.json` / `src/data/initialState.json` / `src/engine/state.ts`；标题页由 vite 读 version.json 自动显示 V2.34） |
| exe | `release/LingFang_v2.34/LingFang_v2.34.exe`（整目录含 `ffmpeg.dll`，不生成 zip） |
| Web 版 | `dist/` 同步重建 |
| git | 开发完成后单独一次提交（v2.33 已在 `7c238eb`） |
| 全绿门槛 | §4 全部 8 条红线 + 4 条新断言通过 |
| 素材 | 19 张事件切片 + 12 张访客立绘（全部本地 MiniMax 生成）+ 1 张 `road_strip_empty.webp`（git 回库） |

---

## 八、确认记录（2026-12-02 已拍板）

| # | 事项 | **用户裁定** | 备注 |
|---|---|---|---|
| **1** | 弹窗版式 | **B：上半 176px 图 + 下方渐变留白**（默认） | 对比图 `docs/v2.34_弹窗切片版式对比.png`；A 全幅不做 |
| **2** | 事件图数量 | **19 张逐事件**（默认，16 月度 + 3 途中） | 不做 6 张题材的省成本方案 |
| **3** | 访客立绘尺寸 | **600×900（备选）** | 展示位 200×400 的 3 倍；不是 400×600 |
| **4** | × 位置 | **第 1 行最右端**（窗口右上角内侧 10px，与「天衡警戒」同线）（默认） | 不做绝对贴边 |
| **5** | 道路底图 | **`road_strip_empty.webp`**（无人空路，默认） | 不用 `dock_road.png` |

> 用户原话（2026-12-02 16:03）：「E:\AI_Video 内的 ComfyUI 和 MiniMax 模型可以生成精细图。八、待确认（请拍板 5 项）第 3 项按备选 600×900，其他按默认。」
>
> 出图通道据此定为**本地 ComfyUI + MiniMax H3 Image**（不走外部 ImageGen），与 v2.28~v2.33 的素材生成链路完全一致，保证画风同源。
>
> 另一项**未拍板、按默认不做**：人脉立绘（`contact_01~20.png`，192×240）是否同步提到 600×900 —— 意见里没提，本版不动。

## 附录 A：编号对照表

| 本版 | 修改意见 15 原文（摘） | 主题 | 类型 |
|---|---|---|---|
| V34-01 | 每月的事件弹出的对话窗口，上面都是空白的…还有其他哪些对话窗口 | 弹窗切片渲染修复 + 逐事件出图 | 渲染缺陷 |
| V34-02 | 访客立绘分辨率太低…重新生成适合大小的访客立绘 | 访客立绘重出 | 素材精度 |
| V34-03 | 这个 × 按钮位置改为如下图所示 | × 挪到窗口右上角 | 交互位置 |
| V34-04 | 这两张底图之前用的是没有人，只有道路的图 | 道路底图回撤无人版 | 视觉回撤 |

> 意见 1 与意见 2 在 docx 里都是编号「1」（原文两条并列），本表按语义拆为"每月事件窗"与"其他窗口"两部分，合并落在 V34-01。

## 附录 B：本版引用的一手材料与实测数据

1. `D:\zs\WINproject\需求文档\灵坊录-修改意见15.docx` —— 4 条意见 + 4 张配图（image1 = 炼丹结果窗示例；image2 = 主界面 × 位置；image3/image4 = 两张有人底图）。
2. **CDP 实测（2026-12-02，打包版 `release/LingFang_v2.33/LingFang_v2.33.exe` + `--remote-debugging-port=9224`）**：
   - `document.baseURI = file:///…/resources/app/dist/index.html`；
   - `--modal-art` 变量值 `url(./assets/final/modal_brew.webp)`，解析结果 `…/dist/assets/assets/final/modal_brew.webp`（**多一层 `assets/`，404**）；
   - 同一张图用 `new Image()` 直接加载 `./assets/final/modal_brew.webp` → **OK，1440×810**；
   - `.app-shell.in-game::after` 的 `background-image` 解析为 `…/dist/assets/assets/final/ornament_corner.png`（**四角回纹同样 404**）；
   - 访客页 `[data-testid=portrait-slot]`：容器 200×400，`<img>` natural **96×120**、rendered **200×400**、`filter: blur(1.2px)`；
   - 打包版资源确认：`resources/app/dist/assets/final/modal_brew.webp` **存在**（不是缺文件，是路径被二次拼接）。
3. **代码事实（2026-12-02 实核）**：
   - `newAssets.ts:9-11` `assetUrl` 返回相对地址；`:25-27` `modalArtVar` 塞进 `--modal-art`；`:37-40` `ROAD_STRIP = 'road_strip_fine.webp'`；
   - `grammar-v228.css:295-333` `.modal[data-art]` 的 `background-size: 100% 112px`（压扁）；
   - `App.tsx:322` `cornerArt` 四份 `url()`；`:409` 挂到 `.app-shell` 的 `--corner-art`；
   - `theme-v227.css:310-353` `.portrait-slot` 200×400、`.portrait-slot--fallback .portrait-img { filter: blur(1.2px); opacity: .8; object-fit: cover }`；
   - `GlobalInfoBar.tsx:120-127` × 在 `gib-strip`（行 4）；`grammar-v228.css:217` `.gib-close` 26×24；
   - `electron/main.cjs:115` `frame: false`（无系统标题栏）；
   - `JourneyProgress.tsx:28` 用 `ROAD_STRIP`；挂载点 `CourierPage.tsx:88`（大图）与 `ShipmentDock.tsx:81`（compact）；
   - `road_strip_empty.webp` 在 `7c238eb`（V33-13 死资源清理）中被删除，可从 `2af79a6` 取回（1024×256，无人空路）；
   - 事件清单：`events.json` 16 个月度事件 + `journeyEvents.json` 3 个途中事件。
4. **版式对比样张**：`docs/v2.34_弹窗切片版式对比.png`（A/B/D/C 四变体，同一张 `modal_stage.webp`、同一段文案，660px 实宽渲染）。
