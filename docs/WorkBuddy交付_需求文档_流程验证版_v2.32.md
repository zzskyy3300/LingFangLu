# 《散修灵坊录》v2.32 需求文档 —— 一次性全量补做 v2.26 欠账

> 日期：2026-12-01
> 上一版：v2.31（资源接线 52 张，开发完成待验收）
> 基线：`release/LingFang_v2.31`（源码 `D:\zs\WINproject\LinFangLu`，`version.json = 2.31`）
> 依据：`docs/v2.26_需求完成度复核报告.md`（2026-12-01，全量代码事实核验）
> 施工图：`docs/WorkBuddy交付_需求文档_流程验证版_v2.26.md`（1652 行）+ 同名开发文档（2475 行）
> 状态：**待确认。本版只出需求文档，确认后再出开发文档，确认前不动任何代码与编译产物。**

---

## 一、本版定位

### 1.1 复核报告的结论

v2.26 需求 + 开发文档 100% 完成，但代码 0% 落地：27 条实际 CR 中 **21 条完全空白、6 条仅有存量主体、0 条真正完成**，`release/LingFang_v2.26/` 从未产出。

### 1.2 采用路线甲 + 一版全补（用户 2026-12-01 拍板）

用户选择**方案 C：一版全补**——把 v2.26 欠下的 **26 条 CR 一次性在 v2.32 补完**，不再拆成 v2.33~v2.36 多次交付。

| 模块 | 条数 | 对应 v2.26 原条目 | 备注 |
|---|---|---|---|
| 附件 A · 经济底座 | 5 | CR-01 / 02 / 03 / 05 / 06 | 完全空白 |
| 附件 B · 炼丹与经营反馈 | 7 | CR-07 ~ CR-13 | 6 条空白 + CR-07 部分达成 |
| 附件 C · 视觉反馈层 | 8 | CR-14 ~ CR-21 | 4 条空白 + 4 条部分达成 |
| 附件 D · 买家系统 | 4 | CR-22 ~ CR-25 | 完全空白 |
| 第五批 · 活动耗时 | 1 | CR-26 | 完全空白 |
| 第六批 · 接单上限 | 1 | CR-27 | 完全空白 |
| **合计** | **26** | CR-01~CR-27 | CR-04 已并入 CR-13；**CR-28 已在 v2.31 完成，本版不重做** |

> **一版全补的代价**：单版要落 26 条 CR、三脚本断言大幅增加、经济数值与视觉反馈同批改动。因此 §六 的回归红线和 §七 的开发顺序是**强制**的，不能跳步。

### 1.3 为什么必须先消解冲突再补做

上一轮核查发现 **7 项冲突（2 处硬矛盾 + 5 项口径不一致）**。若不先定口径，补齐的 26 条会与 v2.27~v2.31 文档大面积撞号，且会误把 v2.31 已实现的功能当欠账返工。详见 §二。

---

## 二、冲突消解决议（本版必须先落地的口径）

| # | 冲突点 | 核查事实 | **本版决议** |
|---|---|---|---|
| 1 | CR 编号撞车 | `CR-50` 在 v2.29 需求=图片审计收口、v2.29 开发=版本号、v2.30 需求=左栏顶对齐；`CR-51` 在 v2.29=版本号、v2.30=顶栏高度；v2.31 断言从 CR-53 起 | 本版 26 条统一重编为 **`V32-01`~`V32-26`**（见附录 A），脚本断言描述同前缀；历史条目引用写作 `V26-CR-xx`，与纯数字 `CR-01~CR-65` 彻底隔离 |
| 2 | 品阶角标（复核报告验收 27） | 报告称"3 处仍未接、尺寸比规格小一档"；实际 `ProductIcon.tsx` 已接 `qualityIconName`、`quality≥1` 也显示、selfcheck CR-58 与实拍 22×22 `ok:true` 均在。"3 处"实为 `showFrame={false}` 的调用点 | **维持 v2.31 现状，不返工**。v2.31 需求 §七已声明该场景"保持原语义、有意不显示"。复核报告该条验收意见作废 |
| 3 | 三处前置修复未落地 | 报告 §4.2 点名三处，经查**三处均未修**：`MAX_SHIPMENT_DAYS === 10` 仍在 selfcheck:438；两处落点偏差无人订正；contacts 仍 4 键 | **本版全部落地**：断言随 V32-02 改 12（§3.1）；落点在本文档写死（§3.2）；contacts 四处同扩到 20 键并入 V32-21（§3.3） |
| 4 | 验收表口径混合 | 复核报告"验收 30 条"名义属 v2.26，第 27~30 条实际在评价 v2.31 实现 | 本版验收（§六）为 **v2.32 自有验收**，不复用 v2.26 30 条表；后续复核必须"版本 ↔ 验收表"一一对应 |
| 5 | 接线张数口径 | 报告说 v2.31 接了"40 张 `ui_*`"，v2.31 需求写 52 张（`ui_*`40 + `component_*`7 + `act_*`5） | 统一为 **v2.31 接线 52 张**；"40 张"仅指 `ui_*` 子集，不得单独作为版本结论 |
| 6 | git 基线 | 报告称当前代码 2.31，但仓库 HEAD 停在 `d896501`（v2.27），v2.28~v2.31 只有打包产物无 commit | 本版基线定义为**工作区源码 + `release/LingFang_v2.31/`**；开发完成后**必须补一次 commit**，把 v2.28~v2.32 一并入库 |
| 7 | 证据链悬空 | 报告部分结论指向旧工作区 `C:\Users\zs\WorkBuddy\spaces\...\sanxiu-flow-prototype` 的 v2.5 | 本版及后续文档**只引用当前工程** `D:\zs\WINproject\LinFangLu`，旧工作区不作验收证据 |

---

## 三、三处基线修复（并入本版）

### 3.1 自检断言 `MAX_SHIPMENT_DAYS` 10 → 12

**现状**：`scripts/selfcheck.mjs:438` 写死

```js
ok(E.MAX_SHIPMENT_DAYS === 10, 'CR-07：运单硬上限常量为 10 天');
```

而 V32-02 要把常量改为 12，实施后这条断言必然红。**要求**随 V32-02 一并改为：

```js
ok(E.MAX_SHIPMENT_DAYS === 12, 'V32-02：运单硬上限常量为 12 天');
```

描述前缀从 `CR-07` 改为 `V32-02`。**不允许只改常量不改断言，也不允许注释屏蔽旧断言。**

### 3.2 文档落点订正（两处，写死口径）

| 条目 | v2.26 原文写法 | **真实落点（本版口径）** |
|---|---|---|
| 活动耗时 `costOf()` | `src/engine/state.ts` | **`src/engine/time.ts:45`**（`state.ts:1363` 只是调用方） |
| 逾期 `arrive()` | `src/engine/state.ts` | **`src/engine/contracts.ts:436`** |

V32-25 与 V32-24 的实现必须按真实落点，不得照抄 v2.26 的错误路径。

### 3.3 `contacts` 键集扩 20 键（本版随 V32-21 四处同改）

复核报告 §4.2 第 3 条：本版一版全补，不再推迟。**四处必须同时满足，缺一不可**：

1. `src/data/contacts.json` 扩到 **20 条**（复用 `sectElder` 与 `magicPatron`，新增 16 键，见 V32-21 A9 口径）
2. `src/types/game.ts` 的 `ContactKey` 扩到 20 键
3. `src/data/initialState.json` 的 `contacts` 与 `npcStatus` 各补 16 组初值
4. `src/engine/npcStatus.ts:5 CONTACT_KEYS` 与 `:12` 初始化对象、以及 `assetNames.ts` 的 `CONTACT_IDS` 同步扩到 20

只改其中几处会让新客户 NPC 状态走 `undefined` 分支，或头像全部兜底到 `contact_01`。

---

## 四、需求正文（V32-01 ~ V32-26）

> **阅读约定**：以下每条给出目标、关键规则、落点、验收要点。算例与表格凡未在本节展开的，**以 v2.26 需求/开发文档对应 `V26-CR-xx` 章节为唯一施工图**（附录 A 给出编号映射）。本版只做"补做落地"，**不重新设计、不改已确认数值**。
>
> **唯一例外（用户 2026-12-01 调整）**：V32-02 的发货天数已重设为「近最低 3 天起、远 6~8 天、意外封顶 12 天」，**不照抄 v2.26 的 4 天起 / 8~10 天 / 20 天**；买家系数 `sect 0.9 / guild 1.0 / ghost 1.2` 保持不变。V32-02 所有相关数值（断言、验收、文案）一律以本版 §4.1 为准。

### 4.1 附件 A · 经济底座（V32-01 ~ V32-05）

#### V32-01 · 香火转换额度提升（坊市身份 + 声望双轨）

**目标**：解决"额度不够"，把固定额度改为随身份与声望自动成长。

**公式**（替换 `src/engine/state.ts:564 convertQuota()` 三段式）：

```
convertQuota = 500
  + wellQuotaBonus[wishingWellLevel]          // Lv0=0 / Lv1=500 / Lv2=1000 / Lv3=1500
  + floor(merit / 5)
  + (marketRank - 1) × 200                    // 新增①
  + floor(max(0, reputation) / 10) × 50       // 新增②
```

- 坊市身份：rank 1→0、2→200、3→400、4→600；引擎未 clamp rank，超过 4 按同公式继续，**不设硬上限**。
- 声望：每 10 点 +50，为负按 0 计。
- **算例（逐条断言）**：开局 500 / 中期 956 / 后期 1820 / 后期大单 2430 / 全满配 3130。
- 许愿池升级判定改为"当月实际额度 70% + 累计 2 个月可中断"，详见 V32-04。

> **术语**：V32-01 = 额度加成轨（加额度）；V32-05 = 倍率加成轨（乘倍率）。两轨交汇，不得混用。

#### V32-02 · 发货时间重排 + 买家远近系数 + 12 天封顶

**目标**：满足"近最低 3 天起、远 6~8 天、意外封顶 12 天、三类买家乘系数"（用户 2026-12-01 调整，见本节顶部例外声明；系数口径不变）。

**基准天数**（替换 `src/data/shipments.json`）：

| 方式 | 近路 | 远路 | 定位 |
|---|---|---|---|
| 纸人信使 | 4~5 | 7~8 | 免费、最慢 |
| 雇佣信使 | 3~4 | 6~7 | 月费 20、中速 |
| 灵兽商队 | 3~3 | 6~6 | 每次 15、最快、批量 3 |

- 近路范围 3~5（最低 3 天起）、远路范围 6~8，保留"纸人最慢、雇佣中速、灵兽最快"的档位差。
- **这是乘系数前基准**。宗门 ×0.9 后远路最低可到 `round(6×0.9)=5` 天，用户已确认接受，**不为远路设 6 天保底**。

**买家系数**：`sect 0.9 / guild 1.0 / ghost 1.2`（新增 `factionDistance`），本版不变。

**公式**（`src/engine/contracts.ts:361 dispatch()` 附近）：

```
base = randInt(method.daysShort | method.daysLong)
days = max(3, round(base × factionDistance[first.faction]))
```

- 批量运单取第一份契约势力（与 `computeRate` 同口径）。
- 日常上限 = 鬼市远路纸人 `round(8×1.2) = 10` 天；下限 = 宗门灵兽近路 `max(3, round(3×0.9)) = 3` 天。
- 乘系数后实际天数范围 **3~10 天**，意外封顶 12 天比日常上限多留 2 天缓冲。

**意外封顶 12**：

| 落点 | 改动 |
|---|---|
| `src/engine/time.ts:43` | `MAX_SHIPMENT_DAYS` 10 → **12** |
| `src/engine/journey.ts:44` | 现有 `Math.min(before + fx.days, MAX_SHIPMENT_DAYS)` 保持，常量改后自动生效 |
| `src/engine/events.ts:123-126` | 月末 `effects.delay` **补 `Math.min(…, 12)` 封顶**（修现有漏洞） |
| `journey.ts` / `events.ts` / `ShipmentDock.tsx` | "十日"字样统一改"十二日" |
| `scripts/selfcheck.mjs:438` | 按 §3.1 改断言为 12 |

**UI**（`src/components/NewModals.tsx` 约 242–244 行）：天数文案改新基准并增加一行「买家远近会影响实际天数：宗门 ×0.9 / 商会 ×1.0 / 鬼市 ×1.2」；文案由 `getShipmentMethod()` 动态生成，与 JSON 同源。

#### V32-03 · 防回归断言（三脚本）

`selfcheck.mjs`：①额度 rank 1/2/3/4 +0/200/400/600、声望 0/50/100 +0/+250/+500、声望 -10 不加成、许愿池 Lv0~3 +0/500/1000/1500；②门槛 `ceil(convertQuota × 0.7)` 累计 2 次、**中断不清零**；③倍率 Lv0~3 ×1/×2/×4/×6，仅四项白名单；④天数基准 `daysShort[0]>=3`、`daysLong` 6~8；⑤系数 sect<guild<ghost、`days>=3` 且最大 10；⑥封顶 12（含 events.delay）；⑦回归红线见 §六。

`e2e.cjs`：额度提升后单次转化、许愿池逐级升级（含费用与倍率）、发货天数落区间三条；另加**门槛可达性实测**——Lv3 满配门槛 `ceil(3130×0.7)=2191` 因果/月（约 2 个鬼市大单 1071×2）须可达，**若实测不可达，回退调整门槛或系数**，不留纸面功能。

`ui-audit.mjs`：弹窗天数文案与 JSON 一致、系数提示可见、许愿池等级与升级按钮文案可见三条；沿用 v2.31 已加的英文 ID 检测规则。

#### V32-04 · 许愿池可升级（Lv0→Lv3）

**目标**：布尔"修一次永久"改为三级可升级。

**等级表**（仅许愿池倍率、rank1/声望0 基准；身份/声望加成见 V32-05，二者相乘）：

| 等级 | 费用 | 额度加成 | 倍率 | 施粥棚(50/40) | 修灵桥(80/64) | 守护神庙(100/70) | 魔门快渠(100/90) |
|---|---|---|---|---|---|---|---|
| Lv0 | — | +0 | ×1 | 50→40 | 80→64 | 100→70 | 100→90 |
| Lv1 | 300 香火 | +500 | ×2 | 100→80 | 160→128 | 200→140 | 200→180 |
| Lv2 | 500 香火 | +1000 | ×4 | 200→160 | 320→256 | 400→280 | 400→360 |
| Lv3 | 700 香火 | +1500 | ×6 | 300→240 | 480→384 | 600→420 | 600→540 |

- 四项白名单（`merit_porridge` / `merit_bridge` / `merit_shrine` / `merit_demon`）生效；功德/交情/业障/热度不变；**施粥棚取消例外**，散修盟 +8 交情维持。
- 魔门≥70 时香火再 ×1.2（Lv2 360→432、Lv3 540→648），沿用现有逻辑。
- **升级条件**：`HEAT_CONFIG.highConvertRatio` 0.8→0.7；按当月额度算门槛；累计 2 次达标（**未达标不清零**）；升级后计数归零；**升级成功必须同时清零 `highConvertStreak` 与 `canBuildWishingWell`**（修复现有 `state.ts:1182-1187` 只置布尔不清标志的问题）。
- **存档**：新增 `flags.wishingWellLevel: 0|1|2|3`，布尔 `wishingWellBuilt` 保留兼容；迁移按**字段检测**（不得用 `parseFloat(version)` 比较——"2.31" 会被误判大于 "2.9"）：`wishingWellBuilt===true` 且无 level → level=1。
- **UI**（`MeritHall.tsx`）：顶部按等级显示说明；按钮 Lv0「修建（300）」/ Lv1「升至 Lv2（500）」/ Lv2「升至 Lv3（700）」/ Lv3「已满级」禁用；disabled = `!canBuildWishingWell || level>=3 || 香火不足`。

#### V32-05 · 四项倍率与坊市身份/声望挂钩

**公式**（作用于四项白名单）：

```
身份加成 = (state.marketRank - 1) × 0.10
声望加成 = floor(max(0, state.reputation) / 50) × 0.10
总倍率   = 许愿池倍率[level] × (1 + 身份加成 + 声望加成)
```

- **乘法叠加**：Lv2 ×4、rank2/声望50（+20%）→ ×4.8，不是 4.2。
- **Lv0 不适用**：仅 `wishingWellLevel>=1` 才叠加，未修时恒基础值。
- rank4 +30%（设计上限，引擎未 clamp 则继续）；声望无硬上限；因果与香火各自 `Math.round`；魔门 ×1.2 在最后一步。
- **算例（逐条断言）**：×1（50→40）/ ×2.4（120→96、192→154）/ ×5.6（280→224、448→358）/ ×9（450→360、720→576）/ ×10.2（510→408、816→653）。
- 对照额度：满配 3130 时单次修灵桥 720 + 鬼市大单 1071 = 1791 余量充足；声望 200 时额度 3630、消耗 3111 余量 519（**勿拿声望 200 消耗比声望 100 额度**）。
- **落点**：`state.ts applyMerit()` 的 `mul` 改为 `totalMultiplier(state, def.id)`（函数签名 `totalMultiplier(state, id: string)`，内部读 `getWellLevel()` 取等级；**不是** `totalMultiplier(state, level)`）；`MeritHall.tsx:18 boostOf()` 同步（否则按钮写 160、实际扣 192）；`heatRules.json` 新增 `meritRankBonusPerRank:0.1` / `meritReputationBonusPer50:0.1`；`WISHING_WELL_BOOST_IDS`（`state.ts:571`）与 `wellBoostIds`（`MeritHall.tsx:16`）**同时**加 `merit_porridge`。

---

### 4.2 附件 B · 炼丹与经营反馈（V32-06 ~ V32-12）

#### V32-06 · 炼丹开炉分级反馈 + 阿墨相冲调侃（部分达成补强）

**现状**：投料短评、火候预估已接不改；结果弹窗有 `revealNarration` 与品质≥5 闪光，缺按品质分级的动画与短评。

**需求**：①结果弹窗按品质分级——1~2 灰调淡入、3~4 常规、5 金光、6 沿用 `peerless` + 延迟高亮（复用 `reveal-flash`，不新增数值）；②品质短评文本（≥5 赞语、3~4 中性、残丹"炉中只余焦味"），纯展示不改 `rate`/品质判定；③投料相冲时阿墨气泡调侃（文案加 `assistant.json`，仅展示）；④**火候拖动实时预估不改**。

**落点**：`AlchemyResultModal.tsx`、`AlchemyTable.tsx`、`engine/alchemy.ts`、`data/assistant.json`、`styles/global.css`。

#### V32-07 · 托管产线化：产能参数化 + 月费统一 + 失误率分层

**月费口径（Q12）**：保留高 `baseFee`（80/120/100 × Stage 1.0~2.5），**删除账期重复扣的 `disciple.salary`（8~16）**，改为「基础月费 + 产出分成」；信使 20、商队 30 是独立费用不删。

**产能（Q13）**：

```
baseActions   = actionsByStage[stage]        // 2:1 / 3:2 / 4:4 / 5:4
rankAdjust    = rank1 -1 / rank2 0 / rank3 +1
affinityBonus = (kind==='purchase' && affinity==='wood') ? +1 : 0
actions       = max(1, baseActions + rankAdjust + affinityBonus)
```

**分成**：采购 `round(采购香火额×5%)`、成丹 `round(基础价值×10%)`、递送 `round(酬劳×5%)`；采购档基数 = **成功采购次数 × 药材 `cost`**（不额外扣香火——采购分支是 `inventory += 1`，取"实际支出"会恒为 0，A3 拍板）；无产出只付 baseFee。

**失误率分层**：`balance.json` 新增 `failRateByRank: {1:0.05, 2:0.08, 3:0.10}`（`failRate`/`failRateRange` 保留兼容但不再主判）。

**落点**：`balance.json`、`engine/data.ts`、`engine/trusteeship.ts`、`engine/economy.ts`（删 salary 扣费）、`state.ts`（月初 `totalMonthlyFee()` 统一含分成）。**现金流不足沿用 `pendingReliefAtAudit`，不滚雪球。**

#### V32-08 · 三行收益对比 + 品质溢价实际生效（Q18 推翻旧裁定）

**品质溢价**（新增，作用亲手交付）：

```
qualityPremiumRate(q) = q>=6 ? 0.10 : (q===5 ? 0.05 : 0)
estimateReward = base + round(base × premiumRate(词条)) + round(base × qualityPremiumRate(q))
```

- **必须加法叠加**：`180 + 27(词条15%) + 18(品质10%) = 225`；用乘法会得 228，与验收冲突。
- 词条 +15%/+30% 规则**不变**，只在其后追加品质溢价；托管走 `ct.rewardTainted` 基础价**不叠加**（品质固定 3）。
- **契约详情三行**（`ContractBoard.tsx`）：`基础 180 / 托管 180（无溢价、不涨交情）/ 亲手 180+27+18=225（涨交情）`；三行取自同一 `estimateReward()`（注入品质 3/6 虚拟体），**展示值与结算值同源**。
- **落点**：`contracts.ts`（新增 `qualityPremiumRate` 并接入）、`types/game.ts`（如需配置）、`ContractBoard.tsx`。

#### V32-09 · 超额结算改渐进折扣

`settleReward()` 现 `paid=0` 硬归零改为按**绝对超单数**取档：1~2 单 80%、3~4 单 60%、5~6 单 50%、7+ 单 50% + 阿墨提示"该开拓新客源了"。

- **按绝对单数，不按 `over/quota` 比例**（`quota` 为 5~8，按比例 `over=1` 会误命中 60% 档）。
- 新增 `quotaOverflowRateFor(over)`，档位配置 `quotaOverflowByCount` 复用 `overflowDiscount` 同一份，避免两套配置漂移。
- `paid = round(reward×rate)`，reward 已含词条溢价/议价/黑市；**先次数折扣、后预算折扣**，两者可叠加。
- 超额订单不再直接 return，仍走功绩/关系/热度流程。
- **落点**：`engine/market.ts`、`engine/data.ts`、`data/assistant.json`。

#### V32-10 · 已知漏洞修复

1. **商队 15 香火扣费**：`dispatch()` 中 `courier==='beast'` 时 `state.resources.clean -= 15`，余额不足返回 null（不发货不扣费），手动与托管同走一次。
2. **heatBonus 单位**：`journey.ts:15` 的 `cfg.heatBonus/100` 改为读 `heatRules.json.journeyHeatBonus`(10) 再 `/100`，即 +0.10；**推荐删 `journeyEvents.json` 的 `heatBonus`**，避免两份配置漂移。
3. **季节权重接线**：`makeContract()` 选品乘 `seasonDemandWeight`；`addHeat()` 接 `seasonHeatMul`。
4. 已修项 #1/#3（批量只结算首份、残丹解锁图鉴）**本版真修复**——见 V32-24 A2 口径，不是只补断言。

#### V32-11 · 自由经营维护成本 + 弹劾机制

- **月度保证金**：三职位各 200 香火（`office.json.maintenanceFee`），月初与托管月费同窗口扣，不足走救济。
- **声望维持线**：regulator 60 / appraiser 70 / courierEnvoy 50（`minReputation`）。
- **弹劾**：月初 `reputation < minReputation` → `office=null`、声望/评价 -10、本月任务链作废、`flags` 记月份、3 个月内不得再任（`canEnterOffice` 加冷却判定），阿墨 + 月度记录明确提示。
- **存档**：`OfficeState` 新增 `impeachedUntilMonth?: number`，migrate 补默认 0。
- **落点**：`office.json`、`types/game.ts`、`engine/office.ts`、 `state.ts`（月初）、`OfficePage.tsx`。

#### V32-12 · 附件 B 断言与交付收口

三脚本断言并入；回归红线（见 §六）保持；打包 `release/LingFang_v2.32/` 整目录（含 `ffmpeg.dll`，不生成 zip）；tsc / selfcheck / e2e / build / UI 巡检全绿。（原版本断言 `2.25→2.26` 在本版改为 `2.31→2.32`。）

---

### 4.3 附件 C · 视觉反馈层（V32-13 ~ V32-20）

> **共同边界**：只换反馈形态，**不改引擎、不改数值、不引入新依赖**；叙事文本（事件描述、阿墨台词）一字不改，数值明细折叠不删，操作确认必须保留文字；CSS keyframes 优先于 Canvas/WebGL。

#### V32-13 · 资源变化图标弹跳

`GlobalInfoBar.tsx` 用 `useRef` 保存上一帧四项资源，diff 挂 `res-changed`/`res-up`/`res-down`（约 600ms 清除）；增加弹跳 + 绿字 + 飘 `+N`，减少缩小 + 红字 + 飘 `−N`，业障增加抖动 + 暗红飘字。飘字绝对定位 `aria-hidden`、播完移除。**只读展示，不写 state、不改存档**。落点：`GlobalInfoBar.tsx`、`global.css`。

#### V32-14 · 炼丹开炉视觉增强（与 V32-06 合并开发，不重复实现）

补**炉内过程视觉**：①投料药材图标向炉口位移（CSS `offset-path`）；②炉火随药性变色（复用 `tastingLines()` 判定，相合橙/相冲红/中性常规）；③炉火随火候大小（读 `state.brew.heat`，文火矮/武火高，**仅 CSS 高度**，火候条/预估文本/成丹率/品质判定一律不动，Q17）；④开炉光效分级：1~2 灰烟、3~4 白光、5 金光、6 沿用 `peerless` + 屏幕微震（微震须可关闭，见 V32-20）。落点：`AlchemyTable.tsx`、`AlchemyResultModal.tsx`、`global.css`。

#### V32-15 · 运单路线图与飘字增强（已实现项仅补增强）

`ShipmentDock.tsx` 主体不重做。①驿传页补简版路线图（坊市→买家势力两图标 + 一条线，复用 `dock_road.png`）；②运单图标沿线移动 3–5 秒，位置仍绑 `shipmentProgress()`，**不改进度计算**；③抵达飘 `+N`（取 `ArrivalModal` 结算数据，不另算）；④途中事件图标停住闪烁；⑤文字明细保留。落点：`CourierPage.tsx`、`ShipmentDock.tsx`、`NewModals.tsx`、`global.css`。

#### V32-16 · 阿墨表情与打字机

①表情 3–4 种（平静/着急/高兴/调侃），emoji 或 SVG 角标叠加，**不新增生图、不改 `portrait_assistant.png`**；按现有 state 判定（有 pendingEvent/逾期/低香火→着急，chat→调侃，货备齐/履约成功→高兴）；②气泡逐字显示（20–35ms），播完完整保留；③紧急抖动 + 红框，闲聊歪头；④**巡检兼容必做**：气泡节点写 `data-fulltext` 保存完整文本，巡检读该属性或等播完；⑤叙事文本一字不改。落点：`AssistantBoy.tsx`、`global.css`、`ui-audit.mjs`。

#### V32-17 · 坊内动态视图区域增强（已实现项仅补增强）

`WorkshopView.tsx` 主体不重做。①岗位标区域归属（采购→药圃、开炉→丹炉区、递送→货架/驿传阵）；②灵田区飘字具体化 `+N <药材名>`（现 `+1 灵草` 太泛），取托管采购结果；③账房区补阿墨拨算盘 + 飘 `+N 香火`（取现有 state，不另算）；④保持折叠、动画开关、小屏降级。落点：`WorkshopView.tsx`、`global.css`。

#### V32-18 · 事件场景图标与选择反馈

①弹窗顶部极简场景图标 + 色块，`eventVisualOf(id, title)` 默认映射（天衡司→官帽、山匪→刀、鬼市→面具、访客→握手、季节→天气色块），特例可 `eventVisuals.json` 覆盖（新文件，不改存档）；②选项按钮按 label 关键词加图标（📜/💰/🗡/通用）；③选择后成功绿 √ / 失败红 ×，**依据 `GameEventOption.effects.resultTone?: 'good'|'bad'` 显式字段**（16 条事件逐选项标注，**不解析 messages 中文**，A8 拍板），未标注按 effects 数值符号兜底；④描述与选项文案完整保留。落点：`EventModal.tsx`、`engine/eventVisuals.ts`（新）、可选 `eventVisuals.json`、`global.css`。

#### V32-19 · 月末结算场景化视图

`AuditModal.tsx` 评分徽章上方加坊内四区场景（灵田/丹炉/货架/账房）依次跳动飘字，约 2–3 秒；阿墨一句总结（纯展示）；**原三段文字移入 `<details>` 默认收起、可展开、不删**；**巡检兼容必做**：折叠用 DOM 保留 + `textContent` 可读（避免 `innerText` 读不到隐藏文本），或巡检先展开再断言；提供「跳过动画」按钮。落点：`AuditModal.tsx`、`global.css`、`ui-audit.mjs`。

#### V32-20 · 统一开关与文字保留原则（附件 C 收口）

①设置页 `sanxiu_anim` 文案由「坊内动画」改「界面动效」，说明覆盖七类动效；②V32-13~V32-19 新增动效**全部**读同一开关，关闭时无动画但数字/文字/明细/按钮完全可用（现仅 `WorkshopView` 读取，本版补齐）；③小屏 ≤900px 与 `prefers-reduced-motion: reduce` 降级为静态；④文字保留红线：叙事原文不删、数值明细折叠不移除、操作确认必须文字。

---

### 4.4 附件 D · 买家系统（V32-21 ~ V32-24）

#### V32-21 · 具名客户档案与榜文带名字

**目标**：三类买家升级为有名字、有脾气的 18 位具名客户。

1. **新增 `src/data/clients.json` 18 条**（每势力 6 人），字段 `id/name/shortName/faction/contactId/unlockStage/minQuality/dueRange/preferredEffects/allowResidue/allowOddOnly/karmaGain/titleTemplate`；**无 `budgetBase`/`budgetGrowth`**（预算改由 V32-22 锚定）。
2. **联系人扩 20 键**（§3.3 四处同改）：新增 16 键，玄真复用 `sectElder`、夜娘复用 `magicPatron`（A9），原 4 键全保留不删。
3. **18 客户档案**（minQuality / 交期 / 偏好 / 残丹 / 奇方 / 业障，逐条见 v2.26 CR-22 表）：sect 周明/吴丹童/陈执事/苏清岚/柳长老/玄真道人；guild 孙牙人/陆掌柜/钱掌柜/何账房/赵行商/金万楼；ghost 鬼手周/夜娘/黑袍客/无名客/孟婆婆/幽渊客。有业障值按下沉到契约（夜娘 15 为原意见值，其余为补全建议值）。
4. **契约新增 `clientId?: string`**：`makeContract()` 按 `stage >= unlockStage` 筛人随机选，客户参数覆盖势力模板；`generateContracts()`/`refillContracts()` 数量与补货规则不变。
5. **榜文标题**：`{shortName}求购{productName}`（如「青云宗·周明求购清心丹」），旧契约无 `clientId` 回退原 `tpl.title`。
6. **阶段解锁**：第 2 幕 6 人 / 第 3 幕 12 人 / 第 4 幕 15 人 / 第 5 幕 18 人；**不改 `requiredRank` 与可接门槛**。
7. **头像**：18 人一人一图，`contact_05~20` 16 张（96×120 RGBA、工笔淡彩、米白绢底、竖版半身、无文字），`CONTACT_IDS` 扩 20 一对一，**不得以按势力轮换 4 张代替**（A11 方案 B）；`placeholder/` 同步补 16 张剪影。
8. **迁移**：老档 `contacts` 与 `npcStatus` 同时补 16 键，共 20 键（A5）。

**落点**：`clients.json`（新）、`contacts.json`、`engine/data.ts`、`engine/contracts.ts`、`types/game.ts`、`state.ts`（migrate）、`ContractBoard.tsx`、`assetNames.ts`、`public/assets/{final,placeholder}/contact_*.png`。

#### V32-22 · 预算公式改造：按势力月吞吐量锚定

**关键修正（Q23 推翻 Q21/Q22）**：18 客户**只提供名号与差异化参数，预算按势力月吞吐量锚定，与客户人数无关**（若按人数累加会翻 3 倍、覆盖约 12 单最贵丹药，远超要求的 3~5 单）。

```
topQuality(f)  = CONTRACT_RULES.budgetTopQuality[f]   // 显式配置 {sect:5, guild:4, ghost:4}，已含熟客+1（A1）
topUnitCost(f) = CONTRACTS_TEMPLATE[f].basePrice × (1 + topQuality(f) × 0.1)
topOrderCost(f)= round(topUnitCost(f) × 2.55 × 1.05 × 1.5)
quantityCap(m)   = min(3, 1 + floor((m-1)/3))
orderSlots(m,rank) = min(5, quantityCap(m) + (rank-1) × 0.5)
buyerBudget(state,f) = round(topOrderCost(f) × orderSlots × (1 + r/100 + (r>=40 ? 0.2 : 0)))
```

- **单笔封顶**：sect 602 / guild 1040 / ghost 1687（basePrice 100/185/300，topUnitCost 150/259/420）。
- **预算池算例**：rank1·1~3 月 602/1040/1687 → 4~6 月 1204/2080/3374 → 7 月+ 1806/3120/5061 → rank3·7 月+ 2408/4160/6748 → rank5 封顶 5 单 **3010/5200/8435**。
- 旧 `budgetBase` 180/220/260 **保留但不再用于预算**；交情仍按势力 `contacts[NPC_OF[f]]` 取。
- **公式单一来源**：`quantityCap`/`batchFactor` 必须从 `contracts.ts` 导出给 `market.ts`，禁止预算侧另写；`topQuality` **取显式配置不从 CLIENTS 推导**（A1：按客户最高档推导会得 6/6/6，与封顶算例全冲突）。
- **断言**：orderSlots 随时序 1→2→3、rank 每级 +0.5、封顶 5；**客户人数变化不影响预算**；原"2.5 倍收益断言"作废。

#### V32-23 · 托管交付不涨交情

`contracts.ts:436 arrive()`：把 `applyFaction(state, factionKeyOf(ct.faction), 5)` 包进 `if (!shipment.trusteed)`——**亲手涨交情、托管不涨**；**逾期惩罚 -5 仍执行**（托管无风险漏洞要堵）；功绩/热度/统计/黑市规则不变；`CourierPage.tsx`/`InventoryPanel.tsx` 发货处提示「托管交付按基础价结算，不涨交情」。

#### V32-24 · 客户差异化参数与全量总收口

- **唯一数据源**：18 客户 `minQuality`/交期/偏好/残丹/奇方/业障以 V32-21 档案表为准，本节不重复列表。
- **残丹**：`Contract` 新增 `allowResidue?: boolean`，`p.isResidue && !ct.allowResidue → 不可交`，仅孙牙人 true。
- **奇方**：无名客 `allowOddOnly=true`，**不扩大 `ODD_RECIPES` 池、不改 `productWeights.odd`**，允许该客户榜文恒奇方（全服占比略高于 10% 属设计意图，A6）；断言改为"奇方池条目数不变、全品类可覆盖"，**不再断言恒 10%**。
- **业障**：`karmaGain` 从势力模板下沉到客户，只有 5 位鬼市客户按各自值计，不再全部恒 +15。
- **阿墨**：新增买家播报文案（客户解锁/预算跃升/残丹可交），书童主体不重做。
- **真修复（A2）**：批量运单只结算首份——`arrive()` 循环体内第 506 行直接 `return` 导致第二份起从未结算，改为**收集全部结果、循环结束后统一返回**；e2e 须用 2 份以上契约实测。
- **全量总收口**：四批断言合并；回归红线（§六）全绿；版本号四文件 + 三脚本 `2.31 → 2.32`（四文件见 §九）。

---

### 4.5 第五批 · 活动耗时（V32-25）

**目标**：11 类"玩家主动做一件事"的操作**恒为 1 天**，取消 1~2 天随机。

**改动一**（`src/engine/time.ts:45 costOf()`，落点见 §3.2）：`CRAFT`/`DO_MERIT`/`PROMOTE_DISCIPLE`/`DISPATCH`/`SELL_DREGS`/`SCAVENGE`/`DO_LABOR`/`PAWN_ASSET`/`NAME_RECIPE`/`SAMPLE_LOYAL` 十类 `randInt(1,2)` → `1`；`APPLY_RECIPE` 含 autoBuy 时 → 1、不含 → 0。

**改动二**：`journeyEvents.json` 的 `ev_bandit` 选项 `detour.effects.days: 2→1`，文案改「绕路（多耗 1 天）」。

**改动三**：`relief.json` 的 `labor.days: [1,2]→[1,1]`（死配置对齐，防后续接线引回 2 天）。

**不改动（A10）**：静修 1~10 天、运单在途 3~10 天（意外封顶 12）、0 天操作（借贷/抵押因果/上任/交差/进阶）——静修是休息不是"做一件事"，运单在途刚按 V32-02 重排为 3~10 天，压回 1 天与 V32-02 直接冲突。

**副作用**：月内活动次数由约 20 升到 30（+50%），但运单在途仍是瓶颈，`quota` 5~8 与预算封顶 5 单不受影响；原 1~2 天断言一并改恒 1。

---

### 4.6 第六批 · 接单上限（V32-26）

**现状三问题**：①`state.ts ACCEPT_CONTRACT` 硬编码 `acceptedCount >= 3`；②发货后状态仍是 `accepted`，**在途仍占名额**（远路 6~10 天时 3 单在路上就一单接不了，真因）；③接满无提示。

**改动**：

1. `contracts.ts` 新增引擎/UI 共用函数（禁止组件另写）：

```ts
export function acceptedLimit(state: GameState): number {
  return Math.min(6, 2 + state.marketRank);   // 身份 1→3 / 2→4 / 3→5 / 4+→6
}
```

2. `ACCEPT_CONTRACT` 双条件（**两句都要**，缺一会无限囤单或照样堵死）：

```ts
const pending = next.contracts.filter(c => c.status === 'accepted' && !isContractInTransit(next, c.id)).length;
const held = next.contracts.filter(c => c.status === 'accepted').length;
if (pending >= acceptedLimit(next) || held >= acceptedLimit(next) + 3) return state;
```

3. `ContractBoard.tsx` 同源文案：`待发 {pending}/{limit} · 在途 {inTransit} · 在册 {held}/{limit+3}`；接满按钮改「待发已满」（总数满则「在途过多」），删掉所有字面量 `3`。

**数值表**：身份 1→待发 3/在册 6/额度 5；2→4/7/6；3→5/8/7；4→6/9/8。

**不改**：`quota` 5~8、超额折扣 8/6/5/5、交期 1~6 月、在途 3~10 天（封顶 12）、榜文每类 5 份与补货、`refillContracts` 的 `acceptedCount<2` 门槛。

---

## 五、存档迁移总口径

1. 版本号 `2.31` → `2.32`：需手改四个文件 `version.json` / `package.json` / `src/data/initialState.json` / `src/engine/state.ts:462`（next.version），标题页经 `vite.config.ts` 读 `version.json` 自动显示 V2.32、无需手改；三脚本断言同步。
2. 新增字段：`flags.wishingWellLevel`、`Contract.clientId`、`Contract.allowResidue`、`OfficeState.impeachedUntilMonth?`、`GameEventOption.effects.resultTone?`。
3. 布尔 `wishingWellBuilt` 保留兼容读取，不再作为唯一状态源；迁移按**字段检测，不用版本号数值比较**。
4. `contacts` 与 `npcStatus` 同时补 16 键共 20 键（§3.3）。
5. 旧契约无 `clientId` 时结算/展示按 `faction → NPC_OF` 兜底，**保持 undefined 不报错**。
6. v2.31 已接线的 52 张资源与资源审计三项数字（在用 229 / 待接线 19 / 零引用 0）不得回归；`contact_05~20` 接线后待接线应从 19 降到 **3**（仅剩 `portrait_npc_*`）。
7. 交付目录 `release/LingFang_v2.32/`，exe 名 `LingFang_v2.32.exe`，标题页显示 V2.32。

---

## 六、验收标准（v2.32 自有）

### 6.1 附件 A（对应 V32-01~05）

| # | 验收项 |
|---|---|
| 1 | 额度五段公式齐全，五档算例 500/956/1820/2430/3130 逐条通过 |
| 2 | 声望负按 0；rank>4 不 clamp |
| 3 | 许愿池门槛 `ceil(当月额度×0.7)`；累计 2 次可中断、未达标不清零 |
| 4 | Lv0~3 额度 +0/500/1000/1500、倍率 ×1/×2/×4/×6；费用 300/500/700 |
| 5 | 升级后 `highConvertStreak` 与 `canBuildWishingWell` 同清；老档布尔→Lv1 |
| 6 | 四项白名单含施粥棚，消业两项恒 ×1；倍率乘法（×4.8 非 4.2）；Lv0 不加成 |
| 7 | 五档倍率算例 ×1/×2.4/×5.6/×9/×10.2 逐条通过；UI 与引擎数值一致 |
| 8 | 发货基准 4-5/7-8、3-4/6-7、3/6；系数 sect0.9/guild1.0/ghost1.2；`days>=3`、最大 10 |
| 9 | `MAX_SHIPMENT_DAYS===12`；journey 与 events 的 delay 均封顶 12；"十二日"文案统一 |

### 6.2 附件 B（对应 V32-06~12）

| # | 验收项 |
|---|---|
| 10 | 开炉按品质 1~6 分级动画与短评；相冲阿墨调侃出现；火候步数值未变 |
| 11 | 托管动作次数表 Stage2~5 × rank1~3、木灵根 +1；失误率三档 0.05/0.08/0.10 |
| 12 | `salary` 只扣一次、e2e 托管整月净现金流为正；分成按实际采购次数×cost 计 |
| 13 | 品质溢价加法：`180+27+18=225`；托管不叠加；三行收益同源且数字一致 |
| 14 | 超额 1/3/5/7 单按 8/6/5/5 折（与 quota 无关），功绩仍记，7+ 提示出现 |
| 15 | 商队发货扣 15、余额不足不发货；heatBonus +0.10；季节权重接线 |

### 6.3 附件 C（对应 V32-13~20）

| # | 验收项 |
|---|---|
| 16 | 资源四项正确弹跳/飘字符号；纯展示不写 state；`sanxiu_anim` 关闭后七类动效全停但文字可用 |
| 17 | 炉火随药性变色、随火候大小（仅 CSS）；品质 1/3/5/6 光效 class 正确；成丹率与品质判定函数未改 |
| 18 | 运单路线图两图标 + 线、位移样式、抵达飘字与结算一致；阿墨四种表情、`data-fulltext` 与源文本一致 |
| 19 | 事件 16 条每个选项有 `resultTone`（或兜底）、图标/选项图标/结果动画正确、**选项 id 与 effects 不变** |
| 20 | 月末四区场景与飘字、三段文字展开后齐全、跳过按钮可用；叙事与确认文字一字未删 |

### 6.4 附件 D + 第五/六批（对应 V32-21~26）

| # | 验收项 |
|---|---|
| 21 | 18 客户配置齐全（每势力 6 人）、榜文含具名标题、阶段解锁 6/12/15/18 |
| 22 | 20 个 `ContactKey` 无缺失；`CONTACT_IDS` 覆盖 20 键且文件名互不重复；`contact_*.png` 各 20 张且 96×120 RGBA、无破图 |
| 23 | 预算池五档算例 602/1040/1687 → 3010/5200/8435；**客户人数变化不影响预算**；旧 2.5 倍断言作废 |
| 24 | 托管履约交情不变、亲手 +5、托管逾期仍 -5；残丹仅孙牙人可交；无名客恒奇方且奇方池未扩 |
| 25 | 11 类活动耗时恒 1；静修/在途/0 天操作未动；绕路 +1 天；`labor.days=[1,1]` |
| 26 | `acceptedLimit()` 3/4/5/6、在途不占待发、在册封顶 limit+3；接满按钮文案正确、无字面量 3 |

### 6.5 全量回归红线（强制）

- 五幕四结局、**证据恒 3**、榜文常满、逾期 -5、撤令 -3/-2、批量结算全契约、残丹不解锁图鉴。
- 自检 564 条基线不回退；e2e 138 条、UI 巡检 108 项全通过（本版新增断言后总数应上升）。
- 资源审计：在用 229 / 零引用 0 保持；待接线 19 → **3**（`contact_05~20` 已接）。
- 三脚本 `2.31 → 2.32` 版本断言一致；`version.json` 与标题页 V2.32 一致。
- tsc / build 全绿；`release/LingFang_v2.32/` 整目录含 `ffmpeg.dll`；**补一次 git commit 收编 v2.28~v2.32**。

---

## 七、实施顺序与风险（一版全补强制约束）

虽然 26 条一次交付，**开发必须按下列顺序**，每阶段跑一次自检，不能跳步：

| 阶段 | 条目 | 理由 |
|---|---|---|
| 0 | §三 三处基线修复 | 先修断言与落点，否则后续自检必然红 |
| 1 | V32-01~05（附件 A） | 经济底座；V32-22 预算、V32-23 交情都依赖它 |
| 2 | V32-25 / V32-26（活动耗时 / 接单上限） | 改全局时间与名额，先于客户扩编 |
| 3 | V32-21~24（附件 D） | 18 客户需 V32-26 的 `acceptedLimit()` 才不堵榜文墙 |
| 4 | V32-06~12（附件 B） | 托管月费双扣、品质溢价、批量结算是真修复，需前面数值稳定 |
| 5 | V32-13~20（附件 C） | 纯反馈层最后做，不动数值，回归风险最低 |

**高风险点（开发文档必须给对策）**：

1. **V32-02 动经济数值**：`MAX_SHIPMENT_DAYS`、发货基准、`factionDistance` 全局改，连带影响 e2e 所有涉及时天数/月份推进断言。
2. **V32-05 倍率改造**：`applyMerit()` 的 `mul` 要读等级 + rank/声望，`MeritHall.boostOf()` 必须同步，否则按钮文案与实际扣费不符。
3. **V32-04 升级标志清理**：现有 reducer 只置 `wishingWellBuilt` 不清 `canBuildWishingWell`，两者必须同清，否则可绕过"累计 2 个月"。
4. **门槛可达性**：Lv3 满配 2191 因果/月若实测不可达，回退调整，不留纸面功能。
5. **V32-22 topQuality 必须显式配置**：从 CLIENTS 推导会得 6/6/6，与全部封顶算例冲突。
6. **V32-24 A2 真修复**：`arrive()` 循环内提前 `return` 是隐性丢钱，必须收集后统一返回。
7. **V32-19/16 巡检兼容**：折叠文本用 `textContent` 可读、打字机写 `data-fulltext`，否则 108 项 UI 巡检会读到半截文本而失败。
8. **一版全补的回归面**：26 条同批落地，任一条自检红都要能定位到阶段，故 §七 分阶段自检是硬要求。

---

## 八、明确不做（真正的红线）

- **不改品阶角标现状**（§二 第 2 条，v2.31 已正确，复核报告验收 27 作废）。
- **不改三步炼丹核心数值、四结局条件（证据恒 3）、词条溢价 +15%/+30%**。
- **不动 v2.31 已接线的 52 张资源与资源审计在用/零引用口径**（待接线 19→3 是 V32-21 头像接线的预期变化）。
- **不重做阿墨主体**（只按 V32-16 加表情/打字机、V32-24 加播报文案）、**不引入新依赖**。
- **不做 V26-CR-28**（40 张 `ui_*` 接线已在 v2.31 完成，本版不重做）。
- **不扩大 `ODD_RECIPES` 池、不改全局奇方权重**（A6）。
- **不改静修、运单在途、0 天操作**（A10）。
- **不改 `requiredRank` 与榜文可接门槛**（客户解锁只决定"出现谁"）。

---

## 九、交付与版本

| 项 | 口径 |
|---|---|
| 版本号 | `2.31` → `2.32`（手改四处：`version.json` / `package.json` / `initialState.json` / `state.ts:462`；标题页由 vite 读 version.json 自动显示 V2.32；三脚本断言同步） |
| exe | `release/LingFang_v2.32/LingFang_v2.32.exe`（整目录含 `ffmpeg.dll`，不生成 zip） |
| Web 版 | `dist/` 同步重建 |
| git | 完成后补一次 commit，收编 v2.28~v2.32，消除历史悬空（§二 第 6 条） |
| 全绿门槛 | tsc / selfcheck / e2e / build / UI 巡检全部通过；§六 26+ 条验收逐条打勾 |

---

## 十、待确认项（请逐条拍板）

| # | 事项 | 默认方案（本稿取值） |
|---|---|---|
| 1 | 版本号与 exe | v2.32，`LingFang_v2.32.exe`，标题页 V2.32 |
| 2 | 编号方案 | 26 条统一 `V32-01~26`（附录 A），脚本断言同前缀；历史引用写 `V26-CR-xx` |
| 3 | 范围 | **一版全补 26 条**（用户已选方案 C），不再拆 v2.33~v2.36 |
| 4 | 品阶角标 | 维持 v2.31 现状不返工，复核报告验收 27 作废 |
| 5 | 三处修复 | 断言随 V32-02 改 12、落点按 §3.2、contacts 四处同扩 20 键并入 V32-21 |
| 6 | git 提交 | 本版完成后补 commit，收编 v2.28~v2.32 |
| 7 | 门槛兜底 | e2e 实测不可达时，允许回退调整门槛或加成系数 |
| 8 | 分阶段自检 | 按 §七 五阶段各跑一次自检，作为交付硬要求 |
| 9 | 证据链 | 只引用 `D:\zs\WINproject\LinFangLu`，旧工作区不作验收证据 |

---

## 附录 A：编号对照表（V32 ↔ V26-CR）

| 本版 | 原 CR | 主题 | 本版 | 原 CR | 主题 |
|---|---|---|---|---|---|
| V32-01 | CR-01 | 额度双轨 | V32-14 | CR-15 | 开炉视觉 |
| V32-02 | CR-02 | 发货时间 + 12 天封顶（用户 2026-12-01 调整，不照抄 v2.26） | V32-15 | CR-16 | 运单路线图 |
| V32-03 | CR-03 | 三脚本断言 | V32-16 | CR-17 | 阿墨表情打字机 |
| V32-04 | CR-05 | 许愿池 Lv0~3 | V32-17 | CR-18 | 坊内视图增强 |
| V32-05 | CR-06 | 四项倍率 + rank/声望 | V32-18 | CR-19 | 事件图标与结果动画 |
| V32-06 | CR-07 | 开炉分级反馈 | V32-19 | CR-20 | 月末场景化 |
| V32-07 | CR-08 | 托管产线化 | V32-20 | CR-21 | 统一开关 + 文字保留 |
| V32-08 | CR-09 | 三行收益 + 品质溢价 | V32-21 | CR-22 | 18 具名客户 + contacts 扩 20 键 |
| V32-09 | CR-10 | 超额渐进折扣 | V32-22 | CR-23 | 势力吞吐量预算 |
| V32-10 | CR-11 | 三漏洞修复 | V32-23 | CR-24 | 托管不涨交情 |
| V32-11 | CR-12 | 保证金 + 弹劾 | V32-24 | CR-25 | 差异化 + 全量收口 |
| V32-12 | CR-13 | 附件 B 断言收口 | V32-25 | CR-26 | 活动耗时恒 1 天 |
| V32-13 | CR-14 | 资源弹跳 | V32-26 | CR-27 | 接单上限放开 |

> 26 条按 `V26-CR` 原顺序重编为 `V32-01~26`，唯一跳号是原 `CR-04`（已并入 `CR-13`，不单列）与原 `CR-28`（已在 v2.31 完成，本版不重做）。

## 附录 B：本版引用的一手材料

1. `docs/v2.26_需求完成度复核报告.md`（188 行）—— 冲突基线、欠账清单、三处前置修复。
2. `docs/WorkBuddy交付_需求文档_流程验证版_v2.26.md` —— 26 条 CR 的算例、表格、落点、A1~A13 拍板清单（§八）、图片台账（§九）。
3. `docs/WorkBuddy交付_开发文档_流程验证版_v2.26.md` —— 对应实现粒度与代码片段。
4. `docs/WorkBuddy交付_需求文档_流程验证版_v2.31.md` —— 52 张接线口径、品阶角标现状、资源审计基线。
5. 当前代码事实（2026-12-01 实核）：`version.json=2.31`；`time.ts:43 MAX_SHIPMENT_DAYS=10`、`time.ts:45 costOf()`；`selfcheck.mjs:438` 断言仍 10；`state.ts:564 convertQuota()` 三段式、`state.ts:571` 白名单三项；`contracts.ts:361 dispatch()` 用原始天数、`contracts.ts:436 arrive()`；`events.ts:123-126 delay` 无封顶；`contacts.json` 4 条、`npcStatus.ts:5` 4 键；`shipments.json` 旧天数 2-3/5-7 等。
