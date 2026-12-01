# 《散修灵坊录》WorkBuddy 交付开发文档 · 流程验证版 v2.26

日期：2026-12-01
基线：`release/LingFang_v2.25`（源码 `D:\zs\WINproject\LinFangLu`，`version.json` = 2.25）
对应需求：`docs/WorkBuddy交付_需求文档_流程验证版_v2.26.md`（Q1~Q26 全部已确认）
状态：**全文覆盖 CR-01~CR-28；A1~A13 已定稿（§八），40 张 ui_* 图标 + 16 张客户头像已生成入仓，图片全量台账见 §九；A13 的删图/转 WebP/审计脚本**已落地**（见 §9.11），图标接线待开发，程序逻辑未动**

> 本文所有行号均为 v2.25 源码行号，仅作定位参考；实际以符号名/注释为准。
> 关键原则：①**引擎与 UI 共用同一公式**，禁止在组件里另写一份倍率、额度或预算系数；②**反馈层不改引擎数值**；③**飘字/展示值取结算结果，不另算**。
> 复检项 A1~A13 已全部拍板采纳（见 §八），**无待定项**；其中 A1 决定预算品质档位取配置而非客户表推导、A2 为批量运单真修复、A9 决定联系人为 20 键、A11 决定客户头像为 16 张专属新图、A12 决定 UI 图标统一走 40 张 `ui_*`、**A13 决定补图片全量台账 + 阵材 7 张接线 + 删 5 张死图 + 新增 `asset-audit` 自检**，开发时按定稿口径即可。**§九 是新章节（对应需求 §九），含映射函数代码、CSS、断言与执行顺序，图片相关的改动全看它。**

---

## 〇、改动文件清单

| 文件 | 改动摘要 | 对应 CR |
|---|---|---|
| `src/data/heatRules.json` | ratio 0.8→0.7；新增等级表、rank/声望倍率系数、买家远近系数 | CR-01/02/05/06 |
| `src/types/game.ts` | `HeatRules`/`BalanceRules`/`Contract`/`ContactsState`/`OfficeDef`/`OfficeState` 增字段；新增 `Client`/`JourneyEvent`/`GameEvent` 视觉字段 | CR-01/06/08/12/19/22/25 |
| `src/data/shipments.json` | 三种运力 `daysShort`/`daysLong` 改基准天数 | CR-02 |
| `src/data/journeyEvents.json` | 删 `heatBonus`（统一走 `heatRules.journeyHeatBonus`）；`ev_bandit` 绕路 +2→+1 天 | CR-11/26 |
| `src/data/relief.json` | `labor.days` `[1,2]`→`[1,1]`（死配置对齐，防回退） | CR-26 |
| `src/data/balance.json` | `failRateByRank`、`shareRateByKind`、`quotaOverflowByCount` | CR-08/10 |
| `src/data/assistant.json` | 相冲突侃、买家播报、月末总结文案 | CR-07/20/25 |
| `src/data/office.json` | 三职位 `maintenanceFee`/`minReputation` | CR-12 |
| `src/data/clients.json` | **新增**：18 位客户档案 | CR-22/25 |
| `src/data/contacts.json` | 新增 16 个联系人，`magicPatron` 补描述 | CR-22 |
| `src/data/initialState.json` | 版本 2.26；`contacts`/`npcStatus` 补 16 键（共 20 键） | CR-22/25 |
| `src/engine/state.ts` | `getWellLevel()`/`totalMultiplier()` 导出；`convertQuota`、`applyMerit`、`doAudit`、`BUILD_WISHING_WELL`、`migrate`、月初扣费改写；`ACCEPT_CONTRACT` 上限判定 | CR-01/05/06/08/12/22/24/27 |
| `src/engine/contracts.ts` | 天数系数；导出 `batchFactor`/`quantityCap`；`qualityPremiumRate`；`makeContract` 客户化；`canFulfill` 残丹；`arrive()` 托管不涨交情与批量结算；新增 `acceptedLimit`/`heldLimit` | CR-02/03/09/11/22/23/24/25/27 |
| `src/engine/market.ts` | `buyerBudget` 势力吞吐量公式；`settleReward` 次数渐进折扣 | CR-10/23 |
| `src/engine/time.ts` | `MAX_SHIPMENT_DAYS` 10→20；`costOf()` 两处 `randInt(1,2)` 改恒 1 | CR-02/26 |
| `src/engine/journey.ts` | 封顶文案；`heatBonus` 改读 `heatRules` | CR-02/11 |
| `src/engine/events.ts` | 月末 `effects.delay` 补 20 天封顶 | CR-02 |
| `src/engine/economy.ts` | 删除 `discipleSalary` 重复扣费，详情行改托管月费口径 | CR-08 |
| `src/engine/trusteeship.ts` | 动作次数按 rank/affinity、失误率分层、产出分成统计 | CR-08 |
| `src/engine/office.ts` | `checkImpeachment`、`canEnterOffice` 弹劾冷却 | CR-12 |
| `src/engine/season.ts` / `src/engine/heat.ts` | 接线 `seasonDemandWeight` / `seasonHeatMul` | CR-11 |
| `src/engine/data.ts` | 导入 `clients.json`；导出 `CLIENTS`/`CONTACT_CLIENT`/`batchFactor` 等；`overflowRateFor` 新增按次数版 | CR-10/22/23 |
| `src/engine/eventVisuals.ts` | **新增**：`eventVisualOf()` 图标映射 | CR-19 |
| `src/engine/assetNames.ts` | `CONTACT_IDS` 由 4 条扩为 **20 条一对一映射**（`contact_05~20`） | CR-22 / A11 |
| `public/assets/final/` `public/assets/placeholder/` | **各新增 16 张** `contact_05.png`~`contact_20.png`（96×120 RGBA，已生成并入仓）；**另各新增 40 张** `ui_*.png`（128×128 RGBA，已生成并入仓） | CR-22/A11、CR-28 |
| `src/engine/assetNames.ts` | **追加** `resIconName` / `weatherIconName` / `qualityIconName` / `navIconName` 四个映射函数（40 张 ui_* 的唯一入口） | CR-28 |
| `src/engine/assetNames.ts` | **追加** `componentIconName()`（7 张阵材图唯一入口，`C_WOOD_PLOT→component_wood` 等 7 条 + 兜底） | **A13** |
| `src/components/FormationGrid.tsx` | `.component-chip` 内文字前插 `<AssetImage>` 32px 阵材图标；chip 改 `inline-flex` | **A13** |
| `public/assets/{final,placeholder}/` | **各删除 5 张**：`icon_tainted.png`/`icon_clean.png`/`icon_merit.png`/`icon_karma.png`/`portrait_disciple.png`（共 10 个文件） | **A13** |
| `scripts/asset-audit.mjs` | **已实现**（130 行）：引用穷举（字面量 + 9 个模板前缀 + 无前缀模板）+ 零引用/缺文件/一致性/规格四类判定；挂 `npm run audit:assets` 并接入 `selfcheck` 末尾，失败即 exit 1 | **A13** |
| `public/assets/{final,placeholder}/bg_*.png → .webp` | **已执行**：20 张横幅转 WebP（final 有损 q90 / placeholder 无损），33.0 MB → 4.2 MB，资源总计 40.6 → 13.1 MB | **A13** |
| 24 个组件 + `boot.ts` | **已执行**：`bg_*.png` → `bg_*.webp` 共 **27 处**（含 2 处注释）；路径拼接逻辑零改动 | **A13** |
| `scripts/{gen_placeholder_assets,gen_mod3_placeholder_assets,make_mod3_preview}.py` | **已执行**：`bg_*` 键改 `.webp` 并按扩展名分别保存，防重跑生成 PNG 孤儿 | **A13** |
| `scripts/selfcheck.mjs` | **已执行**：末尾接入图片审计；并把 2 条硬编码 `bg_splash.png`/`bg_title.png` 的断言改为 `.webp` | **A13** |
| `node_modules/electron/path.txt` | **已修**：内容被写成带换行的 `electron\n`，导致 `npx electron .` 报 ENOENT；改为 `electron.exe` | 环境 |
| `src/components/{GlobalInfoBar,NavRail,AccountRoom,AlchemyTable,AlchemyResultModal,InventoryPanel}.tsx` | 顶栏四资源与天时、导航 18 项、品阶标签三处改为图标 + 文字 | CR-28 |
| `src/styles/global.css` | `.res-icon` 由 16px CSS 圆点**整段替换**为 26px `<img>`；新增 `.weather-icon` / `.tag-icon` / `.nav-icon` / `.nav-item` | CR-28 |
| `src/components/MeritHall.tsx` | 删本地倍率副本；许愿池三级 UI | CR-05/06 |
| `src/components/NewModals.tsx` | 天数文案同源化 + 买家系数提示；抵达飘字取数 | CR-02/16 |
| `src/components/GlobalInfoBar.tsx` | 资源变化 diff + 飘字 | CR-14 |
| `src/components/AlchemyTable.tsx` | 投料飞入、炉火变色/大小、相冲气泡 | CR-07/15 |
| `src/components/AlchemyResultModal.tsx` | 开炉分级动画 + 短评 | CR-07/15 |
| `src/components/AssistantBoy.tsx` | 表情状态 + 打字机 + `data-fulltext` | CR-17/25 |
| `src/components/WorkshopView.tsx` | 区域标签 + 灵田/账房飘字 | CR-18 |
| `src/components/CourierPage.tsx` / `ShipmentDock.tsx` | 路线图、途中停住、抵达飘字、托管提示 | CR-16/18/24 |
| `src/components/EventModal.tsx` | 场景图标、选项图标、结果动画 | CR-19 |
| `src/components/AuditModal.tsx` | 月末四区场景动画 + 文字折叠 | CR-20 |
| `src/components/ContractBoard.tsx` / `InventoryPanel.tsx` | 具名榜文、三行收益、托管提示；接单上限同源与「待发/在途」提示 | CR-09/22/24/27 |
| `src/components/OfficePage.tsx` | 保证金/声望线展示、弹劾提示 | CR-12 |
| `src/components/SettingsPage.tsx` | 开关文案改「界面动效」 | CR-21 |
| `src/styles/global.css` | 复用/新增 keyframes、小屏与 reduced-motion 降级 | CR-14~21 |
| `scripts/selfcheck.mjs` | 四批断言合并，版本 2.25→2.26 | 全部 |
| `scripts/e2e.cjs` | 逐级升级、门槛可达性、客户/预算、托管不涨交情，版本同步 | 全部 |
| `scripts/ui-audit.mjs` | 文案/按钮/动效/折叠/打字机读取兼容，版本同步 | 全部 |
| `version.json` / `package.json` / `src/data/initialState.json` | 版本号 2.25→2.26 | CR-25 |

---

## 一、配置与类型（先改，否则后续编译不过）

### 1.1 `src/data/heatRules.json`

现状关键值：`highConvertRatio: 0.8`、`highConvertMonths: 2`、`wishingWellCost: 300`、`wishingWellQuotaBonus: 500`、`wishingWellMultiplier: 2`。

改动：

```jsonc
{
  "convertQuotaBase": 500,
  "convertQuotaPerMerit": 5,
  "highConvertRatio": 0.7,          // 改：0.8 → 0.7
  "highConvertMonths": 2,           // 不变：累计 2 次达标（语义由"连续"改为"累计"）

  // 保留下列三个旧字段不动，值即 Lv1 的值；仅用于向后兼容读取/旧断言，新逻辑一律读数组
  "wishingWellCost": 300,
  "wishingWellQuotaBonus": 500,
  "wishingWellMultiplier": 2,

  // 新增：三级费用 / 额度 / 倍率，索引 = 等级 0..3
  "wishingWellLevelCosts": [0, 300, 500, 700],
  "wishingWellLevelQuota": [0, 500, 1000, 1500],
  "wishingWellLevelMultipliers": [1, 2, 4, 6],

  // 新增：CR-06 身份/声望倍率系数
  "meritRankBonusPerRank": 0.1,
  "meritReputationBonusPer50": 0.1,

  // 新增：CR-02 买家远近系数
  "factionDistance": { "sect": 0.9, "guild": 1.0, "ghost": 1.2 },

  // ……其余字段保持不变
}
```

### 1.2 `src/types/game.ts`（`HeatRules` 接口，约第 645 行）

在 `wishingWellMultiplier: number;` 之后追加：

```ts
  /** v2.26：许愿池三级配置，索引 = 等级 0..3 */
  wishingWellLevelCosts: number[];
  wishingWellLevelQuota: number[];
  wishingWellLevelMultipliers: number[];
  /** v2.26：身份/声望对四项转换倍率的加成 */
  meritRankBonusPerRank: number;
  meritReputationBonusPer50: number;
  /** v2.26：买家远近系数 */
  factionDistance: Record<ContractFaction, number>;
```

`flags` 字段目前是 `Record<string, boolean|number|string|...>`，可直接放 `wishingWellLevel`，**无需改类型**。

### 1.3 `src/data/shipments.json`

仅改天数字段，其它字段（成功率、费用、批量、feature）保持：

| id | daysShort | daysLong |
|---|---|---|
| `paper` | `[5, 6]` | `[9, 10]` |
| `hire` | `[4, 5]` | `[8, 9]` |
| `beast` | `[4, 4]` | `[8, 8]` |

### 1.4 `src/data/journeyEvents.json`（CR-11）

删除顶层 `heatBonus: 0.10` 一项即可（`heatThreshold:70`、`baseChance`、`events` 保留）。`journey.ts` 改读 `HEAT_CONFIG.journeyHeatBonus`（10）/100 = 0.10，避免两份配置漂移。
> 注意：`events` 数组实为 **3 条**（`ev_check`/`ev_bandit`/`ev_patrol`），顶层 4 个 key 不等于 4 条事件；需求文档 §2.6 与 CR-19 断言里的「4 条途中事件」应按 3 条改（见 §八 A7）。

### 1.4b `src/data/contracts_template.json`（CR-23）

`rules` 内新增（数值与需求 §CR-23 验收表一致，口径见 §八 A1）：

```jsonc
"rules": {
  // 原字段全部保留
  "budgetTopQuality": { "sect": 5, "guild": 4, "ghost": 4 }
}
```

对应 `src/types/game.ts` 的 `ContractRules` 追加 `budgetTopQuality: Record<ContractFaction, number>`。

### 1.5 `src/data/balance.json`（CR-08 / CR-10）

```jsonc
{
  "trusteeship": {
    // 原字段全部保留
    "actionsByStage": { "2": 1, "3": 2, "4": 4, "5": 4 },
    "feeMulByStage": { "2": 1.0, "3": 1.5, "4": 2.0, "5": 2.5 },
    "baseFee": { "purchase": 80, "brew": 120, "deliver": 100 },
    "failRate": 0.12, "failRateRange": [0.10, 0.15],
    // 新增：按阶位分层，failRate/failRateRange 仅兼容保留
    "failRateByRank": { "1": 0.05, "2": 0.08, "3": 0.10 },
    // 新增：产出分成（采购/开炉/递送）
    "shareRateByKind": { "purchase": 0.05, "brew": 0.10, "deliver": 0.05 }
  },
  // 新增：履约次数超额分档（按绝对超单数，不用比例；见 §八 A4）
  "quotaOverflowByCount": [
    { "maxOver": 2, "rate": 0.8 },
    { "maxOver": 4, "rate": 0.6 },
    { "maxOver": 6, "rate": 0.5 },
    { "maxOver": null, "rate": 0.5, "hint": "该开拓新客源了" }
  ]
}
```

### 1.6 `src/data/office.json`（CR-12）

每个职位对象增两个字段（金额与声望线可分别调）：

```jsonc
{ "id": "regulator",    "maintenanceFee": 200, "minReputation": 60, /* 原字段不变 */ },
{ "id": "appraiser",    "maintenanceFee": 200, "minReputation": 70 },
{ "id": "courierEnvoy", "maintenanceFee": 200, "minReputation": 50 }
```

### 1.7 `src/data/clients.json`（**新增**，CR-22 / CR-25）

18 条记录，字段与需求 §CR-22 表一致，一条示例：

```jsonc
{
  "id": "zhouMing", "name": "青云宗·周明", "shortName": "青云宗·周明",
  "faction": "sect", "contactId": "zhouMing", "unlockStage": 2,
  "minQuality": 3, "dueRange": [4, 9], "preferredEffects": ["qingxin"],
  "allowResidue": false, "allowOddOnly": false, "karmaGain": 0,
  "titleTemplate": "{shortName}求购{productName}"
}
```

硬约束：
- 每势力**恰好 6 条**，按需求表逐条录入；夜娘 `contactId` 用 `magicPatron`，`id` 为 `guiYeNiang` 之类新 ID（不要覆盖 `magicPatron` 联系人本体）；
- **不写** `budgetBase` / `budgetGrowth`（预算按势力吞吐量，见 §2.13）；
- `dueRange` 表示「生成月之后的月数偏移」，生成时 `dueMonth = state.month + randInt(dueRange[0], dueRange[1])`；
- 第 5 幕三人（玄真道人/金万楼/幽渊客）按需求表录入，`unlockStage: 5`；**玄真 `contactId: "sectElder"`（A9 复用，不新建 `xuanZhen`）**，夜娘 `contactId: "magicPatron"`。

### 1.8 `src/data/contacts.json`（CR-22）

保留原 4 条不删；新增 17 条，格式同现有：`{ id, name, faction, initial, desc }`。`initial` 统一取 10（建议值，可配置）。`magicPatron` 的 `desc` 补「鬼市客户夜娘」。

`initialState.json` 的 `contacts` 与 `npcStatus` **同时补 16 键**（`contacts.<id> = 10`、`npcStatus.<id> = []`），否则 `migrate` 读档后 `state.contacts[新键]` 为 `undefined`，`buyerBudget`/`makeContract` 的 `>=` 判定会静默失效。

### 1.9 `src/types/game.ts` 其余类型（CR-08/09/12/22/25）

```ts
// Contract 追加
export interface Contract {
  // ...原字段不变
  clientId?: string;        // 老档 undefined，展示/结算按 faction → NPC_OF 兜底
  allowResidue?: boolean;   // 仅孙牙人 true
}

// ContactsState 由 4 键扩为 20 键：保留 sectElder/official/magicPatron/allianceWitness，
// 新增 16 个 ContactKey（见需求 CR-22 列表；玄真复用 sectElder、夜娘复用 magicPatron）；
// ContactKey = keyof ContactsState 自动扩展。

export interface Client {
  id: string; name: string; shortName: string; faction: ContractFaction;
  contactId: ContactKey; unlockStage: number;
  minQuality: Quality; dueRange: [number, number]; preferredEffects: string[];
  allowResidue: boolean; allowOddOnly: boolean; karmaGain: number;
  titleTemplate: string;
}

// OfficeDef / OfficeState（CR-12）
export interface OfficeDef { /* 原字段 */ maintenanceFee: number; minReputation: number; }
export interface OfficeState { /* 原字段 */ impeachedUntilMonth?: number; }

// BalanceRules（CR-08/10）
export interface BalanceRules {
  trusteeship: {
    // 原字段保留
    failRateByRank: Record<string, number>;
    shareRateByKind: Record<TrusteeKind, number>;
  };
  quotaOverflowByCount: { maxOver: number | null; rate: number; hint?: string }[];
  // 其余不变
}
```

> `flags` 已是宽松联合类型，`wishingWellLevel`/`officeImpeached` 等可直接放，无需扩类型。

---

### 1.10 `src/engine/assetNames.ts` + 头像资源（CR-22 / A11）

**现状（沉默降级，必须改）**：

```ts
const CONTACT_IDS: Record<string, string> = {
  sectElder: 'contact_01.png',
  official: 'contact_02.png',
  magicPatron: 'contact_03.png',
  allianceWitness: 'contact_04.png',
};
return CONTACT_IDS[contactId] ?? 'contact_01.png';
```

`contacts` 扩到 20 键后，**16 个新键全部落到兜底 `contact_01.png`**：人脉页会出现 20 人却只有 4 张脸，且不报错、不打日志、tsc 也拦不住（索引访问不做键校验）。

**改为 20 条一对一映射**（`Record<string, string>` 保留，兜底保留以防未来加键时崩，但 20 键不允许命中兜底）：

| 文件 | ContactKey | 人物 | 文件 | ContactKey | 人物 |
|---|---|---|---|---|---|
| `contact_01` | `sectElder` | 宗门执事·玄真（沿用） | `contact_11` | `sunYaren` | 孙牙人 |
| `contact_02` | `official` | 坊官·赵平（沿用） | `contact_12` | `luZhanggui` | 陆掌柜 |
| `contact_03` | `magicPatron` | 魔门掌柜·夜娘（沿用） | `contact_13` | `heZhangfang` | 何账房 |
| `contact_04` | `allianceWitness` | 散修盟证人·柳瓢（沿用） | `contact_14` | `zhaoXingshang` | 赵行商 |
| `contact_05` | `zhouMing` | 周明 | `contact_15` | `jinWanlou` | 金万楼 |
| `contact_06` | `liuZhanglao` | 柳长老 | `contact_16` | `wumingKe` | 无名客 |
| `contact_07` | `suQinglan` | 苏清岚 | `contact_17` | `guiShouZhou` | 鬼手周 |
| `contact_08` | `chenZhishi` | 陈执事 | `contact_18` | `heiPaoKe` | 黑袍客 |
| `contact_09` | `wuDantong` | 吴丹童 | `contact_19` | `mengPopo` | 孟婆婆 |
| `contact_10` | `qianZhanggui` | 钱掌柜 | `contact_20` | `youYuanKe` | 幽渊客 |

**资源规格（16 张已生成，位于仓内）**：

- `public/assets/final/contact_05.png` ~ `contact_20.png`：**96×120、PNG RGBA、透明底**，与 `contact_01~04` 同规格；画风为工笔淡彩、米白绢底、竖版半身、画面无任何文字。
- `public/assets/placeholder/contact_05.png` ~ `contact_20.png`：同尺寸剪影占位，按势力取色（sect 褐 `#8a6a4f`、guild 灰蓝 `#6b7f8f`、ghost 暗紫 `#5a4a5e`）+ 姓名两字，与既有四张占位一致。
- 一人一图，**不得多人共用**；`AssetImage` 的 `final → placeholder` 回退逻辑不变，无需改组件。

**人物设定（生成依据，供后续调整形象时参考）**：

| 文件 | 人物 | 设定 |
|---|---|---|
| 05 | 周明 | 二十出头外门弟子，青灰道袍，抱一叠采买单 |
| 06 | 柳长老 | 六十余岁瘦高长老，白须，月白内袍 + 深青外袍镶赭边 |
| 07 | 苏清岚 | 二十余岁女修，素白长裙 + 淡青披帛，抱丹经 |
| 08 | 陈执事 | 四十余岁执事，深青袍 + 方巾，捧账册执笔 |
| 09 | 吴丹童 | 十四岁丹童，浅青短打，抱竹药篓，脸有炉灰 |
| 10 | 钱掌柜 | 四十余岁掌柜，绛褐绸衫，手持银锭 |
| 11 | 孙牙人 | 五十岁牙人，褐色旧长衫卷袖，背布袋，市侩笑 |
| 12 | 陆掌柜 | 四十岁药铺掌柜，赭褐长袍，抱算盘 |
| 13 | 何账房 | 三十八岁清瘦文士，灰褐直裰，执笔与账册 |
| 14 | 赵行商 | 四十二岁行商，短褐绑腿，背货囊，风尘仆仆 |
| 15 | 金万楼 | 五十五岁巨贾，金褐锦缎长袍 + 玉带扳指，气派 |
| 16 | 无名客 | 灰白破斗篷 + 宽檐斗笠遮半脸，指间一粒黑丹 |
| 17 | 鬼手周 | 四十五岁阴鸷男，墨紫斗篷，黑手套，颊有细疤 |
| 18 | 黑袍客 | 全身墨黑连帽袍，只露苍白下颌与一线目光 |
| 19 | 孟婆婆 | 七十八岁老妇，深紫袄裙 + 黑头巾，拄竹杖 |
| 20 | 幽渊客 | 三十五岁魔道高手，半面青铜面具，墨黑袍 + 暗红内衬 |

**生成脚本（不入仓，仅备查）**：`E:\AI_Video\_work\linfang_gen_clients.py` + `linfang_prompts_clients.py`。用到时先启动 ComfyUI（`python_embeded/python.exe -s ComfyUI/main.py --port 8188`），单张约 21 秒。

> `scripts/linfang_finalize.py` 的 `EXPECTED` 由 `placeholder/` 目录推导，新增 16 个占位后**自动纳入**尺寸/通道校验，不必改脚本；但它生成的预览拼图文件名 `docs/正式图预览_25张.png` 已过时，可一并改名为 `正式图预览.png`。

---

### 1.11 `ui_*` 图标资源与映射函数（CR-28）

**资源状态：40 张已生成入仓，开发只做接线，禁止重跑生图。**

| 项 | 规格 |
|---|---|
| 路径 | `public/assets/final/ui_*.png`；同名兜底 `public/assets/placeholder/ui_*.png` |
| 尺寸 | **128 × 128**，正方形 |
| 格式 | PNG 8bit **RGBA**（colorType=6），透明底 |
| 安全边 | 3%（主体有效区约占画布 94%） |
| 体积 | 单张 8~40 KB；40 张 ≈ 0.9 MB（本地加载，**不做有损压缩**，勿 quantize——会把柔边 alpha 压成台阶） |

**40 张清单**

| 组 | 文件名 | 语义 | 显示档 |
|---|---|---|---|
| 资源（4） | `ui_res_causal` / `ui_res_incense` / `ui_res_merit` / `ui_res_karma` | 因果 / 香火 / 功德 / 业障 | 26px |
| 品阶（6） | `ui_quality_1` ~ `ui_quality_6` | 下 / 中 / 上 / 极 / 绝 / 仙 | 22px |
| 天时（12） | `ui_weather_01` ~ `ui_weather_12` | 按月 1~12：雨/风/骄阳/蒸腾/金风/月蚀/雷雨/流火/云阔/寒露/玄雪/岁暮 | 26px / 22px |
| 导航（18） | `ui_nav_hub` / `customer` / `goods` / `karma` / `alchemy` / `codex` / `garden` / `disciples` / `merit` / `contract` / `market` / `courier` / `contacts` / `visitor` / `reputation` / `relief` / `settings` / `month` | 见下表键名对照 | 24px |

**导航键名对照（`page` 与图标名不同名，改错会静默落空）**

| `page` / tab id | 图标 | 备注 |
|---|---|---|
| `hub` | `ui_nav_hub` | 玄圃玉小世界标题按钮 |
| `customer` / `goods` / `karma` / `alchemy` | `ui_nav_customer` / `goods` / `karma` / `alchemy` | `HUB_TABS` 四个页签 |
| `codex` | `ui_nav_codex` | 丹方录 |
| **`herbShop`** | **`ui_nav_garden`** | ⚠️ 键名是 `herbShop`，图标是 `garden`，**不是** `ui_nav_herbShop` |
| `disciples` | `ui_nav_disciples` | 灵仆 |
| `merit` | `ui_nav_merit` | 功德堂（与资源 `ui_res_merit` 是两张图，勿混） |
| `contract` / `market` / `courier` / `contacts` / `visitor` / `reputation` / `relief` / `settings` | 同名 `ui_nav_*` | `LINKS` 八项 |
| `month` | `ui_nav_month` | 底部「月末账期（自动）」固定按钮，不是页面 |

**`assetNames.ts` 追加（追加在 `contactImageName` 之后，风格与现有一致）**

```ts
/* v2.26 CR-28：UI 精细图标（40 张，128×128 透明底）。
 * 引擎与 UI 共用，禁止在组件里拼 `ui_res_${x}.png` 这类字符串。 */
const RES_ICONS = {
  causal: 'ui_res_causal.png',   // 因果
  incense: 'ui_res_incense.png', // 香火
  merit: 'ui_res_merit.png',     // 功德
  karma: 'ui_res_karma.png',     // 业障
} as const;
export type ResIconKey = keyof typeof RES_ICONS;
export function resIconName(kind: ResIconKey): string {
  return RES_ICONS[kind];
}

/** 月份 1~12 → ui_weather_01~12；越界按 12 取模循环，不抛错 */
export function weatherIconName(month: number): string {
  const m = ((Math.floor(month) - 1) % 12 + 12) % 12 + 1;
  return `ui_weather_${String(m).padStart(2, '0')}.png`;
}

/** 品质 1~6 夹取；0 或负数按 1（下品）兜底 */
export function qualityIconName(quality: number): string {
  const q = Math.min(6, Math.max(1, Math.round(quality)));
  return `ui_quality_${q}.png`;
}

/** 页面键 → 导航图标；返回空串表示"该页无图标"，调用方须判空后再渲染 */
const NAV_ICONS: Record<string, string> = {
  hub: 'ui_nav_hub.png',
  customer: 'ui_nav_customer.png',
  goods: 'ui_nav_goods.png',
  karma: 'ui_nav_karma.png',
  alchemy: 'ui_nav_alchemy.png',
  codex: 'ui_nav_codex.png',
  herbShop: 'ui_nav_garden.png',   // 键名 herbShop，图名 garden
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
  month: 'ui_nav_month.png',
};
export function navIconName(page: string): string {
  return NAV_ICONS[page] ?? '';
}
```

> `resIconName` 的参数是字面量联合类型，组件里传 `'causal'` 这类常量即可；传动态字符串会报 TS 错，这是故意的——防止拼错键名后静默显示兜底脸。

**`scripts/linfang_finalize.py`**：其 `EXPECTED` 由 `placeholder/` 推导，新增 40 个占位会自动纳入尺寸校验。若它按 `FINAL_SIZES` 白名单反查而报"未知尺寸"，把 `ui_*` 映射为 `(128, 128)` 即可；`final` 与 `placeholder` 两侧都是 128×128，不会冲突。

---

## 二、引擎层改动

### 2.1 `state.ts` — 等级读取 + 额度公式（CR-01 / CR-05）

**位置**：约第 563–568 行 `convertQuota()`。

新增导出函数（放在 `convertQuota` 之前）：

```ts
/** v2.26：许愿池等级读取（兼容旧布尔存档）；只读 level，布尔由 migrate/reducer 同步 */
export function getWellLevel(state: GameState): 0 | 1 | 2 | 3 {
  const raw = Number((state.flags as Record<string, unknown>).wishingWellLevel);
  if (Number.isInteger(raw) && raw >= 0 && raw <= 3) return raw as 0 | 1 | 2 | 3;
  return state.flags.wishingWellBuilt === true ? 1 : 0;
}
```

替换 `convertQuota()` 全体：

```ts
/** v2.26 CR-01：额度 = 基础 + 许愿池等级 + 功德 + 坊市身份 + 声望（声望负按 0） */
export function convertQuota(state: GameState): number {
  const wellQuota = HEAT_CONFIG.wishingWellLevelQuota[getWellLevel(state)] ?? 0;
  const rankPart = (state.marketRank - 1) * 200;
  const repPart = Math.floor(Math.max(0, state.reputation) / 10) * 50;
  const meritPart = Math.floor(state.resources.merit / HEAT_CONFIG.convertQuotaPerMerit);
  return HEAT_CONFIG.convertQuotaBase + wellQuota + rankPart + repPart + meritPart;
}
```

> 该函数被 `applyMerit()`、`doAudit()`、`MeritHall.tsx` 共用，改这一处即可全链路一致。
> 校验算例：rank2/声望50/功德30/Lv0 = 500+0+200+250+6 = **956**；rank4/声望100/功德150/Lv3 = 500+1500+600+500+30 = **3130**。

### 2.2 `state.ts` — 总倍率函数（CR-06）

**位置**：约第 570–571 行 `WISHING_WELL_BOOST_IDS`，扩为四项并新增导出函数。

```ts
/** v2.26 CR-06：四项白名单（施粥棚取消例外） */
const WISHING_WELL_BOOST_IDS = new Set([
  'merit_porridge', 'merit_bridge', 'merit_shrine', 'merit_demon'
]);

/**
 * v2.26 CR-06：四项总倍率 = 许愿池倍率 × (1 + 身份加成 + 声望加成)
 * Lv0 恒 1；非白名单恒 1；声望负按 0。
 */
export function totalMultiplier(state: GameState, id: string): number {
  if (!WISHING_WELL_BOOST_IDS.has(id)) return 1;
  const level = getWellLevel(state);
  if (level < 1) return 1;
  const well = HEAT_CONFIG.wishingWellLevelMultipliers[level] ?? 1;
  const rankPart = (state.marketRank - 1) * HEAT_CONFIG.meritRankBonusPerRank;
  const repPart = Math.floor(Math.max(0, state.reputation) / 50) * HEAT_CONFIG.meritReputationBonusPer50;
  return well * (1 + rankPart + repPart);
}
```

> 校验：Lv2/rank3/声望100 → 4×(1+0.2+0.2)=**5.6**；Lv3/rank4/声望200 → 6×(1+0.3+0.4)=**10.2**；Lv0/rank4/声望100 → **1**。

### 2.3 `state.ts` — `applyMerit()`（CR-05 / CR-06）

**位置**：约第 577–626 行。

替换倍率与取整逻辑（第 583–585、604–612 行）：

```ts
  // v2.26：四项吃许愿池等级 + 身份/声望倍率；消业项/白名单外恒 1
  const mul = totalMultiplier(state, def.id);
  const taintedCost = Math.round(def.taintedCost * mul);   // 新：统一取整
```

```ts
  // 先算原始香火，魔门 ≥70 的 ×1.2 在最后一步一次性乘，再取整（禁止二次取整）
  let rawClean = def.cleanGain * mul;
  if (def.id === 'merit_demon' && state.factions.magic >= 70) {
    rawClean *= 1.2;
    addHeat(state, 'meritDemon', '魔门快渠转换');
  } else if (def.meritGain > 0) {
    addHeat(state, 'meritVirtue', `${def.name}行善`);
  }
  const cleanGain = Math.round(rawClean);
```

日志文案（第 623–625 行）改为动态：

```ts
  : `${def.name}：因果 -${taintedCost}，香火 +${cleanGain}${def.meritGain ? `，功德 +${def.meritGain}` : ''}${mul > 1 ? `（许愿池Lv${getWellLevel(state)} ×${Number(mul.toFixed(2))}）` : ''}`);
```

**注意**：
- `cost = isAbsolve ? (def.absolveQuotaCost ?? def.taintedCost) : taintedCost` 保持不变 —— 翻倍/倍率后的因果**全额计入 `convertUsed`**；
- `def.meritGain`、`karmaGain`、`factionDelta`、散修盟 +8 交情全部**不乘倍率**，维持原值；
- 魔门快渠的业障 +25 固定不变。

### 2.4 `state.ts` — `doAudit()` 累计计数（CR-05）

**位置**：约第 697–706 行。

```ts
  // v2.26 CR-05：累计 2 个月达标即可（可中断，未达标不清零）
  const quotaForAudit = convertQuota(state);
  if (state.convertUsed >= Math.ceil(quotaForAudit * HEAT_CONFIG.highConvertRatio)) {
    const prev = Number(state.flags.highConvertStreak ?? 0) || 0;
    // 字段名保留 highConvertStreak（存档兼容），语义由"连续"改为"累计达标次数"
    state.flags.highConvertStreak = Math.min(prev + 1, HEAT_CONFIG.highConvertMonths);
    if (Number(state.flags.highConvertStreak) >= HEAT_CONFIG.highConvertMonths) {
      state.flags.canBuildWishingWell = true;
    }
  }
  // 删除原 else { state.flags.highConvertStreak = 0; } 分支
```

> 判定发生在月初 `state.convertUsed = 0`（第 713 行）**之前**，顺序不要调整。
> 每次达标按**当月额度**独立比较，即使跨月额度变化也不沿用旧值。

### 2.5 `state.ts` — `BUILD_WISHING_WELL` reducer（CR-05）

**位置**：约第 1181–1189 行，整段替换：

```ts
    case 'BUILD_WISHING_WELL': {
      const level = getWellLevel(next);
      if (!next.flags.canBuildWishingWell || level >= 3) return state;
      const nextLevel = (level + 1) as 1 | 2 | 3;
      const cost = HEAT_CONFIG.wishingWellLevelCosts[nextLevel];
      if (next.resources.clean < cost) return state;
      next.resources.clean -= cost;
      next.flags.wishingWellLevel = nextLevel;
      next.flags.wishingWellBuilt = true;          // 兼容字段同步；此后只读 level
      // 关键：两个标志同时清零，防止绕过"累计 2 个月"连升
      next.flags.highConvertStreak = 0;
      next.flags.canBuildWishingWell = false;
      log(next, `许愿池升至 Lv${nextLevel}：香火 -${cost}，因果转化限额 +${HEAT_CONFIG.wishingWellLevelQuota[nextLevel]}，四项倍率 ×${HEAT_CONFIG.wishingWellLevelMultipliers[nextLevel]}`);
      addMonthLog(next, '功德堂', level === 0 ? '修建许愿池' : `许愿池升至 Lv${nextLevel}`, `香火 -${cost}`);
      break;
    }
```

### 2.6 `state.ts` — `migrate()`（CR-05 / CR-04）

**位置**：约第 455–462 行，`next.version = '2.25'` 之前插入：

```ts
  // v2.26 CR-05：旧布尔存档 → 等级；此后只读 level，布尔仅作兼容镜像
  const rawLevel = Number((next.flags as Record<string, unknown>).wishingWellLevel);
  const level = Number.isInteger(rawLevel) && rawLevel >= 0 && rawLevel <= 3
    ? rawLevel
    : (next.flags.wishingWellBuilt === true ? 1 : 0);
  (next.flags as Record<string, unknown>).wishingWellLevel = level;
  next.flags.wishingWellBuilt = level >= 1;
  // canBuildWishingWell 老存档保持原值（资格不丢）
  next.version = '2.26';
```

### 2.7 `contracts.ts` — `dispatch()` 天数（CR-02）

**位置**：约第 381–383 行。

```ts
  const base = route === 'short'
    ? randInt(method.daysShort[0], method.daysShort[1])
    : randInt(method.daysLong[0], method.daysLong[1]);
  // v2.26 CR-02：买家远近系数；批量运单取第一份契约势力（与 computeRate 口径一致）
  const factor = HEAT_CONFIG.factionDistance[first.faction] ?? 1;
  const days = Math.max(4, Math.round(base * factor));
```

需要在 `contracts.ts` 顶部导入 `HEAT_CONFIG`（检查现有 import，若已有则复用）。
`computeRate()` 不改（鬼市 -5% 成功率仍生效）。

> 校验：纸人远路 10 × 鬼市 1.2 = 12（日常最大）；雇佣远路 8 × 宗门 0.9 = 7.2 → 7；灵兽近路 4 × 宗门 0.9 = 3.6 → `max(4,4)` = 4。

### 2.8 封顶：`time.ts` / `journey.ts` / `events.ts`（CR-02）

1. `src/engine/time.ts` 第 43 行：`export const MAX_SHIPMENT_DAYS = 20;`
2. `src/engine/journey.ts` 第 42 行注释「10 天」→「20 天」；第 46 行文案 `'行程已达十日上限，延误未再叠加'` → `'行程已达二十日上限，延误未再叠加'`（`Math.min(..., MAX_SHIPMENT_DAYS)` 逻辑不变）。
3. `src/engine/events.ts`：顶部新增 `import { MAX_SHIPMENT_DAYS } from './time';`（该文件当前**未导入**，必须补），约第 126 行：

```ts
  if (effects.delay) {
    const s = state.shipments[0];
    if (s) {
      const before = s.totalDays;
      s.totalDays = Math.min(before + effects.delay, MAX_SHIPMENT_DAYS);
      msgs.push(`运单延误 ${s.totalDays - before} 天`);
    }
  }
```

> `ShipmentDock.tsx` 当前无「十日」字样，无需改；若巡检发现则一并替换为「二十日」。

### 2.9 `contracts.ts` — 抽出 `batchFactor` / `quantityCap`（CR-23 前置）

现状第 104 行 `batchFactor` 是 `makeContract()` 内的局部常量，第 48 行数量上限写在 `rollQuantity()` 内。抽成导出函数供 `market.ts` 复用，**数值一字不改**：

```ts
/** v2.26 CR-23：批量系数，预算侧与酬劳侧唯一来源 */
export function batchFactor(quantity: number): number {
  return quantity === 1 ? 1 : quantity === 2 ? 2 * 0.90 : 3 * 0.85;
}

/** v2.26 CR-23：月份数量上限，与 rollQuantity 同源 */
export function quantityCap(month: number): number {
  return Math.min(3, 1 + Math.floor((month - 1) / 3));
}
```

`rollQuantity()` 内改 `const maxQty = quantityCap(month);`，其余权重 `[40,35,25].slice(0,maxQty)` 不变；`makeContract()` 内改 `const batchFactorValue = batchFactor(quantity);`。

### 2.10 `contracts.ts` — 品质溢价与收益（CR-09）

第 282–291 行附近新增：

```ts
/** v2.26 CR-09：品质 5 +5%，品质 6 +10%；与词条溢价加法叠加 */
export function qualityPremiumRate(q: Quality): number {
  return q >= 6 ? 0.10 : q === 5 ? 0.05 : 0;
}

export function estimateReward(contract: Contract, product: Product | undefined): number {
  if (!product) return contract.rewardTainted;
  return contract.rewardTainted
    + Math.round(contract.rewardTainted * premiumRate(contract, product))
    + Math.round(contract.rewardTainted * qualityPremiumRate(product.quality));
}
```

> 算例：`180 + round(180×0.15) + round(180×0.10) = 180+27+18 = 225`。**禁用** `180×1.15×1.10`（会得 228）。
> `arrive()` 托管分支仍用 `ct.rewardTainted`（第 452 行），不接入品质溢价，不改。

### 2.11 `market.ts` — 预算改势力吞吐量（CR-23）

`buyerBudget()` 整段替换（第 11–15 行）：

```ts
export function buyerBudget(state: GameState, f: ContractFaction): number {
  const tpl = CONTRACTS_TEMPLATE[f];
  // topQuality 口径见 §八 A1：默认读显式配置，与已确认验收表 602/1040/1687 一致
  const topQ = CONTRACT_RULES.budgetTopQuality?.[f] ?? 4;
  const unit = tpl.basePrice * (1 + topQ * 0.1);
  const topOrder = Math.round(unit * batchFactor(3) * 1.05 * CONTRACT_RULES.loyalMultiplier);
  const slots = Math.min(5, quantityCap(state.month) + (state.marketRank - 1) * 0.5);
  const r = state.contacts[NPC_OF[f]] ?? 0;
  return Math.round(topOrder * slots * (1 + r / 100 + (r >= 40 ? 0.2 : 0)));
}
```

- `CONTRACT_RULES.budgetTopQuality = { sect: 5, guild: 4, ghost: 4 }` 写入 `contracts_template.json.rules`（**新增字段**，见 §八 A1）；
- `batchFactor(3)=2.55`、`1.05`=K 上限、`loyalMultiplier=1.5` 与 `makeContract()` 完全同源；
- `slots` 为 0.5 步长，可能出现 1.5/2.5 单，按公式直接乘后取整，**不向下取整**（需求算例 rank3/7月 = 4 单）。
- 算例校验（rank1/relation0）：1 单 602/1040/1687，2 单 1204/2080/3374，3 单 1806/3120/5061，5 单封顶 3010/5200/8435。
- `budgetBase` 保留在 JSON 中不再参与计算，旧断言若引用需同步改写。

### 2.12 `market.ts` — 次数超额渐进折扣（CR-10）

第 21–48 行 `settleReward()` 整段替换：

```ts
/** v2.26 CR-10：按"超出的单数"取档（绝对次数，不是 over/quota，见 §八 A4） */
export function quotaOverflowRateFor(over: number): { rate: number; hint?: string } {
  for (const tier of BALANCE.quotaOverflowByCount) {
    if (tier.maxOver === null || over <= tier.maxOver) return tier;
  }
  return { rate: 1 };
}

export function settleReward(
  state: GameState, c: Contract, reward: number, mode: 'hand' | 'trustee' = 'hand'
): { paid: number; lines: string[] } {
  const f = c.faction;
  const quota = Math.min(8, CONTRACT_RULES.quotaBase + state.marketRank - 1);
  const done = state.fulfilledQuota[f];
  state.fulfilledQuota[f] += 1;                 // 超额单也计数，不再 return
  const over = Math.max(0, done - quota + 1);   // 第 quota+1 单 over=1
  const qTier = over > 0 ? quotaOverflowRateFor(over) : null;
  const afterQuota = qTier ? Math.round(reward * qTier.rate) : reward;

  const budget = buyerBudget(state, f);
  const used = state.budgetUsed[f];
  const full = Math.max(0, Math.min(afterQuota, budget - used));
  const cut = afterQuota - full;
  const bTier = cut > 0 ? overflowRateFor(cut / budget) : null;
  const paid = full + (bTier ? Math.round(cut * bTier.rate) : 0);
  state.budgetUsed[f] += paid;

  const lines: string[] = [];
  if (mode === 'trustee') lines.push('托管交付按基础价结算');
  if (qTier) lines.push(`本月履约超额第 ${over} 单，按${Math.round(qTier.rate * 10)}折结算`);
  if (bTier) {
    lines.push(`${contractFactionName(f)}本月预算已尽，余款 ${cut} 按${Math.round(bTier.rate * 10)}折结算`);
    if (bTier.hint) lines.push(bTier.hint);
  }
  if (over >= 7) lines.push('阿墨：该开拓新客源了');
  return { paid, lines };
}
```

- 顺序固定：**先次数折扣、后预算折扣**；两个折扣可叠加，最低 0.8×0.5=0.4，不为 0。
- 超额单仍走功绩/关系/热度流程（调用方 `arrive()` 不 return）。
- `overflowRateFor()` 原函数不动，继续服务预算档。

### 2.13 `contracts.ts` — `arrive()` 两处修复（CR-24 / 复检 A2）

**(a) 托管不涨交情（CR-24）**：第 483 行改为

```ts
if (!shipment.trusteed) applyFaction(state, factionKeyOf(ct.faction), 5);
```

散修盟救场分支第 529 行同样改（否则托管单失败救场仍涨 +5，规则不一致）。第 480/541 行的逾期 `-5`、失败 `-5` **不动**。第 502 行明细文案按托管改：

```ts
`关系：${factionName(factionKeyOf(ct.faction))} ${overdue ? '逾期 -5' : (shipment.trusteed ? '托管不涨交情' : '+5')}`
```

**(b) 批量运单只结算首份（复检 A2，P0）**：现 `arrive()` 的 `for (const cid of ...)` 在成功分支第 506 行直接 `return`，**第二份及以后的契约从未结算**，需求 §2.4「已修」结论有误。改为收集后统一返回：

```ts
export function arrive(state: GameState, shipment: Shipment): FulfillResult {
  const results: FulfillResult[] = [];
  for (const cid of shipment.contractIds ?? [shipment.contractId]) {
    const ct = state.contracts.find(c => c.id === cid && c.status === 'accepted');
    if (!ct) continue;
    // ...原成功分支全部逻辑保留，把末尾 return {...} 改为 results.push({...})
  }
  if (results.length) {
    // 全部成功或部分成功：运单只移除一次（移到循环外）
    state.shipments = state.shipments.filter(s => s.id !== shipment.id);
    return {
      success: true,
      reward: results.reduce((a, r) => a + r.reward, 0),
      paid: results.reduce((a, r) => a + r.paid, 0),
      status: results.some(r => r.status === 'discount') ? 'discount' : 'success',
      detailLines: results.flatMap(r => r.detailLines),
      messages: results.flatMap(r => r.messages),
      triggeredAmbush: false, witnessed: results.some(r => r.witnessed)
    };
  }
  // 原失败分支整体保留（指第一份契约）；同样在 return 前移出 shipments
}
```

注意：
- `ct.status = 'done'` 与 `state.shipments.filter` 都在循环内，改成循环内只改状态、循环外统一移除；
- 散修盟救场分支只对 `shipment.contractId`（第一份）生效，批量时保持该口径，不改；
- 此修复会改变批量收益（原来只拿首份钱），**必须补 e2e 断言**：2 份契约同一运单抵达后 `paid` 为两者之和、两份 `status` 均为 `done`。

### 2.14 `contracts.ts` — 客户化榜文与残丹（CR-22 / CR-25）

第 67–137 行 `makeContract()`：

```ts
const eligible = CLIENTS.filter(c => c.faction === faction && state.stage >= c.unlockStage);
const client = eligible.length
  ? eligible[randInt(0, eligible.length - 1)] : CLIENTS.find(c => c.faction === faction && c.unlockStage <= 2)!;
const loyal = forceLoyal || state.contacts[NPC_OF[faction]] >= CONTRACT_RULES.loyalRank;
```

覆盖规则（**只覆盖下列字段**，其余沿用势力模板）：
- `minQuality`：`client.minQuality`，但奇方恒 3；熟客仍 `+1`（`Math.min(6, ...)`）；
- `dueMonth`：`state.month + randInt(client.dueRange[0], client.dueRange[1])`；
- `preferredEffects`：从 `client.preferredEffects` 抽（原从 `tpl.preferredEffects`），命中数与溢价规则不变；
- `karmaGain`：`client.karmaGain`（覆盖 ghost 模板的 15）；
- `allowResidue: client.allowResidue`、`allowOddOnly: client.allowOddOnly`、`clientId: client.id`；
- `title`：`client.titleTemplate.replace('{shortName}', client.shortName).replace('{productName}', getProductDef(product).name)`；
- 旧契约无 `clientId` 时展示回退 `tpl.title`，结算用 `NPC_OF[faction]` 兜底。

`allowOddOnly` 实现：仍在原 `tier = rng()` 判定后决定是否取奇方；若 `client.allowOddOnly` 且本次未命中奇方档，则强制 `product = ODD_RECIPES[randInt(...)]`、`isOdd=true`。**不修改 `productWeights.odd`，不扩大 ODD_RECIPES 池**，避免撞 v2.25 品种统计红线（见 §八 A6）。

`canFulfill()` 第 271 行替换：

```ts
export function canFulfill(contract: Contract, product: Product | undefined): boolean {
  if (!product || product.id !== contract.requiredProduct) return false;
  if (product.isResidue && !contract.allowResidue) return false;
  return product.quality >= contract.minQuality;
}
```

> 孙牙人 `minQuality:1` + `allowResidue:true`，残丹可交；其余客户残丹仍不可交。

### 2.15 `trusteeship.ts` — 产能/失误率/分成（CR-08）

`executeTrusteeship()` 第 137–146 行：

```ts
for (const t of [...s.trusteeship]) {
  const d = s.disciples.find(x => x.id === t.discipleId && x.hired);
  if (!d) continue;
  const rank = Number(d.rank ?? 1);
  const actions = Math.max(1, actionsForStage(s.stage) + (rank - 2)
    + (t.kind === 'purchase' && d.affinity === 'wood' ? 1 : 0));
  const failRate = clamp(BALANCE.trusteeship.failRateByRank[String(rank)] ?? 0.08, 0, 1);
  for (let i = 0; i < actions; i++) {
    if (rng() < failRate) { /* 原失误分支不变 */ continue; }
    // 原购买/开炉/递送分支不变，但累计分成计数：
  }
}
```

`syncTrusteeshipForStage()` 与 `monthlyFee()` 展示的是 baseFee，**不含分成**；分成在 `doAudit()` 计算（见 §2.16），UI 文案需注明「基础月费 + 产出分成」。

**采购分成的取数口径**（复检 A3）：`executeTrusteeship()` 当前采购分支直接 `s.inventory[target.id] += 1`，**不花香火、没有 `buyHerb()` 调用**，需求 §CR-08「取 buyHerb 实际香火支出」无对应实现。按下列口径落地（不改玩家可见经济）：
- 采购分成基数 = `成功采购次数 × 对应 HERBS[target.id].cost`，仅用于计算分成，**不从库存扣货也不另扣香火**（避免托管免费采购变成收费，改变 v2.25 经济）；
- 开炉分成基数 = `getProductDef(recipe.productId).baseValue ?? tpl.basePrice`，按成功成丹次数累加；
- 递送分成基数 = `settleReward()` 返回的 `paid`（运单抵达时才结算，属于跨月，记入 `nextMonthShare` 在下月初月费中收）。

`executeTrusteeship()` 返回类型扩为 `{ results: TrusteeResult[]; share: Record<TrusteeKind, number> }`，或新增 `state.flags.pendingTrusteeShare` 记录本月分成；**二选一，开发时固定一种**，避免两份状态漂移。

### 2.16 `state.ts` / `economy.ts` — 月费只扣一次（CR-08）

1. `economy.ts` 第 34–42 行：删除 `discipleSalary` 与 `totalFee` 中的该部分，保留信使 20/商队 30：

```ts
  const courierFee = state.courierHired ? 20 : 0;
  const caravanFee = state.beastCaravan ? 30 : 0;
  const totalFee = courierFee + caravanFee;
  state.resources.clean = Math.max(0, state.resources.clean - totalFee);
  details.push(`月费扣除 ${totalFee} 香火灵石（信使 ${courierFee} / 商队 ${caravanFee}；灵仆托管月费于月初另计）`);
```

2. `state.ts` 第 727 行 `totalMonthlyFee(state)` 改为 `totalMonthlyFee(state) + pendingShare(state)`，扣完置 0；`pendingShare` 来自 §2.15 的托管执行结果。
3. 现金流不足沿用第 732–737 行救济分支；若同月还有任职保证金缺口，**两条提示拼接到同一条 `pendingReliefAtAudit`**，不互相覆盖（见 §2.17）。

### 2.17 `office.ts` / `state.ts` — 保证金与弹劾（CR-12）

`office.ts` 新增：

```ts
export function checkImpeachment(s: GameState): string | null {
  if (!s.office?.role) return null;
  const def = getOfficeDef(s.office.role);
  if (!def || s.reputation >= def.minReputation) return null;
  const role = def.name;
  s.office = null;
  s.reputation -= 10;
  s.flags.officeImpeached = true;
  s.flags.impeachedUntilMonth = s.month + 3;
  for (const key of Object.keys(s.flags)) if (key.startsWith('officeTask_')) s.flags[key] = false;
  addMonthLog(s, '仙盟弹劾', role, `声望低于 ${def.minReputation}，免职、声望 -10、三月内不得复任`);
  return role;
}
```

`canEnterOffice()` 追加冷却：`if ((Number(s.flags.impeachedUntilMonth) || 0) > s.month) return false;`
`setOffice()` 不用改（它调 `canEnterOffice`）。**`phase` 保持 `office` 不变**，不自动进 ending（需求风险表口径）。

`state.ts` 月初扣费窗口（第 726 行附近）追加保证金：

```ts
if (state.office?.role) {
  const def = OFFICES.find(o => o.id === state.office!.role);
  const fee = def?.maintenanceFee ?? 0;
  // 与托管月费同一扣费窗口：先合并应付总额，再一次性判定余额
}
```

> 实现要点：把「托管 baseFee + 分成 + 任职保证金」合并成 `due` 一次扣，不足时 `pendingReliefAtAudit` 写明各项缺口之和；分别扣会导致第 2 项永远看到 0 余额。

### 2.18 `journey.ts` / `heat.ts` / `contracts.ts` — 漏洞修复（CR-11）

1. `journey.ts` 第 15 行：`chance += HEAT_CONFIG.journeyHeatBonus / 100`（读 `heatRules.json` 的 10，删 `journeyEvents.json.heatBonus`）。
2. `contracts.ts` `makeContract()` 选品权重：在主力/常规分支对每个候选品种乘 `seasonDemandWeight(state, productId)`，再归一化（权重只影响出现概率，不改酬劳）。
3. `heat.ts` `addHeat()`：对正 delta 乘 `seasonHeatMul(state)` 并 `Math.round`，仅在 `kind === 'heatGain'` 的季节生效；`delta=0` 不变。
4. #1 批量结算、#3 残丹不解锁图鉴按 §2.13 与现有实现补回归断言，不改代码路径。

### 2.19 `data.ts` / `state.ts` — 导出与迁移收口（CR-22 / CR-25）

`src/engine/data.ts`：新增 `import clientsJson from '../data/clients.json'`，导出

```ts
export const CLIENTS = clientsJson as Client[];
export const CONTACT_CLIENT: Record<ContractFaction, Client[]> = { /* 按 faction 分组 */ };
export function getClient(id: string | undefined): Client | undefined;
```

`state.ts` `migrate()` 在第 462 行 `next.version = '2.26'` 前追加：

```ts
  // v2.26 CR-22/25：新联系人与 npcStatus 补键（老档缺键不影响既有存档）
  const contactDefaults = {
    /* 原 4 键 + 新增 16 键，值取 CONTACTS_DEF 的 initial */
  };
  next.contacts = { ...contactDefaults, ...(next.contacts ?? {}) };
  next.npcStatus = { ...Object.fromEntries(Object.keys(contactDefaults).map(k => [k, []])), ...(next.npcStatus ?? {}) };
  // 老契约补可选字段（不写值，保留 undefined 走兜底）
  next.contracts = (next.contracts ?? []).map(c => ({ ...c, clientId: c.clientId, allowResidue: c.allowResidue }));
  if (typeof next.flags.impeachedUntilMonth !== 'number') next.flags.impeachedUntilMonth = 0;
```

> 注意 `migrate()` 原有的 `contactDefaults`（第 390–395 行）只覆盖 4 键，必须**同步扩为 20 键**；只改第 352 行的 contacts 兜底会漏掉 `npcStatus`。

### 2.20 `time.ts` / `journeyEvents.json` / `relief.json` — 活动耗时恒 1 天（CR-26）

**唯一改动点**：`src/engine/time.ts` 的 `costOf()`，两处随机改定值。

```ts
// 第 53–66 行，改后全文
    case 'CRAFT':
    case 'DO_MERIT':
    case 'PROMOTE_DISCIPLE':
    case 'DISPATCH':
    case 'SELL_DREGS':
    case 'SCAVENGE':
    case 'DO_LABOR':
    case 'PAWN_ASSET':
    case 'NAME_RECIPE':
    case 'SAMPLE_LOYAL':
      return 1;                              // v2.26 CR-26：原 randInt(1, 2)
    // v2.3 CR-02：一键配料只在确实执行自动购药时耗一次采购时间
    case 'APPLY_RECIPE':
      return action.autoBuy ? 1 : 0;          // v2.26 CR-26：原 randInt(1, 2)
```

改完后 `randInt` 在本文件不再被使用，**顺手删掉第 2 行 `import { randInt } from '../utils/rng';`**。当前 `tsconfig.json` 的 `noUnusedLocals` 为 `false`，不删也不会报错，但留着是死引用，后续容易误以为还有随机耗时。

`RESOLVE_EVENT` / `CLAIM_VISITOR` 已是 1、默认分支 0，均不动；`LEAVE_BOARD` / `LEAVE_HERB_SHOP` 走 `costOverride = 1`（`state.ts:1027/1039`），也不受影响。

**`src/data/journeyEvents.json`**：

```json
{ "id": "detour", "label": "绕路（多耗 1 天）", "effects": { "days": 1 } }
```

同一文件里 `ev_check` 的「出示路引（耗 1 天）」本来就是 1，不动。

**`src/data/relief.json`**：`"days": [1, 2]` → `"days": [1, 1]`（`labor` 段）。该字段当前无读取方，属防御性对齐；**不要顺手把它接进 `DO_LABOR` 的耗时**，否则会和 `costOf()` 形成双份天数来源。

**不改**：`REST_DAYS`（`restForDays()` 仍 `Math.min(10, Math.max(1, days))`）、运单在途 `totalDays`、`MAX_SHIPMENT_DAYS`（CR-02 改 20）。

---

### 2.21 `contracts.ts` + `state.ts` — 接单上限随身份放开（CR-27）

**现状（`state.ts` 的 `ACCEPT_CONTRACT`，约第 1002 行）**：

```ts
case 'ACCEPT_CONTRACT': {
  const acceptedCount = next.contracts.filter(c => c.status === 'accepted').length;
  if (acceptedCount >= 3) return state;      // ← 硬编码，且把在途也数进去了
  ...
}
```

`DISPATCH` 发货后契约状态**仍是 `accepted`**（在途靠 `shipments` 判定），所以 3 个名额里只要有单在路上就一直被占——后期远路 8~12 天，三条全在路上时玩家一单都接不了。

**一、在 `contracts.ts` 新增导出**（放在 `canAccept()` 附近，`isContractInTransit` 已在此文件）：

```ts
/** CR-27：同时可持有的「待发货」契约数。坊市身份 1→3 / 2→4 / 3→5 / 4+→6，封顶 6 */
export function acceptedLimit(state: GameState): number {
  return Math.min(6, 2 + state.marketRank);
}

/** CR-27：在册总数（含在途）上限，防无限囤单 */
export function heldLimit(state: GameState): number {
  return acceptedLimit(state) + 3;
}
```

**二、`state.ts` 的 `ACCEPT_CONTRACT` 改判定**：

```ts
case 'ACCEPT_CONTRACT': {
  const pending = next.contracts.filter(
    c => c.status === 'accepted' && !isContractInTransit(next, c.id)).length;
  const held = next.contracts.filter(c => c.status === 'accepted').length;
  if (pending >= acceptedLimit(next) || held >= heldLimit(next)) return state;
  ...
}
```

`state.ts` 顶部已 import 了 `contracts.ts` 的一批函数，把 `acceptedLimit` / `heldLimit` / `isContractInTransit` 一并加进去（`isContractInTransit` 可能已在，别重复导入）。

**三、`refillContracts` 不动**：它内部的 `acceptedCount < 2` 只控制"补货频率"，与持有上限无关，改了会让榜文墙刷新变快，属另一个变量。

**数值（rank1→5）**：待发 3/4/5/6/6，在册 6/7/8/9/9。`quota`（5~8 单/月）不变，所以单月收益天花板不变，只是"能不能同时铺开"变了。

**边界**：`marketRank` 若被 DebugPanel 改成 99，`Math.min(6, ...)` 仍返回 6，不会爆；若为 0 或负数，返回 2（`Math.max` 未加，因正常流程 rank≥1，如需保险可写 `Math.max(1, Math.min(6, 2 + rank))`）。

---

## 三、UI 层改动

### 3.1 `src/components/MeritHall.tsx`

**当前问题**：第 16–18 行本地 `wellBoostIds` / `boostOf` 是引擎规则的副本，且硬编码「许愿池×2」标签；第 76–87 行只有「已修建/修建」两态文案。

改动：

1. 导入改为：

```ts
import { convertQuota, getWellLevel, totalMultiplier } from '../engine/state';
```

2. 删除本地 `wellBoostIds`、`wellBuilt`、`boostOf`，替换为：

```ts
  const level = getWellLevel(state);
  const wellMul = HEAT_CONFIG.wishingWellLevelMultipliers[level] ?? 1;
  const rankPct = Math.round((state.marketRank - 1) * HEAT_CONFIG.meritRankBonusPerRank * 100);
  const repPct = Math.round(Math.floor(Math.max(0, state.reputation) / 50) * HEAT_CONFIG.meritReputationBonusPer50 * 100);
  const cost = HEAT_CONFIG.wishingWellLevelCosts[level + 1] ?? 0;
  const canUpgrade = level < 3 && !!state.flags.canBuildWishingWell && state.resources.clean >= cost;
```

3. 每项卡片（第 42–48 行）改用引擎函数，**与 `applyMerit()` 完全一致**：

```ts
          const mul = totalMultiplier(state, a.id);
          const taintedCost = Math.round(a.taintedCost * mul);
          let rawClean = a.cleanGain * mul;
          if (a.id === 'merit_demon' && state.factions.magic >= 70) rawClean *= 1.2;
          const cleanGain = Math.round(rawClean);
```

标签（第 54 行）：`mul > 1 && <span className="warn-text">许愿池Lv{level} ×{Number(mul.toFixed(2))}</span>`

4. 顶部说明文案（`level >= 1` 时）：

```
许愿池 Lv{N} · 因果转化 +{HEAT_CONFIG.wishingWellLevelQuota[level]} · 四项 ×{wellMul}
坊市身份 +{rankPct}% / 声望 +{repPct}%，合计 ×{Number((wellMul*(1+rankPct/100+repPct/100)).toFixed(2))}
```

5. 许愿池卡片（第 70–91 行）改写：

- 显示条件：`level >= 1 || state.flags.canBuildWishingWell`；
- 标题：`许愿池 Lv{level}`；
- Lv0 未修说明：「累计 2 个月因果转化额达当月限额 **70%**，可花 {cost} 香火修建；限额 +500，四项 ×2。」；
- Lv1/Lv2 说明：「累计 2 个月达标可升级：花费 **{cost}** 香火 → Lv{level+1}，限额 +{quota[level+1]}、四项 ×{mul[level+1]}」；
- Lv3：「已满级：限额 +1500、四项 ×6」；
- 按钮文案：`Lv0 修建（300 香火）` / `Lv1 升至 Lv2（500 香火）` / `Lv2 升至 Lv3（700 香火）` / `Lv3 已满级`；
- disabled：`!canUpgrade`（Lv3 时 cost 为 undefined，已由 `level < 3` 短路）；
- 保留 `data-testid="wishing-well-card"` 与 `data-testid="build-wishing-well"` 供巡检使用。

6. 升级成功 toast / 月度记录已由 reducer 的 `log` + `addMonthLog` 产出，UI 无需另写。

### 3.2 `src/components/NewModals.tsx`

**位置**：约第 241–245 行 `methods` 与约第 271 行渲染。

1. 导入 `getShipmentMethod`（若未导入）：`import { getShipmentMethod } from '../engine/data';`
2. 替换硬编码天数为 JSON 同源生成：

```ts
  const methods = [
    { id: 'paper' as const, name: '纸人信使', rate: 80, cost: '免费', batch: 1 },
    { id: 'hire' as const, name: '雇佣信使', rate: 95, cost: '月费 20', batch: 1 },
    { id: 'beast' as const, name: '灵兽商队', rate: 98, cost: '每次 15', batch: 3 }
  ].map(m => {
    const d = getShipmentMethod(m.id);
    const short = d.daysShort[0] === d.daysShort[1] ? `${d.daysShort[0]}` : `${d.daysShort[0]}–${d.daysShort[1]}`;
    const long = d.daysLong[0] === d.daysLong[1] ? `${d.daysLong[0]}` : `${d.daysLong[0]}–${d.daysLong[1]}`;
    return { ...m, days: `近 ${short} / 远 ${long}` };
  });
```

3. 在「路线」按钮组之后追加提示：

```tsx
        <p className="muted" style={{ marginTop: 8 }}>
          买家远近会影响实际天数：宗门 ×0.9 / 商会 ×1.0 / 鬼市 ×1.2（近路最低 4 天，意外延误最高 20 天）
        </p>
```

> 文案从 `HEAT_CONFIG.factionDistance` 生成亦可，但至少必须与 JSON 数值一致；巡检会比对。

### 3.3 `ContractBoard.tsx` — 具名榜文 + 三行收益（CR-09 / CR-22）

1. 卡片标题第 72–74 行改用 `c.title`（`makeContract()` 已生成具名标题），旧契约无 `clientId` 时 `tpl.title` 原样显示；
2. 在每张卡片的 `meta` 后、`actions` 前插入三行（用一个小组件 `YieldCompare`，数据全部来自引擎）：

```tsx
const base = c.rewardTainted;
const hand = estimateReward(c, { ...productStub, quality: 6 });
const trustee = base; // 托管走基础价、品质固定 3
// productStub：取 c.preferredEffects 构造虚拟体，确保词条命中上限展示
```

文案固定为：

```
基础酬劳：{base}
托管交付：{base}（无溢价，不涨交情）
亲手交付：{base} + 词条溢价 {hand-base-品质部分} + 品质溢价 {品质部分} = {hand}（涨交情）
```

- 拆出「词条部分 / 品质部分」时直接调用 `Math.round(base*premiumRate(...))` 与 `Math.round(base*qualityPremiumRate(6))`，与 §2.10 同源；
- 若命中词条数为 0，显示 `+ 词条溢价 0`，保持三行结构稳定，便于巡检；
- 末尾加「托管交付不涨交情，亲手交付才涨交情」。

### 3.4 `InventoryPanel.tsx` / `CourierPage.tsx` — 发货处提示（CR-24）

在发货按钮附近加一行 `托管交付按基础价结算，不涨交情`，与 `s.trusteed` 标记无关（提示是规则说明，不是当前单状态）。已有 `s.trusteed` 标签保留。

### 3.5 `GlobalInfoBar.tsx` — 资源弹跳（CR-14）

第 40–46 行资源条改造：

```tsx
const RES_KEYS = ['tainted', 'clean', 'merit', 'karma'] as const;
const prev = useRef<Record<string, number>>({ ...state.resources });
const [pulses, setPulses] = useState<{ key: string; delta: number; id: number }[]>([]);
useEffect(() => {
  const next: typeof pulses = [];
  for (const k of RES_KEYS) {
    const d = state.resources[k] - (prev.current[k] ?? state.resources[k]);
    if (d !== 0) next.push({ key: k, delta: d, id: Date.now() + Math.random() });
  }
  prev.current = { ...state.resources };
  if (next.length && animOn()) setPulses(p => [...p, ...next]);
  const timer = window.setTimeout(() => setPulses(p => p.filter(x => !next.some(n => n.id === x.id))), 700);
  return () => window.clearTimeout(timer);
}, [state.resources]);
```

- `animOn()` 读 `localStorage.getItem('sanxiu_anim') !== 'off'`（与 §3.13 同一工具函数，建议抽到 `src/engine/prefs.ts`）；
- 每个 `<span className="res">` 上挂 `res-changed res-up|res-down`；飘字 `<span className="res-float" aria-hidden="true">+N/−N</span>`；
- 业障增加额外挂 `karma-shake`，飘字用暗红色；
- **只读**：组件内不得出现 `dispatch`，selfcheck 会做源码级断言。

### 3.6 `AlchemyTable.tsx` — 投料飞入 / 炉火（CR-07 / CR-15）

1. `addHerb()` 第 47 行：调用 `onAdd` 前读取被点药材节点的 `getBoundingClientRect()` 与炉口节点（给 `bg_alchemy.png` 容器加 `ref`/`data-testid="alchemy-furnace"`），写入局部 state `flying: {name,id}`，CSS 用 `offset-path` 或 transform transition 约 400ms 后清除；
2. 炉火层：在 `bg_alchemy.png` 上叠 `<i className={`flame flame-${taste}`} />`，`taste` 由 `tasting.some(l => l.includes('相冲')) ? 'clash' : tasting.length > 1 ? 'harmony' : 'normal'` 得出；**只读 `tastingLines()` 结果，不改判定**；
3. 高度的 CSS 变量由 `state.brew.heat` 映射 `low/medium/high` 三档（仅样式，禁止接 `heatEstimateText()` 或成丹率）；
4. 相冲气泡：在 `tasting-lines` 下方，当存在「相冲」时渲染 `ASSISTANT.oddQuip` 之外的字段 `assistant.json.clashQuip`（新增），文案仅展示；`tasting` 无相冲时不渲染。

### 3.7 `AlchemyResultModal.tsx` — 开炉分级（CR-07 / CR-15）

第 16–25 行按品质挂 class：

```tsx
const revealClass = !p ? 'reveal-fail' : p.quality <= 2 ? 'reveal-low'
  : p.quality <= 4 ? 'reveal-mid' : p.quality === 5 ? 'reveal-gold' : 'reveal-peerless';
```

- `reveal-flash` 保留（品质 ≥5 才挂），`peerless` 保留；品质 6 加 `screen-shake`（受 §3.13 开关控制，且 `prefers-reduced-motion` 下关闭）；
- 短评直接复用 `result.revealNarration`（`alchemy.ts` 第 143 行已有品质 1~6 文案），**不重复造文案**；需要扩写时只改 JSON/该函数文案，不动数值；
- 残丹/失败已有 `warn-text` 分支，补 `reveal-fail` 灰烟淡入即可。

### 3.8 `AssistantBoy.tsx` — 表情与打字机（CR-17 / CR-25）

1. `BoyAvatar()` 增加 `mood` 参数，在头像容器叠 emoji 角标（不新增生图）：

```ts
const mood = state.shipments.some(s => s.pendingEvent) || state.debt || state.resources.clean < 30
  ? 'urgent' : topic === 'chat' ? 'tease'
  : state.contracts.some(c => c.status === 'accepted' && readyOf(c)) ? 'happy' : 'calm';
```

2. 打字机：对 `lines` 的最后一行做逐字渲染（20–35ms），播完恢复全文；`<p className="assistant-line" data-fulltext={line}>` **从第一帧就写完整文本属性**，`scripts/ui-audit.mjs` 读该属性（CR-17 巡检兼容）；
3. 紧急态头像挂 `assistant-shake`、气泡挂 `assistant-urgent`（红框）；闲聊挂 `assistant-tilt`；
4. 新增买家播报：在 `idleTip` 的优先级链末尾追加「新客户解锁 / 预算随身份上扬 / 孙牙人收残丹」三条（文案入 `assistant.json`），不改既有优先级顺序。

### 3.9 `WorkshopView.tsx` — 区域增强（CR-18）

第 54–71 行每个灵仆卡加区域标签：`purchase→药圃`、`brew→丹炉区`、`deliver→货架/驿传阵`（现有 `POINT` 常量直接复用并补中文标签）；账房区补阿墨算盘 emoji + `+N 香火`（取 `state.resources.clean` 的月内增量，用与 §3.5 相同的 diff ref，**不另算收益**）；灵田飘字由 `+1 灵草` 改为 `+N <药材名>`，`N/药材名` 从 `executeTrusteeship` 结果传入（见 §2.15）。

### 3.10 `CourierPage.tsx` / `ShipmentDock.tsx` / `NewModals.tsx` — 运单增强（CR-16）

1. `CourierPage.tsx` 每张运单卡内加简版路线图：`起点🏠 —— 🏯终点`，终点图标按 `ct.faction` 取 `FACTION_DOCK_BG` 对应的势力名；运单图标 `left: ${pct}%`，`transition: left 3.5s linear`，`pct` 仍取 `shipmentProgress(s)`；
2. `s.pendingEvent` 时挂 `dock-walker-paused`（`animation-play-state: paused` 且 `transition: none`），复用现有 `dock-alert` 闪烁；
3. 抵达飘字：`App.tsx` 在 `RESOLVE_ARRIVAL` 后把 `FulfillResult` 存入局部 state `lastArrival`（**不写存档**），传给 `ArrivalModal` 与 `ShipmentDock` 的 `arrivalFlash` prop，飘 `因果 +{paid}`；数值只允许来自 `FulfillResult.paid`；
4. `ArrivalModal` 明细文字保留不删。

### 3.11 `EventModal.tsx` — 场景图标（CR-19）

1. 新建 `src/engine/eventVisuals.ts`：

```ts
export function eventVisualOf(id: string, title: string): { icon: string; color: string } {
  if (/天衡|稽查|税|查账/.test(title)) return { icon: '🎩', color: 'blue' };
  if (/匪|劫|盗/.test(title)) return { icon: '🗡', color: 'red' };
  if (/鬼市|魔门/.test(title)) return { icon: '🎭', color: 'purple' };
  if (/访客|商队|盟/.test(title)) return { icon: '🤝', color: 'green' };
  return { icon: '📜', color: 'neutral' };
}
export function optionIconOf(label: string): string { /* 文书📜 / 香火💰 / 刀🗡 / 其余• */ }
```

`events.json` **16 条全量**映射到非空值；途中事件 `journeyEvents.json.events` 实为 **3 条**（见 §八 A4），复用同一函数并断言非空。

2. `EventModal` 标题上方渲染场景图标 + 色块，选项按钮前缀 `optionIconOf(o.label)`；
3. 点击后先展示结果动画（成功 `result-good` 绿√ / 失败 `result-bad` 红×）约 500ms 再 `onResolve`，`ev.text` 与选项文案一字不改；
4. 判定依据：优先用 `applyEventEffects()` 返回 `messages` 中是否含「损失/失败/-」类负向词；**不得改 effects**（见 §八 A6 建议改为显式结果字段）。

### 3.12 `AuditModal.tsx` — 月末场景与折叠（CR-20）

1. 评分徽章上方插入四区场景条（灵田 🌾 / 丹炉 🔥 / 货架 📦 / 账房 🧮），各自 `animation-delay: 0/0.5/1/1.5s`，飘字取「本月托管结果汇总 + §3.5 的资源 diff」，不另算；
2. 阿墨总结取 `ASSISTANT.auditSummary`（新增），纯展示；
3. 原「考评分明细 / 本月流水 / 本月纪事」三段包进 `<details data-testid="audit-details">`，默认收起，`<summary>展开账期明细</summary>`；提供「跳过动画」按钮直接展开并结束动画；
4. 巡检读取方式：`textContent` 可读隐藏文本，或巡检先点展开（§4.8）；**不要改用 `display:none` 后依赖 `innerText`**。

### 3.13 `SettingsPage.tsx` + CSS — 统一开关（CR-21）

1. 「坊内动画」标题改「界面动效」，说明文案改为「资源弹跳 / 开炉光效 / 运单移动 / 阿墨表情 / 坊内视图 / 事件图标 / 月末场景」；
2. 各组件统一读 `sanxiu_anim`（建议抽 `animOn()` 工具，与 §3.5 共用）；关闭时只跳过动画 class，文本与按钮完全保留；
3. `global.css` 复用现有 `spriteWalk`/`floatUp`/`revealGlow`/`dockBob`/`dockPulse`/`dockFlashIn`/`dockDash`/`frameShine`；新增 `res-changed`/`res-float`/`flame-*`/`reveal-*`/`dock-walker-paused`/`result-good`/`result-bad`；
4. `@media (max-width:900px)` 与 `@media (prefers-reduced-motion: reduce)` 内把这些动效降级为 `animation:none; transition:none`。

> **深底浅字坑位**：新增深底标签（如 `reveal-gold` 的说明）需 `text-shadow:none` 且字重 500；不要改浅底正文与标题字重。`black-market-badge` 在顶栏已有高特异性覆盖，新增顶栏元素若同时带 `.res` 要另写 `.gib-topbar .res.xxx` 夺回字色。

### 3.14 `ContractBoard.tsx` — 接单上限同源与提示（CR-27）

**现状（第 25、31、91 行）**：

```tsx
const acceptedCount = state.contracts.filter(c => c.status === 'accepted').length;   // 25
<span className="muted">本月契约刷新 · 持有上限 3（当前 {acceptedCount}/3）</span>      // 31
disabled={acceptedCount >= 3 || !canAccept(state, c)}                                 // 91
```

三处字面量 `3` 全部删掉，改读引擎函数：

```tsx
import { canAccept, acceptedLimit, heldLimit, isContractInTransit } from '../engine/contracts';

const pending = state.contracts.filter(
  c => c.status === 'accepted' && !isContractInTransit(state, c.id));
const held = state.contracts.filter(c => c.status === 'accepted');
const inTransit = held.length - pending.length;
const limit = acceptedLimit(state);
const full = pending.length >= limit;
const hardFull = held.length >= heldLimit(state);
```

**顶部文案**（替换第 31 行）：

```tsx
<span className="muted">
  本月契约刷新 · 待发 {pending.length}/{limit} · 在途 {inTransit} · 在册 {held.length}/{heldLimit(state)}
</span>
```

**按钮**（替换第 89–95 行）：

```tsx
<button
  className="small"
  disabled={full || hardFull || !canAccept(state, c)}
  onClick={() => onAccept(c.id)}
>
  {!canAccept(state, c)
    ? `需坊市身份 ${c.requiredRank}${c.faction === 'ghost' ? ' 或魔门≥40' : ''}`
    : hardFull ? '在途过多'
    : full ? '待发已满'
    : '接令'}
</button>
```

> 文案顺序不能反：`canAccept` 为假时优先说明身份不足，否则玩家会以为是被上限挡住。`待发已满` 与 `在途过多` 要能区分——前者是"去发货就能再接"，后者是"等货到"。这两句是本条需求的**可读性核心**，别合并成一句"名额已满"。
>
> 巡检断言会检查榜文墙上**不再出现「上限 3」**，且出现「待发 0/3」这类动态文案，所以别把数字写进 `title` 或注释以外的静态字符串。

---

### 3.15 图标接线：6 个组件 + CSS（CR-28）

**总原则**：所有图标走 `AssetImage` + `assetNames.ts` 的映射函数，**组件里不出现 `ui_*.png` 字样**。

#### (a) `GlobalInfoBar.tsx` — 顶栏四资源 + 天时

改前（第 3 行资源条与第 1 行天时）：

```tsx
<span>第 {state.day}/30 天</span>
<span>{weather}</span>
...
<span className="res" title={lore.tooltips.tainted}><i className="res-icon tainted" /> 因果 <b>{state.resources.tainted}</b></span>
<span className="res" title={lore.tooltips.clean}><i className="res-icon clean" /> 香火 <b>{state.resources.clean}</b></span>
<span className="res"><i className="res-icon merit" /> 功德 <b>{state.resources.merit}</b></span>
<span className="res"><i className="res-icon karma" /> 业障 <b>{state.resources.karma}</b></span>
```

改后：

```tsx
import { AssetImage } from './AssetImage';
import { resIconName, weatherIconName } from '../engine/assetNames';
...
<span className="gib-weather">
  <AssetImage name={weatherIconName(state.month)} className="weather-icon" alt="" />
  {weather}
</span>
...
<span className="res" title={lore.tooltips.tainted}>
  <AssetImage name={resIconName('tainted')} className="res-icon" alt="" /> 因果 <b>{state.resources.tainted}</b>
</span>
<span className="res" title={lore.tooltips.clean}>
  <AssetImage name={resIconName('clean')} className="res-icon" alt="" /> 香火 <b>{state.resources.clean}</b>
</span>
<span className="res">
  <AssetImage name={resIconName('merit')} className="res-icon" alt="" /> 功德 <b>{state.resources.merit}</b>
</span>
<span className="res">
  <AssetImage name={resIconName('karma')} className="res-icon" alt="" /> 业障 <b>{state.resources.karma}</b>
</span>
```

> 旧的四行 `.res-icon.tainted/.clean/.merit/.karma` 是**同一元素既当底圆又当图标**，换成 `<img>` 后这些类名全部作废，CSS 里要一并删掉（见 (f)）。`alt=""` 是故意的：图标纯装饰，旁边已有文字，给 alt 会让读屏念两遍。

#### (b) `NavRail.tsx` — 左侧 18 项加图标

改前：每个按钮只有 `{l.label}`。

改后（**整份替换**，注意 `herbShop` → `ui_nav_garden` 的键名差异）：

```tsx
import { AssetImage } from './AssetImage';
import { navIconName } from '../engine/assetNames';

interface Props {
  page: string;
  hubTab: string;
  shipmentCount: number;
  onNavigate: (page: string) => void;
  onHubTab: (tab: string) => void;
}

const HUB_TABS = [
  { id: 'customer', label: '客卷' },
  { id: 'goods', label: '货卷' },
  { id: 'karma', label: '因果卷' },
  { id: 'alchemy', label: '丹卷' }
];
const INNER_LINKS: { page: string; label: string }[] = [
  { page: 'codex', label: '丹方录' },
  { page: 'herbShop', label: '药材园' },
  { page: 'disciples', label: '灵仆' },
  { page: 'merit', label: '功德堂' },
];
const LINKS: { page: string; label: string; count?: boolean }[] = [
  { page: 'contract', label: '榜文墙' },
  { page: 'market', label: '坊市 · 救急' },
  { page: 'courier', label: '驿传', count: true },
  { page: 'contacts', label: '人脉' },
  { page: 'visitor', label: '访客订单' },
  { page: 'reputation', label: '声望榜' },
  { page: 'relief', label: '破产救济' },
  { page: 'settings', label: '设置' }
];

/** v2.26 CR-28：图标缺映射时不占位、不报错，回退成纯文字项 */
function NavIcon({ page }: { page: string }) {
  const name = navIconName(page);
  return name ? <AssetImage name={name} className="nav-icon" alt="" /> : null;
}

export function NavRail({ page, hubTab, shipmentCount, onNavigate, onHubTab }: Props) {
  return (
    <nav className="nav-rail" data-testid="nav-rail" aria-label="左侧菜单">
      <div className="nav-group" data-testid="nav-group-xuanpu">
        <button
          className={`${page === 'hub' ? 'small nav-group-title nav-group-title-active' : 'ghost small nav-group-title'} nav-item`}
          onClick={() => onNavigate('hub')}>
          <NavIcon page="hub" /><span>玄圃玉小世界</span>
        </button>
        <div className="tabs" style={{ flexDirection: 'column', margin: 0 }}>
          {HUB_TABS.map(t => (
            <button key={t.id}
              className={`${page === 'hub' && hubTab === t.id ? 'active' : 'ghost'} small nav-item`}
              onClick={() => { onNavigate('hub'); onHubTab(t.id); }}>
              <NavIcon page={t.id} /><span>{t.label}</span>
            </button>
          ))}
        </div>
        {INNER_LINKS.map(l => (
          <button key={l.page}
            className={`${page === l.page ? 'active' : 'ghost'} small nav-item`}
            onClick={() => onNavigate(l.page)}>
            <NavIcon page={l.page} /><span>{l.label}</span>
          </button>
        ))}
      </div>
      <div className="divider" />
      {LINKS.map(l => (
        <button key={l.page}
          className={`${page === l.page ? 'active' : 'ghost'} small nav-item`}
          onClick={() => onNavigate(l.page)}>
          <NavIcon page={l.page} />
          <span>{l.label}{l.count ? `（在途 ${shipmentCount}）` : ''}</span>
        </button>
      ))}
      <button className="ghost small nav-item" disabled title="满 30 天自动结算">
        <NavIcon page="month" /><span>月末账期（自动）</span>
      </button>
    </nav>
  );
}
```

> 两个坑：① `page` 是 `string` 而非联合类型，`navIconName` 返回空串时**必须判空**，否则会渲染一个 `src` 为目录路径的破图；② `nav-group-title` 原本是纯文本按钮，加 flex 后要确认虚线底边与 `padding-bottom:5px` 没被压扁——它同时带 `.nav-item`，两条规则优先级相同，靠书写顺序让 `padding` 生效（见 (f)）。

#### (c) `AccountRoom.tsx` — 丹卷页天时（第 141 行）

改前：`当前天时：<b>{weather}</b>（{weatherHint}，影响开炉成丹率）。`

改后：

```tsx
当前天时：<AssetImage name={weatherIconName(state.month)} className="weather-icon inline" alt="" />
<b>{weather}</b>（{weatherHint}，影响开炉成丹率）。
```

#### (d) `AlchemyTable.tsx` — 丹房天时（第 40~45 行，字符串改 JSX）

改前是模板字符串拼 `weatherTag`，三目里塞文案。改后把图标提到 JSX：

```tsx
<div className="alchemy-weather">
  <AssetImage name={weatherIconName(state.month)} className="weather-icon inline" alt="" />
  丹房 · {weather}
  （{tempMod > 0 ? '炉温 +10%，成丹率 +5%' : tempMod < 0 ? '炉温 -10%，成丹率 -5%' : '炉温持平'}）
</div>
```

> 原来的 `weatherTag` 常量若只此一处使用，**删掉它**，否则 tsc 报未使用（`noUnusedLocals` 开启）。

#### (e) 品阶标签三处（`AccountRoom.tsx:94`、`AlchemyResultModal.tsx:32`、`InventoryPanel.tsx:59`）

三处结构一致，改法一致：

```tsx
<span className={`tag q${p.quality} ${p.quality === 6 ? 'peerless' : ''}`} style={{ marginLeft: 6 }}>
  <AssetImage name={qualityIconName(p.quality)} className="tag-icon" alt="" />
  {qualityName(p.quality)}
</span>
```

`AlchemyResultModal` 那处还带 `{p.quality === 6 ? ' · 绝世罕有' : ''}`，保持在 `qualityIconName` 之后、同一文本节点里。

> 三处都要补 import `qualityIconName` 与 `AssetImage`（`AlchemyResultModal` 已引 `ProductIcon`，但也需要 `AssetImage`）。

#### (f) `src/styles/global.css` — 整段替换 `.res-icon`

改前（第 141~148 行）：

```css
.res-icon {
  width: 16px; height: 16px; border-radius: 50%; display: inline-block;
  background: var(--teal);
}
.res-icon.tainted { background: #7a4b6b; }
.res-icon.clean { background: var(--teal); }
.res-icon.merit { background: var(--gold); }
.res-icon.karma { background: var(--red); }
```

改后（**五条全部删掉，只留这一条**）：

```css
/* v2.26 CR-28：资源图标由 16px CSS 圆点改为 26px 精细图。
   必须整段替换——若只改 width/height，残留的 border-radius 与 background
   会让每张图标外面套一个彩色圆底，出现「双底」。 */
.res-icon {
  width: 26px; height: 26px;
  border-radius: 0; background: none;
  object-fit: contain; vertical-align: -7px;
}

/* 顶栏天时：26px；行内天时（丹卷/丹房）：22px */
.weather-icon { width: 26px; height: 26px; object-fit: contain; vertical-align: -7px; margin-right: 4px; }
.weather-icon.inline { width: 22px; height: 22px; vertical-align: -5px; margin: 0 3px 0 1px; }
.gib-weather { display: inline-flex; align-items: center; gap: 4px; }

/* 品阶标签内图标 */
.tag-icon { width: 22px; height: 22px; object-fit: contain; vertical-align: -6px; margin-right: 3px; }

/* 左侧导航：图标定宽不压缩，文字单行省略 */
.nav-icon { width: 24px; height: 24px; object-fit: contain; flex: 0 0 24px; }
.nav-rail .nav-item { display: flex; align-items: center; gap: 6px; white-space: nowrap; text-align: left; }
.nav-rail .nav-item > span { overflow: hidden; text-overflow: ellipsis; }
/* 窄屏（≤900px）导航转横排时收起图标，避免一行塞不下 */
@media (max-width: 900px) {
  .nav-icon { display: none; }
  .nav-rail .nav-item { gap: 0; }
}
```

> 顶栏若被 26px 撑高、四行挤压，**只把 `.res-icon` 与 `.weather-icon` 降到 24px，不要重生成图**——源图 128px，24/26 都是降采样，画质无差别。
>
> `.nav-group-title` 同时命中 `.nav-item`，两条规则的 `gap` 与 `padding` 会叠加；若标题行显得偏矮，给 `.nav-group-title { padding-bottom: 5px; }` 后面补一条 `.nav-rail .nav-group-title.nav-item { padding-bottom: 6px; }` 即可，不要动 `.nav-item` 通用规则。

---

## 四、测试脚本改动

### 4.1 `scripts/selfcheck.mjs`

0. **先扩充 esbuild 导出块**（约第 47 行，否则新断言拿不到函数）：把该行
   `export { reducer, convertQuota, SLOT_COUNT, ... } from './src/engine/state.ts';`
   改为
   `export { reducer, convertQuota, getWellLevel, totalMultiplier, SLOT_COUNT, ... } from './src/engine/state.ts';`
   （`getWellLevel` / `totalMultiplier` 由 §2.1 / §2.2 在 `state.ts` 新增导出）。
1. 版本断言全部 `2.25` → `2.26`（约第 295、1005、1463–1466、1564 行）。
2. 改写约第 1578–1600 行 v2.21 许愿池段：旧断言 `wishingWellBuilt=true` 后额度 +500 仍成立（Lv1），但新增：
   - `wishingWellLevelQuota` = `[0,500,1000,1500]`、`wishingWellLevelMultipliers` = `[1,2,4,6]`、`wishingWellLevelCosts` = `[0,300,500,700]`；
   - `convertQuota` 对 rank1/2/3/4 = +0/+200/+400/+600；声望 0/50/100 = +0/+250/+500；声望 -10 按 0；功德 150 → +30；
   - Lv0/1/2/3 额度分别 +0/+500/+1000/+1500；
   - `totalMultiplier`：Lv0/rank4/声望100 = 1；Lv1/rank1/声望0 = 2；Lv2/rank2/声望50 = 4.8；Lv2/rank3/声望100 = 5.6；Lv3/rank4/声望200 = 10.2；施粥棚 Lv1 = 2、诵经悔过/礼忏大典恒 1；
   - `DO_MERIT`：Lv0 修灵桥 80→64；Lv1 修灵桥 160→128；Lv1 施粥棚 100→80；Lv3/rank4/声望100 施粥棚 450→360、修灵桥 720→576；魔门 Lv3/rank4/声望100/魔门≥70 → 因果 900、香火 972、业障 +25；
   - `BUILD_WISHING_WELL`：费用 300/500/700、香火不足不扣款、Lv3 不可再升；升级后 `highConvertStreak=0` 且 `canBuildWishingWell=false`；
   - `RUN_AUDIT` 累计判定：达标→未达标→达标也置 `canBuildWishingWell=true`（未达标不清零），门槛 = `ceil(convertQuota × 0.7)`；
   - migrate：旧档 `wishingWellBuilt=true` → `wishingWellLevel=1` 且 `wishingWellBuilt=true`；
   - 天数基准：三种方式 `daysShort[0] >= 4`、`daysShort[1] >= 4`、`daysLong[0] >= 8`、`daysLong[1] <= 10`；
   - 买家系数：mock rng 固定 base 下 sect < guild < ghost，`days >= 4`、鬼市远路纸人 = 12；
   - 封顶：`MAX_SHIPMENT_DAYS === 20`；`resolveJourney` 与月末 `effects.delay` 均不超 20（源码级 + 行为级）。
3. 回归红线不变（v2.25 品种/数量/酬劳、v2.24 分堆履约、v2.19 榜文常满、证据恒 3、逾期 -5、撤令 -3/-2）。

### 4.2 `scripts/e2e.cjs`

1. 版本断言 `2.25` → `2.26`（约第 38、235、251 行）。
2. 改写约第 683–686 行许愿池段：注入 `canBuildWishingWell=true` + 足够香火，依次执行 `BUILD_WISHING_WELL` 三次，断言等级 1→2→3、香火扣减 300/500/700、每次后 `canBuildWishingWell=false` 且需重新累计。
3. 新增**门槛可达性实测**（关键新增）：

```js
// 注意：e2e.cjs 用解构导入（const { reducer, initialGameState, ... } = await import(...)），
// 没有 selfcheck.mjs 那样的 E 命名空间，直接调用导入的符号，不要写 E.xxx。
// 模拟游戏节奏：每月注入足够因果 → 做满当月转化 → RUN_AUDIT 结算
// 目标：验证按"累计 2 个月达标（可中断）"可逐级升到 Lv3
let t = initialGameState();
// 逐月循环：设置 tainted/rank/声望 → DO_MERIT 若干次 → RUN_AUDIT → 达标则 BUILD_WISHING_WELL
// 断言：等级最终 = 3；且 Lv3 满配门槛 ceil(convertQuota×0.7) = 2191 与预期一致
```

要点：
- 用 `reducer(t, { type:'RUN_AUDIT' })` 触发月末结算（已确认该 action 存在，约第 1233 行）；
- 每月达标判定用**当月** `convertQuota(t)`，不要把首月额度套用到后续月份；
- 断言门槛数值：`rank4/声望100/功德150/Lv3` 时 `convertQuota=3130`、`ceil(3130×0.7)=2191`，约等于 2 个鬼市大单（1071×2）；
- 若实测不可达，回头调整 0.7 系数或等级加成，**不许把断言改成放行**。

4. 新增发货天数落在预期区间的端到端断言（近路 ≥4、远路 4~12、意外封顶 20）。

### 4.3 `scripts/ui-audit.mjs`

1. 注入存档 `version: '2.25'` → `'2.26'`（约第 68 行）。
2. 约第 693–720 行许愿池巡检：注入存档时同时设 `wishingWellLevel: 1` 与 `canBuildWishingWell: true`，断言：
   - 卡片存在、按钮文案为「升至 Lv2（500 香火）」且可用；
   - 顶部说明含「许愿池 Lv1」「四项 ×2」「坊市身份」；
   - 施粥棚卡片显示「消耗因果 100 → 香火 80」（旧版是 50→40）。
3. 发货弹窗巡检：打开发货弹窗，断言天数文案含「近 5–6 / 远 9–10」与「买家远近会影响实际天数」提示。
4. 保留 `data-testid` 不变，避免旧断言失效。

### 4.4 `README.md`

无需修改（无版本号硬编码）。

### 4.5 `scripts/selfcheck.mjs` — 附件 B/C/D 断言（CR-07~CR-26）

**先扩充 esbuild 导出块**（在 §4.1 第 0 条基础上再追加）：

```js
export { premiumRate, qualityPremiumRate, estimateReward, canFulfill, batchFactor, quantityCap } from './src/engine/contracts.ts';
export { buyerBudget, settleReward, quotaOverflowRateFor, NPC_OF } from './src/engine/market.ts';
export { executeTrusteeship, totalMonthlyFee, monthlyFee } from './src/engine/trusteeship.ts';
export { canEnterOffice, setOffice, checkImpeachment } from './src/engine/office.ts';
export { seasonDemandWeight, seasonHeatMul } from './src/engine/season.ts';
export { eventVisualOf, optionIconOf } from './src/engine/eventVisuals.ts';
```

新增断言组（每组独立 `ok(...)`，失败信息写明 CR 号）：

| 组 | 断言要点 |
|---|---|
| CR-07/15 | `revealNarration(1..6)` 非空且互不相同；`assistant.json.clashQuip` 存在；源码级断言 `AlchemyTable` 仅读 `state.brew.heat`，不含成丹率/品质计算 |
| CR-08 | Stage2/3/4/5 × rank1/2/3 动作次数表（含木灵根 +1）；`failRateByRank` 三档；`economy.ts` 源码不再含 `discipleSalary` 扣费；月初扣费等于 baseFee+分成+保证金一次 |
| CR-09/21b | `estimateReward` 对品质 3/5/6 分别是 `base`、`base+词条`、`base+词条+品质%`；算例 180→225；托管分支无品质溢价 |
| CR-10 | 超额 1/3/5/7 单分别 8/6/5/5 折；`quotaOverflowRateFor` 按绝对次数；超额单 `fulfilledQuota` 仍 +1、功绩仍记；预算折扣两层叠加后 paid > 0 |
| CR-11 | 商队发货香火 -15、余额不足不发货；`journeyChance` 阈值上下差 0.10；`seasonDemandWeight` 对应品种 >1；`events.json` 16 条 + 途中 3 条映射非空 |
| CR-12 | 保证金扣除；声望低于线触发弹劾（`office=null`、声望 -10、`impeachedUntilMonth=月+3`、任务链清空）；冷却期 `canEnterOffice=false`；`phase` 不变 |
| CR-14/17/20 | 源码级断言 `GlobalInfoBar` 无 `dispatch`；阿墨气泡模板含 `data-fulltext`；`AuditModal` 三段文字仍在 JSX 中（`details`/`ledger`/`chronicle` 引用存在） |
| CR-22 | `CLIENTS.length===18` 且每势力 6；stage 2/3/4/5 可用人数 6/12/15/18；20 个 ContactKey 无缺失；榜文标题含客户 `shortName`；旧契约（无 `clientId`）按 `NPC_OF` 兜底可结算 |
| CR-23 | `batchFactor(3)===2.55`；`quantityCap` 1/4/7 月 =1/2/3；`orderSlots` 封顶 5；预算表 602/1040/1687→1204/…→3010/5200/8435；**客户人数变化不影响预算**（18 客户 vs 6 客户同 rank/月）；单笔 `paid === estimateReward` |
| CR-24 | 托管履约后 `factions` 不变、亲手 +5、托管逾期仍 -5、散修盟救场托管也不涨 |
| CR-25 | 孙牙人残丹可交、其余客户残丹不可交；无名客奇方来自既有 `ODD_RECIPES`（池大小仍 8）；鬼市按客户 `karmaGain` 分别计（夜娘 +15、鬼手周 +5、无名客 0） |

### 4.6 `scripts/e2e.cjs` — 端到端（CR-08/10/22~25）

1. 托管整月净现金流为正（双扣修复后）且分成随产出浮动；
2. 超额履约后仍获得因果、功绩仍记，且提示文案出现；
3. 榜文墙三势力各 5 份常满、标题带客户名（stage 2 注入）；
4. 预算跃升：同一 rank 从 1~3 月推进到 7 月+，`buyerBudget` 按 1→2→3 单增长；rank 每级 +0.5 单；rank5 封顶 5 单；
5. 托管 vs 亲手：同契约两种运单，断言亲手 `paid` 与交情均高于托管（托管交情不变）；
6. **批量运单回归（A1）**：一份运单 2 份契约抵达后两份均 `done`、`paid` 为两者之和；
7. 版本断言 `2.25 → 2.26`（第 38/235/251 行）。

### 4.7 `scripts/ui-audit.mjs` — 动效兼容（CR-14~21）

1. 注入存档 `version:'2.26'`（第 68 行），`contacts`/`npcStatus` 带 20 键；
2. 打字机：读 `data-fulltext`，不读动画中的 `innerText`；
3. 折叠：先点 `<summary>` 展开再断言三段文字，或用 `textContent`；
4. 关闭 `sanxiu_anim` 后断言所有动画 class 消失但数值/文字仍在；
5. 新增巡检点：资源 `res-changed`/飘字符号、开炉四档 `reveal-*`、`dock-walker-paused`、阿墨四种表情、事件图标与选项图标、月末四区与「跳过动画」、三行收益数字与 `estimateReward()` 一致、职位卡保证金与声望线。

### 4.8 巡检落页核对（历史踩坑）

- **新增图片/图鉴类断言必须落在真正渲染的页面**（灵仆页而非玄圃玉主页）；
- 「空榜文案」不要断言"下月再议"必现（补货后三类恒满）；只断言旧文案移除；
- `clickText(exact=true)` 匹配不到带箭头的按钮（「← 返回玄圃玉」），用 `exact=false`；
- 「忠诚」全词误报：文案含「无忠诚之心」，检测「忠诚 &lt;数字>」与「叛门」；
- 「证据 N/3 唯一」按区块判定（顶栏 vs `.game-main`），右侧坊市动态面板本就有 `证据 3/3`；
- 注入存档前先 reload 回标题页（`showTitle=true` 时 `beforeunload` 不自动存档），再写 localStorage 并 reload。

### 4.9 CR-26 断言（活动耗时恒 1 天）

`selfcheck.mjs` 把 `costOf` 已导出（第 30 行 `export { ... costOf ... }`），直接断言，**重复调用 20 次都必须是 1**，防止有人改回随机：

```js
// v2.26 CR-26：活动耗时恒 1 天（重复采样，防止退回 randInt）
const activityActions = ['CRAFT','DO_MERIT','PROMOTE_DISCIPLE','DISPATCH',
  'SELL_DREGS','SCAVENGE','DO_LABOR','PAWN_ASSET','NAME_RECIPE','SAMPLE_LOYAL'];
const bad = [];
for (const type of activityActions) {
  for (let i = 0; i < 20; i++) {
    const c = E.costOf({ type });
    if (c !== 1) { bad.push(`${type}=${c}`); break; }
  }
}
ok(bad.length === 0, `CR-26：10 类活动耗时恒 1 天（异常：${bad.join(',') || '无'}）`);

ok(E.costOf({ type: 'APPLY_RECIPE', codexId: 'X', autoBuy: true })  === 1, 'CR-26：一键配料含购药恒 1 天');
ok(E.costOf({ type: 'APPLY_RECIPE', codexId: 'X', autoBuy: false }) === 0, 'CR-26：一键配料不购药 0 天');
ok(E.costOf({ type: 'RESOLVE_EVENT' }) === 1 && E.costOf({ type: 'CLAIM_VISITOR' }) === 1, 'CR-26：事件/访客仍 1 天');
ok(E.costOf({ type: 'PLANT_HERB', plotIndex: 0, herbId: 'HERB_GANLUGEN' }) === 0, 'CR-26：零耗时操作不受影响');

// 配置侧
const R = JSON.parse(fs.readFileSync('src/data/relief.json', 'utf8'));
ok(JSON.stringify(R.labor.days) === '[1,1]', 'CR-26：relief.labor.days 已改 [1,1]');
const J = JSON.parse(fs.readFileSync('src/data/journeyEvents.json', 'utf8'));
const bandit = J.events.find(e => e.id === 'ev_bandit');
const detour = bandit.options.find(o => o.id === 'detour');
ok(detour.effects.days === 1 && detour.label.includes('1 天'), 'CR-26：绕路 +1 天且文案同步');
```

`e2e.cjs` 加一条真实推进（该脚本用 `reducer(state, action)` + `initialGameState()`，见第 29/35 行），断言"每次活动至多 1 天"在真实 reducer 路径成立——**连续做两次，每次都要恰好 +1**：

```js
let g = initialGameState();
g = reducer(g, { type: 'NEW_GAME' });
g = reducer(g, { type: 'START_PLAY' });
g = reducer(g, { type: 'DEBUG_SET', patch: { resources: { ...g.resources, tainted: 300 } } });
const d0 = g.day;
g = reducer(g, { type: 'DO_MERIT', actionId: 'merit_porridge' }); const d1 = g.day;
g = reducer(g, { type: 'DO_MERIT', actionId: 'merit_porridge' }); const d2 = g.day;
ok(d1 - d0 === 1 && d2 - d1 === 1,
  `CR-26：连续两次功德活动各 +1 天（${d0}→${d1}→${d2}）`);
```

`ui-audit.mjs`：**不加天数断言**（UI 不显示耗时数字），但若后续在按钮上加「耗 1 天」角标，须断言文案为「1 天」而非「1~2 天」。

---

### 4.10 头像断言（CR-22 / A11）

**selfcheck（键映射 + 资源实存）**：

```js
// 1) 20 个 ContactKey 全部命中显式映射，且互不重复（不落兜底 contact_01）
const avatars = Object.keys(s.contacts).map(k => contactImageName(k));
ok(avatars.length === 20, `CR-22：contacts 应 20 键，实际 ${avatars.length}`);
ok(new Set(avatars).size === 20, `CR-22：头像应 20 张互不重复，实际去重 ${new Set(avatars).size}`);
ok(avatars.every(n => /^contact_(0[1-9]|1[0-9]|20)\.png$/.test(n)), `CR-22：头像命名越界 ${avatars}`);

// 2) 两份资源目录各 20 张、96×120、RGBA
for (const d of ['public/assets/final', 'public/assets/placeholder']) {
  const files = fs.readdirSync(d).filter(f => /^contact_\d{2}\.png$/.test(f));
  ok(files.length === 20, `${d} 应为 20 张，实际 ${files.length}`);
  const bad = files.filter(f => {
    const b = fs.readFileSync(path.join(d, f));
    return b.readUInt32BE(16) !== 96 || b.readUInt32BE(20) !== 120 || b[25] !== 6;
  });
  ok(bad.length === 0, `${d} 尺寸/通道不符：${bad.join(',')}`);
}
```

> `selfcheck.mjs` 顶部已用 `node:fs`，直接 `readFileSync` 读 PNG 头即可（IHDR：宽在偏移 16、高在 20、colorType 在 25，`6` = RGBA），不必引入图像库。

**ui-audit（落到「人脉」页，不要落在玄圃玉主页）**：

```js
const av = await evaluate(`(()=>{const imgs=[...document.querySelectorAll('.contact-avatar')];
  return {n:imgs.length,
          uniq:new Set(imgs.map(i=>(i.getAttribute('src')||'').split('/').pop())).size,
          broken:imgs.filter(i=>!i.complete||i.naturalWidth===0).length};})()`);
ok(av.n === 20 && av.uniq === 20 && av.broken === 0,
   `CR-22：人脉页应有 20 张互不相同且不破的头像（n=${av.n} uniq=${av.uniq} broken=${av.broken}）`);
```

> 两个坑：① 断言必须落在**人脉页**（`ContactsPage` 渲染 `.contact-avatar`），玄圃玉主页不出头像，历史上 v2.19 已踩过两次；② `ui-audit.mjs` 注入的存档 `contacts` 只有 4 键，**依赖 `migrate()` 补齐 20 键**——若 migrate 漏补，这里会从 20 掉到 4，正好反向验证 A5/A11。

---

### 4.11 接单上限断言（CR-27）

**selfcheck（上限表 + 三条规则）**：

```js
// a) 上限表：rank 1/2/3/4/5/9 → 3/4/5/6/6/6
const lim = [1, 2, 3, 4, 5, 9].map(r => acceptedLimit({ marketRank: r }));
ok(lim.join(',') === '3,4,5,6,6,6', `CR-27：上限应 3/4/5/6/6/6，实际 ${lim}`);

// b) rank1 待发满 3 后拒接
let g = initialGameState();
g.marketRank = 1;
g = reduce(g, { type: 'ENTER_BOARD' });
const pick = g.contracts.filter(c => c.status === 'available' && canAccept(g, c)).slice(0, 4);
pick.slice(0, 3).forEach(c => { g = reduce(g, { type: 'ACCEPT_CONTRACT', id: c.id }); });
const heldBefore = g.contracts.filter(c => c.status === 'accepted').length;
const gReject = reduce(g, { type: 'ACCEPT_CONTRACT', id: pick[3].id });
ok(heldBefore === 3 && gReject === g, `CR-27：rank1 满 3 后应拒接（held=${heldBefore}）`);

// c) 在途不占「待发货」名额：3 单全发货后仍可再接
const cs = g.contracts.filter(c => c.status === 'accepted');
g.shipments = cs.map((c, i) => ({
  id: `S_CR27_${i}`, contractId: c.id, contractIds: [c.id],
  kind: 'paper', departMonth: g.month, arriveMonth: g.month + 1,
  totalDays: 6, failed: false,
  // 其余字段按 Shipment 类型补齐，缺字段会让 isContractInTransit 之外的逻辑读到 undefined
}));
const gInTransit = reduce(g, { type: 'ACCEPT_CONTRACT', id: pick[3].id });
ok(gInTransit.contracts.filter(c => c.status === 'accepted').length === 4,
   'CR-27：3 单在途时仍应能接第 4 单');

// d) 在册硬顶 limit+3：再堆在途到 6 后拒接
```

> c) 依赖 `isContractInTransit()` 只认 `shipments`，所以必须**真的写进 `state.shipments`**，不能只把契约标成某个 status。这条断言若失败，说明判定还在数 `status==='accepted'`，即"在途占位"没修掉。

**e2e（真实 reducer 路径，rank4 连接 6 单）**：

```js
let g = initialGameState();
g.marketRank = 4;
g = reduce(g, { type: 'ENTER_BOARD' });
let accepted = 0;
for (const c of g.contracts.filter(c => c.status === 'available' && canAccept(g, c))) {
  if (accepted >= 7) break;
  const next = reduce(g, { type: 'ACCEPT_CONTRACT', id: c.id });
  if (next !== g) { accepted++; g = next; }
}
ok(accepted === 6, `CR-27：rank4 应能接满 6 单，实际 ${accepted}`);
```

**ui-audit（榜文墙页）**：

```js
const board = await evaluate(`(()=>{const t=document.body.innerText;
  return {hasDynamic:/待发 \\d+\\/\\d+/.test(t), hasOld:/持有上限 3/.test(t)};})()`);
ok(board.hasDynamic, 'CR-27：榜文墙应显示「待发 X/Y」');
ok(!board.hasOld, 'CR-27：不应再出现写死的「持有上限 3」');
```

> 巡检常见坑：先确认当前页是榜文墙（`.panel` 里有「榜文墙」标题），别在玄圃玉主页取 `innerText`——那里没有这句文案，断言会假失败。

---

### 4.12 图标断言（CR-28）

**(a) selfcheck：文件 ↔ 映射表双向闭合**

```js
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resIconName, weatherIconName, qualityIconName, navIconName } from '../dist-check/assetNames.mjs';

const FINAL = 'public/assets/final';
const PH = 'public/assets/placeholder';

// 1) 期望的 40 个文件名（写死，防止"文件丢了但断言只看目录"自证清白）
const EXPECT = [
  'ui_res_causal', 'ui_res_incense', 'ui_res_merit', 'ui_res_karma',
  ...[1,2,3,4,5,6].map(n => `ui_quality_${n}`),
  ...Array.from({length:12}, (_,i) => `ui_weather_${String(i+1).padStart(2,'0')}`),
  'ui_nav_hub','ui_nav_customer','ui_nav_goods','ui_nav_karma','ui_nav_alchemy',
  'ui_nav_codex','ui_nav_garden','ui_nav_disciples','ui_nav_merit','ui_nav_contract',
  'ui_nav_market','ui_nav_courier','ui_nav_contacts','ui_nav_visitor','ui_nav_reputation',
  'ui_nav_relief','ui_nav_settings','ui_nav_month',
].map(n => n + '.png');

for (const f of EXPECT) {
  ok(existsSync(`${FINAL}/${f}`), `CR-28：final 缺 ${f}`);
  ok(existsSync(`${PH}/${f}`),    `CR-28：placeholder 缺 ${f}`);   // 缺兜底会二次 404
}

// 2) 目录里不许有未登记的 ui_*（新增图必须同步 EXPECT，避免"画了没用"重演）
const onDisk = readdirSync(FINAL).filter(f => f.startsWith('ui_'));
ok(onDisk.length === EXPECT.length, `CR-28：ui_* 实际 ${onDisk.length} 张，期望 ${EXPECT.length} 张`);
ok(new Set(onDisk).size === onDisk.length, 'CR-28：ui_* 有重名');

// 3) 尺寸/通道：PNG IHDR 直接读，不依赖图像库
for (const f of EXPECT) {
  const b = readFileSync(`${FINAL}/${f}`);
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20), colorType = b[25];
  ok(w === 128 && h === 128, `CR-28：${f} 尺寸 ${w}x${h}，应为 128x128`);
  ok(colorType === 6, `CR-28：${f} colorType=${colorType}，应为 6(RGBA)`);
}

// 4) 映射函数全覆盖——返回值必须都在 EXPECT 里（防拼错）
const produced = new Set([
  ...['causal','incense','merit','karma'].map(k => resIconName(k)),
  ...Array.from({length:12}, (_,i) => weatherIconName(i+1)),
  ...Array.from({length:6}, (_,i) => qualityIconName(i+1)),
  ...['hub','customer','goods','karma','alchemy','codex','herbShop','disciples','merit',
      'contract','market','courier','contacts','visitor','reputation','relief','settings','month']
     .map(p => navIconName(p)),
]);
for (const name of produced) ok(EXPECT.includes(name), `CR-28：映射产出 ${name} 不在文件清单内`);
ok(produced.size === 40, `CR-28：映射产出 ${produced.size} 个唯一文件名，应为 40`);

// 5) 键名映射的易错点单独钉死
ok(navIconName('herbShop') === 'ui_nav_garden.png', 'CR-28：herbShop 必须映射到 garden');
ok(weatherIconName(13) === 'ui_weather_01.png', 'CR-28：月份越界应取模回 1');
ok(qualityIconName(0) === 'ui_quality_1.png' && qualityIconName(9) === 'ui_quality_6.png',
   'CR-28：品质越界应夹取到 1/6');
```

> selfcheck 用 esbuild 打包后 import（与现有 `getWellLevel`/`totalMultiplier` 同一条导出块），**记得在导出列表里补这 4 个函数**，否则打包后是 `undefined`。

**(b) ui-audit：顶栏不再是圆点**

```js
const bar = await evaluate(`(()=>{
  const imgs=[...document.querySelectorAll('.gib-topbar .res-icon')];
  return {
    count: imgs.length,
    allImg: imgs.every(el=>el.tagName==='IMG'),
    loaded: imgs.every(el=>el.naturalWidth>0),
    srcs: imgs.map(el=>el.getAttribute('src')),
    uniq: new Set(imgs.map(el=>el.getAttribute('src'))).size,
    radius: imgs.map(el=>getComputedStyle(el).borderRadius),
    bg: imgs.map(el=>getComputedStyle(el).backgroundColor),
  };})()`);
ok(bar.count === 4, `CR-28：顶栏资源图标应 4 个，实际 ${bar.count}`);
ok(bar.allImg, 'CR-28：资源图标必须是 <img>，不能残留 CSS 圆点');
ok(bar.loaded, 'CR-28：资源图标有破图（naturalWidth=0）');
ok(bar.uniq === 4, 'CR-28：四个资源图标互不相同');
ok(bar.radius.every(r=>r==='0px'), 'CR-28：.res-icon 残留 border-radius，会出现双底');
ok(bar.bg.every(c=>c==='rgba(0, 0, 0, 0)'), 'CR-28：.res-icon 残留背景色，会出现双底');
```

**(c) ui-audit：天时图标与月份对应**

```js
const w = await evaluate(`(()=>{const i=document.querySelector('.gib-weather .weather-icon');
  return {src:i&&i.getAttribute('src'), ok:i&&i.naturalWidth>0};})()`);
ok(w.ok, 'CR-28：顶栏天时图标未加载');
ok(/ui_weather_\\d{2}\\.png/.test(w.src), `CR-28：天时图标文件名异常 ${w.src}`);
```

> 断言只校验"是不是 weather 序列 + 能加载"，**不硬编码具体月份**——巡检注入的存档月份会变，写死 `ui_weather_01` 必假失败。

**(d) ui-audit：导航 18 项各一张图**

```js
const nav = await evaluate(`(()=>{
  const items=[...document.querySelectorAll('.nav-rail .nav-item')];
  const icons=items.map(b=>b.querySelector('.nav-icon')?.getAttribute('src')||'');
  return {items:items.length, icons:icons.length,
          missing:icons.filter(s=>!s).length,
          uniq:new Set(icons.filter(Boolean)).size,
          loaded:[...document.querySelectorAll('.nav-icon')].every(i=>i.naturalWidth>0)};})()`);
ok(nav.missing === 0, `CR-28：导航有 ${nav.missing} 项缺图标`);
ok(nav.uniq >= 18, `CR-28：导航图标去重后 ${nav.uniq} 张，应 ≥18`);
ok(nav.loaded, 'CR-28：导航图标有破图');
```

**(e) ui-audit：品阶标签带图标**

需切到「玄圃玉 → 货卷」或「丹卷」页（那里有 `ProductIcon` 与 `.tag.qN`）：

```js
const q = await evaluate(`(()=>{const t=document.querySelector('.tag.q2,.tag.q3,.tag.q4,.tag.q5,.tag.q6');
  if(!t) return {found:false};
  const i=t.querySelector('.tag-icon');
  return {found:true, has:i!==null, loaded:i&&i.naturalWidth>0};})()`);
ok(q.found, 'CR-28：当前页未找到品阶标签（断言落在了没有丹药卡片的页面）');
ok(q.has && q.loaded, 'CR-28：品阶标签缺图标或破图');
```

> **历史坑位**：断言必须落在真正渲染丹药卡片的页面。玄圃玉主页若停在「客卷」tab 不一定有品阶标签，巡检前先 `clickText('货卷')` 再断言，否则 `found=false` 假失败。

---

## 五、版本与交付

- `version.json` / `package.json` / `src/data/initialState.json` 版本号 `2.25` → `2.26`；
- `src/engine/state.ts` 的 `migrate()` 中 `next.version = '2.26'`；
- 三脚本内版本断言同步；
- 执行命令（在 `D:/zs/WINproject/LinFangLu`）：

```bash
npx tsc --noEmit
node scripts/selfcheck.mjs
node scripts/e2e.cjs
npm run build
node scripts/package-portable.mjs
```

UI 巡检需先起带调试端口的 Electron：

```bash
env -u ELECTRON_RUN_AS_NODE ./release/LingFang_v2.26/LingFang_v2.26.exe --remote-debugging-port=9224 --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling
AUDIT_PORT=9224 node scripts/ui-audit.mjs
```

- 交付 `release/LingFang_v2.26/` **整目录**（含 `ffmpeg.dll`），**不生成 zip**；交付说明提示"整目录拷贝，勿单独拷 exe"。

---

## 六、执行顺序与完成判定

建议顺序（每步跑一次 tsc）：
1. 配置与类型（§一）→ 2. 引擎（§2.1~2.8 → 2.9~2.21）→ 3. UI（§3.1~3.15）→ 4. 测试断言（§4.1~4.12）→ 5. 版本四处 + 三脚本 → 6. build → 打包整目录 → UI 巡检。
**§八 A1~A13 已全部拍板，可从第 1 步直接开始，无待定项。**

完成判定（对应需求验收标准 1~27）：

| # | 判定 |
|---|---|
| 1~6 | 额度算例 500/956/1820/2430/3130；四项倍率乘法叠加、Lv0 不加成、施粥棚不再恒定 50→40；天数基准与新系数；延误封顶 20；弹窗文案同源；Lv3 门槛 2191 可达 |
| 7~9 | 开炉分级短评与相冲突侃；托管月费只扣一次、动作次数与失误率分层；三行收益且品质溢价加法生效（180→225） |
| 10~12 | 次数超额 8/6/5 折且功绩仍记；商队扣 15、heatBonus +0.10、季节权重接线；任职保证金与弹劾（含冷却与 phase 不变） |
| 13~18 | 资源弹跳/开炉视觉/运单增强/阿墨表情/事件图标/月末场景七类反馈；打字机与折叠不破坏巡检；统一 `sanxiu_anim` 开关；三类文字保留 |
| 19~23 | 18 客户（每势力 6）+ 20 ContactKey、榜文具名、stage 6/12/15/18；势力预算表与封顶 5 单、客户人数不影响预算、单笔不砍价；托管不涨交情但逾期 -5；客户差异化参数 |
| 24 | 四批断言合并、回归红线全绿、tsc/selfcheck/e2e/build/UI 巡检全绿、`release/LingFang_v2.26/` 整目录交付 |
| 25 | **CR-26**：10 类活动 + 一键配料（购药）恒 1 天、重复采样 20 次不漂移；绕路 +1 天且文案同步；`relief.labor.days=[1,1]`；静修与运单在途不变；`randInt` 已从 `time.ts` 移除 |
| 26 | **A11**：20 个 ContactKey 头像互不重复；`final`/`placeholder` 各 20 张、96×120 RGBA；人脉页 20 张不破图 |
| 27 | **CR-27**：`acceptedLimit` = 3/4/5/6/6；在途不占待发名额（3 单在途仍可再接）；在册封顶 `limit+3`；榜文墙显示「待发 X/Y」、接满文案为「待发已满」、全站无写死的「上限 3」 |
| 28 | **CR-28**：40 张 `ui_*`（final/placeholder 各 40）齐备且 128×128 RGBA；顶栏四资源为 `<img>` 且无圆底、天时与月份对应、品阶标签带图、导航 18 项各一图；不重跑生图、不做有损压缩 |

---

## 七、明确不做的项（避免误改）

- 不改 `computeRate()` 成功率公式（买家系数只作用于天数）；
- 不设远路 8 天保底（用户已确认 7 天可接受）；
- 不采用备选方案 B（额度结转）/ C（香火鼎）；
- 不改 v2.25 的品种权重、数量分档、酬劳公式与撤令规则；
- 不改消业项（诵经悔过、礼忏大典）的倍率，恒 1；
- 不改散修盟交情 +8、魔门业障 +25、词条 +15%/+30%、四结局条件、运单/黑市规则；
- 不改火候条/预估文本/成丹率与品质判定（附件 C 火候仅视觉）；
- 不做坊间代销、丹瘾/依赖度、客户独立预算与独立履约额度；
- **不把静修压成 1 天、不改运单在途天数**（CR-26 只封顶"做一件事"的耗时，休息与在途另行计算）；
- **不改 `quota`（5~8 单/月）、不改榜文每类 5 份与 `refillContracts` 的补货门槛**——CR-27 只放开"同时能铺几单"，月度履约额度与榜文总量一切照旧，否则会同时动收益天花板与刷新节奏，两个变量搅在一起无法归因；
- 不引入新依赖（CSS/SVG/emoji 优先，不引 Canvas/WebGL）；
- **不删 §9.7 清单以外的任何图**：`quality_1~6`、`quality_frame_2~6`、`effect_*`、`odd_p*`、`merit_*`、`relief_*`、`aid_*`、`market_*`、`buyer_*`、`faction_*`、`dock_*`、`transit_*`、`transport_*`、`rep_*`、`setting_*`、`garden_*`、`herb_*`、`servant_*`、`visitor_*`、`product_p0*`、`bg_*`、`portrait_assistant` **全部在用**（多数靠模板字符串拼接，字面 grep 查不到，别据此判死图）；
- 不改 `CodexPage` / `MeritHall` / `ContractBoard` / `ProductIcon` 里既有的模板拼接文件名（`effect_${id}`、`quality_${q}`、`odd_p${nn}`、`${a.id}`、`faction_${g.key}`、`quality_frame_${n}`）——A13 只要求把 `ui_*` 与 `component_*` 收口，**不在本轮动这 6 处**，避免无收益的回归风险；
- 不给 `.tag.qN` 加图标（它被「熟客/已选 N 份/词条命中」复用），品阶图标只进新增的 `.quality-tag`。

---

## 八、复检待确认项的处理结果（A1~A13 已定稿）

> 以下各项为对需求文档 v2.26 / 本文初稿与 v2.25 源码逐条交叉核对的结果。**2026-12-01 用户指示「按建议执行」，全部采纳默认方案**；需求文档已按定稿口径回写（见其 §八 定稿改动清单）。本节保留问题描述与取舍理由，供开发时对照，**不再有待定项**。

### A1（P0）预算 `topQuality` 口径与验收数字不一致

需求 CR-23 写「取势力**全部配置客户**的最高档，不按幕过滤」，但 18 客户表新增了第 5 幕玄真道人（sect minQ5）、金万楼（guild minQ5）、幽渊客（ghost minQ5），按公式推得 topQuality=6/6/6，单笔最贵应为 **643 / 1190 / 1930**，与已确认验收表 **602 / 1040 / 1687**（对应 topQuality=5/4/4）冲突；封顶 5 单也随之变成 3215/5950/9650。
- ✅ **已采纳默认方案**：`contracts_template.json.rules.budgetTopQuality = { sect:5, guild:4, ghost:4 }` 显式配置，与验收数字 602/1040/1687、封顶 3010/5200/8435 一致；需求 CR-23 公式块已改为读该配置（含 `basePrice` 100/185/300 的核对算例）。
- 代价：以后新增更高品质客户不再自动抬预算，需手改配置（策划显式控制上限）。

### A2（P0）批量运单实际只结算首份契约

需求 §2.4 称 `arrive()` 已用 `for` 遍历全部、只补断言即可；但 v2.25 源码第 437 行 `for` 内第 506 行直接 `return`，第二份起从未结算，三脚本也无多契约抵达断言。
- ✅ **已采纳**：纳入 v2.26 真修复（见 §2.13(b)：循环内收集、循环后统一返回）。需求 §2.4 第 1 行已由"已修"改判"**未修（旧文档误判）**"。
- 影响：批量运单收益会提高（原来丢钱），e2e 须用 2 份以上契约实测。

### A3（P0）采购分成的取数对象不存在

需求 CR-08 写「采购额取 `executeTrusteeship` 中 `buyHerb` 的实际香火支出」，但该函数采购分支是直接 `inventory[target.id] += 1`，**不花香火、无 `buyHerb()` 调用**。
- ✅ **已采纳 §2.15 口径**：基数 = 成功采购次数 × 该药材 `cost`，5% 分成，**不额外扣香火**，保持 v2.25 经济不变。需求 CR-08 对应句已改。
- 不采纳"托管采购真扣香火"备选：那会改变既有经济平衡，超出本次范围。

### A4（P1）超额折扣档位口径自相矛盾

需求 CR-10 表写「超额 1~2 单 80%、3~4 单 60%…」，但同节写「按 `over / quota` 取档」。v2.25 的 `quota=5~8`，`over=1` 时比例 0.2 命中第二档 60%，不是 80%。
- ✅ **已采纳**：按**绝对超单数**分档（`maxOver: 2/4/6/null`）。需求 CR-10 表头已改"绝对单数"、函数说明与断言已改为"与 `quota` 取值无关"，验收标准 10 同步。

### A5（P1）新 ContactKey 未覆盖 `npcStatus` 与初始存档

需求 CR-22 只写「老档 `contacts` 缺新键补 initial 值」。v2.25 `ContactsState` 同时是 `npcStatus` 的键集合，`migrate()` 第 390–395 行的 `contactDefaults` 仅 4 键；只补 `contacts` 会让新客户的 NPC 状态走 undefined 分支。
- ✅ **已采纳**：需求 CR-22「存档」段已改为 `contacts` **与 `npcStatus` 同时**补 16 个新键（共 20 键），`initialState.json` 同步；本文 §1.8/§2.19 一致。属实现细节补漏，不构成需求变更。

### A6（P1）无名客"只收奇方"会改变全局奇方占比

需求 §2.7 要求"不提高全局奇方概率"，但 `allowOddOnly` 强制该客户榜文为奇方，会使全服奇方榜文占比高于 10%。
- ✅ **已采纳**：不改 `productWeights.odd`、不扩大 `ODD_RECIPES` 池（不全局提权），**允许单客户榜文恒奇方**；断言改为"奇方池条目数不变 + 全品类仍可覆盖"，删除"奇方恒 10%"。需求 CR-25 与风险表已同步。

### A7（P2）途中事件数量写错

需求 §2.6/CR-19 曾写「4 个途中事件」，`journeyEvents.json` 顶层有 4 个 key 但 `events` 数组只有 **3 条**（`ev_check`/`ev_bandit`/`ev_patrol`）。
- ✅ **已修正**：需求文档 3 处"4 条"已改为"3 条"，本文断言按 3 条写。

### A9（P2）「玄真」在联系人与新客户中重复

`contacts.json` 已有 `sectElder` =「宗门执事 · 玄真」（被 `NPC_OF.sect`、听证与事件引用），CR-22 新增客户表又有「玄真道人」并要求新增 ContactKey `xuanZhen`（第 5 幕顶级客户）。
- ✅ **已采纳复用方案**：第 5 幕顶级客户直接 `contactId: "sectElder"`，档案 `name` 仍写「玄真道人」，**不新增 `xuanZhen`**。其 `minQuality 5` 只是客户参数，不改 `sectElder` 的交情与事件语义。
- 连带：新增键 **17 → 16**，总键数 **21 → 20**；本文 §1.7/§1.8/§1.9/§2.19/§4.5/§4.6 与需求 CR-22、验收 19、§七 第 8 条已全部同步。

### A8（P2）事件结果动画的判定依据偏脆弱

需求 CR-19 原写「依据 `applyEventEffects()` 返回的 `messages` 判定成功/失败」，而 `messages` 是中文展示文本，改文案就会让动画误判。
- ✅ **已采纳显式字段方案**：`GameEventOption.effects` 增 `resultTone?: 'good'|'bad'`，`events.json` 16 条事件的每个选项逐条标注；未标注时按 effects 数值符号兜底（增→good、减→bad、仅 `log`→good）。仅用于动画展示，不改事件效果。
- 需求 CR-19 第 3 条与断言、验收标准 16 已同步。

### A10（P2）"活动"边界：静修与 0 天操作怎么算

CR-26 的原话是"每次活动的时间最多 1 天"，本文按**"玩家主动做一件事"**理解，因此：

| 项 | 本文处理 | 若判为"活动"则要改 |
|---|---|---|
| 静修 1~10 天 | 不算活动，保留自选 | 删掉天数选择，改为固定 1 天；玩家恢复/渡月手段会大幅变弱，可能影响救济与还债节奏 |
| 运单在途 4~12 天 | 不算活动，保留 | 与 CR-02 直接冲突（用户已确认 7~12 天可接受），**不建议动** |
| 借款 / 抵押因果 / 上任 / 交差 / 进阶（0 天） | 保持 0 天 | 若要求"至少 1 天"，这些行政操作会开始吃天数，月内节奏明显变紧 |

- ✅ **已采纳默认**：只有 11 类 `costOf` 操作恒 1 天；**静修 1~10 天、运单在途 4~12 天、0 天操作全部不动**。
- 理由：静修是"休息"不是"做一件事"，压到 1 天会毁掉恢复/渡月手段；在途刚按 Q2/Q4 拉到 7~12 天，压回与 CR-02 冲突；0 天操作若强加 1 天，行政动作开始吃天数，月内节奏过紧。需求 CR-26 已写明。

### A11（P2）18 位客户只有 4 张脸

`assetNames.ts` 的 `CONTACT_IDS` 是 `Record<string, string>` + `return CONTACT_IDS[contactId] ?? 'contact_01.png'`，全库只有 `contact_01~04` 四张（对应原有 4 个联系人）。`contacts` 扩到 20 键后，**16 个新键全部落到兜底第一张**：不报错、不打日志、tsc 也拦不住（索引访问不做键校验），人脉页会出现 20 人却只有 4 张脸，同势力 6 人共用一个形象。

| 方案 | 做法 | 代价 |
|---|---|---|
| A | 按 `faction` 在 4 张里轮换 | 零成本，但同势力 6 人同脸，具名客户辨识度归零 |
| **B（已采纳）** | **生成 16 张专属头像 `contact_05~20`** | 一次性出图，之后零维护 |

- ✅ **已采纳方案 B**：16 张已生成并入仓（规格与设定见 §1.10），与既有四张同为 96×120 RGBA 透明底、工笔淡彩、米白绢底、竖版半身。
- 开发时**只需改 `assetNames.ts` 一张表**（4 → 20 条一对一映射），**不要再跑图**；`placeholder/` 的 16 张剪影占位也已就位。
- 连带：`ui-audit.mjs` 注入存档只有 4 键 `contacts`，靠 `migrate()` 补齐 20 键——若 A5/A11 漏改，人脉页头像数会从 20 掉到 4，反向暴露问题（见 §4.10）。

### A12（P2）仓里已有精细图标，却一张都没接线

`public/assets/final/` 下有 `icon_tainted` / `icon_clean` / `icon_merit` / `icon_karma`（128×128 **圆底双圈**工笔徽章）4 张，但 `grep -rn "icon_merit\|icon_clean\|icon_tainted\|icon_karma" src/` **结果为空**——当年画完没接进组件，于是界面一直用 16px 纯色圆点。

这不是"缺资源"，是**图标体系没建起来**：没有统一的命名约定、没有映射函数、没有断言，所以新增图标必然重演"画了不用"。

- ✅ **已按方案 B 处理**：重建一套 `ui_*` 40 张（见 §1.11），规格统一 128×128 RGBA、命名 `ui_{类别}_{语义}`，并由 `assetNames.ts` 四个映射函数收口，组件内禁止拼字符串。
- **更正**：本条原写作「`icon_*` 与 `quality_1~6` 共 10 张零引用」，**`quality_1~6` 是在用的**（`CodexPage.tsx:68` 用 `quality_${q}.png` 模板拼接给药方录品阶说明区当图标，`quality_frame_2~6` 则被 `ProductIcon` 当丹药外框），字面 grep 搜不到完整文件名才被误判。
- 因此处置改为：`icon_*` **4 张删除**（连 `placeholder/` 同名共 8 个文件，见 §9.7）；`quality_1~6` 与 `quality_frame_2~6` **保留且不得删**，与 `ui_quality_*` 分工明确（前者 `.codex-icon` / 丹药外框，后者 22px 标签）。
- 连带教训写进规格第 3 条：**不得出现文字**。首版 `ui_nav_reputation` 被模型画了满屏乱码汉字，`ui_weather_01` 画成彩虹锥，`ui_weather_09` 画成田园风景——三张都是"看着像图标、缩到 24px 完全不是那么回事"，全部重做。

### A13（P1）图片"用了没写、画了没用"——补台账、接阵材、删死图

仓内累计 223 张 PNG（`final/` 与 `placeholder/` 各 223，无差集），但**从未有一份"哪张用在哪"的台账**。直接后果已经发生两次：① `quality_1~6` 被当零引用死图写进文档（实际在用药方录）；② `component_*` 7 张阵材图从 v2.10 起零引用，丹房 7 个 chip 一直是纯文字。

根因不是粗心，是**判定方法错**：靠 `grep 完整文件名` 判引用，而代码里 6 处是模板拼接（`effect_${id}`、`quality_${q}`、`odd_p${nn}`、`${a.id}`、`faction_${g.key}`、`quality_frame_${n}`），字面 grep 必然搜不到。

- ✅ **已按建议处理**，四件事：
  1. **补台账**：需求 §九 用 30 行把 223 张全部归位（前缀/张数/映射入口/显示位置/规格），并把 `ui_*` 40 张与 `contact_*` 20 张**逐张**对到代码键（含 `tainted→ui_res_causal`、`herbShop→ui_nav_garden` 两个易错点）；
  2. **接阵材**：`componentIconName()` + `FormationGrid` 32px 图标，见 §9.7；
  3. **删死图**：`icon_*` 4 张 + `portrait_disciple` 1 张，`final`/`placeholder` 成对删，共 10 个文件（223→218）；
  4. **加脚本**：`scripts/asset-audit.mjs` 穷举模板 + 零引用即 exit 1，见 §9.8。
- 同时更正三处既有错误：`quality_1~6` 并非零引用（A12 与 CR-28 两处）；`resIconName('causal')` 入参应为 `tainted`；`.tag.qN` 被复用，品阶图标必须另立 `.quality-tag`。
- 影响：无机制与数值变化；净减 10 个 PNG、新增 1 个自检脚本、新增 `componentIconName` 一个函数。

---

## 九、图片资源接线与审计（A13 · 对应需求 §九）

> 需求文档 §九 是**台账**（哪张图用在哪），本节是**改法与断言**（怎么接、怎么防再堆积）。两节编号一致，开发时对照看。

### 9.1 先把"引用判定"这件事做对

**这是本节的根问题**。本轮盘账发现两次误判，根因都是同一个：**用 `grep 完整文件名` 判断图片有没有被引用，对模板拼接完全失效**。

现存 6 处模板拼接（一个都不许删所在目录）：

| 位置 | 拼接式 | 覆盖 |
|---|---|---|
| `CodexPage.tsx:52` | `effect_${e.id}.png` | `effect_*` 9 张 |
| `CodexPage.tsx:68` | `quality_${q}.png` | `quality_1~6` 6 张 |
| `CodexPage.tsx:84` | `odd_p${String(i+1).padStart(2,'0')}.png` | `odd_p01~08` 8 张 |
| `MeritHall.tsx:52,104` | `${a.id}.png` | `merit_*` 6 张 |
| `ContractBoard.tsx:54` | `faction_${g.key}.png` | `faction_*` 3 张 |
| `ProductIcon.tsx:15` | `quality_frame_${Math.min(quality,6)}.png` | `quality_frame_2~6` 5 张 |

> 教训具体到钱的层面：`quality_1~6` 差点按"零引用死图"被删，删了药方录品阶区会全部回退成占位图。**判断只能靠 §9.8 的脚本，不能靠 grep。**

### 9.2 `assetNames.ts` 新增 5 个映射函数

在现有 8 个函数（`productImageName` / `buyerImageName` / `visitorImageName` / `gardenImageName` / `herbImageName` / `servantImageName` / `contactImageName` / `reputationImageName`）之后追加：

```ts
// ===== v2.26 CR-28：UI 图标（40 张 ui_*） =====
/** 顶栏四资源：入参用 state.resources 的键名，不是语义名 */
const RES_ICONS: Record<string, string> = {
  tainted: 'ui_res_causal.png',   // 因果
  clean:   'ui_res_incense.png',  // 香火
  merit:   'ui_res_merit.png',    // 功德
  karma:   'ui_res_karma.png',    // 业障
};
export function resIconName(key: string): string {
  return RES_ICONS[key] ?? 'ui_res_merit.png';
}

/** 品阶 1~6：劣/下/中/上/极/绝 */
export function qualityIconName(q: number): string {
  const n = Math.min(6, Math.max(1, Math.round(q)));
  return `ui_quality_${n}.png`;
}

/** 天时：按月份 1~12 直接取，不走中文名匹配 */
export function weatherIconName(month: number): string {
  const n = Math.min(12, Math.max(1, Math.round(month)));
  return `ui_weather_${String(n).padStart(2, '0')}.png`;
}

/** 左侧导航 18 项：键是 NavRail 的 page / hubTab，注意 herbShop→garden */
const NAV_ICONS: Record<string, string> = {
  hub: 'ui_nav_hub.png',
  customer: 'ui_nav_customer.png', goods: 'ui_nav_goods.png',
  karma: 'ui_nav_karma.png', alchemy: 'ui_nav_alchemy.png',
  codex: 'ui_nav_codex.png',
  herbShop: 'ui_nav_garden.png',      // ← 键名与文件名不同，别写成 ui_nav_herbShop
  disciples: 'ui_nav_disciples.png', merit: 'ui_nav_merit.png',
  contract: 'ui_nav_contract.png', market: 'ui_nav_market.png',
  courier: 'ui_nav_courier.png', contacts: 'ui_nav_contacts.png',
  visitor: 'ui_nav_visitor.png', reputation: 'ui_nav_reputation.png',
  relief: 'ui_nav_relief.png', settings: 'ui_nav_settings.png',
  month: 'ui_nav_month.png',
};
export function navIconName(key: string): string {
  return NAV_ICONS[key] ?? 'ui_nav_hub.png';
}

// ===== v2.26 A13：阵材 7 张（component_*，256×256 圆盘徽章） =====
const COMPONENT_ICONS: Record<string, string> = {
  C_WOOD_PLOT: 'component_wood.png',
  C_DRY_RACK:  'component_dry_rack.png',
  C_FURNACE:   'component_furnace.png',
  C_SPRING:    'component_spring.png',
  C_THUNDER:   'component_thunder.png',
  C_MOON:      'component_moon.png',
  C_RED:       'component_red.png',
};
export function componentIconName(id: string): string {
  return COMPONENT_ICONS[id] ?? 'component_wood.png';
}
```

**`CONTACT_IDS` 同步扩 20 条**（按需求 §9.4 表逐条抄，`sectElder→contact_01`、`official→contact_02`、`magicPatron→contact_03`、`allianceWitness→contact_04`，其余 16 条见 §9.4）。

> `noUnusedLocals` 已开：`RES_ICONS` 等常量都要被函数用到，别留孤儿常量。

### 9.3 顶栏四资源（`GlobalInfoBar.tsx`）

改前：

```tsx
<span className="res" title={lore.tooltips.tainted}><i className="res-icon tainted" /> 因果 <b>{state.resources.tainted}</b></span>
<span className="res" title={lore.tooltips.clean}><i className="res-icon clean" /> 香火 <b>{state.resources.clean}</b></span>
<span className="res"><i className="res-icon merit" /> 功德 <b>{state.resources.merit}</b></span>
<span className="res"><i className="res-icon karma" /> 业障 <b>{state.resources.karma}</b></span>
```

改后（**只把 `<i>` 换成 `<AssetImage>`，`res` 外层的 span 与文案一律不动**）：

```tsx
<span className="res" title={lore.tooltips.tainted}><AssetImage name={resIconName('tainted')} className="res-icon" alt="因果" /> 因果 <b>{state.resources.tainted}</b></span>
<span className="res" title={lore.tooltips.clean}><AssetImage name={resIconName('clean')} className="res-icon" alt="香火" /> 香火 <b>{state.resources.clean}</b></span>
<span className="res"><AssetImage name={resIconName('merit')} className="res-icon" alt="功德" /> 功德 <b>{state.resources.merit}</b></span>
<span className="res"><AssetImage name={resIconName('karma')} className="res-icon" alt="业障" /> 业障 <b>{state.resources.karma}</b></span>
```

CSS **整段替换**（`global.css:141` 起 6 行）：

```css
/* v2.26 CR-28：16px 纯色圆点 → 26px 精细图。原 border-radius/background 必须删干净，否则图标外会套一层彩色圆底（双底） */
.res-icon {
  width: 26px; height: 26px; display: inline-block;
  object-fit: contain; vertical-align: -7px;
}
```

> 原来的 `.res-icon.tainted/.clean/.merit/.karma` 四条 `background` 规则**全部删除**——它们只服务于纯色圆点，留着不会报错但会与图片无关地存在，属于误导性死代码。

### 9.4 天时（3 处）

```tsx
// GlobalInfoBar.tsx：<span>{weather}</span>
<span className="weather"><AssetImage name={weatherIconName(state.month)} className="weather-icon" alt="" />{weather}</span>

// AccountRoom.tsx:141：当前天时
<AssetImage name={weatherIconName(state.month)} className="weather-icon" alt="" /> 当前天时：{weather}

// AlchemyTable.tsx:42：丹房 · 天时（22px 档）
<AssetImage name={weatherIconName(state.month)} className="weather-icon sm" alt="" /> 丹房 · {weather}
```

```css
.weather { display: inline-flex; align-items: center; gap: 5px; }
.weather-icon { width: 26px; height: 26px; object-fit: contain; flex: 0 0 26px; vertical-align: -7px; }
.weather-icon.sm { width: 22px; height: 22px; flex-basis: 22px; }
```

> 天时用的是 `state.month`，**不是** `weatherOf().weather` 的中文串。改文案（比如把「灵雨如酥」改成「酥雨」）不该导致掉图。

### 9.5 品阶标签（3 处 · 必须另立类）

改前（3 处同形）：

```tsx
<span className={`tag q${p.quality} ${p.quality === 6 ? 'peerless' : ''}`} style={{ marginLeft: 6 }}>
  {qualityName(p.quality)}
</span>
```

改后：

```tsx
<span className={`tag quality-tag q${p.quality} ${p.quality === 6 ? 'peerless' : ''}`} style={{ marginLeft: 6 }}>
  <AssetImage name={qualityIconName(p.quality)} className="quality-tag-icon" alt="" />
  {qualityName(p.quality)}
</span>
```

```css
.quality-tag { display: inline-flex; align-items: center; gap: 3px; padding-left: 4px; }
.quality-tag-icon { width: 22px; height: 22px; object-fit: contain; flex: 0 0 22px; }
/* 劣品原本没有底色（.tag.q1 不存在），加图标后仍需一条浅底，否则 22px 图直接压在卡片底上 */
.quality-tag.q1 { background: #efeeea; color: #6b6b66; }
```

> **为什么加 `quality-tag` 这个类而不直接改 `.tag.qN`**：`.tag.q4` 还被「熟客」用（`AccountRoom:58`、`InventoryPanel:99`），`.tag.q2` 被「已选 N 份」（`InventoryPanel:140`）与词条命中数（`InventoryPanel:123`）用。直接给 `.tag.qN` 加 `::before` 或用选择器塞图，「熟客」旁边会长出一枚极品图标。**加了新类，复用处零影响**——这是最小改动面。

### 9.6 左侧导航（`NavRail.tsx`）

`HUB_TABS` / `INNER_LINKS` / `LINKS` 三个数组的渲染函数各自加图标（键分别取 `t.id` / `l.page` / `l.page`）：

```tsx
{/* HUB_TABS */}
<button key={t.id} className={`nav-item ${page === 'hub' && hubTab === t.id ? 'active' : 'ghost'} small`}
  onClick={() => { onNavigate('hub'); onHubTab(t.id); }}>
  <AssetImage name={navIconName(t.id)} className="nav-icon" alt="" />
  <span className="nav-label">{t.label}</span>
</button>

{/* INNER_LINKS 与 LINKS 同理，传 l.page；底部固定按钮传 'month' */}
```

```css
.nav-rail button.nav-item {
  display: flex; align-items: center; gap: 8px;
  white-space: nowrap; overflow: hidden;
}
.nav-icon { width: 24px; height: 24px; object-fit: contain; flex: 0 0 24px; }
.nav-label { overflow: hidden; text-overflow: ellipsis; }
/* 左栏最窄 200px 时 24px 图标 + 文字会挤，小屏直接退回纯文字 */
@media (max-width: 900px) {
  .nav-icon { display: none; }
}
```

> 18 项里两个键名特殊：`page='hub'`（组标题按钮）传 `'hub'`；`page='herbShop'`（药材园）在映射表里对应 `ui_nav_garden.png`；底部「月末账期（自动）」是 disabled 按钮，传 `'month'`。

### 9.7 阵材 7 张接线（A13 · `FormationGrid.tsx`）

改前（`.component-bar` 内，纯文字 chip）：

```tsx
{COMPONENTS.map(c => (
  <button ... className={`component-chip ${selected === c.id ? 'selected' : ''}`} ...>
    {c.name}
  </button>
))}
```

改后：

```tsx
{COMPONENTS.map(c => (
  <button ... className={`component-chip ${selected === c.id ? 'selected' : ''}`} ...>
    <AssetImage name={componentIconName(c.id)} className="component-icon" alt="" />
    <span>{c.name}</span>
  </button>
))}
```

```css
.component-chip { display: inline-flex; align-items: center; gap: 6px; }
.component-icon { width: 32px; height: 32px; object-fit: contain; flex: 0 0 32px; }
```

> 这 7 张是 **256×256 的米白圆盘 + 细边框徽章**（不是透明剪影），圆盘当 chip 图标底色正好，**但不要与 `ui_*` 排在同一行**——一个带底一个透明，同屏会显脏。丹房页只有 `component-chip` 用这组，无混排场景。

### 9.8 `scripts/asset-audit.mjs`（新增 · 防再堆积）

**接口**：`node scripts/asset-audit.mjs`，被 `scripts/selfcheck.mjs` 末尾 `execSync` 调用；自身也注册到 `package.json` 的 `"audit:assets"`。

**实现要点**（约 80~110 行，零依赖，只用 `node:fs` / `node:path`）：

1. **收集引用**
   ```js
   const SRC = walk('src').filter(f => /\.(ts|tsx|js|jsx|json|css)$/.test(f));
   const blob = SRC.map(f => fs.readFileSync(f, 'utf8')).join('\n');
   const literal = new Set((blob.match(/[A-Za-z0-9_]+\.png/g) || []));          // 字面量
   ```
2. **穷举模板**：把 `xxx_${...}.png` 的**前缀**抓出来（正则 `/([a-z][a-z_]*_)\$\{[^}]*\}\.png/g`），对每个前缀按数据源展开成确切文件名：
   | 前缀 | 展开依据 |
   |---|---|
   | `effect_` | `recipes.json` 全部 `effects` 去重 |
   | `quality_` | `1..6` |
   | `odd_p` | `1..8`，补零两位 |
   | `faction_` | `['sect','guild','ghost']` |
   | `quality_frame_` | `2..6` |
   | `visitor_` | `visitorNames.json` 条数 |
   | `servant_` | `recruitNames.json` 条数 |
   | `product_p0` | `1..5` |
   | `garden_` | `['empty','seed','leaf','fruit']` |
   | `${a.id}.png`（无前缀） | `meritActions.json` 的 id 列表，**单独硬编码识别**（正则抓不到无前缀模板，需专门判断含 `${a.id}` 的行） |
   **穷举不到就报 `UNKNOWN_TEMPLATE` 并 exit 1**——宁可让人来看一眼，也不许静默放过（这正是 `quality_1~6` 被误判的成因）。
3. **三向比对**：`引用集` vs `final/` vs `placeholder/`，输出
   - `零引用`（在 final 里有、引用集里没有、且不在 `PENDING` 白名单）→ **失败**
   - `引用但缺文件` → **失败**
   - `final/placeholder 文件名集合不一致` → **失败**
4. **规格校验**：读 PNG 前 26 字节，`IHDR` 宽高 + colorType；
   | 组 | 要求 |
   |---|---|
   | `ui_*` / `contact_*` / `component_*` | 128×128 / 96×120 / 256×256，均 **colorType=6（RGBA）** |
   | 全库 | 无 `colorType=2`（无 alpha）——`portrait_disciple` 就是唯一违规者，删掉后此断言恒成立 |
5. **`PENDING` 白名单**（接线期临时豁免，**接线完成后必须清空**）：
   ```js
   // 接线完成后请删除本数组，让脚本回到"零豁免"状态
   const PENDING = [];   // A13 完成后应为空
   ```
   开发过程中可先填 `['ui_nav_hub.png', ...]` 分批接线；**提交前必须清空**——PENDING 非空说明还有图没接，断言要能反映这个事实。
6. **退出码**：任一失败 `process.exit(1)`，并在末行打印 `图片审计: 通过（引用 N / 在用 N / 零引用 0）`。

### 9.9 断言（写进 selfcheck / ui-audit）

**selfcheck（静态）**
```js
// 需求 §9.2 台账：30 类前缀的实际张数与文档一致
assert(count(/^bg_/) === 20);
assert(count(/^ui_res_/) === 4 && count(/^ui_quality_/) === 6);
assert(count(/^ui_weather_/) === 12 && count(/^ui_nav_/) === 18);
assert(count(/^contact_/) === 20 && count(/^servant_/) === 17);
assert(count(/^component_/) === 7 && count(/^icon_/) === 0);          // icon_* 已删
assert(fs.existsSync(join(final,'portrait_disciple.png')) === false);  // 已删
assert(count(/^quality_/) === 6 && count(/^quality_frame_/) === 5);    // 在用，未被误删
// final 与 placeholder 完全一致
assert(JSON.stringify(finalNames) === JSON.stringify(placeholderNames));
// 40 个 ui 与映射函数一一对应，无重复无遗漏
const mapped = ['tainted','clean','merit','karma'].map(resIconName)
  .concat([1,2,3,4,5,6].map(qualityIconName))
  .concat(Array.from({length:12},(_,i)=>weatherIconName(i+1)))
  .concat(NAV_KEYS.map(navIconName));
assert(new Set(mapped).size === 40 && mapped.every(n => finalNames.includes(n)));
// 20 个 ContactKey 全部命中真图、且互不重复（不落兜底）
const c20 = CONTACT_KEYS.map(contactImageName);
assert(c20.length === 20 && new Set(c20).size === 20 && c20.every(n => finalNames.includes(n)));
// 7 个阵材全部命中
assert(Object.keys(COMPONENTS).length === 7 && COMPONENTS.every(c => finalNames.includes(componentIconName(c.id))));
```

**ui-audit（渲染层 · 需在真页面断言）**
```js
// 顶栏四资源是真图不是 CSS 圆点
const res = await page.$$eval('.topbar .res-icon', els => els.map(e => ({
  tag: e.tagName, w: e.naturalWidth || 0, src: e.getAttribute('src')
})));
assert(res.length === 4 && res.every(r => r.tag === 'IMG' && r.w > 0));
assert(new Set(res.map(r => r.src)).size === 4);
// 天时图标与 state.month 对应（顶栏）
assert(await page.$eval('.weather-icon', e => e.getAttribute('src')).then(s => s.includes('ui_weather_')));
// 导航 18 项各有 1 张、去重 18
const nav = await page.$$eval('.nav-rail .nav-icon', els => els.map(e => e.getAttribute('src')));
assert(nav.length === 18 && new Set(nav).size === 18);
// 品阶标签含图标（去货卷页断言，AccountRoom 主页无成品列表）
// 丹房阵材 7 张
const comp = await page.$$eval('.component-chip .component-icon', els => els.map(e => e.getAttribute('src')));
assert(comp.length === 7 && new Set(comp).size === 7);
// 全站无残留 16px 圆点
assert(await page.$$eval('.res-icon', els => els.every(e => getComputedStyle(e).borderRadius !== '50%')));
```

> **断言落点要选对页面**（v2.19 踩过两次）：品阶标签在「货卷」（`InventoryPanel`）断言，不要放主页；阵材在「丹卷」页断言；导航与顶栏任何页都有。

### 9.10 执行顺序（A13 部分）

1. **删图（已执行，开发只需核对）**：`icon_*` 4 张 + `portrait_disciple` 1 张已从 `final/` 与 `placeholder/` 移除，**归档在 `docs/_archive_v2.26/{final,placeholder}/`**（本项目无 git，故不直接 rm）。核对命令：
   ```bash
   ls public/assets/final | wc -l                      # 期望 218
   ls public/assets/placeholder | wc -l                # 期望 218
   ls public/assets/final | grep -cE '^icon_|^portrait_disciple'   # 期望 0
   ```
2. 改 `assetNames.ts`：加 5 个函数 + `CONTACT_IDS` 扩 20 条；
3. 改 `FormationGrid.tsx` + CSS；
4. 改 6 个图标组件（§9.3~9.6）+ CSS；
5. ~~写 `scripts/asset-audit.mjs`~~ **已完成**（见 §9.11），当前带 `PENDING` 跑通，输出 `在用 155 / 待接线 63 / 零引用 0`；
6. 接线完成后**清空 `PENDING`**，`node scripts/asset-audit.mjs` 必须 `exit 0`；
7. 接进 `selfcheck` **已完成**，跑 `npx tsc --noEmit` + 三脚本；
8. 收尾核对：`final`/`placeholder` 各 **218 张**，§9.2 台账各前缀张数仍对得上（删的 5 张不在台账的"在用"行里）。

### 9.11 已落地记录（2026-12-01）

本节记录 §9.8 的设计稿落地时**实际改了什么**——设计稿有 4 处与源码实际不符，照抄会写出一个"永远通过"或"永远失败"的假脚本，逐条记下来避免下次重犯。

**① 模板正则必须允许前缀不带下划线**

设计稿写的是 `/([a-z][a-zA-Z_]*_)\$\{[^}]*\}\.(png|webp)/g`，要求前缀以 `_` 结尾。但源码里有两个反例：

```
CodexPage.tsx:84   odd_p${String(i + 1).padStart(2, '0')}.png     ← 前缀 odd_p，无尾下划线
assetNames.ts:9    product_p0${n}.png                              ← 前缀 product_p0
```

用设计稿那个正则，这两个前缀抓不到，于是 `odd_p01~08`（8 张）与 `product_p02~05`（4 张）**全被判成零引用**。实际改用：

```js
/([A-Za-z][A-Za-z0-9_]*)`?\$\{[^}]*\}(\.(?:png|webp))/g
```

`product_p01` 因为同时被 `productImageName` 的字面兜底 `'product_p01.png'` 命中，所以只有 02~05 暴露出来——**漏判的 8 张 odd_p 才是真正的烟幕**，它会让脚本看起来"抓到了一些问题"，掩盖掉产品图的漏判。

**② `effect_*` 的数据源不能用 `recipes.json`**

设计稿说按 `recipes.json` 的 `effects` 去重展开。实际该文件的 5 条配方**没有 `effects` 字段**（词条挂在别处），展开得到空集 → 9 张 `effect_*` 全部误判零引用。正确来源是 `codexRewards.json`，其 id 形如 `E_qingxin`，去掉 `E_` 前缀即 `effect_qingxin.png`：

```js
const list = Array.isArray(j) ? j : Object.values(j)[0];
return list.map(x => String(x.id).replace(/^E_/, ''));
```

**③ 「全库禁止 colorType=2」这条断言是错的**

设计稿想用「所有 PNG 必须有 alpha」来防住 `portrait_disciple`（RGB 570 KB）。实测一跑就炸出 4 张：`dock_sect/guild/ghost/road.png` 全是 `colorType=2`。

**这不是缺陷**——`dock_*` 是运单浮窗的满幅底纹，本来就不需要透明。断言改成**只对需要透明底的组强制 RGBA**（`ui_*` / `contact_*` / `component_*`），背景类放行。删掉 `portrait_disciple` 后，这条过宽的断言即使保留也不会报错，但它会为将来每一张新背景图埋一个假警报，所以必须收窄。

**④ `PENDING` 白名单是 63 张显式列表，不是通配**

设计稿只写了「写在脚本内的 `PENDING` 数组」。实现时用三段 `map` 生成显式文件名（`ui_*` 40 + `contact_05~20` 16 + `component_*` 7），**不用 `startsWith` 通配**——通配会让将来任何新入仓的 `ui_xxx` 自动豁免，白名单就变成了摆设。

**验证记录**

```
$ node scripts/asset-audit.mjs
在用 155 / 待接线 63 / 零引用 0
图片审计：通过（在用 155 / 零引用 0 / 规格合规 218 张已校验）   exit 0

$ cp herb_ninglu.png zz_orphan_test.png && node scripts/asset-audit.mjs
✗ 零引用：zz_orphan_test.png                                     exit 1
```

**负向测试必须做**：一个只会输出"通过"的审计脚本比没有更糟——它给人虚假的安全感。接线完成后清空 `PENDING`，再用同样的手法塞一张孤儿图复测一次。

**顺带修掉的两个真实缺陷**

1. `node_modules/electron/path.txt` 内容被写成了带换行的 `electron\n`，导致 `npx electron .` 拼出 `dist/electron\n` 报 `ENOENT`。改为 `electron.exe`（无换行）后正常。**这台机器上跑任何 Electron 调试都会踩到，先修环境再排查业务**。
2. `selfcheck.mjs` 两条断言硬编码 `bg_splash.png` / `bg_title.png`，转 WebP 后必然 FAIL（实测 472 PASS / 2 FAIL）。同步为 `.webp` 后恢复 **474 PASS / 0 FAIL**。

**WebP 转码**的实测数据、质量选型与生成脚本改动，见需求文档 §9.9；本节不重复。
