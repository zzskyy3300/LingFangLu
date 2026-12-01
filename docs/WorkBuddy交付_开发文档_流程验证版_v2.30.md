# WorkBuddy 交付 · 开发文档（流程验证版）· v2.30

## 一、改动文件总览

| 文件 | 改动 | 性质 |
|---|---|---|
| `src/styles/global.css` | `.nav-rail` / `.side-column` 的 `top` 改动态 | 修复 |
| `src/styles/grammar-v228.css` | `.nav-rail` 的 `position: relative` → `sticky` | 修复 |
| `src/App.tsx` | `ResizeObserver` 实测顶栏高度 → `--gib-h` | 新增 |
| `scripts/selfcheck.mjs` | 新增第 14 段断言（6 条） | 测试 |
| `scripts/ui-audit.mjs` | 新增 2 条运行时断言 | 测试 |
| `version.json` / `package.json` / `src/data/initialState.json` / `src/engine/state.ts` | 2.29 → 2.30 | 版本 |
| `scripts/e2e.cjs` / `scripts/ui-audit.mjs` / `scripts/selfcheck.mjs` | 版本断言同步 | 版本 |

## 二、CSS 层叠要点

样式引入顺序（`src/main.tsx`）：

```text
global.css → theme-v227.css → tokens.css → grammar-v228.css → grammar-v229.css
```

`grammar-v228.css` 在 `global.css` **之后**，且选择器特异性相同（`.app-shell.in-game .nav-rail` = 0,3,0），因此**后写的声明覆盖先写的**。

这正是本 bug 的成因：`grammar-v228` 把 `position` 改成 `relative` 生效了，但 `global.css` 的 `top: 150px` 没人覆盖，两个属性拼在一起构成了「相对定位 + 真实位移」。

**教训**：改动 `position` 时必须连带审计 `top/right/bottom/left`，它们在 `relative` 与 `static/sticky` 下语义完全不同：

| position | `top` 的语义 |
|---|---|
| `static` | 无效 |
| `relative` | **相对原位的真实位移** |
| `sticky` | 吸附阈值 |
| `absolute/fixed` | 距包含块/视口的距离 |

## 三、为什么用 `ResizeObserver` 而不是写死数值

顶栏 `.global-info-bar` 内含 4 行（月份天气 / 阶段进程 / 资源条 / 证据听证）+ 可选的 `NoticeBar` 通知条。实测：

| 状态 | 顶栏高度 |
|---|---|
| 无通知条 | 169px |
| 有通知条 | 223px |

若写死 `top: 180px`，通知条一出现，右栏/左栏就会被顶栏压住 43px。故：

```tsx
const [gibHeight, setGibHeight] = useState(170);
useEffect(() => {
  const bar = shellRef.current?.querySelector('.global-info-bar');
  if (!bar) return;
  const read = () => { const h = Math.round(bar.getBoundingClientRect().height); if (h > 0) setGibHeight(h); };
  read();
  const ro = new ResizeObserver(read);
  ro.observe(bar);
  return () => ro.disconnect();
}, [showInfoBar, showTitle, playing]);
```

依赖数组含 `showInfoBar / showTitle / playing`：顶栏在这些状态切换时会挂载/卸载，需重新查询元素（`ResizeObserver` 不会在元素被移除时触发）。

## 四、调试手法（可复用）

### 4.1 CDP 几何实测

`Runtime.evaluate` 取 `getBoundingClientRect()`，比看截图量像素精确得多：

```js
const rr = rail.getBoundingClientRect(), mr = main.getBoundingClientRect();
gapVsMain = Math.round(rr.top - mr.top);
```

### 4.2 对照实验定位 CSS 根因

怀疑某条属性时，**注入 CSS 覆盖变量**，逐个观察：

```js
// 依次注入：top:0 / top:auto / position:static / position:relative / sticky+top:0
// 每次 measure() 后记录 railTop 与 mainTop
```

根因假设被「差值恰好等于被怀疑的数值」这一巧合闭合确认，比读代码猜测可靠得多。

### 4.3 注入时的坑

**每次注入必须替换整个 `<style>` 元素**，不能连续 `append`。本轮曾因第二次注入覆盖了第一次的 `min-height:2200px`（用来造长页面），导致 `scrollY` 恒为 0，一度误判「页面不可滚动」。修正做法：把多条规则拼进同一个 CSS 字符串一次注入。

## 五、验证链

```bash
cd D:/zs/WINproject/LinFangLu
npx tsc --noEmit
node scripts/selfcheck.mjs          # 548 PASS / 0 FAIL
node scripts/e2e.cjs                # 138 PASS / 0 FAIL
npm run build
node scripts/package-portable.mjs   # -> release/LingFang_v2.30/

# UI 巡检（需先起带调试端口的 Electron）
AUDIT_PORT=9231 node scripts/ui-audit.mjs
```

Electron 启动须清环境变量：

```bash
env -u ELECTRON_RUN_AS_NODE ./release/LingFang_v2.30/LingFang_v2.30.exe \
  --remote-debugging-port=9232 \
  --disable-backgrounding-occluded-windows --disable-renderer-backgrounding \
  --disable-background-timer-throttling
```

## 六、回归防护

| 层级 | 断言 | 防的是 |
|---|---|---|
| selfcheck | 左栏无残留 `top:150px` 声明行 | 层叠残留复发 |
| selfcheck | v2.28 层无 `position: relative` 声明行 | 该层再次覆盖 sticky |
| selfcheck | `ResizeObserver` + `shellRef` 存在 | 动态高度逻辑被删 |
| selfcheck | 右栏 top 含 `var(--gib-h)` | 右栏回退为写死值 |
| ui-audit | 左栏与主内容差值 ≤ 2px | 任何层造成偏移 |
| ui-audit | 滚动 600px 后左栏 ≥ 顶栏底 | 吸附失效 |

selfcheck 正则务必只匹配**声明行**（`/^\s*top:\s*150px\s*;/m`），否则会误报注释中的说明文字（本轮踩过）。

## 七、交付

- `release/LingFang_v2.30/` —— **整目录拷贝，勿单独拷 exe**。
- 对比图与实拍：`docs/v2.30_左栏对齐/`。
