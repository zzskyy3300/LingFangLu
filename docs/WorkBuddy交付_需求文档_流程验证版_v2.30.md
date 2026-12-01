# WorkBuddy 交付 · 需求文档（流程验证版）· v2.30

## 一、本轮起因

用户反馈：**「为什么左边的菜单栏要往下低一点，上半部分空个位置呢？」**

即左侧常驻菜单栏（`.nav-rail`）的顶部明显低于右侧主内容区顶部，左上方出现一大段无意义的空白。

## 二、根因定位（实测，非推测）

### 2.1 现象量化

在 v2.29 打包产物（1920×1080）中用 CDP 实测几何：

| 元素 | top | bottom | 高 |
|---|---|---|---|
| 顶栏 `.global-info-bar` | 0 | 169 | 169 |
| 主内容 `.game-main` | 181 | 690 | 509 |
| **左栏 `.nav-rail`** | **331** | 1060 | 729 |

左栏比主内容区低 **150px**。

### 2.2 成因链条

1. `global.css`（v2.12 时代）写的是：
   ```css
   .app-shell.in-game .nav-rail {
     position: sticky; top: 150px; align-self: start;
   }
   ```
   当时顶栏固定高约 150px，`top: 150px` 的本意是「**滚动时**吸附在顶栏下方」，不是让元素下移。

2. v2.28 做「左栏装裱立轴」时，`grammar-v228.css` 为了把铜轴画到 `background-image` 上，把该选择器改写为：
   ```css
   .app-shell.in-game .nav-rail { position: relative; ... }
   ```
   **`top: 150px` 没有被一并清掉。**

3. CSS 定位语义：`position: relative` 下 `top` 不是「吸附阈值」，而是**相对自身原位的真实位移**。于是左栏被整体下推 150px。

这是典型的「改了定位方式，忘了清定位偏移」的层叠残留 bug，不是设计意图。

### 2.3 对照实验（同一实例注入，覆盖变量）

| 注入条件 | 左栏 top | 主内容 top | 差值 |
|---|---|---|---|
| 基线（现状） | 331 | 181 | **+150** |
| `top: auto` | 181 | 181 | **0** ✅ |
| `position: static` | 181 | 181 | **0** ✅ |
| `sticky + top: auto` | 181 | 181 | 0 ✅ |

差值恰好等于误留的 `top: 150px`，改一处即归零，结论闭合。

## 三、附带发现的问题（同一根因族）

顶栏实测高度随「通知条」出现/消失在 **169px ↔ 223px** 之间波动。而：

- 右栏 `.side-column` 原为 `position: sticky; top: 8px` —— 长页（榜文墙、破产救济）向下滚动时，右栏会钻到顶栏底下**被遮住**（实测 `sideHiddenBehindBar: true`）。

## 四、需求（v2.30）

### CR-50 左栏顶对齐

- 左栏 `.nav-rail` 顶部必须与主内容区 `.game-main` 顶部对齐（差值 ≤ 2px）。
- 清除一切写死的 `top: 150px` 残留。
- 保留 v2.28 的立轴铜轴视觉（`background-image` 画轴，与定位方式无关，不受影响）。

### CR-51 顶栏高度动态注入

- 左栏/右栏的吸附偏移不能写死，须跟随顶栏**实测高度**。
- 顶栏高度随通知条出现/消失而变，须自动适配。
- 实现：`App.tsx` 用 `ResizeObserver` 实测 `.global-info-bar` 高度，写入 `--gib-h` CSS 变量。

### CR-52 右栏同步跟随

- 右栏 `.side-column` 的 sticky top 同样改为 `calc(var(--gib-h) + 8px)`。
- 长页滚动时，左右两栏都吸附在顶栏下方，均不被顶栏遮挡。

## 五、验收标准

| 项 | 标准 |
|---|---|
| 左栏顶对齐 | `railTop - mainTop` 绝对值 ≤ 2px |
| 顶栏不被遮 | 任意滚动位置，`railTop ≥ barBottom` |
| 右栏不被遮 | 任意滚动位置，`sideTop ≥ barBottom` |
| 通知条适配 | 通知条出现/消失时 `--gib-h` 随之变化，偏移自动跟随 |
| 回归 | selfcheck / e2e / ui-audit 全部 0 FAIL |

## 六、交付物

- `release/LingFang_v2.30/`（整目录拷贝，勿单独拷 exe）
- 实拍与对比图：`docs/v2.30_左栏对齐/`

## 七、验证结果

| 环节 | 结果 |
|---|---|
| `npx tsc --noEmit` | 通过 |
| `node scripts/selfcheck.mjs` | **548 PASS / 0 FAIL**（新增 6 条 v2.30 断言） |
| `node scripts/e2e.cjs` | **138 PASS / 0 FAIL** |
| `node scripts/ui-audit.mjs` | **0 个 ❌**（新增 2 条：左栏顶对齐 / 滚动常驻） |
| `npm run build` | 通过 |
| 打包产物冒烟 | 主页差 0px；榜文墙滚 700px 后 railTop 177 ≥ barBottom 169，左右栏均未被遮 |
