# 《散修灵坊录》WorkBuddy 交付需求文档 · 流程验证版 v2.23

日期：2026-11-30
基线：`release/LingFang_v2.22`（v2.22 流程验证版，源码在 `D:\zs\WINproject\LinFangLu`）
来源：资料库文档《灵坊录修改意见11.docx》（`https://www.workbuddy.cn/space/d/f3ss9lJCLw6agguUjhCWFU`）
状态：**待用户确认，确认后再开发**

---

## 一、用户原始意见（逐字摘录）

> 修改意见，
> 第一次出现图片，等游戏文件都准备好了，才出现“进入游戏”的按钮，点击按钮进入到下一页的主菜单画面。否则如果游戏文件还没有准备好，就出现“进入游戏”的按钮，点击之后光是按钮在动，进不了下一页的主菜单画面。
>
> 这一份货品发送不出去，查找一下原因并修改。下一个月又可以发货了，这个问题能重现吗？

意见稿包含 **2 个问题**：
1. 首次启动时，“进入游戏”按钮出现过早，资源未就绪时点击像卡住。
2. 某份货品/契约本月发不出去，下个月又能发货；需查因、修复并确认可复现。

---

## 二、问题原因定位（已逐条核查 v2.22 源码并复现）

### 2.1 问题一：启动页按钮出现过早

| 核查点 | 现状 | 结论 |
|---|---|---|
| 启动页状态 | `src/App.tsx:61` `const [showSplash, setShowSplash] = useState(true)` | 首屏一开始就是可点状态 |
| 按钮渲染 | `src/App.tsx:283-289`：`<button ... onClick={() => setShowSplash(false)}>进入游戏</button>` | 按钮无任何 `disabled` / 加载态判断，React 首次绘制即可点 |
| 图片加载 | `src/components/AssetImage.tsx:14-30`：先取 `final`，`onError` 才回退 `placeholder` | 组件不向上报告 `onLoad`/`onError`，App 无从知道图片是否就绪 |
| 音频初始化 | `src/engine/audio.ts:38-49` `initAudio()` 在 `useEffect` 中、首次绘制之后执行；BGM 为 3 段 MP3，SFX 为 WAV | 音频对象创建与解码均异步，首屏点击时可能尚未准备好 |
| 标题页 | `TitleScreen` 与 splash 同时挂载，仅由 `showTitle` 控制显示 | 资源未就绪时切换，下一页图片/音频仍在加载，表现为“按钮动了但进不去下一页” |

**根因**：程序没有"资源就绪"门闩。splash 按钮随首帧立刻可点，而首屏依赖的图片与音频是异步加载的；首次启动（无缓存）最容易触发。按钮点击本身会执行 `setShowSplash(false)`，但玩家看到的是下一页未准备好、界面无明显变化，主观上等同于卡住。

### 2.2 问题二：货品发不出去、次月又正常

**可复现，已用引擎脚本复现。** 复现路径：发货 → 途中事件货全损 → 原契约仍被判为在途。

| 核查点 | 现状 | 结论 |
|---|---|---|
| 货全损处理 | `src/engine/journey.ts:77-81`：货全损后 `shipment.failed = true`，运单留在 `state.shipments`，提示"契约保留，可重新炼丹发货" | 运单不会被自动移除 |
| 在途判定 | `src/engine/contracts.ts:28-33` `isContractInTransit()` 只检查 `contractId/contractIds`，**未排除 `s.failed`** | 已失败运单仍占用契约 |
| 发货拦截 | `src/engine/state.ts:1128`：只要 `isContractInTransit()` 为真，`DISPATCH` 直接 `return state` | 后端拒绝同一契约二次发货 |
| 发货页 UI | `src/components/InventoryPanel.tsx:24,70-83`：`inTransit` 为真时复选框 `disabled` 且标"已在发货途中" | 玩家看不到"运送失败可重发"，只看到不能选 |
| 移除入口 | `src/engine/state.ts:1267-1270` 存在 `REMOVE_FAILED_SHIPMENT`，但全项目组件中**没有按钮调用它** | 玩家无法在界面上清掉失败运单 |
| 跨月表现 | `doAudit()` 不清失败运单；但月初 `ensureContracts()` 生成新契约，ID 含月份前缀 `CT_<月>...` | 玩家接的是**另一份新契约**，自然能发货；原契约仍被占用，问题被月更掩盖 |

**复现输出**（引擎脚本，货全损后）：

```text
发货后:   { shipment: true, failed: false, inTransit: true,  products: 0 }
货全损后: { failed: true, shipments: 1, inTransit: true, productIds: 0 }
```

即：`shipment.failed=true`、货物已扣完、运单仍在数组里，但 `isContractInTransit()` 仍返回 `true`，所以同一契约无法重发。次月"能发货"是因为榜文墙刷新出了新契约，并非原契约解锁。

---

## 三、需求条目

### CR-01 · 启动页增加资源就绪门闩

1. 新增 `bootReady`（资源就绪）状态；`splash-enter` 按钮在 `bootReady=false` 时**禁用**，显示"正在准备游戏…"，不响应点击；就绪后变为"进入游戏"并可点。
2. 首屏关键资源清单（建议默认，见待确认 Q1）：
   - `assets/final/bg_splash.png`
   - `assets/final/bg_title.png`（标题页背景）
   - 三段 BGM：`bgm_title.mp3` / `bgm_xuanpu.mp3` / `bgm_game.mp3`
   - 五段 SFX：`sfx_click.wav` / `sfx_brew.wav` / `sfx_harvest.wav` / `sfx_settle.wav` / `sfx_arrive.wav`
   - 其余页面图片仍按现有 `AssetImage` 懒加载，不阻塞首屏。
3. 实现要点：
   - 图片用 `new Image()` 预加载并 `decode()`；音频用 `canplaythrough`/`loadeddata` 或等价事件。
   - `AssetImage` 可增加 `onReady` 回调，或新增独立 `preloadBootAssets()` 工具，避免改动所有图片调用点。
   - `initAudio()` 必须在就绪检测前或并行完成，不能继续放在首次绘制之后才初始化。
4. 容错（避免永久卡死）：
   - 单个资源 `onError` 后按现有规则回退 `placeholder` 或跳过音效，仍计入"已处理"。
   - 整体设 **8 秒超时**（见待确认 Q3），超时后无论结果如何都置 `bootReady=true` 并放行按钮，同时控制台/日志不暴露给用户。
5. 测试标识：保留 `data-testid="splash-enter"`；加载态增加 `data-testid="splash-loading"`，便于 UI 巡检断言按钮在资源未就绪时不可用。

### CR-02 · 失败运单不再占用契约，可重新发货

1. 修改 `isContractInTransit()`：`s.failed === true` 的运单不计入在途。
2. 后端 `DISPATCH` 因此放行同一契约；若玩家已重新炼出符合品质/数量的成品，可再次发货。发货仍走现有 `dispatch()` 单次扣货逻辑，不重复扣货。
3. 发货页 UI：
   - 失败运单对应的契约不再显示"已在发货途中"，复选框恢复可选（前提是有合格成品）。
   - 当没有合格成品时，保持灰显，但提示改为"需重新炼丹发货"，不再误报在途。
4. 运单页/浮窗：
   - 失败运单卡片显示"运送失败 · 可移除"，并新增"移除失败运单"按钮，接到已有 `REMOVE_FAILED_SHIPMENT`。
   - 失败运单不再占用契约，但是否仍 displayed 由玩家决定是否移除；不自动删除，避免玩家看不到失败原因。
5. 月末：`doAudit()` 不自动清除失败运单（避免丢失玩家可见的失败记录），但失败运单不得再影响契约可选性。
6. 文案：失败运单原有"可重新炼丹发货"提示保留，并明确"原契约可再次发货"。

---

## 四、验收标准

### CR-01
- 首次启动（清空缓存/新用户数据）时，splash 出现但按钮为加载态且不可点；关键资源全部就绪后按钮变为可点。
- 快速点击加载态按钮不会切换页面。
- 断网或单个资源 404 时，按钮在超时兜底后仍可进入主菜单，不出现永久卡死。
- UI 巡检新增断言：`splash-enter` 在 loading 阶段 `disabled=true`，ready 后 `disabled=false`。

### CR-02
- 引擎回归：构造发货 → 货全损 → `isContractInTransit(c.id) === false`。
- 重新炼出合格成品后，同一契约可再次 `DISPATCH`，且只扣一次货。
- 发货页复选框不再因失败运单被禁用；提示文案为"需重新炼丹发货"而非"已在发货途中"。
- 点击"移除失败运单"后，该运单从运单列表消失，契约仍保持 `accepted`。
- 跨月后原失败运单仍不占用契约；玩家接新契约可正常发货。

---

## 五、待确认问题（请拍板后开发）

| 编号 | 问题 | 建议默认 | 影响 |
|---|---|---|---|
| Q1 | "游戏文件都准备好"的判定范围 | 仅首屏关键文件（启动图、标题图、3 BGM、5 SFX）；其他图片懒加载 | 若要求全部图片/音频预加载，首次进入会明显变慢 |
| Q2 | 失败运单处理方式 | 立即解除契约占用 + 增加手动"移除失败运单"按钮；月末不自动清 | 若选月末自动清除，玩家会看不到失败记录 |
| Q3 | 资源加载超时 | 8 秒后强制放行按钮 | 若不放行，个别资源损坏会导致永久无法进入游戏 |
| Q4 | 版本号 | 按惯例升为 v2.23 | 便于与 v2.22 交付包区分 |

---

## 六、不改动范围

- 不改变发货成功率、运单天数、途中事件概率与货损数值。
- 不改变炼丹、药材、契约生成与月度审核规则。
- 不改变存档槽、静修、许愿池、借贷、浮窗折叠等 v2.21/v2.22 功能。
- 不改变现有 BGM/SFX 文件与音量设置。

---

## 七、结论

- 问题一为**首屏资源加载无就绪门闩**，非按钮点击事件失效；修复方式是加加载态与超时兜底。
- 问题二为**失败运单未排除出在途判定 + 缺少移除入口**，可稳定复现；次月可发货只是新契约掩盖了旧契约被占用的问题。
- 本阶段仅产出需求文档，**等待用户确认 Q1~Q4 后再进入开发**。
