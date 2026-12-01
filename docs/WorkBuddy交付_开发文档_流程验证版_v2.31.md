# 《散修灵坊录》v2.31 开发文档 —— 资源接线（52 张）

> 日期：2026-12-01
> 对应需求文档：`WorkBuddy交付_需求文档_流程验证版_v2.31.md`
> 状态：开发完成

---

## 一、文件改动总览

| 文件 | 改动 | 性质 |
|---|---|---|
| `src/engine/assetNames.ts` | 新增 6 组映射函数 | 新增 |
| `src/components/GlobalInfoBar.tsx` | 顶栏 4 资源图标 + 天时图标 | 修改 |
| `src/components/NavRail.tsx` | 18 枚菜单图标 | 修改 |
| `src/components/FormationGrid.tsx` | 阵材图（格子 + 组件栏） | 修改 |
| `src/components/ProductIcon.tsx` | 品质实物角标 | 修改 |
| `src/components/AlchemyTable.tsx` | 丹房天时图标 | 修改 |
| `src/components/AccountRoom.tsx` | 账房天时图标 | 修改 |
| `src/styles/global.css` | `.res-icon` 改图片、左栏 170→196px、阵材样式 | 修改 |
| `src/styles/theme-v227.css` | 深底图标亮边 | 修改 |
| `src/styles/grammar-v229.css` | v2.31 图标样式段 | 新增段 |
| `scripts/asset-audit.mjs` | EXPAND 补 3 项 + PENDING 白名单收口 | 修改 |
| `scripts/selfcheck.mjs` | 新增第 15 段（CR-53 ~ CR-63） | 新增 |
| `scripts/ui-audit.mjs` | 新增 2 条运行时断言 | 新增 |
| `version.json` / `package.json` / `initialState.json` / `state.ts` | 2.30 → 2.31 | 修改 |

---

## 二、`src/engine/assetNames.ts` —— 映射函数

全部追加在 `paperTileName` 之后，与既有风格一致。

### 2.1 资源图标

```ts
export const RES_ICON_IDS = {
  tainted: 'ui_res_causal.png',
  clean:   'ui_res_incense.png',
  merit:   'ui_res_merit.png',
  karma:   'ui_res_karma.png',
} as const;
export type ResKey = keyof typeof RES_ICON_IDS;
export const resIconName = (k: ResKey): string => RES_ICON_IDS[k];
```

### 2.2 天时图标 —— **按中文名映射，不按下标**

```ts
const WEATHER_ICON_IDS: Record<string, string> = {
  灵雨如酥: 'ui_weather_01.png',
  灵风拂柳: 'ui_weather_02.png',
  骄阳灼灵: 'ui_weather_03.png',
  地气蒸腾: 'ui_weather_04.png',
  金风肃灵: 'ui_weather_05.png',
  月蚀天晦: 'ui_weather_06.png',
  雷雨洗尘: 'ui_weather_07.png',
  流火铄金: 'ui_weather_08.png',
  天高云阔: 'ui_weather_09.png',
  寒露凝霜: 'ui_weather_10.png',
  玄雪封灵: 'ui_weather_11.png',
  岁暮天寒: 'ui_weather_12.png',
};
export function weatherIconName(weather: string, month: number): string {
  const hit = WEATHER_ICON_IDS[weather];
  if (hit) return hit;
  const m = Math.min(12, Math.max(1, month));
  return `ui_weather_${String(m).padStart(2, '0')}.png`;
}
```

> **为什么按名字不按下标**：`WeatherLayer.tsx:5` 明确写了这条约定 ——
> "数据顺序将来可能调整，按名字映射才稳"。月份下标与天时名的当前顺序一致
> （已核对 `months.json` 与 v2.26 开发文档的 12 项完全吻合），但按下标是脆的。

### 2.3 阵材图

```ts
const COMPONENT_IMAGE_IDS: Record<string, string> = {
  C_WOOD_PLOT: 'component_wood.png',
  C_DRY_RACK:  'component_dry_rack.png',
  C_FURNACE:   'component_furnace.png',
  C_SPRING:    'component_spring.png',
  C_THUNDER:   'component_thunder.png',
  C_MOON:      'component_moon.png',
  C_RED:       'component_red.png',
};
export function componentImageName(componentId: string): string {
  return COMPONENT_IMAGE_IDS[componentId] ?? 'component_wood.png';
}
```

### 2.4 导航图标 —— **键名与图名不同名的坑**

```ts
const NAV_ICON_IDS: Record<string, string> = {
  hub: 'ui_nav_hub.png',
  customer: 'ui_nav_customer.png',
  goods: 'ui_nav_goods.png',
  karma: 'ui_nav_karma.png',
  alchemy: 'ui_nav_alchemy.png',
  codex: 'ui_nav_codex.png',
  garden: 'ui_nav_garden.png',      // ⚠ page 名是 herbShop，图名是 garden
  disciples: 'ui_nav_disciples.png',
  merit: 'ui_nav_merit.png',
  contract: 'ui_nav_contract.png',
  market: 'ui_nav_market.png',
  courier: 'ui_nav_courier.png',
  contacts: 'ui_nav_contacts.png',
  visitor: 'ui_nav_visitor.png',
  reputation: 'ui_nav_reputation.png',
  relief: 'ui_nav_relief.png',
  settings: 'ui_nav_settings.png',
  month: 'ui_nav_month.png',        // 底部「月末账期（自动）」，不是页面
};
export const navIconName = (key: string): string | null => NAV_ICON_IDS[key] ?? null;
```

> **`herbShop → garden`**：药材园的 page id 是 `herbShop`，图标文件名是 `ui_nav_garden.png`。
> 不是 `ui_nav_herbShop`。这与 v2.26 开发文档的对照表一致。

### 2.5 品质图标 —— **不补零**

```ts
export const qualityIconName = (quality: number): string =>
  `ui_quality_${Math.min(6, Math.max(1, Math.round(quality)))}.png`;
```

> **⚠ 命名坑**：文件名是 `ui_quality_1` ~ `ui_quality_6`（一位数**不补零**）。
> 补零成 `ui_quality_02` 会 404 → `AssetImage` 的 `onError` 静默落到 placeholder，
> 画面上是空白方块。**本轮实际踩过这个坑**，已加断言 CR-53 防回归。

---

## 三、组件改动

### 3.1 `GlobalInfoBar.tsx`

```tsx
// 行1 天时
<span className="gib-weather">
  <AssetImage name={weatherIconName(weather, state.month)} className="gib-weather-icon" alt="" />
  {weather}
</span>

// 行3 资源条（四项）
<span className="res" title={lore.tooltips.tainted}>
  <AssetImage name={resIconName('tainted')} className="res-icon" alt="" /> 因果 <b>{tainted}</b>
  ...
</span>
```

`res-icon` 类名保留（复用既有选择器），但语义从「圆点」变成「图片」。

### 3.2 `NavRail.tsx`

新增 `ICON_FOR_PAGE` 表（page → 图标键）与 `NavIcon` 子组件：

```tsx
function NavIcon({ iconKey }: { iconKey: string }) {
  const name = navIconName(iconKey);
  if (!name) return null;
  return <AssetImage name={name} className="nav-icon" alt="" />;
}
```

每个按钮内插入 `<NavIcon iconKey={...} />`。**图标在文字之前**（中文界面视觉重心在左）。

`ICON_FOR_PAGE` 负责把 page id 翻成图标键 —— 因为 `herbShop` 的图标键是 `garden`，
直接把 page id 传给 `navIconName` 会落空。

### 3.3 `FormationGrid.tsx`

格子内三行：

```tsx
<span className="elem">{elementName(cell.element)}</span>
{comp && (
  <>
    <AssetImage name={componentImageName(comp.id)} className="formation-comp-img" alt="" />
    <span className="comp">{comp.name}</span>
  </>
)}
```

组件栏 chip 横排：

```tsx
<AssetImage name={componentImageName(c.id)} className="component-chip-img" alt="" />
<span className="component-chip-text">
  {c.name} <span className="muted">[{elementName(c.element)}]</span>
</span>
```

> ⚠ 该组件当前是死代码，见需求文档 §五。

### 3.4 `ProductIcon.tsx`

```tsx
const frame = quality && quality >= 2 ? `quality_frame_${Math.min(quality, 6)}.png` : '';
const hasQuality = typeof quality === 'number' && quality >= 1;
const badgeSize = size >= 48 ? 22 : Math.max(14, Math.round(size * 0.42));
...
{showFrame && hasQuality && (
  <AssetImage name={qualityIconName(quality)}
    className={`product-icon-quality ${quality >= 5 ? 'sparkle' : ''}`}
    alt="" style={{ width: badgeSize, height: badgeSize }} />
)}
```

**三处设计决策**：

1. **保留 `quality_frame_N`**：它是"丹药外框"（框住丹药），`ui_quality_N` 是"品阶物"（右下角标）。
   两者分工明确 —— v2.26 开发文档 §2061 明确要求 `quality_frame_*` **保留且不得删**。
2. **`quality < 2` 现在也显示角标**：原逻辑 `quality >= 2` 才画框，导致 1 档（还有 `quality_frame_1`
   不存在这一事实）完全是裸的。1 档是"下品"，有 `ui_quality_1` 却不用是信息缺失。
3. **角标尺寸随 `size` 缩放**：默认 56px 图用 22px 角标；`size=32` 时角标 14px，
   避免小图上糊一个大角标。

### 3.5 `AlchemyTable.tsx` / `AccountRoom.tsx`

页内天时图标：

```tsx
// AlchemyTable
<span className="tag">
  <AssetImage name={weatherIconName(weather, state.month)} className="inline-weather-icon" alt="" />
  {weatherTag}
</span>

// AccountRoom
<b className="inline-weather">
  <AssetImage name={weatherIconName(weather, state.month)} className="inline-weather-icon" alt="" />
  {weather}
</b>
```

---

## 四、CSS 改动

### 4.1 `global.css` —— `.res-icon` 从圆点改图片

```css
/* 改前 */
.res-icon { width: 16px; height: 16px; border-radius: 50%; display: inline-block; background: var(--teal); }
.res-icon.tainted { background: #7a4b6b; }  /* ... 4 条配色 */ 

/* 改后 */
.res-icon {
  width: 16px; height: 16px; display: inline-block;
  object-fit: contain; flex: none; vertical-align: -2px;
}
```

四个配色规则一并删除（颜色已由图片承载）。

### 4.2 `global.css` —— 左栏加宽

```css
.app-shell.in-game.has-nav {
  grid-template-areas: "info info" "nav main";
  grid-template-columns: 196px minmax(0, 1fr);   /* 原 170px */
}
.app-shell.in-game.has-nav.with-assistant {
  grid-template-columns: 196px minmax(0, 1fr) 260px;   /* 原 170px */
}
```

> **为什么必须加宽**：170px 下加图标后，「玄圃玉小世界」（7 字 + 21px 图标）
> 与「月末账期（自动）」（8 字 + 图标）都超出可用宽度，被挤成两行
> （实拍确认：标题占 2 行、左栏高度 767px）。加宽到 196px 后全部单行，高度降到 731px。

### 4.3 `global.css` —— 阵材样式

```css
.formation-cell .formation-comp-img {
  width: 42px; height: 42px; flex: none; object-fit: contain;
  margin: 2px 0 1px;
}
.formation-cell:has(.formation-comp-img) .elem { font-size: 12px; }

.component-chip { display: inline-flex; align-items: center; gap: 7px; }
.component-chip .component-chip-img { width: 30px; height: 30px; flex: none; object-fit: contain; }
.component-chip .component-chip-text { white-space: nowrap; line-height: 1.35; }
```

`.formation-cell` 是 `aspect-ratio: 1`（约 88px），加 42px 图后需确认不溢出 ——
`flex: none` + 固定高度保证图不参与伸缩。

### 4.4 `theme-v227.css` —— 深底亮边

```css
.app-shell.in-game .gib-weather { display: inline-flex; align-items: center; gap: 6px; }
.app-shell.in-game .gib-weather-icon {
  width: 18px; height: 18px; flex: none; object-fit: contain;
  filter: drop-shadow(0 0 3px rgba(0, 0, 0, .55));
}
.app-shell.in-game .gib-topbar .res-icon {
  filter: drop-shadow(0 0 3px rgba(0, 0, 0, .6));
}
```

> **为什么必须有亮边**：因果（深紫涡纹）与业障（暗红）两张图本身色暗，
> 直接放深墨底上会糊掉。`drop-shadow` 黑色外扩相当于给图标描了圈暗边。

### 4.5 `grammar-v229.css` —— v2.31 新增段

放在最后一层（层叠顺序：`global → theme-v227 → tokens → grammar-v228 → grammar-v229`），
确保覆盖 v2.27/v2.28 的既有规则。

**左栏图标**：

```css
.app-shell.in-game .nav-rail button { display: inline-flex; align-items: center; gap: 8px; }
.app-shell.in-game .nav-rail .nav-icon {
  width: 19px; height: 19px; flex: none; object-fit: contain;
  opacity: .82;
  filter: drop-shadow(0 0 2px rgba(0, 0, 0, .55));
  transition: opacity .15s ease, filter .15s ease;
}
.app-shell.in-game .nav-rail button:hover:not(:disabled) .nav-icon,
.app-shell.in-game .nav-rail button.active .nav-icon {
  opacity: 1;
  filter: drop-shadow(0 0 4px rgba(176, 139, 62, .55));
}
.app-shell.in-game .nav-rail .nav-group-title .nav-icon { width: 21px; height: 21px; opacity: .92; }
@media (max-width: 1100px) {
  .app-shell.in-game .nav-rail .nav-icon { width: 15px; height: 15px; }
  .app-shell.in-game .nav-rail .nav-group-title .nav-icon { width: 16px; height: 16px; }
}
```

**品质角标** —— **必须显式覆盖 `inset` 与尺寸**：

```css
.product-icon img.product-icon-quality {
  position: absolute;
  inset: auto;              /* ⚠ .product-icon img 有 inset:0 的通用规则 */
  right: -7px; bottom: -7px;
  width: 22px; height: 22px;
  object-fit: contain;
  z-index: 3;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, .45));
  pointer-events: none;
}
.product-icon img.product-icon-quality:not(.sparkle) {
  filter: drop-shadow(0 0 2px rgba(255, 252, 240, .95)) drop-shadow(0 1px 2px rgba(0, 0, 0, .45));
}
```

> **⚠ 特异性坑**：`global.css` 有 `.product-icon img { position: absolute; inset: 0; width: 100%; height: 100%; }`
> —— 通用规则。若角标选择器写成 `.product-icon-quality`（0,1,0）会输给 `.product-icon img`（0,1,1），
> 图被撑满整个丹药框。必须写成 `.product-icon img.product-icon-quality`（0,2,1）才压得住。

> **浅色描边的作用**：绝品（6 档）的金珠角标与 `quality_frame_6` 的金辉框颜色接近，
> 实拍发现两者糊在一起。加一圈 `rgba(255,252,240,.95)` 的浅描边把两者分开。

**左栏不折行**：

```css
.app-shell.in-game .nav-rail .nav-group-title { white-space: nowrap; }
.app-shell.in-game .nav-rail button:last-child { white-space: nowrap; }
```

---

## 五、`scripts/asset-audit.mjs` 变更

### 5.1 EXPAND 展开表补 3 项

```js
'act_':        () => [1, 2, 3, 4, 5].map(i => `act_0${i}.webp`),
'ui_weather_': () => [ '灵雨如酥', '灵风拂柳', ... '岁暮天寒' ]
                   .map((_, i) => `ui_weather_${String(i + 1).padStart(2, '0')}.png`),
'ui_quality_': () => [1, 2, 3, 4, 5, 6].map(q => `ui_quality_${q}.png`),
```

补完后「无法穷举的模板前缀」只剩 `portrait_npc_`。

### 5.2 PENDING 白名单收口

移除 `ui_*`（40）、`component_*`（7）、`act_*`（5），保留 19 张：

```js
const PENDING = [
  // A9：16 张新客户头像，待扩 CONTACT_IDS 为 20 条
  ...Array.from({ length: 16 }, (_, i) => `contact_${String(i + 5).padStart(2, '0')}.png`),
  // CR-30：三位固定 NPC 立绘，待确定出场位
  ...['portrait_npc_steward', 'portrait_npc_demon', 'portrait_npc_assistant'].map(n => `${n}.png`),
];
```

---

## 六、`scripts/selfcheck.mjs` 新增第 15 段

CR-53 ~ CR-63 共 11 条：

| 编号 | 断言 | 防的是什么回归 |
|---|---|---|
| CR-53 | 品质图标文件名不补零 | `ui_quality_02` → 404 落 placeholder |
| CR-54 | 天时按 12 个中文名映射 + 回退路径补零 | 改回按下标映射 |
| CR-55 | 顶栏 4 资源 + 天时图标接入 | 图标被移除 |
| CR-56 | 18 个导航图标映射齐全 | 映射漏项（如 `herbShop→garden` 写错） |
| CR-57 | 阵材映射与调用就位 | 映射丢失 |
| CR-58 | 品质角标 + `quality>=1` 也显示 | 恢复成 `quality>=2` 的裸奔逻辑 |
| CR-59 | 丹房与账房接入天时图标 | 页内图标被移除 |
| CR-60 | 左栏 196px + 不折行 | 改回 170px 导致折行 |
| CR-61 | EXPAND 含 act_/ui_weather_/ui_quality_ | 审计又把它们误判成待接线 |
| CR-62 | PENDING 白名单剩 19 张 | 白名单又涨回去 |
| CR-63 | 已接线图组不在白名单里 | 白名单里残留已接线图 |

**CR-62 的计数坑**：白名单里有嵌套的 `]`（`Array.from({length:16})`），
非贪婪正则 `const PENDING = \[([\s\S]*?)\n\];` 会在中途截断。改为**逐行扫描**找顶层 `];`，
且计数不能数 `.png` 字面量（`portrait_npc_*` 是模板串 `${n}.png`），
改为「contact 的 `length:16` + portrait 的字面量个数」。

---

## 七、`scripts/ui-audit.mjs` 新增 2 条运行时断言

```js
// CR-64：图标必须真的加载出来
const imgs = [...document.querySelectorAll('.gib-topbar .res-icon, .gib-weather-icon, .nav-rail .nav-icon')];
const broken = imgs.filter(i => !(i.complete && i.naturalWidth > 0));
const ph = imgs.filter(i => i.getAttribute('src').includes('/placeholder/'));
// 断言：total >= 20 && broken === 0 && ph === 0

// CR-65：左栏按钮不应折行
const wrapped = btn.filter(b => b.getBoundingClientRect().height > lineHeight * 1.9);
// 断言：wrapped === 0
```

> **CR-64 为什么同时查 placeholder**：`AssetImage` 的 `onError` 会静默把 `final/` 换成 `placeholder/`。
> 只查 `naturalWidth > 0` 查不出"文件名写错"—— placeholder 也能加载成功。
> 必须查 `src` 里有没有 `/placeholder/`。

---

## 八、验证结果

| 环节 | 命令 | 结果 |
|---|---|---|
| 类型检查 | `npx tsc --noEmit` | 通过 |
| 自检 | `node scripts/selfcheck.mjs` | **564 PASS / 0 FAIL**（原 548，新增 16 条） |
| 端到端 | `node scripts/e2e.cjs` | **138 PASS / 0 FAIL** |
| UI 巡检 | `AUDIT_PORT=9235 node scripts/ui-audit.mjs` | **0 个 ❌**（新增 2 条断言全过） |
| 资源审计 | `node scripts/asset-audit.mjs` | 在用 **229** / 待接线 **19** / 零引用 **0** |
| 构建 | `npm run build` | 通过 |
| 打包冒烟 | `release/LingFang_v2.31/` | 顶栏 4 图 + 左栏 18 图 + 品质角标全部 `ok: true` |

### 实拍数据（1920×1080）

| 指标 | 值 |
|---|---|
| 顶栏资源图标 | 4 张，`w=17px`，全部 `ok: true` |
| 顶栏天时图标 | `ui_weather_03.png`（第三月=骄阳灼灵），`ok: true` |
| 左栏图标 | 18 / 18，0 破图 |
| 左栏顶对齐 | `railTop 181 = mainTop 181`（v2.30 成果保持） |
| 左栏高度 | 731px（加宽前 767px） |
| 品质角标 | `ui_quality_2.png` / `ui_quality_6.png`，22×22，`ok: true` |
| 巡检断言 | 图标加载 23 张无破图；左栏 18 按钮全单行 |

---

## 九、本轮踩过的坑（备查）

### 9.1 品质图标补零 → 404 落 placeholder

`ui_quality_${String(q).padStart(2,'0')}.png` 生成了 `ui_quality_02.png`，
实际文件是 `ui_quality_2.png`。`AssetImage` 的 `onError` 静默换到 placeholder，
画面上是空白方块 —— **DOM 检查 `naturalWidth > 0` 仍为 true，必须查 src 路径**。
已加 CR-53 + 巡检 CR-64。

### 9.2 角标被通用规则撑满

`.product-icon img { inset: 0; width: 100%; height: 100% }`（特异性 0,1,1）
会压过 `.product-icon-quality`（0,1,0）。必须写 `.product-icon img.product-icon-quality`。

### 9.3 左栏加图标后文字折行

170px 宽度不够，实拍确认两处折行。加宽到 196px + `white-space: nowrap` 解决。
**这类"加元素导致布局溢出"的问题必须实拍确认，不能只看 CSS 推理。**

### 9.4 验证脚本注入的存档字段名与引擎不符

自造存档用 `productId` 写契约，引擎要的是 `requiredProduct` →
`getProductDef(undefined)` 抛 `Unknown product: undefined` → **React 白屏**。
排查方法：开 `Runtime.enable` 抓 `Runtime.exceptionThrown`。

> 教训：验证存档**直接复用 `ui-audit.mjs` 里已验证过的那份**，不要自造。

### 9.5 注入存档后被自动存档覆盖

`playing` 状态下 reload 会触发自动存档，把注入的存档冲掉。
必须先回到标题页再写 localStorage。

### 9.6 版本号 sed 的连带伤害

`sed 's/2\.30/2.31/g'` 把 `selfcheck.mjs` 里 20+ 处**历史版本断言**也改了，
导致 9 条 FAIL（断言值 2.31 但标签写 2.27，或反过来）。
最后逐条修正断言值 + 标签文字。

> 教训：版本号同步不要整文件 sed，要按文件按段精确替换。

---

## 十、命令速查

```bash
cd D:/zs/WINproject/LinFangLu
npx tsc --noEmit
node scripts/selfcheck.mjs
node scripts/e2e.cjs
node scripts/asset-audit.mjs
npm run build
node scripts/package-portable.mjs
AUDIT_PORT=9236 node scripts/ui-audit.mjs

# 启动打包版做实拍
env -u ELECTRON_RUN_AS_NODE ./release/LingFang_v2.31/LingFang_v2.31.exe \
  --remote-debugging-port=9236 --disable-backgrounding-occluded-windows \
  --disable-renderer-backgrounding --disable-background-timer-throttling
```

---

## 十一、下一步（待决策）

### 11.1 阵材玩法上线（发现于本轮）

`FormationGrid`（138 行）+ `engine/formation.ts`（209 行）= 347 行完整实现，
但**零 import**。需要补：
- `PLACE_COMPONENT` / `CLEAR_COMPONENT` action
- reducer 分支（写 `state.formation`）
- 页面入口（左栏加一项，或挂在丹卷下）
- `FormationGrid` 的 `onPlace` / `onClear` / `onCraft` 接线

工作量约等于新增一个玩法模块。**需单独立项。**

### 11.2 `portrait_npc_*`（3 张）方向

见需求文档 §6.1，四个方案 A/B/C/D，倾向 A（叙事弹窗立绘位）。

### 11.3 `contact_05~20`（16 张）方向

见需求文档 §6.2，四个方案 A/B/C/D，倾向 B（扩充 + 契约池联动）。
