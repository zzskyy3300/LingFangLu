# 《散修灵坊录》WorkBuddy 交付开发文档 · 流程验证版 v2.23

日期：2026-11-30
需求依据：`docs/WorkBuddy交付_需求文档_流程验证版_v2.23.md`（Q1~Q4 已由用户确认）
基线：`release/LingFang_v2.22`
状态：**已交付**

---

## 〇、已确认决策摘要

| 编号 | 用户确认口径 | 落实位置 |
|---|---|---|
| Q1 | 只预加载首屏关键文件：启动图、标题图、3 段 BGM、5 段 SFX；其他图片继续懒加载 | `src/engine/boot.ts`、`src/engine/audio.ts` |
| Q2 | 失败运单立即解除契约占用 + 手动“移除失败运单”按钮；月末不自动清除 | `isContractInTransit()`、`CourierPage`、`ShipmentDock` |
| Q3 | 8 秒后强制放行按钮，避免资源损坏导致永久进不去游戏 | `App.tsx` 的 `bootReady` + `setTimeout(..., 8000)` |
| Q4 | 版本号升级为 v2.23 | 四处版本源 + 测试脚本断言 |

---

## 一、CR-01 · 启动页资源就绪门闩

### 1.1 新增预加载模块

`src/engine/boot.ts`：

```ts
const BOOT_IMAGE_NAMES = ['bg_splash.png', 'bg_title.png'];
export function preloadBootAssets(): Promise<void>
```

- 图片用 `new Image()`；`onload` / `onerror` 都视为“已处理”，单个 404 不阻塞。
- 音频交给 `preloadBootAudio()`：3 段 BGM + 5 段 SFX，监听 `canplaythrough` / `loadeddata` / `error`，失败也 resolve。
- 其余页面图片仍由 `AssetImage` 懒加载，未改变调用点。

### 1.2 音频预加载

`src/engine/audio.ts` 新增：

- `waitAudioReady(a)`：readyState 已达 `HAVE_CURRENT_DATA` 直接完成；否则挂事件并在必要时 `a.load()`。
- 已在播放的 BGM 不重复 `load()`，避免启动时音乐被打断。
- `preloadBootAudio()` 内部先调用 `initAudio()`，保证 BGM 对象在就绪检测前创建。

### 1.3 App 层门闩

`src/App.tsx`：

```ts
const [bootReady, setBootReady] = useState(false);
useEffect(() => {
  let alive = true;
  const finish = () => { if (alive) setBootReady(true); };
  const timer = window.setTimeout(finish, 8000);
  void preloadBootAssets().then(finish, finish);
  return () => { alive = false; window.clearTimeout(timer); };
}, []);
```

启动页按钮：

```tsx
<button data-testid="splash-enter" disabled={!bootReady}
  onClick={() => { if (bootReady) setShowSplash(false); }}>
  {bootReady ? '进入游戏' : '正在准备游戏…'}
</button>
{!bootReady && <span data-testid="splash-loading">正在准备游戏…</span>}
```

`.splash-screen` 增加 `data-boot-ready` 属性，便于巡检断言。CSS 新增禁用态与加载提示样式。

**效果**：资源就绪即放行（通常远小于 8 秒）；资源损坏/加载卡住时最多 8 秒强制放行，不会永久卡在启动页。

---

## 二、CR-02 · 失败运单不再占用契约

### 2.1 在途判定

`src/engine/contracts.ts`：

```ts
export function isContractInTransit(state, contractId) {
  return (state.shipments ?? []).some(s => {
    if (s.failed) return false;   // v2.23
    const ids = s.contractIds?.length ? s.contractIds : (s.contractId ? [s.contractId] : []);
    return ids.includes(contractId);
  });
}
```

`DISPATCH` 后端防御与 `ShipmentModal` 的禁用判断共用此函数，因此自动放行重新发货。

### 2.2 发货页提示

`src/components/InventoryPanel.tsx`：

- 新增 `failedShipmentFor(c)`：找出对应契约的失败运单。
- 复选框不再因失败运单被禁用；有合格成品即可勾选发货。
- 失败运单对应契约显示标签“运送失败可重发”。
- 无合格成品时显示“需重新炼丹发货 · 原契约可再次发货”，不再误报“已在发货途中”。

### 2.3 移除入口

- `src/components/CourierPage.tsx`：新增 `onRemoveFailed` 回调与“移除失败运单”按钮（`data-testid="remove-failed-shipment"`）；标题栏区分“在途 N 批 / 失败 N 批”。
- `src/components/ShipmentDock.tsx`：失败卡片按钮改名为“移除失败运单”，失败标签改为“运送失败 · 可移除”，提示明确“原契约可再次发货”。
- `src/App.tsx`：两处均接入 `REMOVE_FAILED_SHIPMENT`。
- `src/engine/journey.ts`：货全损文案改为“原契约可再次发货，请重新炼丹”。
- `doAudit()` 不自动清除失败运单，玩家可自行决定何时移除。

---

## 三、版本与测试

### 3.1 版本号四处同步

`version.json`、`package.json`、`src/data/initialState.json`、`src/engine/state.ts` 的 `migrate()` 全部为 **2.23**。相关自检/e2e/UI 巡检断言同步更新。

### 3.2 自检新增断言

- CR-01：门闩、加载态、8 秒兜底、预加载文件与禁用样式存在。
- CR-02：`failed` 运单不占用契约；同一契约可重新发货且只扣一次货；移除后契约仍 `accepted`；发货页与驿传页/浮窗入口文案存在。

### 3.3 端到端新增断言

- 构造“失败运单占用契约”场景 → 重新发货 → 只扣一次货 → 移除失败运单 → 契约保持已接。

### 3.4 UI 巡检新增断言

- 启动页资源就绪后按钮 `disabled=false`、加载态消失。
- 失败运单场景下，发货页契约恢复可选并提示“运送失败可重发”，不再显示“已在发货途中”。
- 浮窗出现“移除失败运单”按钮；点击后失败运单从存档与界面消失，契约仍为 `accepted`。

---

## 四、验证结果

| 项目 | 结果 |
|---|---|
| TypeScript / Vite 构建 | 通过 |
| 引擎自检 `node scripts/selfcheck.mjs` | **432 PASS / 0 FAIL** |
| 端到端 `node scripts/e2e.cjs` | **132 PASS / 0 FAIL** |
| 打包版 UI 巡检 | 全部段落通过，0 FAIL（详见巡检报告） |

---

## 五、交付物

- 便携版：`release/LingFang_v2.23/LingFang_v2.23.exe`
- 需求文档：`docs/WorkBuddy交付_需求文档_流程验证版_v2.23.md`
- 本开发文档：`docs/WorkBuddy交付_开发文档_流程验证版_v2.23.md`

---

## 六、不改动范围（与需求一致）

- 不改变发货成功率、运单天数、途中事件概率与货损数值。
- 不改变炼丹、药材、契约生成与月度审核规则。
- 不改变存档槽、静修、许愿池、借贷、浮窗折叠等 v2.21/v2.22 功能。
- 不改变现有 BGM/SFX 文件与音量设置。
