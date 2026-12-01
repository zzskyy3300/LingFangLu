# WorkBuddy 交付 · 变更说明 · v2.30

## 一句话

修复左侧菜单栏整体下沉 150px、顶部空出一块的布局 bug；顺带修掉右栏在长页滚动时被顶栏遮挡的问题。

## 根因

`global.css` 的 `.nav-rail` 写的是 `position: sticky; top: 150px`（sticky 下 `top` 是吸附阈值）。v2.28 做立轴铜轴时把该选择器改成 `position: relative`，**漏清 `top: 150px`** —— relative 下 `top` 变成真实位移，左栏被整体下推 150px。

对照实验（CDP 实测，1920×1080）：

| 注入条件 | 左栏 top | 主内容 top | 差值 |
|---|---|---|---|
| 基线 | 331 | 181 | +150 |
| `top: auto` | 181 | 181 | 0 |
| `position: static` | 181 | 181 | 0 |

## 改动清单

### `src/styles/global.css`

```css
.app-shell.in-game .nav-rail {
  position: sticky; top: calc(var(--gib-h, 170px) + 8px); align-self: start;
  max-height: calc(100vh - var(--gib-h, 170px) - 24px); overflow-y: auto;
}
```

```css
.app-shell.in-game .side-column {
  position: sticky; top: calc(var(--gib-h, 170px) + 8px);
}
```

### `src/styles/grammar-v228.css`

`.nav-rail` 的 `position: relative` 改回 `sticky`（铜轴仍走 `background-image`，不受影响）。**必须改**，否则本层会盖掉 global.css 的 sticky。

### `src/App.tsx`

```tsx
const shellRef = useRef<HTMLDivElement>(null);
const [gibHeight, setGibHeight] = useState(170);
useEffect(() => {
  const shell = shellRef.current;
  if (!shell) return;
  const bar = shell.querySelector('.global-info-bar');
  if (!bar) return;
  const read = () => {
    const h = Math.round(bar.getBoundingClientRect().height);
    if (h > 0) setGibHeight(h);
  };
  read();
  const ro = new ResizeObserver(read);
  ro.observe(bar);
  return () => ro.disconnect();
}, [showInfoBar, showTitle, playing]);
```

并写回 `style={{ '--corner-art': cornerArt, '--gib-h': `${gibHeight}px` }}`。

顶栏高度实测在 169px ↔ 223px 之间波动（通知条出现/消失），写死数值必然对不上，故用 `ResizeObserver` 实时跟随。

### `scripts/selfcheck.mjs`

新增第 14 段「v2.30 左栏顶对齐」，6 条断言：左栏无残留 `top:150px`、改为 sticky+动态 top、v2.28 层无 relative、`ResizeObserver` 注入存在、`shellRef` 写回存在、右栏同步跟随。

> 注意：断言正则只认**声明行**（`^\s*top:\s*150px\s*;`），不能匹配注释里的说明文字。

### `scripts/ui-audit.mjs`

新增 2 条运行时断言：
- `[v2.30 左栏顶对齐]` —— 左栏与主内容区差值 ≤ 2px 且不被顶栏遮；
- `[v2.30 左栏滚动常驻]` —— 滚动 600px 后左栏仍吸在顶栏下方。

### 版本号

四处同步至 `2.30`：`version.json` / `package.json` / `src/data/initialState.json` / `src/engine/state.ts`；`scripts/e2e.cjs`、`scripts/ui-audit.mjs`、`scripts/selfcheck.mjs` 内的版本断言同步更新。

## 验证结果

| 环节 | 结果 |
|---|---|
| `npx tsc --noEmit` | 通过 |
| `node scripts/selfcheck.mjs` | **548 PASS / 0 FAIL** |
| `node scripts/e2e.cjs` | **138 PASS / 0 FAIL** |
| `node scripts/ui-audit.mjs` | **0 个 ❌** |
| `npm run build` | 通过 |
| 打包产物冒烟 | 主页 `railGapVsMain: 0`；榜文墙滚 700px 后 `railTop 177 ≥ barBottom 169` |

## 交付

- `release/LingFang_v2.30/` —— **整目录拷贝，勿单独拷 exe**（单拷 exe 会缺 `ffmpeg.dll` 启动失败）。
- 对比图与实拍：`docs/v2.30_左栏对齐/`
