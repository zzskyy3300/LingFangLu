# 《散修灵坊录》v2.34 开发文档 —— 修改意见 15 四项整改（落地施工图）

> 日期：2026-12-02
> 需求文档：`docs/WorkBuddy交付_需求文档_流程验证版_v2.34.md`（**已确认版**，§八 5 项已拍板）
> 基线：`D:\zs\WINproject\LinFangLu`，`version.json 2.33 → 2.34`
> 依据：`D:\zs\WINproject\需求文档\灵坊录-修改意见15.docx`
> 出图通道：本地 ComfyUI 0.46.0 + MiniMax H3 Image（`E:\AI_Video`），工作流 `api_workflows/api_minimax_h3.json` / `api_minimax_edit_raw.json`
> 状态：施工中（批次 0~4 按 §五 顺序执行，每批跑一次自检 + e2e + 巡检）

---

## 〇、本文怎么用

1. **先看 §一 的文件改动总览**：8 个代码文件 + 32 个素材文件 + 1 个脚本，没有第 9 个。
2. **按 §五 的批次顺序施工**：批 0（素材）→ 批 1（根因 + 版式）→ 批 2（访客立绘）→ 批 3（底图）→ 批 4（× 位置 + 收口）。
3. **每条改动后面都跟着"为什么"**：v2.33 的教训是"改对了对象、改错了根因"（V33-10 的 × 位置），所以本版每条都写清病灶位置与实测证据。
4. **断言优先于目视**：本版新增 4 条巡检断言（§七.3），把这次的病灶变成门禁——下次谁再写相对地址进 CSS 变量，巡检立刻红。

---

## 一、文件改动总览（按 V34 编号）

### 1.1 代码（8 个）

| # | 文件 | 改动 | 归属 |
|---|---|---|---|
| 1 | `src/engine/newAssets.ts` | `assetUrl()` 改绝对地址；`ROAD_STRIP` 改 `road_strip_empty.webp`；新增 `EVENT_ART` 19 条映射，`eventArt()` 改为先查表后正则 | V34-01 / V34-04 |
| 2 | `src/styles/grammar-v228.css` | `.modal[data-art]` 切片 112px→**176px** + `background-size: 100% auto`；融纸层 `100% 176px`→**`100% 100%`**（否则切片从 176px 以下漏出压字）；`.gib-close` 改为窗口右上角绝对定位并自带幽灵钮样式；`.gib-row-1` 右侧留 44px | V34-01 / V34-03 |
| 3 | `src/styles/grammar-v229.css` | `.modal-seal` 的 `top: 132px → 184px`（切片加高后印鉴不能压图） | V34-01 |
| 4 | `src/styles/theme-v227.css` | `.portrait-slot--fallback .portrait-img` 去掉 `blur/opacity`、`cover→contain`；新增 `.portrait-slot--soft` 承接原模糊 | V34-02 |
| 5 | `src/components/PortraitSlot.tsx` | 新增 `soft` 判定：只有"拿人脉头像放大"才加 `--soft` | V34-02 |
| 6 | `src/components/GlobalInfoBar.tsx` | × 从 `gib-strip`（行 4）移到 `gib-row-1`（行 1）末尾 | V34-03 |
| 7 | `version.json` / `package.json` / `src/data/initialState.json` / `src/engine/state.ts` | 2.33 → **2.34**（四处同步） | 收口 |
| 8 | `scripts/gen_v234_placeholder_assets.py` | 新增：为 19 张事件切片补 placeholder 副本 + 12 张 600×900 访客占位 | 素材 |

### 1.2 素材（31 张新图 + 1 张回库）

| 组 | 文件 | 规格 | 数量 |
|---|---|---|---|
| 事件切片 | `public/assets/final/modal_ev_*.webp`（16）+ `modal_jr_*.webp`（3） | 1440×810 WebP q90 | 19 |
| 访客立绘 | `public/assets/final/visitor_01~12.png` | **600×900 RGBA** | 12 |
| 道路底图 | `public/assets/final/road_strip_empty.webp` | 1024×256 WebP（git `2af79a6` 原样取回） | 1 |
| 占位双胞胎 | `public/assets/placeholder/` 同名 | 见 §2.4 | 31 |

> `road_strip_fine.webp` **保留不删**（需求 §2.4 第 6 条），只是不再被 `ROAD_STRIP` 引用。

---

## 二、批次 0 · 素材先行（V34-01 ③ / V34-02）

### 2.1 生成脚本

| 文件 | 作用 |
|---|---|
| `E:\AI_Video\_work\linfang_prompts_v234.py` | 19 条事件提示词 + 访客 edit 指令 |
| `E:\AI_Video\_work\linfang_gen_v234.py` | 提交/等待/裁切/压缩/入库（`--group event|visitor`、`--only`、`--install`） |

**风格基线完全复用 v2.28**：`from linfang_prompts_v228 import INK, MODAL_STYLE`。这是本版素材能与 `modal_brew / modal_stage` 同画风的关键——**不要**另起一套风格词。

### 2.2 参数（与 v2.28 逐项对齐）

| 项 | 事件切片 | 访客立绘 |
|---|---|---|
| 模型 | MiniMax H3 Image（t2i） | MiniMax H3 Image（**edit**，以旧图为参考） |
| 工作流 | `api_minimax_h3.json` | `api_minimax_edit_raw.json` |
| aspect | `16:9 (Widescreen)` | `2:3 (Portrait Photo)` |
| megapixels / multiple | 2.1 / 32 | 4 / 32（edit 工作流内部按 4MP 放大输入） |
| steps | 默认（6） | 8 |
| seed | 3401~3416（月度）、3421~3423（途中） | 3501~3512 |
| 后处理 | `fit_center → 1440×810`，WebP q90 | `fit_center → 600×900`，PNG |
| 实测耗时 | 15~25 s/张 | 待测 |

### 2.3 提示词结构（三条硬约束）

1. **构图**：`MODAL_STYLE` 已写死「主体集中在上半幅、下三分之一化进淡雾」——这正是需求 §2.1 ② 变体 B 要的构图，图与版式是配套的，不要改其中一半；
2. **纸面留白**（v2.34 新增 `BLANK_PAPER`）：中式场景里「榜文 / 账册 / 信笺 / 旗幡」几乎必然被画上假字与红印，`INK` 里的 `no text` 压不住，必须再补一段**针对纸面物件**的强负面；
3. **负面清单**：`no text / no characters / no calligraphy / no red seal / no watermark / no border / no frame`。

### 2.4 一致性校验（不合格必须重出）

| 检查项 | 判定 | 处置 |
|---|---|---|
| 出现可辨认文字 / 红印 / 水印 | 放大到 2 倍仍能看出笔画即算 | **重出**（v2.33 的老规矩） |
| 主体跑到下半幅 | 主体重心在画幅中线以下 | 重出或改构图词 |
| 画面被画满、下方无留白 | 底部 30% 无干净纸面 | 重出 |
| 风格漂移（写实 / 高饱和 / 三维感） | 与 `modal_brew` 并排比对 | 重出 |
| 人物畸形（多指、断肢、脸崩） | 目视 | 重出 |
| 尺寸/体积 | 1440×810，≤280KB | 超了就降 q |

> **placeholder 双胞胎**：`scripts/gen_v234_placeholder_assets.py`
> - 事件切片：placeholder = final 同名副本（与既有 `modal_brew` 的做法一致，满幅不透明 WebP 没有"透明剪影"语义）；
> - 访客立绘：placeholder = 600×900 RGBA 淡色剪影（沿用旧 96×120 占位同一视觉语言）。
> `asset-audit` 要求两侧**文件名集合完全一致**，少一张就红。

### 2.5 入库

`python linfang_gen_v234.py --group event --install` → 直接覆盖 `public/assets/final/`。
入库后必须跑 `npm run audit:assets`，白名单（`PENDING`）保持为空。

---

## 三、批次 1 · 根因修复 + 版式（V34-01 ① ②）

### 3.1 根因：`assetUrl()` 的相对地址被样式表目录二次拼接

**病灶**（v2.28 起，全站 12 个弹窗 + 四角回纹）：

```ts
// 改前
export function assetUrl(name: string) {
  return `${import.meta.env.BASE_URL}assets/final/${name}`;   // './assets/final/x.webp'
}
```

相对地址塞进 CSS 自定义属性（`--modal-art` / `--corner-art`）后，由 `dist/assets/index-*.css` 里的规则消费，
Chrome 按**那张样式表所在目录**解析 → `dist/assets/` + `assets/final/x.webp` = `dist/assets/assets/final/x.webp` → **404**。

**实测证据**（打包版 v2.33 + CDP，见需求文档附录 B）：

| 项 | 值 |
|---|---|
| `--modal-art` | `url(./assets/final/modal_brew.webp)` |
| 解析结果 | `…/dist/assets/**assets/**final/modal_brew.webp` → 404 |
| 同一地址 `new Image()` | OK，1440×810 |
| `.app-shell.in-game::after` | 同样 `assets/assets/` → 四角回纹也 404 |

**修法**：返回**绝对地址**。绝对地址对"写进 style 的 backgroundImage"同样安全，所以不用分两套。

```ts
export function assetUrl(name: string): string {
  const rel = `${import.meta.env.BASE_URL}assets/final/${name}`;
  const base = typeof document !== 'undefined' ? document.baseURI : undefined;
  try {
    return base ? new URL(rel, base).href : rel;   // 非浏览器环境退回相对路径
  } catch {
    return rel;
  }
}
```

> **为什么不用"改成直接写 backgroundImage"的备选方案**：`--corner-art` 要一次挂 4 张（四角各一份），
> 用 CSS 变量 + `background-position` 分配是当前唯一干净的写法；改成 inline `backgroundImage` 会丢掉
> `background-size/position` 的 8 层对齐。所以统一从**地址**这一层解决，两个消费点同时受益。

### 3.2 版式：112px 压扁 → 176px 按比例露上半幅

**病灶**：`background-size: 100% 112px` 把 1440×810（比例 1.78）压进 660×112（比例 5.89），横向拉伸 3.3 倍。
就算路径修好，主体也只剩一条糊影（对比图变体 C 就是修好路径后的样子）。

**改法**（`grammar-v228.css` `.modal[data-art]`）：

| 项 | 改前 | 改后 |
|---|---|---|
| `padding-top` | 124px | **176px** |
| 切片 `background-size` | `100% 112px` | **`100% auto`**（660 宽 → 371 高，按原比例，只露顶部 176px ≈ 上半幅） |
| 融纸渐变 | 68/100/112px | **96 / 146 / 172 / 176px**（0% → 10% → 72% → 97% → 100% 纸色） |
| 印鉴 `top` | 132px | **184px**（`grammar-v229.css` `.modal-seal` + `grammar-v228.css` `.modal.seal-stamped::after`） |

> 印鉴那两处是**连带改动**：印鉴原本压在切片下沿（112px 之下），切片加到 176px 后必须一起下移，
> 否则印鉴正好盖在画面上——v2.29 的注释写着"避免压图"，本版要守住这条。

#### 3.2.1 复验中发现的第二个坑：切片从 176px 以下"漏"出来

改成 `100% auto` 后，切片实际渲染高度是 **660 ÷ 1440 × 810 ≈ 371px**，比 176px 的留白高出近 200px。
而背景层**只在自身 `background-size` 的盒子里绘制**：融纸渐变当时写的是 `100% 176px`，
176px 以下那一层根本没有像素，于是切片从 176px 一路露到 371px，**压在标题和正文背后**
（截图可见"已入货卷"几个字底下是炼丹炉的烟）。

这类问题只有截图能看见，computed style 一切正常，所以顺手把断言也加严了：

| 项 | 改前 | 改后 |
|---|---|---|
| 融纸层 `background-size` | `100% 176px` | **`100% 100%`**（铺满 padding-box；px 停靠点是绝对值，176px 以下仍是纯纸色） |
| `ui-audit` 断言 | 只看切片层 | **同时要求融纸层不带固定 px**（带 px 就一定会漏） |

> 教训：给多层背景写 `background-size` 时，"尺寸"和"绘制盒"是同一件事。想让上层遮住下层，
> 上层必须真的铺到那里——不能只靠"渐变最后一站是纯色"。

### 3.3 逐事件接线（`eventArt()` 先查表）

```ts
export const EVENT_ART: Record<string, string> = { ev_audit: 'modal_ev_audit.webp', … };  // 19 条

export function eventArt(eventId: string): string {
  const exact = EVENT_ART[eventId];
  if (exact) return exact;
  // 兜底：未登记的新事件仍按题材归到 4 张通用切片，不露空槽
  if (/raid|official|hear|tian|law|tax|inspect/i.test(eventId)) return MODAL_ART.stage;
  …
}
```

- 16 个月度事件 id 来自 `src/data/events.json`；3 个途中事件 id 来自 `src/data/journeyEvents.json`（`ev_check / ev_bandit / ev_patrol`）；
- **`MODAL_ART` 四张通用切片保留**：炼丹结果 / 月末账期 / 阶段推进 / 访客 / 听证 / 抵达 / 发货 / 关闭确认仍在用；
- 兜底分支保留正则：将来新加事件不会因为没登记而露出空槽。

---

## 四、批次 2 / 3 · 访客立绘与道路底图

### 4.1 V34-02 · 访客立绘 600×900 + 去掉一刀切模糊

**病灶有两层，只改一层等于没改**：

| 层 | 现状 | 处置 |
|---|---|---|
| 素材 | `visitor_01~12.png` 96×120，展示位 200×400 → 纵向拉 3.33 倍 | 重出 **600×900**（3 倍） |
| 样式 | `.portrait-slot--fallback .portrait-img { filter: blur(1.2px); opacity: .8; object-fit: cover }` | 去掉 blur/opacity，`cover → contain` |

> **为什么样式也要动**：`blur(1.2px)` 是 v2.27 给"头像放大"兜底档准备的；v2.33 V33-13 删掉全身立绘后
> `PortraitSlot` 恒走 `--fallback`，模糊就变成"所有立绘一律模糊"。只换素材不拆这条规则，600×900 的图照样被糊。

**改法**：

```tsx
// PortraitSlot.tsx
const soft = !stack && !imageName && !!contactId;   // 只有"拿人脉头像放大"才柔化
className={`portrait-slot portrait-slot--fallback${soft ? ' portrait-slot--soft' : ''}…`}
```

```css
/* theme-v227.css */
.portrait-slot--fallback .portrait-img { object-fit: contain; object-position: bottom center; }
.portrait-slot--soft .portrait-img { filter: blur(1.2px); opacity: .8; object-fit: cover; }
```

- `contain` + `bottom center`：600×900（2:3）在 200×400（1:2）容器里按高缩放 → 渲染 267×400，**不裁头肩**；
- 底部由既有 `mask-image` 淡出（58%→99%），不会出现硬边；
- V33-05 的叠放模式（`portrait-img--stack`）与 600ms 过渡**完全不动**。

### 4.2 V34-04 · 道路底图回撤无人版

```ts
// newAssets.ts
export const ROAD_STRIP = 'road_strip_empty.webp';   // 改前：road_strip_fine.webp
export const LEGACY_ROAD = 'dock_road.png';          // 兜底不变
```

- 文件从 git `2af79a6` 取回：`git show 2af79a6:public/assets/final/road_strip_empty.webp > public/assets/final/road_strip_empty.webp`，placeholder 同样取回；
- `JourneyProgress` 有**两个挂载点**（`CourierPage.tsx:88` 大图、`ShipmentDock.tsx:81` compact），改一个常量两处同时生效；
- 节点、朱砂当前站、金边标记、暂停闪烁、关动效落位**一律不动**（只换图，不动布局）。

---

## 五、批次 4 · × 关闭按钮挪位（V34-03）+ 收口

### 5.1 位置：行 4 右端 → 窗口右上角

**改法**（`GlobalInfoBar.tsx`）：按钮从 `gib-strip` 移到 `gib-row-1` 末尾，`data-testid / title / aria-label / onClick` 全不变。

```css
/* grammar-v228.css */
.gib-close {
  position: absolute; top: 10px; right: 10px; z-index: 3;
  width: 26px; height: 24px; …          /* 尺寸不变 */
  border: 1px solid rgba(176, 139, 62, .46); border-radius: 2px;
  --btn-face: transparent; …            /* 自带一份深底幽灵钮样式 */
}
.app-shell.in-game .gib-row-1 { padding-right: 44px; }   /* 窄窗口下天衡警戒换行，不被压住 */
```

> **两个容易踩的点**：
> 1. 按钮离开 `.gib-strip` 后，v2.33 的 `.app-shell.in-game .gib-strip button` 幽灵钮规则**不再命中它**，
>    必须自带样式，否则会退化成默认立体按钮（浅底黑字，压在深色顶栏上看不清）；
> 2. 绝对定位**不参与行内布局** → 顶栏高度 `--gib-h`（v2.30 CR-01，左/右栏 sticky 靠它吸附）不受影响。
>    这是刻意选的：改成 flex 尾部会撑高行 1，左栏吸附会整体下移 2~4px。

### 5.2 收口

| 项 | 动作 |
|---|---|
| 版本号 | `npm run bump`（2.33→2.34）+ 手动同步 `package.json` / `initialState.json` / `state.ts` |
| 构建 | `npm run build`（tsc 干净 + vite 144 modules） |
| 打包 | `npm run package` → `release/LingFang_v2.34/LingFang_v2.34.exe` |
| 巡检 | selfcheck / e2e / ui-audit / asset-audit 四条全绿 |

---

## 六、实施顺序（与需求 §五 一致）

| 批次 | 内容 | 完成判据 |
|---|---|---|
| 0 | 19 张事件切片 + 12 张访客立绘 + placeholder | `audit:assets` 通过、目视逐张过 |
| 1 | `assetUrl` 绝对地址 + 176px 版式 + `eventArt` 查表 | 12 个弹窗都能看到切片，地址无 `assets/assets/` |
| 2 | 访客立绘入库 + 去模糊 + `contain` | `naturalWidth=600`、`filter=none` |
| 3 | `ROAD_STRIP` 回撤 | 两处底图无人 |
| 4 | × 挪位 + 版本 + 构建 + 打包 + 四条巡检 | 全绿 |

---

## 七、断言收口

### 7.1 基线（v2.33 交付时）

| 脚本 | 基线 |
|---|---|
| `selfcheck.mjs` | **709 PASS / 0 FAIL** |
| `e2e.cjs` | **151 PASS / 0 FAIL** |
| `ui-audit.mjs` | **142 条 / 0 个 ❌** |
| `asset-audit.mjs` | 在用 271 / 待接线 0 / 零引用 0 / 规格合规 271 |

### 7.2 本版必须保持

以上四条**只增不减**；`npm run build` 无 tsc 错误。

### 7.3 新增 4 条断言（把病灶变成门禁）

| # | 断言 | 位置 |
|---|---|---|
| 1 | 任一 `.modal[data-art]` 的 `backgroundImage` 不得含 `assets/assets/`，且该 url 用 `new Image()` 加载 `naturalWidth === 1440` | `ui-audit.mjs` |
| 2 | 切片层的 `backgroundSize` 不得是固定像素高度（computed 会把 `100% auto` 折叠成 `100%`，故判「不含 px」），且**融纸层同样不含 px**（否则切片从 176px 以下漏出压字，见 §3.2.1），`padding-top = 176px` | `ui-audit.mjs` |
| 3 | `[data-testid=portrait-slot] img`：`naturalWidth >= 600` 且 `filter === 'none'` | `ui-audit.mjs` |
| 4 | `JourneyProgress` 的 `backgroundImage` 必须含 `road_strip_empty.webp`，不得含 `road_strip_fine.webp` | `ui-audit.mjs` |

---

## 八、风险与对策

| 风险 | 表现 | 对策 |
|---|---|---|
| 事件图风格漂移 | 某几张偏写实/偏饱和 | 与 `modal_brew` 并排比对，不合格重出（§2.4） |
| 图里画上假字/红印 | 榜文、账册、旗幡上出现笔画 | `BLANK_PAPER` 强负面 + 放大 2 倍逐张查 |
| 切片从 176px 以下漏出压字 | 标题背后还有画（§3.2.1 实测踩中） | 融纸层 `100% 100%` 铺满整框；断言同时查融纸层 |
| 印鉴压图 | `modal-seal` 落在画面上 | 已随切片下移到 184px |
| 访客立绘换脸 | edit 通道没保住相貌 | 提示词写死"同一人"；仍漂移则改用 seed 微调或退回旧图 |
| × 与天衡警戒抢位 | 窄窗口重叠 | 行 1 预留 44px；绝对定位保证 × 恒在顶层可点 |
| `--gib-h` 漂移 | 左/右栏 sticky 位置偏 | × 用绝对定位，不参与行高；巡检有既有断言 |

---

## 九、验收对照（需求 §四 → 断言）

| 需求条目 | 断言/证据 |
|---|---|
| V34-01 切片显示 | 断言 1（地址合法 + 图能加载） |
| V34-01 不压扁 | 断言 2（切片层与融纸层均无固定 px + 176px 留白） |
| V34-01 逐事件 | `EVENT_ART` 19 条 + 逐事件截图 |
| V34-01 四角回纹恢复 | 断言 1 的同款检查（`--corner-art`） |
| V34-02 立绘清晰 | 断言 3 + 访客页截图 |
| V34-02 淡入淡出不回归 | 既有 V33-05 断言 |
| V34-03 × 在右上角 | 截图 + 位置断言（距边 ≤10px） |
| V34-03 三键窗不变 | 既有 V33-10 断言 |
| V34-04 底图无人 | 断言 4 + 截图比对 |
