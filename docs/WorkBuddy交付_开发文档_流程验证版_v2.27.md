# 《散修灵坊录》开发文档 · 视觉体系改造

**版本**：v2.27（叠加在 v2.26 之上）
**状态**：✅ 已实施（`release/LingFang_v2.27`）。自检 495 PASS / 0 FAIL，E2E 138 PASS / 0 FAIL，UI 巡检无 ❌。实施中的取舍见文末「十五、实施记录」。
**对应需求**：`docs/WorkBuddy交付_需求文档_流程验证版_v2.27.md`（CR-29 ~ CR-32）
**效果示意**：`docs/改造效果示意_v2.27.png`
**素材总览**：`docs/v2.27_新素材总览_16张.jpg`

---

## 一、改动文件清单

### 1.1 新增

| 文件 | 作用 | 对应 |
|---|---|---|
| `src/components/SceneBackdrop.tsx` | 全屏场景底图 | CR-29 |
| `src/components/PaperPanel.tsx` | 宣纸面板容器（含纸纹层） | CR-29 |
| `src/components/PortraitSlot.tsx` | 立绘位（含缺图降级） | CR-32 |
| `src/components/ActIntro.tsx` | 幕间插画过场 | CR-30 |
| `src/components/WeatherLayer.tsx` | 天时氛围层 | CR-31 |
| `src/hooks/useStagger.ts` | 列表错峰入场 | CR-31 |
| `src/styles/theme-v227.css` | 本轮主题层（与 `global.css` 分文件，便于回滚） | 全部 |

> **为什么单独开 `theme-v227.css`**：本轮改动几乎全在视觉层，混进 1011 行的 `global.css` 里回滚成本高。新文件在 `main.tsx` 里排在 `global.css` **之后**引入，靠层叠覆盖，出问题删掉这一行引入即可整体回退。

### 1.2 修改

| 文件 | 改什么 |
|---|---|
| `src/App.tsx` | 外壳加 `PaperPanel`、挂 `SceneBackdrop`、顶栏加 `.on-scene` |
| `src/components/PageBanner.tsx` | 从「页首横幅」降级为「章节装饰条」，高度默认 0（不再渲染页首） |
| `src/components/TitleScreen.tsx` | 竖排标题 + 朱印 + 两枚纸片按钮 |
| `src/components/NavRail.tsx` | 深底竖栏样式，激活态金条 |
| `src/styles/global.css` | **只删两处**：全局 `text-shadow`、`.card` 的四边框；其余全部在新文件里覆盖 |
| `src/engine/assetNames.ts` | 追加 5 个映射函数（场景/幕间/立绘/结局/印章） |
| `src/components/SettingsPage.tsx` | 新增「场景视差」「宣纸纹理」两个开关 |
| 10 个业务页组件 | 删除页首 `<PageBanner>`，改由 `App.tsx` 按当前页注入底图 |
| `scripts/selfcheck.mjs` | 追加视觉层断言（见 §12） |
| `scripts/gen_placeholder_assets.py` | 补新前缀的占位图 |
| `scripts/upscale_assets.py` | **已新增**：bg 1280×720→1920×1080、contact 96×120→192×240（`--group bg\|contact\|all`，`--dry` 只报告） |
| `scripts/gen_v227_placeholder.py` | **已新增**：16 张新素材的占位图（同心圆 + 标题，透明底素材的占位也透明） |
| `scripts/asset-audit.mjs` | **已改**：EXPECT 尺寸表更新到 v2.27 规格；PENDING 追加 16 张新图；`dock_*` 等整幅底图豁免 alpha 检查 |

---

## 二、SceneBackdrop：全屏场景底图

### 2.1 组件

```tsx
// src/components/SceneBackdrop.tsx
import { AssetImage } from './AssetImage';
import { sceneImageName } from '../engine/assetNames';

const PAGES = new Set([
  'title', 'account_room', 'codex', 'herb_shop', 'inventory', 'contacts',
  'contract_wall', 'formation', 'merit_hall', 'karma', 'market', 'visitor',
  'courier', 'reputation', 'office', 'relief', 'hearing', 'ending', 'alchemy',
]);

/** 全屏场景底图。page 为空或未登记时不渲染，由上一层兜底底色。 */
export function SceneBackdrop({ page, dim = 0.42 }: { page: string; dim?: number }) {
  if (!PAGES.has(page)) return null;
  return (
    <div className="scene-layer" style={{ ['--scene-dim' as string]: String(dim) }}>
      <AssetImage name={sceneImageName(page)} alt="" className="scene-img" aria-hidden />
      <div className="scene-vignette" aria-hidden />
    </div>
  );
}
```

```css
/* theme-v227.css */
.scene-layer { position: fixed; inset: 0; z-index: -1; pointer-events: none; }
.scene-img {
  position: absolute; inset: 0; width: 100%; height: 100%;
  object-fit: cover; object-position: center 40%;
}
.scene-vignette {
  position: absolute; inset: 0;
  background:
    radial-gradient(120% 90% at 50% 45%, transparent 38%, rgba(8,14,12,var(--scene-dim)) 100%),
    linear-gradient(to bottom, rgba(8,14,12,.22), transparent 22%, transparent 78%, rgba(8,14,12,.3));
}
```

### 2.2 底图映射（`assetNames.ts` 追加）

```ts
const SCENE_MAP: Record<string, string> = {
  title: 'bg_title.webp', splash: 'bg_splash.webp',
  account_room: 'bg_account_room.webp', codex: 'bg_codex.webp',
  herb_shop: 'bg_herb_shop.webp', inventory: 'bg_inventory.webp',
  contacts: 'bg_contacts.webp', contract_wall: 'bg_contract_wall.webp',
  formation: 'bg_formation.webp', merit_hall: 'bg_merit_hall.webp',
  karma: 'bg_karma.webp', market: 'bg_market.webp', visitor: 'bg_visitor.webp',
  courier: 'bg_courier.webp', reputation: 'bg_reputation.webp',
  office: 'bg_office.webp', relief: 'bg_relief.webp',
  hearing: 'bg_hearing.webp', ending: 'bg_ending.webp', alchemy: 'bg_alchemy.webp',
};
export const sceneImageName = (page: string) => SCENE_MAP[page] ?? 'bg_account_room.webp';
```

> ⚠️ 页名与文件名不是一一同名（`herb_shop` → `bg_herb_shop`，但 `merit` 页 → `bg_merit_hall`）。必须走映射表，**组件里禁止拼 `bg_${page}`**。

---

## 三、布局与纸面

### 3.1 App 外壳

```tsx
// src/App.tsx
<>
  <SceneBackdrop page={currentScene} />
  <div className={`app-shell ${showInfoBar ? 'in-game' : ''} ${playing ? 'with-assistant has-nav' : ''}`}>
    {/* 原有内容 */}
  </div>
</>
```

`currentScene` 推导：`page === 'hub' ? 'account_room' : page`，`showTitle ? 'title' : ...`，结局页为 `'ending'`。

### 3.2 纸面

```css
/* 关键：body 现在是纸色不透明底，场景层 z-index:-1 会被它整个盖住，先改掉 */
html, body, #root { background: transparent; }
body { background-color: #12180f; }   /* 底图未就绪时的兜底深色，避免白闪 */

.app-shell {
  max-width: 1180px;          /* 1280 → 1180，左右让出场景 */
  margin: 0 auto;
  padding: 20px 26px 44px;
  background: rgba(243, 241, 232, .90);
  border-radius: 10px;
  box-shadow: 0 24px 60px rgba(8, 14, 12, .45);
  position: relative;
}
.app-shell.with-assistant { max-width: 1440px; }

@media (max-width: 900px) {
  .app-shell { background: rgba(243, 241, 232, .97); border-radius: 0; box-shadow: none; }
}
```

> ⚠️ `.app-shell` 上的第四个类是硬约束：`#root` 若保留 `min-height:100%` 且不透明，`SceneBackdrop` 的 `position:fixed; z-index:-1` 会落到它下面。改完第一件事就是确认「底图到底层还是被盖住」，别等做到第 5 步才发现。

纸纹层由 `PaperPanel` 统一注入，避免每个页面各写一遍：

```tsx
// src/components/PaperPanel.tsx
export function PaperPanel({ children }: { children: React.ReactNode }) {
  const on = usePaperTexture();
  return <div className={`paper-tex ${on ? '' : 'off'}`}>{children}</div>;
}
```

```css
.paper-tex { position: relative; }
.paper-tex::before {
  content: ''; position: absolute; inset: 0; pointer-events: none;
  border-radius: inherit; mix-blend-mode: multiply; opacity: .55;
  background-image:
    repeating-linear-gradient(92deg, rgba(160,150,125,.05) 0 1px, transparent 1px 3px),
    repeating-linear-gradient(2deg, rgba(160,150,125,.04) 0 1px, transparent 1px 4px);
}
.paper-tex.off::before { display: none; }
```

### 3.3 特殊页处理

| 页面 | 处理 |
|---|---|
| 标题页 / 启动页 | `.app-shell` 不加纸面（`background: transparent; box-shadow: none`），内容直接压景 |
| 听证 | 纸面带 `.hearing-paper` 修饰，宽度收到 860，字号 +1 档 |
| 结局 | 不加纸面，全屏插画 + 竖排结局名 |
| 调试面板 | `.debug-panel` 显式不透明，不参与主题层 |

---

## 四、顶栏与导航

```css
.gib-topbar, .topbar {
  background: rgba(16, 22, 20, .72);
  border: none; border-bottom: 1px solid rgba(176, 139, 62, .45);
  border-radius: 0;
  color: #ece6d6;
  text-shadow: 0 1px 2px rgba(0,0,0,.45);
}
.gib-topbar .res, .topbar .res { color: rgba(214, 210, 196, .92); }
.gib-topbar .res b, .topbar .res b { color: #f4f0e4; }

.app-shell.in-game .nav-rail {
  background: rgba(16, 22, 20, .66);
  border: none; border-radius: 8px;
  backdrop-filter: blur(2px);
  padding: 12px 10px;
}
.nav-rail button { color: rgba(214, 210, 196, .9); border: none; background: transparent; }
.nav-rail button:hover:not(:disabled) { background: rgba(176, 139, 62, .12); color: #f4f0e4; }
.nav-rail button.active,
.nav-rail .nav-group-title-active {
  background: linear-gradient(to right, rgba(176,139,62,.22), rgba(176,139,62,.06));
  box-shadow: inset 2px 0 0 var(--gold);
  color: #f6f1e2;
}
```

> 顶栏目前有两套类名（`.topbar` 与 `.gib-topbar`，后者是 v2.19 加的全局信息条）。**两套都要覆盖**，否则会出现「一半深底一半浅底」。这是 v2.19 踩过的同类坑（`.gib-topbar .res` 特异性覆盖 `.black-market-badge`）。

---

## 五、贴条卡片

```css
.card {
  background: rgba(252, 251, 246, .94);
  border: none;
  border-left: 3px solid var(--teal);
  border-radius: 3px;
  box-shadow: 0 2px 8px rgba(16, 22, 20, .10);
  transition: transform .14s ease-out, box-shadow .14s ease-out;
}
.card--gold { border-left-color: var(--gold); }
.card--red  { border-left-color: var(--red); }
.card--done { border-left-color: var(--ink-soft); opacity: .82; }
.card--pinned { transform: rotate(-.4deg); }
button.card:hover:not(:disabled), a.card:hover { transform: translateY(-2px); box-shadow: 0 6px 16px rgba(16,22,20,.14); }

@media (prefers-reduced-motion: reduce) {
  .card, .card--pinned { transition: none; transform: none; }
}
```

**落地位置**（只改这 5 处，其余 `.card` 走默认）：

| 组件 | 语义 | 修饰类 |
|---|---|---|
| `AccountRoom` 今日待办 | 待处理 | `card--gold` |
| `ContractBoard` 被锁榜文 | 不可接 | `card--done` |
| `ShipmentDock` 告警运单 | 超期 | `card--red`（已有 `.dock-alert`，合并） |
| `KarmaLedger` 魔门条目 | 风险 | `card--red` |
| `AccountRoom` 首要一条 | 重点 | `card--pinned`（**一屏仅 1 张**） |

---

## 六、文字层级

### 6.1 必删的两处

```css
/* global.css 中删除 */
html, body, #root { text-shadow: ... }   /* 整段删掉 */
.card { border: 1px solid var(--line) }  /* 改为无边框，见 §5 */
```

### 6.2 新增

```css
body { font-size: 15px; }
h1, h2, h3 { font-weight: 500; }
.card .title { font-weight: 500; }   /* 原为 600，超出「只留 400/500」的约定 */
.on-scene { text-shadow: 0 1px 2px rgba(0, 0, 0, .45); }
```

`.on-scene` 只挂三处：`GlobalInfoBar` 外层、`NavRail` 外层、页面级大标题（`PageTitle` 若有）。**不要挂到纸面内的正文上**，否则又回到「全部发光」的老问题。

### 6.3 对比度校验方法

用取色工具量三组：纸面 `#f3f1e8`@.90 叠在底图上之后的实际色、正文 `#2b3330`、辅助 `#5b6762`。要求 ≥ 7:1 与 ≥ 4.5:1。达不到就把该页 `dim` 从 .42 提到 .52，或纸面 .90 → .94，**不要靠加描边解决**。

---

## 七、动效系统

### 7.1 全局入场

```tsx
// src/hooks/useStagger.ts
import { useEffect, useState } from 'react';

/** 返回当前已就绪的项数，用于列表错峰入场。上限 6 项，之后不再延迟。 */
export function useStagger(count: number, step = 40) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setN(count); return; }
    setN(0);
    const timers = Array.from({ length: Math.min(count, 6) }, (_, i) =>
      window.setTimeout(() => setN(i + 1), i * step));
    const rest = window.setTimeout(() => setN(count), Math.min(count, 6) * step);
    return () => { timers.forEach(clearTimeout); clearTimeout(rest); };
  }, [count, step]);
  return n;
}
```

```css
.enter { opacity: 0; transform: translateY(14px); }
.enter.in { opacity: 1; transform: none; transition: opacity .26s cubic-bezier(.22,.61,.36,1), transform .26s cubic-bezier(.22,.61,.36,1); }

@media (prefers-reduced-motion: reduce) {
  .enter, .enter.in { opacity: 1; transform: none; transition: none; }
}
```

用法：`const ready = useStagger(rows.length);` → `className={`card enter ${i < ready ? 'in' : ''}`}`。

### 7.2 页面切换

```css
.page { animation: pageIn .32s cubic-bezier(.22,.61,.36,1) 1; }
@keyframes pageIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .page { animation: none; } }
```

不做交叉淡出（旧页直接卸载），省一次合成。

### 7.3 数值滚动

```tsx
// 资源、功绩等数字用；时长 420ms
export function useCountUp(target: number, ms = 420) {
  const [v, setV] = useState(target);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(target); return; }
    const from = v, t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setV(Math.round(from + (target - from) * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}
```

挂载点：`GlobalInfoBar` 的四个资源数、`AccountRoom` 的功绩/功德/业障。

### 7.4 视差

```ts
useEffect(() => {
  if (!parallaxOn || window.innerWidth < 1100) return;
  let raf = 0;
  const onScroll = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      const y = window.scrollY * 0.12;
      document.documentElement.style.setProperty('--scene-shift', `${y}px`);
      raf = 0;
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
}, [parallaxOn]);
```

```css
.scene-img { transform: translate3d(0, var(--scene-shift, 0), 0) scale(1.06); will-change: transform; }
```

`scale(1.06)` 是为了给视差留出位移余量，否则露白边。**`will-change` 只挂这一个元素**。

---

## 八、立绘机制

```tsx
// src/components/PortraitSlot.tsx
import { AssetImage } from './AssetImage';
import { npcPortraitName, contactImageName } from '../engine/assetNames';

type Props = { npc?: 'steward' | 'demon' | 'assistant' | null; contactId?: string | null };

/** 右侧立绘位。有专属立绘用立绘，否则降级为头像放大；都没有则不渲染。 */
export function PortraitSlot({ npc, contactId }: Props) {
  const big = npc ? npcPortraitName(npc) : null;
  const fallback = contactId ? contactImageName(contactId) : null;
  if (!big && !fallback) return null;
  return (
    <div className={`portrait-slot ${big ? '' : 'portrait-slot--fallback'}`} aria-hidden>
      <AssetImage name={big ?? fallback!} alt="" className="portrait-img" />
      <div className="portrait-fade" />
    </div>
  );
}
```

```css
.portrait-slot {
  position: sticky; top: 84px; width: 210px; height: 420px;
  overflow: hidden; pointer-events: none; z-index: 2;
  animation: portraitIn .24s cubic-bezier(.22,.61,.36,1) 1;
}
.portrait-img { width: 100%; height: 100%; object-fit: contain; object-position: bottom center; }
/* 立绘图已自带 150px alpha 渐隐（出图时做进 PNG 里），这里只留 56px 兜底，
   避免与图内渐隐叠加成「双重淡化」导致人物下半身整段消失 */
.portrait-fade {
  position: absolute; inset: auto 0 0 0; height: 56px;
  background: linear-gradient(to top, rgba(243,241,232,.92), transparent);
}
/* 缺图降级：头像放大 + 轻微模糊，明确传达「这里会站一个人」 */
.portrait-slot--fallback .portrait-img { filter: blur(1.2px); opacity: .8; object-fit: cover; }
@keyframes portraitIn { from { opacity: 0; transform: translateX(16px); } to { opacity: 1; transform: none; } }
```

**投放位置**：

| 位置 | 传入 | 说明 |
|---|---|---|
| `VisitorPage` | `contactId={visitor.contactId}` | 客户放大 3 倍图 |
| 事件弹窗 | `npc="steward"` 等 | 按事件配 `npcKey` 字段 |
| `HearingScreen` | 两张，左右各一 | 需 `PortraitSlot` 支持 `side="left"` |
| 结局 | 暂用剪影占位 | 主角立绘未出图 |

---

## 九、幕间插画

```tsx
// src/components/ActIntro.tsx
export function ActIntro({ act, title, note, onDone }: {
  act: 1 | 2 | 3 | 4 | 5; title: string; note: string; onDone: () => void;
}) {
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = setTimeout(onDone, reduce ? 600 : 2200);
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <div className="act-intro" onClick={onDone} role="presentation">
      <AssetImage name={actImageName(act)} alt="" className="act-bg" />
      <div className="act-scrim" />
      <div className="act-text">
        <div className="act-no">第{['序', '一', '二', '三', '四'][act - 1]}幕</div>
        <h2 className="act-title">{title}</h2>
        <p className="act-note">{note}</p>
      </div>
    </div>
  );
}
```

```css
.act-intro { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; cursor: pointer; animation: actIn 1.2s ease-in-out 1; }
.act-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.act-scrim { position: absolute; inset: 0; background: rgba(8,14,12,.42); }
.act-text { position: relative; text-align: center; color: #f2ece0; }
.act-title { font-size: 40px; letter-spacing: 8px; font-weight: 500; margin: 12px 0; }
.act-note { font-size: 15px; opacity: .8; letter-spacing: 2px; }
@keyframes actIn { from { opacity: 0; } to { opacity: 1; } }
```

**触发条件**：`state.act` 变化时。进入新一轮幕时先播过场再进账房，用 `sessionStorage` 记录已播过的幕，避免刷新重播。

---

## 十、天时氛围

```tsx
// src/components/WeatherLayer.tsx
// 天时以 months.json 的实际取值为准：12 个中文全名，不是短键。
// 注意：不要按月份下标映射——months.json 的顺序将来可能调整，按名字映射才稳。
const KIND: Record<string, 'rain' | 'snow' | 'frost' | 'fog' | 'eclipse' | 'none'> = {
  灵雨如酥: 'rain',
  雷雨洗尘: 'rain',
  玄雪封灵: 'snow',
  寒露凝霜: 'frost',
  岁暮天寒: 'frost',
  地气蒸腾: 'fog',
  灵风拂柳: 'fog',
  月蚀天晦: 'eclipse',
  骄阳灼灵: 'none',
  流火铄金: 'none',
  金风肃灵: 'none',
  天高云阔: 'none',
};

export function WeatherLayer({ weather }: { weather: string }) {
  const k = KIND[weather] ?? 'none';
  if (k === 'none') return null;
  return <div className={`weather-layer w-${k}`} aria-hidden />;
}
```

> `ui_weather_01~12` 是 v2.26 CR-28 的图标（按月份下标命名），与本层无关。本层是纯 CSS 氛围，不读图。若将来要按名字找图标，需另建映射——`assetNames.ts` 里目前**还没有** `weatherIconName`，别提前引用。

```css
.weather-layer {
  position: fixed; inset: 0; z-index: -1; pointer-events: none;
  animation: weatherLoop 7s linear infinite;
}
.w-rain {
  background-image: repeating-linear-gradient(102deg, rgba(210,224,228,.16) 0 1px, transparent 1px 9px);
  background-size: 100% 220px;
}
.w-snow {
  background-image:
    radial-gradient(2px 2px at 20% 30%, rgba(255,255,255,.55), transparent),
    radial-gradient(2px 2px at 70% 60%, rgba(255,255,255,.45), transparent),
    radial-gradient(2px 2px at 45% 85%, rgba(255,255,255,.5), transparent);
  background-size: 340px 340px, 420px 420px, 500px 500px;
}
.w-frost { background: radial-gradient(90% 60% at 50% 80%, rgba(206,228,236,.2), transparent 72%); }
.w-fog { background: radial-gradient(80% 40% at 50% 70%, rgba(236,240,238,.22), transparent 70%); }
.w-eclipse { background: radial-gradient(120% 100% at 50% 40%, rgba(58,34,72,.42), rgba(20,16,28,.5)); }
@keyframes weatherLoop { from { background-position: 0 0; } to { background-position: 0 220px; } }
@media (prefers-reduced-motion: reduce) { .weather-layer { animation: none; } }
```

天时键以 `state.weather` 的实际取值校对（12 个月，见 `months.json`），若键名不同以数据为准，**不要凭猜写死**。

---

## 十一、设置项扩展

`SettingsPage.tsx` 追加两块，沿用现有写法（`localStorage` 直存，不进存档）：

```tsx
const [motion, setMotion] = useState(() => {
  try { return localStorage.getItem('sanxiu_motion') !== 'off'; } catch { return true; }
});
const [paper, setPaper] = useState(() => {
  try { return localStorage.getItem('sanxiu_paper') !== 'off'; } catch { return true; }
});
```

| 键 | 默认 | 作用 |
|---|---|---|
| `sanxiu_motion` | on | 场景视差与页面转场；关 = 全部静止 |
| `sanxiu_paper` | on | 宣纸纹理层；关 = 纯色纸面（4K 屏防摩尔纹） |

用 `useSyncExternalStore` 或一个轻量 `settingsStore` 让 `App` 能读到这两个值；最简做法是 `App` 里也读一次 `localStorage`，接受「改完需切页生效」。

---

## 十二、资源接入

### 12.1 `assetNames.ts` 追加

```ts
export const actImageName = (n: number) => `act_${String(n).padStart(2, '0')}.webp`;
export const npcPortraitName = (id: 'steward' | 'demon' | 'assistant') => `portrait_npc_${id}.png`;
export const endingImageName = (id: 'wash' | 'market' | 'demon' | 'ascend') => `ending_${id}.webp`;
export const sealName = (id: 'lingfang' | 'xianmeng' | 'momen') => `seal_${id}.png`;
export const paperTileName = () => 'tile_paper.png';
```

> ⚠️ **`scripts/asset-audit.mjs` 的零引用检测依赖真名出现在源码里**。新增前缀必须通过上述函数被引用，否则审计会把它们判成「零引用」直接 `exit 1`。改完资源先跑 `npm run audit:assets`。

### 12.2 覆盖类资源（零代码改动 · **已完成**）

| 资源 | 做法 | 现状 |
|---|---|---|
| 20 张 `bg_*.webp` | 1920×1080 同名覆盖 `final/` 与 `placeholder/` | ✅ 已覆盖。`bg_alchemy` 源为 1100×640，先居中裁到 16:9 再放大，否则炉子横向拉宽 3% |
| 20 张 `contact_*.png` | 192×240 同名覆盖；CSS 已是 `width:58px;height:72px;object-fit:contain`，无需改样式 | ✅ 已覆盖。颜色与 alpha 分开缩放，避免透明边缘出白边 |

两个都是 `scripts/upscale_assets.py` 一次跑完，可随时重跑（幂等，已是目标尺寸会跳过）。

> **CSS 显示尺寸与文档口径不一致**：需求文档 §30.5 写「CSS 显示 96×120」，实际 `global.css:889` 是 `.contact-avatar { width:58px; height:72px; }`。因为用了 `object-fit: contain`，图片变大只影响清晰度、不影响布局，所以不冲突；但**断言不要拿 96/120 去比对 CSS**，会误判。

### 12.3 占位图（**已完成**）

`scripts/gen_placeholder_assets.py` 的 `BANNERS` 只处理 `bg_*`，因此新增前缀的占位图另写了 `scripts/gen_v227_placeholder.py`，覆盖 `act_*`（5）、`ending_*`（4）、`portrait_npc_*`（3）、`seal_*`（3）、`tile_paper`（1）共 16 张。

- 场景类占位沿用既有「同心圆 + 标题 + 占位说明」；
- **透明底素材（立绘、朱印）的占位也保持透明**，否则缺图时会在宣纸上压出一块实色方块；
- 占位图规格必须与正式图同尺寸，否则审计的尺寸断言会失败。

---

## 十三、断言与自检

`scripts/selfcheck.mjs` 追加（放在图片审计之前）：

```js
// v2.27 视觉层
check('撤掉全局白描边', () => !/html,\s*body,\s*#root\s*\{[^}]*text-shadow/.test(css));
check('场景层组件存在', () => app.includes('SceneBackdrop'));
check('纸面为半透明', () => /\.app-shell\s*\{[^}]*background:\s*rgba\(243,\s*241,\s*232,\s*\.9/.test(css));
check('主题层已引入', () => mainSrc.includes('theme-v227.css'));
check('页面无页首横幅', () => !/PageBanner[^>]*height=\{9[0-9]\}/.test(allTsx));
check('立绘降级路径存在', () => portraitSrc.includes('portrait-slot--fallback'));
check('动效尊重 reduced-motion', () => (css.match(/prefers-reduced-motion/g) || []).length >= 3);
check('卡片已去四边框', () => !/\.card\s*\{[^}]*border:\s*1px solid var\(--line\)/.test(css));
```

三条**必须实测**、无法靠断言保证的：

1. 1920×1080 窗口下无横向滚动条
2. `prefers-reduced-motion: reduce` 下切换页面无位移
3. 纸面叠底图后的正文对比度 ≥ 7:1（取色实测，截图存档）

---

## 十四、执行顺序与回滚

| 步 | 动作 | 验证 |
|---|---|---|
| 1 | 建 `theme-v227.css` 并在 `main.tsx` 引入（空文件） | `npm run build` 通过 |
| 2 | 删全局 `text-shadow`、改 `.card` 边框 → 仅此一步就能看出变化 | 肉眼比对截图 |
| 3 | 加 `SceneBackdrop` + `sceneImageName`，10 个页面去页首横幅 | 每页都有底图，无 92px 横条 |
| 4 | `.app-shell` 纸面化 + `PaperPanel` 纸纹 | 1280 / 1920 两档窗口检查 |
| 5 | 顶栏、导航深底化（两套类名都覆盖） | 黑市徽章等特殊态不丢色 |
| 6 | `useStagger` + `pageIn` + `useCountUp` | 切换与入场有过渡 |
| 7 | `PortraitSlot` + 降级 → 接访客页 | 缺图时也能看到「人」 |
| 8 | `ActIntro` + `WeatherLayer` | 幕切换播放一次、刷新不重播 |
| 9 | 设置项两个开关 | 关掉后动画/纸纹立即消失 |
| 10 | 新资源覆盖与新增，跑 `audit:assets` | 零引用 0、尺寸断言全过 |

**回滚**：删 `main.tsx` 里 `theme-v227.css` 的一行引入，恢复 `global.css` 被删的两段（`text-shadow`、`.card` 边框），即回到 v2.26 视觉。**不要**把回滚做成运行期开关，`theme-v227.css` 整体移除才是干净的回退点。

---

## 十五、与 v2.26 的合入顺序

`v2.26` 的 CR-28（`ui_*` 图标接线）改的是顶栏、导航、品阶标签，与本轮 §4 落在同一批 DOM 上。

**建议顺序**：先合 `v2.26`（CR-01~CR-28）→ 再合 `v2.27`。反过来会出现顶栏改两遍、`selfcheck` 断言互相打架。

若必须并行，约定：`v2.27` 只改 `theme-v227.css` 与新增组件，**不碰** `ui_*` 相关 JSX。

---

## 十六、实施记录（v2.27 落地时与原计划的差异）

以下 8 条是编码时对文档做出的调整，均在真机截图与校验后确认，**回退时一并看这一节**。

| # | 原计划 | 实际做法 | 原因 |
|---|---|---|---|
| 1 | `PaperPanel` 包裹 `children` | `PaperPanel` 只渲染一个空的绝对定位层 | `.app-shell` 是 grid 容器，包一层 div 会打断 `grid-area`（info/nav/main/side 全部失效）。改为 `position:absolute` + `z-index:5` + `mix-blend-mode:multiply` 的独立层，压在内容之上而非之下 |
| 2 | 立绘底部压 56px 纸色渐变 | 改用 `mask-image` 淡出 | 纸色实心块压在半透明纸上，会显出一块「更白的补丁」；mask 是真的把图淡成透明 |
| 3 | `ActIntro` 用「stage>1 + sessionStorage 已播」判定 | 改为「stage 变大那一刻」 | 前一版会在读档进第二幕时再播一遍「第二幕」。用 `prevStageRef` 比较前后值，首次进入（prev 为 null）不播 |
| 4 | `.app-shell` 1280 → 1180 | 1180 → **1120**，带右栏 1440 → **1380** | 1440 在 1600 窗口下几乎铺满，场景只剩 80px；1120/1380 时两侧各留约 110–240px，纵深才看得出来 |
| 5 | `.card` 左侧色条 3px | **4px** | 3px 在浅纸底上几乎看不出是「贴条」，4px 才立得住；同时卡片圆角 3 → 2，更接近纸条 |
| 6 | 顶栏只是换深色底 | 加 `margin: -20px -26px 14px` 贴到纸片边缘 | 否则读作「纸里又嵌了一个深色盒子」；贴边后是一条「印在纸上横额」，与纸面同构 |
| 7 | `PortraitSlot` 只接 `npc` / `contactId` | 增加 `imageName` 直传 | 访客按名字取图（`visitor_XX`），不属人脉 4 人也非固定 NPC；不传会错误降级到 `contact_01`（仙盟执事），语义就错了 |
| 8 | `PageBanner` 删除 | 保留组件、默认 `height=0` 早退 | 留一个显式入口：将来某页想临时恢复页首图，传 `height>=60` 即可，不必重写 |

### 16.1 测试脚本的两处修正（非功能回归）

- `ui-audit.mjs` 的 **A-04 行3 资源条视觉**：原断言写死背景须含纸色 `251`。v2.27 把资源条改成深底上的微亮条（`rgba(255,255,255,.055)`），色值必然变。改为校验「有底、有边框、有圆角、撑满宽度」，容差 6 → 60（顶栏新增左右 26px 内边距）。
- `ui-audit.mjs` 的 **运单浮窗折叠**：`sanxiu_dock_collapsed` 是持久化的，上一轮跑完留 `'1'`，下一轮开场浮窗就是折叠态 → 点击变「展开」→ 断言必错，连带 v2.23「移除失败运单」也找不到按钮。修法是在注入 mock 存档时一并 `removeItem`，让脚本幂等。

这两条是脚本自身的状态残留，**与 v2.27 的视觉改动无关**；但不清掉会表现为「改完代码后巡检挂了」，容易误判。

### 16.2 版本号

`2.25 → 2.27`，同步点共 16 处：`version.json`、`package.json`、`src/data/initialState.json`、`src/engine/state.ts` 的 `migrate()`，以及 `scripts/{selfcheck.mjs,e2e.cjs,ui-audit.mjs}` 内的 12 条版本断言。

### 16.3 仍未接线的资源

`ending_*`（4 张）、`seal_xianmeng` / `seal_momen`（2 张）、`tile_paper`（1 张）已入库并有映射函数，页面尚未引用。结局页目前仍用旧版式 —— 接结局插画属下一轮（需要先定「结局页要不要整屏插画 + 竖排结局名」的版式）。图片审计因此仍有 78 张在 `PENDING` 白名单内。
