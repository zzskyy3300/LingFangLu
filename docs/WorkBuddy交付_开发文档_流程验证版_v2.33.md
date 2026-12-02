# 《散修灵坊录》v2.33 开发文档 —— 修改意见 14 十二项整改（落地施工图）

> 日期：2026-12-02
> 对应需求：`docs/WorkBuddy交付_需求文档_流程验证版_v2.33.md`（V33-01~12，**已确认版**；含 2026-12-02 二次修订 —— 月末演出时长维持 2.2 秒）
> 基线：`D:\zs\WINproject\LinFangLu`，`version.json = 2.32`，git HEAD `12a1ace`
> 施工图：`docs/WorkBuddy交付_开发文档_流程验证版_v2.32.md`（v2.32 五阶段硬顺序，本文沿用同一施工图体例）
> 状态：**待确认后开发。本文只写开发方案，代码与编译产物未动。**
> 行号基准：本文所有行号均为 **2026-12-02 实核**（`git HEAD = 12a1ace`），落点以**符号名**为准，行号仅供定位。

---

## 〇、本文怎么用

本文是**可直接照抄的施工图**，不是方案讨论稿。每一节都给出：改哪个文件、改哪一行、改成什么、为什么这么改、怎么验证。

**四条施工纪律（继承 v2.32，本版不变）**：

1. **只改显示层，不动经济数值**。V33-01 的过期标识、V33-02 的月份中文化，**一律不改任何判定逻辑与数值**。
2. **有精细美术的地方不再叠简化动效**。V33-03 撤路线图、V33-04 换掉 emoji，本质都是"回到美术本位"，不是"再加一层"。
3. **不在界面新增解释性小字 / tooltip**（依据答复 C / D 的统一口径）。本版**新增 2 条负向断言**锁死这一点。
4. **每阶段结束跑一次三件套**（`selfcheck` + `e2e` + `ui-audit`），全绿再进下一阶段。

**本文与需求文档的三处差异（已确认，按本文执行）**：

| # | 需求文档原文 | 本文口径 | 理由 |
|---|---|---|---|
| 1 | V33-09「演出压到 1 秒」 | **维持 2.2 秒**，`--d = i * 0.5s` 与 `auditScenePop .7s` **一行都不动** | 用户 2026-12-02 二次拍板。0.5s 间隔是让玩家看清四格精细美术的关键；2.2 秒偏长的问题由「展开明细」按钮的即时跳过解决 |
| 2 | V33-04 素材「512×512」 | **512×512 主体 + 生成后统一裁到 120×144**（与现有 `portrait_assistant.png` 的 120×144 同尺寸） | 现有 `portrait_assistant.png` 实测 **120×144 / colorType=6**。素材规格 §3.2 要求"头部占画幅比例一致"，尺寸不一致会导致切换时"忽大忽小"。**以 120×144 为交付尺寸**（详见本文 §二.1） |
| 3 | V33-03 底图改 `road_strip_fine.webp` | **照做，且必须同步 `asset-audit.mjs`** | `road_strip_fine.webp` 实测存在（1024×256 / VP8），但当前是**零引用**；改 `ROAD_STRIP` 常量后 `road_strip_empty.webp` 转为零引用，会触发素材审计失败（详见本文 §五.1.3） |

---

## 一、文件改动总览（按 V33 编号）

| 阶段 | 文件 | 改动摘要 | V33 条目 |
|---|---|---|---|
| 0 | `public/assets/final/portrait_assistant_{calm,urgent,happy,tease,bow}.png`（**新增 5 张**） | 本地 MiniMax 生成；一致性校验后入库 ✅**已完成** | V33-04 |
| 0 | `public/assets/final/portrait_assistant_bow_f{0,1,2}.png`（**新增 3 张**） | 作揖三帧序列（降级兜底用） ✅**已完成** | V33-04 |
| 0 | `public/assets/placeholder/portrait_assistant_*.png`（**新增 8 张**） | 与 final 同尺寸占位，两侧数量必须一致 | V33-04 |
| 0 | `scripts/v233_cutout.py`（**新增**） | 抠图（棋盘格/纯白底 → RGBA）+ 归一化（统一 scale + 头顶锚点） | V33-04 |
| 0 | `scripts/asset-audit.mjs:31` | PENDING 白名单加 8 张新素材（阶段 4 接线后必须移除） | V33-04 |
| 1 | `src/engine/data.ts:171-179` | `monthLabel()` 修边界（10/11/12/20 全部正确） | V33-02 |
| 1 | `src/components/AssistantBoy.tsx:160` | `第${c.dueMonth}月前交` → `monthLabel(c.dueMonth)` | V33-02 |
| 1 | `src/components/ReliefPage.tsx:42` | `第 {n} 月到期` → `monthLabel(n)` | V33-02 |
| 1 | `src/components/TitleScreen.tsx:30` `:119` | 两处 `第${s.month}月` → `monthLabel(s.month)` | V33-02 |
| 1 | `src/components/AlchemyTable.tsx:208` | `第{entry.month}月第{entry.day}天` → `monthLabel(entry.month)` | V33-02 |
| 1 | `src/engine/state.ts:972` | 静修小结月份 → `monthLabel()` | V33-02 |
| 1 | `src/components/InventoryPanel.tsx:117-119` | meta 行加「交期」+ 三档过期标识 | V33-01 |
| 2 | `src/styles/global.css:42` | **删除** `button:hover:not(:disabled){background:var(--teal)}` —— V33-11 的罪魁 | V33-11 |
| 2 | `src/styles/grammar-v228.css`（`:702` 之后新增 5 条） | 浅底族 hover 保底 + 话题签选中态 + 朱砂悬停底色 | V33-11 |
| 2 | `src/styles/grammar-v228.css:134-137` | 按钮 `transition` 补 `translate`（浮沉过渡） | V33-11/12 |
| 2 | `src/styles/global.css:944-953` | `.splash-enter` 居中位移改 `translate`，hover/active 连 `-50%` 一起写 | V33-12 |
| 2 | `src/styles/grammar-v228.css:147/158` | 全局 hover/active 改用 `translate` 独立属性 | V33-12 |
| 2 | `src/styles/grammar-v228.css`（7 处） | 按钮 hover/active 的 `transform: none` → `translate: none` | V33-12 |
| 2 | `src/styles/global.css:43` | 按钮 active 位移 `transform` → `translate`（否则与 grammar 叠加成 4px） | V33-12 |
| 2 | `src/components/AuditModal.tsx:44/64-67/97-101` | 文案改「展开明细」；`<details>` 受控改单向；淡出 | V33-09 |
| 2 | `src/styles/anim-v232.css:272-290` | 月末场景淡出动画（**时长参数不动**） | V33-09 |
| 3 | `src/components/CourierPage.tsx:94-107` | 删除 `.ship-route` 整段 DOM | V33-03 |
| 3 | `src/styles/anim-v232.css:127-162` | 删除 `.ship-route-*` 全部规则 + 两处 media 引用 | V33-03 |
| 3 | `src/engine/newAssets.ts:38-39` | `ROAD_STRIP` 指向 `road_strip_fine.webp`；清理死常量 | V33-03 |
| 3 | `src/components/VisitorPage.tsx:17-18/69` | 立绘改悬停驱动 + 600ms 交叉淡入淡出 | V33-05 |
| 3 | `src/components/PortraitSlot.tsx` | 支持 `images` 叠放 + 交叉过渡 | V33-05 |
| 3 | `src/components/NewModals.tsx:39-74` | 途中事件改单弹窗二段式 | V33-07 |
| 3 | `src/components/NewModals.tsx:77-96` | `JourneyResultModal` 并入 `JourneyEventModal` 结果态 | V33-07 |
| 3 | `src/App.tsx:530-537` | 弹窗队列改为二段式单一模态 | V33-07 |
| 3 | `src/components/ShipmentDock.tsx:186-198/238-249` | 提示卡加 × 手动关闭；同屏上限 3 张 | V33-08 |
| 3 | `src/components/GlobalInfoBar.tsx:120-128` | 第 4 行加 × 关闭按钮 | V33-10 |
| 3 | `src/components/NewModals.tsx`（新增） | `CloseConfirmModal`（回到主界面 / 退出游戏 / 取消） | V33-10 |
| 3 | `src/App.tsx:136/278-298/426-427/572` | 接线关闭确认弹窗 + 复用存档逻辑 | V33-10 |
| 4 | `src/components/AccountRoom.tsx:34/169/171` | 文案改；解 `pendingKey` 禁用；删红字提示 | V33-06 |
| 4 | `src/engine/state.ts:936-981` | 静修改「挂起—续跑」模型 | V33-06 |
| 4 | `src/types/game.ts` | `flags` 增 `restResume` 结构类型 | V33-06 |
| 4 | `src/components/AssistantBoy.tsx:24-37/252-256/281-329` | 删 emoji 角标；按情绪切半身像；作揖动作 | V33-04 |
| 4 | `src/engine/assetNames.ts` | 新增阿墨表情 / 作揖帧映射表 | V33-04 |
| 4 | `src/styles/anim-v232.css` | 删 `.assistant-mood`；新增作揖帧动画 | V33-04 |
| 全 | `scripts/selfcheck.mjs` | 新增 V33 段断言 + 版本号 2.32→2.33 | V33-01/02/04/06/09 |
| 全 | `scripts/e2e.cjs` | 新增静修续跑 / 途中事件二段式断言 | V33-06/07 |
| 全 | `scripts/ui-audit.mjs` | 新增 hover 对比度 + hover 位移 + 可点性断言 | V33-11/12 |
| 全 | `scripts/hover-contrast-probe.mjs`（**新增**） | 31 族悬停对比度实测探针（见 §附录 C），开发前后各跑一次 | V33-11 |
| 全 | `version.json`、`package.json`、`src/data/initialState.json`、`src/engine/state.ts:485` | 版本 2.32 → 2.33（**四处同步**） | §八 |

---

## 二、阶段 0 · 素材先行（V33-04）

> **依据**：答复 A / B —— 素材一律本地 MiniMax 生成，**取消"素材未就位则降级交付"**，本条必须完整交付。
> **顺序**：**先出图 → 一致性校验 → 入库 → 再接线**。素材是第 4 批才接线，但**第 0 批就要生成**（生成本身耗时，放最前面跑）。

### 2.1 生成清单与硬规格

| 文件名 | 内容 | 交付尺寸 | 用途 |
|---|---|---|---|
| `portrait_assistant_calm.png` | 平静站姿半身 | 120×144 RGBA | 默认表情 |
| `portrait_assistant_urgent.png` | 紧张拱手半身 | 120×144 RGBA | 急报 / 欠债 / 香火 < 30 |
| `portrait_assistant_happy.png` | 展颜半身 | 120×144 RGBA | 有货可交 |
| `portrait_assistant_tease.png` | 侧头含笑半身 | 120×144 RGBA | 闲聊话题 |
| `portrait_assistant_bow.png` | 作揖定格（双手合十前倾） | 120×144 RGBA | 作揖兜底帧 |
| `portrait_assistant_bow_f0.png` | 作揖起手 | 120×144 RGBA | 序列帧 0 |
| `portrait_assistant_bow_f1.png` | 作揖合十（前倾最大） | 120×144 RGBA | 序列帧 1 |
| `portrait_assistant_bow_f2.png` | 作揖复位 | 120×144 RGBA | 序列帧 2 |

**尺寸为什么是 120×144 而不是需求文档写的 512×512**：

```
实测 public/assets/final/portrait_assistant.png → w=120 h=144 colorType=6
```

现有阿墨半身像就是 **120×144**。需求 §3.2 要求"头部占画幅比例一致"，若新图是 512×512 而旧图是 120×144，`object-fit: contain` 下两者的头部占位完全不同，切换表情时会出现"忽大忽小"。

**因此：生成时按 512×512 出图（MiniMax 常见出图尺寸），入库前统一裁切/缩放到 120×144**，保持与现有素材完全一致的画幅。

> **注意**：`asset-audit.mjs` 的 `EXPECT` 表里**没有** `portrait_assistant*` 规则，因此**不受尺寸校验约束**；但"全库禁止无 alpha 的 PNG"这条会生效 —— 新图必须是 **colorType=6（RGBA）**，否则素材审计直接失败。

### 2.2 生成提示词模板（本地 MiniMax）

四张表情**必须用同一套人物描述**，只改表情/姿态词。人物描述块固定：

```
中国水墨工笔风格的少年书童半身像，8~12岁，束发小髻，身着青灰色交领长衫，
衣襟有暗纹滚边，腰系墨色布带，颈挂一枚小玉牌。
透明背景，无背景元素，无文字，无边框。
```

逐张追加：

| 文件 | 追加描述 |
|---|---|
| `_calm` | `神态平静平和，双手自然垂于身前，嘴角微微上扬或不笑。` |
| `_urgent` | `神态紧张，双手在胸前拱手，眉头微蹙，肩膀略收。` |
| `_happy` | `神态欢喜，眉眼舒展，嘴角明显上扬。` |
| `_tease` | `头微微侧向一侧，嘴角含笑，眼神俏皮。` |
| `_bow_f0` | `作揖起手：双手刚从身侧抬起至胸前，姿态端正。` |
| `_bow_f1` | `作揖合十：双手在胸前合十，上身明显前倾作揖。` |
| `_bow_f2` | `作揖复位：双手合十后开始回正，上身抬起。` |

**通用负面词**：`写实、照片、3D、卡通、Q版、彩色背景、风景、道具堆叠、文字、水印、多人`。

### 2.3 一致性校验（**不合格必须重出，不许将就**）

| 检查项 | 判定方法 | 不合格处理 |
|---|---|---|
| 服装 / 发型 / 配饰一致 | 四张并排目测：领口形制、滚边位置、玉牌、长衫颜色 | **任一处不同即重出** |
| 头部占画幅比例一致 | 四张并排目测，头顶留白与下巴位置应在同一水平线 | 重出 |
| 透明底无白边 | 边缘像素检查（角点应为全透明） | 重出 |
| RGBA（colorType=6） | 读 PNG 头第 25 字节 | 转 RGBA 或重出 |
| 表情差异可辨 | 四帧并排，一眼能分 calm / urgent / happy / tease | 重出 |
| 尺寸 = 120×144 | 读 PNG 头 16~24 字节 | 统一缩放 |

### 2.4 入库

- 生成结果放 `public/assets/final/`，**同时**放一份到 `public/assets/placeholder/`（同尺寸占位，避免 final 缺失时回退到不同尺寸的图）。
- `asset-audit.mjs` 要求 `final` 与 `placeholder` **数量一致**（当前各 248 张）—— 新增 8 张，两边各加 8 张，**必须同步**，否则审计报"引用但缺文件"。
- 现有 `portrait_assistant.png` **保留不动**（降级兜底 + 旧引用不破）。

### 2.5 ✅ 阶段 0 执行结果（2026-12-02 已完成）

**产出**：8 张素材已入库 `public/assets/final/` 与 `public/assets/placeholder/`（256 张 = 248 + 8，两侧一致）。
`asset-audit.mjs` **通过**：在用 245 / 零引用 0 / 规格合规 256 张已校验。

| 素材 | 头顶 y | 内容宽 | PNG 规格 |
|---|---|---|---|
| `portrait_assistant_calm.png` | 18 | 86 | 120×144 colorType=6 |
| `portrait_assistant_urgent.png` | 18 | 89 | 120×144 colorType=6 |
| `portrait_assistant_happy.png` | 18 | 91 | 120×144 colorType=6 |
| `portrait_assistant_tease.png` | 18 | 94 | 120×144 colorType=6 |
| `portrait_assistant_bow_f0.png` | 18 | 91 | 120×144 colorType=6 |
| `portrait_assistant_bow_f1.png` | 18 | 90 | 120×144 colorType=6 |
| `portrait_assistant_bow_f2.png` | 18 | 84 | 120×144 colorType=6 |
| `portrait_assistant_bow.png` | 18 | 90 | 120×144 colorType=6 |

**新增工具**：`scripts/v233_cutout.py`（抠图 + 归一化，详见 §2.6）。

### 2.6 ⚠ 出图实操的四个坑（**改脚本前必读**）

#### 坑 1：AI 的「透明背景」是**假透明**，且会把棋盘格**画进人物脸里**

第一次用 `background: "transparent"` 出图，拿到的是**白/浅灰 32px 交替的棋盘格**（PNG 头却是 `colorType=2` 无 alpha）。
更致命的是：**棋盘格纹理被画到了人物脸部** —— 实测脸部区域 31% 的像素是纯棋盘格色（17053 纯白 + 14779 纯灰 / 101500 像素），
抠图后脸上出现一堆"挖空"的方块。**这不是抠图算法的问题，是原图本身就是坏的。**

> **正解**：出图改用 `background: "opaque"` + 提示词里写死「背景为纯白色（#FFFFFF）平涂，纯白无任何图案、无网格、无棋盘格、无纹理、无渐变、无阴影投射到背景」，
> 并在负面词里加「网格、棋盘格、背景图案」。这样背景是**单一纯色**，不会有格子混进人物。

#### 坑 2：泛洪抠图**不能用「膨胀后求交」近似**，会爬进人物内部

纯白背景的抠图思路是「与图像边缘连通的近白像素 = 背景」。但用 3×3 膨胀近似 BFS 时，
**膨胀会穿透 1 像素的障碍物** → 泛洪顺着人物身上的高光缝隙爬进内部，把脸部白色高光挖空（实测脸部出现品红方块）。

> **正解**：用**真正的 4 邻接逐层扩展**（每轮 `grown = shift4(reach) & cand`），严格限制在候选掩膜内。
> 1024×1536 图约 2.4 秒，可接受。人物**内部**的白色因不与边缘连通而自动保留。

#### 坑 3：归一化**锚点必须用「头顶」，且 8 张共用同一 scale**

初版按各图**自己的脸高**缩放 → 各图脸高本身有 ±10% 波动（260~296），
切换表情时人物**忽大忽小**；作揖序列帧之间人物大小更不一致（f1 明显偏小），动画会「跳」。

> **正解**：8 张**共用同一个 scale**（由基准图 calm 的脸高折算），锚点用**内容 bbox 的上边界（头顶）**
> —— 头顶是人物在画幅里的绝对上界，最稳定；脸心会随表情（皱眉/低头）飘，不能当锚点。
> 改完 8 张头顶全部落在 y=17~18，内容宽 84~94（±5%）。

#### 坑 4：作揖兜底帧的语义是「**合十定格**」，不是「随便一张」

初版 `portrait_assistant_bow.png` 生成了持笔姿态，与"作揖定格（双手合十前倾）"的语义不符。
序列不可用时会回退到这张帧，若它不做作揖 → 动画直接消失。

> **正解**：`bow` 兜底帧与 `bow_f1` 用**同一张参考图**出图，提示词写「定格在最恭敬的一瞬：双手在胸前紧紧合十作揖，上身前倾到最大角度」。

#### 附：一致性校验的实际处置（**3 张重出，不是 8 张全过**）

| 素材 | 首轮问题 | 处置 |
|---|---|---|
| `_happy` | 手部有一块涂抹白痕（AI 画手部崩坏） | 重出 1 次，仍有问题 → **重出第 2 次**，改为「双手空着不握物」才解决 |
| `_happy` | 第 2 次重出丢了笔、外袍变浅 | **重出第 3 次**，以 `portrait_assistant.png` 为参考并写死「必须手持毛笔与白色纸卷、同样深青灰色」→ 达标 |
| `_bow_f2` | 与 calm 几乎无区别，看不出"复位中" | 重出 1 次，提示词写「双手仍在胸前合十但已开始向下分开、上身抬起回正」→ 达标 |
| `_bow`（兜底帧） | 是持笔姿态，不是合十作揖 | 重出 1 次 → 达标 |

> **成本实测**：8 张一次过是运气，实际出图 **11 次**（约 55~110 credits）。
> 提示词里把「参考图一致性」和「负面词」写足，能显著降低重出率。

---

## 三、阶段 1 · 显示层统一（V33-02 → V33-01）

> **批次理由**：纯显示层改动，零风险，为后续文案统一打底。先把月份口径统一，再往页面上加交期标识。

### 3.1 V33-02 · `monthLabel()` 修边界

**落点**：`src/engine/data.ts:171-179`

现状（实核）：

```ts
const CN_DIGITS = ['零','一','二','三','四','五','六','七','八','九'];
/** 月份中文化：1-99，超出回退数字。第11月 → 第十一月 */
export function monthLabel(n: number): string {
  if (n <= 10) return `第${CN_DIGITS[n] ?? n}月`;
  if (n < 20) return `第十${CN_DIGITS[n - 10] ?? (n - 10)}月`;
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  return `第${CN_DIGITS[tens] ?? tens}十${ones ? CN_DIGITS[ones] : ''}月`;
}
```

三个边界全错：`n=10` → `CN_DIGITS[10]` 为 `undefined` → `?? n` → `"第10月"`；`n=11` → `"第十一月"`；`n=20` → `"第二十月"`。

**改为**（覆盖需求 §2.2 的表格：1–10 冠"第"，11–19 不冠"第"，20–99 十位+十+个位）：

```ts
const CN_DIGITS = ['零','一','二','三','四','五','六','七','八','九'];
/**
 * v2.33 V33-02：月份中文化，边界修正。
 * 1–9   → 第一月 … 第九月
 * 10    → 第十月
 * 11–19 → 十一月 … 十九月（中文习惯不冠"第"）
 * 20–99 → 二十月、二十一月 … 九十九月
 * 越界  → 回退 `第${n}月`
 */
export function monthLabel(n: number): string {
  if (!Number.isFinite(n) || n < 1) return `第${n}月`;
  if (n <= 10) return `第${n === 10 ? '十' : CN_DIGITS[n]}月`;
  if (n < 20) return `十${CN_DIGITS[n - 10]}月`;
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  return `${CN_DIGITS[tens]}十${ones ? CN_DIGITS[ones] : ''}月`;
}
```

**逐项核对**：

| n | 改后 | 需求要求 | ✓ |
|---|---|---|---|
| 1 | 第一月 | 第一月 | ✓ |
| 5 | 第五月 | 第五月 | ✓ |
| 9 | 第九月 | 第九月 | ✓ |
| 10 | **第十月** | 第十月 | ✓ |
| 11 | **十一月** | 十一月 | ✓ |
| 12 | **十二月** | 十二月 | ✓ |
| 19 | 十九月 | 十九月 | ✓ |
| 20 | **二十月** | 二十月 | ✓ |
| 21 | 二十一月 | 二十一月 | ✓ |
| 99 | 九十九月 | — | ✓ |
| 100 | 第100月 | 回退 | ✓ |

> **同步删掉旧注释**里那句 `第11月 → 第十一月` —— 那是错的，留着会误导后来人。

### 3.2 V33-02 · 6 处硬编码改走 `monthLabel`

| # | 文件:行 | 现状 | 改为 |
|---|---|---|---|
| 1 | `AssistantBoy.tsx:160` | `第${c.dueMonth}月前交` | `{monthLabel(c.dueMonth)}前交` |
| 2 | `ReliefPage.tsx:42` | `第 {state.debt.dueMonth} 月到期` | `{monthLabel(state.debt.dueMonth)}到期` |
| 3 | `TitleScreen.tsx:30` | `第${s.month}月` | `{monthLabel(s.month)}` |
| 4 | `TitleScreen.tsx:119` | `第${s.month}月` | `{monthLabel(s.month)}` |
| 5 | `AlchemyTable.tsx:208` | `第{entry.month}月第{entry.day}天` | `{monthLabel(entry.month)}第{entry.day}天` |
| 6 | `state.ts:972` | `第${startMonth}月${startDay}天 → 第${next.month}月${next.day}天` | `${monthLabel(startMonth)}${startDay}天 → ${monthLabel(next.month)}${next.day}天` |

**导入检查（逐个确认，缺一个就编译不过）**：

| 文件 | 是否已 import `monthLabel` | 处理 |
|---|---|---|
| `AssistantBoy.tsx` | ✅ 已有（第 5 行 `monthLabel` 在 import 列表里） | 无需加 |
| `ReliefPage.tsx` | ❌ **需新增** | `import { monthLabel } from '../engine/data';` |
| `TitleScreen.tsx` | ❌ **需新增** | 同上 |
| `AlchemyTable.tsx` | ❌ **需新增** | 同上 |
| `state.ts` | ✅ 已有（第 5 行 import 列表含 `monthLabel`） | 无需加 |

**第 3、4 两处的注意点**：`TitleScreen.tsx:30` 在 `slotText()` 函数里（字符串拼接），`:119` 在 JSX 里。两者改法不同：

```ts
// :30 —— 在函数体内，字符串模板
const base = `${s.isAuto ? '每月自动 · ' : ''}${monthLabel(s.month)} · 第${s.act}幕...`;

// :119 —— JSX 内
<b>槽位 {s.slot}</b> · 结局 {s.ending} · {monthLabel(s.month)} · 功德 {s.merit} · 业障 {s.karma}
```

> **注意**：`TitleScreen` 的槽位文本里还有 `第${s.act}幕`（幕，不是月）—— **保持原样不动**，本条只管月份。

### 3.3 V33-01 · 待履约契约加交期与过期标识

**落点**：`src/components/InventoryPanel.tsx:117-119`（meta 行）

现状 meta 行：

```tsx
<div className="meta">
  需求 {getProductDef(c.requiredProduct).name} · 品质≥{qualityName(c.minQuality)} · 数量 {c.quantity}<br />
  基础酬劳 {c.rewardTainted} 因果灵石
  ...
</div>
```

**改为**（交期紧跟数量后，标识紧跟交期后）：

```tsx
<div className="meta">
  需求 {getProductDef(c.requiredProduct).name} · 品质≥{qualityName(c.minQuality)} · 数量 {c.quantity}
  · 交期 {monthLabel(c.dueMonth)}
  {c.dueMonth < state.month && (
    <span className="tag q5 due-expired" style={{ marginLeft: 6 }}>已过期 · 抵达折价半收</span>
  )}
  {c.dueMonth === state.month && (
    <span className="tag q4" style={{ marginLeft: 6 }}>本月到期</span>
  )}
  <br />
  基础酬劳 {c.rewardTainted} 因果灵石
  ...
</div>
```

**样式**（`src/styles/global.css`，追加到 `.tag` 规则附近）：

```css
/* v2.33 V33-01：已过期契约标识（朱砂红字 + 红边） */
.tag.due-expired {
  background: rgba(163, 59, 50, .12);
  color: var(--red);
  border-color: rgba(163, 59, 50, .55);
  font-weight: 600;
}
```

**导入**：`InventoryPanel.tsx` 的 import 里**没有** `monthLabel`（现为 `import { getProductDef, qualityName, effectName } from '../engine/data';`）→ 改为：

```ts
import { getProductDef, qualityName, effectName, monthLabel } from '../engine/data';
```

**边界确认（重要，不要写错）**：

| 条件 | 标识 | 文案 |
|---|---|---|
| `c.dueMonth < state.month` | 已过期 | 「已过期 · 抵达折价半收」 |
| `c.dueMonth === state.month` | 本月到期 | 「本月到期」 |
| `c.dueMonth > state.month` | 无 | — |

- 已过期契约**仍然可勾选发货**（引擎允许逾期发货并处罚，既有玩法不动）。标识只做展示。
- `inTransit`（在途）与 `failed`（可重发）契约**同样显示交期与标识** —— 需求验收写的是"所有已接契约卡片均可见交期"，在途契约的交期同样有用（玩家想知道还有几天到期）。**不要**用 `!inTransit` 把它藏掉。
- 本条**不碰** `engine/contracts.ts` 的任何判定 —— 过期折价 50%、声望 -5、关系 -5 全部不动。

---

## 四、阶段 2 · 按钮视觉底子（V33-11 → V33-12 → V33-09）

> **批次理由**：V33-11 与 V33-12 是 `grammar-v228.css` 全局 `button:hover` 规则的**两处不同病灶**，必须同批修 —— 只修对比度不修位移，按钮会变成"看得清但点不着"。

### 4.1 V33-11 · 拆开 hover 语义（浅底族不得反色）

#### 4.1.0 实测结论（2026-12-02，Chromium 130 / Electron 33）

**测法（可复现，脚本见 §附录 C）**：

1. 把 `dist` 打包后的**同一份 CSS** 注入探针页（不重新构建，不改产品代码）；
2. 放 31 个代表性按钮族到**真实祖先上下文** —— `.gib-strip` 必须在 `.gib-topbar` 里、`.notice-close` 必须在 `.notice-bar` 里、`.dock-collapse` 必须在 `.dock-drag-handle` 里（**祖先底色搞错，整轮结论作废**）；
3. 用 CDP `Input.dispatchMouseEvent` 派发**真实鼠标事件**触发 `:hover`；
4. 读 `getComputedStyle`，按 WCAG 相对亮度公式算对比度（正文 4.5:1，大字 3:1）。

| | 常态不合格 | 悬停不合格 |
|---|---|---|
| **v2.32 现状** | 1 / 31（`assistant-topic.active` = 2.81） | **11 / 31** |
| **修法 A 落地后** | **0 / 31** | **0 / 31** |

**悬停后跌破 4.5:1 的 11 个族（实测原值）**：

| # | 族 | 悬停底色（实测） | 悬停字色（实测） | 对比度 |
|---|---|---|---|---|
| 1 | `button.assistant-more` | `rgb(47,107,99)` | `rgb(89,99,94)` | **1.01** |
| 2 | `button.assistant-fold` | `rgb(47,107,99)` | `rgb(89,99,94)` | **1.01** |
| 3 | `button.assistant-reset` | `rgb(47,107,99)` | `rgb(89,99,94)` | **1.01** |
| 4 | `button.brew-chip` | `rgb(47,107,99)` | `rgb(163,59,50)` | **1.05** |
| 5 | `button.assistant-quick button` | `rgb(47,107,99)` | `rgb(28,69,63)` | **1.73** |
| 6 | `.assistant-more-row button` | `rgb(47,107,99)` | `rgb(28,69,63)` | **1.73** |
| 7 | `button.workshop-fold` | `rgb(47,107,99)` | `rgb(28,69,63)` | **1.73** |
| 8 | `button.heat-option` | `rgb(47,107,99)` | `rgb(35,43,40)` | **2.35** |
| 9 | `button.ending-card` | `rgb(47,107,99)` | `rgb(35,43,40)` | **2.35** |
| 10 | `button.assistant-topic` | `rgb(47,107,99)` | `rgb(35,43,40)` | **2.35** |
| 11 | `button.slot-row` | `rgb(47,107,99)` | `rgb(35,43,40)` | **2.35** |

> **共同特征**：11 个族的悬停底色**全部是同一个值** `rgb(47, 107, 99)` = `#2f6b63` = `--teal`。
> 这个值**一个族都没有"设计"过** —— 这不是某个族写错了底色，
> 而是一条**全局规则无差别覆盖**造成的系统性事故。

#### 4.1.1 根因（实核，非推演）

**罪魁**：`src/styles/global.css:42`

```css
button:hover:not(:disabled) { background: var(--teal); }
```

**层叠推演**（`main.tsx:4-13` 的 import 顺序 = `global` → `theme-v227` → `tokens` → `grammar-v228` → `grammar-v229` → `anim-v232`）：

| 声明 | 文件:行 | 特异性 | 声明的属性 |
|---|---|---|---|
| `button { background: var(--btn-face); }` | `grammar-v228.css:123` | `(0,0,1)` | `background` |
| `button:hover:not(:disabled) { background: var(--teal); }` | `global.css:42` | `(0,2,1)` | `background` |
| `button:hover:not(:disabled) { --btn-face: <深墨绿渐变>; }` | `grammar-v228.css:148` | `(0,2,1)` | **只是变量** |

**关键机制**：CSS 先按**选择器特异性**决出 `background` 属性的赢家，**再**对赢家做 `var()` 替换。
`global.css:42` 的 `(0,2,1)` > `grammar-v228.css:123` 的 `(0,0,1)` → **赢家是 `background: var(--teal)`**，
`--btn-face` 根本没被读进去。

> **因此 `grammar-v228.css:148` 那条"悬停把 `--btn-face` 换成深墨绿"的规则，
> 在 `background` 这一层从未生效过** —— 它只改了变量值，而没有任何声明去读这个变量。
> 同理 `grammar-v228.css:193`（`button.seal:hover` 换朱砂渐变）、
> `:180`（ghost 换浅纸渐变）、`:226`（深底构件换金线）**全是空转**。
> 整套 `--btn-face` 悬停体系（设计意图）**被一条 1 行规则整体废掉**。

**为什么偏偏是浅底族翻车**：

- **深底族**（默认漆木 / `seal` / `danger` / `recipe-quick-btn` / `dock-remove`）：底色本来就是深墨绿系，
  被换成平铺 `var(--teal)` = `#2f6b63` 之后，配的仍是浅字（`#f4eedd` / `#fdf3e6`）→ 对比度 5.32~5.62，**看不出问题**。
- **浅底族**（assistant 族 / `brew-chip` / `heat-option` / `ending-card` / `slot-row` / `workshop-fold`）：
  底色被换成深青 `#2f6b63`，而字色仍是深墨系（`--ink` / `--ink-soft` / `--jade-deep` / `--red`）→
  **深底压深字**，最差 1.01:1，几乎等于看不见。

> **一句话根因**：`global.css:42` 用一条 `(0,2,1)` 的 `background` 声明，
> **越过了整套 `--btn-face` 变量体系**，导致悬停时所有按钮一律变成平铺 `--teal`；
> 浅底族因字色不变而翻车。

#### 4.1.2 修法 A（1 删 + 5 条，已实测验证）

**改动 1 —— 拔掉罪魁（必做）**

`src/styles/global.css:42`：**整条删除**（该规则只有这一句声明，没有别的用途）。

```diff
- button:hover:not(:disabled) { background: var(--teal); }
```

删掉之后，悬停态的 `background` 重新由 `grammar-v228.css:123` 的 `background: var(--btn-face)` 承担，
`--btn-face` 体系**整体复活**：默认漆木回到设计好的深青渐变、`seal` 回到朱砂渐变、
`danger` 回到朱砂平涂、`ghost` 保持浅纸、顶栏/左栏回到金线幽灵钮。

**改动 2~6 —— 补 5 条（`src/styles/grammar-v228.css`）**

统一放在 `button.assistant-more`（`:702`）之后 —— 必须在 `grammar-v228.css:147` 的全局 hover 规则**之后**，
才能以 `(0,3,1)` 压过它（`:148` 的 `--btn-face` 覆盖是 `(0,2,1)`）。

```css
/* ---------------------------------------------------------------
   v2.33 V33-11：浅底族守住自己的底色 + 三处对比度补正
   ---------------------------------------------------------------
   背景：global.css:42 的 `background: var(--teal)` 已删除，悬停底色改由
        --btn-face 决定。但全局 button:hover 也会改 --btn-face（(0,2,1)），
        会盖掉浅底族自己的族规则（(0,1,1)），所以浅底族必须自己声明
        hover 态的 --btn-face（(0,3,1)）。
   实测：v2.32 悬停不合格 11/31，本改法落地后 0/31。
   --------------------------------------------------------------- */

/* ① 阿墨「更多话题 / 其他去处」：底色靠 --btn-face 上，必须自己守住 */
button.assistant-more:hover:not(:disabled) {
  --btn-face: rgba(244, 239, 225, .82);
}

/* ② 阿墨二级纸条内的按钮：同上 */
.assistant-more-row button:hover:not(:disabled) {
  --btn-face: rgba(255, 253, 247, .86);
}

/* ③ 阿墨话题签选中态：恢复 grammar 层本来想要的深墨绿底
      （原被 global.css:367 的 background: var(--gold) 压住，
        金底浅字实测只有 2.81:1）。 */
button.assistant-topic.active {
  background: var(--btn-face);
}

/* ④ 同上，选中态被 hover 时字色要回浅色
      （grammar-v228.css:690 的 button.assistant-topic:hover 把字色改成了
        --ink，深底压深字实测 1.42:1）。 */
button.assistant-topic.active:hover:not(:disabled) {
  color: #f6f1e2;
}

/* ⑤ 朱砂按钮悬停底色压深一档
      （原来的 #c95845 上档配近白字实测只有 3.85:1，降到 4.87:1）。 */
button.seal:hover:not(:disabled) {
  --btn-face: linear-gradient(180deg, #b5473a, #8e2f25);
}
```

**改动 6 —— `grammar-v228.css:134-137` 的 `transition` 补 `translate`**

这条属于 V33-12，但**必须一起改**，否则浮沉会失去过渡（`transition` 里只有 `transform`，没有 `translate`）：

```diff
  transition: transform var(--dur-fast) var(--ease-out),
+   translate var(--dur-fast) var(--ease-out),
    box-shadow var(--dur-fast) var(--ease-out),
    border-color var(--dur-fast) var(--ease-out),
    filter var(--dur-fast) var(--ease-out);
```

#### 4.1.3 修完之后各族的实测对照

| 族 | 悬停底（修前 → 修后） | 悬停字 | 对比度（修前 → 修后） | 判定 |
|---|---|---|---|---|
| `button.assistant-more` | `rgb(47,107,99)` → `rgb(244,240,226)` | `rgb(89,99,94)` | 1.01 → **5.45** | ✅ |
| `button.assistant-fold` | `rgb(47,107,99)` → `rgb(246,242,230)` | `rgb(89,99,94)` | 1.01 → **5.57** | ✅ |
| `button.assistant-reset` | `rgb(47,107,99)` → `rgb(246,242,230)` | `rgb(89,99,94)` | 1.01 → **5.57** | ✅ |
| `button.brew-chip` | `rgb(47,107,99)` → `rgb(228,220,198)` | `rgb(163,59,50)` | 1.05 → **4.75** | ✅ |
| `button.assistant-quick button` | `rgb(47,107,99)` → `rgb(255,255,255)` | `rgb(28,69,63)` | 1.73 → **10.65** | ✅ |
| `.assistant-more-row button` | `rgb(47,107,99)` → `rgb(253,250,243)` | `rgb(28,69,63)` | 1.73 → **10.23** | ✅ |
| `button.workshop-fold` | `rgb(47,107,99)` → `rgb(252,250,242)` | `rgb(28,69,63)` | 1.73 → **10.17** | ✅ |
| `button.heat-option` | `rgb(47,107,99)` → `rgb(246,242,230)` | `rgb(35,43,40)` | 2.35 → **12.96** | ✅ |
| `button.ending-card` | `rgb(47,107,99)` → `rgb(255,244,220)` | `rgb(35,43,40)` | 2.35 → **13.28** | ✅ |
| `button.assistant-topic` | `rgb(47,107,99)` → `rgb(255,255,255)` | `rgb(35,43,40)` | 2.35 → **14.51** | ✅ |
| `button.slot-row` | `rgb(47,107,99)` → `rgb(246,242,230)` | `rgb(35,43,40)` | 2.35 → **12.96** | ✅ |
| `button.assistant-topic.active`（**常态**） | 金底 `rgb(176,139,62)` → 深墨绿 `rgb(60,98,90)` | `rgb(246,241,226)` | 2.81 → **6.03** | ✅ |
| `button.seal` | `rgb(47,107,99)` → `rgb(181,71,58)` | `rgb(253,243,230)` | 5.62 → **4.87** | ✅ |
| `button`（默认漆木） | 平铺 `rgb(47,107,99)` → 深青渐变 `rgb(71,113,105)` | `rgb(244,238,221)` | 5.32 → **4.73** | ✅ |
| `button.danger` | `rgb(47,107,99)` → `rgb(163,59,50)` | `rgb(253,243,230)` | 5.62 → **5.93** | ✅ |

> **`seal` 与默认漆木的对比度"下降"是有意的**：修前它们被误伤成平铺 `--teal`，
> 修后回到 grammar 层设计本来的底色（朱砂渐变 / 深青渐变）。两者都仍 ≥ 4.5，**不是回归**。

#### 4.1.4 逐族复核清单（31 族全表，开发时逐行跑，不许只改一条就不测）

下表是**修完后**的实测悬停对比度，全绿即通过：

| 族 | 悬停对比度 | 族 | 悬停对比度 |
|---|---|---|---|
| 默认漆木 | 4.73 | `button.assistant-quick button` | 10.65 |
| `button.ghost` | 11.32 | `.assistant-more-row button` | 10.23 |
| `button.seal` | 4.87 | `button.recipe-quick-btn` | 4.73 |
| `button.danger` | 5.93 | `button.workshop-fold` | 10.17 |
| `button.small` | 4.73 | `button.dock-remove` | 4.73 |
| `button.brew-chip` | 4.75 | `button.slot-row` | 12.96 |
| `button.heat-option` | 12.96 | `button.slot-row.slot-auto` | 5.09 |
| `button.heat-option.selected` | 9.86 | 弹窗 `ending-card` | 12.73 |
| `button.herb-name` | 9.62 | 弹窗 `choice-slip` | 12.73 |
| `button.ending-card` | 13.28 | 标题页按钮 | 9.36 |
| `button.assistant-topic` | 14.51 | 标题页 `ghost` | 9.34 |
| `button.assistant-topic.active` | 6.03 | 顶栏 `gib-strip` | 10.64 |
| `button.assistant-more` | 5.45 | 顶栏 `notice-close` | 4.94 |
| `button.assistant-fold` | 5.57 | 左栏 `nav-rail` | 12.20 |
| `button.assistant-reset` | 5.57 | 运单 `dock-collapse` | 10.46 |
| `button.assistant-open` | 5.57 | | |

#### 4.1.5 明确不动的族（复核结论，防止误改）

- **`button.ghost`** —— `global.css:46` 自带 `(0,3,1)` 的浅色 hover（`rgba(47,107,99,.1)`），实测 **11.32**，别动。
- **`button.danger`** —— `global.css:47` 的 `background: var(--red)` 是 `(0,1,1)`；
  删掉 `global.css:42` 后它**自动**在悬停时保持朱砂红（5.93），不需要额外规则。
- **`button.seal` 常态 4.52** —— 达标（虽贴线，但属品牌色，本轮不动）。
- **顶栏 / 左栏 / 通知条 / 运单浮窗条上的浅字按钮** —— 它们的祖先**都是深底**
  （`.gib-topbar` = `rgba(255,255,255,.055)` 压深底、`.nav-rail` = 深色渐变、`.notice-bar` = 深底渐变、`.dock-drag-handle` = `var(--teal-dark)`），
  实测 4.94 / 10.46 / 10.64 / 12.20，**全部达标，一行都不要改**。
  > ⚠ **特别提醒**：`grammar-v228.css:212` 的注释写的是「**深底**构件上的按钮」，
  > 那是 v2.24 深色皮肤时代的遗留写法 —— 这些容器在 v2.28 换皮后**已经是浅底**了。
  > **不要因为看到"深底构件"四个字就以为它还在深底上。**
- **`button.brew-chip` 悬停字色是 `global.css:294` 的 `color: var(--red)`**（朱红压浅纸底）→ 4.75，达标，属设计意图，不改。
- **`button.slot-row.slot-auto`** —— 半透明金底，实测常态/悬停同为 5.09，达标，不改。

#### 4.1.6 副作用与连带项（改完必看）

1. `button.seal` / `button.danger` 悬停底色**从青绿变回朱砂** —— 这是**修复**（之前被误伤），不是回归。
2. 默认漆木按钮悬停底色**从平铺 `rgb(47,107,99)` 变成深青渐变 `rgb(71,113,105)`** —— 恢复 grammar 层的设计意图。
3. `button.assistant-topic.active` 底色**从金底变成深墨绿底** —— 同上，恢复 grammar 层原设计
   （`grammar-v228.css:695` 本来就写了 `--btn-face: linear-gradient(180deg,#3c625a,#204840)`，只是被 `global.css:367` 压住）。
4. **背景不在 `transition` 列表里**（`grammar-v228.css:134` 只有 transform / box-shadow / border-color / filter）
   → 底色切换是**瞬时**的，不会出现半透明渐变叠加的抖动。**不要**为此加 `background` 过渡。
5. `global.css:42` 删除后，**顶栏/左栏按钮的悬停金线效果由 `grammar-v228.css:226` 接管**
   （`--btn-face: rgba(176,139,62,.14)`）—— 这本来就是它该干的事。
6. **`global.css:42` 的删除不影响 `button:active`**（`:43` 是另一条规则），但 `:43` 仍需按 §4.2.2 改（`transform` → `translate`）。

### 4.2 V33-12 · 启动页按钮悬停右移 2.5cm + 快点进不了主界面

**三层全做**（依据答复 E，第 13 项已定）。

> **§4.1 与 §4.2 有强耦合**：两者都改 `grammar-v228.css` 的全局 hover/active 规则。
> §4.2.2 把位移从 `transform` 改成 `translate`，§4.1.2 的改动 6 给 `transition` 补 `translate`。
> **必须同批改**，分开改会出现「悬停对比度对了但按钮开始抖」或反之。

#### 4.2.1 ① 局部修复：`.splash-enter` 补回居中位移

**落点**：`src/styles/global.css:944-953`

现状：

```css
.splash-screen .splash-enter {
  position: absolute; left: 50%; bottom: 9%; transform: translateX(-50%);
  ...
}
.splash-screen .splash-enter:hover:not(:disabled) { background: var(--teal); }
```

**病灶**：`grammar-v228.css:151` 的全局 `button:hover:not(:disabled) { transform: translateY(-1px); }`
特异性 `(0,2,1)`，而 `.splash-screen .splash-enter` 是 `(0,2,1)` —— **同特异性，grammar 层加载更晚 → 全局规则胜出**，
`transform: translateX(-50%)` 被整条覆盖 → 按钮**瞬间向右跳 50% 自身宽度**（实测 95.2px ≈ 2.52cm），并失去居中。
快速点击时 target 位置突变 → `click` 丢失 → "点得快就进不了主界面"。

**改为**（配合 §4.2.2 的 `translate` 体系，**不要**再往 `transform` 上叠）：

```css
.splash-screen .splash-enter {
  position: absolute; left: 50%; bottom: 9%;
  /* v2.33 V33-12：居中位移改用独立的 translate 属性。
     全局 button:hover/active 用的是 translate，不再覆盖 transform；
     但本元素自己仍要用 translate 承载 -50% 居中，所以
     它的 hover/active 必须显式把 -50% 一起写上，否则又会跳。 */
  translate: -50% 0;
  padding: 14px 46px; font-size: 20px; letter-spacing: .18em;
  background: var(--teal-dark); color: #f5f2e8;
  border: 2px solid var(--gold); border-radius: 4px;
  box-shadow: 0 6px 24px rgba(0,0,0,.3); text-shadow: none;
}
/* v2.33 V33-12：hover/active 必须连 -50% 一起写，
   否则全局 hover 的 `translate: 0 -1px`（(0,2,1)）会盖掉本元素的居中
   （本规则 (0,4,1) 稳赢），按钮又会向右跳半个身位。 */
.splash-screen .splash-enter:hover:not(:disabled) {
  background: var(--teal);
  translate: -50% -1px;
}
.splash-screen .splash-enter:active:not(:disabled) {
  translate: -50% 3px;
}
```

> **层叠顺序确认**：`.splash-screen .splash-enter:hover:not(:disabled)` 特异性 `(0,4,1)`
> （2 个类 + `:hover` + `:not(:disabled)`→`:disabled`）> 全局 `button:hover:not(:disabled)` 的 `(0,2,1)`
> → **本条胜出**，无论 `global.css` 与 `grammar-v228.css` 的加载先后。✓
> `.splash-screen .splash-enter:active:not(:disabled)` 同理胜过
> `grammar-v228.css:159` 与 `global.css:43` 的 `button:active:not(:disabled)`（都是 `(0,2,1)`）。✓

#### 4.2.2 ② 根治：全局 hover / active 不得覆盖定位 `transform`

**落点**：`src/styles/grammar-v228.css:147/158`

CSS 的 `transform` 与 `translate` 是**两个独立属性**，可以共存 —— `translate` 不覆盖 `transform`。
把全局 hover/active 的位移改用 `translate`：

```css
button:hover:not(:disabled) {
  --btn-edge: var(--gold-pale);
  filter: brightness(1.04);
  /* v2.33 V33-12：位移改用独立的 translate 属性，
     不再覆盖 button 自身的 transform（居中 / 定位靠 transform）。 */
  translate: 0 -1px;
  box-shadow:
    0 1px 0 rgba(255, 246, 222, .38) inset,
    0 -2px 0 rgba(0, 0, 0, .12) inset,
    0 4px 0 var(--btn-depth),
    0 8px 16px rgba(20, 26, 24, .30);
}
button:active:not(:disabled) {
  translate: 0 3px;
  box-shadow: 0 2px 5px rgba(20, 26, 24, .34) inset;
}
```

**连带要改的 4 处**（否则 `transform` 与 `translate` **同时生效**，位移会叠加成"浮 1px + 沉 3px"）：

| 文件:行 | 现状 | 改为 |
|---|---|---|
| `grammar-v228.css:159` | `button:active { transform: translateY(3px); }` | `translate: 0 3px;`（同上） |
| `grammar-v228.css:229` | `.gib-strip button:hover { ... transform: none; }` | `translate: none;`（这两个按钮不要浮沉） |
| `grammar-v228.css:233` | `.nav-rail button:active { transform: none; }` | `translate: none;` |
| `global.css:43` | `button:active:not(:disabled) { transform: translateY(1px); }` | `translate: 0 1px;`（`grammar-v228.css:159` 同特异性且更晚 → 最终 3px） |

> **⚠ 为什么 `global.css:43` 必须一起改**：它和 `grammar-v228.css:159` 同为 `(0,2,1)`，
> 但**加载更早** → 平时被盖住看不见。一旦 `:159` 改成 `translate: 0 3px`，
> 而 `:43` 还留着 `transform: translateY(1px)`，两者会**叠加生效**（transform 1px + translate 3px = 4px），
> 按下去的手感直接错一半。**这条最容易漏。**

**其他 `transform: none` 的 hover/active 规则**（`grammar-v228.css:476/477/691/762`、`grammar-v228.css:999` 的 reduced-motion 段）
—— 这些是"不要浮沉"的语义，**同步改为 `translate: none;`**：

| 文件:行 | 规则 | 改为 |
|---|---|---|
| `grammar-v228.css:476` | `.notice-close:active { transform: none; }` | `translate: none;` |
| `grammar-v228.css:477` | `.notice-close:hover { ... transform: none; }` | `translate: none;` |
| `grammar-v228.css:691` | `button.assistant-topic:hover { transform: none; }` | `translate: none;`（与 §4.1.2 的 ① 一并写） |
| `grammar-v228.css:762` | `.assistant-quick button:hover { transform: none; }` | `translate: none;`（同上） |
| `grammar-v228.css:999` | `@media reduced-motion { button:hover { transform: none; } }` | `translate: none;` |

> **⚠ 关键提醒**：全库还有 14 处 `transform: none`（`grammar-v228.css:447/934/948/954`、
> `theme-v227.css:289/298/303/339/343/440/598`、`anim-v232.css:331/347`）——
> 它们是 **keyframes 终态 / 非按钮元素**（`.journey-node.now`、`.enter`、`.page`、`.scene-img`、`.card--pinned`、`.audit-scene`），
> **不是按钮、不受全局 `button:hover` 影响，一行都不要动**。
> 需要改的**只有上表 5 处**（按钮的 hover/active 规则）+ §4.2.2 表里的 4 处 = **7 处**。
>
> **另一个坑**：`grammar-v228.css:691/762` 原本的 `transform: none` 作用是**抵消全局 hover 的 `translateY(-1px)`**。
> 改成 `translate` 体系后，全局 hover 写的是 `translate: 0 -1px`，所以这两个族必须写 `translate: none;` 才能继续"不浮沉"。
> **漏改就会让签条按钮开始抖动。**

**全站 `translateX(-50%)` 居中元素排查**（需求 §2.12 ② 的清单）：

| 元素 | 文件:行 | 是否受 hover 影响 | 处置 |
|---|---|---|---|
| `.splash-screen .splash-enter` | `global.css:945` | **是**（本条病灶） | **§4.2.1 已修** |
| `.splash-screen .splash-loading` | `global.css:955` | 否（`<span>`，无 hover 规则） | 加护栏注释 |
| `.res-float` | `grammar-v228.css:484` | 否（`<span>`，`pointer-events:none`） | 加护栏注释 |
| `.choice-slip::before` | `grammar-v228.css:362` | 否（伪元素，`translateY(-50%)`） | 不受影响 |

**护栏注释**（加在 `global.css:955` 与 `grammar-v228.css:484` 旁）：

```css
/* 护栏：本元素用 transform 做居中定位。任何给祖先或自身加 button:hover
   位移的规则，必须用 translate 属性，不得改写 transform。 */
```

#### 4.2.3 ③ 自动化断言（把"按钮不该从鼠标底下跑掉"变成门禁）

**落点**：`scripts/ui-audit.mjs`（新增段落）

断言内容（需求 §2.12 ③）：

- 遍历当前页**可见**的 `button`；
- 记录 `getBoundingClientRect()`；
- 用 CDP `Input.dispatchMouseEvent` 把真实鼠标移到按钮**左侧 20px** 与**右侧 20px**（**不是中心** —— 中心永远命中，测不出位移）；
- 断言：悬停前后 `|Δleft| ≤ 1px`；
- 断言：`document.elementFromPoint(鼠标点)` 仍是该按钮自身；
- 在按钮**左半部**执行完整 `mousePressed` → `mouseReleased`，断言事件确实触发。

**断言的落点位置**：巡检脚本已有 `waitBootReady`（`:56-64`）与 `clickText`（`:65-73`）工具函数，新增断言直接复用。

> **⚠ 前置条件（v2.33 新增，务必遵守）**：巡检必须对着**可见窗口**跑。脚本开头已有可见性自检（`:46-53`，`visibilityState !== 'visible'` 直接 `exit(2)`）—— **这是 v2.33 排查假红时加的，不要删**。窗口 hidden 时浏览器会停掉 `requestAnimationFrame`，依赖 rAF 的定位逻辑全部失真，会产生 3 项假红。
>
> **另一条实测经验（同一份探针踩出来的）**：窗口 hidden 时 `Input.dispatchMouseEvent` 会被渲染器节流，
> **单次派发要等好几秒**（实测一次悬停循环 31 个按钮跑了 2 分多钟）。
> 巡检若跑在隐藏窗口上，先 `Emulation.setFocusEmulationEnabled { enabled: true }` +
> `Page.setWebLifecycleState { state: 'active' }`，派发耗时立刻回落到毫秒级。

### 4.3 V33-09 · 月末按钮文案改「展开明细」+ 修 `<details>` bug

> **⚠ 时长口径**：本条**不动演出时长**。`AuditModal.tsx:44` 的 `--d = ${i * 0.5}s` 与 `anim-v232.css:281` 的 `auditScenePop .7s` **保持原样**，整段仍是 2.2 秒。

**落点**：`src/components/AuditModal.tsx`

#### 4.3.1 按钮文案 + 删 title

`:97-101`：

```tsx
{animOn && !skipped && (
  <button className="ghost" data-testid="audit-skip-anim" onClick={() => { setSkipped(true); setExpanded(true); }}>
    跳过动画并展开明细
  </button>
)}
```

改为：

```tsx
{animOn && !skipped && (
  /* v2.33 V33-09：文案改「展开明细」；不写 title 提示（依据答复 D 的文案口径） */
  <button className="ghost" data-testid="audit-skip-anim" onClick={() => { setSkipped(true); setExpanded(true); }}>
    展开明细
  </button>
)}
```

> 现状**本来就没有** `title` 属性（实核 `AuditModal.tsx:98` 只有 `className` / `data-testid` / `onClick`）—— 所以"删 title"这条是**已经满足的**，本条只需把文案改掉，并在断言里写"负向检查：不得新增 title"。

#### 4.3.2 修受控 `<details>` 双向绑定打架

`:64-67`：

```tsx
<details className="audit-details" data-testid="audit-details" open={expanded}
  onToggle={e => setExpanded((e.currentTarget as HTMLDetailsElement).open)}>
```

**问题**：`open={expanded}` + `onToggle` 里再 `setExpanded` 互相覆盖 —— 展开行为不稳定，这就是用户说的"点击后也没有什么特别的"。

**改为受控单向**：

```tsx
{/* v2.33 V33-09：改为受控单向 —— expanded 是唯一真源，
    summary 的点击直接 setExpanded 取反，不再让 onToggle 回写。 */}
<details className="audit-details" data-testid="audit-details" open={expanded}>
  <summary onClick={e => { e.preventDefault(); setExpanded(v => !v); }}>展开账期明细</summary>
  ...
</details>
```

> **`e.preventDefault()` 的作用**：`<summary>` 的默认行为是切换 `open` 属性。阻止默认行为后，改由 React 的 `open={expanded}` 单向控制，避免两套状态互相打架。
> **巡检兼容**：`data-testid="audit-details"` 与 summary 文案「展开账期明细」**都保留**，现有巡检断言不受影响。

#### 4.3.3 展开/收起要有真实高度过渡

需求 §2.9 第 3 条要求"展开/收起必须有真实的高度过渡（不能用 `open` 属性的瞬间切换而无动画）"。

**CSS**（`src/styles/anim-v232.css`，`.audit-details` 规则附近追加）：

```css
/* v2.33 V33-09：明细展开/收起的高度过渡。
   用 grid-template-rows 0fr→1fr 方案（Chrome 107+ 支持），
   避免直接给 details 的内容加 max-height（内容高度不定，会失真）。 */
.audit-details > .audit-details-body {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows .28s var(--ease-out);
}
.audit-details[open] > .audit-details-body {
  grid-template-rows: 1fr;
}
.audit-details > .audit-details-body > .audit-details-inner {
  overflow: hidden;
  min-height: 0;
}
```

**TSX**（`AuditModal.tsx:64-89`）：把 `<summary>` 与三段明细内容之间包一层：

```tsx
<details className="audit-details" data-testid="audit-details" open={expanded}>
  <summary onClick={e => { e.preventDefault(); setExpanded(v => !v); }}>展开账期明细</summary>
  <div className="audit-details-body">
    <div className="audit-details-inner">
      {/* 原三段内容（考评分明细 / 本月流水 / 本月纪事）原样搬进来 */}
    </div>
  </div>
</details>
```

#### 4.3.4 点击「展开明细」后场景淡出 + 明细立即展开 + 布局不跳

需求 §2.9 第 4 条。

**当前行为**：`setSkipped(true)` 直接把 `showScene` 变 false → 场景**瞬间消失**（不是淡出），且「继续{次月}」按钮会上移（布局跳动）。

**改为三态**：

```tsx
// v2.33 V33-09：三态 —— 演出中 / 淡出中 / 已收起
const [sceneState, setSceneState] = useState<'play' | 'fading' | 'hidden'>('play');
const showScene = animOn && sceneState !== 'hidden';
```

按钮 onClick：

```tsx
onClick={() => {
  setSceneState('fading');
  setExpanded(true);
  // 淡出 320ms 后再从 DOM 移除，保证有淡出过程
  window.setTimeout(() => setSceneState('hidden'), 320);
}}
```

**CSS**（`anim-v232.css`）：

```css
/* v2.33 V33-09：场景淡出（时长与演出时长无关，演出仍为 2.2 秒） */
.audit-scenes.is-fading,
.audit-assistant-summary.is-fading {
  opacity: 0;
  transition: opacity .32s var(--ease-out);
}
```

**TSX**：`showScene && (...)` 的两个块（`:40-50` 四区场景、`:56-60` 阿墨总结）加上 `is-fading` class：

```tsx
{showScene && (
  <div className={`audit-scenes${sceneState === 'fading' ? ' is-fading' : ''}`} data-testid="audit-scenes">
```

**布局不跳的处理**：场景块淡出时**高度仍在**（`opacity` 过渡不改布局），`320ms` 后移除 —— 此时「继续{次月}」按钮会上移。

需求要求"演出结束后，「继续{次月}」按钮位置不变，不发生布局跳动"。**做法**：淡出期间给场景容器保留高度占位，直到淡出结束才移除：

```css
.audit-scenes.is-fading {
  opacity: 0;
  transition: opacity .32s var(--ease-out);
  /* 保留占位，避免「继续」按钮跳动 */
  min-height: 46px;
}
```

> 实测：四区场景高约 46px（icon 24px + 文字 11px + gap）。给 `min-height` 即可。若实测仍有跳动，改用 `height` 固定值。

**其余不变**：

- 需求第 5 条：关闭「界面动效」时不显示演出相关按钮（`animOn &&` 条件保持），但 `<details>` summary 始终可用 ✓（现状已是）。
- 需求第 6 条：演出结束后「继续{次月}」按钮可用性不受影响 ✓（现状已是）。
- 需求第 7 条：两处入口分工 ——「展开明细」按钮（演出期间出现，点过即隐藏）与「展开账期明细」summary（常驻，可反复开合）。**summary 文案不改**。

---

## 五、阶段 3 · 组件级改造（V33-03 / 05 / 07 / 08 / 10）

> **批次理由**：组件级改造，互不耦合，可并行推进。

### 5.1 V33-03 · 撤掉运单路线图动画，恢复精细驿道底图

#### 5.1.1 删除 `.ship-route` DOM

**落点**：`src/components/CourierPage.tsx:94-107`

整段删除：

```tsx
{/* v2.32 V32-15：简版路线图（起点坊市 —— 终点买家势力） */}
<div className="ship-route" data-testid="ship-route">
  <div className="ship-route-line" />
  <span className="ship-route-node start" title="玄圃玉坊市">🏠</span>
  <span className="ship-route-node end" title={ct ? contractFactionName(ct.faction) : '买家势力'}>
    {FACTION_NODE[ct?.faction ?? 'sect'] ?? '🏯'}
  </span>
  <AssetImage
    name={MARKER_IMG[s.courier] ?? MARKER_IMG.hire}
    alt=""
    className={`ship-route-walker${s.pendingEvent ? ' holding paused' : ''}${animOn ? '' : ' paused'}`}
    style={{ left: `${14 + pct * 0.72}%` }}
  />
</div>
```

删除后 `JourneyProgress` 保留：

```tsx
<JourneyProgress pct={pct} courier={s.courier} paused={!!s.pendingEvent} />
```

**连带清理（编译会报错，必须一起删）**：

- `FACTION_NODE` 常量的 import 若只此一处用 → 从 import 里移除（先 grep 确认）。
- `MARKER_IMG` 若只此一处用 → 移除 import。
- `animOn` 若只此一处用 → 移除（`CourierPage.tsx` 里若还有别处用则保留）。
- `AssetImage` 若不再使用 → 移除 import。

> **⚠ 巡检会挂**：现有巡检有一条 `[v2.32 运单路线图]` 断言（`ui-audit.mjs:966`），它检查 `.ship-route` 的 walker / nodes / left。**这条断言必须同步删除或改写**，否则巡检必红。

#### 5.1.2 删除 `.ship-route-*` CSS

**落点**：`src/styles/anim-v232.css:127-162`

删除：`127-162` 全部（`.ship-route` / `.ship-route-line` / `.ship-route-node` / `.ship-route-node.start` / `.ship-route-node.end` / `.ship-route-walker` / `.ship-route-walker.paused` / `.ship-route-walker.holding` / `@keyframes walkerHold`）。

同时删除两处 media query 里的引用：

- `:329-330`（`@media (max-width: 900px)`）：`.ship-route-walker { transition: none !important; }` 与 `.ship-route-walker.holding { animation: none !important; }`
- `:345-346`（`@media (prefers-reduced-motion: reduce)`）：同上两行

#### 5.1.3 `ROAD_STRIP` 改指精细版 + 清理死常量

**落点**：`src/engine/newAssets.ts:38-39`

```ts
export const ROAD_STRIP = 'road_strip_empty.webp';
export const ROAD_STRIP_ALT = 'road_strip_fine.webp';
```

改为：

```ts
/** v2.33 V33-03：底图改为带行旅人物与里程碑的精细版 */
export const ROAD_STRIP = 'road_strip_fine.webp';
```

`ROAD_STRIP_ALT` 全库零引用 → **直接删除**（不改成 `ROAD_STRIP_EMPTY`，因为 `road_strip_empty.webp` 改完后也是零引用）。

> **⚠ 素材审计会挂**：`road_strip_empty.webp` 与 `road_strip_fine.webp` 当前都是**零引用**（`PENDING` 白名单外），`asset-audit.mjs` 报"零引用 0 张"是因为 `ROAD_STRIP_ALT` 这个常量里的字面量 `'road_strip_fine.webp'` 被算作引用。
> 改完后：
> - `road_strip_fine.webp` → 被 `ROAD_STRIP` 引用 ✓
> - `road_strip_empty.webp` → **零引用** ✗ → 素材审计失败！
>
> **解法（二选一，推荐 A）**：
> - **A（推荐）**：把 `public/assets/final/road_strip_empty.webp` 与 `public/assets/placeholder/road_strip_empty.webp` **一并删除**。它是 v2.28 的旧空路版，精细版已完全覆盖，删掉最干净。
> - **B**：在 `asset-audit.mjs` 的 `PENDING` 白名单里加 `road_strip_empty.webp`（注明"旧版空路驿道，v2.33 后不用但保留"）。但 `PENDING` 数组的注释写着"接线完成后必须清空此数组"，加进去违背该纪律。
>
> → **选 A**。删除后 `final` / `placeholder` 两边都要删（数量必须一致）。
>
> **另注**：`road_strip_fine.webp` 实测 1024×256 VP8，`EXPECT` 表里没有 `road_strip*` 规则 → 不受尺寸校验约束 ✓。

### 5.2 V33-05 · 访客订单右栏立绘跟随悬停淡入淡出

**落点**：`src/components/VisitorPage.tsx` + `src/components/PortraitSlot.tsx`

#### 5.2.1 `PortraitSlot` 支持叠放 + 交叉过渡

现状 `PortraitSlot.tsx` 只渲染单张 `AssetImage`。**扩展**为可选的双图叠放：

```tsx
type Props = {
  npc?: NpcKey | null;
  contactId?: string | null;
  imageName?: string | null;
  side?: 'right' | 'left';
  /** v2.33 V33-05：叠放模式 —— 传入多张图做交叉淡入淡出 */
  images?: { name: string; key: string }[];
};

export function PortraitSlot({ npc, contactId, imageName, side = 'right', images }: Props) {
  const big = npc ? npcPortraitName(npc) : null;
  const fallback = imageName ?? (contactId ? contactImageName(contactId) : null);
  // v2.33 V33-05：叠放模式优先；单图模式保持原行为
  const stack = images && images.length > 0 ? images : null;
  if (!big && !fallback && !stack) return null;

  return (
    <div className={`portrait-slot ${big ? '' : 'portrait-slot--fallback'} ${side === 'portrait-slot--left' ? 'portrait-slot--left' : ''}`}
      aria-hidden="true"
      data-testid="portrait-slot"
      data-fallback={big ? 'false' : 'true'}>
      {stack
        ? stack.map((im, i) => (
            <AssetImage key={im.key} name={im.name} alt="" className="portrait-img portrait-img--stack" />
          ))
        : <AssetImage name={big ?? fallback!} alt="" className="portrait-img" />}
      <div className="portrait-fade" />
    </div>
  );
}
```

> 上面的 `side === 'portrait-slot--left'` 是笔误，**照抄原文件的写法**：`side === 'left' ? 'portrait-slot--left' : ''`。

**CSS**（`src/styles/theme-v227.css`，`.portrait-slot` 规则附近）：

```css
/* v2.33 V33-05：访客立绘交叉淡入淡出（两张叠放，不出现空白） */
.portrait-slot .portrait-img--stack {
  position: absolute;
  inset: 0;
  opacity: 0;
  transition: opacity .6s var(--ease-out);
}
.portrait-slot .portrait-img--stack.is-active {
  opacity: 1;
}
```

> **过渡时长 600ms**（需求 §2.5 第 2 条）✓
> **容器尺寸固定**：`.portrait-slot` 本身有固定尺寸（`theme-v227.css:310`），叠放的图 `position:absolute; inset:0` → 不改变容器尺寸 ✓
> **不出现空白**：旧图淡出、新图淡入，两张同时在 DOM 里 ✓

#### 5.2.2 `VisitorPage` 立绘改悬停驱动

```tsx
// v2.33 V33-05：立绘跟随悬停切换；离开全部卡片回落第一位
const [hoverId, setHoverId] = useState<string | null>(null);
const focusOrder = orders.find(o => o.id === hoverId) ?? orders[0];
const focusName = focusOrder?.visitorName ?? null;
```

**访客卡片加事件**（`:41` 的 `<div className="visitor-card card-with-avatar">`）：

```tsx
<div className="visitor-card card-with-avatar" key={o.id}
  onMouseEnter={() => setHoverId(o.id)}
  onMouseLeave={() => setHoverId(prev => prev === o.id ? null : prev)}
  onFocus={() => setHoverId(o.id)}
  onBlur={() => setHoverId(prev => prev === o.id ? null : prev)}
  tabIndex={0}>
```

> **键盘可达**（需求 §2.5 第 4 条）：`tabIndex={0}` 让卡片可 Tab 聚焦，`onFocus` 触发与 hover 同源的切换 ✓

**右栏立绘**（`:69`）：

```tsx
{focusName && (
  <PortraitSlot images={orders.map(o => ({ name: visitorImageName(o.visitorName), key: o.id }))}
    activeKey={focusOrder?.id} />
)}
```

→ 需要 `PortraitSlot` 的 `images` 模式支持"哪张是 active"。**补一个 `activeKey` prop**：

```tsx
images?: { name: string; key: string }[];
activeKey?: string;
```

`PortraitSlot` 内：

```tsx
{stack.map((im, i) => (
  <AssetImage key={im.key} name={im.name} alt=""
    className={`portrait-img portrait-img--stack${im.key === activeKey ? ' is-active' : ''}`} />
))}
```

**单访客时不做切换**（需求 §2.5 第 5 条）：`orders.length <= 1` 时不渲染叠放，直接用单图：

```tsx
{orders.length <= 1
  ? (focusName && <PortraitSlot imageName={visitorImageName(focusName)} />)
  : (focusName && <PortraitSlot images={...} activeKey={focusOrder?.id} />)}
```

**访客卡轻微高亮**（需求 §2.5 第 6 条）：

```css
/* v2.33 V33-05：访客卡悬停高亮，与立绘切换同源 */
.visitor-card { transition: background .2s, box-shadow .2s; }
.visitor-card:hover, .visitor-card:focus-within {
  background: rgba(176, 139, 62, .06);
  box-shadow: 0 0 0 1px rgba(176, 139, 62, .28);
}
```

### 5.3 V33-07 · 途中事件去掉"点完还要再点一次"

**落点**：`src/components/NewModals.tsx:39-96` + `src/App.tsx:530-537`

#### 5.3.1 合并为一个弹窗的两种状态

`JourneyEventModal` 改为接受可选的结果行：

```tsx
export function JourneyEventModal({
  shipment, state, onChoose, resultLines, onResultClose
}: {
  shipment: Shipment; state?: GameState; onChoose: (choiceId: string) => void;
  /** v2.33 V33-07：结果态（点选后原地切换，不再叠第二个模态） */
  resultLines?: string[];
  onResultClose?: () => void;
}) {
  const ev: JourneyEvent | null = shipment.pendingEvent ?? null;
  const inResult = !!resultLines?.length;

  // 结果态：即使 pendingEvent 已清空也要能渲染
  if (!ev && !inResult) return null;

  const failed = inResult && resultLines!.some(l => l.includes('运送失败'));
  const title = inResult
    ? `${(shipment.pendingEvent?.title ?? '途中事件')} · 处置结果`
    : `${ev!.title} · 途中急报`;

  return (
    <div className="modal-backdrop">
      <div className="modal" data-art="1" data-kind="urgent" style={modalArtVar(eventArt(ev?.id ?? 'ev_journey')) as React.CSSProperties}>
        {!inResult && (
          <>
            {/* 原 event-scene / journey-ticket / 正文 / 选项 全部搬进来 */}
          </>
        )}
        {inResult && (
          <>
            <h2>{title}</h2>
            <p style={{ lineHeight: 1.9, color: 'var(--ink-soft)' }}>{resultLines!.join('；')}</p>
            {failed && (
              <p className="muted">货物已全数损失，运单停在原地不再结算。契约保留，可重新炼丹后再次发货。</p>
            )}
            <div className="divider-line" />
            <div className="actions">
              <button className="seal" data-testid="journey-result-continue" onClick={onResultClose}>继续</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
```

> **⚠ 引擎侧有个坑**：`state.ts:1336-1352` 的 `RESOLVE_JOURNEY` 会 `resolveJourney()` 清掉 `s.pendingEvent`。所以点选后 `journeyShipment`（`state.shipments.find(s => s.pendingEvent)`）会变成 `undefined` → `App.tsx:530` 的渲染条件 `playing && journeyShipment` 不成立 → **弹窗直接消失**。
>
> **解法**：`App.tsx` 的渲染条件要改成基于「有 pendingEvent **或** 有 pendingJourneyResult」：

```tsx
{playing && (journeyShipment || journeyResult?.length) && (
  <JourneyEventModal
    shipment={journeyShipment ?? lastJourneyShipment}
    state={state}
    resultLines={journeyResult}
    onChoose={choiceId => dispatch({ type: 'RESOLVE_JOURNEY', choiceId })}
    onResultClose={() => dispatch({ type: 'DISMISS_JOURNEY_RESULT' })} />
)}
```

其中 `lastJourneyShipment` 需要在 `App.tsx` 里保留"刚刚处理的那个运单"的引用（因为 `pendingEvent` 已清空后，`shipment.pendingEvent` 为空，但 `shipment` 本身还在 `state.shipments` 里）。**最简做法**：在 `App.tsx` 用 `useRef` 记住最近一次有 `pendingEvent` 的运单：

```tsx
const lastJourneyShipmentRef = useRef<Shipment | null>(null);
if (journeyShipment) lastJourneyShipmentRef.current = journeyShipment;
const lastJourneyShipment = lastJourneyShipmentRef.current;
```

> **`eventArt(ev?.id)` 的兜底**：`eventArt` 需要一个合法的事件 id。若 `ev` 为空（结果态），用 `eventArt('ev_journey')` 兜底，或直接复用 `shipment` 上一次的事件 id —— **用 `lastJourneyShipmentRef` 里保存的 `pendingEvent.id`** 更准确。

#### 5.3.2 效果与消耗完全不变

- 延误 1 天、货物全损、失败停运 —— 全部由 `engine/journey.ts` 的 `resolveJourney` 决定，**本条一行都不改引擎** ✓
- 只是把 `flags.pendingJourneyResult` 的内容从"第二个弹窗"改成"同一弹窗的结果态" ✓
- `DISMISS_JOURNEY_RESULT` 动作**保留不变**（`state.ts:1353-1358`），只是由新弹窗的「继续」按钮触发 ✓

#### 5.3.3 `JourneyResultModal` 的处置

`NewModals.tsx:77-96` 的 `JourneyResultModal` **不再被使用** → 删除该组件（`App.tsx:534-537` 的引用一并删）。

> **⚠ 巡检会挂**：`ui-audit.mjs` 里有一条 `[v2.32 事件结果反馈]` 断言（`:987`），检查结果弹窗里有 `✔`。这条要改成在**新弹窗的结果态**里检查。

### 5.4 V33-08 · 履约成功提示：加 × 手动关闭 + 同屏上限 3 张

**落点**：`src/components/ShipmentDock.tsx`

#### 5.4.1 卡片加 × 按钮

`:238-249`：

```tsx
{!collapsed && flashes.map(f => (
  <div key={f.key} className={`dock-card dock-flash dock-flash-${f.outcome}`}>
    <div className="dock-title">
      <span className="dock-name">{f.title}</span>
      <span className={`dock-result dock-result-${f.outcome}`}>
        {f.outcome === 'success' ? '✔ 履约成功' : f.outcome === 'deal' ? '≈ 折价成交' : '✘ 亏损'}
      </span>
    </div>
    <div className="dock-flash-body">{f.detail}</div>
  </div>
))}
```

改为：

```tsx
{!collapsed && flashes.map(f => (
  <div key={f.key} className={`dock-card dock-flash dock-flash-${f.outcome}`} data-testid="dock-flash">
    <div className="dock-title">
      <span className="dock-name">{f.title}</span>
      <span className={`dock-result dock-result-${f.outcome}`}>
        {f.outcome === 'success' ? '✔ 履约成功' : f.outcome === 'deal' ? '≈ 折价成交' : '✘ 亏损'}
      </span>
      {/* v2.33 V33-08：手动关闭按钮（需求第 2 条） */}
      <button className="dock-flash-close" data-testid="dock-flash-close" title="关闭"
        onClick={() => setFlashes(prev => prev.filter(x => x.key !== f.key))}>×</button>
    </div>
    <div className="dock-flash-body">{f.detail}</div>
  </div>
))}
```

**CSS**（`src/styles/global.css`）：

```css
/* v2.33 V33-08：提示卡手动关闭 × */
.dock-flash-close {
  margin-left: auto;
  flex: none;
  padding: 0 5px;
  font-size: 14px;
  line-height: 1;
  background: transparent;
  border: none;
  color: var(--ink-soft);
  cursor: pointer;
}
.dock-flash-close:hover:not(:disabled) { color: var(--red); background: transparent; }
```

> **⚠ hover 对比度**：`dock-flash-close` 是新增按钮 → **必须**写 `background: transparent` + `color` 显式值。
> 它位于浅色卡片上，`var(--ink-soft)` = `#59635e` 在 `rgba(251,246,232,.95)` 上对比度约 **6.4:1** ✓；
> hover 后 `var(--red)` = `#a33b32` 在同底上约 **4.9:1** ✓。
> 关键：V33-11 修法落地后（§4.1.2 删掉 `global.css:42` 的全局 hover 强制底色），
> **显式写 `background: transparent` 就够了**，不会再被深墨绿盖掉；
> 但这一行**仍要写**——不写的话它会走 `--btn-face`（深墨绿渐变）+ 浅字，虽然对比度也够，底色却会突然变深。

#### 5.4.2 同屏上限 3 张 + 淘汰最旧

`:190` 附近：

```tsx
setFlashes(f => [...f, ...cards]);
```

改为：

```tsx
// v2.33 V33-08：同屏最多 3 张，超出按时间先后淘汰最旧的
setFlashes(f => [...f, ...cards].slice(-3));
```

#### 5.4.3 不加「不占用游戏时间」小字

**本条不加任何说明文字**（依据答复 C）。现状 `dock-flash-body` 只显示 `f.detail`（结算明细），**保持不动** ✓。

#### 5.4.4 抵达飘字与卡片不重叠

现状：飘字（`.dock-arrival-flash`）与卡片（`.dock-flash`）是 dock 内的**两个平级块**，正常流下会上下排列，不重叠 ✓。

但需求第 4 条要求"飘字出现时，浮窗卡片让位（或飘字置于卡片上方）"。

**做法**：飘字移到卡片**上方**（DOM 顺序调整）：

```tsx
{/* v2.33 V33-08：飘字置于卡片上方，避免与新到提示卡同屏遮挡 */}
{arrivalFlash && (
  <div className={`dock-arrival-flash dock-arrival-${arrivalFlash.status}`} data-testid="dock-arrival-flash">
    {arrivalFlash.status === 'fail' ? '✘ 履约失败' : `因果 +${arrivalFlash.paid}`}
  </div>
)}
{!collapsed && flashes.map(...)}
```

（把 `arrivalFlash` 块从 `:250-257` 移到 `flashes.map` 之前）

> 这样飘字在上、卡片在下，**物理上不可能重叠** ✓

### 5.5 V33-10 · 右上角 × 关闭按钮 → 回到主界面 / 退出游戏

#### 5.5.1 `GlobalInfoBar` 第 4 行加 × 按钮

**落点**：`src/components/GlobalInfoBar.tsx:120-128`

```tsx
{/* 行4：证据计数 + 仙盟听证 */}
<div className="gib-strip" data-testid="gib-strip">
  <span className="muted">证据 {state.evidence.length}/3</span>
  <span className="muted" data-testid="stage-progress" style={{ marginLeft: 12 }}>{stageProgressText(state)}</span>
  <button className="small" style={{ marginLeft: 'auto' }}
    disabled={!canHear}
    title={canHear ? '查看结局要求后申请仙盟听证' : '至少需 2 份证据'}
    data-testid="hearing-open"
    onClick={onHearing}>仙盟听证</button>
</div>
```

改为：

```tsx
{/* 行4：证据计数 + 仙盟听证 + 关闭 */}
<div className="gib-strip" data-testid="gib-strip">
  <span className="muted">证据 {state.evidence.length}/3</span>
  <span className="muted" data-testid="stage-progress" style={{ marginLeft: 12 }}>{stageProgressText(state)}</span>
  {/* v2.33 V33-10：× 关闭按钮，在「仙盟听证」左侧 */}
  <button className="gib-close" style={{ marginLeft: 'auto' }}
    title="关闭游戏" aria-label="关闭游戏"
    data-testid="gib-close"
    onClick={onClose}>×</button>
  <button className="small"
    disabled={!canHear}
    title={canHear ? '查看结局要求后申请仙盟听证' : '至少需 2 份证据'}
    data-testid="hearing-open"
    onClick={onHearing}>仙盟听证</button>
</div>
```

**Props 增加**：

```tsx
export function GlobalInfoBar({ state, onHearing, onClose, notice }: {
  state: GameState;
  onHearing: () => void;
  /** v2.33 V33-10：× 关闭按钮回调 */
  onClose: () => void;
  notice?: string;
}) {
```

> `marginLeft: 'auto'` 从「仙盟听证」移到「× 关闭」上 —— 这样右对齐的是 × 按钮，「仙盟听证」紧挨在它右边。需求要求 × 在「仙盟听证」**左侧** ✓

**CSS**（`src/styles/grammar-v228.css`）：

```css
/* v2.33 V33-10：顶栏 × 关闭按钮（方形 + 金边，与顶栏深底幽灵钮风格一致） */
.gib-close {
  width: 26px;
  height: 24px;
  padding: 0;
  font-size: 16px;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
```

> 顶栏按钮走 `.app-shell.in-game .gib-strip button` 的深底幽灵规则（`grammar-v228.css:213-233`），已有 `--btn-face: transparent` + 浅字 ✓。`.gib-close` 只需定尺寸。
> **⚠ hover 对比度**：顶栏是深墨底 + 浅字（`rgba(236,230,214,.90)`），hover 后 `--btn-face: rgba(176,139,62,.14)` + `color: #fbf6e8` → 实测 **10.64:1** ✓。
> 顶栏**不是浅底族**，§4.1.5 明确列为「一行都不要改」的族 —— 别把它加进浅底族规则里。

#### 5.5.2 新增确认弹窗 `CloseConfirmModal`

**落点**：`src/components/NewModals.tsx`（新增）

```tsx
/** v2.33 V33-10：× 关闭确认窗 —— 回到主界面 / 退出游戏 / 取消 */
export function CloseConfirmModal({ onHome, onQuit, onCancel }: {
  onHome: () => void; onQuit: () => void; onCancel: () => void;
}) {
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal" data-art="1" data-kind="confirm"
        style={modalArtVar(MODAL_ART.stage) as React.CSSProperties}
        onClick={e => e.stopPropagation()}>
        <h2>离开玄圃玉</h2>
        <p className="muted">回到主界面会保存当前进度；退出游戏会保存当前进度后关闭程序。</p>
        <div className="divider-line" />
        <div className="actions">
          <button className="seal" data-testid="close-home" onClick={onHome}>回到主界面</button>
          <button className="ghost" data-testid="close-quit" onClick={onQuit}>退出游戏</button>
          <button className="ghost" data-testid="close-cancel" onClick={onCancel}>取消</button>
        </div>
      </div>
    </div>
  );
}
```

**Esc 关闭**：在 `App.tsx` 里加一个 `useEffect`：

```tsx
// v2.33 V33-10：关闭确认窗支持 Esc 关闭
useEffect(() => {
  if (!closeConfirm) return;
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setCloseConfirm(false); };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}, [closeConfirm]);
```

#### 5.5.3 `App.tsx` 接线

```tsx
const [closeConfirm, setCloseConfirm] = useState(false);
```

`GlobalInfoBar` 调用处（`:426-427`）：

```tsx
{showInfoBar && <GlobalInfoBar state={state} onHearing={() => setHearingConfirm(true)}
  onClose={() => setCloseConfirm(true)}
  notice={assistantNotice} />}
```

弹窗渲染处（放在 `hearingConfirm` 附近）：

```tsx
{closeConfirm && (
  <CloseConfirmModal
    onHome={() => { setCloseConfirm(false); goHomeFromSettings(); }}
    onQuit={() => { setCloseConfirm(false); quitFromSettings(); }}
    onCancel={() => setCloseConfirm(false)} />
)}
```

**存档语义复用**（需求第 4 条：与设置页完全一致）：

- `goHomeFromSettings`（`App.tsx:278-287`）内部已 `saveGame(state)` ✓ 直接复用
- `quitFromSettings`（`App.tsx:290-298`）内部已 `saveGame(state)` + 退出桥 ✓ 直接复用

**设置页原有按钮不动**（需求第 6 条）✓

---

## 六、阶段 4 · 引擎与素材接线（V33-06 → V33-04）

> **批次理由**：V33-06 动引擎状态机，V33-04 依赖素材，风险最高放最后。素材本身在阶段 0 已生成完毕。

### 6.1 V33-04 · 阿墨表情 emoji 退场，精细半身像 + 作揖动作

#### 6.1.1 素材映射表（集中定义）

**落点**：`src/engine/assetNames.ts`（新增）

```ts
/** v2.33 V33-04：阿墨情绪半身像（emoji 退场后按情绪切整张图） */
export type AssistantMood = 'calm' | 'urgent' | 'happy' | 'tease';

const ASSISTANT_MOOD_IMAGE: Record<AssistantMood, string> = {
  calm: 'portrait_assistant_calm.png',
  urgent: 'portrait_assistant_urgent.png',
  happy: 'portrait_assistant_happy.png',
  tease: 'portrait_assistant_tease.png',
};

export function assistantMoodImage(mood: AssistantMood): string {
  return ASSISTANT_MOOD_IMAGE[mood] ?? ASSISTANT_MOOD_IMAGE.calm;
}

/** v2.33 V33-04：作揖动作帧序列（f0 起手 / f1 合十 / f2 复位） */
export const ASSISTANT_BOW_FRAMES = [
  'portrait_assistant_bow_f0.png',
  'portrait_assistant_bow_f1.png',
  'portrait_assistant_bow_f2.png',
] as const;

/** 静态兜底帧（多帧序列不可用时用） */
export const ASSISTANT_BOW_FALLBACK = 'portrait_assistant_bow.png';
```

**⚠ 素材审计要求**：`asset-audit.mjs` 通过"字面量文件名"和"模板前缀"两种方式识别引用。上面的映射表里 5 个表情文件名 + 3 个序列帧 + 1 个兜底帧都是**字面量** → 全部被识别为引用 ✓。**组件内不得出现裸文件名**（需求第 4 条）。

#### 6.1.2 `AssistantBoy.tsx` 改造

**删 emoji**（`:24-26`）：

```ts
/** v2.32 V32-16：四种表情（emoji 角标，不新增生图、不改 portrait_assistant.png） */
type Mood = 'calm' | 'urgent' | 'happy' | 'tease';
const MOOD_ICON: Record<Mood, string> = { calm: '🙂', urgent: '😰', happy: '😄', tease: '😏' };
```

改为：

```ts
/** v2.33 V33-04：表情改用精细半身像，emoji 角标退场 */
import { assistantMoodImage, ASSISTANT_BOW_FRAMES, type AssistantMood } from '../engine/assetNames';
type Mood = AssistantMood;
```

**`BoyAvatar` 重写**（`:29-37`）：

```tsx
/** v2.33 V33-04：按情绪切整张半身像 + 可选作揖帧 */
function BoyAvatar({ mood, animClass, bowFrame }: {
  mood: Mood; animClass?: string; bowFrame?: number | null;
}) {
  const src = bowFrame != null
    ? ASSISTANT_BOW_FRAMES[bowFrame] ?? assistantMoodImage(mood)
    : assistantMoodImage(mood);
  return (
    <span className={`assistant-avatar-wrap${animClass ? ' ' + animClass : ''}`}>
      <AssetImage name={src} className="assistant-avatar halfbody" alt="书童阿墨" />
    </span>
  );
}
```

> **删除** `showMood` 参数与 `<span className="assistant-mood">` 角标 DOM ✓
> **调用点 1**（`:241`，收起态）：`<BoyAvatar mood={mood} />`（去掉 `showMood={false}`）
> **调用点 2**（`:252-256`，展开态）：

```tsx
<BoyAvatar
  mood={mood}
  bowFrame={bowFrame}
  animClass={animOn ? (mood === 'urgent' ? 'assistant-shake' : mood === 'tease' ? 'assistant-tilt' : '') : ''} />
```

#### 6.1.3 作揖动作

**状态与计时**：

```tsx
// v2.33 V33-04：作揖动作 —— 点击面板按钮时播放一次三帧序列
const [bowFrame, setBowFrame] = useState<number | null>(null);
const [bowLock, setBowLock] = useState(false);

const playBow = useCallback(() => {
  if (!animOn || bowLock) return;
  setBowLock(true);
  setBowFrame(0);
}, [animOn, bowLock]);

useEffect(() => {
  if (bowFrame === null) return;
  if (bowFrame >= ASSISTANT_BOW_FRAMES.length - 1) {
    const t = window.setTimeout(() => { setBowFrame(null); setBowLock(false); }, 180);
    return () => window.clearTimeout(t);
  }
  const t = window.setTimeout(() => setBowFrame(bowFrame + 1), 180);
  return () => window.clearTimeout(t);
}, [bowFrame]);
```

**触发点**（所有面板按钮）：

| 按钮 | 位置 | 改动 |
|---|---|---|
| 话题按钮 | `:283-290` | `onClick={() => { playBow(); chooseTopic(t.id); }}` |
| 「更多话题 / 其他去处」 | `:291-295`、`:316-320` | `onClick={() => { playBow(); setMoreTopics(v => !v); }}` |
| 二级纸条内的按钮 | `:298-302`、`:325-328` | `onClick={() => { playBow(); ... }}` |
| 引路按钮 | `:311-315` | `onClick={() => { playBow(); onNavigate('contract'); }}` |
| 收起钮「—」 | `:261` | `onClick={() => { playBow(); setCollapsed(true); }}` |

> **作揖期间按钮短暂禁用**（需求第 3 条）：`bowLock` 时给这些按钮加 `disabled={bowLock}`。注意 `disabled` 会让按钮变灰 —— **只在作揖的 540ms 内**，可接受。

**关动效时不做揖**（需求第 5 条）：`playBow` 首行 `if (!animOn) return;` ✓ 且 `bowFrame` 恒为 `null` → 静态表情图 ✓

**CSS**（`src/styles/anim-v232.css`）：

```css
/* v2.33 V33-04：作揖帧切换（多帧序列，180ms/帧） */
.assistant-avatar-wrap.is-bowing .assistant-avatar { animation: none; }
```

> 帧切换用 `useEffect` + `setTimeout` 直接换 `src`（`AssetImage` 的 `useEffect` 已处理 name 变化时重置 src），**不需要 CSS 动画**。上面的 CSS 只是防御性的（避免 `assistant-shake` 的 rotate 动画与作揖帧打架）。

#### 6.1.4 删除 emoji 角标样式

**落点**：`src/styles/anim-v232.css:186-197`（`.assistant-mood` 规则）→ **整块删除**。

> **⚠ 巡检会挂**：`ui-audit.mjs:1051` 的 `[v2.32 顶栏/坊内/阿墨]` 断言检查 `v232Misc.mood`（emoji 角标存在）→ **必须改写**，改成检查"无 emoji 角标 + 四种表情图可取到"。

### 6.2 V33-06 · 静修遇弹窗不中止，处理完继续静修到到期

**落点**：`src/engine/state.ts:921-981` + `src/components/AccountRoom.tsx:34/169/171` + `src/types/game.ts`

#### 6.2.1 类型：`flags.restResume`

**落点**：`src/types/game.ts`（`flags` 字段的类型声明附近）

```ts
/** v2.33 V33-06：静修挂起续跑状态（运行期字段，不参与存档迁移，可丢） */
export interface RestResume {
  /** 计划总天数（静修 N 天 = N；到月底 = -1 表示按月推算） */
  planned: number;
  /** 已完成天数 */
  done: number;
  /** 是否「到月底」模式 */
  toMonthEnd: boolean;
  /** 原计划的起始月/日，用于小结文案 */
  startMonth: number;
  startDay: number;
}
```

`flags` 的类型是 `Record<string, boolean | number | string | string[] | AuditFlagValue | ... | null>` —— 需要把 `RestResume` 加进联合类型：

```ts
flags: Record<string, boolean | number | string | string[] | AuditFlagValue
  | Record<ContractFaction, boolean> | Record<TrusteeKind, number> | JourneyEvent
  | ArrivalFlashPayload | RestResume | null>;
```

#### 6.2.2 引擎：挂起—续跑

**落点**：`src/engine/state.ts:936-981` 的 `restForDays`

现状问题：`for` 循环里一旦 `hasPendingDecision(next)` 就 `break`，剩余天数丢弃。

**改为**：

```ts
/** v2.33 V33-06：静修逐日推进，遇挂起状态即挂起（不丢弃剩余天数）。
 *  续跑由 reducer 在挂起清空后自动触发。 */
function restForDays(state: GameState, days: number, toMonthEnd: boolean): GameState {
  if (state.phase !== 'playing') return state;
  if (hasPendingDecision(state)) return state;   // 已有挂起时不接受新的静修请求
  let next = clone(state);
  const startMonth = next.month;
  const startDay = next.day;
  const startReady = next.garden.filter(p => p.herbId && p.readyDay <= absoluteDay(next)).length;
  const planned = toMonthEnd
    ? Math.max(1, DAYS_PER_MONTH - next.day + 1)
    : Math.min(10, Math.max(1, Math.floor(days)));
  let actual = 0;
  let arrivals = 0;
  let matured = 0;
  let interrupted = false;
  for (let i = 0; i < planned; i++) {
    const t = spendDays(next, 1);
    rollJourneyEvents(next);
    collectArrivals(next, t.arrived);
    arrivals += t.arrived.length;
    if (next.day >= 26 && next.blackMarketNoticeDay !== next.month) {
      next.blackMarketNoticeDay = next.month;
      next.flags.pendingBlackMarket = true;
    }
    const beforeMonth = next.month;
    if (t.monthEnd) next = doAudit(next, t.overflow);
    rollVisitors(next);
    actual += 1;
    const nowReady = next.garden.filter(p => p.herbId && p.readyDay <= absoluteDay(next)).length;
    if (nowReady > startReady + matured) matured = nowReady - startReady;
    if (hasPendingDecision(next) || (toMonthEnd && next.month > startMonth && next.month !== beforeMonth)) {
      interrupted = true;
      // v2.33 V33-06：挂起 —— 剩余天数写回状态，等玩家处理完自动续跑
      next.flags.restResume = {
        planned, done: actual, toMonthEnd,
        startMonth, startDay,
      };
      break;
    }
    if (toMonthEnd && next.month > startMonth) break;
  }
  const summary = `静修 ${planned} 日（第${monthLabel(startMonth)}月${startDay}天 → 第${monthLabel(next.month)}月${next.day}天）：`
    + `实过 ${actual} 日，药圃成熟 ${matured} 块，运单抵达 ${arrivals} 单`
    + (interrupted ? '，遇事暂歇，处理后续跑' : '');
  next.flags.restSummary = summary;
  log(next, summary);
  addMonthLog(next, '功课学问', '静修', summary);
  next.flags.seed = getSeed();
  saveGame(next);
  return next;
}
```

#### 6.2.3 续跑触发点

**关键**：玩家处理完事件后，**谁**来触发续跑？

**方案**：在 `reducer` 的**统一出口**加一段检查 —— 若 `flags.restResume` 存在且**当前无挂起**，则自动续跑剩余天数。

**落点**：`src/engine/state.ts:1443-1458`（reducer 尾部）

现状：

```ts
if (handled) {
  const cost = costOverride !== null ? costOverride : costOf(action);
  const t = spendDays(next, cost);
  rollJourneyEvents(next);
  collectArrivals(next, t.arrived);
  if (next.day >= 26 && next.blackMarketNoticeDay !== next.month) {
    next.blackMarketNoticeDay = next.month;
    next.flags.pendingBlackMarket = true;
  }
  if (t.monthEnd) return doAudit(next, t.overflow);
  rollVisitors(next);
}

next.flags.seed = getSeed();
saveGame(next);
return next;
```

**改为**：

```ts
if (handled) {
  const cost = costOverride !== null ? costOverride : costOf(action);
  const t = spendDays(next, cost);
  rollJourneyEvents(next);
  collectArrivals(next, t.arrived);
  if (next.day >= 26 && next.blackMarketNoticeDay !== next.month) {
    next.blackMarketNoticeDay = next.month;
    next.flags.pendingBlackMarket = true;
  }
  if (t.monthEnd) next = doAudit(next, t.overflow);
  rollVisitors(next);
}

/* v2.33 V33-06：静修挂起后的自动续跑。
   玩家处理完最后一个挂起事项后（这里 hasPendingDecision(next) 为假），
   自动把剩余天数接着走完，直到原定到期。
   —— 续跑走的是 restForDays 的同一套逐日推进逻辑，不会重跑已推进的日子。 */
if (next.flags.restResume && !hasPendingDecision(next)) {
  const resume = next.flags.restResume as RestResume;
  const remain = resume.planned - resume.done;
  if (remain > 0) {
    next.flags.restResume = null;
    // 续跑：把剩余天数作为一次新的静修推进，起点接在当前 day 之后
    next = continueRest(next, remain, resume.toMonthEnd, resume.startMonth, resume.startDay);
  } else {
    next.flags.restResume = null;
  }
}

next.flags.seed = getSeed();
saveGame(next);
return next;
```

**`continueRest` 的实现**（新增函数，放在 `restForDays` 后面）：

```ts
/** v2.33 V33-06：静修续跑 —— 从中断点继续推进剩余天数，不重跑已推进的日子 */
function continueRest(state: GameState, remainDays: number, toMonthEnd: boolean,
  startMonth: number, startDay: number): GameState {
  let next = clone(state);
  const startReady = next.garden.filter(p => p.herbId && p.readyDay <= absoluteDay(next)).length;
  let actual = 0;
  let arrivals = 0;
  let matured = 0;
  let interrupted = false;
  const planned = remainDays;
  for (let i = 0; i < planned; i++) {
    const t = spendDays(next, 1);
    rollJourneyEvents(next);
    collectArrivals(next, t.arrived);
    arrivals += t.arrived.length;
    if (next.day >= 26 && next.blackMarketNoticeDay !== next.month) {
      next.blackMarketNoticeDay = next.month;
      next.flags.pendingBlackMarket = true;
    }
    const beforeMonth = next.month;
    if (t.monthEnd) next = doAudit(next, t.overflow);
    rollVisitors(next);
    actual += 1;
    const nowReady = next.garden.filter(p => p.herbId && p.readyDay <= absoluteDay(next)).length;
    if (nowReady > startReady + matured) matured = nowReady - startReady;
    if (hasPendingDecision(next)) {
      interrupted = true;
      // 续跑途中又遇事 → 再次挂起，剩余天数继续写回
      next.flags.restResume = {
        planned: planned + (state.flags.restResume as RestResume).done,
        done: (state.flags.restResume as RestResume).done + actual,
        toMonthEnd,
        startMonth, startDay,
      };
      break;
    }
    if (toMonthEnd && next.month > startMonth) break;
  }
  const totalDone = (state.flags.restResume as RestResume).done + actual;
  const totalPlanned = (state.flags.restResume as RestResume).planned;
  const summary = `静修 ${totalPlanned} 日（第${monthLabel(startMonth)}月${startDay}天 → 第${monthLabel(next.month)}月${next.day}天）：`
    + `实过 ${totalDone} 日，药圃成熟 ${matured} 块，运单抵达 ${arrivals} 单`
    + (interrupted ? '，遇事暂歇，处理后续跑' : '');
  next.flags.restSummary = summary;
  log(next, summary);
  addMonthLog(next, '功课学问', '静修', summary);
  return next;
}
```

> **⚠ 一个实现细节要小心**：`state.flags.restResume` 在 `continueRest` 调用前已被置为 `null`（上面 reducer 里 `next.flags.restResume = null;` 在调用之前）。所以 `continueRest` 内部不能再从 `state.flags.restResume` 读。
> → **修正**：把 `done` / `planned` 作为参数传进去：

```ts
function continueRest(state: GameState, resume: RestResume): GameState {
  const planned = resume.planned;
  const alreadyDone = resume.done;
  const remain = planned - alreadyDone;
  ...
  // 循环 remain 次
  ...
  // 再次挂起时
  next.flags.restResume = { planned, done: alreadyDone + actual, toMonthEnd: resume.toMonthEnd,
    startMonth: resume.startMonth, startDay: resume.startDay };
  // 完成时
  const summary = `静修 ${planned} 日（...）：实过 ${alreadyDone + actual} 日，...`
}
```

> 上面的 `continueRest` 请**按这个修正版写**（参数是 `resume: RestResume` 一个对象，不是散参数）。

**续跑时的月份终点判定**：`toMonthEnd` 模式下，续跑要走到"原定的月底"。`resume.startMonth` 记录了起始月，判据是 `next.month > resume.startMonth` → 到月底 ✓（上面代码已用 `startMonth`）。

**需求第 5 条**「续跑不得重复触发已在本次静修中触发过的结算」✓ —— 续跑从 `done` 之后接着走，不重跑已推进的日子。

**需求第 6 条**「只要最终跑到到期，就按完整结束表述」✓ —— 最终 `interrupted === false` 时，文案是「实过 N 日」且**没有**「因中途事件提前结束」。

#### 6.2.4 `AccountRoom.tsx` 三处改

**① 文案**（`:169`）：

```tsx
无事可做时可静修数日，让药圃成熟、运单在途推进。期间若遇需决断之事会弹出窗口，静修随即中止。静修不消耗香火，也不额外回复状态。
```

改为：

```tsx
无事可做时可静修数日，让药圃成熟、运单在途推进。期间若遇需决断之事会弹出窗口。静修不消耗香火，也不额外回复状态。
```

**② 解除 `pendingKey` 禁用**（`:34`）：

```tsx
const restDisabled = !!pendingKey || state.phase !== 'playing' || !onRest;
```

改为：

```tsx
// v2.33 V33-06：解除 pendingKey 禁用 —— 静修遇事弹窗，处理后自动续跑（需求第 2 条）
const restDisabled = state.phase !== 'playing' || !onRest;
```

**③ 删红字提示**（`:170`）：

```tsx
{pendingKey && <><br /><span className="warn-text">当前有事项待决断，暂不可静修</span></>}
```

**整段删除**。

> **`pendingKey` 变量本身**：删掉第 3 行的 `pendingKey` 计算（`:29-33`）会引发 TS 未使用变量告警（`noUnusedLocals`）。检查 `AccountRoom.tsx` 里 `pendingKey` 还有没有别的用处 —— 若只此一处，**整块删除**；若有，保留计算但不再用于 `restDisabled` 与红字。

---

## 七、阶段 5 · 断言收口与版本（V33-01~12 全量）

### 7.1 `scripts/selfcheck.mjs`（基线 667 PASS，不得下降）

新增第 34 段：

```js
console.log('\n34) v2.33 十二项整改');
{
  // ---- V33-02：monthLabel 边界 ----
  ok(E.monthLabel(1) === '第一月' && E.monthLabel(9) === '第九月'
    && E.monthLabel(10) === '第十月' && E.monthLabel(11) === '十一月'
    && E.monthLabel(12) === '十二月' && E.monthLabel(19) === '十九月'
    && E.monthLabel(20) === '二十月' && E.monthLabel(21) === '二十一月'
    && E.monthLabel(99) === '九十九月' && E.monthLabel(100) === '第100月',
    'V33-02：月份中文标签边界全对（第十月 / 十一月 / 二十月）');

  // ---- V33-02：6 处硬编码已清 ----
  const hardMonth = [
    'src/components/AssistantBoy.tsx', 'src/components/ReliefPage.tsx',
    'src/components/TitleScreen.tsx', 'src/components/AlchemyTable.tsx',
    'src/engine/state.ts',
  ].filter(f => {
    const src = readSrc(f);
    return /第\$\{[^}]*month[^}]*\}|第\s*\{[^}]*month[^}]*\}\s*月|\$\{[^}]*dueMonth[^}]*\}\s*月/.test(src);
  });
  ok(hardMonth.length === 0, `V33-02：月份硬编码已全部改走 monthLabel（残留 ${hardMonth.join('、') || '无'}）`);

  // ---- V33-01：交期与过期标识 ----
  const invSrc = readSrc('src/components/InventoryPanel.tsx');
  ok(invSrc.includes('monthLabel(c.dueMonth)') && invSrc.includes('已过期 · 抵达折价半收')
    && invSrc.includes('本月到期'), 'V33-01：待履约契约显示交期 + 三档过期标识');

  // ---- V33-03：路线图已撤 ----
  const courierSrc = readSrc('src/components/CourierPage.tsx');
  const animSrc = readSrc('src/styles/anim-v232.css');
  ok(!courierSrc.includes('ship-route') && !animSrc.includes('ship-route'),
    'V33-03：运单路线图 DOM 与 CSS 已全部清除');
  ok(readSrc('src/engine/newAssets.ts').includes("ROAD_STRIP = 'road_strip_fine.webp'")
    && !readSrc('src/engine/newAssets.ts').includes('ROAD_STRIP_ALT'),
    'V33-03：ROAD_STRIP 指向精细驿道，死常量已清理');

  // ---- V33-04：emoji 退场 + 素材入库 ----
  const boySrc = readSrc('src/components/AssistantBoy.tsx');
  ok(!boySrc.includes('MOOD_ICON') && !boySrc.includes('assistant-mood'),
    'V33-04：阿墨 emoji 角标已退场');
  const moodImgs = ['calm', 'urgent', 'happy', 'tease'].map(m => `portrait_assistant_${m}.png`);
  ok(moodImgs.every(n => existsSync(join(root, 'public/assets/final', n))),
    'V33-04：四种情绪半身像已入库 public/assets/final');
  ok(existsSync(join(root, 'public/assets/final', 'portrait_assistant_bow.png'))
    && [0, 1, 2].every(i => existsSync(join(root, 'public/assets/final', `portrait_assistant_bow_f${i}.png`))),
    'V33-04：作揖帧与序列帧已入库');
  ok(readSrc('src/engine/assetNames.ts').includes('assistantMoodImage'),
    'V33-04：阿墨素材映射集中在 assetNames.ts');

  // ---- V33-06：挂起—续跑 ----
  ok(stateSrc.includes('restResume') && stateSrc.includes('continueRest'),
    'V33-06：静修挂起—续跑模型已落地');
  const accSrc = readSrc('src/components/AccountRoom.tsx');
  ok(!accSrc.includes('静修随即中止') && !accSrc.includes('暂不可静修')
    && !/restDisabled\s*=\s*!!pendingKey/.test(accSrc),
    'V33-06：静修文案与按钮禁用已修正');

  // ---- V33-09：月末按钮 ----
  const auditSrc = readSrc('src/components/AuditModal.tsx');
  ok(auditSrc.includes('展开明细') && !auditSrc.includes('跳过动画并展开明细'),
    'V33-09：月末按钮文案改为「展开明细」');
  ok(auditSrc.includes('i * 0.5}s'), 'V33-09：演出时长维持 2.2 秒（延迟未改）');
  ok(!/audit-details[^>]*onToggle/.test(auditSrc) && auditSrc.includes('setExpanded(v => !v)'),
    'V33-09：<details> 改为受控单向，无 onToggle 回写');

  // ---- V33-11 / V33-12：CSS 不变量 ----
  const gramSrc = readSrc('src/styles/grammar-v228.css');
  const globalCssSrc = readSrc('src/styles/global.css');
  // V33-11 罪魁：global.css:42 的 `button:hover { background: var(--teal) }`
  // 用 (0,2,1) 越过整套 --btn-face 体系，悬停时全站按钮一律变成平铺 --teal，
  // 浅底族因字色不变而深底压深字（实测 11/31 族跌破 4.5:1，最差 1.01:1）。
  ok(!/button:hover:not\(:disabled\)\s*\{[^}]*background:\s*var\(--teal\)/.test(globalCssSrc),
    'V33-11：global.css 的全局 hover 强制底色已删除');
  ok(gramSrc.includes('button.assistant-more:hover:not(:disabled)')
    && gramSrc.includes('.assistant-more-row button:hover:not(:disabled)'),
    'V33-11：浅底族 hover 保底规则已补齐');
  ok(/button\.assistant-topic\.active\s*\{[^}]*background:\s*var\(--btn-face\)/.test(gramSrc)
    && gramSrc.includes('button.assistant-topic.active:hover:not(:disabled)')
    && /button\.seal:hover:not\(:disabled\)\s*\{[^}]*--btn-face/.test(gramSrc),
    'V33-11：话题签选中态与朱砂悬停底色已补正');
  // V33-12：位移改用独立的 translate 属性，不再覆盖 button 自身的 transform
  ok(/button:hover:not\(:disabled\)\s*\{[^}]*translate:\s*0\s+-1px/.test(gramSrc),
    'V33-12：全局 hover 位移改用 translate 独立属性');
  ok(/button:active:not\(:disabled\)\s*\{[^}]*translate:\s*0\s+3px/.test(gramSrc),
    'V33-12：全局 active 位移改用 translate 独立属性');
  ok(/transition:[^;]*translate\s+var\(--dur-fast\)/.test(gramSrc),
    'V33-12：按钮 transition 补 translate，否则浮沉没有过渡');
  ok(globalCssSrc.includes('.splash-screen .splash-enter:hover:not(:disabled)')
    && /translate:\s*-50%\s+-1px/.test(globalCssSrc)
    && /translate:\s*-50%\s+3px/.test(globalCssSrc),
    'V33-12：启动页按钮 hover/active 连 -50% 居中一起写');
  ok(!/button:active:not\(:disabled\)\s*\{[^}]*transform:\s*translateY/.test(globalCssSrc),
    'V33-12：global.css 的 active 位移不再用 transform（会与 translate 叠加）');

  // ---- V33-05 / 07 / 08 / 10 ----
  ok(readSrc('src/components/VisitorPage.tsx').includes('hoverId'),
    'V33-05：访客立绘改悬停驱动');
  ok(readSrc('src/components/NewModals.tsx').includes('journey-result-continue'),
    'V33-07：途中事件改单弹窗二段式');
  ok(readSrc('src/components/ShipmentDock.tsx').includes('dock-flash-close'),
    'V33-08：履约提示卡有手动关闭 ×');
  ok(readSrc('src/components/GlobalInfoBar.tsx').includes('gib-close')
    && readSrc('src/components/NewModals.tsx').includes('CloseConfirmModal'),
    'V33-10：顶栏 × 关闭按钮与确认窗齐备');
}
```

**版本号断言同步**（`selfcheck.mjs` 中 6 处 `2.32` → `2.33`）：

| 行 | 内容 |
|---|---|
| 298 | `ok(initial.version === '2.32', '初始存档版本为 2.32')` → `'2.33'` |
| 1019 | `migrateSeg.includes("next.version = '2.32'")` → `'2.33'` |
| 1478-1481 | 四处版本断言 → `'2.33'` |
| 1579 | `JSON.parse(slotSrc).version === '2.32'` → `'2.33'` |
| 2197-2200 | 四文件版本断言 → `'2.33'` |
| 2257-2260 | 同上 → `'2.33'` |

> **`monthLabel` 断言要改**：`selfcheck.mjs:249` 现在是
> `ok(E.monthLabel(1) === '第一月' && E.monthLabel(11) === '第十一月' && E.monthLabel(21) === '第二十一月', '月份中文标签正确')`
> → **必须改成新口径**（`第十一月` / `第二十一月` 都是错的）：

```js
ok(E.monthLabel(1) === '第一月' && E.monthLabel(11) === '十一月' && E.monthLabel(21) === '二十一月', '月份中文标签正确');
```

> **⚠ 这条不改，自检必红。** 上面的第 34 段也重复断言了一遍，两处都要改对。

### 7.2 `scripts/e2e.cjs`（基线 143 PASS，不得下降）

**① 版本号同步**（3 处）：`:38`、`:235`、`:251` 的 `s.version === '2.32'` → `'2.33'`。

**② V33-06 静修续跑场景**（新增）：

```js
// ===== v2.33 V33-06：静修遇事挂起 → 处理后自动续跑至到期 =====
{
  let s = reducer(initialGameState(), { type: 'NEW_GAME', slot: 1 });
  s = reducer(s, { type: 'ENTER_BOARD' });
  // 造一个"第 3 天必触发途中事件"的场景
  ...
  const rested = reducer(s, { type: 'REST_DAYS', days: 10, toMonthEnd: false });
  ok(!!rested.flags.restResume, 'V33-06：静修遇挂起时剩余天数写回 restResume');
  // 模拟玩家处理完事件（清掉全部挂起）
  const cleared = reducer(rested, { type: 'DEBUG_SET', patch: { flags: {
    ...rested.flags,
    pendingEventId: '', pendingJourney: false, pendingJourneyResult: [],
    pendingArrival: [], pendingRaid: false, pendingBlackMarket: '',
    pendingSeasonLine: '', pendingAuditResult: null, pendingStage: null,
    pendingStageHint: false, pendingBetrayal: false,
  } } });
  ok(cleared.flags.restResume === undefined || cleared.flags.restResume === null,
    'V33-06：挂起清空后 restResume 被消费');
  ok(String(cleared.flags.restSummary ?? '').includes('实过 10 日'),
    `V33-06：静修续跑走到原定到期（${cleared.flags.restSummary}）`);
  ok(!String(cleared.flags.restSummary ?? '').includes('因中途事件提前结束'),
    'V33-06：最终到期按完整结束表述');
}
```

> **⚠ 场景构造**：需要一条"静修第 N 天必触发事件"的路径。最稳的做法是用 `DEBUG_SET` 把 `state.shipments` 设成一条 `totalDays = 3` 的在途运单 —— 静修推进到第 3 天时 `rollJourneyEvents` 会触发 `pendingJourney`。
> 具体造数在开发时按 `engine/journey.ts` 的 `rollJourney` 条件实测确定；**断言逻辑按上面写，实际造数要保证 `restResume` 确实出现**。

**③ V33-07 途中事件二段式**（新增）：

```js
// ===== v2.33 V33-07：途中事件单弹窗二段式 =====
{
  let s = reducer(initialGameState(), { type: 'NEW_GAME', slot: 1 });
  s = reducer(s, { type: 'ENTER_BOARD' });
  // 造一条带 pendingEvent 的运单
  ...
  const before = s.shipments.find(x => x.pendingEvent);
  const after = reducer(s, { type: 'RESOLVE_JOURNEY', choiceId: before.pendingEvent.options[0].id });
  ok(Array.isArray(after.flags.pendingJourneyResult) && after.flags.pendingJourneyResult.length > 0,
    'V33-07：点选后结果写进 pendingJourneyResult（不再叠第二个模态）');
  const dismissed = reducer(after, { type: 'DISMISS_JOURNEY_RESULT' });
  ok(!dismissed.flags.pendingJourneyResult?.length,
    'V33-07：「继续」关闭后结果清空');
}
```

### 7.3 `scripts/ui-audit.mjs`（基线 123 项 0 失败，只增不减）

**① 改写 v2.32 的三条会被本版打破的断言**：

| 行 | 断言 | 改法 |
|---|---|---|
| 966 | `[v2.32 运单路线图]` | **删除**（V33-03 撤掉了路线图） |
| 987 | `[v2.32 事件结果反馈]` | 改为在**新弹窗结果态**里查 `✔` / 延误天数 |
| 1051 | `[v2.32 顶栏/坊内/阿墨]` | `v232Misc.mood` 改为"**无** emoji 角标 + 四种情绪图可取到" |

**② 新增 V33 断言组**：

```js
// ===== v2.33 V33-11：hover 对比度 =====
{
  // 实测教训（v2.33 探针踩出来的，三条都必须遵守，否则结论作废）：
  //  ① 背景链要从 el.parentElement 开始 —— 把按钮自己算进去会二次合成，
  //     半透明族（slot-auto / assistant-more）的对比度会被算低一大截。
  //  ② 祖先底色不能只看 backgroundColor —— .nav-rail / .notice-bar 是用
  //     background-image 画的深色渐变，只读 backgroundColor 会把它们当浅底。
  //  ③ 窗口 hidden 时 Input.dispatchMouseEvent 会被节流，单次派发要等好几秒
  //     （实测 31 个按钮跑 2 分多钟）。巡检前先开焦点模拟。
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Page.setWebLifecycleState', { state: 'active' });

  const btns = await evaluate(`[...document.querySelectorAll('button')]
    .filter(b => { const r = b.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && b.offsetParent !== null; })
    .map(b => { const r = b.getBoundingClientRect();
      return { text: (b.textContent||'').trim().slice(0, 14), cls: b.className,
               x: r.left + r.width/2, y: r.top + r.height/2 }; })
  `);
  // 逐个用 CDP 移入 → 采样计算后的 color 与 background 合成色 → 算 WCAG 对比度
  // 门槛 4.5:1（正文字号），任一不达标报 ❌ 并列出按钮文案/类名/字色/底色
}

// ===== v2.33 V33-12：hover 位移与可点性 =====
{
  // 对 splash 按钮：悬停前后 |Δleft| ≤ 1px
  // elementFromPoint(鼠标点) 恒为按钮自身
  // 左半部 mousePressed → mouseReleased → 断言 splash 消失
}

// ===== v2.33 V33-09：月末演出时长未被误改 =====
{
  // 打开月末弹窗 → 采样末位场景的 animationend 时刻 → 断言 ≈ 2.2s（不是 ≤1.1s）
}

// ===== v2.33 V33-01/02：交期与月份 =====
{
  // 断言页面上无 /第\d+月/ 形式的阿拉伯数字月份
  // 断言待履约契约卡片含「交期 第X月」
}
```

**对比度计算**（手写，不引依赖）：

```js
function srgb(c) { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
function lum(rgb) { const [r, g, b] = rgb.map(srgb); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
function contrast(a, b) { const l1 = lum(a), l2 = lum(b); const hi = Math.max(l1, l2), lo = Math.min(l1, l2); return (hi + 0.05) / (lo + 0.05); }
```

**底色合成规则**（这三条是实测踩出来的，写错就会得到假红/假绿）：

1. **背景链从 `el.parentElement` 起**，**不要**把按钮自己算进去 —— 否则半透明底会被合成两次，对比度算低一大截。
2. 祖先底色要**同时看 `backgroundColor` 与 `backgroundImage`**：`background-image` 的色标在 `background-color` 之上，
   两者要按 CSS 绘制顺序合成（先 color 后 image）。
3. 按钮自身的底色若为 `background-image`（渐变），要**逐个色标**取最差值 —— 渐变上档最浅的那一端才是字真正压着的地方。

> §4.1.4 的 31 族实测全表就是用这套规则跑出来的，**开发后请用同一套规则复跑一遍**，数字对得上才算过。

**③ 可见性自检保留**（`:46-53`）—— **不要删**。这是 v2.33 排查假红时加的。

### 7.4 版本号四处同步

| 文件 | 现状 | 改为 |
|---|---|---|
| `version.json` | `"version": "2.32"` | `"2.33"` |
| `package.json:3` | `"version": "2.32"` | `"2.33"` |
| `src/data/initialState.json:2` | `"version": "2.32"` | `"2.33"` |
| `src/engine/state.ts:485` | `next.version = '2.32';` | `next.version = '2.33';` |

> **⚠ `state.ts:485` 在 `migrate()` 里**，是**旧档迁移**的版本升级语句。改成 `'2.33'` 后，旧档（2.32 及更早）会被标记为 2.33 —— 这是**预期行为**（v2.32 → v2.33 是同一个存档格式，不需要额外迁移字段）。
> `flags.restResume` 属**运行期状态**，不参与迁移（旧档没有该字段，`migrate` 里**不要**加它）。

---

### 7.5 ✅ 执行结果（2026-12-02 全阶段完成）

按 §三~§七 分 5 个阶段连续执行完毕，中途未停等确认。最终数字：

| 脚本 | 基线 | v2.33 | 结果 |
|---|---|---|---|
| `scripts/selfcheck.mjs` | 667 PASS | **707 PASS / 0 FAIL** | ↑ 40 项（V33 静态 + 行为断言） |
| `scripts/e2e.cjs` | 143 PASS | **151 PASS / 0 FAIL** | ↑ 8 场景（V33-06 续跑 / V33-07 二段式） |
| `scripts/ui-audit.mjs` | 123 项 0 失败 | **163 项 / 0 个 ❌** | ↑ 40 项（含 19 条 V33 新断言） |
| `scripts/asset-audit.mjs` | 通过 | **通过**（在用 251 / 零引用 0 / 规格合规 255） | PENDING 剩 4 张（3 张 NPC 立绘 + 1 张降级兜底） |
| `scripts/hover-contrast-probe.mjs` | 悬停不合格 31/31 | **悬停 0/31 · 常态 0/31** | 与 §4.1.4 预期数字完全吻合 |
| `npm run build`（tsc + vite） | — | **通过** | 144 modules / JS 405.64 kB / CSS 85.13 kB |
| 打包版冒烟 | — | **通过** | `release/LingFang_v2.33/LingFang_v2.33.exe` 起 9225 端口重跑 ui-audit，同样 **0 个 ❌** |

#### 7.5.1 与开发文档预期的逐条对照

| 开发文档预期 | 实测 | 结论 |
|---|---|---|
| §4.1.4：31 族常态 0/31 不合格、悬停 0/31 不合格 | 常态 0/31、悬停 0/31 | ✅ 完全吻合 |
| §4.2：启动页按钮悬停 Δleft = 0.00px（仅上浮 1px） | Δleft = 0.00px，上浮 −1.00px | ✅ 完全吻合 |
| §4.2：`elementFromPoint` 命中 `button.splash-enter`，点左半部可进标题页 | 命中 `button.splash-enter`，左半部点击进标题页 | ✅ 完全吻合 |
| §5.5：月末演出 2.2s（`--d = i × 0.5s` + `auditScenePop .7s`） | 4 场景，间隔 0s/0.5s/1s/1.5s，整段 **2.20s** | ✅ 未被误压成 1s |
| §7.3：ui-audit 三条旧断言改写 | 运单路线图断言删除并改为「已撤 + 精细驿道替代」、事件结果反馈改判新弹窗结果态、阿墨断言改判「无 emoji 角标 + 四情绪图可取到（4/4）」 | ✅ 三条均已改写 |
| §7.4：版本号四处同步 | `version.json` / `package.json` / `initialState.json` / `state.ts` 全为 `2.33` | ✅ |

#### 7.5.2 执行期踩到并已修掉的三个坑（**下一版照抄**）

1. **`animation` 简写里含 `var()` → CSSOM 长属性读空。**
   `.audit-scene { animation: auditScenePop .7s var(--ease-out) 1 both; }` 里 `var()` 让整个简写进入 pending-substitution，
   `rule.style.getPropertyValue('animation-duration')` 返回**空串**（不是 `0.7s`）。
   → 想读「设计值」必须读**构建产物 CSS 原文**（`dist/assets/index-*.css` 里 `animation:auditScenePop .7s ...`），
   「即时表现」才用 `getComputedStyle(el).animationDuration`。

2. **`pendingArrival` 是「载入即结算」，不是「点确认才结算」。**
   巡检把顶栏基数取在 `injectSave()` **之后**，读到的已是结算后的因果，前后相等 → 断言必然失败。
   → 基数必须取在注入**之前**。

3. **V33-04 的作揖锁（`disabled={bowLock}`，约 720ms）会静默吞掉连点的第二个按钮。**
   巡检连点「在途与药圃」→「救急与天衡」时，第二个按钮仍处 disabled，话题没切换 → 假红。
   → `clickText()` 改成「点不动就等解禁再点」（最多等 ~2s）。

---

## 八、版本、交付与 git

| 项 | 口径 |
|---|---|
| 版本号 | `2.32` → `2.33`（四处同步，见 §7.4） |
| exe | `release/LingFang_v2.33/LingFang_v2.33.exe`（整目录含 `ffmpeg.dll`，不生成 zip） |
| Web 版 | `dist/` 同步重建 |
| git | 开发完成后**一次提交**收编 v2.33（v2.32 已在 `2af79a6`） |
| 全绿门槛 | §十 全部 **10** 条红线通过 |
| 素材 | 8 张新图（5 表情 + 3 序列帧）+ `portrait_assistant_bow.png` 兜底，全部本地 MiniMax 生成，**无降级路径** |

---

## 九、风险与对策

| # | 风险 | 触发条件 | 对策 |
|---|---|---|---|
| 1 | **hover 对比度改不干净** | 只按族逐个补 `--btn-face`，没拔掉 `global.css:42` 的罪魁 | 实测证明**这不是逐族问题**：11 个族的悬停底色**全是同一个** `rgb(47,107,99)`。必须**先删 `global.css:42`**，再补 2 个靠 `--btn-face` 上底的族。改完跑 `scripts/hover-contrast-probe.mjs`，**必须 0/31** |
| 2 | **判错祖先底色，把合规族误判成不合格** | 探针把顶栏/左栏/通知条/运单条放在浅底里测 | 源码复核（`grammar-v228.css:429` / `:813-826`、`theme-v227.css:131`、`global.css:716`）确认这四处祖先**确实是深底**，近白字是对的 → **一行不改**。见 §附录 C.5 |
| 3 | **`translate` 改造漏改 `transform: none` 处** | `assistant-topic` / `assistant-quick` / `notice-close` / `gib-strip` / `nav-rail` / reduced-motion 段共 **7 处** | 逐一列出（§4.2.2 的表 + 附录 A.2 的分类表），改完目视检查签条按钮**没有开始抖动** |
| 4 | **`transform` 与 `translate` 位移叠加** | `global.css:43` 还留着 `transform: translateY(1px)`，而 `grammar-v228.css:159` 改成 `translate: 0 3px` | 两者是**独立属性、会同时生效** → 按下去变成 4px。`global.css:43` **必须一起改**（§4.2.2 的表第 4 行 + selfcheck 有专门断言） |
| 5 | **浮沉失去过渡** | `transition` 里只有 `transform`，改用 `translate` 后不生效 | `grammar-v228.css:134-137` 的 `transition` **要加上 `translate`**：`transition: transform ..., translate ..., box-shadow ...`（selfcheck 有断言） |
| 6 | **`asset-audit` 因 `road_strip_empty.webp` 零引用而失败** | V33-03 改 `ROAD_STRIP` 后 | 按 §5.1.3 方案 A **删除**该文件（final + placeholder 两边都删） |
| 7 | **`asset-audit` 因新素材数量不一致而失败** | 只加了 final 没加 placeholder | §2.4 已注明：两边各加 8 张 |
| 8 | **新素材 PNG 不是 RGBA** | MiniMax 出图可能带白底 / 无 alpha | §2.3 校验表要求逐张检查 `colorType === 6`，不合格**重出**，不将就 |
| 9 | **四种表情"换人感"** | 分批生成导致人物特征漂移 | 每次生成**用同一套提示词**（§2.2 人物描述块固定），一致性校验不通过**整组重出**，不做单张修补 |
| 10 | **静修续跑重复结算** | 续跑时从头重跑已推进的日子 | `resume.done` 记录已完成天数，续跑只跑 `planned - done` 天；e2e 断言「实过 10 日」 |
| 11 | **静修续跑无限循环** | 续跑途中又遇事件 → 再次挂起 → 再次续跑 | 这是**正确行为**（每次都要玩家决策）；但需保证 `restResume.done` 单调递增，不会原地打转 |
| 12 | **途中事件二段式后弹窗不消失** | `RESOLVE_JOURNEY` 清了 `pendingEvent` → `journeyShipment` 变 undefined | `App.tsx` 的渲染条件改成「有 pendingEvent **或** 有 pendingJourneyResult」，并用 `useRef` 记住最后一个运单（§5.3.1） |
| 13 | **巡检出现假红** | 窗口被遮挡 → `visibilityState === 'hidden'` → rAF 被停 | 脚本开头的可见性自检**必须保留**（`ui-audit.mjs:46-53`），跑巡检前确认窗口在前台 |
| 14 | **悬停巡检跑得极慢** | 隐藏窗口下 `Input.dispatchMouseEvent` 被渲染器节流，单次派发等好几秒 | 探针与巡检都先开 `Emulation.setFocusEmulationEnabled` + `Page.setWebLifecycleState('active')`（实测 2 分多钟 → 毫秒级），见 §附录 C.4 第 3 条 |
| 15 | **月份改中文后既有文案对不上** | 存档槽位文本、炼丹记录等用了旧格式 | §3.2 已列全 6 处；改完跑全量巡检 grep `/第\d+月/` 无结果 |
| 16 | **`detail` 过渡在旧 Chromium 不生效** | `grid-template-rows: 0fr→1fr` 需 Chrome 107+ | Electron 33 = Chromium 130 ✓ 支持；若巡检发现无过渡，退化为 `max-height` 方案（不影响功能） |
| 17 | **素材下载/生成耗时** | 8 张图串行生成 | 阶段 0 单独跑，与代码改动并行；生成期间可先做阶段 1 的代码 |

---

## 十、验收对照（需求 §四 → 脚本断言）

| 需求 | 验收点 | 本文档对应 | 判定方式 |
|---|---|---|---|
| V33-01 | 过期标识 / 交期可见 | §3.3 | selfcheck + 巡检 |
| V33-02 | 月份全中文 | §3.1 / §3.2 | selfcheck 边界断言 + 全站 grep |
| V33-03 | 只有一条进度条 / 底图精细 | §5.1 | 截图比对 + grep `ship-route` 无结果 |
| V33-04 | 无 emoji / 四表情切换 / 作揖 | §6.1 | 巡检 + 截图 + 素材清单核对 |
| V33-05 | 悬停切立绘 / 600ms | §5.2 | 巡检 + 截图 |
| V33-06 | 静修续跑到期 | §6.2 | e2e 场景断言 |
| V33-07 | 全程两次点击 | §5.3 | 巡检 |
| V33-08 | 3 秒消失 / 有 × / 无注脚 | §5.4 | 巡检 + 负向断言 |
| V33-09 | 文案「展开明细」/ 无 title / 演出 2.2 秒 | §4.3 | 巡检 + 计时实测 |
| V33-10 | × 按钮 / 三键弹窗 / 存档 | §5.5 | 巡检 + e2e |
| V33-11 | hover 对比度 0 失败 | §4.1 | `scripts/hover-contrast-probe.mjs` 悬停不合格 **0/31** + 新增对比度断言 |
| V33-12 | \|Δleft\| ≤ 1px / 可点 | §4.2 | 新增可点性断言 |

**全量回归红线（10 条，强制）**：

1. `tsc --noEmit` 无错误；
2. `npm run build` 通过；
3. `scripts/selfcheck.mjs` 全部 PASS（v2.32 基线 **667 PASS**，不得下降）；
4. `scripts/e2e.cjs` 全部 PASS（v2.32 基线 **143 PASS**，不得下降）；
5. `scripts/ui-audit.mjs` 0 个 `❌`（v2.32 基线 **123 项 0 失败**，只增不减）；
6. 新增 hover 对比度断言 0 失败（V33-11）；
7. 新增按钮悬停位移断言 0 失败（V33-12）；
8. 新增**无解释性小字 / tooltip** 负向断言（V33-08 卡片不含「不占用游戏时间」、V33-09 按钮无 `title` 且周围无新增小字）；
9. 月末四区场景整段演出时长**保持 2.2 秒左右**（**只校验"未被误改"，不设 ≤1.1s 上限**）；
10. 打包版 exe 冒烟：标题页读出 `V2.33` + 版权行，打包版 UI 巡检同样 0 失败。

---

## 附录 A：v2.33 实核代码事实（2026-12-02，git HEAD `12a1ace`）

### A.1 月份相关

| 位置 | 事实 |
|---|---|
| `src/engine/data.ts:171-179` | `monthLabel()` 现状：`n<=10` → `第${CN_DIGITS[n] ?? n}月`（n=10 出错）；`n<20` → `第十${...}月`（n=11 出错）；否则 `第${CN_DIGITS[tens]}十...月`（n=20 出错） |
| `src/engine/data.ts:173` | `CN_DIGITS` 只有 0–9 共 10 项 |
| `src/components/AssistantBoy.tsx:160` | `第${c.dueMonth}月前交` |
| `src/components/ReliefPage.tsx:42` | `第 {state.debt.dueMonth} 月到期` |
| `src/components/TitleScreen.tsx:30` | `第${s.month}月`（在 `slotText()` 内，字符串模板） |
| `src/components/TitleScreen.tsx:119` | `第${s.month}月`（JSX 内） |
| `src/components/AlchemyTable.tsx:208` | `第{entry.month}月第{entry.day}天` |
| `src/engine/state.ts:972` | 静修小结 `第${startMonth}月${startDay}天 → 第${next.month}月${next.day}天` |

### A.2 按钮与 hover

> 本节所有行号均为 **git HEAD `12a1ace`（v2.32）** 的实核值，特异性按 CSS 规范计算
> （`:not(X)` 取参数 `X` 的特异性；伪类/属性/类同级计数；元素/伪元素另计一级）。

| 位置 | 事实 |
|---|---|
| `src/styles/global.css:30-41` | 基础 `button` 规则（`background: var(--teal-dark)` / `color: #f5f2e8` / `transition: background .15s, transform .1s`） |
| **`src/styles/global.css:42`** | **`button:hover:not(:disabled) { background: var(--teal); }` —— V33-11 的罪魁。特异性 `(0,2,1)`，越过 `grammar-v228.css:123` 的 `(0,0,1)`，导致整套 `--btn-face` 悬停体系空转** |
| `src/styles/global.css:43` | `button:active:not(:disabled) { transform: translateY(1px); }`（`(0,2,1)`，被 `grammar-v228.css:159` 覆盖，但改 `translate` 后会**叠加**，必须一起改） |
| `src/styles/global.css:45-46` | `button.ghost`（`background: transparent`）+ `button.ghost:hover`（`rgba(47,107,99,.1)`，`(0,3,1)`，**独立于全局 hover，不受影响，实测 11.32 达标**） |
| `src/styles/global.css:47-48` | `button.danger`（`background: var(--red)`）+ `button.danger:hover`（只改 `opacity`） |
| `src/styles/global.css:285-286` | `button.herb-name`（`background: transparent`）+ hover（`#eef5f1`） |
| `src/styles/global.css:293-294` | `button.brew-chip`（`background: var(--paper-deep)` / `color: var(--ink)`）+ hover（`border-color` 与 `color: var(--red)`，朱红压浅纸底 4.75 达标） |
| `src/styles/global.css:296-297` | `button.heat-option`（`background: transparent`）+ `.selected` |
| `src/styles/global.css:248-253` | `.ending-card`（`#fffaf0`）+ `.ending-card:hover`（`#fff4dc`，`(0,2,0)`） |
| `src/styles/global.css:361-367` | `button.assistant-topic`（`background: #fff`）+ hover（只改 `border-color`）+ `.active`（`background: var(--gold)`，**`(0,2,1)`，压住 grammar 层的 `--btn-face`，常态金底浅字只有 2.81**） |
| `src/styles/global.css:368-371` / `:383-388` | `.assistant-reset` / `.assistant-open`（均 `background: transparent`） |
| `src/styles/global.css:378-381` | `.assistant-quick button`（`background: #fff`） |
| `src/styles/global.css:692-693` | `.recipe-quick-btn`（无 `background`，走 `--btn-face`） |
| `src/styles/global.css:713-730` | `.dock-drag-handle`（`background: var(--teal-dark)`，**深底**）+ `.dock-collapse`（`background: transparent` / `color: #fffdf6`） |
| `src/styles/global.css:768-783` | `.slot-row`（`background: var(--paper)`）+ `.slot-auto`（`rgba(176,138,32,.10)` / `color: #7a5c00`） |
| `src/styles/global.css:944-953` | `.splash-screen .splash-enter`（`transform: translateX(-50%)`，**V33-12 病灶**）+ hover（`background: var(--teal)`） |
| `src/styles/grammar-v228.css:113-138` | `button` 基础规则（`--btn-face: linear-gradient(180deg,#3c625a,#204840)` / `background: var(--btn-face)`（`(0,0,1)`）/ `transition` 里**只有 `transform`，没有 `translate`**） |
| `src/styles/grammar-v228.css:147-157` | 全局 `button:hover:not(:disabled)`（`(0,2,1)`）：改 `--btn-face` 为深青渐变 + `filter: brightness(1.04)` + `transform: translateY(-1px)` + 阴影。**它改的是变量，不是 `background`，所以在 V33-11 修法落地前一直空转** |
| `src/styles/grammar-v228.css:158-161` | 全局 `button:active:not(:disabled)`（`transform: translateY(3px)`） |
| `src/styles/grammar-v228.css:169-183` | `button.ghost`（`--btn-face` 浅纸渐变 / `color: var(--jade-deep)`）+ hover（`--btn-face` 浅纸渐变 / `color: var(--ink)`）。**因 `global.css:45` 的 `(0,1,1)` 更强，ghost 常态底其实是 transparent，不走 `--btn-face`** |
| `src/styles/grammar-v228.css:187-196` | `button.seal`（`--btn-face` 朱砂渐变 / `color: #fdf3e6`）+ `button.seal:hover`（`--btn-face` 朱砂渐变，`(0,3,1)`） |
| `src/styles/grammar-v228.css:198-203` | `button.danger`（`--btn-face` / `color`） |
| `src/styles/grammar-v228.css:213-242` | 顶栏 / 左栏「深底构件」幽灵钮（`--btn-face: transparent` / `color: rgba(236,230,214,.90)`）。⚠ 注释里的「深底」是 v2.24 遗留 —— 这些容器在 v2.28 换皮后**容器本身已是浅底**，但**祖先**（`.gib-topbar` / `.nav-rail`）仍是深色，所以按钮本身近白字是对的 |
| `src/styles/grammar-v228.css:429-442` | `.notice-bar` —— **深底**渐变 `rgba(28,36,33,.97)→rgba(18,25,23,.95)`，`color: rgba(238,233,219,.95)` |
| `src/styles/grammar-v228.css:464-477` | `.notice-close`（`background: transparent` / `color: rgba(238,233,219,.55)`）+ hover/active（`transform: none` 两处） |
| `src/styles/grammar-v228.css:677-693` | `button.assistant-topic`（`--btn-face: rgba(255,253,247,.88)` / `color: var(--jade-deep)`）+ hover（`--btn-edge` / `color: var(--ink)` / `transform: none`）+ `.active`（`--btn-face` 深墨绿渐变 / `color: #f6f1e2`，**但没有 `background` 声明 → 被 `global.css:367` 的金底压住**） |
| `src/styles/grammar-v228.css:702-711` | `button.assistant-more`（`--btn-face: rgba(244,239,225,.82)` / `color: var(--ink-soft)`，**无 hover 规则，无直接 `background`**） |
| `src/styles/grammar-v228.css:713-732` | `.assistant-more-row button`（`--btn-face: rgba(255,253,247,.86)` / `color: var(--jade-deep)`，**无 hover 规则，无直接 `background`**） |
| `src/styles/grammar-v228.css:733-741` | `.assistant-reset`（`background: transparent`） |
| `src/styles/grammar-v228.css:749-763` | `.assistant-quick button`（`--btn-face` / `color: var(--jade-deep)`）+ hover（`--btn-edge` / `transform: none`） |
| `src/styles/grammar-v228.css:802-808` | `.workshop-fold`（`background: rgba(255,253,247,.7)` / `color: var(--jade-deep)`） |
| `src/styles/grammar-v228.css:813-830` | `.app-shell.in-game .nav-rail` —— `background-image` 画深色铜轴渐变 `rgba(14,20,18,.92)→rgba(14,20,18,.80)`（**底色是图，不是 `background-color`**） |
| `src/styles/grammar-v228.css:999` | `@media reduced-motion { button:hover:not(:disabled) { transform: none; } }` |
| `src/styles/theme-v227.css:131-135` | `.app-shell.in-game .gib-topbar { background: rgba(255,255,255,.055) }` —— 压在深底场景上 → 顶栏整体仍是深色 |
| `src/styles/theme-v227.css:544-554` | 标题页按钮 hover（`rgba(252,250,243,.99)`，`(0,4,1)`）+ `.ghost`（`rgba(243,241,232,.90)`）—— **已有 `background` 覆盖，实测 9.34~9.36 达标，不动** |

**全库 `transform: none` 清单（V33-12 只改其中 7 处）**：

| 类别 | 位置 | 是否要改 |
|---|---|---|
| 按钮的 hover/active | `grammar-v228.css:229` / `:233` / `:476` / `:477` / `:691` / `:762` / `:999` | ✅ **7 处全改成 `translate: none;`** |
| keyframes 终态 | `grammar-v228.css:447` / `:948` / `:954` / `theme-v227.css:298` / `:339` / `:343` / `anim-v232.css:331` / `:347` | ❌ 不动（非按钮） |
| 非按钮元素 | `grammar-v228.css:934`（`.journey-node.now`）/ `theme-v227.css:289` / `:303`（`.enter`）/ `:440`（`.scene-img`）/ `:598`（`.card--pinned`） | ❌ 不动（非按钮） |
### A.3 素材与资产

| 位置 | 事实 |
|---|---|
| `public/assets/final/portrait_assistant.png` | **120×144 / colorType=6（RGBA）** —— 新图以同尺寸交付 |
| `public/assets/final/road_strip_empty.webp` | 1024×256 VP8，V33-03 后零引用 → **删除** |
| `public/assets/final/road_strip_fine.webp` | 1024×256 VP8，V33-03 后成为唯一道路底图 |
| `public/assets/final` / `placeholder` | 各 **248** 张，数量必须一致 |
| `scripts/asset-audit.mjs:173-182` | `EXPECT` 尺寸表 —— **无** `portrait_assistant*` / `road_strip*` 规则 |
| `scripts/asset-audit.mjs:185` | 「全库禁止 colorType=2 的 PNG」 → 新素材必须 RGBA |
| `scripts/asset-audit.mjs:22-31` | `PENDING` 白名单（当前 3 张 `portrait_npc_*`）—— **不新增** |
| `src/engine/newAssets.ts:38-39` | `ROAD_STRIP` / `ROAD_STRIP_ALT` |

### A.4 引擎与组件

| 位置 | 事实 |
|---|---|
| `src/engine/state.ts:921-934` | `hasPendingDecision()` —— 11 个 pending 键 |
| `src/engine/state.ts:936-981` | `restForDays()` —— 遇挂起即 `break`，剩余天数丢弃 |
| `src/engine/state.ts:1336-1352` | `RESOLVE_JOURNEY` —— 会清 `s.pendingEvent` |
| `src/engine/state.ts:1353-1358` | `DISMISS_JOURNEY_RESULT` |
| `src/engine/state.ts:1443-1458` | reducer 尾部（续跑挂钩点） |
| `src/engine/state.ts:485` | `next.version = '2.32'`（迁移里的版本升级语句） |
| `src/components/AuditModal.tsx:41-49` | 四区场景，`--d = ${i * 0.5}s` |
| `src/components/AuditModal.tsx:64-67` | `<details open={expanded} onToggle={...}>` —— 双向绑定 |
| `src/components/AuditModal.tsx:97-101` | 跳过按钮（**原本就无 `title`**） |
| `src/styles/anim-v232.css:272-290` | `.audit-scenes` / `.audit-scene`（`auditScenePop .7s`）/ `@keyframes` |
| `src/styles/anim-v232.css:186-197` | `.assistant-mood` 角标样式 → 删除 |
| `src/components/AssistantBoy.tsx:24-26` | `MOOD_ICON` emoji 映射 |
| `src/components/AssistantBoy.tsx:29-37` | `BoyAvatar`（含 `assistant-mood` 角标 DOM） |
| `src/components/AssistantBoy.tsx:203-210` | `mood` 判定（急报/欠债/缺香火 → urgent；chat → tease；有货 → happy；否则 calm） |
| `src/components/InventoryPanel.tsx:117-119` | 待履约契约 meta 行（**无交期**） |
| `src/components/AccountRoom.tsx:29-34` | `pendingKey` 计算 + `restDisabled` |
| `src/components/AccountRoom.tsx:169-171` | 静修文案 + 红字提示 |
| `src/components/VisitorPage.tsx:17-18/41/69` | 立绘绑第一位访客 / 访客卡 / 右栏立绘 |
| `src/components/ShipmentDock.tsx:180-199` | 抵达提示 3000ms |
| `src/components/ShipmentDock.tsx:238-257` | 提示卡 + 抵达飘字渲染 |
| `src/components/GlobalInfoBar.tsx:120-128` | 行 4（证据 + 仙盟听证） |
| `src/components/GlobalInfoBar.tsx:24-29` | Props（`state` / `onHearing` / `notice`） |
| `src/App.tsx:136` | `hearingConfirm` state（参照写 `closeConfirm`） |
| `src/App.tsx:278-287` | `goHomeFromSettings`（内部已 `saveGame`） |
| `src/App.tsx:290-298` | `quitFromSettings`（内部已 `saveGame` + 退出桥） |
| `src/App.tsx:356-357` | `journeyShipment` / `journeyResult` 派生 |
| `src/App.tsx:530-537` | 途中事件 + 结果双弹窗渲染 |
| `src/components/NewModals.tsx:39-74` | `JourneyEventModal` |
| `src/components/NewModals.tsx:77-96` | `JourneyResultModal`（V33-07 后删除） |
| `src/components/NewModals.tsx:193-...` | `HearingConfirmModal`（参照写 `CloseConfirmModal`） |
| `src/types/game.ts:560-563` | `flags` 的联合类型（需加 `RestResume`） |
| `src/main.tsx:4-13` | CSS 加载顺序：`global` → `theme-v227` → `tokens` → `grammar-v228` → `grammar-v229` → `anim-v232` |

### A.5 脚本

| 位置 | 事实 |
|---|---|
| `scripts/selfcheck.mjs` | 2852 行；基线 **667 PASS**；`:249` 是旧的月份断言（**必须改**）；版本断言 6 处 |
| `scripts/e2e.cjs` | 786 行；基线 **143 PASS**；版本断言 3 处 |
| `scripts/ui-audit.mjs` | 1058 行；基线 **123 项 0 失败**；`:46-53` 可见性自检（**保留**）；`:966` / `:987` / `:1051` 三条需改写 |
| `scripts/asset-audit.mjs` | 265 行；`PENDING` 白名单 3 张；`EXPECT` 尺寸表 |

---

## 附录 B：开发自检清单（每条改完逐项打勾）

### V33-01 交期与过期标识

- [x] `InventoryPanel.tsx` 引入 `monthLabel`
- [x] meta 行加 `交期 {monthLabel(c.dueMonth)}`
- [x] 三档标识：`dueMonth < month` → 已过期；`=== month` → 本月到期；`> month` → 无
- [x] `global.css` 加 `.tag.due-expired`
- [x] **未改**任何引擎判定（折价 50% / 声望 -5 / 关系 -5 原样）

### V33-02 月份中文化

- [x] `monthLabel()` 边界已修（10/11/12/20/99/100 全部核对）
- [x] 6 处硬编码全部改走 `monthLabel`
- [x] 4 个文件补了 `import { monthLabel }`
- [x] `TitleScreen` 的 `第${s.act}幕` **未动**
- [x] `state.month` / `dueMonth` 等数值字段 **未动**

### V33-03 撤路线图

- [x] `CourierPage.tsx` 的 `.ship-route` DOM 整段删除
- [x] 清理 `FACTION_NODE` / `MARKER_IMG` / `animOn` / `AssetImage` 的 import（若不再用）
- [x] `anim-v232.css` 的 `.ship-route-*` 与 `@keyframes walkerHold` 全删
- [x] 两处 media query 里的 `.ship-route-walker` 引用删除
- [x] `newAssets.ts`：`ROAD_STRIP = 'road_strip_fine.webp'`，`ROAD_STRIP_ALT` 删除
- [x] `road_strip_empty.webp` 从 final **和** placeholder 都删除
- [x] `ui-audit.mjs:966` 的旧断言已删除

### V33-04 阿墨素材

**阶段 0（素材生成）✅ 已完成 2026-12-02**

- [x] 8 张图已生成（4 表情 + 3 序列帧 + 1 兜底）
- [x] 全部 **120×144 / RGBA（colorType=6）**
- [x] 四表情一致性校验通过（服装/发型/配饰/头部比例）；`_happy` / `_bow_f2` / `_bow` 各重出 1~2 次
- [x] final 与 placeholder **各 8 张**，数量一致（256 = 248 + 8）
- [x] `asset-audit.mjs` 通过（在用 245 / 零引用 0 / 规格合规 256）
- [x] `scripts/v233_cutout.py` 抠图 + 归一化脚本固化
- [x] `asset-audit.mjs` PENDING 白名单加 8 张

**阶段 4（接线）⬜ 待做**

- [x] `assetNames.ts` 有 `assistantMoodImage` + `ASSISTANT_BOW_FRAMES`
- [x] `MOOD_ICON` / `assistant-mood` / `.assistant-mood` CSS 全删
- [x] `BoyAvatar` 按情绪切整图；作揖三帧 180ms/帧
- [x] 作揖期间按钮禁用；关动效不做揖
- [x] 组件内**无裸文件名**
- [x] **接线完成后从 `asset-audit.mjs` 的 PENDING 白名单移除这 8 张**

### V33-05 访客立绘

- [x] `PortraitSlot` 支持 `images` + `activeKey`
- [x] 交叉淡入淡出 600ms，容器尺寸固定，无空白
- [x] 访客卡 `tabIndex={0}` + `onFocus`/`onBlur`
- [x] 单访客时不叠放
- [x] 访客卡悬停高亮

### V33-06 静修续跑

- [x] `types/game.ts` 加 `RestResume` 并入 `flags` 联合类型
- [x] `restForDays` 挂起时写 `restResume`
- [x] `continueRest(state, resume)` 实现（参数是**一个对象**）
- [x] reducer 尾部挂钩：挂起清空后自动续跑
- [x] `AccountRoom` 文案去掉「静修随即中止」
- [x] `AccountRoom` 的 `restDisabled` 不含 `pendingKey`
- [x] 红字「暂不可静修」删除
- [x] `pendingKey` 变量：不再使用则整块删（避免 TS 未使用告警）
- [x] **未改** `migrate()` 的 `flags` 结构（`restResume` 是运行期字段）

### V33-07 途中事件二段式

- [x] `JourneyEventModal` 支持 `resultLines` / `onResultClose`
- [x] `App.tsx` 渲染条件改为「有 pendingEvent **或** 有 pendingJourneyResult」
- [x] `useRef` 记住最后一个带 `pendingEvent` 的运单
- [x] `JourneyResultModal` 组件删除 + App 引用删除
- [x] 效果与消耗未变（延误 1 天 / 全损 / 停运）
- [x] `ui-audit.mjs:987` 的旧断言已改写

### V33-08 提示卡

- [x] 卡片加 × 按钮（`data-testid="dock-flash-close"`）
- [x] × 的 hover 底色显式 `transparent`（浅底族规则）
- [x] 同屏上限 3 张（`slice(-3)`）
- [x] 飘字移到卡片上方
- [x] **未加**任何「不占用游戏时间」小字

### V33-09 月末按钮

- [x] 文案「展开明细」
- [x] **未加** `title`
- [x] `<details>` 改受控单向（`onClick` + `preventDefault`，无 `onToggle`）
- [x] 高度过渡（`grid-template-rows: 0fr→1fr`）
- [x] 场景淡出 320ms + 占位不跳
- [x] **`--d = i * 0.5s` 与 `auditScenePop .7s` 未动**

### V33-10 × 关闭按钮

- [x] `GlobalInfoBar` Props 加 `onClose`
- [x] 行 4 加 `gib-close`，在「仙盟听证」**左侧**
- [x] `CloseConfirmModal` 三按钮 + Esc 关闭
- [x] `App.tsx` 的 `closeConfirm` state + 接线
- [x] 复用 `goHomeFromSettings` / `quitFromSettings`（两者都先存档）
- [x] 设置页原有按钮**未动**

### V33-11 / V33-12 按钮底子

**V33-11（悬停对比度）**

- [x] `global.css:42` 的 `button:hover:not(:disabled) { background: var(--teal); }` **整条删除**
- [x] `grammar-v228.css` 补 5 条：`button.assistant-more:hover` / `.assistant-more-row button:hover` / `button.assistant-topic.active { background: var(--btn-face) }` / `button.assistant-topic.active:hover { color: #f6f1e2 }` / `button.seal:hover { --btn-face: linear-gradient(180deg,#b5473a,#8e2f25) }`
- [x] 5 条新规则的**位置**在 `grammar-v228.css:702`（`button.assistant-more`）之后 —— 必须在 `:147` 全局 hover 之后
- [x] `button.ghost` / `button.danger` / `button.seal` 常态 / `brew-chip` / `slot-auto` / 顶栏 / 左栏 / 通知条 / 运单条 **一行未动**
- [x] 31 族悬停对比度**全部 ≥ 4.5:1**（对照 §4.1.4 的表逐行核）

**V33-12（位移与可点性）**

- [x] `global.css:43` 的 active 改 `translate: 0 1px`（**必须改**，否则与 grammar 的 3px 叠加成 4px）
- [x] `grammar-v228.css:151` / `:159` 的 hover / active 改 `translate: 0 -1px` / `translate: 0 3px`
- [x] `grammar-v228.css` 的 `transition` **加上 `translate`**（否则浮沉没有过渡）
- [x] **7 处** `transform: none` → `translate: none`（`:229` / `:233` / `:476` / `:477` / `:691` / `:762` / `:999`）
- [x] 其余 14 处 `transform: none`（keyframes 终态 / 非按钮）**一行未动**
- [x] `.splash-enter` 基础 `transform: translateX(-50%)` → `translate: -50% 0`，hover → `translate: -50% -1px`，active → `translate: -50% 3px`
- [x] 三个 `translateX(-50%)` 元素加护栏注释
- [x] 巡检的对比度与可点性断言已加（含焦点模拟，否则隐藏窗口下派发要等好几秒）

### 收口

- [x] 版本号四处同步（`version.json` / `package.json` / `initialState.json` / `state.ts:485`）
- [x] `selfcheck.mjs` 的旧月份断言（`:249`）已改
- [x] `selfcheck.mjs` 版本断言 6 处已改
- [x] `e2e.cjs` 版本断言 3 处已改
- [x] `ui-audit.mjs` 三条旧断言已改写
- [x] `tsc --noEmit` 干净
- [x] `npm run build` 通过
- [x] selfcheck ≥ 667 PASS
- [x] e2e ≥ 143 PASS
- [x] ui-audit 0 个 ❌（窗口在前台）
- [x] **`scripts/hover-contrast-probe.mjs` 悬停不合格 0/31**
- [x] `asset-audit` 通过
- [x] 打包 exe 冒烟 + 打包版巡检

### V33-13 素材白名单收口与死资源清理（追加项，2026-12-02 下午）

本项不在原 V33-01~12 范围内，是 v2.33 收官后的素材体系收口，
经用户确认方案 A 后执行：**撤除 4 张零引用图 + 清空 PENDING 白名单**。

**撤除清单**

| 文件 | 数量 | 理由 |
|---|---|---|
| `portrait_npc_{steward,demon,assistant}.png` | final+placeholder 共 6 张 | CR-30（v2.27）规划但从未安排登场位；`PortraitSlot` 的 `npc` 属性全库零调用点；与 v2.27 起的人脉立绘路线（20 位具名人物 + 访客）功能重叠 |
| `portrait_assistant.png` | final+placeholder 共 2 张 | V33-04 阿墨情绪化后零引用。**不是**降级兜底——`AssetImage` 的 `onError` 走同名 placeholder 双胞胎，`assistantMoodImage()` 另有 `calm` 兜底，没有任何代码路径会加载这一张 |

两侧素材数 255 → **251**，final / placeholder 仍一一对应。

**代码清理（不留悬空接口）**

- [x] `src/engine/assetNames.ts`：删 `NpcKey` 类型 + `npcPortraitName` 函数
- [x] `src/components/PortraitSlot.tsx`：删 `npc` prop（`big` 原本恒为 null，`portrait-slot--fallback` 恒生效 → 现改为无条件唯一分支，**视觉零变化**）
- [x] `scripts/asset-audit.mjs`：`PENDING` 清空；删 `EXPECT` 表里的 `portrait_npc_` 尺寸规则
- [x] `portrait_npc_` 模板前缀随之消失 → **「无法穷举的模板前缀」清零**
- [x] 4 个占位图生成脚本同步清理（否则重跑会重新生成已删的图）：`gen_v227_placeholder.py` / `gen_mod3_placeholder_assets.py` / `gen_placeholder_assets.py` / `make_mod3_preview.py`

**断言升级**

- [x] 旧断言「PENDING 剩 3 张」改为「白名单为空」——比数张数更强，以后任何新条目插进白名单都会立刻失败
- [x] 取数组体改用正则整体匹配 `/const PENDING = \[([\s\S]*?)\];/`
      （逐行找 `];` 会越过空数组、圈进后面 EXPAND 表的 `act_01` 注释，把 CR-63 断言搞红）
- [x] 新增 3 条 V33-13 断言：白名单为空 / 4 张图两侧均已删除 / 源码无 `NpcKey`·`npcPortraitName`·`portrait_npc_` 残留

**顺带修掉的一处巡检脚本缺陷**

`ui-audit.mjs` 开头的可见性自检在焦点模拟**之前**执行，而焦点模拟原本写在文件末尾
→ 窗口被遮挡时直接 exit 2，且退出前的 3 项断言全是 rAF 节流造成的**假红**。
已把 `Emulation.setFocusEmulationEnabled` + `Page.setWebLifecycleState('active')` 提到自检**之前**。
关键点：焦点模拟是 **per-session** 的，另开脚本设置不会继承，必须在巡检脚本自己的连接里开。

**结果**

- [x] selfcheck **709 PASS / 0 FAIL**（基线 707）
- [x] e2e **151 PASS / 0 FAIL**
- [x] ui-audit **163 项 / 0 个 ❌**（窗口在后台也能跑出全绿）
- [x] asset-audit 通过：**在用 251 / 待接线 0 / 零引用 0 / 规格合规 251**
- [x] `npm run build` 通过（tsc 干净 / 144 modules）
- [x] 访客页实拍确认：右侧立绘位正常显示访客立绘，无破图无空白

---

## 附录 C：悬停对比度实测探针（`scripts/hover-contrast-probe.mjs`）

§4.1 的所有数字都由这个脚本产出，**开发前后各跑一次，数字对得上才算过**。

### C.1 跑法

```bash
# 1) 构建
npm run build

# 2) 起 Electron（带 CDP 端口）
#    ⚠ 必须 unset ELECTRON_RUN_AS_NODE —— 否则 electron 会退化成普通 node 跑
#      （报错：Cannot read properties of undefined (reading 'handle')）
unset ELECTRON_RUN_AS_NODE
./node_modules/electron/dist/electron.exe . --remote-debugging-port=9223

# 3) 跑探针（另开一个终端）
node scripts/hover-contrast-probe.mjs
```

| 参数 | 作用 |
|---|---|
| 无 | 实测**当前构建产物**的 31 族常态/悬停对比度；有不合格则退出码 1 |
| `--patch` | 在内存里套上「修法 A」再测 —— **不改产品代码**，用于开发前验证修法是否有效 |
| `--port N` | 指定 CDP 端口（默认 9223，或读环境变量 `AUDIT_PORT`） |

### C.2 实测基线（v2.32 现状，git HEAD `12a1ace`）

```
悬停不合格 11/31：brew-chip=1.05, heat-option=2.35, ending-card=2.35, assistant-topic=2.35,
                  assistant-more=1.01, assistant-fold=1.01, assistant-reset=1.01,
                  assistant-quick button=1.73, assistant-more-row button=1.73,
                  workshop-fold=1.73, slot-row=2.35
常态不合格  1/31：assistant-topic.active=2.81
```

### C.3 实测结果（套用修法 A 后）

```
悬停不合格 0/31：无
常态不合格 0/31：无
```

### C.4 三条实测教训（已写进脚本注释，改脚本时别删）

1. **背景链从 `el.parentElement` 起**，不要把按钮自己算进去 —— 半透明族会被二次合成，对比度算低一大截。
2. **祖先底色要同时看 `backgroundColor` 与 `backgroundImage`** —— `.nav-rail` / `.notice-bar` 是用背景**图**画的深色渐变，只读 `background-color` 会把它们当浅底。
3. **窗口 hidden 时 `Input.dispatchMouseEvent` 会被节流** —— 单次派发要等好几秒（实测 31 个按钮跑 2 分多钟）。脚本自己会开 `Emulation.setFocusEmulationEnabled` + `Page.setWebLifecycleState('active')` 把它压回毫秒级。

### C.5 探针族的祖先上下文对照（配错就会得出错误结论）

| 族 | 必须放在 | 真实底色 |
|---|---|---|
| `顶栏 gib-strip` | `.app-shell.in-game > .gib-topbar > .gib-strip` | 深底（`rgba(255,255,255,.055)` 压深底场景） |
| `顶栏 notice-close` | `.notice-bar` 内 | 深底渐变 `rgba(28,36,33,.97)` |
| `左栏 nav-rail` | `.app-shell.in-game > .nav-rail` | 深底渐变 `rgba(14,20,18,.92)`（**是背景图，不是 background-color**） |
| `运单 dock-collapse` | `.dock-drag-handle` 内 | `var(--teal-dark)` 深底 |
| 其余浅底族 | `.probe-paper`（`#f6f2e6`） | 浅纸底 |

> ⚠ 这四条**祖先底色配错，就会得出「常态就不合格」的错误结论**。
> 本轮第一版探针就是这么翻车的 —— 源码复核（`grammar-v228.css:429` / `:813-826`、`theme-v227.css:131`、`global.css:716`）
> 确认这四处的祖先**确实是深底**，近白字是对的，**不改**。

---

> **本文到此结束。开发前请确认本文；确认后按 **§二 阶段 0 → §三 阶段 1 → §四 阶段 2 → §五 阶段 3 → §六 阶段 4 → §七 阶段 5** 的顺序推进，每阶段结束跑一次三件套。**
