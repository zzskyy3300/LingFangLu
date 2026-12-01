# 散修灵坊录 · 流程验证版 v2.1 开发文档

> 状态：已实施完毕（2026-11-25；自检 116 PASS / E2E 58 PASS / UI 巡检 27 项全绿）
> 工程根：`C:/Users/zs/WorkBuddy/spaces/2026_11_24_15-02-08/sanxiu-flow-prototype/`

---

## 一、改动文件总览

| # | 文件 | 改动 | 对应 CR |
|---|---|---|---|
| 1 | `src/engine/time.ts` | costOf 移除 PLANT_HERB/HARVEST_PLOT | CR-01 |
| 2 | `src/engine/contracts.ts` | makeContract 交期随机 1~6 月 | CR-02 |
| 3 | `src/engine/state.ts` | doAudit 逾期判定+惩罚；arrive 逾期拒收（contracts.ts） | CR-02 |
| 4 | `src/data/months.json` | 新增 weather / tempMod 字段 | CR-03 |
| 5 | `src/engine/data.ts` | getMonthDef 暴露天气字段；新增 weatherName/tempMod 取值 | CR-03 |
| 6 | `src/engine/alchemy.ts` | 火候判定叠加天气温度修正 | CR-03 |
| 7 | `src/components/AlchemyTable.tsx` | 五行提示 → 天气+炉温提示 | CR-03 |
| 8 | `src/components/AssistantBoy.tsx` | 引路 +「去交货」；idleTip 药圃成熟置顶 | CR-04/05 |
| 9 | `src/data/journeyEvents.json` | baseChance 0.10/0.22 → 0.033/0.073 | CR-06 |
| 10 | `src/data/shipments.json` | daysLong 收紧 | CR-07 |
| 11 | `src/components/ContractBoard.tsx` | 赠品按钮文案（D-4 若选改） | Q-08 |
| 12 | 版本相关 | package.json / 窗口标题 / 存档 version / 设置页 | 交付 |

---

## 二、逐项实现方案

### 2.1 CR-01 种药 0 耗时（time.ts）

```ts
// costOf 中删除以下两行：
case 'PLANT_HERB':
case 'HARVEST_PLOT':
```

删除后二者落入 `default: return 0`。reducer 中 `plant()/harvest()` 逻辑本身不动（garden.ts 已按绝对天数判成熟，跨月自然成立）。

注意：costOf 使用 `randInt(1,2)` 的其余动作（接令/买药/开炉等）不变。

### 2.2 CR-02 交期与逾期（contracts.ts / state.ts）

**生成侧**（contracts.ts → makeContract）：

```ts
dueMonth: state.month + randInt(1, 6),   // 原: state.month
```

- 补货契约（refillContracts）同样生效（复用 makeContract）。
- monthLabel 已支持跨年显示的话直接用；若不支持，`monthLabel(((m - 1) % 12) + 1)` 并在榜文加「次年」前缀——开发时按现有 monthLabel 实现择一，不影响存档结构。
- 存档兼容：旧档契约 dueMonth 不回填，migrate 不改（旧单按旧交期判）。

**逾期判定**（state.ts → doAudit，替换现有「契约跨月作废」段）：

```ts
state.contracts.forEach(c => {
  const overdue = c.dueMonth < state.month;
  if (c.status === 'accepted' && overdue) {
    c.status = 'expired';
    state.reputation -= 5;                        // 方案 A
    applyFaction(state, factionKeyOf(c.faction), -5);
    addMonthLog(state, '榜文逾期', c.title, '逾期作废：声望 -5，关系 -5');
  } else if (c.status === 'available' && overdue) {
    c.status = 'expired';                         // 过期的可接榜文同步下架
  }
  // 交期未过的 accepted：跨月保留（不再一刀切作废）
});
```

> 行为变化点：现状是"月底所有 accepted 一律作废"；新规则改为"只有交期已过的才作废，未到期的跨月继续有效"。这是 CR-02 的核心收益。

**逾期在途运单（contracts.ts → arrive，成功分支内）**：不拒收，改为折价收货：

```ts
const overdue = ct.dueMonth < state.month;
if (overdue) {
  reward = Math.round(reward * 0.5);              // 货物半价卖对方
  state.reputation -= 5;
  applyFaction(state, factionKeyOf(ct.faction), -5);
  // 黑市加成对逾期单不生效；结算走正常 settleReward（按折价后金额）
  // 日志：「逾期抵达，折价收货：声望 -5，关系 -5，报酬 ×50%」
  // ct.status = 'done'（按折价成交），成品照常扣减
}
```

### 2.3 CR-03 天气系统

**months.json** 每条新增 `weather`（名）与 `tempMod`（-10 / 0 / +10）：

| 月 | 现名 | 天气 | tempMod |
|---|---|---|---|
| 1 | 水旺 | 灵雨绵绵 | -10 |
| 2 | 木盛 | 和风拂柳 | 0 |
| 3 | 火旺 | 骄阳似火 | +10 |
| 4 | 土厚 | 沃野蒸腾 | +10 |
| 5 | 金肃 | 金风乍起 | 0 |
| 6 | 月蚀 | 月晦星沉 | 0 |
| 7 | 水旺 | 骤雨初歇 | -10 |
| 8 | 火旺 | 流火铄金 | +10 |
| 9 | 金秋 | 秋高气爽 | 0 |
| 10 | 寒露 | 寒露凝霜 | -10 |
| 11 | 冬藏 | 玄冬闭藏 | -10 |
| 12 | 岁末 | 岁暮安平 | 0 |

**火候与成丹率**（alchemy.ts，已确认：天气只改成丹率 ±5%，不改火候判定）：

```ts
const mod = tempModOf(state.month);            // +10 / 0 / -10
// 火候判定 d = heatDistance(state.brew.heat, recipe.heat) 维持原样
if (mod > 0) { rate += 5; lines.push('炉温偏旺，成丹率 +5%'); }
if (mod < 0) { rate -= 5; lines.push('炉温偏弱，成丹率 -5%'); }
```

- 火候预估文案（heatEstimateText）不改判定，仅在炼丹页补充天气说明。
- 成丹率 clamp 上限 95、下限 40 不变。

**展示**（AlchemyTable.tsx）：删除五行金木水火土提示块，改为：

```
丹房 · 骄阳似火（炉温 +10%，成丹率 +5%）
```

月份五行数值增益（boost/formationBonus）机制全部保留，仅展示层替换。

### 2.4 CR-04 阿墨引路「去交货」（AssistantBoy.tsx）

- 引路数组新增 `{ key: 'deliver', label: '去交货', target: 'contracts' }`（与现有 5 项同构，target 对应账房榜文路由）。
- 面板渲染顺序：话题在前、引路在后，新项排在引路末位。

### 2.5 CR-05 药圃成熟提醒置顶（AssistantBoy.tsx）

idleTip 计算顺序调整为：

1. 药圃成熟（`garden.some(p => p.herbId && absoluteDay(state) >= p.readyDay)`）→「灵田有药材成熟了，公子记得采收。」
2. 债务到期提醒（原逻辑保持）
3. 其余既有话题/提示顺延

### 2.6 CR-06 途中事件率（journeyEvents.json）

```json
"baseChance": { "short": 0.033, "long": 0.073 }
```

heatBonus 0.10、heatThreshold 70、三条事件内容不变。

### 2.7 CR-07 运货时长（已确认：基础天数不动，硬上限 10 天）

- `shipments.json` **不改**：paper 远路 5~7 / hire 3~4 / beast 2~3 维持现状。
- 新增常量 `MAX_SHIPMENT_DAYS = 10`（放 time.ts 或 contracts.ts）：途中事件延迟生效处，延迟后 `totalDays = Math.min(totalDays + delay, MAX_SHIPMENT_DAYS)`；若已达上限，仍触发事件但 days 效果无效（其余效果照常）。

最坏时长 = 7（paper 远路）+ 3（路引 1 + 绕路 2，受上限截断）= **10 天**。

### 2.8 赠品按钮文案（ContractBoard.tsx，D-4）

`试用赠品（混合物）` → `赠礼 · 熟客试用`，并在按钮下加一行 muted 说明「送出 1 份中品以上丹药：关系 +10，锁定熟客单」。

---

## 三、版本升级与打包

1. `package.json` version → 2.1.0；Electron 主进程窗口标题 →「散修灵坊录 · 流程验证版 v2.1」。
2. 存档 `state.version = '2.1'`（migrate 链 2.0 → 2.1 仅透传，无结构迁移）。
3. 设置页/关于文案版本号同步。

## 四、测试与验收计划

| 项 | 内容 |
|---|---|
| tsc | 全量类型检查通过 |
| selfcheck.mjs | 108 条基础上：新增 种药0天 / 交期随机区间 / 逾期作废+纪事 / 天气±10%判定 / 运货上限 断言；修改 事件率相关预期 |
| e2e.cjs | 50 条 E2E 同步：跨月保留 accepted 用例、逾期拒收用例、引路 6 项用例 |
| ui-audit.mjs | 18 页巡检 + 炼丹页天气元素截图核对 |
| 打包 | electron-builder 产出 `release/LingFang_v2.1/LingFang_v2.1.exe`，冒烟启动验证窗口标题 |

## 五、风险与边界

- **跨月保留 accepted** 会改变月底账期节奏（旧版月底清空），E2E 中依赖"月底清空"的断言需重写——已列入测试计划。
- 交期最长 6 个月 + 12 月周期：dueMonth 可能 >12，展示层取模处理，存储保留真实值。
- 天气只影响火候判定，不影响成丹率公式本身；业障扣减、保底规则不动。
- 托管执行器派单不受本次改动影响（dispatch/arrive 签名不变）。
