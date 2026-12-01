# 《散修灵坊录》v2.29 开发文档 · 资源接线与结局页重制

> 工程：`D:\zs\WINproject\LinFangLu`
> 版本：v2.28 → **v2.29**
> 上一版需求：`docs/WorkBuddy交付_需求文档_流程验证版_v2.28.md`
> 回滚点：v2.29 只改 `EndingScreen.tsx` / `HearingScreen.tsx` / `PaperPanel.tsx` / `SceneBackdrop.tsx` /
> `assetNames.ts` / `newAssets.ts` / `grammar-v228.css` 末尾新增节 + 版本号四处；
> 删掉 `grammar-v229.css` 的 import 即回到 v2.28。

---

## 一、本轮范围

v2.28 建立了视觉语法层，但工程里仍有 **9 张已入库却完全未接线的资源**。本轮把它们全部接上：

| 资源 | 状态 | 本轮去向 |
|---|---|---|
| `ending_wash.webp` | 已库、未引用 | 结局页「洗冤」插画 |
| `ending_market.webp` | 已库、未引用 | 结局页「建市」插画 |
| `ending_demon.webp` | 已库、未引用 | 结局页「投魔」插画 |
| `ending_ascend.webp` | 已库、未引用 | 结局页「飞升」插画 |
| `seal_xianmeng.png` | 已库、未引用 | 仙盟听证相关界面印鉴 |
| `seal_momen.png` | 已库、未引用 | 魔门相关界面印鉴 |
| `seal_lingfang.png` | 已库、已引用（标题页） | 保留 |
| `tile_paper.png` | 已库、未引用 | 宣纸纹底真实纹理 |
| `panorama_lingfang.webp` | 已库、未引用 | 玄圃玉主场景全景 |

**目标**：把「资源库里躺着但界面上看不见」清零，同时把结局页从 v2.27 之前的旧版式升级为叙事卷轴语法。

---

## 二、CR-46 结局页重制

### 2.1 现状问题

`EndingScreen.tsx` 目前是：

- 固定用 `bg_ending.webp` 一张图铺满，**四结局无差别**
- 结局名 + 正文 + 元数据直接压在图片上，没有载体
- 排版是 `.title-screen` + `.prologue-text`，与 v2.28 的叙事卷轴语法脱节

### 2.2 四张插画的构图差异（已逐张核图）

| 结局 | 画面 | 视觉重心 | 适合的留白区 |
|---|---|---|---|
| 洗冤 | 松林溪流、石桥、木筏 | 中部偏下 | 上方天空区 |
| 建市 | 暮色河市、屋顶灯笼、人流 | 中右 | 左上远山 |
| 投魔 | 暗室祭案、红幔垂落、血色烛火 | 左侧 | 右侧暗部 |
| 飞升 | 云海仙山、悬阶、松树 | 中上 | 下部云海 |

**结论**：四张图的重心各不相同，**不能把文字固定压在图上**。必须用一块**居中的卷轴笺**承载全部文字，图只做氛围。

### 2.3 新版式结构

```
┌─────────────────────────────────────────┐
│  全幅结局插画（ending_<id>.webp）          │  ← 场景层，压暗 0.46
│  ┌───────────────────────────────────┐  │
│  │        ▲ 顶部铜轴（叙事卷轴）       │  │
│  │  ┌─────────────────────────────┐  │  │
│  │  │      结局名（大幅字）          │  │  ← 卷轴笺（半透明宣纸）
│  │  │      ▣ 印鉴（结局对应印章）    │  │  │
│  │  │      ─── 金线分隔 ───         │  │  │
│  │  │      结局正文（两级字排版）    │  │  │
│  │  │      账目表（元数据）          │  │  │
│  │  │      [自由经营] [再走一遍]     │  │  │
│  │  └─────────────────────────────┘  │  │
│  │        ▼ 底部铜轴                  │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
```

### 2.4 数据接线

```tsx
// EndingScreen.tsx
import { endingImageById, sealName } from '../engine/assetNames';

const def = getEnding(state.ending ?? 'fallback');
const isFallback = state.ending === 'fallback';
const art = endingImageById(state.ending ?? 'fallback');
```

- `endingImageById` 已存在（`assetNames.ts:166`），支持 `wash` / `market` / `demon` / `ascend`，
  `fallback` 与任何未知 id 一律回退 `wash`。
- **必须用 `endingImageById`**，不要用 `endingImageByName`（后者按中文名匹配，
  而 `state.ending` 存的是 id）。

### 2.5 结局对应印鉴

| 结局 | 印鉴 | 说明 |
|---|---|---|
| 洗冤 | `seal_xianmeng` | 仙盟听证翻案 |
| 建市 | `seal_lingfang` | 灵坊自印 |
| 投魔 | `seal_momen` | 魔门骨牌 |
| 飞升 | `seal_xianmeng` | 仙盟令牌 |
| 残账未清（fallback） | 无印鉴 | 失败态不盖章，视觉上「没落定」 |

走 `sealName(id)` 映射函数，不硬编码文件名。

### 2.6 必须保留的 DOM 契约

| 元素 | 断言来源 | 要求 |
|---|---|---|
| `data-testid="free-roam"` | e2e / ui-audit | 文本「自由经营模式」，不可改 |
| 「再走一遍」按钮 | e2e | 文本不可改 |
| 结局名文本 | e2e | `def?.name ?? '残账未清'` 不变 |
| `（失败收尾态 · 不计入四结局）` | e2e | fallback 时的 muted 提示保留 |

### 2.7 样式落点

新写 `src/styles/grammar-v229.css`（新文件，只放 v2.29 新增规则）：

```css
.ending-stage { position: relative; min-height: 100vh; overflow: hidden; }
.ending-art { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.ending-art-veil { position: absolute; inset: 0; background: linear-gradient(...压暗...); }
.ending-scroll {
  position: relative; z-index: 2;
  width: min(760px, 84vw); margin: 0 auto; padding: 34px 44px 30px;
  background: linear-gradient(180deg, rgba(252,250,243,.965), rgba(243,238,224,.945));
  border: 1px solid rgba(176,139,62,.52);
  box-shadow: var(--sh-panel), inset 0 0 0 4px rgba(255,255,255,.38);
}
.ending-scroll::before / ::after { /* 上下铜轴：做在 background 上，避免滚动位移 */ }
```

**铜轴实现约束**（v2.28 已踩过的坑）：
`.ending-scroll` 若设 `overflow:auto`，绝对定位的铜轴会随内容滚动。
本轮铜轴**一律做在 `background-image` 上**，不设 `position:absolute` 的装饰子元素。

---

## 三、CR-47 仙盟与魔门印章接线

### 3.1 接线位置

| 印章 | 位置 | 实现 |
|---|---|---|
| `seal_xianmeng` | **结局页洗冤/飞升卷轴**（见 CR-46） | 新增 |
| `seal_xianmeng` | **仙盟听证行前确认窗**（`HearingConfirmModal`）顶部 | `.modal-seal` |
| `seal_momen` | **投魔结局卷轴** | 新增 |
| `seal_momen` | **魔门相关剧情/阶段提示** | 视页面存在性决定 |
| `seal_lingfang` | 标题页 | 已有，不动 |

### 3.2 弹窗印鉴的通用样式

```css
.modal-seal {
  position: absolute; right: 18px; top: 14px;
  width: 56px; height: 56px;
  opacity: .82;
  filter: saturate(.9);
  pointer-events: none;
}
```

- 透明底 PNG，落在纸面上不需要额外抠图。
- `pointer-events: none` 不拦点击。
- 不与 `.modal[data-art]` 的顶部切片重叠：切片高 104~124px，印鉴放右上角 y=14 会压在切片上——
  **改为放在切片下方的纸面区，或把印鉴的 top 调到切片高度以下**。本轮取 `top: 132px`（切片之下）。

### 3.3 走映射函数

```tsx
import { sealName } from '../engine/assetNames';
<AssetImage name={sealName('xianmeng')} className="modal-seal" alt="仙盟印鉴" />
```

---

## 四、CR-48 真宣纸纹底铺设

### 4.1 现状

`PaperPanel.tsx` 的 `.paper-tex` 层用的是**纯 CSS 程序化渐变**（四层 `repeating-linear-gradient` + `radial-gradient`），
`tile_paper.png`（512×512 RGB 纸纤维纹）虽在库里但从未引用。

### 4.2 改法

在 `.paper-tex` 的 `background-image` 列表里**最前面**加真图，程序化渐变保留在后面做补充：

```css
.paper-tex {
  background-image:
    url('../assets/final/tile_paper.png'),   /* 真纸纤维 */
    repeating-linear-gradient(92deg, ...),
    repeating-linear-gradient(2deg, ...),
    radial-gradient(...),
    radial-gradient(...);
  background-size: 512px 512px, auto, auto, auto, auto;
  background-repeat: repeat, repeat, repeat, no-repeat, no-repeat;
  opacity: .5;                                  /* 保持原值 */
  mix-blend-mode: multiply;                    /* 保持原值 */
}
```

### 4.3 两个实现约束

1. **Electron `file://` 下 CSS 绝对路径图片会失效**（v2.27 踩过）。
   `global.css` / `theme-v227.css` 里现有资源都是走 `import.meta.env.BASE_URL` 的组件内联。
   本轮改用**组件内联 style**：`PaperPanel.tsx` 里给 `<div>` 加
   `style={{ backgroundImage: \`url(${import.meta.env.BASE_URL}assets/final/tile_paper.png)\` }}`，
   CSS 里的程序化渐变保留为第二层（用 `background-image` 的逗号拼接不可跨 inline/CSS，
   故把真图放 inline、其余留 CSS，需 inline 优先——用 `background-image` 时 inline 会整体覆盖 CSS，
   因此改为：inline 只给 `--paper-tile` 变量，CSS 用 `var(--paper-tile), <渐变列表>`）。
2. **4K 屏摩尔纹**：512px 图在 1920 宽下平铺不到 4 次，摩尔纹风险低；
   但 `opacity: .5` + `multiply` 叠加后可能偏脏，落地后需实拍核对。

**最终写法**：

```tsx
// PaperPanel.tsx
const tile = `url(${import.meta.env.BASE_URL}assets/final/tile_paper.png)`;
return <div className={`paper-tex ${on ? '' : 'off'}`} aria-hidden="true"
  data-testid="paper-tex"
  style={{ '--paper-tile': tile } as React.CSSProperties} />;
```

```css
/* grammar-v229.css */
.paper-tex {
  background-image:
    var(--paper-tile, none),
    repeating-linear-gradient(92deg, rgba(160,150,125,.07) 0 1px, transparent 1px 3px),
    ...;
  background-size: 512px 512px, auto, auto, auto, auto;
}
```

### 4.4 保留

- `sanxiu_paper` 开关照旧（`.paper-tex.off { display:none }`）。
- `data-testid="paper-tex"` 不变。
- `mix-blend-mode: multiply` 不变（selfcheck 断言）。

---

## 五、CR-49 灵坊全景接线

### 5.1 全景图构图（已核图）

`panorama_lingfang.webp`（2016×864，21:9）：
- **左侧 40%**：主殿 + 凉亭 + 层叠药圃 + 木桥溪流（视觉主体，暖色调）
- **右侧 60%**：远山云海（大量高亮留白）
- 上方为远山，下方为药圃与溪流

### 5.2 接线方案

`SCENE_MAP` 中 `hub` 当前映射到 `bg_account_room.webp`。本轮：

```ts
// assetNames.ts
export const SCENE_MAP: Record<string, string> = {
  ...
  hub: 'panorama_lingfang.webp',   // v2.29：灵坊全景（山坳主殿 + 药圃 + 溪流）
  ...
};
```

但**不能直接换掉**——`bg_account_room.webp` 是账房内景，UI 巡检和既有实拍都基于它。
安全做法：**两图叠合**，全景在下、账房在上做低透明度蒙版，或反之。

本轮采用：**全景图铺底 + `object-position: 22% center`**（把左侧主殿推到画面中部偏左，
右侧云海留白给主区右半），压暗度从 `.46` 提到 `.52`（全景整体比室内亮，需要多压一点才不抢纸面文字）。

`SceneBackdrop.tsx` 改为按页取「底图 + 覆盖图」：

```tsx
const PANORAMA_PAGES = new Set(['hub']);
// hub 页：全景在下，账房内景作为轻微蒙版叠上，保持 v2.28 的室内感
```

**若叠合后观感不佳**，退路是：hub 继续用账房内景，全景改用在**标题页背景**或**结局页**。
落地后必须实拍核对再定。

### 5.3 巡检影响

`ui-audit` 有断言检查场景底图来自 `final` 目录；换图不影响结构，但
`[v2.10 正式图加载]` 断言可能针对具体页面名——落地后需重跑确认。

---

## 六、CR-50 版本号同步

四处 + 三脚本：

| 文件 | 变更 |
|---|---|
| `version.json` | 2.28 → 2.29 |
| `package.json` | 2.28 → 2.29 |
| `src/data/initialState.json` | 2.28 → 2.29 |
| `src/engine/state.ts` 的 `migrate()` | `next.version = '2.29'` |
| `scripts/selfcheck.mjs` / `e2e.cjs` / `ui-audit.mjs` | 版本断言同步 |

**注意**：`2.28` 也会出现在「v2.28 视觉语法」这类标签文本里，只能精确替换版本值，
不能全局替换字符串。

---

## 七、新增自检断言（v2.29）

1. 四张结局插画都在 `final` 目录且规格合规（1920×1080）
2. `EndingScreen.tsx` 引用 `endingImageById`
3. `EndingScreen.tsx` 引用 `sealName`（印鉴走映射函数，不硬编码文件名）
4. 结局页保留 `data-testid="free-roam"`
5. 结局页保留「（失败收尾态 · 不计入四结局）」文案
6. `grammar-v229.css` 已在 `main.tsx` 引入
7. `.paper-tex` 使用 `var(--paper-tile)` 且保留 `mix-blend-mode: multiply`
8. `PaperPanel.tsx` 注入 `--paper-tile` 且用 `import.meta.env.BASE_URL`
9. `SCENE_MAP.hub` 指向全景图
10. 印章资源 `seal_xianmeng` / `seal_momen` 在库
11. 版本号四处同步

---

## 八、验收清单

| 检查 | 期望 |
|---|---|
| `npx tsc --noEmit` | 0 错误 |
| `node scripts/selfcheck.mjs` | 全 PASS / 0 FAIL，图片审计零引用 0 |
| `node scripts/e2e.cjs` | 全 PASS（结局流程的 `free-roam` 链路必须仍然通） |
| `AUDIT_PORT=9224 node scripts/ui-audit.mjs` | 无 ❌ |
| `npm run build` | 成功 |
| 打包产物冒烟 | 结局页能出图、卷轴铜轴不随内容滚动 |
| **实拍核对** | 四结局各自出对应插画；纸纹不脏不摩尔；全景不抢文字 |

**实拍是硬要求**：纸纹脏、全景抢戏这类问题断言查不出来，必须截图看。

---

## 九、风险

| 风险 | 说明 | 缓解 |
|---|---|---|
| 真纸纹叠加后偏脏 | 程序化渐变 + 真图双层 multiply | 实拍核对；必要时把 `.paper-tex` opacity 从 .5 降到 .38 |
| 全景过亮抢文字 | 全景整体比室内亮 | 压暗度 .46 → .52；`object-position` 偏左留白 |
| 结局图与文字撞车 | 四图重心不同 | 文字全部收进卷轴笺，图只做氛围 |
| 结局插画未引用 | 四张 webp 长期闲置 | 本轮全部接线，`asset-audit` 零引用归零 |
| 弹窗印鉴压住切片 | `.modal[data-art]` 顶部 104~124px 是切片 | 印鉴 `top: 132px` 放到切片之下 |

---

## 十、交付物

```
docs/WorkBuddy交付_开发文档_流程验证版_v2.29.md   本文档
src/styles/grammar-v229.css                      新增：结局页/印鉴/纸纹/全景
src/components/EndingScreen.tsx                  重做
src/components/PaperPanel.tsx                    注入 --paper-tile
src/components/HearingScreen.tsx / NewModals.tsx 仙盟印鉴
src/engine/assetNames.ts                         SCENE_MAP.hub 换全景
src/engine/newAssets.ts                          补 PANORAMA 导出
scripts/selfcheck.mjs                            追加 v2.29 断言
release/LingFang_v2.29/                          打包产物（整目录拷贝）
```
