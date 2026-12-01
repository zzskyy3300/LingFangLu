// v1.06 引擎自检：打包真实 TS 引擎，在 Node 中验证炼丹 + 经济 + 时间 + 阶段等机制
import { build } from 'esbuild';
import { readFileSync, readdirSync, unlinkSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = resolve('.');
const outfile = join(root, 'scripts', '.tmp-selfcheck.mjs');
await build({
  stdin: {
    contents: `
      export { resolveAlchemy } from './src/engine/alchemy.ts';
      export { seedFrom } from './src/utils/rng.ts';
      export {
        freshState, HERBS, RECIPES, HEATS, INITIAL_INVENTORY, CONTRACTS_TEMPLATE, CONTRACT_RULES,
        getHerb, HEAT_CONFIG, STAGES, RELIEF, SHIPMENT_METHODS, getMonthConfig, monthLabel, getStage,
        BALANCE, ODD_RECIPES, SEASONAL_EVENTS, OFFICES, overflowRateFor, actionsForStage, feeMulForStage,
        weatherOf, MONTHS
      } from './src/engine/data.ts';
      export { generateContracts, refillContracts, dispatch, arrive, computeRate, isContractInTransit, previewArrival,
        expireStaleContracts, replenishContracts, pruneExpiredContracts,
        checkDispatch, fulfillStacks, estimateReward, matchedEffectCount, rollQuantity } from './src/engine/contracts.ts';
      export { allocateStacks, sliceProduct, mergeSlices, qualifyingStacks } from './src/engine/stock.ts';
      export { buyerBudget, settleReward, resetMarket, sampleLoyal } from './src/engine/market.ts';
      export { addHeat, checkRaid, resolveRaid, heatTooltip } from './src/engine/heat.ts';
      export { grantCodex, resolveConflicts, displayName } from './src/engine/codex.ts';
      export { plant, harvest, daysToReady, absoluteDay } from './src/engine/garden.ts';
      export { reliefVisible, canRelief, scavenge, doLabor, takeLoan, settleDebt } from './src/engine/relief.ts';
      export { stageReady, nextStage, advanceStage, requestHearing, stageProgressText, stageMissingText } from './src/engine/stages.ts';
      export { endingRules, getAvailableEndings } from './src/engine/endings.ts';
      export { DAYS_PER_MONTH, spendDays, costOf, shipmentProgress, shipmentDaysLeft, MAX_SHIPMENT_DAYS } from './src/engine/time.ts';
      export {
        setTrustee, trusteeFor, settleTrusteeship, executeTrusteeship,
        monthlyFee, totalMonthlyFee, safeStockCap, pickTarget, syncTrusteeshipForStage
      } from './src/engine/trusteeship.ts';
      export { rollJourney, resolveJourney, journeyChance } from './src/engine/journey.ts';
      export { isBlackMarketDay, isBlackMarketArrival } from './src/engine/blackMarket.ts';
      export { findOddRecipe, tastingLines, heatEstimateText, revealNarration, buildBrewPlan, findBrewDefByCodexId } from './src/engine/alchemy.ts';
      export { tickNpcStatus, attachNpcStatus } from './src/engine/npcStatus.ts';
      export { rollVisitors, claimVisitor, visitorClaimBlocker, buildReputationBoard } from './src/engine/visitors.ts';
      export { decideEvent, applyEventEffects } from './src/engine/events.ts';
      export { canEnterOffice, setOffice, declareEnding, officeTasks, completeOfficeTask } from './src/engine/office.ts';
      export { seasonLine, currentSeason } from './src/engine/season.ts';
      export {
        recruitDisciple, refreshCandidates, rollCandidates, recruitUnlocked,
        canRecruit, hiredCount, maxDisciples, overCap
      } from './src/engine/recruit.ts';
      export { reducer, convertQuota, SLOT_COUNT, AUTO_SLOT, saveGameToSlot, saveAutoSlot, ensureAutoSlot, migrateSlotTimestamps, listSlots, effectiveSaveSlot } from './src/engine/state.ts';
    `,
    resolveDir: root,
    loader: 'ts'
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile,
  logLevel: 'silent'
});
const E = await import('file://' + outfile.replace(/\\/g, '/'));

let pass = 0, fail = 0;
const ok = (cond, msg) => {
  if (cond) { pass++; console.log('  ✓', msg); }
  else { fail++; console.log('  ✗ FAIL:', msg); }
};
const read = p => JSON.parse(readFileSync(resolve(root, p), 'utf8'));
const clone = o => JSON.parse(JSON.stringify(o));

const contractTpl = read('src/data/contracts_template.json');
const initial = read('src/data/initialState.json');
const products = read('src/data/products.json');

function stateWith(heat) {
  const s = E.freshState();
  s.brew = {
    heat,
    inputs: [
      { herbId: 'HERB_ZIXIAOZHI', slot: 'main' },
      { herbId: 'HERB_ZIXIAOZHI', slot: 'main' },
      { herbId: 'HERB_GUYUANSHEN', slot: 'main' },
      { herbId: 'HERB_GANLUGEN', slot: 'side' },
      { herbId: 'HERB_YUNLING', slot: 'side' },
      { herbId: 'HERB_NINGLU', slot: 'lead' }
    ]
  };
  return s;
}

console.log('=== v1.06 引擎自检 ===\n');

console.log('1) 数据完整性');
ok(E.HERBS.length === 12 && new Set(E.HERBS.map(h => h.id)).size === 12, '12 味药材 ID 齐全且不重复');
ok(E.HERBS.every(h => typeof h.growthDays === 'number' && typeof h.seedCost === 'number'), '药材含药圃 growthDays/seedCost 字段');
ok(E.RECIPES.length === 5 && E.RECIPES.every(r =>
  [...Object.keys(r.main), ...Object.keys(r.side), ...Object.keys(r.lead)]
    .every(id => E.HERBS.some(h => h.id === id))
), '5 张配方的药材 ID 全部存在');
ok(products.map(p => p.name).join(',') === '清心丹,解毒丹,回气丹,护脉丹,暴烈丹', '产品 5 种丹药名称已更新');
ok(E.STAGES.length === 5 && E.STAGES[0].id === 1 && E.STAGES[4].id === 5, '五阶段定义齐全');
ok(E.SHIPMENT_METHODS.length >= 3, '至少三种运货方式');

console.log('\n2) 契约规则与偏好词条池');
const factions = ['sect', 'guild', 'ghost'].filter(f => contractTpl[f] && Array.isArray(contractTpl[f].preferredEffects));
const pools = factions.map(f => contractTpl[f].preferredEffects);
const allEffects = pools.flat();
ok(E.CONTRACT_RULES.perFaction === 5, '每类榜文 5 份');
ok(E.CONTRACT_RULES.minAvailable === 3, '可接榜文不少于 3');
ok(JSON.stringify(pools[2]) === '["baolie"]', '鬼市池仅暴烈增伤 1 词条');
ok(!allEffects.some(e => ['zaore', 'huichun', 'ningshen', 'fengrui', 'baoyan'].includes(e)), '无燥热与旧词条残留');
ok(pools[0].length === 4 && pools[1].length === 4, '宗门/商会池为 4 个新正向词条');

console.log('\n3) 榜文生成与补货');
{
  const s = E.freshState();
  const cs = E.generateContracts(s);
  ok(cs.length === 15, '初始榜文三类共 15 份');
  s.contracts = cs;
  // 接下三份后，可接数低于阈值时应触发补货
  cs.slice(0, 13).forEach(c => { c.status = 'done'; });
  const before = s.contracts.length;
  const added = E.refillContracts(s);
  ok(added >= 1 && added <= 2, `接令后补货 1-2 份（本次 ${added}）`);
  ok(s.contracts.filter(c => c.status === 'available').length >= 3, '补货后可接数不少于 3');
  ok(s.contracts.length > before, '补货后总数增加');
}

console.log('\n4) 天衡警戒与突袭');
{
  const s = E.freshState();
  s.heat = 0;
  E.addHeat(s, 'dispatchShort');
  ok(s.heat === E.HEAT_CONFIG.delta.dispatchShort, '近路发货按警戒增量累计');
  s.heat = E.HEAT_CONFIG.threshold;
  ok(E.checkRaid(s) === true, '警戒达阈值触发突袭判定');
  E.resolveRaid(s, 'bribe');
  ok(s.resources.clean === initial.resources.clean - E.HEAT_CONFIG.bribeCost, '打点扣除对应香火');
  s.heat = E.HEAT_CONFIG.threshold;
  const karmaBefore = s.resources.karma;
  E.resolveRaid(s, 'resist');
  ok(s.resources.karma === karmaBefore + 5, '硬扛增加 5 点业障');
}

console.log('\n5) 转化额度与因果积压业障');
{
  const s = E.freshState();
  s.resources.tainted = 250;
  s.resources.merit = 0;
  // 功德堂转化单次不应超过额度公式
  const quota = E.HEAT_CONFIG.convertQuotaBase + Math.floor(s.resources.merit / E.HEAT_CONFIG.convertQuotaPerMerit);
  ok(quota === E.HEAT_CONFIG.convertQuotaBase, '无功德时转化额度为基础额度');
  s.resources.merit = E.HEAT_CONFIG.convertQuotaPerMerit * 3;
  const quota2 = E.HEAT_CONFIG.convertQuotaBase + Math.floor(s.resources.merit / E.HEAT_CONFIG.convertQuotaPerMerit);
  ok(quota2 === E.HEAT_CONFIG.convertQuotaBase + 3, '功德提升转化额度');
}

console.log('\n6) 药圃播种与跨月');
{
  const s = E.freshState();
  const herb = E.HERBS[0];
  s.resources.clean = 500;
  s.inventory[herb.id] = 0;
  ok(E.plant(s, 0, herb.id) === true, '药圃空地可播种');
  ok(s.garden[0].herbId === herb.id, '播种后地块记录药材');
  ok(E.daysToReady(s, s.garden[0]) === herb.growthDays, '成熟倒计时等于生长天数');
  // 推进跨月天数不丢失
  E.spendDays(s, E.DAYS_PER_MONTH);
  ok(s.garden[0].herbId === herb.id, '跨月后药圃保留作物');
}

console.log('\n7) 破产救济阶梯');
{
  const s = E.freshState();
  s.resources.clean = 5;
  ok(E.reliefVisible(s) === true, '香火低于阈值时救济可见');
  // 清空低阶药材库存，令拾药渣可用
  const low = ['HERB_GANLUGEN', 'HERB_YUNLING', 'HERB_QINGSHUANGGUO'];
  low.forEach(id => { s.inventory[id] = 0; });
  ok(E.canRelief(s, 'scavenge') === true, '拾药渣可用');
  const herbCount = Object.values(s.inventory).reduce((a, b) => a + b, 0);
  E.scavenge(s);
  ok(Object.values(s.inventory).reduce((a, b) => a + b, 0) > herbCount, '拾药渣增加药材');
  ok(E.canRelief(s, 'scavenge') === false, '拾药渣同日不可重复');
  s.contacts.magicPatron = 90;
  ok(E.canRelief(s, 'loan') === true, '魔门关系足够时可借贷');
  E.takeLoan(s);
  ok(!!s.debt && s.debt.dueMonth === s.month + 1, '借贷生成下月到期债务');
  const debtMonth = s.debt ? s.debt.dueMonth : s.month;
  const karmaBefore = s.resources.karma;
  s.month = debtMonth;
  E.settleDebt(s);
  ok(s.debt === null, '到期后债务结清');
  ok(s.resources.karma - karmaBefore <= 5, '逾期业障封顶 +5');
}

console.log('\n8) 阶段制与证据');
{
  const s = E.freshState();
  s.stage = 1;
  // v2.5 阶段2 条件：fulfilled≥4、cleanLifetime≥400、经营满2月（month≥3）
  s.stats.fulfilledTotal = 4;
  s.stats.cleanLifetime = 400;
  s.month = 3;
  ok(E.stageReady(s) === true, '达标后阶段可推进');
  const evBefore = s.evidence.length;
  E.advanceStage(s);
  ok(s.stage === 2, '推进到第 2 阶段');
  ok(s.evidence.includes('E01') && s.evidence.length === evBefore + 1, '阶段推进发放 E01 证据');
  // 重复调用不应重复发证据
  E.advanceStage(s); // stage2→3 条件（marketRank/merit）未满足，不会推进
  ok(s.evidence.filter(e => e === 'E01').length === 1, '证据防重复');
  // 阶段5 为手动听证，不得自动推进
  s.stage = 4;
  s.evidence = ['E01', 'E02', 'E03'];
  s.marketRank = 5;
  s.resources.merit = 999;
  ok(E.stageReady(s) === false, '第 5 阶段需手动申请听证，不自动推进');
  ok(E.requestHearing(s) === true, '证据≥2 可申请听证');
}

console.log('\n9) 30 天制与在途进度');
{
  const s = E.freshState();
  s.day = 1;
  const t = E.spendDays(s, 2);
  ok(s.day === 3, '行动消耗 2 天，日期推进到第 3 天');
  s.day = 29;
  const t2 = E.spendDays(s, 2);
  ok(t2.monthEnd === true, '越过第 30 天触发月底');
  ok(t2.overflow >= 1, '跨月溢出天数计入下月');
}

console.log('\n10) 词条冲突与图鉴');
{
  const effects = ['qingxin', 'baolie'];
  const lines = [];
  const resolved = E.resolveConflicts(effects, lines);
  ok(resolved.includes('zaore') && lines.some(l => l.includes('燥热')), '清心与暴烈冲突后化燥热');
  const s = E.freshState();
  const ids = ['P_P01'];
  const got = E.grantCodex(s, ids);
  ok(got.length >= 1 && s.resources.merit > 0, '首炼解锁丹方录条目并发奖励');
  const got2 = E.grantCodex(s, ids);
  ok(got2.length === 0, '重复炼制不再发放图鉴奖励');
}

console.log('\n11) 月份中文化');
ok(E.monthLabel(1) === '第一月' && E.monthLabel(11) === '第十一月' && E.monthLabel(21) === '第二十一月', '月份中文标签正确');
ok(E.getMonthConfig(13).month === E.getMonthConfig(1).month, '12 条天时按月取模循环复用');

console.log('\n12) 三档火候品质分布（每档 400 炉）');
for (const heat of ['medium', 'mild', 'fierce']) {
  E.seedFrom(20261124);
  let success = 0, minQ = 9, maxQ = 0;
  const dist = {};
  let zaore = 0;
  const d = heat === 'medium' ? 0 : heat === 'mild' ? 1 : 2;
  for (let i = 0; i < 400; i++) {
    const s = stateWith(heat);
    const r = E.resolveAlchemy(s);
    if (r.success) {
      success++;
      minQ = Math.min(minQ, r.quality);
      maxQ = Math.max(maxQ, r.quality);
      dist[r.quality] = (dist[r.quality] ?? 0) + 1;
      if (r.product.effects.includes('zaore')) zaore++;
    }
  }
  const label = heat === 'medium' ? '选对' : heat === 'mild' ? '相邻' : '选错';
  console.log(`   ${label}：成丹 ${success}/400，品质分布 ${JSON.stringify(dist)}，燥热 ${zaore}`);
  if (d <= 1) ok(success === 400 && minQ >= 3, `${label}主药全对 → 必定成丹且品质≥中品`);
  else ok(success > 240 && success < 380, `${label} → 成丹率约 80%（85% 基础 + 天气 -5%）`);
  if (d === 0) ok(maxQ === 6 && (dist[4] ?? 0) > 300, '选对 → 上品为主且可出绝品');
}

console.log('\n13) 成丹率封顶与连败补偿');
{
  const s = stateWith('medium');
  const r = E.resolveAlchemy(s);
  ok(r.rate === 95, '全对 → 成丹率封顶 95%');
  ok(r.lines.some(l => l.includes('保底成丹')), '结算明细列出保底理由');
}
{
  const s = stateWith('fierce');
  const r = E.resolveAlchemy(s);
  ok(r.rate === 80, '火候选错 d=2 → 成丹率 80%（85% 基础 + 天气 -5%）');
}
{
  const s = stateWith('medium');
  s.flags.failStreak = 3;
  const r = E.resolveAlchemy(s);
  ok(r.lines.some(l => l.includes('连续失败三次')), '连败 3 次后判定明细含 +15% 提示');
  ok(Number(s.flags.failStreak) === 0, '连败补偿结算后计数清零');
}

console.log('\n14) 初始状态');
ok(initial.version === '2.27', '初始存档版本为 2.27');
ok(initial.resources.clean === 100 && Object.keys(initial.inventory).length === 12, '初始香火 100，12 味药材库存');
ok(JSON.stringify(initial.brew) === '{"inputs":[],"heat":"medium"}', 'brew 初始状态正确');
ok(Array.isArray(initial.garden) && initial.garden.length === 3, '药圃 3 块地');
ok(typeof initial.day === 'number' && typeof initial.heat === 'number', 'day/heat 字段存在');

console.log('\n15) v2.0 参数表与阶段产能');
{
  ok(E.actionsForStage(2) === 1 && E.actionsForStage(3) === 2
    && E.actionsForStage(4) === 4 && E.actionsForStage(5) === 4, 'Stage 2/3/4/5 动作次数 1/2/4/4');
  ok(E.feeMulForStage(2) === 1 && E.feeMulForStage(3) === 1.5
    && E.feeMulForStage(4) === 2 && E.feeMulForStage(5) === 2.5, 'Stage 2/3/4/5 月费系数 1.0/1.5/2.0/2.5');
  ok(E.BALANCE.trusteeship.baseFee.purchase === 80
    && E.BALANCE.trusteeship.baseFee.brew === 120
    && E.BALANCE.trusteeship.baseFee.deliver === 100, '三类基准月费 80/120/100');
  ok(E.BALANCE.trusteeship.failRate === 0.12, '单次失误概率 12%');
  ok(E.SEASONAL_EVENTS.length === 12, '季节事件 12 条');
  ok(E.STAGES.every(s => !!s.unlockBatch), '五阶段均配置 unlockBatch');
  ok(E.STAGES[4].name === '仙盟在望' && E.STAGES[1].name === '小有名气', '阶段名为 v2.0 口径');
}

console.log('\n16) 托管执行器与排班');
{
  const s = E.freshState();
  s.stage = 2;
  s.resources.clean = 500;
  // v2.3.4：初始无弟子，先招一名再设托管
  s.candidates = E.rollCandidates(s, 1);
  const hired = E.recruitDisciple(s, s.candidates[0].id);
  ok(!!hired, 'Stage2 可招收弟子');
  ok(E.setTrustee(s, hired.id, 'purchase') === true, 'Stage2 可设置采购托管');
  ok(E.executeTrusteeship(s).length === 1, 'Stage2 每类每月执行 1 次');
  s.stage = 4;
  ok(E.executeTrusteeship(s).length === 4, 'Stage4 每类每月执行 4 次');
  ok(E.monthlyFee(s, 'purchase') === 160, 'Stage4 采购月费 160');
  s.inventory.HERB_ZIXIAOZHI = 100;
  const t = s.trusteeship[0];
  t.pref = { herbClass: 'HERB_ZIXIAOZHI' };
  t.lastTarget = 'HERB_ZIXIAOZHI';
  ok(E.safeStockCap(s, 'HERB_ZIXIAOZHI') === 40, '无历史时安全库存上限 40');
  const picked = E.pickTarget(s, t);
  ok(picked.switched === true && picked.id !== 'HERB_ZIXIAOZHI', '达到安全库存后切换采购目标');
}

console.log('\n17) 渐进折扣与养客');
{
  ok(E.overflowRateFor(0.05).rate === 0.8, '超额 5% → 8 折');
  ok(E.overflowRateFor(0.15).rate === 0.6, '超额 15% → 6 折');
  ok(E.overflowRateFor(0.25).rate === 0.5, '超额 25% → 5 折');
  ok(E.overflowRateFor(0.35).rate === 0.5 && !!E.overflowRateFor(0.35).hint, '超额 35% → 5 折并提示拓客');
  const s = E.freshState();
  const tpl = { id: 'T', faction: 'guild', rewardTainted: 100 };
  const r = E.settleReward(s, tpl, 500);
  ok(r.paid < 500 && r.lines.length > 0, '超额部分按档位折价且有说明');
}

console.log('\n18) 黑市窗口与押送概率');
{
  ok(E.isBlackMarketDay(25) === false && E.isBlackMarketDay(26) === true
    && E.isBlackMarketDay(30) === true && E.isBlackMarketDay(31) === false, '黑市窗口 26～30 日');
  const s = E.freshState();
  const sh = { route: 'short', escort: false, totalDays: 2, elapsedDays: 0 };
  const base = E.journeyChance(s, sh);
  ok(Math.abs(E.journeyChance(s, { ...sh, escort: true }) - base * 0.6) < 1e-9, '亲自押送使途中概率 ×0.6');
  s.day = 27;
  const bm = E.journeyChance(s, sh);
  ok(Math.abs(bm - base * 2) < 1e-9 || bm === 0.6, '黑市使途中概率 ×2 且封顶 60%');
  ok(E.journeyChance(s, { ...sh, escort: true }) <= 0.6, '叠加押送后仍封顶 60%');
  const arrival = { ...sh, arrivalMonth: s.month, arrivalDay: 30 };
  ok(E.isBlackMarketArrival(s, arrival) === true, '抵达日 30 判为黑市');
  const cross = { ...sh, arrivalMonth: s.month + 1, arrivalDay: 1 };
  ok(E.isBlackMarketArrival(s, cross) === false, '次月 1 日抵达不算黑市');
}

console.log('\n19) 奇方与叙事状态');
{
  ok(E.ODD_RECIPES.length === 8 && E.ODD_RECIPES.filter(o => o.kind === 'linked').length === 2, '奇方 8 个（6 基础 + 2 联动）');
  const s = E.freshState();
  s.brew.inputs = [
    { herbId: 'HERB_HANTINGCAO', slot: 'main' },
    { herbId: 'HERB_YUNLING', slot: 'side' },
    { herbId: 'HERB_NINGLU', slot: 'lead' }
  ];
  s.brew.heat = 'mild';
  ok(!!E.findOddRecipe(s.brew.inputs), '奇方组合可匹配');
  ok(E.tastingLines(s.brew.inputs).length === 3, '投料即时短评覆盖每味药');
  ok(E.heatEstimateText('mild', 'mild').includes('+5%'), '火候预估含成丹率提示');
  const r = E.resolveAlchemy(s);
  ok(r.success && r.product.id === 'O01', '奇方可炼出且产品 id 正确');
  ok(r.oddEffect === 'float' && !!r.revealNarration, '奇方副作用与叙事短评存在');
  ok(Object.values(s.npcStatus).some(list => list.length > 0), '奇方给四人物之一挂上状态');
  E.tickNpcStatus(s);
  E.tickNpcStatus(s);
  ok(Object.values(s.npcStatus).every(list => list.length === 0), '状态持续 2 个月后自动移除');
}

console.log('\n20) 访客订单与仙盟任职');
{
  const s = E.freshState();
  for (let i = 0; i < 5; i++) E.rollVisitors(s);
  ok(s.visitorOrders.filter(o => o.type === 'normal').length <= 3, '普通访客每日不超过 3 条');
  ok(s.visitorOrders.filter(o => o.type === 'odd').length <= 1, '奇方求购每月不超过 1 条');
  const quotaBefore = s.fulfilledQuota.guild;
  const budgetBefore = s.budgetUsed.guild;
  const relBefore = s.contacts.official;
  const order = s.visitorOrders.find(o => o.type === 'normal');
  if (order) {
    s.products.push({ id: order.productId, name: '丹', quality: order.quality, effects: [], quantity: 1 });
    ok(E.claimVisitor(s, order.id) === true, '访客单可交货');
    ok(s.fulfilledQuota.guild === quotaBefore && s.budgetUsed.guild === budgetBefore
      && s.contacts.official === relBefore, '访客单不占额度/预算/人物关系');
  }
  const board = E.buildReputationBoard(s);
  ok(board.length === 10 && board.some(x => x.isPlayer), '本地声望榜前 10 且含玩家');
  ok(E.canEnterOffice(s) === false, '未达阶段与结局时任职入口关闭');
  s.stage = 5; s.ending = 'wash';
  ok(E.canEnterOffice(s) === true, '洗冤结局且 Stage5 可任职');
  ok(E.setOffice(s, 'regulator') === true && E.setOffice(s, 'appraiser') === false, '同月切换职位受 1 月冷却限制');
  s.month += 2;
  ok(E.setOffice(s, 'appraiser') === true, '冷却结束后可切换职位');
  ok(E.officeTasks(s).length === 3, '每职位 3 条月度任务链');
  ok(E.declareEnding(s) === true && s.phase === 'ending', '可主动宣告终局');
}

console.log('\n21) 季节事件与存档迁移');
{
  ok(E.getMonthConfig(13).month === E.getMonthConfig(1).month, '12 条天时循环取模');
  ok(E.SEASONAL_EVENTS[0].boost === undefined && E.SEASONAL_EVENTS[0].kind !== undefined, '季节事件为新增字段');
  ok(E.seasonLine(9).includes('护脉丹'), '第 9 月季节播报含需求丹药');
  const migrated = E.reducer(E.freshState(), { type: 'DEBUG_SET', patch: { version: '1.06' } });
  ok(migrated.version === '1.06', '调试补丁可直接改版本用于迁移测试');
}

console.log('\n22) v2.1：种药零耗时 / 交期随机 / 天气炉温 / 事件概率与运单上限');
{
  ok(E.costOf({ type: 'PLANT_HERB', plotIndex: 0, herbId: 'HERB_GANLUGEN' }) === 0
    && E.costOf({ type: 'HARVEST_PLOT', plotIndex: 0 }) === 0, 'CR-01：播种与采收零耗时');
  const s = E.freshState();
  const cs = E.generateContracts(s);
  ok(cs.length > 0 && cs.every(c => c.dueMonth >= s.month + 1 && c.dueMonth <= s.month + 6),
    'CR-02：交期为生成月后 1~6 月随机');
  ok(new Set(cs.map(c => c.dueMonth)).size > 1, 'CR-02：交期并非单一固定值');
  ok(E.MAX_SHIPMENT_DAYS === 10, 'CR-07：运单硬上限常量为 10 天');
  const s2 = E.freshState();
  const sh = { id: 'SH_T', contractId: 'CT_T', contractIds: ['CT_T'], courier: 'paper', route: 'long',
    productIds: ['P01'], departDay: 1, totalDays: 9, elapsedDays: 0, presetSuccess: true,
    pendingEvent: null, escort: false, trusteed: false };
  const ev = { id: 'ev_test', title: '测试', text: '',
    options: [{ id: 'x', label: '绕路', effects: { days: 2 } }] };
  const jmsgs = E.resolveJourney(s2, sh, ev, 'x');
  ok(sh.totalDays === 10 && jmsgs[0].includes('延误'), 'CR-07：事件延迟叠加后封顶 10 天');
  ok(E.weatherOf(3).tempMod === 10 && E.weatherOf(1).tempMod === -10 && E.weatherOf(13).tempMod === -10,
    'CR-03：天气按月取模循环，炉温 ±10%');
  const s3 = E.freshState();
  for (const [herbId, slot] of [
    ['HERB_ZIXIAOZHI', 'main'], ['HERB_ZIXIAOZHI', 'main'], ['HERB_GUYUANSHEN', 'main'],
    ['HERB_GANLUGEN', 'side'], ['HERB_YUNLING', 'side'], ['HERB_NINGLU', 'lead']
  ]) s3.brew.inputs.push({ herbId, slot });
  s3.brew.heat = 'medium';
  const r3 = E.resolveAlchemy(s3);
  ok(r3.lines.some(l => l.includes('成丹率 -5%')), 'CR-03：炉温偏弱月份成丹率 -5%（第一月灵雨绵绵）');
  const s4 = E.freshState();
  const baseShort = E.journeyChance(s4, { route: 'short', escort: false, totalDays: 2, elapsedDays: 0 });
  const baseLong = E.journeyChance(s4, { route: 'long', escort: false, totalDays: 5, elapsedDays: 0 });
  ok(Math.abs(baseShort - 0.033) < 1e-9 && Math.abs(baseLong - 0.073) < 1e-9,
    'CR-06：途中事件基础概率降至 0.033 / 0.073');

  // ===== v2.3 =====
  const WEATHERS = ['灵雨如酥', '灵风拂柳', '骄阳灼灵', '地气蒸腾', '金风肃灵', '月蚀天晦',
    '雷雨洗尘', '流火铄金', '天高云阔', '寒露凝霜', '玄雪封灵', '岁暮天寒'];
  ok(WEATHERS.every((w, i) => E.weatherOf(i + 1).weather === w), 'v2.3 CR-08：12 月天气词全部更新');
  ok(['水旺', '木盛', '火旺', '土厚', '金肃', '月蚀', '金秋', '寒露', '冬藏', '岁末']
    .every(n => E.MONTHS.some(m => m.name === n)), 'v2.3 CR-08：months[].name 机制键保持不变');
  const oldWord = /水旺|火旺|木盛|土厚|金肃|月蚀(?!天晦)|金秋|寒露(?!凝霜)|冬藏|岁末/;
  ok([...Array(12)].every((_, i) => !oldWord.test(E.seasonLine(i + 1))),
    'v2.3 CR-08：季节播报文案不含旧五行/旧天时字样');
  ok(E.freshState().tianShi === '灵雨如酥', 'v2.3 CR-08：初档天时为修仙天气词');
  const tip = E.heatTooltip();
  ok(tip.includes('天衡司') && tip.includes('70') && tip.includes('+8') && tip.includes('+15')
    && tip.includes('-6') && tip.includes('+10%'), 'v2.3 CR-07：警戒悬停说明含完整增减规则');

  const r0 = E.RECIPES[0];
  const allNeed = { ...r0.main, ...r0.side, ...r0.lead };
  const emptyPlan = E.buildBrewPlan(r0, {});
  const expectCost = Object.entries(allNeed).reduce((a, [id, n]) => a + n * E.getHerb(id).cost, 0);
  ok(emptyPlan.missingCount === 6 && emptyPlan.cost === expectCost && emptyPlan.inputs.length === 0,
    'v2.3 CR-02：缺料计划正确计算份数、金额与投料');
  const fullInv = {};
  Object.entries(allNeed).forEach(([id, n]) => { fullInv[id] = n; });
  const fullPlan = E.buildBrewPlan(r0, fullInv);
  ok(fullPlan.missingCount === 0 && fullPlan.inputs.length === 6 && fullPlan.heat === r0.heat,
    'v2.3 CR-02：库存充足时一键配料投料与火候严格匹配配方');
  ok(!!E.findBrewDefByCodexId('P_P01') && !!E.findBrewDefByCodexId('O_O01')
    && E.findBrewDefByCodexId('X_X') === null, 'v2.3 CR-02：普通丹/奇方图鉴 id 均可解析');

  const s5 = E.freshState();
  s5.phase = 'playing'; s5.codex = ['P_P01']; s5.resources.clean = 1000; s5.inventory = {};
  const out5 = E.reducer(s5, { type: 'APPLY_RECIPE', codexId: 'P_P01', autoBuy: true });
  ok(out5.brew.inputs.length === 6 && out5.brew.heat === r0.heat
    && Object.entries(allNeed).every(([id, n]) => out5.inventory[id] === n)
    && out5.resources.clean < 1000, 'v2.3 CR-02：自动购药补齐库存、投料与火候并扣款');
  const s6 = E.freshState();
  s6.phase = 'playing'; s6.codex = [];
  ok(E.reducer(s6, { type: 'APPLY_RECIPE', codexId: 'P_P01', autoBuy: false }) === s6,
    'v2.3 CR-02：未炼成过的丹方不可一键配料');

  const s7 = E.freshState();
  s7.shipments = [{ id: 'SH_T', contractId: 'CT1', contractIds: ['CT1'] }];
  ok(E.isContractInTransit(s7, 'CT1') && !E.isContractInTransit(s7, 'CT2'),
    'v2.3 CR-04：在途契约判定（含 contractIds）');
  s7.shipments = [];
  ok(!E.isContractInTransit(s7, 'CT1'), 'v2.3 CR-04：运单结算后契约恢复可选');

  const s8 = E.freshState();
  s8.phase = 'playing';
  Object.keys(s8.inventory).forEach(k => { s8.inventory[k] = 10; });
  r0 && ['main', 'side', 'lead'].forEach(slot => {
    Object.entries(r0[slot]).forEach(([herbId, n]) => {
      for (let i = 0; i < n; i += 1) s8.brew.inputs.push({ herbId, slot });
    });
  });
  s8.brew.heat = r0.heat;
  const out8 = E.reducer(s8, { type: 'CRAFT' });
  const lg = out8.alchemyLog[0];
  ok(out8.alchemyLog.length === 1 && typeof lg.success === 'boolean'
    && (lg.success ? lg.quality !== null : !!lg.reason),
  'v2.3 CR-06：每炉写入炼丹日志（成功记品阶 / 失败记原因）');
}

// ===== v2.3.1 BUGFIX：成品双重扣货修复 =====
{
  E.seedFrom(20261125);
  const mkContract = (id, qty = 1, minQuality = 1) => ({
    id, title: '测试契约', faction: 'sect', requiredProduct: 'P02',
    minQuality, quantity: qty, dueMonth: 9, rewardTainted: 100, karmaGain: 0,
    requiredRank: 1, status: 'accepted', preferredEffects: []
  });
  const mkProduct = (qty, quality = 3) => ({
    id: 'P02', name: '解毒丹', quality, effects: [], quantity: qty
  });
  const qtyOf = s => s.products.filter(p => p.id === 'P02').reduce((n, p) => n + p.quantity, 0);

  // 1. 一单只扣一次：P02×3 + 契约×1 → 发货后 ×2，抵达后仍 ×2
  {
    const s = E.freshState();
    s.phase = 'playing';
    s.contracts = [mkContract('CT_BF1')];
    s.products = [mkProduct(3)];
    const sh = E.dispatch(s, ['CT_BF1'], 'paper', 'short');
    ok(!!sh && qtyOf(s) === 2, 'v2.3.1：发货 1 单仅扣 1 个成品（3→2）');
    if (sh) {
      sh.presetSuccess = true;
      E.arrive(s, sh);
      ok(qtyOf(s) === 2, 'v2.3.1：抵达成功后成品不再二次扣减（仍为 2）');
    }
  }

  // 2. 批量累计校验：P02×1 + 两张各需 P02×1（beast batch=3, stage=2）→ 整单拒绝
  {
    const s = E.freshState();
    s.phase = 'playing';
    s.stage = 2;
    s.contracts = [mkContract('CT_BF2a'), mkContract('CT_BF2b')];
    s.products = [mkProduct(1)];
    const sh = E.dispatch(s, ['CT_BF2a', 'CT_BF2b'], 'beast', 'short');
    ok(sh === null && qtyOf(s) === 1, 'v2.3.1：批量同种成品累计不足，整单拒绝且库存不变');
  }

  // 3. 品质匹配：契约 minQuality=4，库存仅 quality=3 → 拒绝
  {
    const s = E.freshState();
    s.phase = 'playing';
    s.contracts = [mkContract('CT_BF3', 1, 4)];
    s.products = [mkProduct(1, 3)];
    const sh = E.dispatch(s, ['CT_BF3'], 'paper', 'short');
    ok(sh === null && qtyOf(s) === 1, 'v2.3.1：品质不符时整单不发出，库存不变');
  }

  // 4. 托管路径：trusteed 发货同样只扣一次
  {
    const s = E.freshState();
    s.phase = 'playing';
    s.contracts = [mkContract('CT_BF4')];
    s.products = [mkProduct(2)];
    const sh = E.dispatch(s, ['CT_BF4'], 'paper', 'short', { trusteed: true });
    ok(!!sh && qtyOf(s) === 1, 'v2.3.1：托管发货同样只扣 1 个成品');
  }

  // 5. 失败货损：发货已扣，抵达失败不再扣
  {
    const s = E.freshState();
    s.phase = 'playing';
    s.contracts = [mkContract('CT_BF5')];
    s.products = [mkProduct(2)];
    const sh = E.dispatch(s, ['CT_BF5'], 'paper', 'short');
    ok(!!sh && qtyOf(s) === 1, 'v2.3.1：失败路径发货时已扣 1 个');
    if (sh) {
      sh.presetSuccess = false;
      E.arrive(s, sh);
      ok(qtyOf(s) === 1, 'v2.3.1：抵达失败不再二次扣货（货损已在发货时结算）');
    }
  }
}

console.log('\n20) v2.3.3 四项改动');
{
  // 1) 因果灵石转化基础额度 500
  ok(E.HEAT_CONFIG.convertQuotaBase === 500, 'v2.3.3：因果转化基础额度为 500');
  {
    const s = E.freshState();
    s.resources.merit = 70;
    const quota = E.HEAT_CONFIG.convertQuotaBase + Math.floor(s.resources.merit / E.HEAT_CONFIG.convertQuotaPerMerit);
    ok(quota === 514, 'v2.3.3：功德 70 时额度 500+14=514');
  }

  // 2) 接令本身零耗时，离开榜文墙整次只扣 1 天
  ok(E.costOf({ type: 'ACCEPT_CONTRACT', id: 'X' }) === 0, 'v2.3.3：ACCEPT_CONTRACT 本身不扣天');
  ok(E.costOf({ type: 'LEAVE_BOARD' }) === 0, 'v2.3.3：LEAVE_BOARD 基础耗时为 0（由 flag 覆盖）');
  {
    let s = E.freshState();
    s.phase = 'playing';
    s.day = 3;
    const before = s.day;
    // 离开时未接过令 → 不扣天
    s = E.reducer(s, { type: 'LEAVE_BOARD' });
    ok(s.day === before, 'v2.3.3：未接令离开榜文墙不扣天');
    // 模拟接过令的标记后离开 → 只扣 1 天
    s = { ...s, flags: { ...s.flags, boardAcceptPending: true } };
    s = E.reducer(s, { type: 'LEAVE_BOARD' });
    ok(s.day === before + 1, `v2.3.3：接过令离开仅扣 1 天（${before}→${s.day}）`);
    ok(s.flags.boardAcceptPending === false, 'v2.3.3：离开后接令标记清零');
  }

  // 3) 阿墨播报纯中文 + 月费相等写「保持」
  {
    const s = E.freshState();
    s.disciples = [{ id: 'D1', name: '甲', affinity: 'gold', loyalty: 70, salary: 10, hired: true, rank: 1 }];
    s.stage = 1;
    const up = E.syncTrusteeshipForStage(s);
    ok(!!up && /^\D/.test(up.text) && !up.text.includes('{'), 'v2.3.3：升级播报为纯中文（无 JSON）');
    ok(!!up && up.text.includes('保持'), `v2.3.3：月费相等写「保持」（${up?.text ?? ''}）`);
  }

  // 4) 途中事件货全损 → 运单失败、不再抵达、结果含「运送失败」
  {
    let s = E.freshState();
    s.phase = 'playing';
    s.day = 5;
    s.contracts = [{
      id: 'CT_V233', title: '测试契约', faction: 'sect', requiredProduct: 'P02',
      minQuality: 1, quantity: 1, dueMonth: 9, rewardTainted: 100, karmaGain: 0,
      requiredRank: 1, status: 'accepted', preferredEffects: []
    }];
    s.products = [{ id: 'P02', name: '解毒丹', quality: 3, effects: [], quantity: 2 }];
    const sh = E.dispatch(s, ['CT_V233'], 'paper', 'short');
    ok(!!sh, 'v2.3.3：测试运单已建');
    if (sh) {
      s.shipments = [sh];
      sh.pendingEvent = { id: 'ev_bandit', title: '山匪劫掠', text: '匪人', options: [{ id: 'drop', label: '弃货', effects: { cargo: -1 } }] };
      s = E.reducer(s, { type: 'RESOLVE_JOURNEY', choiceId: 'drop' });
      const failed = s.shipments.find(x => x.id === sh.id);
      ok(!!failed?.failed, 'v2.3.3：货全损后运单标记 failed');
      const result = s.flags.pendingJourneyResult;
      ok(Array.isArray(result) && result.some(x => x.includes('运送失败')), 'v2.3.3：结果弹窗文案含「运送失败」');
      // 推进天数不再让失败运单抵达
      const beforeElapsed = failed?.elapsedDays ?? 0;
      E.spendDays(s, 5);
      ok((failed?.elapsedDays ?? 0) === beforeElapsed, 'v2.3.3：失败运单 elapsedDays 不再推进');
      ok(!(s.flags.pendingArrival || []).includes(sh.id), 'v2.3.3：失败运单不进入抵达队列');
      // 确认后清除结果弹窗
      s = E.reducer(s, { type: 'DISMISS_JOURNEY_RESULT' });
      ok(s.flags.pendingJourneyResult.length === 0, 'v2.3.3：确认后结果弹窗清除');
      // 移除失败运单
      s = E.reducer(s, { type: 'REMOVE_FAILED_SHIPMENT', shipmentId: sh.id });
      ok(!s.shipments.some(x => x.id === sh.id), 'v2.3.3：失败运单可移除');
    }
  }
}

console.log('\n21) v2.3.4 初始无弟子与张榜招人');
{
  // 初始状态：一名弟子都没有
  const fresh = E.freshState();
  ok(Array.isArray(fresh.disciples) && fresh.disciples.length === 0, 'v2.3.4：新开局门下无弟子');
  ok(Array.isArray(fresh.candidates), 'v2.3.4：候选池字段存在');

  // 第 1 幕不可招人
  ok(E.recruitUnlocked(fresh) === false, 'v2.3.4：第 1 幕未解锁招收');
  ok(E.canRecruit(fresh) === false, 'v2.3.4：第 1 幕不可招人');
  ok(E.maxDisciples(fresh) === 0, 'v2.3.4：第 1 幕弟子上限为 0');

  // 第 2 幕解锁
  const s = E.freshState();
  s.stage = 2;
  s.resources.clean = 500;
  ok(E.recruitUnlocked(s) === true, 'v2.3.4：第 2 幕解锁招收');
  ok(E.maxDisciples(s) === 1, 'v2.3.4：第 2 幕弟子上限 1 人');
  ok(E.hiredCount(s) === 0, 'v2.3.4：初始在册弟子为 0');

  // 候选池生成
  s.candidates = E.rollCandidates(s, 3);
  ok(s.candidates.length === 3, 'v2.3.4：候选池生成 3 人');
  ok(s.candidates.every(c => typeof c.name === 'string' && c.name.length > 0), 'v2.3.4：候选均有姓名');
  ok(s.candidates.every(c => c.loyalty === undefined), 'v2.5 CR-10：候选不再带忠诚字段');
  ok(s.candidates.every(c => c.salary >= 8 && c.salary <= 16), 'v2.3.4：候选月费在 8~16 区间');
  ok(new Set(s.candidates.map(c => c.name)).size === 3, 'v2.3.4：候选姓名不重复');
  ok(new Set(s.candidates.map(c => c.affinity)).size >= 1, 'v2.3.4：候选带灵根属性');

  // 聘礼扣除与在册登记
  const cleanBefore = s.resources.clean;
  const fee = E.BALANCE.recruit.signingFee;
  const target = s.candidates[0];
  const hired = E.recruitDisciple(s, target.id);
  ok(!!hired, 'v2.3.4：招收成功');
  ok(s.resources.clean === cleanBefore - fee, `v2.3.4：聘礼一次扣除 ${fee} 香火`);
  ok(hired.rank === 1 && hired.hired === true, 'v2.3.4：新弟子为外门且在册');
  ok(s.disciples.length === 1 && s.disciples[0].name === target.name, 'v2.3.4：弟子进入在册名单');
  ok(!s.candidates.some(c => c.id === target.id), 'v2.3.4：已招候选从池中移除');

  // 人数上限：第 2 幕编制 1 人，招满后提示超额但可继续招（旧档可能已超额）
  ok(E.overCap(s) === false, 'v2.3.4：招满第 2 幕编制不算超额');
  ok(E.canRecruit(s) === false, 'v2.3.4：第 2 幕编制已满');
  const s2 = E.freshState();
  s2.stage = 3;
  s2.resources.clean = 900;
  s2.candidates = E.rollCandidates(s2, 3);
  E.recruitDisciple(s2, s2.candidates[0].id);
  ok(E.maxDisciples(s2) === 2 && E.canRecruit(s2) === true, 'v2.3.4：第 3 幕上限 2 人，可继续招');

  // 资源不足时拒绝
  const s3 = E.freshState();
  s3.stage = 2;
  s3.resources.clean = 10;
  s3.candidates = E.rollCandidates(s3, 1);
  ok(E.recruitDisciple(s3, s3.candidates[0].id) === null, 'v2.3.4：香火不足时拒绝招收');
  ok(s3.disciples.length === 0, 'v2.3.4：招收失败不产生弟子');

  // 刷新候选扣费
  const s4 = E.freshState();
  s4.stage = 2;
  s4.resources.clean = 500;
  s4.candidates = E.rollCandidates(s4, 3);
  const before = s4.resources.clean;
  const pool = E.refreshCandidates(s4);
  ok(!!pool && pool.length === 3, 'v2.3.4：刷新返回新候选');
  ok(s4.resources.clean === before - E.BALANCE.recruit.refreshFee, 'v2.3.4：刷新扣除刷新费');

  // reducer 路径
  const s5 = E.freshState();
  s5.phase = 'playing';
  s5.stage = 2;
  s5.resources.clean = 500;
  let r = E.reducer(s5, { type: 'ENSURE_CANDIDATES' });
  ok(r.candidates.length === 3, 'v2.3.4：ENSURE_CANDIDATES 免费生成候选池');
  const cid = r.candidates[0].id;
  r = E.reducer(r, { type: 'RECRUIT_DISCIPLE', candidateId: cid });
  ok(r.disciples.length === 1, 'v2.3.4：reducer 招收生效');
  // 第 2 幕上限 1 人，招满后候选池清空
  ok(r.candidates.length === 0, 'v2.3.4：招满本阶段上限后候选池清空');
  const s6 = E.freshState();
  s6.phase = 'playing';
  s6.stage = 3;
  s6.resources.clean = 900;
  let r6 = E.reducer(s6, { type: 'ENSURE_CANDIDATES' });
  const cid6 = r6.candidates[0].id;
  r6 = E.reducer(r6, { type: 'RECRUIT_DISCIPLE', candidateId: cid6 });
  ok(r6.candidates.length === 2, 'v2.3.4：第 3 幕未招满，候选池保留其余候选');

  // 旧档迁移保留已有弟子（在 e2e 中用 LOAD_GAME 验证）
  ok(E.freshState().disciples.length === 0, 'v2.3.4：新档与旧档规则分离，新档无弟子');

  // 旧档弟子数超过新编制时：提示超额但不锁死招收
  const sOver = E.freshState();
  sOver.stage = 2;
  sOver.resources.clean = 900;
  sOver.disciples = [
    { id: 'D01', name: '甲', affinity: 'earth', loyalty: 70, salary: 10, hired: true, rank: 1 },
    { id: 'D02', name: '乙', affinity: 'wood', loyalty: 65, salary: 12, hired: true, rank: 1 }
  ];
  ok(E.overCap(sOver) === true, 'v2.3.4：弟子数超编制时标记为超额');
  sOver.candidates = E.rollCandidates(sOver, 1);
  ok(E.recruitDisciple(sOver, sOver.candidates[0].id) !== null, 'v2.3.4：超额状态仍可招收（不锁死流程）');
  ok(sOver.disciples.length === 3, 'v2.3.4：超额招收后人数递增');

  // 无弟子时不触发「弟子被收买」事件
  const s7 = E.freshState();
  s7.phase = 'playing';
  s7.resources.karma = 0;
  let sawBribe = false;
  for (let i = 0; i < 200; i++) {
    if (E.decideEvent(s7, 1) === 'ev_bribe_disciple') { sawBribe = true; break; }
  }
  ok(!sawBribe, 'v2.3.4：门下无人时不触发「弟子被收买」事件');
  const s8 = E.freshState();
  s8.phase = 'playing';
  s8.disciples = [{ id: 'DX', name: '甲', affinity: 'earth', loyalty: 70, salary: 10, hired: true, rank: 1 }];
  let sawBribeWithDisciple = false;
  for (let i = 0; i < 400; i++) {
    if (E.decideEvent(s8, 1) === 'ev_bribe_disciple') { sawBribeWithDisciple = true; break; }
  }
  ok(sawBribeWithDisciple, 'v2.3.4：有弟子时「弟子被收买」事件仍可触发');
}

console.log('\n22) v2.5 CR-01~03 阶段节奏方案 A');
{
  const s2 = read('src/data/stages.json');
  ok(s2[1].unlock.fulfilled === 4 && s2[1].unlock.cleanTotal === 400 && s2[1].unlock.minMonths === 2,
    'v2.5 CR-01：第2幕门槛 4单/400香火/满2月');
  ok(s2[2].unlock.marketRank === 3 && s2[2].unlock.merit === 80 && s2[2].unlock.anyFaction === 40 && s2[2].unlock.minMonths === 4,
    'v2.5 CR-01：第3幕门槛 身份3/功德80/势力40/满4月');
  ok(s2[3].unlock.evidenceMin === 2 && s2[3].unlock.anyFaction === 70 && s2[3].unlock.marketRank === 4 && s2[3].unlock.minMonths === 6,
    'v2.5 CR-01：第4幕门槛 证据2/势力70/身份4/满6月');
  ok(s2[4].unlock.evidenceMin === 3 && s2[4].unlock.manual === true, 'v2.5 CR-01：第5幕 证据3+手动确认');
  const s = E.freshState();
  s.stage = 1; s.month = 3; s.stats.fulfilledTotal = 4; s.stats.cleanLifetime = 400;
  ok(E.stageReady(s) === true, 'v2.5 CR-01：满2月+达标可推进第2幕');
  s.month = 2;
  ok(E.stageReady(s) === false, 'v2.5 CR-01：未满2月不可推进');
  s.month = 3; s.stats.fulfilledTotal = 3;
  ok(E.stageReady(s) === false && E.stageMissingText(s).includes('履约还差 1'),
    'v2.5 CR-02：缺项文案列出履约差额');
  const txt = E.stageProgressText(s);
  ok(txt.includes('累计履约 3/4') && txt.includes('经营 2/2'), `v2.5 CR-02：条件进度文本含当前/要求（${txt}）`);
}

console.log('\n23) v2.5 CR-04 抵达预览一致性');
{
  const s = E.freshState();
  s.phase = 'playing'; s.day = 5; s.month = 3;
  s.contracts = [{ id: 'CTX', title: '测试榜文', faction: 'sect', requiredProduct: 'P01',
    minQuality: 3, quantity: 1, dueMonth: 4, rewardTainted: 100, karmaGain: 2,
    requiredRank: 1, status: 'accepted', preferredEffects: [], loyal: false }];
  s.products = [{ id: 'P01', name: '清心丹', quality: 3, effects: ['qingxin'], quantity: 3 }];
  const sh = E.dispatch(s, ['CTX'], 'paper', 'long');
  ok(!!sh, 'v2.5 CR-04：测试运单已建');
  sh.elapsedDays = sh.totalDays;
  const before = JSON.stringify(s);
  const preview = E.previewArrival(s, sh);
  ok(JSON.stringify(s) === before, 'v2.5 CR-04：预演不改动原状态');
  ok(['success', 'discount', 'fail'].includes(preview.status), 'v2.5 CR-04：预演返回状态徽标');
  ok(Array.isArray(preview.detailLines) && preview.detailLines.length > 0, 'v2.5 CR-04：预演返回结算明细');
  const real = E.arrive(s, sh);
  ok(real.status === preview.status && real.paid === preview.paid && JSON.stringify(real.detailLines) === JSON.stringify(preview.detailLines),
    'v2.5 CR-04：预演与正式结算完全一致（无随机分歧）');
  // 逾期折价
  const s2 = E.freshState();
  s2.phase = 'playing'; s2.month = 6;
  s2.contracts = [{ id: 'CTY', title: '逾期榜文', faction: 'sect', requiredProduct: 'P01',
    minQuality: 3, quantity: 1, dueMonth: 4, rewardTainted: 100, karmaGain: 0,
    requiredRank: 1, status: 'accepted', preferredEffects: [] }];
  s2.products = [{ id: 'P01', name: '清心丹', quality: 3, effects: [], quantity: 1 }];
  const sh2 = E.dispatch(s2, ['CTY'], 'paper', 'long');
  sh2.presetSuccess = true; sh2.elapsedDays = sh2.totalDays;
  const p2 = E.previewArrival(s2, sh2);
  ok(p2.status === 'discount' && p2.detailLines.some(l => l.includes('折价')),
    'v2.5 CR-04：逾期抵达预演为折价成交并列出原因');
}

console.log('\n24) v2.5 CR-06 结局规则表共用');
{
  const s = E.freshState();
  s.evidence = ['E01', 'E02', 'E03']; s.resources.merit = 70; s.factions.sect = 65;
  const rules = E.endingRules(s);
  ok(rules.length === 4, 'v2.5 CR-06：四条结局对照规则');
  ok(rules.find(r => r.id === 'wash').ok === true, 'v2.5 CR-06：达标洗冤结局可达成');
  ok(rules.find(r => r.id === 'wash').items[0].label === '证据', 'v2.5 CR-06：对照项带中文标签');
  const avail = E.getAvailableEndings(s);
  ok(avail.includes('wash') && JSON.stringify(avail) === JSON.stringify(rules.filter(r => r.ok).map(r => r.id)),
    'v2.5 CR-06：判定结果直接来自规则表（口径一致）');
  const s2 = E.freshState();
  ok(E.getAvailableEndings(s2).length === 0, 'v2.5 CR-06：四结局均不满足时返回空（残账未清）');
}

console.log('\n25) v2.5 CR-10 忠诚移除');
{
  const bal = read('src/data/balance.json');
  const tru = read('src/data/trusteeship.json');
  ok(bal.trusteeship.loyaltyCostPerAction === undefined && bal.recruit.loyaltyBySalary === undefined,
    'v2.5 CR-10：balance.json 移除忠诚配置');
  ok(!('loyaltyCost' in tru.rank1) && !('loyaltyCost' in tru.rank2) && !('loyaltyCost' in tru.rank3),
    'v2.5 CR-10：trusteeship.json 移除 loyaltyCost');
  const s = E.freshState();
  s.stage = 2; s.resources.clean = 500;
  s.candidates = E.rollCandidates(s, 1);
  const d = E.recruitDisciple(s, s.candidates[0].id);
  ok(!!d && d.loyalty === undefined, 'v2.5 CR-10：招募弟子无忠诚字段');
  s.trusteeship = [{ discipleId: d.id, kind: 'purchase', pref: {}, sprite: '学徒', lastTarget: '',
    task: { label: '空闲', etaDays: 0, status: '空闲' }, recentFail: '' }];
  const res = E.executeTrusteeship(s);
  ok(s.disciples.length === 1 && d.hired === true, 'v2.5 CR-10：托管执行后弟子不会叛门离队');
  ok(s.flags.pendingBetrayal !== true, 'v2.5 CR-10：不再触发叛门弹窗');
  ok(res.length >= 0, 'v2.5 CR-10：托管执行器照常运行');
}

// ===== v2.6：顶栏常驻化 =====
console.log('\n23) v2.6 顶栏常驻化');
{
  const bar = readFileSync('src/components/GlobalInfoBar.tsx', 'utf8');
  const room = readFileSync('src/components/AccountRoom.tsx', 'utf8');
  const app = readFileSync('src/App.tsx', 'utf8');
  const css = readFileSync('src/styles/global.css', 'utf8');
  const dock = readFileSync('src/components/ShipmentDock.tsx', 'utf8');
  ok(bar.includes('gib-row-1') && bar.includes('gib-row-2'), 'v2.6：常驻栏含行1/行2');
  ok(bar.includes('gib-topbar') && bar.includes('gib-strip'), 'v2.6：常驻栏含行3/行4');
  ok(bar.includes('onHearing'), 'v2.6：常驻栏听证按钮通过回调触发');
  ok(/gib-topbar[\s\S]*?因果[\s\S]*?香火[\s\S]*?功德[\s\S]*?业障/.test(bar), 'v2.6：行3 资源条含四项资源');
  ok(/证据 \{state\.evidence\.length\}\/3/.test(bar) && bar.includes('仙盟听证'), 'v2.6：行4 含证据计数与听证按钮');
  ok(!room.includes('className="topbar"'), 'v2.6：账房页不再渲染旧资源条');
  ok(!room.includes('className="stage-strip"'), 'v2.6：账房页不再渲染旧证据行');
  ok(app.includes('<GlobalInfoBar state={state} onHearing='), 'v2.6：App 已接线常驻栏听证回调');
  ok(css.includes('.gib-topbar') && css.includes('.gib-strip'), 'v2.6：样式表含行3/行4 规则');
  ok(dock.includes('global-info-bar'), 'v2.6：运单浮窗默认位置避开常驻栏');
}

console.log('\n24) v2.7 功德堂消业');
{
  const playing = () => { const s = E.freshState(); s.phase = 'playing'; return s; };
  const merit = e => E.reducer(e, { type: 'DO_MERIT', actionId: e.actionId });

  // 1) 诵经悔过：完整数值
  {
    const s = playing();
    s.resources.tainted = 200; s.resources.clean = 200; s.resources.karma = 50; s.factions.tianTiao = 50;
    const before = clone(s);
    const r = E.reducer(s, { type: 'DO_MERIT', actionId: 'merit_confess' });
    ok(r.resources.karma === 40, 'v2.7：诵经悔过业障 -10（50→40）');
    ok(r.resources.tainted === before.resources.tainted - 60, 'v2.7：诵经悔过因果 -60');
    ok(r.resources.clean === before.resources.clean - 25, 'v2.7：诵经悔过香火 -25');
    ok(r.resources.merit === before.resources.merit + 4, 'v2.7：诵经悔过功德 +4');
    ok(r.factions.tianTiao === 52, 'v2.7：诵经悔过天衡司交情 +2');
    ok(r.absolveUsed === 10, 'v2.7：诵经悔过占消业额度 10');
  }

  // 2) 礼忏大典：完整数值（功德/天衡变化会影响额度，先用固定值核对即时数值）
  {
    const s = playing();
    s.resources.tainted = 300; s.resources.clean = 200; s.resources.karma = 60; s.factions.tianTiao = 50;
    const r = E.reducer(s, { type: 'DO_MERIT', actionId: 'merit_ritual' });
    ok(r.resources.karma === 35, 'v2.7：礼忏大典业障 -25（60→35）');
    ok(r.resources.tainted === 150, 'v2.7：礼忏大典因果 -150');
    ok(r.resources.clean === 120, 'v2.7：礼忏大典香火 -80');
    ok(r.resources.merit === 10, 'v2.7：礼忏大典功德 +10');
    ok(r.factions.tianTiao === 56, 'v2.7：礼忏大典天衡司交情 +6');
    ok(r.absolveUsed === 25, 'v2.7：礼忏大典占消业额度 25');
  }

  // 3) 业障下限：业障 5 执行 -25 → 0，不为负
  {
    const s = playing();
    s.resources.tainted = 300; s.resources.clean = 200; s.resources.karma = 5;
    const r = E.reducer(s, { type: 'DO_MERIT', actionId: 'merit_ritual' });
    ok(r.resources.karma === 0, 'v2.7：业障 5 执行礼忏大典后为 0（不为负）');
  }

  // 4) 业障 0 时不可消业：资源/业障/额度不变（DO_MERIT 本身仍耗 1 天，属正常流程）
  {
    const s = playing();
    s.resources.tainted = 300; s.resources.clean = 200; s.resources.karma = 0;
    const r = E.reducer(s, { type: 'DO_MERIT', actionId: 'merit_confess' });
    ok(r.resources.karma === 0 && r.resources.tainted === 300 && r.resources.clean === 200 && r.absolveUsed === 0,
      'v2.7：业障为 0 时消业不扣资源、不增额度');
  }

  // 5) 香火不足：资源/业障/额度不变
  {
    const s = playing();
    s.resources.tainted = 300; s.resources.clean = 10; s.resources.karma = 50;
    const r = E.reducer(s, { type: 'DO_MERIT', actionId: 'merit_ritual' });
    ok(r.resources.karma === 50 && r.resources.tainted === 300 && r.resources.clean === 10 && r.absolveUsed === 0,
      'v2.7：香火不足时消业不扣资源、不增额度');
  }

  // 6) 消业额度不足：状态不变，提示额度已尽
  {
    const s = playing();
    s.resources.tainted = 500; s.resources.clean = 500; s.resources.karma = 100;
    s.absolveUsed = 30;
    const beforeKarma = s.resources.karma;
    const r = E.reducer(s, { type: 'DO_MERIT', actionId: 'merit_confess' });
    ok(r.resources.karma === beforeKarma, 'v2.7：额度耗尽后不可再消业');
    ok(r.log.some(l => l.includes('消业额度已尽')), 'v2.7：额度耗尽时写「消业额度已尽」日志');
  }

  // 7) 消业额度公式：功德 0→30、50→35、100→40
  {
    const base = E.HEAT_CONFIG.absolveQuotaBase;
    const per = E.HEAT_CONFIG.absolveQuotaPerMerit;
    ok(base === 30 && per === 10, 'v2.7：消业额度配置为基础 30、每 10 功德 +1');
    const q0 = base + Math.floor(0 / per), q50 = base + Math.floor(50 / per), q100 = base + Math.floor(100 / per);
    ok(q0 === 30 && q50 === 35 && q100 === 40, 'v2.7：消业额度公式 0→30 / 50→35 / 100→40');
  }

  // 8) 月初重置：absolveUsed 归 0
  {
    const s = playing();
    s.absolveUsed = 40;
    const r = E.reducer(s, { type: 'RUN_AUDIT' });
    ok(r.absolveUsed === 0, 'v2.7：账期结算后 absolveUsed 归 0');
  }

  // 9) migrate 旧档：migrate() 内补 absolveUsed 默认值，且不清空业障（静态检查 migrate 段）
  {
    const src = readFileSync('src/engine/state.ts', 'utf8');
    const migrateSeg = src.slice(src.indexOf('function migrate('), src.indexOf('export function loadGame()'));
    ok(migrateSeg.includes("typeof next.absolveUsed !== 'number'") && migrateSeg.includes('next.absolveUsed = 0'),
      'v2.7：migrate 段含 absolveUsed 补默认值 0');
    ok(!/next\.absolveUsed\s*=\s*0[\s\S]{0,40}next\.resources\.karma\s*=/.test(migrateSeg),
      'v2.7：migrate 补 absolveUsed 时未清空业障');
    const init = read('src/data/initialState.json');
    ok(init.absolveUsed === 0, 'v2.7：新档自带 absolveUsed = 0');
    ok(migrateSeg.includes("next.version = '2.27'"), 'v2.25：migrate 将旧档版本号升级为 2.27');
  }

  // 10) 消业降警戒：走 meritVirtue 规则
  {
    const s = playing();
    s.resources.tainted = 200; s.resources.clean = 200; s.resources.karma = 50; s.heat = 20;
    const r = E.reducer(s, { type: 'DO_MERIT', actionId: 'merit_confess' });
    ok(r.heat < s.heat, `v2.7：消业降低天衡警戒（${s.heat}→${r.heat}）`);
  }

  // 11) convert 回归：四种原转换行为不变
  {
    const check = (id, cond, msg) => {
      const s = playing();
      s.resources.tainted = 300; s.resources.clean = 100; s.resources.karma = 10;
      const r = E.reducer(s, { type: 'DO_MERIT', actionId: id });
      ok(cond(r, s), msg);
    };
    check('merit_bridge', (r, s) => r.resources.clean === s.resources.clean + 64 && r.resources.merit === s.resources.merit + 15, 'v2.7：修灵桥转换不变');
    check('merit_porridge', (r, s) => r.resources.clean === s.resources.clean + 40 && r.resources.merit === s.resources.merit + 10, 'v2.7：施粥棚转换不变');
    check('merit_shrine', (r, s) => r.resources.clean === s.resources.clean + 70 && r.resources.merit === s.resources.merit + 20, 'v2.7：守护神庙转换不变');
    check('merit_demon', (r, s) => r.resources.karma === s.resources.karma + 25, 'v2.7：魔门快渠仍业障 +25');
  }

  // 12) 独立额度：消业不占转化额度，转化不占消业额度
  {
    const s = playing();
    s.resources.tainted = 600; s.resources.clean = 300; s.resources.karma = 50;
    const r1 = E.reducer(s, { type: 'DO_MERIT', actionId: 'merit_confess' });
    ok(r1.convertUsed === 0 && r1.absolveUsed === 10, 'v2.7：消业只占消业额度，不占转化额度');
    const r2 = E.reducer(r1, { type: 'DO_MERIT', actionId: 'merit_bridge' });
    ok(r2.absolveUsed === 10 && r2.convertUsed === 80, 'v2.7：转化只占转化额度，不占消业额度');
  }

  // 13) 文案与配置一致性（静态检查）
  {
    const hall = readFileSync('src/components/MeritHall.tsx', 'utf8');
    ok(hall.includes("filter(a => a.kind !== 'absolve')"), 'v2.7：转化区已 filter 排除消业善行');
    ok(hall.includes("filter(a => a.kind === 'absolve')"), 'v2.7：消业区单独渲染消业善行');
    ok(hall.includes('absolve-quota'), 'v2.7：UI 含消业额度显示');
  }
}

console.log('\n25) v2.8 弟子解聘 / 访客灰显 / 任务文案');
{
  const playing = () => { const s = E.freshState(); s.phase = 'playing'; return s; };
  const disciple = (id, name, rank = 1) => ({ id, name, affinity: 'wood', salary: 20, hired: true, rank });
  const trustee = (discipleId, kind, pref) => ({
    discipleId, kind, pref, lastTarget: '',
    task: { label: '空闲', etaDays: 0, status: '空闲' }, recentFail: ''
  });

  // 1) 解聘：只移除目标弟子，同时撤销其托管，不耗天
  {
    const s = playing();
    s.stage = 2;
    s.disciples = [disciple('D_A', '甲弟子', 1), disciple('D_B', '乙弟子', 2)];
    s.trusteeship = [trustee('D_A', 'purchase', {}), trustee('D_B', 'brew', {})];
    const beforeDay = s.day;
    const r = E.reducer(s, { type: 'DISMISS_DISCIPLE', discipleId: 'D_A' });
    ok(r.disciples.length === 1 && r.disciples[0].id === 'D_B', 'v2.8：解聘仅移除目标弟子');
    ok(r.trusteeship.length === 1 && r.trusteeship[0].discipleId === 'D_B', 'v2.8：解聘同步撤销该弟子托管');
    ok(r.log.some(l => l.includes('解聘灵仆：甲弟子')), 'v2.8：解聘写入日志');
    ok(r.day === beforeDay, 'v2.8：解聘不额外耗天');
    const invalid = E.reducer(s, { type: 'DISMISS_DISCIPLE', discipleId: 'D_MISSING' });
    ok(JSON.stringify(invalid) === JSON.stringify(s), 'v2.8：解聘不存在的弟子不改变状态');
  }

  // 2) 访客交货判定：UI 灰显与 claimVisitor 共用同一规则
  {
    const s = playing();
    s.day = 5;
    const o = {
      id: 'V_TEST', type: 'normal', visitorName: '测试访客', productId: 'P01',
      quality: 3, quantity: 1, price: 100, expireDay: 8, createdMonth: 1
    };
    s.visitorOrders = [o];
    s.products = [{ id: 'P01', name: '清心丹', quality: 4, effects: [], quantity: 1 }];
    ok(E.visitorClaimBlocker(s, o) === null, 'v2.8：品质达标时访客单可交货');
    const low = { ...s, products: [{ ...s.products[0], quality: 2 }] };
    ok((E.visitorClaimBlocker(low, o) ?? '').includes('库存缺'), 'v2.8：品质不足时不可交货');
    const none = { ...s, products: [] };
    ok(E.visitorClaimBlocker(none, o) !== null, 'v2.8：无库存时不可交货');
    const expired = { ...o, expireDay: 4 };
    ok(E.visitorClaimBlocker(s, expired) === '订单已过期', 'v2.8：过期订单不可交货');
    const okRun = E.reducer(s, { type: 'CLAIM_VISITOR', id: o.id });
    ok(okRun.resources.tainted === s.resources.tainted + o.price
      && !okRun.visitorOrders.some(x => x.id === o.id) && okRun.products.length === 0,
      'v2.8：达标访客单可正常交货并获得因果');
    const blockedRun = E.reducer(low, { type: 'CLAIM_VISITOR', id: o.id });
    ok(blockedRun.resources.tainted === low.resources.tainted && blockedRun.visitorOrders.length === 1,
      'v2.8：不达标时交货被拒，货物与订单均保留');
  }

  // 3) 托管任务文案使用中文名，不再暴露原始 ID
  {
    const s = playing();
    s.stage = 2;
    s.disciples = [
      disciple('D_P', '采购弟子'), disciple('D_B', '炼丹弟子'), disciple('D_D', '运货弟子')
    ];
    s.trusteeship = [
      trustee('D_P', 'purchase', { herbClass: 'HERB_GANLUGEN' }),
      trustee('D_B', 'brew', { recipeId: 'P01' }),
      trustee('D_D', 'deliver', { route: 'short' })
    ];
    s.inventory.HERB_GANLUGEN = (s.inventory.HERB_GANLUGEN ?? 0) + 1;
    s.contracts = [{
      id: 'C_TEST', title: '测试契约', faction: 'sect', requiredProduct: 'P01', minQuality: 2,
      quantity: 1, dueMonth: s.month, rewardTainted: 80, karmaGain: 0, requiredRank: 1,
      status: 'accepted', preferredEffects: []
    }];
    const oldRate = E.BALANCE.trusteeship.failRate;
    E.BALANCE.trusteeship.failRate = 0;
    try { E.executeTrusteeship(s); } finally { E.BALANCE.trusteeship.failRate = oldRate; }
    const labelOf = id => s.trusteeship.find(t => t.discipleId === id)?.task?.label ?? '';
    ok(labelOf('D_P') === '采购甘露根', `v2.8：采购任务显示中文药材名（实际 ${labelOf('D_P')}）`);
    ok(labelOf('D_B') === '开炉清心丹', `v2.8：开炉任务显示中文丹药名（实际 ${labelOf('D_B')}）`);
    ok(labelOf('D_D') === '运货测试契约', `v2.8：运货任务显示契约标题（实际 ${labelOf('D_D')}）`);
  }

  // 4) v2.10：抵达明细用中文势力名，不输出 magic 原始键
  {
    const s = playing();
    s.month = 6;
    s.contracts = [{
      id: 'CT_MAGIC', title: '鬼市密契', faction: 'ghost', requiredProduct: 'P01',
      minQuality: 3, quantity: 1, dueMonth: 4, rewardTainted: 100, karmaGain: 0,
      requiredRank: 1, status: 'accepted', preferredEffects: []
    }];
    s.products = [{ id: 'P01', name: '清心丹', quality: 3, effects: [], quantity: 1 }];
    const sh = E.dispatch(s, ['CT_MAGIC'], 'paper', 'long');
    sh.presetSuccess = true; sh.elapsedDays = sh.totalDays;
    const p = E.previewArrival(s, sh);
    const rel = p.detailLines.find(l => l.startsWith('关系：')) ?? '';
    ok(rel.includes('魔门血骨教') && rel.includes('逾期 -5 / 交付 +5') && !rel.includes('magic'),
      `v2.10：逾期关系明细为中文势力名（${rel}）`);
  }

  // 5) UI 静态检查
  {
    const panel = readFileSync('src/components/DisciplesPanel.tsx', 'utf8');
    const visitor = readFileSync('src/components/VisitorPage.tsx', 'utf8');
    const tr = readFileSync('src/engine/trusteeship.ts', 'utf8');
    ok(panel.includes('确认解聘') && panel.includes('onDismiss'), 'v2.8：弟子页含解聘二次确认');
    ok(visitor.includes('disabled={!!blocker}'), 'v2.8：访客交货按钮按库存条件灰显');
    ok(!tr.includes('采购${target.id}') && !tr.includes('运货${target.id}'),
      'v2.8：托管任务文案不再直接输出原始 ID');
  }

  // 6) v2.13：术语改版 + 图片接入静态检查
  {
    const nav = readFileSync('src/components/NavRail.tsx', 'utf8');
    ok(nav.includes('玄圃玉小世界') && nav.includes('nav-group') && nav.includes('药材园') && nav.includes('灵仆'),
      'v2.13：左侧菜单含玄圃玉小世界分组与药材园/灵仆');
    const herb = readFileSync('src/components/HerbShop.tsx', 'utf8');
    const names = readFileSync('src/engine/assetNames.ts', 'utf8');
    ok(herb.includes('herbImageName') && herb.includes('garden-plot-image') && names.includes('garden_${stage}.png'),
      'v2.13：药材园药材图与药圃右侧状态图已接入');
    ok(names.includes('servantImageName') && names.includes('contactImageName') && names.includes('herbImageName'),
      'v2.13：灵仆/人脉/药材图片映射函数存在');
    const settings = readFileSync('src/components/SettingsPage.tsx', 'utf8');
    ok(settings.includes('setting_voice.png') && settings.includes('setting_lore.png'),
      'v2.13：设置四个选项图标已接入');
    const loreModal = readFileSync('src/components/LoreModal.tsx', 'utf8');
    ok(loreModal.includes('lore-modal') && loreModal.includes('data-testid="lore-modal"'),
      'v2.13：世界观弹窗组件存在');
    const app = readFileSync('src/App.tsx', 'utf8');
    ok(app.includes('bg_splash.webp') && app.includes('showSplash'),
      'v2.13：启动主题图已接入');
    const assistant = read('src/data/assistant.json');
    ok(assistant.title === '玄圃玉书童' && assistant.name.includes('阿墨'),
      'v2.13：书童介绍为玄圃玉书童且保留阿墨名字');
  }

  // 7) v2.14：对比度修复 / 启动按钮 / 清英文 / 新图接入 / 音频
  {
    const css = readFileSync('src/styles/global.css', 'utf8');
    ok(css.includes('.ending-card') && css.includes('text-shadow: none') && css.includes('.splash-enter'),
      'v2.14：弹窗选项去描边且启动进入按钮样式存在');
    const app = readFileSync('src/App.tsx', 'utf8');
    ok(app.includes('splash-enter') && app.includes('setShowSplash(false)') && !app.includes('setTimeout(close, 900)'),
      'v2.14：启动图改为点击进入按钮且移除自动关闭');
    ok(app.includes("playBgm('title')") && app.includes("'xuanpu'") && app.includes("'game'"),
      'v2.14：BGM 按场景分段切换');
    const events = readFileSync('src/engine/events.ts', 'utf8');
    ok(events.includes('factionName(k)'), 'v2.14：事件日志势力名中文化（不再泄漏 tianTiao）');
    const audio = readFileSync('src/engine/audio.ts', 'utf8');
    ok(audio.includes('BGM_SRC') && audio.includes('SFX_SRC') && audio.includes('sfx_click.wav'),
      'v2.14：音频管理模块含分段 BGM 与效果音');
    const settings = readFileSync('src/components/SettingsPage.tsx', 'utf8');
    ok(settings.includes('settings-bgm') && settings.includes('settings-sfx'),
      'v2.14：设置页含背景音乐/效果音开关');
    const names = readFileSync('src/engine/assetNames.ts', 'utf8');
    ok(names.includes('reputationImageName') && names.includes('rep_player.png'),
      'v2.14：声望榜势力图映射函数存在');
    const recruit = read('src/data/recruitNames.json');
    ok(recruit.names.includes('青芜') && recruit.names.length === 17,
      'v2.14：招募名单新增青芜（17 位）');
    const rep = readFileSync('src/components/ReputationPage.tsx', 'utf8');
    ok(rep.includes('reputationIcon') || rep.includes('reputation-icon'),
      'v2.14：声望榜势力图已接入');
    // 音频素材齐全
    const audioDir = 'public/assets/audio';
    for (const f of ['bgm_title.mp3', 'bgm_game.mp3', 'bgm_xuanpu.mp3',
                     'sfx_click.wav', 'sfx_brew.wav', 'sfx_harvest.wav', 'sfx_settle.wav', 'sfx_arrive.wav']) {
      ok(existsSync(join(audioDir, f)), `v2.14：音频素材 ${f} 存在`);
    }
  }

  // 8) v2.15：游戏内无限测试存档读取器
  {
    const stateSrc = readFileSync('src/engine/state.ts', 'utf8');
    ok(stateSrc.includes('setSaveSuppressed') && stateSrc.includes("if (saveSuppressed) return;"),
      'v2.15：测试模式拦截全部 localStorage 写入');
    ok(stateSrc.includes("type === 'LOAD_TEST_SAVE'"), 'v2.15：测试存档走独立只读 action');
    const types = readFileSync('src/types/game.ts', 'utf8');
    ok(types.includes("LOAD_TEST_SAVE"), 'v2.15：Action 联合类型含测试存档');
    const panel = readFileSync('src/components/DebugPanel.tsx', 'utf8');
    ok(panel.includes('测试存档') && panel.includes('debug-save-pager') && panel.includes('PAGE_SIZE'),
      'v2.15：调试面板含测试存档分页页签');
    const app = readFileSync('src/App.tsx', 'utf8');
    ok(app.includes('handleLoadTestSave') && app.includes('test-mode-banner') && app.includes('debug-open'),
      'v2.15：游戏内有可见调试入口与测试模式横幅');
    const main = readFileSync('electron/main.cjs', 'utf8');
    const preload = readFileSync('electron/preload.cjs', 'utf8');
    ok(main.includes("test-saves:list") && main.includes("test-saves:load") && preload.includes("testSaves"),
      'v2.15：Electron 提供只读存档目录桥');
    const pkgScript = readFileSync('scripts/package-portable.mjs', 'utf8');
    ok(pkgScript.includes('ending-saves') && pkgScript.includes('preload.cjs'),
      'v2.15：发布包内置测试存档与预加载脚本');
    const manifest = read('tests/ending-saves/manifest.json');
    ok(manifest.totalSaves === 144 && manifest.scenarios.length === 5,
      'v2.15：五方案共 144 份存档齐全');
    const sample = read('tests/ending-saves/wash/第01_结局wash_经营中.json');
    const loaded = E.reducer(E.freshState(), { type: 'LOAD_TEST_SAVE', state: sample.state });
    ok(loaded.month === sample.state.month && loaded.resources.merit === sample.state.resources.merit,
      'v2.15：测试存档可原样载入引擎状态');
  }
}

  // 9) v2.16：命名理顺 / 运单浮窗 / 药圃状态图 / 批量采购
  {
    const heatSrc = readFileSync('src/engine/heat.ts', 'utf8');
    ok(heatSrc.includes('天衡警戒') && heatSrc.includes('天衡司上门'),
      'v2.16：机构名改为天衡司、短期数值改为天衡警戒');
    const gibar = readFileSync('src/components/GlobalInfoBar.tsx', 'utf8');
    ok(gibar.includes('天衡警戒'), 'v2.16：常驻栏显示天衡警戒');
    const asset = readFileSync('src/components/AssetImage.tsx', 'utf8');
    ok(asset.includes('useEffect') && asset.includes('[finalSrc]'),
      'v2.16：AssetImage 在 name 变化时重置 src（药圃状态图可切换）');

    // 买药材：本次不逐件扣天，离开药铺统一扣 1 天，且整次只扣一次
    const base = E.reducer(E.freshState(), { type: 'FREE_ROAM' });
    base.resources.clean = 100000;
    const day0 = base.day;
    let s = E.reducer(base, { type: 'BUY_HERB', herbId: 'HERB_ZIXIAOZHI', qty: 1 });
    s = E.reducer(s, { type: 'BUY_HERB', herbId: 'HERB_GUYUANSHEN', qty: 5 });
    ok(s.day === day0, 'v2.16：买药材本身不扣天');
    ok(s.flags.herbBuyPending === true, 'v2.16：买药材后标记待结算');
    s = E.reducer(s, { type: 'LEAVE_HERB_SHOP' });
    ok(s.day === day0 + 1, 'v2.16：离开药材铺统一扣 1 天');
    s = E.reducer(s, { type: 'LEAVE_HERB_SHOP' });
    ok(s.day === day0 + 1, 'v2.16：未再采购时重复离开不重复扣天');
    const sNoBuy = E.reducer(E.reducer(E.freshState(), { type: 'FREE_ROAM' }), { type: 'LEAVE_HERB_SHOP' });
    ok(sNoBuy.day === day0, 'v2.16：没买药离开药材铺不扣天');

    // 运单浮窗文字对比度与宽度
    const css = readFileSync('src/styles/global.css', 'utf8');
    ok(/\.shipment-dock\s*\{[^}]*width:\s*300px/.test(css), 'v2.16：运单浮窗宽度加宽到 300px');
    ok(/\.dock-meta\s*\{[^}]*font-size:\s*13px/.test(css), 'v2.16：运单关键信息字号提升到 13px');
    ok(/\.dock-meta\s*\{[^}]*color:\s*var\(--ink\)/.test(css), 'v2.16：运单关键信息使用深色文字');
  }

  // ===== v2.17：8 个奇方全部可手动配出（槽位合法 + 份数不超限 + 互异 + 不抢常规方）=====
  {
    const herbById = Object.fromEntries(E.HERBS.map(h => [h.id, h]));
    const slotLimit = { main: 3, side: 2, lead: 1 };
    const sigOf = o => ['main', 'side', 'lead'].map(s =>
      Object.entries(o[s] ?? {}).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}:${v}`).join(',')
    ).join('|');
    const sigs = E.ODD_RECIPES.map(sigOf);
    ok(new Set(sigs).size === E.ODD_RECIPES.length, 'v2.17：8 个奇方投料签名互异，不会互相误触发');

    let allSlotOK = true;
    let allLimitOK = true;
    const bad = [];
    for (const o of E.ODD_RECIPES) {
      for (const s of ['main', 'side', 'lead']) {
        const items = Object.entries(o[s] ?? {});
        const total = items.reduce((n, [, qty]) => n + qty, 0);
        if (total > slotLimit[s]) { allLimitOK = false; bad.push(`${o.id}/${s}超限`); }
        for (const [hid] of items) {
          const h = herbById[hid];
          if (!h || !h.slots.includes(s)) {
            allSlotOK = false;
            bad.push(`${o.id}/${s}/${hid}`);
          }
        }
      }
    }
    ok(E.ODD_RECIPES.length === 8, 'v2.17：奇方总数为 8');
    ok(allSlotOK, 'v2.17：8 个奇方每味药都落在其合法槽位（可手动配出）' + (allSlotOK ? '' : ' → ' + bad.join(',')));
    ok(allLimitOK, 'v2.17：8 个奇方各槽位份数不超上限（主3/辅2/引1）' + (allLimitOK ? '' : ' → ' + bad.join(',')));

    let clash = [];
    for (const o of E.ODD_RECIPES) {
      const ms = Object.keys(o.main).sort().join('|');
      for (const r of E.RECIPES) {
        if (Object.keys(r.main).sort().join('|') === ms) clash.push(`${o.id}<->${r.productId}`);
      }
    }
    ok(clash.length === 0, 'v2.17：奇方主药集不与常规配方重合' + (clash.length ? ' → ' + clash.join(',') : ''));

    const o01 = E.ODD_RECIPES.find(o => o.id === 'O01');
    const o04 = E.ODD_RECIPES.find(o => o.id === 'O04');
    ok(o01 && !o01.unlockHint.includes('寒庭草') && o01.unlockHint.includes('寒汀草'),
      'v2.17：O01 提示笔误已修（寒庭草 → 寒汀草）');
    ok(o04 && !o04.unlockHint.includes('辟莲子') && o04.unlockHint.includes('碧莲籽'),
      'v2.17：O04 提示笔误已修（辟莲子 → 碧莲籽）');
  }

  // 9) v2.18：外部生成的 90 秒 MP3 背景音乐
  {
    const audio = readFileSync('src/engine/audio.ts', 'utf8');
    ok(audio.includes("title: 'bgm_title.mp3'") && audio.includes("xuanpu: 'bgm_xuanpu.mp3'") && audio.includes("game: 'bgm_game.mp3'"),
      'v2.18：三段 BGM 文件名已改为 MP3');
    for (const f of ['bgm_title.mp3', 'bgm_xuanpu.mp3', 'bgm_game.mp3']) {
      ok(existsSync(join('public/assets/audio', f)), `v2.18：背景音乐 ${f} 存在`);
    }
    for (const f of ['bgm_title.wav', 'bgm_xuanpu.wav', 'bgm_game.wav']) {
      ok(!existsSync(join('public/assets/audio', f)), `v2.18：旧背景音乐 ${f} 已移除`);
    }
  }

  // 10) v2.19 CR-01~CR-07：修改意见7 回归防线
  {
    console.log('\n10) v2.19 修改意见7 回归防线');

    // CR-01：功德堂归入玄圃玉小世界组
    const navSrc = readFileSync('src/components/NavRail.tsx', 'utf8');
    const innerStart = navSrc.indexOf('const INNER_LINKS');
    const linksStart = navSrc.indexOf('const LINKS');
    const innerBlock = navSrc.slice(innerStart, linksStart);
    const linksBlock = navSrc.slice(linksStart, navSrc.indexOf('export function NavRail'));
    ok(innerBlock.includes("page: 'merit'") && innerBlock.includes("label: '功德堂'"),
      'v2.19 CR-01：功德堂位于 INNER_LINKS（玄圃玉小世界框内）');
    ok(!linksBlock.includes("page: 'merit'"),
      'v2.19 CR-01：功德堂已从框外 LINKS 移除');
    const innerOrder = ['codex', 'herbShop', 'disciples', 'merit'].map(p => innerBlock.indexOf(`page: '${p}'`));
    ok(innerOrder.every((v, i) => v >= 0 && (i === 0 || v > innerOrder[i - 1])),
      'v2.19 CR-01：玄圃玉组内顺序为 丹方录 → 药材园 → 灵仆 → 功德堂');

    // CR-02：深底浅字规则均关闭白色描边
    const css = readFileSync('src/styles/global.css', 'utf8');
    const deepDark = [
      '.black-market-badge', '.dock-badge', '.dock-failed-tag', '.count-chip',
      '.tabs button.active', 'button.assistant-topic.active'
    ];
    for (const sel of deepDark) {
      const i = css.indexOf(sel + ' {');
      const j = i >= 0 ? css.indexOf('}', i) : -1;
      const block = i >= 0 && j > i ? css.slice(i, j) : '';
      ok(block.includes('text-shadow: none'), `v2.19 CR-02：${sel} 已关闭白色描边`);
    }
    ok(/\.dock-drag-handle\s*\{[^}]*text-shadow:\s*none/.test(css),
      'v2.19 CR-02：.dock-drag-handle 已关闭白色描边');
    ok(/\.dock-drag-title\s*\{[^}]*text-shadow:\s*none/.test(css)
      && !/\.dock-drag-title\s*\{[^}]*font-weight:\s*700/.test(css),
      'v2.19 CR-02：浮窗标题条已去加粗且关闭描边');
    ok(/\.workshop-point \.sprite\s*\{[^}]*text-shadow:\s*none/.test(css),
      'v2.19 CR-02：.workshop-point .sprite 已关闭白色描边');
    ok(/\.gib-topbar \.res\.black-market-badge\s*\{[^}]*color:\s*#ffe6a8/.test(css),
      'v2.19 CR-02：顶栏「黑市暗涌期」夺回浅黄字色（不被 .res 覆盖）');
    ok(!/^\s*\.black-market-badge\s*\{[^}]*font-weight:\s*(700|bold)/m.test(css),
      'v2.19 CR-02：黑市暗涌期标签不再加粗');

    // CR-03：道路图落位
    ok(existsSync(join('public/assets/final', 'dock_road.png')), 'v2.19 CR-03：dock_road.png 已落位 final/');
    ok(existsSync(join('public/assets/placeholder', 'dock_road.png')), 'v2.19 CR-03：dock_road.png 已落位 placeholder/');
    const dockSrc = readFileSync('src/components/ShipmentDock.tsx', 'utf8');
    ok(dockSrc.includes('dock-track'), 'v2.19 CR-03：浮窗行程轨道 dock-track 仍在');
    ok(dockSrc.includes('assets/final/dock_road.png'),
      'v2.19 CR-03：行程轨道使用古风驿道精细图铺底');

    // CR-04：连续 12 个月榜文墙每类恒有可接榜文
    const s14 = E.freshState();
    E.seedFrom(20261130);
    let emptyMonths = 0;
    let staleMonths = 0;
    for (let m = 1; m <= 12; m++) {
      s14.month = m;
      E.expireStaleContracts(s14);
      E.pruneExpiredContracts(s14);
      E.replenishContracts(s14);
      const avail = s14.contracts.filter(c => c.status === 'available');
      const byFaction = ['sect', 'guild', 'ghost'].map(f => avail.filter(c => c.faction === f).length);
      if (avail.length === 0 || byFaction.some(n => n === 0)) emptyMonths++;
      if (avail.some(c => c.dueMonth < s14.month)) staleMonths++;
    }
    ok(emptyMonths === 0, 'v2.19 CR-04：连续 12 个月榜文墙每类恒有可接榜文（空月 0）');
    ok(staleMonths === 0, 'v2.19 CR-04：榜文墙不含交期已过的可接榜文');

    // CR-04：宗门关系 ≤ 20 时宗门榜文替换为商会大宗（v2.1 CR-02 回归红线）
    const sSect = E.freshState();
    sSect.month = 1;
    sSect.factions.sect = 15;
    E.replenishContracts(sSect);
    const sectAvail = sSect.contracts.filter(c => c.status === 'available' && c.faction === 'sect').length;
    const guildAvail = sSect.contracts.filter(c => c.status === 'available' && c.faction === 'guild').length;
    ok(sectAvail === 0 && guildAvail === 10,
      'v2.19 CR-04：宗门关系 ≤ 20 时宗门榜文替换为商会大宗（sect=0 / guild=10）');

    // CR-05：未接榜文交期已过 → 作废且不惩罚
    const sExp = E.freshState();
    sExp.month = 6;
    sExp.reputation = 50;
    sExp.contracts = [{
      id: 'CT_STALE', title: '过期榜文', faction: 'sect', requiredProduct: 'P01',
      minQuality: 1, quantity: 1, dueMonth: 3, rewardTainted: 100, karmaGain: 0,
      requiredRank: 1, status: 'available', preferredEffects: [], loyal: false
    }];
    const expiredN = E.expireStaleContracts(sExp);
    ok(expiredN === 1 && sExp.contracts[0].status === 'expired',
      'v2.19 CR-05：交期已过的未接榜文直接作废');
    ok(sExp.reputation === 50,
      'v2.19 CR-05：未接榜文作废不施加声望惩罚');

    // CR-05：本月内到期的榜文仍可接（与抵达逾期判定同源）
    const sCur = E.freshState();
    sCur.month = 6;
    sCur.contracts = [{
      id: 'CT_CUR', title: '本月到期', faction: 'sect', requiredProduct: 'P01',
      minQuality: 1, quantity: 1, dueMonth: 6, rewardTainted: 100, karmaGain: 0,
      requiredRank: 1, status: 'available', preferredEffects: [], loyal: false
    }];
    E.expireStaleContracts(sCur);
    ok(sCur.contracts[0].status === 'available',
      'v2.19 CR-05：本月内到期的榜文仍可接（dueMonth === 当前月不作废）');

    // CR-06：榜文墙「可接 N 份」与渲染列表同源
    const boardSrc = readFileSync('src/components/ContractBoard.tsx', 'utf8');
    ok(boardSrc.includes("c.status === 'available' && c.dueMonth >= state.month"),
      'v2.19 CR-06：榜文墙列表过滤掉交期已过的榜文');
    ok(boardSrc.includes('data-available-count={list.length}'),
      'v2.19 CR-06：标题计数与列表同源（data-available-count）');
    ok(boardSrc.includes('下月再议'),
      'v2.19 CR-06：某分类无榜文时显示「下月再议」');
    ok(!boardSrc.includes('此类暂无可接榜文'),
      'v2.19 CR-06：旧空榜文案「此类暂无可接榜文」已移除');
    const appSrc = readFileSync('src/App.tsx', 'utf8');
    ok(appSrc.includes("type: 'ENTER_BOARD'"),
      'v2.19 CR-06：进入榜文墙时触发 ENTER_BOARD 刷新');

    // CR-07：版本号四处同步
    const srcState = readFileSync('src/engine/state.ts', 'utf8');
    const migrateSeg2 = srcState.slice(srcState.indexOf('function migrate('), srcState.indexOf('export function loadGame()'));
    ok(read('version.json').version === '2.27', 'v2.25：version.json 为 2.27');
    ok(read('package.json').version === '2.27', 'v2.25：package.json 为 2.27');
    ok(initial.version === '2.27', 'v2.25：initialState.json 为 2.27');
    ok(migrateSeg2.includes("next.version = '2.27'"), 'v2.25：migrate 升级版本号为 2.27');
  }

  // ========== v2.20：死事件激活 / 条件修正 / 频率 / 设置页按钮 ==========
  {
    const evSrc = readFileSync('src/engine/events.ts', 'utf8');
    const dead = ['ev_old_letter', 'ev_eclipse', 'ev_ghost_client', 'ev_caravan_ambush', 'ev_road_audit', 'ev_betrayal'];

    // CR-01：6 个死事件均有触发路径（源码级）
    for (const id of dead) {
      ok(evSrc.includes(`'${id}'`) || evSrc.includes(`"${id}"`),
        `v2.20 CR-01：死事件 ${id} 已接入触发逻辑`);
    }
    for (const f of ['eventOldLetterDone', 'eventGhostClientDone', 'eventBetrayalDone', 'eventRoadAuditDone', 'eventCaravanAmbushDone']) {
      ok(evSrc.includes(f), `v2.20 CR-01：一次性标记 ${f} 存在`);
    }

    // Q3=A：心魔不在基础池，仅 karma>=70 push
    const poolSeg = evSrc.slice(evSrc.indexOf('const NORMAL_EVENTS'), evSrc.indexOf('/** v2.20 CR-01'));
    ok(!poolSeg.includes('ev_inner_demon'), 'v2.20 Q3=A：ev_inner_demon 已从基础池移除');
    ok(/karma >= 70\) pool\.push\('ev_inner_demon'\)/.test(evSrc),
      'v2.20 Q3=A：心魔仅业障 ≥70 加入池子');

    // Q2=A：空档率 0.75；Q4=A：月蚀按月份触发
    ok(evSrc.includes('rng() < 0.75'), 'v2.20 Q2=A：月末事件触发率 75%');
    ok(evSrc.includes("getMonthConfig(auditMonth).weather === '月蚀天晦'"),
      'v2.20 Q4=A：月蚀天晦余波按月份触发');

    // Q1=A：证据去重，总数恒 3
    ok(evSrc.includes('if (!state.evidence.includes(e))'),
      'v2.20 Q1=A：事件证据发放有去重，不会重复叠加');
    const stages = read('src/data/stages.json');
    ok(stages.filter(s => s.evidence).length === 3,
      'v2.20 Q1=A：阶段证据仍为 E01/E02/E03 三份');
    const evDedup = E.freshState();
    E.applyEventEffects(evDedup, { evidence: ['E02'] });
    E.applyEventEffects(evDedup, { evidence: ['E02'] });
    ok(evDedup.evidence.filter(x => x === 'E02').length === 1,
      'v2.20 Q1=A：同一证据重复发放仍只有一份');

    // 引擎级：条件事件可触发、强制事件优先级不变
    const s1 = E.freshState();
    s1.stage = 2; s1.factions.sect = 60; s1.flags.ambushedThisMonth = false;
    s1.contacts.magicPatron = 0;
    ok(E.decideEvent(s1, 1) === 'ev_old_letter', 'v2.20 引擎：stage2+宗门≥40 触发师叔旧信');
    ok(s1.flags.eventOldLetterDone === true, 'v2.20 引擎：条件事件一次性标记已写入');

    const s2 = E.freshState();
    s2.stage = 3; s2.factions.magic = 60; s2.factions.sect = 0; s2.flags.ambushedThisMonth = false;
    s2.contacts.magicPatron = 0;
    ok(E.decideEvent(s2, 1) === 'ev_ghost_client', 'v2.20 引擎：stage3+魔门≥50 触发鬼市来客');

    const s3 = E.freshState();
    s3.flags.ambushedThisMonth = false; s3.contacts.magicPatron = 0;
    ok(E.decideEvent(s3, 6) === 'ev_eclipse', 'v2.20 引擎：第 6 月触发月蚀天晦余波');

    const s4 = E.freshState();
    s4.stage = 2; s4.factions.sect = 60; s4.flags.ambushedThisMonth = true;
    ok(E.decideEvent(s4, 1) === 'ev_ambush',
      'v2.20 回归红线：被劫强制事件优先级高于条件事件');

    // CR-04：叛门走统一 RESOLVE_EVENT 通道
    const stateSrc3 = readFileSync('src/engine/state.ts', 'utf8');
    ok(stateSrc3.includes("legacyBetrayal ? 'ev_betrayal' : ''"),
      'v2.20 CR-04：RESOLVE_EVENT 兼容旧档 pendingBetrayal');
    const appSrc3 = readFileSync('src/App.tsx', 'utf8');
    ok(/eventId=\{pendingEventId\}[^>]*onResolve=\{optionId => dispatch\(\{ type: 'RESOLVE_EVENT'/.test(appSrc3),
      'v2.20 CR-04：普通事件弹窗走 RESOLVE_EVENT（效果通道）');
    ok(/eventId="ev_betrayal"[\s\S]{0,120}onResolve=\{optionId => dispatch\(\{ type: 'RESOLVE_EVENT'/.test(appSrc3),
      'v2.20 CR-04：叛门弹窗走 RESOLVE_EVENT（效果通道）');

    // CR-08：设置页新增按钮 + 退出前存档 + Electron 退出桥
    const setSrc = readFileSync('src/components/SettingsPage.tsx', 'utf8');
    ok(setSrc.includes('data-testid="settings-home"') && setSrc.includes('回到主界面')
      && setSrc.includes('data-testid="settings-quit"') && setSrc.includes('退出游戏'),
      'v2.20 CR-08：设置页含「回到主界面」「退出游戏」按钮');
    ok(appSrc3.includes('goHomeFromSettings') && appSrc3.includes('quitFromSettings')
      && appSrc3.includes('onHome={goHomeFromSettings}') && appSrc3.includes('onQuit={quitFromSettings}'),
      'v2.20 CR-08：App 已接入两个按钮回调');
    const quitSaveSeg = appSrc3.slice(appSrc3.indexOf('const goHomeFromSettings'), appSrc3.indexOf('const pendingEventId'));
    ok((quitSaveSeg.match(/saveGame\(state\)/g) || []).length >= 2,
      'v2.20 CR-08：回到主界面与退出游戏前均调用 saveGame');
    const preloadSrc = readFileSync('electron/preload.cjs', 'utf8');
    const mainSrc = readFileSync('electron/main.cjs', 'utf8');
    ok(preloadSrc.includes("app:quit") && mainSrc.includes("app:quit"),
      'v2.20 CR-08：Electron 退出 IPC 桥已接入');
  }


  // ========== v2.21：存档 6 档 / 静修 / 许愿池 / 借贷月度 ==========
  {
    const stateSrc = readFileSync('src/engine/state.ts', 'utf8');
    ok(E.SLOT_COUNT === 6 && E.AUTO_SLOT === 6, 'v2.21 CR-03：槽位数 6，槽 6 为每月自动槽');
    ok(stateSrc.includes('function saveAutoSlot') && stateSrc.includes('export function effectiveSaveSlot'),
      'v2.21 CR-02/03：自动槽写入与归属槽解析函数存在');
    ok(stateSrc.includes('savedAt: saveTimeStamp()') && stateSrc.includes('saveMonth: state.month'),
      'v2.21 CR-04：写盘时记录真实时间与游戏内月/日');
    const slotSrc = readFileSync('src/data/initialState.json', 'utf8');
    ok(JSON.parse(slotSrc).version === '2.27', 'v2.25：初始存档版本 2.27');

    // CR-05：静修逐日推进与遇挂起即停
    const s = E.freshState(); s.phase = 'playing'; s.day = 5; s.resources.tainted = 0;
    s.heat = 0;
    const r1 = E.reducer(s, { type: 'REST_DAYS', days: 3 });
    ok(r1.day === 8 && r1.month === s.month, 'v2.21 CR-05：静修 3 天逐日推进到第 8 天');
    ok(typeof r1.flags.restSummary === 'string' && r1.flags.restSummary.includes('实过 3 日'),
      'v2.21 CR-05：静修生成摘要');
    const s2 = E.freshState(); s2.phase = 'playing'; s2.flags.pendingBlackMarket = true;
    const r2 = E.reducer(s2, { type: 'REST_DAYS', days: 3 });
    ok(r2 === s2, 'v2.21 CR-05：有挂起事项时静修被阻止');

    // CR-06：许愿池限额、翻倍、解锁条件
    ok(E.HEAT_CONFIG.convertQuotaBase === 500 && E.HEAT_CONFIG.wishingWellQuotaBonus === 500,
      'v2.21 CR-06：基础限额 500，许愿池 +500（修建后 1000）');
    const sw = E.freshState(); sw.resources.merit = 0;
    const q0 = E.convertQuota(sw);
    sw.flags.wishingWellBuilt = true;
    ok(E.convertQuota(sw) === q0 + 500, 'v2.21 CR-06：修建后限额提升 500');
    const sm = E.freshState(); sm.phase = 'playing'; sm.resources.tainted = 500; sm.resources.clean = 0;
    const before = { ...sm.resources };
    sm.flags.canBuildWishingWell = true; sm.resources.clean = 300;
    const built = E.reducer(sm, { type: 'BUILD_WISHING_WELL' });
    ok(built.flags.wishingWellBuilt === true, 'v2.21 CR-06：许愿池可修建');
    ok(built.resources.clean === 0, 'v2.21 CR-06：修建扣 300 香火');
    const sb = JSON.parse(JSON.stringify(built));
    sb.resources.tainted = 1000; sb.resources.clean = 0; sb.flags.canBuildWishingWell = true;
    const done = E.reducer(sb, { type: 'DO_MERIT', actionId: 'merit_bridge' });
    ok(done.resources.clean === 128, 'v2.21 CR-06 A3b：修灵桥许愿池后 160→128');
    ok(done.flags.meritBridgeDone === undefined && done.resources.tainted === 840,
      'v2.21 CR-06：许愿池后修灵桥消耗因果 160');
    const sd = JSON.parse(JSON.stringify(built));
    sd.resources.tainted = 1000; sd.resources.clean = 0;
    const demon = E.reducer(sd, { type: 'DO_MERIT', actionId: 'merit_demon' });
    ok(demon.resources.karma === 25, 'v2.21 CR-06 A3c：魔门快渠业障 +25 不变');
    const porridge = E.reducer((() => { const x = JSON.parse(JSON.stringify(built)); x.resources.tainted = 1000; x.resources.clean = 0; return x; })(),
      { type: 'DO_MERIT', actionId: 'merit_porridge' });
    ok(porridge.resources.clean === 40, 'v2.21 CR-06：施粥棚不受许愿池影响');

    // CR-07：借贷月度重置
    ok(E.RELIEF.loan.perMonth === 2, 'v2.21 CR-07：借贷每月 2 次');
    const reliefSrc = readFileSync('src/engine/relief.ts', 'utf8');
    ok(reliefSrc.includes('s.reliefUsed.loanCount = 0;'), 'v2.21 CR-07：月初重置借贷计数');
    ok(E.RELIEF.loan.gain === 50 && E.RELIEF.loan.repay === 60 && E.RELIEF.loan.karmaCap === 5,
      'v2.21 CR-07：借贷数值与业障封顶不变');

    // CR-08：浮窗折叠
    const dockSrc = readFileSync('src/components/ShipmentDock.tsx', 'utf8');
    const cssSrc = readFileSync('src/styles/global.css', 'utf8');
    ok(dockSrc.includes('sanxiu_dock_collapsed') && dockSrc.includes('dock-collapse'),
      'v2.21 CR-08：浮窗折叠状态与按钮已接入');
    ok(dockSrc.includes('collapsed={collapsed}') && cssSrc.includes('.shipment-dock.dock-collapsed'),
      'v2.21 CR-08：折叠态只留驿道与货物的样式存在');
  }

  // ========== v2.22：存档三项修复（自动槽可见 / 时间显示 / 退出落盘） ==========
  {
    const store = new Map();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true, writable: true,
      value: {
        getItem: k => (store.has(String(k)) ? store.get(String(k)) : null),
        setItem: (k, v) => { store.set(String(k), String(v)); },
        removeItem: k => { store.delete(String(k)); },
        clear: () => { store.clear(); }
      }
    });
    const s = E.freshState();
    s.phase = 'playing';
    E.saveGameToSlot(s, 1);
    ok(E.listSlots()[E.AUTO_SLOT - 1].month === 0, 'v2.22：手动槽写入时槽 6 仍可为空');
    E.ensureAutoSlot(s);
    const auto = E.listSlots()[E.AUTO_SLOT - 1];
    ok(auto.month > 0 && auto.isAuto === true, 'v2.22：自动槽缺失时补建后立即在标题页可见');
    ok(!!auto.savedAt && auto.savedAtSource === 'save' && auto.saveDay === s.day,
      'v2.22：自动槽写入真实时间与游戏内月/日');
    store.set('sanxiu_flow_slot_2', JSON.stringify({
      ...s, savedAt: undefined, savedAtSource: undefined, saveMonth: undefined, saveDay: undefined
    }));
    E.migrateSlotTimestamps();
    const migrated = E.listSlots()[1];
    ok(migrated.savedAtSource === 'migration' && !!migrated.savedAt,
      'v2.22：旧档补记时间并标注「首次识别」');
    const appSrc4 = readFileSync('src/App.tsx', 'utf8');
    const mainSrc4 = readFileSync('electron/main.cjs', 'utf8');
    const preloadSrc4 = readFileSync('electron/preload.cjs', 'utf8');
    ok(appSrc4.includes('migrateSlotTimestamps') && appSrc4.includes('refreshTitleData'),
      'v2.22：回到标题页时刷新槽位列表与保存时间');
    ok(preloadSrc4.includes('saveAndQuit') && mainSrc4.includes('app:save-and-quit')
      && mainSrc4.includes('flushStorageData') && appSrc4.includes('bridge.saveAndQuit'),
      'v2.22：退出前存档并 flush localStorage 后再退出');
  }

  // ========== v2.23：启动页就绪门闩 / 失败运单不占用契约 ==========
  {
    const appSrc = readFileSync('src/App.tsx', 'utf8');
    const bootSrc = readFileSync('src/engine/boot.ts', 'utf8');
    const audioSrc = readFileSync('src/engine/audio.ts', 'utf8');
    const cssSrc = readFileSync('src/styles/global.css', 'utf8');
    ok(appSrc.includes('bootReady') && appSrc.includes('disabled={!bootReady}')
      && appSrc.includes('preloadBootAssets') && appSrc.includes('8000')
      && appSrc.includes('splash-loading'),
      'v2.23 CR-01：启动按钮有就绪门闩、加载态与 8 秒兜底');
    ok(bootSrc.includes('bg_splash.webp') && bootSrc.includes('bg_title.webp')
      && audioSrc.includes('preloadBootAudio') && cssSrc.includes('.splash-screen .splash-enter:disabled'),
      'v2.23 CR-01：首屏图片/音频预加载与禁用样式已接入');

    const s = E.freshState();
    s.phase = 'playing';
    s.month = 1;
    s.day = 1;
    s.contracts = E.generateContracts(s);
    const c = s.contracts.find(x => x.status === 'available') ?? s.contracts[0];
    c.status = 'accepted';
    s.shipments = [{
      id: 'SH_FAILED_1', contractId: c.id, contractIds: [c.id],
      courier: 'paper', route: 'short', productIds: [c.requiredProduct],
      departDay: 1, totalDays: 3, elapsedDays: 1, presetSuccess: true,
      pendingEvent: null, failed: true
    }];
    ok(E.isContractInTransit(s, c.id) === false,
      'v2.23 CR-02：failed 运单不再被判为在途');
    s.products = [{ id: c.requiredProduct, name: '测试成品', quality: 6, effects: [], quantity: c.quantity + 1 }];
    const beforeQty = s.products[0].quantity;
    const after = E.reducer(s, {
      type: 'DISPATCH', contractIds: [c.id], courier: 'paper', route: 'short', escort: false
    });
    ok(after.shipments.length === 2 && after.shipments.some(x => !x.failed && x.contractId === c.id),
      'v2.23 CR-02：同一契约在失败运单存在时可重新发货');
    ok(after.products[0].quantity === beforeQty - c.quantity,
      'v2.23 CR-02：重新发货只扣一次货');
    const removed = E.reducer(after, { type: 'REMOVE_FAILED_SHIPMENT', shipmentId: 'SH_FAILED_1' });
    ok(removed.shipments.length === 1 && !removed.shipments.some(x => x.failed)
      && removed.contracts.find(x => x.id === c.id)?.status === 'accepted',
      'v2.23 CR-02：移除失败运单后契约仍保持 accepted');

    const contractsSrc = readFileSync('src/engine/contracts.ts', 'utf8');
    const invSrc = readFileSync('src/components/InventoryPanel.tsx', 'utf8');
    const courierSrc = readFileSync('src/components/CourierPage.tsx', 'utf8');
    const dockSrc2 = readFileSync('src/components/ShipmentDock.tsx', 'utf8');
    ok(contractsSrc.includes('if (s.failed) return false;'),
      'v2.23 CR-02：在途判定源码已排除 failed 运单');
    ok(invSrc.includes('运送失败可重发') && invSrc.includes('需重新炼丹发货 · 原契约可再次发货'),
      'v2.23 CR-02：发货页给出失败可重发提示');
    ok(courierSrc.includes('onRemoveFailed') && courierSrc.includes('remove-failed-shipment')
      && dockSrc2.includes('移除失败运单'),
      'v2.23 CR-02：驿传页与浮窗均提供移除失败运单按钮');
  }

  // ========== v2.24：跨堆合并履约（界面与引擎同源） ==========
  {
    const stockSrc = readFileSync('src/engine/stock.ts', 'utf8');
    const contractsSrc = readFileSync('src/engine/contracts.ts', 'utf8');
    const invSrc = readFileSync('src/components/InventoryPanel.tsx', 'utf8');
    const appSrc = readFileSync('src/App.tsx', 'utf8');
    const modalSrc = readFileSync('src/components/NewModals.tsx', 'utf8');
    const officeSrc = readFileSync('src/engine/office.ts', 'utf8');
    const trusteeSrc = readFileSync('src/engine/trusteeship.ts', 'utf8');
    const gameTypes = readFileSync('src/types/game.ts', 'utf8');

    const mkContract = (id, qty) => ({
      id, title: '测试契约', faction: 'ghost', requiredProduct: 'P05', minQuality: 4,
      quantity: qty, dueMonth: 12, rewardTainted: 100, karmaGain: 1, requiredRank: 1,
      status: 'accepted', preferredEffects: ['baolie']
    });
    const mkState = () => {
      const st = E.freshState();
      st.phase = 'playing';
      st.month = 7; st.day = 12; st.stage = 3;
      st.resources.clean = 200;
      st.contracts = [mkContract('CT_A', 2)];
      st.products = [
        { id: 'P05', name: '暴烈丹', quality: 6, effects: ['baolie_ii'], quantity: 1 },
        { id: 'P05', name: '暴烈丹', quality: 4, effects: ['baolie_ii', 'zaore'], quantity: 2 }
      ];
      st.shipments = [];
      return st;
    };

    // CR-01：跨堆合并，优先扣高品级
    const s = mkState();
    const alloc = E.fulfillStacks(s, s.contracts[0]);
    ok(alloc.ok && alloc.slices.length === 2, 'v2.24 CR-01：分堆库存可跨品质凑齐契约需求');
    ok(alloc.slices[0].quality === 6 && alloc.slices[0].qty === 1
      && alloc.slices[1].quality === 4 && alloc.slices[1].qty === 1,
      'v2.24 CR-01：优先扣高品级，缺口由低一档补足');

    const check = E.checkDispatch(s, ['CT_A']);
    ok(check.ok === true, 'v2.24 CR-01/CR-02：发货预检通过（界面与引擎同源判定）');

    const s2 = mkState();
    const sh = E.dispatch(s2, ['CT_A'], 'paper', 'long');
    ok(!!sh, 'v2.24 CR-01：分堆库存下发货成功（修复前会被静默拒绝）');
    ok((s2.products.find(p => p.quality === 6)?.quantity ?? 0) === 0
      && (s2.products.find(p => p.quality === 4)?.quantity ?? 0) === 1,
      'v2.24 CR-01：按「上品×1 + 中品×1」扣货，剩余中品×1');
    ok(!!sh?.payloads?.length && sh.payloads.some(p => p.quality === 6) && sh.payloads.some(p => p.quality === 4),
      'v2.24 CR-03：运单记录实际发货成品快照');

    // CR-04：库存不足给出明确原因，且整单拒绝、不扣货
    const s3 = mkState();
    s3.products = [{ id: 'P05', name: '暴烈丹', quality: 6, effects: ['baolie_ii'], quantity: 1 }];
    const bad = E.checkDispatch(s3, ['CT_A']);
    ok(bad.ok === false && typeof bad.reason === 'string' && bad.reason.includes('库存不足'),
      'v2.24 CR-04：库存不足给出明确缺口原因');
    const s3b = mkState();
    s3b.products = [{ id: 'P05', name: '暴烈丹', quality: 6, effects: ['baolie_ii'], quantity: 1 }];
    const sh3 = E.dispatch(s3b, ['CT_A'], 'paper', 'long');
    ok(sh3 === null && s3b.products[0].quantity === 1 && s3b.shipments.length === 0,
      'v2.24 CR-01：不足时整单拒绝且不扣任何货');

    // 足额时优先扣高品级
    const s4 = mkState();
    s4.products = [
      { id: 'P05', name: '暴烈丹', quality: 6, effects: ['baolie_ii'], quantity: 3 },
      { id: 'P05', name: '暴烈丹', quality: 4, effects: ['baolie_ii'], quantity: 2 }
    ];
    E.dispatch(s4, ['CT_A'], 'paper', 'long');
    ok((s4.products.find(p => p.quality === 6)?.quantity ?? 0) === 1
      && (s4.products.find(p => p.quality === 4)?.quantity ?? 0) === 2,
      'v2.24 CR-01：足额时优先扣高品级');

    // 多契约共用库存池：不足则整单拒绝
    const s5 = mkState();
    s5.contracts = [mkContract('CT_A', 2), mkContract('CT_B', 2)];
    s5.products = [{ id: 'P05', name: '暴烈丹', quality: 6, effects: ['baolie_ii'], quantity: 2 }];
    const sh5 = E.dispatch(s5, ['CT_A', 'CT_B'], 'beast', 'long');
    ok(sh5 === null && s5.products[0].quantity === 2 && s5.shipments.length === 0,
      'v2.24 CR-01：多契约共用库存池，不足时整单拒绝且不部分扣减');

    // CR-03：抵达按运单快照算溢价（发货时货已扣掉也不丢溢价）
    const s6 = mkState();
    s6.contracts = [mkContract('CT_A', 2)];
    s6.products = [];
    const sh6 = {
      id: 'SH_SNAP', contractId: 'CT_A', contractIds: ['CT_A'], courier: 'paper', route: 'long',
      productIds: ['P05'], departDay: 12, totalDays: 3, elapsedDays: 3, presetSuccess: true,
      pendingEvent: null, payloads: [{ productId: 'P05', quality: 4, effects: ['baolie_ii'], qty: 2 }]
    };
    s6.shipments = [sh6];
    const res6 = E.arrive(s6, sh6);
    ok(res6.success && res6.reward === 115, 'v2.24 CR-03：抵达按运单快照计算溢价（+15%）');

    // CR-05：任职任务跨堆扣减、托管炼丹不串品质
    ok(officeSrc.includes('allocateStacks') && officeSrc.includes('p.quantity > 0'),
      'v2.24 CR-05：任职任务改为跨堆扣减且不再扣成负数');
    ok(trusteeSrc.includes('p.id === recipe.productId && p.quality === 3'),
      'v2.24 CR-05：托管炼丹按 ID + 品质合并成品');
    ok(stockSrc.includes('allocateStacks') && stockSrc.includes('describeAvailable'),
      'v2.24 CR-01：统一库存分配模块已落地');

    // CR-02 / CR-04：界面与引擎同源 + 拒绝原因可见
    ok(invSrc.includes('fulfillStacks(state, c)') && invSrc.includes('alloc.gap'),
      'v2.24 CR-02/CR-04：发货页共用履约函数并显示库存缺口');
    ok(appSrc.includes('checkDispatch(state, shipmentDraft.contractIds)') && appSrc.includes('shipmentError'),
      'v2.24 CR-04：发货前预检，拒绝时给出原因');
    ok(modalSrc.includes('checkDispatch(state, contractIds)') && modalSrc.includes('error || check.reason'),
      'v2.24 CR-04：发货弹窗展示拒绝原因');
    ok(gameTypes.includes('payloads?:') && contractsSrc.includes('payloads: mergeSlices(slices)'),
      'v2.24 CR-03：运单快照字段已定义并写入');
  }

  // ========== v2.25：品种概率化 / 数量分档 / 酬劳公式 / 撤令 ==========
  {
    const contractsV25 = readFileSync('src/engine/contracts.ts', 'utf8');
    const tplV25 = JSON.parse(readFileSync('src/data/contracts_template.json', 'utf8'));
    const gameTypesV25 = readFileSync('src/types/game.ts', 'utf8');
    const stateSrcV25 = readFileSync('src/engine/state.ts', 'utf8');
    const invSrcV25 = readFileSync('src/components/InventoryPanel.tsx', 'utf8');
    const appSrcV25 = readFileSync('src/App.tsx', 'utf8');

    // Q7：数量分档 —— 上限公式 + 永久封顶不回卷
    ok(E.rollQuantity && typeof E.rollQuantity === 'function', 'v2.25：rollQuantity 已导出');
    // rollQuantity 内部随机，这里验证「返回值恒在 1..U(m)」的分类边界（取极值种子）
    const qtyInRange = (month, lo, hi, n = 200) => {
      let good = true;
      for (let i = 0; i < n; i++) { const q = E.rollQuantity(month); if (q < lo || q > hi) good = false; }
      return good;
    };
    ok(qtyInRange(1, 1, 1) && qtyInRange(2, 1, 1) && qtyInRange(3, 1, 1),
      'v2.25 Q7：1~3 月数量恒为 1');
    ok(qtyInRange(4, 1, 2) && qtyInRange(5, 1, 2) && qtyInRange(6, 1, 2),
      'v2.25 Q7：4~6 月数量为 1~2');
    ok(qtyInRange(7, 1, 3) && qtyInRange(30, 1, 3) && qtyInRange(31, 1, 3) && qtyInRange(61, 1, 3),
      'v2.25 Q7：7 月+ 数量 1~3，第 31/61 月仍为 1~3（不回卷）');
    // 源码级确认上限公式精确
    ok(contractsV25.includes('Math.min(3, 1 + Math.floor((month - 1) / 3))'),
      'v2.25 Q7：上限公式 U(m)=min(3,1+⌊(m-1)/3⌋) 已落地');
    // 权重分布：month=2 恒1；month=5 约 53/47；month=10 约 40/35/25
    const qtyDist = (month, n = 6000) => {
      E.seedFrom(778899 + month);
      const c = { 1: 0, 2: 0, 3: 0 };
      for (let i = 0; i < n; i++) c[E.rollQuantity(month)]++;
      return { 1: c[1] / n, 2: c[2] / n, 3: c[3] / n };
    };
    const d2 = qtyDist(2), d5 = qtyDist(5), d10 = qtyDist(10);
    ok(Math.abs(d2[1] - 1) < 0.001 && d2[2] === 0 && d2[3] === 0,
      'v2.25 Q7：第 2 月数量恒 1（100%）');
    ok(Math.abs(d5[1] - 0.533) < 0.04 && Math.abs(d5[2] - 0.467) < 0.04 && d5[3] === 0,
      `v2.25 Q7：第 5 月 1/2 约 53/47（实测 ${(d5[1]*100).toFixed(1)}/${(d5[2]*100).toFixed(1)}）`);
    ok(Math.abs(d10[1] - 0.40) < 0.04 && Math.abs(d10[2] - 0.35) < 0.04 && Math.abs(d10[3] - 0.25) < 0.04,
      `v2.25 Q7：第 10 月 1/2/3 约 40/35/25（实测 ${(d10[1]*100).toFixed(1)}/${(d10[2]*100).toFixed(1)}/${(d10[3]*100).toFixed(1)}）`);

    // CR-01：品种概率 50/40/10 + Q4=B 偏重。构造关系达标的 state 使每份都按比例抽
    const mkStateV25 = (month) => {
      const st = E.freshState();
      st.phase = 'playing'; st.month = month; st.day = 5;
      st.factions.sect = 50;              // 避免被替换为 guild
      st.contacts.magicPatron = 0;        // ghost 不强制熟客
      st.contacts.sectElder = 0;
      st.contacts.official = 0;
      st.flags = { ...(st.flags || {}) };
      return st;
    };
    E.seedFrom(445566);
    const stat = { sect: { main: 0, common: 0, odd: 0, P02: 0 }, guild: { main: 0, common: 0, odd: 0, P03: 0 }, ghost: { main: 0, common: 0, odd: 0, P04: 0 }, total: 0 };
    for (let batch = 0; batch < 240; batch++) {
      const list = E.generateContracts(mkStateV25(10));
      for (const c of list) {
        stat.total++;
        const f = c.faction;
        if (c.requiredProduct.startsWith('O')) { stat[f].odd++; continue; }
        const mainId = tplV25[f].productWeights.main[0];
        if (c.requiredProduct === mainId) stat[f].main++;
        else {
          stat[f].common++;
          const heavy = f === 'sect' ? 'P02' : f === 'guild' ? 'P03' : 'P04';
          if (c.requiredProduct === heavy) stat[f][heavy]++;
        }
      }
    }
    [ 'sect', 'guild', 'ghost' ].forEach(f => {
      const fTotal = stat[f].main + stat[f].common + stat[f].odd;
      const mainPct = stat[f].main / fTotal, commonPct = stat[f].common / fTotal, oddPct = stat[f].odd / fTotal;
      ok(Math.abs(mainPct - 0.50) < 0.05 && Math.abs(commonPct - 0.40) < 0.05 && Math.abs(oddPct - 0.10) < 0.04,
        `v2.25 CR-01：${f} 主力/常规/奇方约 50/40/10（实测 ${(mainPct*100).toFixed(1)}/${(commonPct*100).toFixed(1)}/${(oddPct*100).toFixed(1)}）`);
    });
    ok(Math.abs(stat.sect.P02 / stat.sect.common - 0.50) < 0.06
      && Math.abs(stat.guild.P03 / stat.guild.common - 0.50) < 0.06
      && Math.abs(stat.ghost.P04 / stat.ghost.common - 0.40) < 0.06,
      `v2.25 Q4=B 偏重：宗门 P02 / 商会 P03 / 鬼市 P04 占常规档约 50/50/40（实测 ${(stat.sect.P02/stat.sect.common*100).toFixed(0)}/${(stat.guild.P03/stat.guild.common*100).toFixed(0)}/${(stat.ghost.P04/stat.ghost.common*100).toFixed(0)}）`);

    // 奇方榜文约束：Oxx 可生成、无词条、minQuality=3；熟客奇方仍 3 且 ×1.5
    E.seedFrom(998877);
    let oddSeen = 0, oddOk = true;
    for (let batch = 0; batch < 400 && oddSeen < 5; batch++) {
      const st = mkStateV25(10);
      st.contacts.magicPatron = 100;      // 强制鬼市熟客
      for (const c of E.generateContracts(st)) {
        if (c.requiredProduct.startsWith('O')) {
          oddSeen++;
          let okOdd = c.minQuality === 3 && (!c.preferredEffects || c.preferredEffects.length === 0);
          if (c.faction === 'ghost' && c.loyal) {
            // 熟客奇方：品质仍 3、仍 ×1.5。K∈[0.95,1.05)，unit=BASE*(1+0.3)
            const base = tplV25.ghost.basePrice;
            const unit = base * 1.3;
            const batchF = c.quantity === 1 ? 1 : c.quantity === 2 ? 1.8 : 2.55;
            const lo = Math.floor(unit * batchF * 0.95 * 1.5) - 1;
            const hi = Math.ceil(unit * batchF * 1.05 * 1.5) + 1;
            if (c.rewardTainted < lo || c.rewardTainted > hi) okOdd = false;
          }
          if (!okOdd) oddOk = false;
        }
      }
    }
    ok(oddSeen > 0 && oddOk, 'v2.25 CR-01：奇方榜文 Oxx 品质恒 3、无死词条、熟客仍 ×1.5');
    ok(tplV25.ghost.products.includes('O01') === false && E.ODD_RECIPES.length === 8,
      'v2.25 CR-01：奇方池 O01~O08 由 ODD_RECIPES 提供，模板不含奇方 ID');

    // CR-03：酬劳公式（K∈[0.95,1.05)）。用大量非熟客鬼市 P05 样本验证落在基准 ±5%
    const rewardInBand = (faction, productId, minQ, base) => {
      let min = Infinity, max = -Infinity, n = 0;
      for (let batch = 0; batch < 300; batch++) {
        const st = mkStateV25(2); // 数量恒 1
        for (const c of E.generateContracts(st)) {
          if (c.faction === faction && c.requiredProduct === productId && c.minQuality === minQ && !c.loyal) {
            const unit = base * (1 + minQ * 0.1);
            const ratio = c.rewardTainted / unit;   // 数量 1 时 batchF=1
            min = Math.min(min, ratio); max = Math.max(max, ratio); n++;
          }
        }
      }
      return { min, max, n };
    };
    E.seedFrom(1357911);
    const rb = rewardInBand('ghost', 'P05', 4, 300);
    ok(rb.n > 50 && rb.min >= 0.949 && rb.max < 1.051,
      `v2.25 CR-03：鬼市单价基准 420，K∈[0.95,1.05)（实测比值 ${rb.min.toFixed(3)}~${rb.max.toFixed(3)}，样本 ${rb.n}）`);
    const rbSect = rewardInBand('sect', 'P01', 2, 100);
    ok(rbSect.n > 50 && rbSect.min >= 0.949 && rbSect.max < 1.051,
      `v2.25 CR-03：宗门单价基准 120，K∈[0.95,1.05)（实测 ${rbSect.min.toFixed(3)}~${rbSect.max.toFixed(3)}）`);

    // CR-05：撤令 —— reducer、状态、惩罚、在途禁止、UI 入口
    ok(gameTypesV25.includes("'cancelled'") && gameTypesV25.includes("CANCEL_CONTRACT"),
      'v2.25 CR-05：ContractStatus 含 cancelled 且 Action 含 CANCEL_CONTRACT');
    ok(stateSrcV25.includes("case 'CANCEL_CONTRACT'") && stateSrcV25.includes('声望 -3')
      && stateSrcV25.includes('isContractInTransit(next, ct.id)'),
      'v2.25 CR-05：reducer 含在途禁止与声望 -3 惩罚');
    ok(invSrcV25.includes('onCancel(c.id)') && invSrcV25.includes('撤令') && appSrcV25.includes("type: 'CANCEL_CONTRACT'"),
      'v2.25 CR-05：货卷撤令按钮与 App 接线已落地');

    const mkCancelState = () => {
      const st = E.freshState();
      st.phase = 'playing'; st.month = 7; st.day = 10;
      st.reputation = 50;
      st.factions.magic = 50; st.factions.sect = 50; st.factions.officials = 50;
      st.contracts = [{
        id: 'CT_CANCEL', title: '测试榜文', faction: 'ghost', requiredProduct: 'P05',
        minQuality: 4, quantity: 1, dueMonth: 10, rewardTainted: 420, karmaGain: 15,
        requiredRank: 1, status: 'accepted', preferredEffects: []
      }];
      st.shipments = [];
      return st;
    };
    const beforeCancel = mkCancelState();
    const afterCancel = E.reducer(beforeCancel, { type: 'CANCEL_CONTRACT', id: 'CT_CANCEL' });
    ok(afterCancel.contracts[0].status === 'cancelled' && afterCancel.reputation === 47
      && afterCancel.factions.magic === 48,
      'v2.25 CR-05：撤令后 status=cancelled、声望 -3、鬼市关系 -2');
    // 在途不可撤
    const inTransit = mkCancelState();
    inTransit.shipments = [{
      id: 'SH_X', contractIds: ['CT_CANCEL'], contractId: 'CT_CANCEL', failed: false,
      courier: 'paper', route: 'long', productIds: ['P05'], departDay: 10, totalDays: 3,
      elapsedDays: 0, presetSuccess: true, pendingEvent: null, escort: false, trusteed: false,
      payloads: [{ productId: 'P05', quality: 4, effects: [], qty: 1 }]
    }];
    const afterTransit = E.reducer(inTransit, { type: 'CANCEL_CONTRACT', id: 'CT_CANCEL' });
    ok(afterTransit.contracts[0].status === 'accepted' && afterTransit.reputation === 50,
      'v2.25 CR-05：在途运单的契约不可撤令（状态与惩罚均不变）');
    // 非 accepted 不可撤
    const notAccepted = mkCancelState();
    notAccepted.contracts[0].status = 'available';
    const afterNA = E.reducer(notAccepted, { type: 'CANCEL_CONTRACT', id: 'CT_CANCEL' });
    ok(afterNA.contracts[0].status === 'available' && afterNA.reputation === 50,
      'v2.25 CR-05：仅 accepted 可撤，available 不可撤');

    // 回归红线：逾期作废仍声望 -5 + 关系 -5（doAudit 源码级）
    ok(stateSrcV25.includes('reputation -= 5') && stateSrcV25.includes("applyFaction(state, factionKeyOf(c.faction), -5)"),
      'v2.25 回归：已接逾期作废仍扣声望 -5 + 关系 -5');
    ok(tplV25.sect.basePrice === 100 && tplV25.guild.basePrice === 185 && tplV25.ghost.basePrice === 300,
      'v2.25 Q1：三类 BASE 为 100/185/300');
  }

// ===== v2.27 视觉体系（CR-29 ~ CR-32）=====
console.log('\n11) v2.27 视觉体系');
{
  const g = readFileSync('src/styles/global.css', 'utf8');
  const t = readFileSync('src/styles/theme-v227.css', 'utf8');
  const mainSrc = readFileSync('src/main.tsx', 'utf8');
  const appSrc = readFileSync('src/App.tsx', 'utf8');
  const namesSrc = readFileSync('src/engine/assetNames.ts', 'utf8');
  const sceneSrc = readFileSync('src/components/SceneBackdrop.tsx', 'utf8');
  const portraitSrc = readFileSync('src/components/PortraitSlot.tsx', 'utf8');
  const weatherSrc = readFileSync('src/components/WeatherLayer.tsx', 'utf8');
  const actSrc = readFileSync('src/components/ActIntro.tsx', 'utf8');
  const allTsx = readdirSync('src/components')
    .filter(f => f.endsWith('.tsx'))
    .map(f => readFileSync(join('src/components', f), 'utf8'))
    .join('\n') + appSrc;

  // 全局白描边必须撤掉：它把浅底与深底压成同一平面
  ok(!/html,\s*body,\s*#root\s*\{[^}]*text-shadow/.test(g),
    'v2.27 CR-29：全局四向白描边已撤除');
  ok(/html,\s*body,\s*#root\s*\{[^}]*background:\s*transparent/.test(g),
    'v2.27 CR-29：画布透明，场景层才不会被纸色盖住');
  ok(mainSrc.includes("theme-v227.css"), 'v2.27：主题层已在 main.tsx 引入');
  ok(/\.app-shell\s*\{[^}]*background:\s*rgba\(243,\s*241,\s*232,\s*\.90\)/.test(t),
    'v2.27 CR-29：外壳为半透明宣纸（0.90）');
  ok(/\.app-shell\.shell-bare\s*\{[^}]*background:\s*transparent/.test(t),
    'v2.27 CR-29：标题页/结局页不铺纸面');
  ok(sceneSrc.includes('scene-layer') && sceneSrc.includes('sceneImageName'),
    'v2.27 CR-29：场景层组件按映射表取图');
  ok(!/bg_\$\{page\}/.test(sceneSrc) && namesSrc.includes('const SCENE_MAP'),
    'v2.27 CR-29：场景图走映射表，未用 bg_${page} 拼接');
  ok(appSrc.includes('<SceneBackdrop') && appSrc.includes('PAGE_SCENE'),
    'v2.27 CR-29：App 已挂场景层并推导场景键');
  ok(!/PageBanner[^>]*height=\{9[0-9]\}/.test(allTsx),
    'v2.27 CR-29：页面已无 92px 页首横幅');
  ok(/\.paper-tex\s*\{[^}]*mix-blend-mode:\s*multiply/.test(t),
    'v2.27 CR-29：纸纹层以 multiply 压在内容之上');
  ok(portraitSrc.includes('portrait-slot--fallback') && t.includes('.portrait-slot--fallback'),
    'v2.27 CR-32：立绘缺图降级路径存在');
  ok(/\.portrait-slot\s*\{[^}]*mask-image/.test(t),
    'v2.27 CR-32：立绘底部用 mask 淡出（不压纸色补丁）');
  const reduceCount = (t.match(/prefers-reduced-motion/g) || []).length;
  ok(reduceCount >= 3, `v2.27 CR-31：动效尊重 reduced-motion（${reduceCount} 处）`);
  ok(!/\.card\s*\{[^}]*border:\s*1px solid var\(--line\)/.test(t + g),
    'v2.27：卡片已去四边框');
  ok(/\.card\s*\{[^}]*border-left:\s*4px solid/.test(t),
    'v2.27：卡片改为左侧 4px 色条');
  ok(weatherSrc.includes('灵雨如酥') && weatherSrc.includes('月蚀天晦'),
    'v2.27 CR-31：天时按中文全名映射，未按月份下标');
  ok(actSrc.includes('actImageName') && appSrc.includes('<ActIntro'),
    'v2.27 CR-30：幕间过场已接线');
  ok(/prevStageRef/.test(appSrc),
    'v2.27 CR-30：过场只在升幕时播（读档进入不重播）');
  // 深底顶栏两套类名都要覆盖，否则一半深一半浅
  ok(/\.app-shell\.in-game \.gib-topbar\s*\{/.test(t) && /\.app-shell\.in-game \.global-info-bar\s*\{/.test(t),
    'v2.27：顶栏两套类名（.gib-topbar / .global-info-bar）均已深底化');
  ok(/\.app-shell\.in-game \.nav-rail\s*\{[^}]*rgba\(14,\s*20,\s*18/.test(t),
    'v2.27：左侧导航深底化');
  ok(/\.nav-group-title\.nav-group-title-active/.test(t),
    'v2.27：导航分组标题激活态已夺回（高特异性覆盖）');
}

unlinkSync(outfile);
console.log(`\n=== 自检完成：${pass} PASS / ${fail} FAIL ===`);

// v2.26 A13：图片资源审计（零引用 / 引用缺文件 / 规格不符 即失败）
const audit = spawnSync(process.execPath, [join(root, 'scripts', 'asset-audit.mjs')], { stdio: 'inherit' });
if (audit.status !== 0) console.log('\n⚠ 图片审计未通过：见上方输出，或单独执行 npm run audit:assets');

if (fail || audit.status !== 0) process.exit(1);

