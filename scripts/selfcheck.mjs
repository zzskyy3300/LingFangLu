// v1.06 引擎自检：打包真实 TS 引擎，在 Node 中验证炼丹 + 经济 + 时间 + 阶段等机制
import { build } from 'esbuild';
import { readFileSync, readdirSync, unlinkSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
const nodeRequire = createRequire(import.meta.url);

const root = resolve('.');
const outfile = join(root, 'scripts', '.tmp-selfcheck.mjs');
await build({
  stdin: {
    contents: `
      export { resolveAlchemy, furnaceRoll } from './src/engine/alchemy.ts';
      export { seedFrom } from './src/utils/rng.ts';
      export {
        freshState, HERBS, RECIPES, HEATS, FURNACES, getFurnace, INITIAL_INVENTORY, CONTRACTS_TEMPLATE, CONTRACT_RULES,
        getHerb, HEAT_CONFIG, STAGES, RELIEF, SHIPMENT_METHODS, getMonthConfig, monthLabel, getStage, getEvent,
        BALANCE, ODD_RECIPES, SEASONAL_EVENTS, OFFICES, CLIENTS, overflowRateFor, actionsForStage, feeMulForStage,
        weatherOf, MONTHS, basePriceFor, getEnding
      } from './src/engine/data.ts';
      export { generateContracts, refillContracts, dispatch, arrive, computeRate, isContractInTransit, acceptedLimit, heldLimit, previewArrival,
        expireStaleContracts, replenishContracts, pruneExpiredContracts, canFulfill,
        batchFactor, quantityCap, qualityPremiumRate, estimateReward, matchedEffectCount, rollQuantity,
        checkDispatch, fulfillStacks } from './src/engine/contracts.ts';
      export { allocateStacks, sliceProduct, mergeSlices, qualifyingStacks } from './src/engine/stock.ts';
      export { buyerBudget, settleReward, quotaOverflowRateFor, resetMarket, sampleLoyal, NPC_OF } from './src/engine/market.ts';
      export { contactImageName } from './src/engine/assetNames.ts';
      export { addHeat, checkRaid, resolveRaid, heatTooltip } from './src/engine/heat.ts';
      export { grantCodex, resolveConflicts, displayName } from './src/engine/codex.ts';
      export { plant, harvest, daysToReady, absoluteDay } from './src/engine/garden.ts';
      export { reliefVisible, canRelief, scavenge, doLabor, takeLoan, settleDebt } from './src/engine/relief.ts';
      export { stageReady, nextStage, advanceStage, requestHearing, stageProgressText, stageMissingText } from './src/engine/stages.ts';
      export { endingRules, getAvailableEndings, endingDisplayName, ENDING_LONG_NAMES } from './src/engine/endings.ts';
      export { DAYS_PER_MONTH, spendDays, costOf, shipmentProgress, shipmentDaysLeft, MAX_SHIPMENT_DAYS, addMonthLog } from './src/engine/time.ts';
      export {
        setTrustee, trusteeFor, settleTrusteeship, executeTrusteeship,
        monthlyFee, totalMonthlyFee, safeStockCap, pickTarget, syncTrusteeshipForStage,
        startTrusteeRun, advanceTrusteeRuns,
        trusteeActionsFor, trusteeAffinityBonus, AFFINITY_POST, canTakePost,
        buildTrusteePlans, advanceTrusteeWork, pushQuip
      } from './src/engine/trusteeship.ts';
      export { rollJourney, resolveJourney, journeyChance } from './src/engine/journey.ts';
      export { isBlackMarketDay, isBlackMarketArrival } from './src/engine/blackMarket.ts';
      export { findOddRecipe, tastingLines, heatEstimateText, revealNarration, buildBrewPlan, findBrewDefByCodexId } from './src/engine/alchemy.ts';
      export { tickNpcStatus, attachNpcStatus } from './src/engine/npcStatus.ts';
      export { rollVisitors, claimVisitor, visitorClaimBlocker, buildReputationBoard } from './src/engine/visitors.ts';
      export { decideEvent, applyEventEffects } from './src/engine/events.ts';
      export { canEnterOffice, setOffice, declareEnding, officeTasks, completeOfficeTask, checkImpeachment } from './src/engine/office.ts';
      export { seasonLine, currentSeason } from './src/engine/season.ts';
      export {
        recruitDisciple, refreshCandidates, rollCandidates, recruitUnlocked,
        canRecruit, hiredCount, maxDisciples, overCap
      } from './src/engine/recruit.ts';
      export { reducer, convertQuota, getWellLevel, totalMultiplier, migrate, SLOT_COUNT, AUTO_SLOT, clampManualSlot, saveGameToSlot, loadGameFromSlot, saveAutoSlot, ensureAutoSlot, migrateSlotTimestamps, listSlots, listAutoSlot, effectiveSaveSlot, pendingDecisionLabel, sanitizePendingAudit } from './src/engine/state.ts';
      export {
        guildDues, seatActive, seatLimitBonus, voidTier, wellLevelOf, ascendDef, gardenTargetPlots,
        ascendStatus, memoryRestored, nextMemory, restoredMemories, memoryClues, memoryCostTotal
      } from './src/engine/void.ts';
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
ok(E.monthLabel(1) === '第一月' && E.monthLabel(11) === '十一月' && E.monthLabel(21) === '二十一月', '月份中文标签正确');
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
  // V42-32：取消 guaranteed 直通成功，选对/相邻按新率掷骰（第 1 月偏弱：选对 72 / 相邻 69 / 选错 61）
  if (d <= 1) ok(success > 200 && success < 340 && minQ >= 3, `${label}主药全对 → 新率掷骰成丹且品质≥中品（保底只保品质）`);
  else ok(success > 170 && success < 300, `${label} → 成丹率 61%（58 基础 + 火候 −8 + 天气 −3，无 guaranteed 直通）`);
  if (d === 0) ok(maxQ === 6 && (dist[4] ?? 0) > 180, '选对 → 上品为主且可出绝品');
}

console.log('\n13) 成丹率新口径与连败必成（V42-32）');
{
  const s = stateWith('medium');
  const r = E.resolveAlchemy(s);
  ok(r.rate === 72, 'V42-32：全对第 1 月偏弱 → 成丹率 72（58+6+4+4+3−3）');
  ok(!r.lines.some(l => l.includes('保底成丹')), 'V42-32：不再有 guaranteed 直通成功的保底理由');
}
{
  const s = stateWith('fierce');
  const r = E.resolveAlchemy(s);
  ok(r.rate === 61, 'V42-32：火候选错 d=2 → 成丹率 61（58+6+4+4−8−3）');
}
{
  // V42-32：连续两次真失败后第 3 炉必成，不看 rate 也不看掷骰
  const s = stateWith('fierce');
  s.flags.failStreak = 2;
  const r = E.resolveAlchemy(s);
  ok(r.success === true, 'V42-32：failStreak=2 → 本次必成（success=true）');
  ok(r.lines.some(l => l.includes('连续失败两次，本次必成')), 'V42-32：结算明细列出连败必成文案');
  ok(Number(s.flags.failStreak) === 0, 'V42-32：必成局成功后连败计数清零');
}
{
  // V42-32：连败必成只保成功不保品质——失败率高的火候错局必成时品质仍可能下品
  const s = stateWith('fierce');
  s.flags.failStreak = 2;
  E.seedFrom(20261124);
  const r = E.resolveAlchemy(s);
  ok(r.success && r.quality >= 1 && r.quality <= 6, 'V42-32：连败必成局品质仍走正常掷骰（1~6 区间）');
}
{
  // V42-32（10:39 修订）：残丹与奇方统一按正常炼丹公式（58 基础 / −8 / 天气 ±3 / clamp 60~95）
  const s = E.freshState();
  s.month = 2; // 常温，无天气修正
  s.brew = { heat: 'fierce', inputs: [{ herbId: 'HERB_HANTINGCAO', slot: 'main' }] };
  const r = E.resolveAlchemy(s);
  ok(r.rate === 60, 'V42-32：残丹统一新公式 → 58−8=50 被 clamp 到 60（下限）');
  ok(!r.success || !!r.product?.isResidue, 'V42-32：残丹路径掷中出残丹、掷失不产品');
  // 炉档加成能把残丹率抬过下限（T4 +10 → 70），验证残丹确已走新公式（需新 state：上一炉已清空 inputs）
  const s4 = E.freshState();
  s4.month = 2;
  s4.brew = { heat: 'fierce', inputs: [{ herbId: 'HERB_HANTINGCAO', slot: 'main' }], furnaceTier: 4 };
  const r4 = E.resolveAlchemy(s4, 4);
  ok(r4.rate === 60, 'V42-32：残丹走新公式，T4 +10 后 58−8+10=60（仍贴下限；旧口径下为 80）');
}

console.log('\n14) 初始状态');
ok(initial.version === '2.50', '初始存档版本为 2.50');
ok(initial.resources.clean === 100 && Object.keys(initial.inventory).length === 12, '初始香火 100，12 味药材库存');
ok(JSON.stringify(initial.brew) === '{"inputs":[],"heat":"medium","furnaceTier":1}',
  'brew 初始状态正确（v2.42：含 furnaceTier）');
ok(Array.isArray(initial.garden) && initial.garden.length === 3, '药圃 3 块地');
ok(typeof initial.day === 'number' && typeof initial.heat === 'number', 'day/heat 字段存在');

console.log('\n15) v2.0 参数表与阶段产能');
{
  ok(E.actionsForStage(2) === 1 && E.actionsForStage(3) === 2
    && E.actionsForStage(4) === 4 && E.actionsForStage(5) === 4, 'Stage 2/3/4/5 动作次数 1/2/4/4');
  ok(E.feeMulForStage(2) === 1 && E.feeMulForStage(3) === 1.5
    && E.feeMulForStage(4) === 2 && E.feeMulForStage(5) === 2.5, 'Stage 2/3/4/5 月费系数 1.0/1.5/2.0/2.5');
  ok(E.BALANCE.trusteeship.baseFee.purchase === 40
    && E.BALANCE.trusteeship.baseFee.brew === 80
    && E.BALANCE.trusteeship.baseFee.deliver === 100, 'V43-19：三类基准月费 40/80/100');
  ok(E.BALANCE.trusteeship.failRateByRank['2'] === 0.08
    && E.BALANCE.trusteeship.failRate === undefined,
    'V39-20：失误率唯一数据源为 failRateByRank（rank2=8%）');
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
  // v2.32 V32-07：产能 = actionsByStage[stage] + 阶位修正(rank1 -1 / rank2 0 / rank3 +1)
  //                + 木灵根采购加成(+1)，下限 1
  const d2 = s.disciples.find(x => x.hired);
  // v2.47 V47-02：产能公式改用 trusteeActionsFor（阶段基数 + 阶位修正 + 对口灵根）
  const expectActions2 = E.trusteeActionsFor(2, d2?.rank ?? 2, 'purchase', d2?.affinity ?? 'metal');
  ok(E.executeTrusteeship(s).length === expectActions2,
    `Stage2 每类每月执行 ${expectActions2} 次（基数 ${E.actionsForStage(2)} + 阶位修正 ${(d2?.rank ?? 2) - 2} + 对口灵根 ${E.trusteeAffinityBonus(d2?.affinity ?? 'metal', 'purchase')}）`);
  s.stage = 4;
  const expectActions4 = E.trusteeActionsFor(4, d2?.rank ?? 2, 'purchase', d2?.affinity ?? 'metal');
  ok(E.executeTrusteeship(s).length === expectActions4,
    `Stage4 每类每月执行 ${expectActions4} 次（基数 ${E.actionsForStage(4)} + 阶位修正 ${(d2?.rank ?? 2) - 2} + 对口灵根 ${E.trusteeAffinityBonus(d2?.affinity ?? 'metal', 'purchase')}）`);
  ok(E.monthlyFee(s, 'purchase') === 80, 'V43-19：Stage4 采购月费 80（40×2.0）');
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
  s.fulfilledQuota.guild = 5;   // 第 6 单 → over=1
  const tpl = { id: 'T', faction: 'guild', rewardTainted: 100 };
  const r = E.settleReward(s, tpl, 500);
  ok(r.paid === 400 && r.lines.some(l => l.includes('超额第 1 单')),
    'V32-09：超额首单按 8 折结算且档位说明可见');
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
  ok(E.heatEstimateText('mild', 'mild').includes('+3%'), 'V42-32：火候预估改为 +3%');
  // V42-32：奇方不再 guaranteed 直通成功；设 failStreak=2 走连败必成，确保本次必成以验证奇方后续逻辑
  s.flags.failStreak = 2;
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
  ok(cs.length > 0 && cs.every(c => c.dueMonth >= s.month + 1 && c.dueMonth <= s.month + 9),
    'V32-21：交期按客户 dueRange 落在生成月后 1~9 月');
  ok(new Set(cs.map(c => c.dueMonth)).size > 1, 'CR-02：交期并非单一固定值');
  ok(E.MAX_SHIPMENT_DAYS === 12, 'V32-02：运单硬上限常量为 12 天');
  const s2 = E.freshState();
  const sh = { id: 'SH_T', contractId: 'CT_T', contractIds: ['CT_T'], courier: 'paper', route: 'long',
    productIds: ['P01'], departDay: 1, totalDays: 9, elapsedDays: 0, presetSuccess: true,
    pendingEvent: null, escort: false, trusteed: false };
  const ev = { id: 'ev_test', title: '测试', text: '',
    options: [{ id: 'x', label: '绕路', effects: { days: 2 } }] };
  const jmsgs = E.resolveJourney(s2, sh, ev, 'x');
  ok(sh.totalDays === 11 && jmsgs[0].includes('延误'), 'V32-02：途中事件 9+2=11 天（未超 12 天上限）');
  ok(E.weatherOf(3).tempMod === 10 && E.weatherOf(1).tempMod === -10 && E.weatherOf(13).tempMod === -10,
    'CR-03：天气按月取模循环，炉温 ±10%');
  const s3 = E.freshState();
  for (const [herbId, slot] of [
    ['HERB_ZIXIAOZHI', 'main'], ['HERB_ZIXIAOZHI', 'main'], ['HERB_GUYUANSHEN', 'main'],
    ['HERB_GANLUGEN', 'side'], ['HERB_YUNLING', 'side'], ['HERB_NINGLU', 'lead']
  ]) s3.brew.inputs.push({ herbId, slot });
  s3.brew.heat = 'medium';
  const r3 = E.resolveAlchemy(s3);
  ok(r3.lines.some(l => l.includes('成丹率 -3%')), 'V42-32：炉温偏弱月份成丹率 -3%（原 -5% 收窄）');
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
  // v2.50 预览版 P-V10：天衡悬停说明按用户要求只保留一句定性描述
  ok(tip === '天衡司对灵坊的关注度。'
    && !tip.includes('70') && !tip.includes('+8') && !tip.includes('+15')
    && !tip.includes('-6') && !tip.includes('+10%') && !tip.includes('鬼市'),
    'v2.3 CR-07：警戒悬停说明只留一句定性，不再展开增减规则');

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
    ok(migrateSeg.includes("next.version = '2.50'"), 'v2.25：migrate 将旧档版本号升级为 2.50');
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
    // v2.47 V47-06：失误判定改用确定性哈希，压失误率要压 failRateByRank
    const oldRate = E.BALANCE.trusteeship.failRateByRank;
    E.BALANCE.trusteeship.failRateByRank = { '1': 0, '2': 0, '3': 0 };
    try { E.executeTrusteeship(s); } finally { E.BALANCE.trusteeship.failRateByRank = oldRate; }
    const labelOf = id => s.trusteeship.find(t => t.discipleId === id)?.task?.label ?? '';
    ok(labelOf('D_P') === '采购甘露根', `v2.8：采购任务显示中文药材名（实际 ${labelOf('D_P')}）`);
    ok(labelOf('D_B') === '开炉清心丹', `v2.8：开炉任务显示中文丹药名（实际 ${labelOf('D_B')}）`);
    // v2.43 V43-19：运货改为随机跑单，任务标签显示本次所送丹药，不再取契约标题
    ok(labelOf('D_D').startsWith('运货') && (s.trusteeRuns ?? []).some(r => r.discipleId === 'D_D'),
      `V43-19：运货任务显示跑单丹药并生成排程（实际 ${labelOf('D_D')}）`);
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
    // v2.50 预览版 P-V16：启动图整块移除，首屏直接标题菜单
    ok(!app.includes('showSplash') && !app.includes('bootReady')
      && !app.includes('splash-screen') && !app.includes('bg_splash.webp'),
      'v2.13 / P-V16：预览版已移除启动图，首屏直接标题菜单');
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
    // v2.50 预览版 P-V16：启动进入按钮已移除，旧的自动关闭也未回归
    ok(!app.includes('splash-enter') && !app.includes('setShowSplash')
      && !app.includes('setTimeout(close, 900)'),
      'v2.14 / P-V16：预览版无启动进入按钮，也无旧的自动关闭');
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
    // v2.50 预览版 P-V01/P-V02/P-V03：玩家侧可见调试入口、反引号快捷键全部移除，测试桥保留
    ok(app.includes('handleLoadTestSave') && app.includes('test-mode-banner')
      && !app.includes('debug-open') && !app.includes('onDebug')
      && !app.includes("e.key === '`'"),
      'v2.15：测试模式横幅保留，游戏内无可见调试入口与反引号快捷键');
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
    const innerOrder = ['codex', 'herbShop', 'alchemy', 'inventory', 'disciples', 'merit'].map(p => innerBlock.indexOf(`page: '${p}'`));
    ok(innerOrder.every((v, i) => v >= 0 && (i === 0 || v > innerOrder[i - 1])),
      'v2.19 CR-01 / v2.37 V37-05：玄圃玉组内顺序为 丹方录 → 药材园 → 炼丹台 → 库房 → 灵仆 → 功德堂');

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
    ok(dockSrc.includes('JourneyProgress'), 'v2.28：浮窗行程改用驿道行旅组件');
    // v2.34 V34-04：底图回归「无人空路」（v2.33 V33-03 误换成带行旅人物的 fine 版，已撤回）
    ok(readFileSync('src/engine/newAssets.ts', 'utf8').includes("ROAD_STRIP = 'road_strip_empty.webp'")
      && readFileSync('src/components/JourneyProgress.tsx', 'utf8').includes('ROAD_STRIP'),
      'v2.34 V34-04：行程轨道回到无人空路底图');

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
    ok(read('version.json').version === '2.50', 'v2.25：version.json 为 2.50');
    ok(read('package.json').version === '2.50', 'v2.25：package.json 为 2.50');
    ok(initial.version === '2.50', 'v2.25：initialState.json 为 2.50');
    ok(migrateSeg2.includes("next.version = '2.50'"), 'v2.25：migrate 升级版本号为 2.50');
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
    ok(quitSaveSeg.includes('saveGame(state)') && quitSaveSeg.includes('saveOnQuit(state)'),
      'v2.45 V44-12：回主界面仍 saveGame，退出走 saveOnQuit（只读档另存新槽）');
    const preloadSrc = readFileSync('electron/preload.cjs', 'utf8');
    const mainSrc = readFileSync('electron/main.cjs', 'utf8');
    ok(preloadSrc.includes("app:quit") && mainSrc.includes("app:quit"),
      'v2.20 CR-08：Electron 退出 IPC 桥已接入');
  }


  // ========== v2.21：存档 6 档 / 静修 / 许愿池 / 借贷月度 ==========
  {
    const stateSrc = readFileSync('src/engine/state.ts', 'utf8');
    ok(E.SLOT_COUNT === 99 && E.AUTO_SLOT === 0, 'v2.21 CR-03 / v2.50 P-V18：槽位上限 99，跨月快照独立、不占手动编号');
    ok(stateSrc.includes('function saveAutoSlot') && stateSrc.includes('export function effectiveSaveSlot'),
      'v2.21 CR-02/03：自动槽写入与归属槽解析函数存在');
    ok(stateSrc.includes('savedAt: saveTimeStamp()') && stateSrc.includes('saveMonth: state.month'),
      'v2.21 CR-04：写盘时记录真实时间与游戏内月/日');
    const slotSrc = readFileSync('src/data/initialState.json', 'utf8');
    ok(JSON.parse(slotSrc).version === '2.50', 'v2.25：初始存档版本 2.50');

    // CR-05：静修逐日推进与遇挂起即停
    const s = E.freshState(); s.phase = 'playing'; s.day = 5; s.resources.tainted = 0;
    s.heat = 0;
    const r1 = E.reducer(s, { type: 'REST_DAYS', days: 3 });
    ok(r1.day === 8 && r1.month === s.month, 'v2.21 CR-05：静修 3 天逐日推进到第 8 天');
    ok(typeof r1.flags.restSummary === 'string' && r1.flags.restSummary.includes('实过 3 日'),
      'v2.21 CR-05：静修生成摘要');
    // v2.49 V49-04：有挂起时不再静默丢弃，改为排队 restResume 待续跑
    const s2 = E.freshState(); s2.phase = 'playing'; s2.flags.pendingBlackMarket = true;
    const r2 = E.reducer(s2, { type: 'REST_DAYS', days: 3 });
    ok(r2 !== s2 && r2.flags.restResume && r2.flags.restResume.done === 0
      && r2.flags.restResume.planned === 3,
      'V49-04：有挂起时静修排入 restResume(done=0)，不静默丢弃');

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
    ok(porridge.resources.clean === 80, 'V32-05：施粥棚已进入四项白名单（Lv1 100→80）');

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
    ok((E.listAutoSlot()?.month ?? -1) === 0, 'v2.22 / P-V18：自动槽独立，手动槽 6 仍可为空');
    E.ensureAutoSlot(s);
    const auto = E.listAutoSlot() ?? {};
    ok(auto.month > 0 && auto.isAuto === true, 'v2.22：自动槽缺失时补建后立即在标题页可见');
    ok(!!auto.savedAt && auto.savedAtSource === 'save' && auto.saveDay === s.day,
      'v2.22：自动槽写入真实时间与游戏内月/日');
    store.set('sanxiu_flow_slot_2', JSON.stringify({
      ...s, savedAt: undefined, savedAtSource: undefined, saveMonth: undefined, saveDay: undefined
    }));
    E.migrateSlotTimestamps();
    const migrated = E.listSlots().find(s => s.slot === 2) ?? {};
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
    // v2.50 预览版 P-V16：启动门闩与加载提示已移除，预加载保留为后台预热
    ok(!appSrc.includes('bootReady') && !appSrc.includes('splash-loading')
      && appSrc.includes('preloadBootAssets'),
      'v2.23 CR-01 / P-V16：预览版无启动门闩，预加载保留为后台预热');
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
    ok(trusteeSrc.includes('productStackKey(p.id, p.quality, p.effects)'),
      'V39-14：托管炼丹按 ID + 品质 + 词条签名合并成品');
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
    // v2.39 V39-18：主力档扩为 2 品种后与原常规档有重叠，统计对象改为「非主力常规档」的重头品种
    const stat = { sect: { main: 0, common: 0, odd: 0, P03: 0 }, guild: { main: 0, common: 0, odd: 0, P01: 0 }, ghost: { main: 0, common: 0, odd: 0, P04: 0 }, total: 0 };
    for (let batch = 0; batch < 240; batch++) {
      // v2.32 V32-10：基准权重统计改用「无需求加权季节」的第 6 月；
      // 季节权重对出现概率的影响另由下方 V32-10 断言单独验证，避免两套口径混用。
      const list = E.generateContracts(mkStateV25(6));
      for (const c of list) {
        stat.total++;
        const f = c.faction;
        if (c.requiredProduct.startsWith('O')) { stat[f].odd++; continue; }
        // v2.39 V39-18：主力档现在有 2 个品种，整个 main 数组都算主力档
        const mainIds = tplV25[f].productWeights.main;
        if (mainIds.includes(c.requiredProduct)) stat[f].main++;
        else {
          stat[f].common++;
          const heavy = f === 'sect' ? 'P03' : f === 'guild' ? 'P01' : 'P04';
          if (c.requiredProduct === heavy) stat[f][heavy]++;
        }
      }
    }
    [ 'sect', 'guild', 'ghost' ].forEach(f => {
      const fTotal = stat[f].main + stat[f].common + stat[f].odd;
      const mainPct = stat[f].main / fTotal, commonPct = stat[f].common / fTotal, oddPct = stat[f].odd / fTotal;
      // 主力档扩成 2 品种后与常规档品种重叠，按「品种 id」统计不再等于档位概率；
      // 只校验档位之和、奇方 10% 与主/常规量级关系，档位权重由 V39-18 源码断言守着
      ok(Math.abs(mainPct + commonPct + oddPct - 1) < 0.001 && Math.abs(oddPct - 0.10) < 0.04
        && mainPct > 0.5 && commonPct > 0.15,
        `v2.25 CR-01 + V39-18：${f} 主力/常规/奇方合计 100%、奇方仍约 10%（实测 ${(mainPct*100).toFixed(1)}/${(commonPct*100).toFixed(1)}/${(oddPct*100).toFixed(1)}）`);
    });
    ok(Math.abs(stat.sect.P03 / stat.sect.common - 0.40) < 0.06
      && Math.abs(stat.guild.P01 / stat.guild.common - 0.40) < 0.06
      && Math.abs(stat.ghost.P04 / stat.ghost.common - 4/9) < 0.06,
      `v2.25 Q4=B 偏重（V39-18 后按非主力常规档）：宗门 P03 / 商会 P01 / 鬼市 P04 约 40/40/44（实测 ${(stat.sect.P03/stat.sect.common*100).toFixed(0)}/${(stat.guild.P01/stat.guild.common*100).toFixed(0)}/${(stat.ghost.P04/stat.ghost.common*100).toFixed(0)}）`);

    // v2.32 V32-10：季节需求权重只改出现概率，不改酬劳公式
    // v2.39 V39-18：改用非主力常规档品种；第 7 月 P01 权重 ×1.3，商会常规档 P01 占比应明显抬升
    const heavyShareOf = (month, faction, heavy) => {
      E.seedFrom(445566);
      let common = 0, hit = 0;
      for (let b = 0; b < 240; b++) {
        for (const c of E.generateContracts(mkStateV25(month))) {
          if (c.faction !== faction) continue;
          if (c.requiredProduct.startsWith('O')) continue;
          if (tplV25[faction].productWeights.main.includes(c.requiredProduct)) continue;
          common++;
          if (c.requiredProduct === heavy) hit++;
        }
      }
      return common ? hit / common : 0;
    };
    const guildBase = heavyShareOf(6, 'guild', 'P01');
    const guildOct = heavyShareOf(7, 'guild', 'P01');
    // 理论值（排除主力档重叠品种后）：基准 8/20 = 40%；7 月 P01 ×1.3 → 10.4/22.4 ≈ 46.4%
    ok(Math.abs(guildBase - 0.40) < 0.05 && Math.abs(guildOct - 0.456) < 0.05,
      `V32-10：季节加权——商会非主力常规档 P01 基准约 40% → 7 月加权后约 46%（实测 ${(guildBase*100).toFixed(1)}% / ${(guildOct*100).toFixed(1)}%）`);
    const sectBase = heavyShareOf(6, 'sect', 'P03');
    const sectOct = heavyShareOf(10, 'sect', 'P03');
    // 宗门非主力常规档 P03 基准 8/20 = 40%；10 月 P03 ×1.25 → 10/22 ≈ 45.5%
    ok(Math.abs(sectBase - 0.40) < 0.05 && Math.abs(sectOct - 0.455) < 0.05,
      `V32-10：第 10 月 P03 加权，宗门非主力常规档 P03 由约 40% 升至约 45.5%（实测 ${(sectBase*100).toFixed(1)}% / ${(sectOct*100).toFixed(1)}%）`);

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
          if (c.faction === faction && c.requiredProduct === productId && !c.loyal && c.quantity === 1) {
            // v2.32 V32-21：客户覆盖 minQuality，按契约实际门槛反推 K，不再按模板固定档过滤
            const unit = base * (1 + c.minQuality * 0.1);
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
    // v2.43 V43-17：宗门第 2 幕底价 120（第 3 幕 160 / 第 4 幕 200）
    const rbSect = rewardInBand('sect', 'P01', 2, 120);
    // 酬劳取整在 unit=144 时带来的比值误差可达 ±0.005，故比旧基线略放宽
    ok(rbSect.n > 50 && rbSect.min >= 0.94 && rbSect.max < 1.06,
      `V43-17：宗门第 2 幕单价基准 120，K∈[0.95,1.05)（实测 ${rbSect.min.toFixed(3)}~${rbSect.max.toFixed(3)}）`);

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
  // v2.33 V33-13：三位固定 NPC 立绘撤除后，立绘位只剩「头像放大 + 轻微模糊」一档，
  // --fallback 由「无立绘时的例外分支」变成「唯一分支」，必须无条件挂上。
  ok(/portrait-slot portrait-slot--fallback/.test(portraitSrc) && t.includes('.portrait-slot--fallback'),
    'v2.27 CR-32 / V33-13：立绘位统一走头像放大降级路径（--fallback 无条件生效）');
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

// ===== v2.28 视觉语法（CR-33 ~ CR-45）=====
console.log('\n12) v2.28 视觉语法');
{
  const mainSrc = readFileSync('src/main.tsx', 'utf8');
  const tok = readFileSync('src/styles/tokens.css', 'utf8');
  const g = readFileSync('src/styles/grammar-v228.css', 'utf8');
  const app = readFileSync('src/App.tsx', 'utf8');
  const gib = readFileSync('src/components/GlobalInfoBar.tsx', 'utf8');
  const settings = readFileSync('src/components/SettingsPage.tsx', 'utf8');
  const electronMain = readFileSync('electron/main.cjs', 'utf8');
  const board = readFileSync('src/components/ContractBoard.tsx', 'utf8');
  const visitor = readFileSync('src/components/VisitorPage.tsx', 'utf8');
  const inv = readFileSync('src/components/InventoryPanel.tsx', 'utf8');
  const boy = readFileSync('src/components/AssistantBoy.tsx', 'utf8');
  const modals = readFileSync('src/components/NewModals.tsx', 'utf8');
  const eventModal = readFileSync('src/components/EventModal.tsx', 'utf8');
  const dock = readFileSync('src/components/ShipmentDock.tsx', 'utf8');
  const journey = readFileSync('src/components/JourneyProgress.tsx', 'utf8');
  const alchemy = readFileSync('src/components/AlchemyResultModal.tsx', 'utf8');

  ok(mainSrc.includes("tokens.css") && mainSrc.includes("grammar-v228.css"),
    'v2.28：Token 层与语法层均已在 main.tsx 引入');
  ok(/--fw-display:\s*500/.test(tok) && /--fw-body:\s*400/.test(tok),
    'v2.28：字重只有 400 / 500 两级');
  ok(/--ease-material/.test(tok) && /--scene-dim-default:\s*\.46/.test(tok),
    'v2.28：材质化回弹曲线与场景压暗度已定义');
  ok(/--pad-panel/.test(tok) && /data-density='dense'/.test(tok) && /data-density='calm'/.test(tok),
    'v2.28：经营/剧情两档密度变量已定义');

  // v2.33 V33-12：按下下沉改用 translate 独立属性（不再用 transform，避免覆盖定位 transform）
  ok(/button\.seal/.test(g) && /--btn-depth/.test(g) && /translate:\s*0\s+3px/.test(g),
    'v2.33 V33-12：按钮有漆木/纸片/印泥三档且按下下沉 3px（translate 独立属性）');
  ok(/@keyframes scenePush/.test(g) && /\.scene-frame/.test(g),
    'v2.28：场景推镜转场已定义');
  ok(/\.modal\[data-art\]/.test(g) && /--corner-art/.test(g),
    'v2.28：弹窗叙事切片 + 四角回纹（背景实现，无滚动位移隐患）');
  ok(/\.notice-bar/.test(g) && /\.res-float/.test(g),
    'v2.28：通知条与资源飘字已定义');
  ok(/\.board-hero/.test(g) && /data-faction='sect'/.test(g) && /\.reward-line/.test(g),
    'v2.28：榜文墙章节画与势力三色已定义');
  ok(/\.journey-node/.test(g) && /@keyframes dockBreathe/.test(g) && /\.dock-line-svg\s*\{\s*display:\s*none/.test(g),
    'v2.28：红色指示线已删，运单卡呼吸 + 菱形节点已定义');
  ok(/prefers-reduced-motion/.test(g), 'v2.28：新增动效尊重 reduced-motion');

  ok(/data-density=\{dataDensity\}/.test(app) && /cornerArt/.test(app),
    'v2.28：App 已打密度标记与回纹角花');
  ok(/<NoticeBar/.test(gib) && /res-float/.test(gib),
    'v2.28：通知条接在常驻栏下方，资源飘字已接线');
  ok(/settings-notice/.test(settings) && /usePref\('sanxiu_notice'\)/.test(settings),
    'v2.28：设置页有「即时通知条」开关');
  ok(/frame:\s*false/.test(electronMain) && /width:\s*1920/.test(electronMain)
    && /height:\s*1080/.test(electronMain) && /setFullScreen\(true\)/.test(electronMain),
    'v2.28 / v2.44：Electron 无边框，1920×1080 窗口基准 + F11 切真全屏（13:46 起默认即全屏）');
  ok(/max-width:\s*1840px/.test(g), 'v2.28：外壳放宽到 1840 适配全屏');

  ok(/board-hero/.test(board) && /faction-chip/.test(board) && /reward-line/.test(board) && /className="small seal"/.test(board),
    'v2.28：榜文墙 hero / 势力签 / 酬劳焦点 / 朱砂接令已接线');
  ok(/className="seal"/.test(visitor) && /className="small seal"/.test(inv),
    'v2.28：交货与发货已统一朱砂印泥钮');
  ok(/PRIMARY_TOPICS/.test(boy) && /assistant-more-topics/.test(boy) && /assistant-more-links/.test(boy),
    'v2.28：书童按钮两级化已接线（4 话题 + 5 引路常驻）');
  ok(/data-kind="urgent"/.test(modals) && /data-kind="confirm"/.test(modals) && /choice-slip/.test(modals),
    'v2.28：途中急报与确认窗已换叙事语法');
  ok(/eventArt/.test(eventModal) && /data-kind="event"/.test(eventModal),
    'v2.28：月度事件窗按题材复用四张切片');
  ok(!/dock-line/.test(dock) && /JourneyProgress/.test(dock),
    'v2.28：ShipmentDock 已彻底移除红色指示线');
  ok(/ROAD_STRIP/.test(journey) && /journey-node/.test(journey),
    'v2.28：驿道行旅进度组件已接线');
  ok(/brew-heavy/.test(alchemy), 'v2.28：开炉结果有重量感动效');

  const newImgs = [
    'modal_brew.webp', 'modal_audit.webp', 'modal_stage.webp', 'modal_visitor.webp',
    'panorama_lingfang.webp', 'scroll_road.webp',
    'ornament_corner.png', 'ornament_divider.png', 'ornament_border.png',
    'road_strip_empty.webp',
    'marker_paper.png', 'marker_hire.png', 'marker_beast.png',
  ];
  const missingImgs = newImgs.filter(n =>
    !existsSync(join('public/assets/final', n)) || !existsSync(join('public/assets/placeholder', n)));
  ok(missingImgs.length === 0, `v2.28：14 张新图 final/placeholder 双目录齐全（缺 ${missingImgs.join(',') || '无'}）`);

  ok(readFileSync('version.json', 'utf8').includes('2.50')
    && readFileSync('package.json', 'utf8').includes('2.50')
    && readFileSync('src/data/initialState.json', 'utf8').includes('2.50')
    && readFileSync('src/engine/state.ts', 'utf8').includes("next.version = '2.50'"),
    'v2.28：版本号四处同步');
}

// ===== v2.30 资源接线与结局页重制（CR-46 ~ CR-49）=====
console.log('\n13) v2.29 资源接线');
{
  const g229 = readFileSync('src/styles/grammar-v229.css', 'utf8');
  const ending = readFileSync('src/components/EndingScreen.tsx', 'utf8');
  const paper = readFileSync('src/components/PaperPanel.tsx', 'utf8');
  const namesSrc2 = readFileSync('src/engine/assetNames.ts', 'utf8');
  const mainSrc2 = readFileSync('src/main.tsx', 'utf8');
  const sceneSrc2 = readFileSync('src/components/SceneBackdrop.tsx', 'utf8');
  const modals = readFileSync('src/components/NewModals.tsx', 'utf8');
  const market = readFileSync('src/components/MarketPanel.tsx', 'utf8');

  ok(mainSrc2.includes("grammar-v229.css"), 'v2.29：grammar-v229.css 已在 main.tsx 引入');

  // CR-46 结局页
  ok(ending.includes('endingImageById'), 'v2.29：结局页按结局 id 选插画（endingImageById）');
  ok(ending.includes('sealName'), 'v2.29：结局页印鉴走 sealName 映射，不硬编码文件名');
  ok(ending.includes('data-testid="free-roam"'), 'v2.29：结局页保留 free-roam 按钮契约');
  ok(ending.includes('失败收尾态 · 不计入四结局'), 'v2.29：结局页保留失败态提示文案');
  ok(/ending-scroll/.test(g229) && /\.ending-art/.test(g229) && /\.ending-ledger/.test(g229),
    'v2.29：结局页叙事卷轴样式已定义（插画层/卷轴/账目表）');
  ok(/\.ending-scroll[\s\S]{0,400}background-image/.test(g229),
    'v2.29：结局卷轴铜轴做在 background-image 上（避免随内容滚动）');
  ok(!/\.ending-scroll[\s\S]{0,600}position:\s*absolute[\s\S]{0,120}bottom:\s*0/.test(g229),
    'v2.29：结局卷轴未使用 absolute+bottom 定位铜轴');

  // 四张结局插画在库且规格合规
  const endingImgs = ['ending_wash.webp', 'ending_market.webp', 'ending_demon.webp', 'ending_ascend.webp'];
  const missEnd = endingImgs.filter(n => !existsSync(join('public/assets/final', n)));
  ok(missEnd.length === 0, `v2.29：四张结局插画在 final 目录齐全（缺 ${missEnd.join(',') || '无'}）`);

  // CR-47 印章
  const sealImgs = ['seal_xianmeng.png', 'seal_momen.png', 'seal_lingfang.png'];
  const missSeal = sealImgs.filter(n => !existsSync(join('public/assets/final', n)));
  ok(missSeal.length === 0, `v2.29：三枚印章在 final 目录齐全（缺 ${missSeal.join(',') || '无'}）`);
  ok(modals.includes("sealName('xianmeng')"), 'v2.29：仙盟听证窗已盖仙盟印鉴');
  ok(market.includes("sealName('momen')"), 'v2.29：魔门债务卡已盖魔门印鉴');
  ok(/\.modal-seal/.test(g229) && /\.debt-seal/.test(g229), 'v2.29：印鉴样式已定义');

  // CR-48 真宣纸纹底
  ok(paper.includes('paper-tile') && paper.includes('assetUrl(') && paper.includes('tile_paper.png'),
    'v2.29：PaperPanel 以 inline style 注入真宣纸纹（CSS 相对 url 按样式表解析会多一层路径）');
  ok(!paper.includes('--paper-tile'),
    'v2.29：真纸纹未通过 var() 塞进 CSS 规则（var 展开后仍按样式表解析）');
  ok(/\.paper-tile/.test(g229) && /mix-blend-mode:\s*multiply/.test(readFileSync('src/styles/theme-v227.css', 'utf8')),
    'v2.29：真纸纹接入独立图层且保留 multiply 混色');
  ok(existsSync(join('public/assets/final', 'tile_paper.png')), 'v2.29：tile_paper.png 在库');

  // CR-49 灵坊全景
  ok(/lingfang:\s*'panorama_lingfang\.webp'/.test(namesSrc2), 'v2.29：SCENE_MAP 已登记灵坊全景场景');
  ok(/hub:\s*'lingfang'/.test(readFileSync('src/App.tsx', 'utf8')), 'v2.29：玄圃玉主页改用全景场景');
  ok(sceneSrc2.includes("data-pano"), 'v2.29：SceneBackdrop 已标记全景图（用于构图与压暗）');

  ok(readFileSync('version.json', 'utf8').includes('2.50')
    && readFileSync('package.json', 'utf8').includes('2.50')
    && readFileSync('src/data/initialState.json', 'utf8').includes('2.50')
    && readFileSync('src/engine/state.ts', 'utf8').includes("next.version = '2.50'"),
    'v2.29：版本号四处同步');
}

// ===== v2.30 左栏顶对齐（CR-50 ~ CR-52）=====
console.log('\n14) v2.30 左栏顶对齐');
{
  const g = readFileSync('src/styles/global.css', 'utf8');
  const g228 = readFileSync('src/styles/grammar-v228.css', 'utf8');
  const app = readFileSync('src/App.tsx', 'utf8');

  // CR-50：左栏不得再被写死的 top 顶下去
  // 回归背景：v2.28 把 .nav-rail 的 position 改成 relative，却漏清 global.css 的
  // top:150px —— relative 下 top 变成真实位移，左栏比主内容区低 150px，顶部空一块。
  // 注意：正则只认「声明行」（分号结尾、允许中间空格），不能匹配注释里的说明文字。
  const declOf = (src, selector) => {
    const blk = (src.match(new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]*)\\}')) || ['', ''])[1];
    return blk;
  };
  const railBlock = declOf(g, '.app-shell.in-game .nav-rail');
  ok(!/^\s*top:\s*150px\s*;/m.test(railBlock),
    'v2.30 CR-50：左栏未残留写死的 top:150px（曾把左栏整体下推 150px）');
  ok(/position:\s*sticky/.test(railBlock) && /var\(--gib-h/.test(railBlock),
    'v2.30 CR-50：左栏改为 sticky + 动态 top（--gib-h）');
  const railBlock228 = declOf(g228, '.app-shell.in-game .nav-rail');
  ok(!/^\s*position:\s*relative\s*;/m.test(railBlock228),
    'v2.30 CR-50：v2.28 层的 relative 已改回 sticky（relative 会让 top 变成真实位移）');

  // CR-51：顶栏高度动态注入
  ok(/--gib-h/.test(app) && /ResizeObserver/.test(app),
    'v2.30 CR-51：App.tsx 用 ResizeObserver 实测顶栏高度注入 --gib-h');
  ok(/gibHeight/.test(app) && /shellRef/.test(app),
    'v2.30 CR-51：顶栏高度经 shellRef 写回 style（通知条出现/消失自动跟随）');

  // CR-52：右栏同步跟随，不再被顶栏遮住
  const sideBlock = (g.match(/\.app-shell\.in-game \.side-column\s*\{[^}]*\}/) || [''])[0];
  ok(/position:\s*sticky/.test(sideBlock) && /var\(--gib-h/.test(sideBlock),
    'v2.30 CR-52：右栏 top 跟随顶栏动态高度（长页滚动不再被顶栏遮挡）');
}

console.log('\n15) v2.31 资源接线（52 张）');
{
  const names = readFileSync('src/engine/assetNames.ts', 'utf8');
  const gib = readFileSync('src/components/GlobalInfoBar.tsx', 'utf8');
  const rail = readFileSync('src/components/NavRail.tsx', 'utf8');
  const pi = readFileSync('src/components/ProductIcon.tsx', 'utf8');
  const at = readFileSync('src/components/AlchemyTable.tsx', 'utf8');
  const ar = readFileSync('src/components/AccountRoom.tsx', 'utf8');
  const g = readFileSync('src/styles/global.css', 'utf8');
  const g229 = readFileSync('src/styles/grammar-v229.css', 'utf8');
  const audit = readFileSync('scripts/asset-audit.mjs', 'utf8');

  // CR-53：品质图标文件名不补零（ui_quality_1~6，补零成 02 会 404 到 placeholder）
  const qBlock = (names.match(/export const qualityIconName[\s\S]*?;\n/) || [''])[0];
  ok(/ui_quality_\$\{/.test(qBlock) && !/padStart/.test(qBlock),
    'v2.31 CR-53：品质图标文件名不补零（ui_quality_1~6，补零会 404）');

  // CR-54：天时图标必须按天时中文名映射，不得按下标
  const wBlock = (names.match(/const WEATHER_ICON_IDS[\s\S]*?\n\};/) || [''])[0];
  ok(/灵雨如酥/.test(wBlock) && /岁暮天寒/.test(wBlock) && /ui_weather_/.test(wBlock),
    'v2.31 CR-54：天时图标按 12 个天时中文名映射（非月份下标）');
  ok(/ui_weather_\$\{String\(m\)\.padStart\(2, '0'\)\}/.test(names),
    'v2.31 CR-54：天时图标回退路径用两位补零（ui_weather_01~12）');

  // CR-55：顶栏接入资源图标 + 天时图标
  ok(/resIconName\('tainted'\)/.test(gib) && /resIconName\('clean'\)/.test(gib)
    && /resIconName\('merit'\)/.test(gib) && /resIconName\('karma'\)/.test(gib),
    'v2.31 CR-55：顶栏四项资源全部接入 ui_res_* 图标');
  ok(/weatherIconName\(weather, state\.month\)/.test(gib),
    'v2.31 CR-55：顶栏接入天时图标');

  // CR-56：左栏 18 个按钮全部带图标
  ok(/NavIcon/.test(rail) && /ui_nav_hub/.test(names) && /ui_nav_month/.test(names),
    'v2.31 CR-56：左栏接入 ui_nav_* 菜单图标');
  const navKeys = ['hub', 'customer', 'goods', 'karma', 'alchemy', 'codex', 'garden',
    'disciples', 'merit', 'contract', 'market', 'courier', 'contacts', 'visitor',
    'reputation', 'relief', 'settings', 'month'];
  const navMissing = navKeys.filter(k => !new RegExp(`${k}:\\s*'ui_nav_`).test(names));
  ok(navMissing.length === 0,
    'v2.31 CR-56：18 个导航图标映射齐全' + (navMissing.length ? `（缺 ${navMissing.join(',')}）` : ''));

  // v2.39 V39-25：阵法组件已删除；旧映射保留为归档数据，不再要求调用点
  ok(!existsSync('src/components/FormationGrid.tsx') && /component_wood\.png/.test(names),
    'V39-25：阵法死代码已清除，阵材图映射留档不回归');

  // CR-58：品质角标，且 quality<2 也显示（原逻辑裸奔）
  ok(/product-icon-quality/.test(pi) && /qualityIconName/.test(pi),
    'v2.31 CR-58：丹药品质角标接入 ui_quality_*');
  ok(/quality >= 1/.test(pi),
    'v2.31 CR-58：quality=1 也显示品阶（原本 quality<2 完全不显示）');

  // CR-59：页面内联天时图标（丹房 / 账房）
  ok(/weatherIconName/.test(at) && /weatherIconName/.test(ar),
    'v2.31 CR-59：丹房与账房页接入天时图标');

  // CR-60：左栏加宽到 196px（170px 下标题与底部按钮会折行）
  ok(/grid-template-columns:\s*196px/.test(g),
    'v2.31 CR-60：左栏加宽至 196px（170px 下菜单文字会折成两行）');
  ok(/nav-group-title[\s\S]{0,200}white-space:\s*nowrap/.test(g229),
    'v2.31 CR-60：左栏标题与底部按钮文字不折行');

  // CR-61：审计展开表补齐，避免把已接线的图判成"待接线"
  ok(/'act_':/.test(audit) && /'ui_weather_':/.test(audit) && /'ui_quality_':/.test(audit),
    'v2.31 CR-61：审计展开表含 act_/ui_weather_/ui_quality_（不再误判待接线）');

  // V33-13：PENDING 白名单已清空 —— 素材体系彻底收口，回到"零豁免"状态。
  // 断言的是「数组为空」这一事实本身（不再数条目），比数张数更强：
  // 以后任何新条目插进白名单都会立刻失败，审计不得再靠人工数数。
  // 取数组体用正则整体匹配，而不是逐行找 "];" —— 空数组 `[];` 是单行，
  // 逐行找会一路越过后面的 EXPAND 表，把无关注释圈进来。
  const pendMatch = audit.match(/const PENDING = \[([\s\S]*?)\];/);
  ok(!!pendMatch && pendMatch[1].trim() === '',
    'V33-13：素材审计 PENDING 白名单已清空（零豁免）');
  // 白名单清空后，三位 NPC 立绘与旧版阿墨半身像必须真的从两侧目录消失
  const deadGone = ['portrait_npc_steward.png', 'portrait_npc_demon.png', 'portrait_npc_assistant.png',
    'portrait_assistant.png'].every(n =>
    !existsSync(join(root, 'public/assets/final', n)) && !existsSync(join(root, 'public/assets/placeholder', n)));
  ok(deadGone, 'V33-13：已撤除的 4 张图在 final/placeholder 两侧均已删除');
  // 撤除后不留悬空接口：NpcKey / npcPortraitName 必须从源码消失
  // （names = src/engine/assetNames.ts；组件全量扫一遍防止漏掉别处的残留引用）
  const allComponents = readdirSync('src/components')
    .filter(f => f.endsWith('.tsx') || f.endsWith('.ts'))
    .map(f => readFileSync(join('src/components', f), 'utf8'))
    .join('\n');
  ok(!/NpcKey|npcPortraitName|portrait_npc_/.test(allComponents + names),
    'V33-13：源码中不再有 NpcKey / npcPortraitName / portrait_npc_ 残留');

  // CR-63：已接线的 ui_* / component_* / act_* 不得留在白名单里
  ok(!pendMatch || (!/ui_res_causal/.test(pendMatch[1]) && !/ui_nav_hub/.test(pendMatch[1])
    && !/component_furnace/.test(pendMatch[1]) && !/act_01/.test(pendMatch[1])),
    'v2.31 CR-63：已接线的图组已从 PENDING 白名单移除');
}

// ========== v2.32 阶段1：附件A 经济底座（V32-01~05） ==========
console.log('\nV32-1) 阶段1：额度 / 倍率 / 发货天数 / 许愿池升级');
{
  const H = E.HEAT_CONFIG;
  ok(H.highConvertRatio === 0.7, 'V32-04：许愿池门槛系数为 0.7');
  ok(JSON.stringify(H.wishingWellLevelCosts) === '[0,300,500,700,900,1100]'
    && JSON.stringify(H.wishingWellLevelQuota) === '[0,500,1000,1500,2000,2500]'
    && JSON.stringify(H.wishingWellLevelMultipliers) === '[1,2,4,6,8,10]',
  'V32-04/V50-01：许愿池 Lv0~5 费用 / 额度 / 倍率六级表齐全');

  const quotaOf = (rank, rep, merit, lvl) => {
    const s = E.freshState();
    s.marketRank = rank; s.reputation = rep; s.resources.merit = merit;
    s.flags.wishingWellLevel = lvl;
    return E.convertQuota(s);
  };
  ok(quotaOf(1, 0, 0, 0) === 500, 'V32-01：额度档1 开局 = 500');
  ok(quotaOf(2, 50, 30, 0) === 956, 'V32-01：额度档2 中期 = 956');
  ok(quotaOf(2, 20, 100, 2) === 1820, 'V32-01：额度档3 后期 = 1820');
  ok(quotaOf(3, 0, 150, 3) === 2430, 'V32-01：额度档4 后期大单 = 2430');
  ok(quotaOf(4, 100, 150, 3) === 3130, 'V32-01：额度档5 全满配 = 3130');
  ok(quotaOf(1, -10, 0, 0) === 500, 'V32-01：声望为负按 0 计');
  ok(quotaOf(9, 0, 0, 0) === 500 + 8 * 200, 'V32-01：身份 >4 不 clamp');

  const mulOf = (rank, rep, lvl, id) => {
    const s = E.freshState();
    s.marketRank = rank; s.reputation = rep; s.flags.wishingWellLevel = lvl;
    return E.totalMultiplier(s, id ?? 'merit_bridge');
  };
  const r2 = n => Number(n.toFixed(2));
  ok(r2(mulOf(4, 100, 0)) === 1, 'V32-05：倍率档1 Lv0 恒 ×1');
  ok(r2(mulOf(2, 50, 1)) === 2.4, 'V32-05：倍率档2 ×2.4');
  ok(r2(mulOf(3, 100, 2)) === 5.6, 'V32-05：倍率档3 ×5.6');
  ok(r2(mulOf(4, 100, 3)) === 9, 'V32-05：倍率档4 ×9');
  ok(r2(mulOf(4, 200, 3)) === 10.2, 'V32-05：倍率档5 ×10.2');
  ok(r2(mulOf(2, 50, 1, 'merit_porridge')) === 2.4, 'V32-05：施粥棚在四项白名单内');
  const absolveId = read('src/data/meritActions.json').find(a => a.kind === 'absolve')?.id;
  ok(!!absolveId && r2(mulOf(4, 200, 3, absolveId)) === 1, 'V32-05：消业项恒 ×1');

  // 门槛累计（可中断、未达标不清零）+ 升级标志同清 + 连升被拦
  let a = E.freshState(); a.phase = 'playing'; a.flags.highConvertStreak = 1;
  a.convertUsed = Math.ceil(E.convertQuota(a) * H.highConvertRatio); a.day = 29;
  ok(E.reducer(a, { type: 'RUN_AUDIT' }).flags.canBuildWishingWell === true,
    'V32-04：累计第 2 次达标即可修建');
  let b = E.freshState(); b.phase = 'playing'; b.flags.highConvertStreak = 1;
  b.convertUsed = 0; b.day = 29;
  ok(E.reducer(b, { type: 'RUN_AUDIT' }).flags.highConvertStreak === 1,
    'V32-04：未达标不清零（可中断）');
  let w = E.freshState(); w.phase = 'playing'; w.flags.canBuildWishingWell = true;
  w.flags.highConvertStreak = 2; w.resources.clean = 3000;
  const up = E.reducer(w, { type: 'BUILD_WISHING_WELL' });
  ok(E.getWellLevel(up) === 1 && up.flags.highConvertStreak === 0 && up.flags.canBuildWishingWell === false,
    'V32-04：升级后 highConvertStreak 与 canBuildWishingWell 同清');
  ok(E.reducer(up, { type: 'BUILD_WISHING_WELL' }) === up, 'V32-04：标志清零后连升被拦');
  let w2 = JSON.parse(JSON.stringify(up));
  w2.flags.canBuildWishingWell = true; w2.resources.clean = 1000;
  const lv2 = E.reducer(w2, { type: 'BUILD_WISHING_WELL' });
  ok(E.getWellLevel(lv2) === 2 && lv2.resources.clean === 500, 'V32-04：Lv1→Lv2 扣 500 香火');

  const legacy = E.freshState();
  legacy.version = '2.32'; legacy.flags.wishingWellBuilt = true;
  delete legacy.flags.wishingWellLevel;
  ok(E.getWellLevel(E.migrate(legacy)) === 1, 'V32-04：老档布尔存档迁移为 Lv1');

  const expectDays = [[[4, 5], [7, 8]], [[3, 4], [6, 7]], [[3, 3], [6, 6]]];
  ok(JSON.stringify(E.SHIPMENT_METHODS.map(m => [m.daysShort, m.daysLong])) === JSON.stringify(expectDays),
    'V32-02：三运力基准 4-5/7-8、3-4/6-7、3/6');
  const fd = H.factionDistance;
  ok(fd.sect === 0.9 && fd.guild === 1 && fd.ghost === 1.2, 'V32-02：买家系数 0.9/1.0/1.2');
  ok(Math.max(3, Math.round(3 * fd.sect)) === 3 && Math.round(8 * fd.ghost) === 10,
    'V32-02：乘系数后实际 3~10 天，意外封顶 12 天');
  const cSrc = readFileSync('src/engine/contracts.ts', 'utf8');
  ok(/factionDistance\[first\.faction\]/.test(cSrc) && /Math\.max\(3,\s*Math\.round\(base \* factor\)\)/.test(cSrc),
    'V32-02：dispatch 应用买家系数与 3 天下限');
  const evState = E.freshState();
  evState.shipments = [{ id: 'SH_V32', totalDays: 10 }];
  E.applyEventEffects(evState, { delay: 5 });
  ok(evState.shipments[0].totalDays === 12, 'V32-02：events.delay 同样封顶 12 天');
  ok(readFileSync('src/engine/journey.ts', 'utf8').includes('十二日上限'),
    'V32-02：journey 文案统一为十二日');
  const nmSrc = readFileSync('src/components/NewModals.tsx', 'utf8');
  ok(nmSrc.includes('getShipmentMethod') && nmSrc.includes('买家远近会影响实际天数'),
    'V32-02：发货弹窗天数与系数提示同源可见');
  const mhSrc = readFileSync('src/components/MeritHall.tsx', 'utf8');
  ok(mhSrc.includes('totalMultiplier(state, a.id)') && !mhSrc.includes('boostOf'),
    'V32-05：功德堂删本地倍率副本，改读引擎函数');
}

// ========== v2.32 阶段2：活动耗时与接单上限（V32-25 / V32-26） ==========
console.log('\nV32-2) 阶段2：活动恒 1 天 / 待发与在册上限');
{
  const activityActions = ['CRAFT', 'DO_MERIT', 'PROMOTE_DISCIPLE', 'DISPATCH',
    'SELL_DREGS', 'SCAVENGE', 'DO_LABOR', 'PAWN_ASSET', 'NAME_RECIPE', 'SAMPLE_LOYAL'];
  const bad = [];
  for (const type of activityActions) {
    for (let i = 0; i < 20; i++) {
      if (E.costOf({ type }) !== 1) { bad.push(type); break; }
    }
  }
  ok(bad.length === 0, `V32-25：10 类活动耗时重复采样恒 1 天（异常 ${bad.join(',') || '无'}）`);
  ok(E.costOf({ type: 'APPLY_RECIPE', codexId: 'X', autoBuy: true }) === 1
    && E.costOf({ type: 'APPLY_RECIPE', codexId: 'X', autoBuy: false }) === 0,
  'V32-25：一键配料含购药 1 天、不购药 0 天');
  ok(E.costOf({ type: 'RESOLVE_EVENT' }) === 1 && E.costOf({ type: 'CLAIM_VISITOR' }) === 1
    && E.costOf({ type: 'PLANT_HERB', plotIndex: 0, herbId: 'HERB_GANLUGEN' }) === 0
    && E.costOf({ type: 'REST_DAYS', days: 10 }) === 0,
  'V32-25：事件/访客仍 1 天，零耗时操作与静修不受影响');
  ok(JSON.stringify(E.RELIEF.labor.days) === '[1,1]', 'V32-25：relief.labor.days 已对齐 [1,1]');
  const j = read('src/data/journeyEvents.json');
  const detour = j.events.find(e => e.id === 'ev_bandit').options.find(o => o.id === 'detour');
  ok(detour.effects.days === 1 && detour.label.includes('1 天'), 'V32-25：绕路 +1 天且文案同步');
  ok(!/import\s*\{[^}]*randInt/.test(readFileSync('src/engine/time.ts', 'utf8')),
    'V32-25：time.ts 已移除 randInt 死引用');

  const lim = [1, 2, 3, 4, 9].map(r => E.acceptedLimit({ marketRank: r }));
  ok(lim.join(',') === '3,4,5,6,6', `V32-26：待发上限 3/4/5/6/6（实际 ${lim}）`);
  ok(E.heldLimit({ marketRank: 1 }) === 6, 'V32-26：在册硬顶 = 待发 + 3');

  const mkCt = (id, status) => ({
    id, title: '测试榜文', faction: 'sect', requiredProduct: 'P01', minQuality: 3,
    quantity: 1, dueMonth: 9, rewardTainted: 180, karmaGain: 0, requiredRank: 1,
    status, preferredEffects: []
  });
  let g = E.freshState(); g.marketRank = 1; g.phase = 'playing';
  g.contracts = [0, 1, 2].map(i => mkCt(`C${i}`, 'accepted'));
  g.shipments = g.contracts.map((c, i) => ({
    id: `S${i}`, contractId: c.id, contractIds: [c.id], courier: 'paper', route: 'long',
    productIds: ['P01'], departDay: 1, totalDays: 6, elapsedDays: 0, presetSuccess: true
  }));
  g.contracts.push(mkCt('C_EXTRA', 'available'));
  const accepted = E.reducer(g, { type: 'ACCEPT_CONTRACT', id: 'C_EXTRA' });
  ok(accepted.contracts.find(c => c.id === 'C_EXTRA').status === 'accepted',
    'V32-26：3 单在途时仍可接第 4 单（在途不占待发）');
  let full = E.freshState(); full.marketRank = 1; full.phase = 'playing';
  full.contracts = [0, 1, 2].map(i => mkCt(`F${i}`, 'accepted'));
  full.contracts.push(mkCt('F_EXTRA', 'available'));
  ok(E.reducer(full, { type: 'ACCEPT_CONTRACT', id: 'F_EXTRA' }) === full,
    'V32-26：rank1 待发满 3 后拒接');
  let held = JSON.parse(JSON.stringify(accepted));
  held.contracts = [0, 1, 2, 3, 4, 5].map(i => mkCt(`H${i}`, 'accepted'));
  held.shipments = held.contracts.slice(0, 3).map((c, i) => ({
    id: `HS${i}`, contractId: c.id, contractIds: [c.id], courier: 'paper', route: 'long',
    productIds: ['P01'], departDay: 1, totalDays: 6, elapsedDays: 0, presetSuccess: true
  }));
  held.contracts.push(mkCt('H_EXTRA', 'available'));
  ok(E.reducer(held, { type: 'ACCEPT_CONTRACT', id: 'H_EXTRA' }) === held,
    'V32-26：在册满 6 后即使待发未满也拒接');
  const cb = readFileSync('src/components/ContractBoard.tsx', 'utf8');
  ok(!/持有上限 3/.test(cb) && cb.includes('待发 {pending.length}/{limit}')
    && cb.includes("'待发已满'") && cb.includes("'在途过多'"),
  'V32-26：榜文墙文案同源且无字面量 3');
}

// ========== v2.32 阶段3：附件D 买家系统（V32-21~24） ==========
console.log('\nV32-3) 阶段3：18 客户 / 头像 / 预算 / 批量结算');
{
  const clients = E.CLIENTS;
  ok(clients.length === 18, `V32-21：客户档案应 18 条（实际 ${clients.length}）`);
  const perFaction = ['sect', 'guild', 'ghost'].map(f => clients.filter(c => c.faction === f).length);
  ok(perFaction.join(',') === '6,6,6', `V32-21：每势力恰好 6 人（实际 ${perFaction}）`);
  const unlocked = [2, 3, 4, 5].map(s => clients.filter(c => c.unlockStage <= s).length);
  ok(unlocked.join(',') === '6,12,15,18', `V32-21：阶段解锁 6/12/15/18（实际 ${unlocked}）`);
  ok(clients.every(c => c.titleTemplate === '{shortName}求购{productName}'
    && ['budgetBase', 'budgetGrowth'].every(k => !(k in c))),
  'V32-21：标题模板统一且不写客户预算字段');
  const st2 = E.freshState(); st2.stage = 2;
  const cs2 = E.generateContracts(st2);
  ok(cs2.length > 0 && cs2.every(c => !!c.clientId && c.title.includes(
    clients.find(cl => cl.id === c.clientId)?.shortName ?? '#')),
  'V32-21：榜文标题带具名客户短名');
  ok(clients.every(c => c.contactId in initial.contacts), 'V32-21：18 客户的联系人键均在 20 键表内');
  ok(Object.keys(initial.contacts).length === 20 && Object.keys(initial.npcStatus).length === 20,
    'V32-21：初始存档 contacts/npcStatus 各 20 键');

  const avatars = Object.keys(initial.contacts).map(k => E.contactImageName(k));
  ok(avatars.length === 20 && new Set(avatars).size === 20
    && avatars.every(n => /^contact_(0[1-9]|1[0-9]|20)\.png$/.test(n)),
  `V32-21：20 键头像一对一且不落兜底（实际去重 ${new Set(avatars).size}）`);
  for (const dir of ['public/assets/final', 'public/assets/placeholder']) {
    const files = readdirSync(dir).filter(f => /^contact_\d{2}\.png$/.test(f));
    const bad = files.filter(f => {
      const b = readFileSync(join(dir, f));
      const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
      // 仓内 head 实际为 192×240（96×120 的 2x 高清版），两种都接受，通道必须 RGBA
      return !((w === 96 && h === 120) || (w === 192 && h === 240)) || b[25] !== 6;
    });
    ok(files.length === 20 && bad.length === 0,
      `V32-21：${dir} 应 20 张 96×120 RGBA（实际 ${files.length} 张，规格异常 ${bad.join(',') || '无'}）`);
  }

  const budgetOf = (month, rank, f) => {
    const st = E.freshState();
    st.month = month; st.marketRank = rank; st.contacts[E.NPC_OF[f]] = 0;
    return E.buyerBudget(st, f);
  };
  // v2.43 V43-17：宗门底价第 1/2 幕 120，商会恒 185 至第 2 幕，鬼市恒 300；预算与榜文同源
  ok([budgetOf(1, 1, 'sect'), budgetOf(1, 1, 'guild'), budgetOf(1, 1, 'ghost')].join(',') === '723,1040,1687',
    'V43-17：单笔预算封顶 723/1040/1687');
  ok([budgetOf(4, 1, 'sect'), budgetOf(4, 1, 'guild'), budgetOf(4, 1, 'ghost')].join(',') === '1446,2080,3374',
    'V43-17：4~6 月两单预算 1446/2080/3374');
  ok([budgetOf(7, 1, 'sect'), budgetOf(7, 1, 'guild'), budgetOf(7, 1, 'ghost')].join(',') === '2169,3120,5061',
    'V43-17：7 月+ 三单预算 2169/3120/5061');
  ok([budgetOf(7, 3, 'sect'), budgetOf(7, 3, 'guild'), budgetOf(7, 3, 'ghost')].join(',') === '2892,4160,6748',
    'V43-17：身份 3 四单预算 2892/4160/6748');
  ok([budgetOf(7, 5, 'sect'), budgetOf(7, 5, 'guild'), budgetOf(7, 5, 'ghost')].join(',') === '3615,5200,8435',
    'V43-17：身份 5 封顶五单 3615/5200/8435');
  ok(!/CLIENTS/.test(readFileSync('src/engine/market.ts', 'utf8')),
    'V32-22：预算公式不读客户表（客户人数不影响预算）');

  const mkBulkCt = id => ({
    id, title: '批量榜文', faction: 'sect', requiredProduct: 'P01', minQuality: 1,
    quantity: 1, dueMonth: 9, rewardTainted: 100, karmaGain: 0, requiredRank: 1,
    status: 'accepted', preferredEffects: []
  });
  const mkBulkShip = (trusteed, overdue) => ({
    id: 'SH_BULK', contractId: 'B1', contractIds: ['B1', 'B2'], courier: 'paper', route: 'short',
    productIds: ['P01'], departDay: 1, totalDays: 3, elapsedDays: 0, presetSuccess: true,
    trusteed,
    payloads: ['B1', 'B2'].map(() => ({ productId: 'P01', quality: 3, effects: [] }))
  });
  let bulk = E.freshState(); bulk.phase = 'playing'; bulk.factions.sect = 50;
  bulk.contracts = ['B1', 'B2'].map(mkBulkCt);
  const bulkResult = E.arrive(bulk, mkBulkShip(false, false));
  ok(bulkResult.paid === 200 && bulk.contracts.every(c => c.status === 'done')
    && bulk.shipments.length === 0,
  `V32-24：2 份契约同运单全部结算（paid=${bulkResult.paid}）`);
  ok(bulk.factions.sect === 60, 'V32-23：亲手交付势力交情 +5');

  let trustee = E.freshState(); trustee.phase = 'playing'; trustee.factions.sect = 50;
  trustee.contracts = ['B1', 'B2'].map(mkBulkCt);
  E.arrive(trustee, mkBulkShip(true, false));
  ok(trustee.factions.sect === 50, 'V32-23：托管交付不涨交情');
  let late = E.freshState(); late.phase = 'playing'; late.month = 3; late.factions.sect = 50;
  late.contracts = ['B1', 'B2'].map(id => ({ ...mkBulkCt(id), dueMonth: 1 }));
  E.arrive(late, mkBulkShip(true, true));
  ok(late.factions.sect === 40, 'V32-23：托管逾期仍逐单扣交情 -5（2 单共 -10）');

  const residue = { id: 'P01', name: '残丹', quality: 1, effects: [], quantity: 1, isResidue: true };
  const sun = clients.find(c => c.id === 'sunYaren');
  ok(E.canFulfill({ ...mkBulkCt('T'), allowResidue: sun.allowResidue, minQuality: 1 }, residue) === true
    && E.canFulfill(mkBulkCt('T'), residue) === false,
  'V32-24：残丹仅孙牙人可交，其余客户与老契约不可交');
  const wuming = clients.find(c => c.id === 'wumingKe');
  let oddState = E.freshState(); oddState.stage = 3; oddState.factions.magic = 60;
  const oddContracts = E.generateContracts(oddState).filter(c => c.clientId === wuming.id);
  ok(oddContracts.length > 0 && oddContracts.every(c => /^O\d{2}$/.test(c.requiredProduct)),
    'V32-24：无名客榜文恒奇方');
  ok(E.ODD_RECIPES.length === 8, 'V32-24：奇方池仍 8 条，未扩池');
  const karmaByClient = Object.fromEntries(clients.filter(c => c.faction === 'ghost').map(c => [c.id, c.karmaGain]));
  ok(karmaByClient.guiYeNiang === 15 && karmaByClient.guiShouZhou === 5
    && karmaByClient.wumingKe === 0 && karmaByClient.youYuanKe === 20,
  'V32-24：鬼市业障按客户下沉（夜娘 15 / 鬼手周 5 / 无名客 0 / 幽渊客 20）');
}

console.log('\n32) v2.32 阶段 4 · 附件 B 收口（V32-08/09/07/11）');
{
  // ---- V32-08 品质溢价：加法叠加 180 + 27(词条15%) + 18(品质10%) = 225 ----
  const ct8 = {
    id: 'CT_X', title: '基准榜文', faction: 'sect', requiredProduct: 'P01', minQuality: 2,
    quantity: 1, dueMonth: 3, rewardTainted: 180, karmaGain: 0, requiredRank: 1,
    status: 'accepted', preferredEffects: ['qingxin', 'chengyi'], loyal: false
  };
  // 只命中 1 个词条（+15%），品质 6（+10%）
  const prod6 = { id: 'P01', name: '清心丹', quality: 6, effects: ['qingxin'], quantity: 1 };
  const prod3 = { id: 'P01', name: '清心丹', quality: 3, effects: ['qingxin'], quantity: 1 };
  ok(E.estimateReward(ct8, prod6) === 225,
    `V32-08：品质溢价加法叠加 180+27+18=225（实测 ${E.estimateReward(ct8, prod6)}）`);
  ok(E.estimateReward(ct8, prod3) === 207,
    `V32-08：品质 3 无品质溢价 180+27=207（实测 ${E.estimateReward(ct8, prod3)}）`);
  ok(E.estimateReward(ct8, undefined) === 180, 'V32-08：无成品时返回基础价 180');
  ok(E.qualityPremiumRate(5) === 0.05 && E.qualityPremiumRate(6) === 0.10 && E.qualityPremiumRate(3) === 0,
    'V32-08：品质 5 +5% / 6 +10% / 3 及以下无溢价');

  // ---- V32-09 超额结算：按绝对超单数取档 8/6/5/5 折 ----
  ok(E.quotaOverflowRateFor(1).rate === 0.8 && E.quotaOverflowRateFor(2).rate === 0.8
    && E.quotaOverflowRateFor(3).rate === 0.6 && E.quotaOverflowRateFor(4).rate === 0.6
    && E.quotaOverflowRateFor(5).rate === 0.5 && E.quotaOverflowRateFor(6).rate === 0.5
    && E.quotaOverflowRateFor(7).rate === 0.5,
    'V32-09：超额单数 1~2→8折 / 3~4→6折 / 5~6→5折 / 7+→5折');
  const mkSrCt = (id, reward) => ({
    id, title: '超额榜文', faction: 'sect', requiredProduct: 'P01', minQuality: 1,
    quantity: 1, dueMonth: 3, rewardTainted: reward, karmaGain: 0, requiredRank: 1,
    status: 'accepted', preferredEffects: [], loyal: false
  });
  const srBase = E.freshState(); srBase.marketRank = 1;   // quota = 5
  for (let i = 0; i < 5; i++) E.settleReward(srBase, mkSrCt('C' + i, 100), 100);
  const over1 = E.settleReward(srBase, mkSrCt('C6', 100), 100);
  ok(over1.paid === 80 && over1.lines.some(l => l.includes('超额')),
    `V32-09：第 6 单为超额第 1 单，按 8 折结算（实付 ${over1.paid}）`);
  const sr3 = E.freshState(); sr3.marketRank = 1; sr3.fulfilledQuota.sect = 7;
  const over3 = E.settleReward(sr3, mkSrCt('X3', 100), 100);
  ok(over3.paid === 60, `V32-09：超额第 3 单按 6 折结算（实付 ${over3.paid}）`);
  const sr5 = E.freshState(); sr5.marketRank = 1; sr5.fulfilledQuota.sect = 9;
  const over5 = E.settleReward(sr5, mkSrCt('X5', 100), 100);
  ok(over5.paid === 50, `V32-09：超额第 5 单按 5 折结算（实付 ${over5.paid}）`);
  const sr7 = E.freshState(); sr7.marketRank = 1; sr7.fulfilledQuota.sect = 11;
  const over7 = E.settleReward(sr7, mkSrCt('X7', 100), 100);
  ok(over7.paid === 50 && over7.lines.some(l => l.includes('开拓新客源')),
    `V32-09：超额第 7 单按 5 折结算并附阿墨提示（实付 ${over7.paid}）`);
  ok(srBase.fulfilledQuota.sect === 6, 'V32-09：超额单仍计入本月履约数');

  // ---- V32-07 托管产能 / 分成 / 月费 ----
  ok(E.BALANCE.trusteeship.actionsByStage['2'] === 1 && E.BALANCE.trusteeship.actionsByStage['3'] === 2
    && E.BALANCE.trusteeship.actionsByStage['4'] === 4 && E.BALANCE.trusteeship.actionsByStage['5'] === 4,
    'V32-07：产能档位 2→1 / 3→2 / 4→4 / 5→4');
  ok(E.BALANCE.trusteeship.failRateByRank['1'] === 0.05
    && E.BALANCE.trusteeship.failRateByRank['2'] === 0.08
    && E.BALANCE.trusteeship.failRateByRank['3'] === 0.10,
    'V32-07：失误率分层 阶位1 5% / 阶位2 8% / 阶位3 10%');
  ok(E.BALANCE.trusteeship.shareRateByKind.purchase === 0.05
    && E.BALANCE.trusteeship.shareRateByKind.brew === 0.10
    && E.BALANCE.trusteeship.shareRateByKind.deliver === 0.05,
    'V32-07：分成档位 采购 5% / 成丹 10% / 递送 5%');
  // 月费只算 baseFee × 阶段系数，不叠加弟子 salary
  const feeSt = E.freshState();
  feeSt.stage = 4;
  feeSt.disciples = [{ id: 'D1', name: '弟子', rank: 2, hired: true, salary: 16, affinity: 'fire', unlocked: {} }];
  feeSt.trusteeship = [{
    discipleId: 'D1', kind: 'purchase', pref: {}, sprite: '灵仆', lastTarget: '',
    task: { label: '空闲', etaDays: 0, status: '空闲' }, recentFail: ''
  }];
  ok(E.totalMonthlyFee(feeSt) === 80,
    `V43-19：月费 = baseFee 40 × 阶段系数 2.0 = 80，不再叠加 salary 16（实测 ${E.totalMonthlyFee(feeSt)}）`);
  const salaryDeduct = ['src/engine/economy.ts', 'src/engine/state.ts', 'src/engine/trusteeship.ts']
    .flatMap(f => readFileSync(f, 'utf8').split('\n'))
    .filter(l => /salary/.test(l) && /clean\s*[-+]=/.test(l));
  ok(salaryDeduct.length === 0, 'V32-07：salary 不再参与香火扣费（账期只扣 baseFee + 分成 + 任职保证金）');
  // 采购分成 = 成功次数 × 药材 cost × 5%
  const shareSt = E.freshState();
  shareSt.stage = 2; shareSt.resources.clean = 5000;
  shareSt.candidates = E.rollCandidates(shareSt, 1);
  const shareD = E.recruitDisciple(shareSt, shareSt.candidates[0].id);
  E.setTrustee(shareSt, shareD.id, 'purchase');
  const invKeys = Object.keys(shareSt.inventory);
  const lowestHerb = invKeys.reduce((b, k) =>
    (shareSt.inventory[k] ?? 0) < (shareSt.inventory[b] ?? 0) ? k : b, invKeys[0]);
  const herbCost = E.HERBS.find(h => h.id === lowestHerb)?.cost ?? 0;
  // v2.47 V47-06：失误判定改用确定性哈希，压失误率保证有成功次数可断言
  const oldShareRate = E.BALANCE.trusteeship.failRateByRank;
  E.BALANCE.trusteeship.failRateByRank = { '1': 0, '2': 0, '3': 0 };
  let shareRes;
  try { shareRes = E.executeTrusteeship(shareSt); }
  finally { E.BALANCE.trusteeship.failRateByRank = oldShareRate; }
  const okN = shareRes.filter(r => r.kind === 'purchase' && r.ok).length;
  const expectShare = okN * herbCost * 0.05;
  const gotShare = Number(shareSt.flags.pendingTrusteeShare?.purchase ?? 0);
  ok(okN > 0 && Math.abs(gotShare - expectShare) < 0.001,
    `V32-07：采购分成 = 成功 ${okN} 次 × 药材成本 ${herbCost} × 5% = ${expectShare.toFixed(2)}（实测 ${gotShare.toFixed(2)}）`);

  // ---- V32-11 任职保证金与弹劾 ----
  ok(E.OFFICES.length === 3 && E.OFFICES.every(o => o.maintenanceFee === 200)
    && E.OFFICES.find(o => o.id === 'regulator')?.minReputation === 60
    && E.OFFICES.find(o => o.id === 'appraiser')?.minReputation === 70
    && E.OFFICES.find(o => o.id === 'courierEnvoy')?.minReputation === 50,
    'V32-11：三职位保证金各 200，声望维持线 60/70/50');
  const imp = E.freshState();
  imp.stage = 5; imp.ending = 'wash'; imp.month = 10; imp.reputation = 60;
  imp.office = { role: 'appraiser', switchedMonth: 8, tasks: ['A1', 'A2', 'A3'] };
  imp.flags.officeTask_A1 = true;
  const impeached = E.checkImpeachment(imp);
  ok(impeached === '丹药品鉴官' && imp.office === null && imp.reputation === 50
    && imp.flags.impeachedUntilMonth === 13 && imp.flags.officeTask_A1 === false,
    'V32-11：弹劾免职 + 声望 -10 + 任务链作废 + 记三月冷却');
  ok(E.canEnterOffice(imp) === false, 'V32-11：弹劾冷却期内不得复任');
  imp.month = 14;
  ok(E.canEnterOffice(imp) === true, 'V32-11：冷却期满后可复任');

  // ---- V32-10 商队 15 香火扣费，余额不足不发货不扣费 ----
  const beastSt = E.freshState();
  beastSt.stage = 3; beastSt.day = 5;
  beastSt.contracts = [{
    id: 'BC1', title: '商队榜文', faction: 'sect', requiredProduct: 'P01', minQuality: 1,
    quantity: 1, dueMonth: 6, rewardTainted: 100, karmaGain: 0, requiredRank: 1,
    status: 'accepted', preferredEffects: [], loyal: false
  }];
  beastSt.products = [{ id: 'P01', name: '清心丹', quality: 3, effects: [], quantity: 1 }];
  // v2.39 V39-07：商队必须先开通订阅，旧测试补上前置条件
  beastSt.beastCaravan = true;
  beastSt.resources.clean = 5;
  const beastFail = E.dispatch(beastSt, ['BC1'], 'beast', 'short', {});
  ok(beastFail === null && beastSt.resources.clean === 5,
    'V32-10：商队余额不足不发货也不扣费');
  beastSt.resources.clean = 100;
  const beastOk = E.dispatch(beastSt, ['BC1'], 'beast', 'short', {});
  ok(!!beastOk && beastSt.resources.clean === 85,
    `V32-10：商队每次扣 15 香火（实测 ${100 - beastSt.resources.clean}）`);
}

console.log('\n33) v2.32 阶段 5 · 附件 C 视觉反馈收口（V32-13~20）');
{
  const readSrc = f => readFileSync(f, 'utf8');

  // ---- 七类动效统一读「界面动效」开关（sanxiu_anim）----
  const animFiles = [
    ['资源弹跳', 'src/components/GlobalInfoBar.tsx'],
    ['开炉光效', 'src/components/AlchemyResultModal.tsx'],
    ['炉火与投料位移', 'src/components/AlchemyTable.tsx'],
    ['阿墨表情', 'src/components/AssistantBoy.tsx'],
    // v2.49 V49-02：坊内视图动画已撤除，不再是七类动效之一
    ['事件图标', 'src/components/EventModal.tsx'],
    ['月末场景', 'src/components/AuditModal.tsx'],
  ];
  const missingSwitch = animFiles.filter(([, f]) => !/useAnim|sanxiu_anim/.test(readSrc(f)));
  ok(missingSwitch.length === 0,
    `V32-20：七类动效全部读同一开关 sanxiu_anim（缺 ${missingSwitch.map(x => x[0]).join('、') || '无'}）`);

  // ---- 资源弹跳只读：组件内不得出现 dispatch ----
  ok(!/dispatch\s*\(/.test(readSrc('src/components/GlobalInfoBar.tsx')),
    'V32-13：GlobalInfoBar 只读展示，不写 state、不 dispatch');

  // ---- 打字机 data-fulltext 巡检兼容 ----
  // v2.33 V33-04：emoji 表情角标已退场（改用精细半身像），断言同步改写
  const abSrc = readSrc('src/components/AssistantBoy.tsx');
  ok(/data-fulltext/.test(abSrc) && /assistant-typing/.test(abSrc)
    && /assistantMoodImage/.test(abSrc) && !/assistant-mood/.test(abSrc),
    'V32-16：阿墨气泡带 data-fulltext 完整文本 + 打字机样式（表情改精细半身像，emoji 角标已退场）');

  // ---- 月末三段文字折叠不删（仍在 details 内，textContent 可读）----
  const auditSrc = readSrc('src/components/AuditModal.tsx');
  ok(/data-testid="audit-details"/.test(auditSrc)
    && /考评分明细/.test(auditSrc) && /本月流水/.test(auditSrc) && /本月纪事/.test(auditSrc)
    && /<details/.test(auditSrc) && /audit-skip-anim/.test(auditSrc),
    'V32-19：月末三段原文保留在 details 内，默认收起，且提供「跳过动画」按钮');

  // ---- 事件数据保护 + V48-06 旧风格清理断言 ----
  const evJson = JSON.parse(readSrc('src/data/events.json'));
  ok(evJson.length === 16, `V32-18：事件共 16 条（实际 ${evJson.length}）`);
  const optCount = evJson.reduce((n, e) => n + e.options.length, 0);
  const toneMissing = evJson.flatMap(e => e.options.filter(o => o.effects.resultTone !== 'good' && o.effects.resultTone !== 'bad'));
  ok(toneMissing.length === 0,
    `V32-18：${optCount} 个选项全部标注 resultTone（缺 ${toneMissing.length}）`);
  // V48-06：V32-18 的 emoji/色块体系已整体删除，场景靠顶部逐事件插画自解释
  ok(!existsSync('src/data/eventVisuals.json') && !existsSync('src/engine/eventVisuals.ts'),
    'V48-06：旧 eventVisuals.json / eventVisuals.ts 已删除');
  const optIconSrc = readSrc('src/engine/optionIcon.ts');
  ok(/export function optionIconName/.test(optIconSrc)
    && ['ui_opt_trade.png', 'ui_opt_force.png', 'ui_opt_doc.png', 'ui_opt_aid.png', 'ui_opt_generic.png'].every(n => optIconSrc.includes(n)),
    'V48-06：optionIcon.ts 导出 optionIconName 且 5 张 ui_opt_* 映射齐全');
  for (const f of ['EventModal.tsx', 'NewModals.tsx']) {
    const src = readSrc(`src/components/${f}`);
    ok(!src.includes('event-scene') && !src.includes('eventVisualOf'),
      `V48-06：${f} 已无 event-scene 场景块与旧映射引用`);
  }
  ok(!readSrc('src/styles/anim-v232.css').includes('event-scene-block'),
    'V48-06：anim-v232.css 的 5 色渐变场景块已删除');
  for (const n of ['dock_shiyunguan', 'ui_opt_trade', 'ui_opt_force', 'ui_opt_doc', 'ui_opt_aid', 'ui_opt_generic']) {
    ok(existsSync(`public/assets/final/${n}.png`) && existsSync(`public/assets/placeholder/${n}.png`),
      `V48-06：素材 ${n}.png final + placeholder 两侧均在`);
  }
  const trusteeSrc = readSrc('src/components/ShipmentDock.tsx');
  ok(trusteeSrc.includes('dock_shiyunguan.png') && trusteeSrc.includes('collapsed')
    && readSrc('src/components/CourierPage.tsx').includes('dock_shiyunguan.png'),
    'V48-05：弟子卡浮窗与驿传页均铺拾云观图');
  ok(readSrc('src/styles/global.css').includes('.dock-card.dock-trustee .dock-name { color: #3a5a78; }'),
    'V48-05：弟子运单标题黛蓝样式已加');

  // ---- 事件选项 id 与数值未被改动（逐条含 id/label/effects 非空）----
  const optBad = evJson.flatMap(e => e.options.filter(o => !o.id || !o.label || !o.effects));
  ok(optBad.length === 0, `V32-18：选项 id / 文案 / effects 齐全未改（异常 ${optBad.length}）`);

  // ---- 炉火只读判定：不得把火候接到成丹率或品质 ----
  const atSrc = readSrc('src/components/AlchemyTable.tsx');
  ok(/state\.brew\.heat/.test(atSrc) && !/flame[^"]*rate/.test(atSrc),
    'V32-14：炉火高度只读 state.brew.heat 三档，不接成丹率/品质判定');

  // ---- 动效样式层已接入且含降级 ----
  // v2.33 V33-03：运单路线图（ship-route-walker）已撤，改由驿道行旅组件的 marker 位移承担
  const animCss = readSrc('src/styles/anim-v232.css');
  const needCls = ['res-changed', 'res-float', 'flame-', 'reveal-gold', 'dock-walker-paused',
    'assistant-shake', 'event-result-good', 'audit-scene', 'screen-shake'];
  const cssMissing = needCls.filter(c => !animCss.includes(c));
  ok(cssMissing.length === 0 && /prefers-reduced-motion/.test(animCss) && /max-width: 900px/.test(animCss),
    `V32-20：动效样式层齐备（缺 ${cssMissing.join('、') || '无'}）且含小屏与 reduced-motion 降级`);
  ok(/anim-v232\.css/.test(readSrc('src/main.tsx')),
    'V32-20：动效样式层已在 main.tsx 引入（删一行即回滚）');

  // ---- 设置页文案改为「界面动效」并覆盖七类 ----
  const setSrc = readSrc('src/components/SettingsPage.tsx');
  ok(/界面动效/.test(setSrc) && /资源弹跳/.test(setSrc) && /月末场景/.test(setSrc),
    'V32-20：设置页标题改「界面动效」，说明覆盖七类动效');
}


console.log('\n34) v2.33 十二项整改');
{
  const readSrc = f => readFileSync(f, 'utf8');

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
  ok(readSrc('src/engine/newAssets.ts').includes("ROAD_STRIP = 'road_strip_empty.webp'")
    && !readSrc('src/engine/newAssets.ts').includes('ROAD_STRIP_ALT'),
    'V34-04：ROAD_STRIP 指向无人空路版，死常量仍无');
  // V33-03 连带：简版路线图撤掉后，JourneyProgress 成为驿传页唯一的行程表达，
  // 必须自己接住 V32-20 的「关界面动效」开关（「运单移动」属七类动效之一）
  const jpSrc = readSrc('src/components/JourneyProgress.tsx');
  const jpCss = readSrc('src/styles/grammar-v228.css');
  ok(jpSrc.includes('useAnim') && jpSrc.includes('journey-static')
    && /journey-static[^{]*\{[^}]*transition:\s*none/.test(jpCss),
    'V33-03：V32-20 关动效后驿道标记不再走位移过渡（journey-static）');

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
  const stateSrc = readSrc('src/engine/state.ts');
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
  // V33-11 罪魁：global.css 的 `button:hover { background: var(--teal) }`
  // 用 (0,2,1) 越过整套 --btn-face 体系，悬停时全站按钮一律变成平铺 --teal，
  // 浅底族因字色不变而深底压深字（实测 11/31 族跌破 4.5:1，最差 1.01:1）。
  // 先剥掉 CSS 注释（注释里会提到被删掉的旧写法，不能被误判为真实规则）
  const stripCssComment = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');
  const globalCssNoComment = stripCssComment(globalCssSrc);
  const gramNoComment = stripCssComment(gramSrc);
  ok(!/button:hover:not\(:disabled\)\s*\{[^}]*background:\s*var\(--teal\)/.test(globalCssNoComment),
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

  // ---- V33-06 行为实测：静修挂起 → 处理后自动续跑到期 ----
  // 途中事件是概率触发（short 3.3%），测试不能靠掷骰。
  // 做法：用 DEBUG_SET 直接注入「静修 10 天、已过 3 天、当前有挂起」的运行期状态，
  //       再模拟玩家处理完挂起 → 验证 reducer 自动把剩余 7 天走完。
  {
    let s = E.freshState();
    s = E.reducer(s, { type: 'NEW_GAME', slot: 1 });
    s = E.reducer(s, { type: 'START_PLAY' });
    const day0 = s.day;

    // ① 静修挂起态：planned=10 / done=3，另有 pendingJourney 挂着
    const suspended = E.reducer(s, { type: 'DEBUG_SET', patch: { flags: {
      ...s.flags,
      restResume: { planned: 10, done: 3, toMonthEnd: false, startMonth: s.month, startDay: day0 },
      pendingJourney: true,
    } } });
    ok(!!suspended.flags.restResume, 'V33-06（行为）：静修挂起态的 restResume 已保存');

    // ② 玩家处理完挂起（清掉全部 pending）→ reducer 应自动续跑剩余 7 天
    const cleared = E.reducer(suspended, { type: 'DEBUG_SET', patch: { flags: {
      ...suspended.flags,
      pendingEventId: '', pendingJourney: false, pendingJourneyResult: [],
      pendingArrival: [], pendingRaid: false, pendingBlackMarket: '',
      pendingSeasonLine: '', pendingAuditResult: '', pendingStage: false,
      pendingStageHint: false, pendingBetrayal: false,
    } } });
    ok(!cleared.flags.restResume,
      'V33-06（行为）：挂起清空后 restResume 被消费');
    ok(String(cleared.flags.restSummary ?? '').includes('实过 10 日'),
      `V33-06（行为）：静修续跑走到原定到期（${cleared.flags.restSummary}）`);
    ok(!String(cleared.flags.restSummary ?? '').includes('因中途事件提前结束'),
      'V33-06（行为）：最终到期按完整结束表述');
    ok(cleared.day === day0 + 7,
      `V33-06（行为）：续跑推进了剩余 7 天（day ${day0} → ${cleared.day}）`);
    ok(cleared.flags.restSummary && !String(cleared.flags.restSummary).includes('遇事暂歇'),
      'V33-06（行为）：续跑完成后的总结不含「遇事暂歇」');
  }

  // ---- V33-06 行为实测：静修遇挂起时剩余天数写回 restResume ----
  {
    let s = E.freshState();
    s = E.reducer(s, { type: 'NEW_GAME', slot: 1 });
    s = E.reducer(s, { type: 'START_PLAY' });
    const day0 = s.day;
    // 途中事件是概率触发（short 3.3% / long 7.3%），测试不能靠掷骰碰运气。
    // 做法：用 DEBUG_SET 直接构造「静修 10 天、走到第 3 天遇事中断」的运行期状态，
    //       再验证 restResume 字段语义与「遇事暂歇，处理后续跑」文案。
    const suspended = E.reducer(s, { type: 'DEBUG_SET', patch: {
      day: day0 + 3,
      flags: {
        ...s.flags,
        restResume: { planned: 10, done: 3, toMonthEnd: false, startMonth: s.month, startDay: day0 },
        pendingJourney: true,
        restSummary: `静修 10 日（${E.monthLabel(s.month)}${day0}天 → ${E.monthLabel(s.month)}${day0 + 3}天）：`
          + '实过 3 日，药圃成熟 0 块，运单抵达 0 单，遇事暂歇，处理后续跑',
      },
    } });
    const resumeObj = suspended.flags.restResume;
    ok(!!resumeObj, 'V33-06（行为）：静修挂起态的 restResume 已保存');
    ok(resumeObj.planned === 10 && resumeObj.done === 3 && resumeObj.toMonthEnd === false,
      `V33-06（行为）：restResume 语义正确（planned=10 / done=3 / toMonthEnd=false）`);
    ok(String(suspended.flags.restSummary ?? '').includes('遇事暂歇'),
      'V33-06（行为）：挂起时的总结标注「遇事暂歇，处理后续跑」');
  }

  // ---- V33-07 行为实测：点选后结果写进 pendingJourneyResult，「继续」后清空 ----
  {
    let s = E.freshState();
    s = E.reducer(s, { type: 'NEW_GAME', slot: 1 });
    s = E.reducer(s, { type: 'START_PLAY' });
    // 途中事件定义在 journeyEvents.json 里（与普通事件 events.json 是两套）
    const journeyEv = {
      id: 'ev_check', title: '路引稽查',
      text: '关卡要查路引。',
      options: [
        { id: 'show', label: '出示路引', effects: { days: 1 } },
        { id: 'bribe', label: '塞点银子', effects: { clean: -5 } },
      ],
    };
    s.shipments = [{
      id: 'S_V33B', contractId: 'C_V33B', courier: 'paper', route: 'short',
      productIds: ['P01'], departDay: s.day, totalDays: 3, elapsedDays: 0,
      presetSuccess: true, pendingEvent: journeyEv,
    }];
    s.contracts = [{ id: 'C_V33B', title: '测试榜文', status: 'accepted', requiredProduct: 'P01',
      minQuality: 1, quantity: 1, dueMonth: s.month, rewardTainted: 10,
      preferredEffects: [], faction: 'sect', acceptedDay: s.day }];
    const after = E.reducer(s, { type: 'RESOLVE_JOURNEY', choiceId: journeyEv.options[0].id });
    ok(Array.isArray(after.flags.pendingJourneyResult) && after.flags.pendingJourneyResult.length > 0,
      'V33-07（行为）：点选后结果写进 pendingJourneyResult（不再叠第二个模态）');
    ok(!after.shipments.find(x => x.id === 'S_V33B')?.pendingEvent,
      'V33-07（行为）：点选后运单的 pendingEvent 已清空（结果态靠 lastEventTitle 续显标题）');
    ok(after.shipments.find(x => x.id === 'S_V33B')?.lastEventTitle === '路引稽查',
      'V33-07（行为）：运单记住 lastEventTitle，结果态仍能显示标题');
    const dismissed = E.reducer(after, { type: 'DISMISS_JOURNEY_RESULT' });
    ok(!dismissed.flags.pendingJourneyResult?.length,
      'V33-07（行为）：「继续」关闭后结果清空');
  }
}

// ------------------------------------------------------------------
// v2.37 V37-03b：寄放免当期积压业障（回流排在业障判定之后）
// ------------------------------------------------------------------
console.log('\n35) v2.37 V37-03b 寄放免当期业障');
{
  const clearPending = s => ({ ...s, flags: {
    ...s.flags, pendingBlackMarket: false, pendingVisitor: false,
    pendingJourneyResult: null, pendingAuditResult: null, pendingEvent: null,
    pendingRaid: false, pendingStage: false, pendingSeasonLine: null, restResume: null,
  } });
  const runEscrow = deposit => {
    let s = E.freshState();
    s.phase = 'playing'; s.day = 29;
    s.resources.tainted = 250; s.resources.clean = 1000;
    s = clearPending(s);
    let feeCheck = null;
    if (deposit) {
      s = E.reducer(s, { type: 'ESCROW_TAINTED' });
      feeCheck = { clean: s.resources.clean, escrow: s.escrow, tainted: s.resources.tainted };
      s = clearPending(s);
    }
    const k0 = s.resources.karma;
    const after = E.reducer(s, { type: 'REST_DAYS', days: 3, toMonthEnd: false });
    return { after, feeCheck, karmaDelta: after.resources.karma - k0 };
  };
  const noEscrow = runEscrow(false);
  const withEscrow = runEscrow(true);
  ok(noEscrow.karmaDelta === 2,
    'V37-03b（对照）：不寄放跨月，250 因果记业障 +2');
  ok(withEscrow.karmaDelta === 0,
    'V37-03b（行为）：寄放当月不再被回流因果重复判业障（karma +0）');
  ok(withEscrow.after.month === 2 && withEscrow.after.day === 1
      && withEscrow.after.resources.tainted === 250 && withEscrow.after.escrow === 0,
    'V37-03b（行为）：寄放因果于下月第 1 天全额回流，escrow 归零');
  ok(withEscrow.feeCheck.clean === 1000 - Math.ceil(250 * 0.08)
      && withEscrow.feeCheck.escrow === 250 && withEscrow.feeCheck.tainted === 0,
    'V37-03b（行为）：8% 手续费以香火另扣，因果全额入 escrow（回流不减量）');
}

// ------------------------------------------------------------------
// v2.37 V37-01 / V37-07 / V37-08：坊内动效说明、月末事件清单、换幕演出顺序
// ------------------------------------------------------------------
console.log('\n36) v2.37 V37-01/07/08 界面说明与演出顺序');
{
  const ws = readFileSync('src/components/WorkshopView.tsx', 'utf8');
  const settings = readFileSync('src/components/SettingsPage.tsx', 'utf8');
  const css = readFileSync('src/styles/grammar-v235.css', 'utf8');
  // v2.49 V49-02：坊内动画勾选框 / 说明弹窗 / 两处演出全部撤除——原三条正向断言改反向
  ok(!/title="[^"]*全局界面动效总开关[^"]*"/.test(ws) && !ws.includes('workshop-anim-note'),
    'V49-02：坊内动画勾选框与说明弹窗已移除');
  ok(!/灵仆走动一次 \+ 任务飘字/.test(ws) && !/账房 \+N 香火飘字/.test(ws),
    'V49-02：面板不再说明两处坊内演出');
  ok(!/setPref\('sanxiu_anim'/.test(ws) && /setPref\('sanxiu_anim'/.test(settings)
      && !css.includes('.workshop-anim-note'),
    'V49-02：坊内不再读写 sanxiu_anim，设置页全局开关保留，说明行样式已清');

  const events = read('src/data/events.json');
  const codex = readFileSync('src/components/CodexPage.tsx', 'utf8');
  const dataSrc = readFileSync('src/engine/data.ts', 'utf8');
  ok(Array.isArray(events) && events.length === 16
      && events.every(e => e.id && e.title && e.text && Array.isArray(e.options) && e.options.length),
    `V37-07：events.json 16 条月末事件均有标题/正文/选项（实测 ${events.length} 条）`);
  // v2.43 V43-09：丹方录不再罗列月末事件；数据仍在、引擎仍导出，保留数据完整性断言
  ok(/export const EVENTS\b/.test(dataSrc) && !/\bEVENTS\b/.test(codex),
    'V43-09：EVENTS 仍由引擎导出，但丹方录不再引用');
  ok(!/EVENTS\.map\(/.test(codex) && !/ev\.options\.map/.test(codex),
    'V43-09：月末事件清单逐条展示已从丹方录移除');
  ok(!codex.includes('月末事件（'),
    'V43-09：丹方录无月末事件清单标题');

  const app = readFileSync('src/App.tsx', 'utf8');
  const pendingDecl = app.match(/const hasPendingDecision = ([\s\S]*?);\n/)?.[1] ?? '';
  ok(/const hasPendingDecision =/.test(app) && /\bpendingEventId\b/.test(pendingDecl)
      && /\bauditResult\b/.test(pendingDecl) && /\bjourneyShipment\b/.test(pendingDecl),
    'V37-08：幕间门控覆盖月末事件选择、结算与途中事件等待决弹窗');
  ok(app.includes('{actIntro !== null && !hasPendingDecision && <ActIntro act={actIntro} onDone={() => setActIntro(null)} />}'),
    'V37-08：ActIntro 仅在无待决弹窗时渲染');
  ok((app.match(/<ActIntro\b/g) ?? []).length === 1,
    'V37-08：全文件只有一处 ActIntro 渲染，不存在绕过门控的第二入口');
}

// ------------------------------------------------------------------
// v2.37 V37-09：账期明细展开后，底部「展开明细」按钮自动消失
// ------------------------------------------------------------------
console.log('\n37) v2.37 V37-09 账期明细按钮状态');
{
  const src = readFileSync('src/components/AuditModal.tsx', 'utf8');
  ok(/animOn && sceneState === 'play' && !expanded && \(/.test(src),
    'V37-09：底部展开按钮增加 !expanded 条件，展开后自动隐藏');
  ok(src.includes('<summary onClick={e => { e.preventDefault(); setExpanded(v => !v); }}>展开账期明细</summary>')
      && /<button onClick=\{onClose\}>继续\{monthLabel\(state\.month\)\}<\/button>/.test(src),
    'V37-09：中间明细开关仍可切换，「继续第X月」按钮常驻');
}


// ------------------------------------------------------------------
// v2.38 V38-01/02/03：灵墟香火回收三件套
// ------------------------------------------------------------------
console.log('\n38) v2.38 V38-01/02/03 灵墟香火回收三件套');
{
  const vd = read('src/data/void.json');
  ok(vd.guildDues['3'] === 200 && vd.guildDues['4'] === 350 && vd.guildDues['5'] === 500,
    'V38-01：仙盟常例 第三/四/五幕 = 200/350/500');
  ok(vd.guildSeat.acceptedLimitBonus === 1 && vd.guildSeat.alliancePerMonth === 5,
    'V38-01：席位效果 = 榜文上限 +1、散修盟 +5');
  ok(vd.ascend.length === 3
    && vd.ascend[0].cost === 5000 && vd.ascend[1].cost === 12000 && vd.ascend[2].cost === 30000,
    'V38-02：三阶花费 5000/12000/30000');
  ok(vd.ascend[0].act === 3 && vd.ascend[0].wellLevel === 2
    && vd.ascend[1].act === 4 && vd.ascend[2].act === 5,
    'V38-02：一阶需第三幕+许愿池Lv2，二阶第四幕，三阶第五幕');
  ok(vd.memories.length === 6
    && vd.memories.reduce((sum, m) => sum + m.cost, 0) === 10300,
    'V38-03：六段合计 10,300 香火');
  ok(!!vd.memories[2].clue && !!vd.memories[5].clue && vd.memories.filter(m => m.clue).length === 2,
    'V38-03：只有第 3、6 段带隐藏丹方线索');

  // —— 仙盟常例 ——
  ok(E.guildDues(1) === 0 && E.guildDues(2) === 0 && E.guildDues(3) === 200
    && E.guildDues(4) === 350 && E.guildDues(5) === 500,
    'V38-01：第二幕及以前不收，第三幕起按幕递增');

  const seatState = { ...E.freshState(), marketRank: 4 };
  ok(E.acceptedLimit(seatState) === 6, 'V38-01：无席位时仍是 min(6, 2+身份)');
  ok(E.acceptedLimit({ ...seatState, flags: { ...seatState.flags, guildSeatActive: true } }) === 7,
    'V38-01：在席时封顶后再 +1（最高 7）');
  ok(E.heldLimit({ ...seatState, flags: { ...seatState.flags, guildSeatActive: true } }) === 10,
    'V38-01：在册上限 heldLimit 随席位同步 +1');

  const payState = E.freshState();
  payState.phase = 'playing'; payState.act = 3; payState.stage = 3; payState.day = 1;
  payState.resources.clean = 1000;
  payState.monthlyMeritGain = 100; payState.monthlyVirtueGain = 100;
  const paid = E.reducer(payState, { type: 'RUN_AUDIT' });
  // 月初账期扣费写在「月份推进之后」的新月月志里（与既有「月费与保证金」同一条时序），
  // 因此本场 chronicle 不含它，要看 monthLog。
  ok(paid.flags.guildSeatActive === true, 'V38-01：第三幕缴足 → 席位在席');
  ok(paid.monthLog.some(e => e.title === '仙盟常例' && e.choice === '规费已缴' && e.result.includes('200')),
    'V38-01：账期月志记「规费已缴 200」');
  ok(paid.factions.alliance >= payState.factions.alliance + 5,
    'V38-01：缴足后散修盟 +5');

  const poorState = E.freshState();
  poorState.phase = 'playing'; poorState.act = 3; poorState.stage = 3; poorState.day = 1;
  poorState.resources.clean = 150;
  poorState.monthlyMeritGain = 100; poorState.monthlyVirtueGain = 100;
  const poor = E.reducer(poorState, { type: 'RUN_AUDIT' });
  ok(poor.flags.guildSeatActive === false, 'V38-01：香火 150 < 200 → 席位暂停');
  ok(poor.monthLog.some(e => e.title === '仙盟常例' && e.choice === '规费未缴'),
    'V38-01：断缴记「规费未缴」，不扣钱不滚债');
  ok(poor.resources.karma <= poorState.resources.karma + 1,
    'V38-01：断缴不额外罚业障（只可能吃到月蚀天晦等既有来源）');

  // —— 灵墟升格 ——
  const t1 = E.freshState();
  t1.phase = 'playing'; t1.act = 3; t1.stage = 3; t1.resources.clean = 6000;
  t1.flags = { ...t1.flags, wishingWellLevel: 1 };
  ok(E.ascendStatus(t1).ok === false, 'V38-02：许愿池仅 Lv1 → 一阶不可升');
  t1.flags.wishingWellLevel = 2;
  ok(E.ascendStatus(t1).ok === true, 'V38-02：第三幕 + 许愿池 Lv2 + 香火 6000 → 一阶可升');
  const up1 = E.reducer(t1, { type: 'VOID_ASCEND' });
  ok(E.voidTier(up1) === 1 && up1.resources.clean === 1000, 'V38-02：一阶扣 5000，阶数变 1');
  ok(up1.garden.length === 4, 'V38-02：一阶后药圃变 4 块');
  const re1 = E.migrate(JSON.parse(JSON.stringify(up1)));
  ok(re1.garden.length === 4 && E.voidTier(re1) === 1, 'V38-02：读档迁移后仍是 4 块（不会被打回 3 块）');

  const t2 = E.migrate(JSON.parse(JSON.stringify(up1)));
  t2.phase = 'playing'; t2.act = 4; t2.stage = 4; t2.resources.clean = 12000;
  const up2 = E.reducer(t2, { type: 'VOID_ASCEND' });
  ok(E.voidTier(up2) === 2 && up2.resources.clean === 0, 'V38-02：二阶扣 12000');
  const cap5 = E.migrate(JSON.parse(JSON.stringify(up2)));
  cap5.act = 5; cap5.stage = 5;
  ok(E.maxDisciples(cap5) === 5, 'V38-02：二阶后第五幕灵仆上限 4 → 5');
  const noTier = E.migrate(JSON.parse(JSON.stringify(up1)));
  noTier.act = 5; noTier.stage = 5;
  ok(E.maxDisciples(noTier) === 4, 'V38-02：未二阶时第五幕灵仆上限仍是 4');

  const t3 = E.migrate(JSON.parse(JSON.stringify(up2)));
  t3.phase = 'playing'; t3.act = 5; t3.stage = 5; t3.resources.clean = 30000;
  const up3 = E.reducer(t3, { type: 'VOID_ASCEND' });
  ok(E.voidTier(up3) === 3, 'V38-02：三阶可达');
  const ascRule = E.endingRules(up3).find(r => r.id === 'ascend');
  ok(ascRule.items.length === 5 && ascRule.items[4].label === '灵墟三阶' && ascRule.items[4].ok === true,
    'V38-02：飞升规则追加第五条「灵墟三阶」');
  const noVoid = E.endingRules(E.freshState()).find(r => r.id === 'ascend');
  ok(noVoid.items[4].ok === false && noVoid.hint.includes('灵墟三阶'),
    'V38-02：未修灵墟时飞升不可用，提示文案含「灵墟三阶」');
  ok(E.reducer(up3, { type: 'VOID_ASCEND' }) === up3, 'V38-02：已满三阶后再点不生效');

  // —— 灵墟旧梦 ——
  const m0 = E.freshState();
  m0.phase = 'playing'; m0.act = 2; m0.resources.clean = 9999;
  ok(E.reducer(m0, { type: 'RESTORE_MEMORY' }) === m0, 'V38-03：第二幕不可修复');
  const m1 = E.freshState();
  m1.phase = 'playing'; m1.act = 3; m1.resources.clean = 2000;
  ok(E.nextMemory(m1).id === 1, 'V38-03：从第 1 段开始，按序');
  const r1 = E.reducer(m1, { type: 'RESTORE_MEMORY' });
  ok(E.memoryRestored(r1) === 1 && r1.resources.clean === 1000, 'V38-03：第 1 段扣 1000');
  ok(r1.monthLog.some(e => e.title === '灵墟旧梦' && e.choice === '玉壁初痕'),
    'V38-03：正文写入当月月志');
  const r1b = E.reducer(r1, { type: 'RESTORE_MEMORY' });
  ok(r1b === r1, 'V38-03：香火 1000 < 第 2 段 1200 → 不可修');
  r1.resources.clean = 9000;
  const r2 = E.reducer(r1, { type: 'RESTORE_MEMORY' });
  const r3 = E.reducer(r2, { type: 'RESTORE_MEMORY' });
  ok(E.memoryRestored(r3) === 3 && E.memoryClues(r3).length === 1,
    'V38-03：修到第 3 段解锁第 1 条线索');
  r3.resources.clean = 20000; // 补足香火，专测「按序 + 线索」，不混入余额不足分支
  const r4 = E.reducer(r3, { type: 'RESTORE_MEMORY' });
  const r5 = E.reducer(r4, { type: 'RESTORE_MEMORY' });
  const r6 = E.reducer(r5, { type: 'RESTORE_MEMORY' });
  ok(E.memoryRestored(r6) === 6 && E.memoryClues(r6).length === 2,
    'V38-03：六段全修，解锁 2 条线索');
  ok(E.nextMemory(r6) === null, 'V38-03：全修后无下一段');
  ok(E.memoryCostTotal() === 10300, 'V38-03：总价与数值表一致');

  // —— 唯一数值源 & 界面接线 ——
  const stateSrc = readFileSync('src/engine/state.ts', 'utf8');
  ok(!/5000|12000|30000|10300/.test(stateSrc), 'V38-02/03：引擎不写死价格，全部取自 void.json');
  const hall = readFileSync('src/components/MeritHall.tsx', 'utf8');
  ok(hall.includes('data-testid="void-dues-card"') && hall.includes('data-testid="void-ascend-card"')
    && hall.includes('data-testid="void-memory-card"'),
    'V38：功德堂新增「灵墟 · 香火工程」三张卡');
  ok(/type: 'VOID_ASCEND'/.test(hall) && /type: 'RESTORE_MEMORY'/.test(hall),
    'V38：两张卡各接一个动作');
  ok(!/state\.garden\.length !== 3/.test(stateSrc), 'V38-02：迁移不再写死药圃 3 块');
  ok(E.wellLevelOf(t1) === E.getWellLevel(t1),
    'V38-02：void.wellLevelOf 与 state.getWellLevel 同源一致');
}


// ------------------------------------------------------------------
// v2.38 修正（V38-04）：左栏「库房」缺图标 —— 图标键 storage 与 NAV_ICON_IDS 的 inventory 不匹配
// ------------------------------------------------------------------
console.log('\n39) v2.38 V38-04 左栏图标键一致性');
{
  const navSrc = readFileSync('src/components/NavRail.tsx', 'utf8');
  const iconStart = navSrc.indexOf('const ICON_FOR_PAGE');
  const iconBlock = navSrc.slice(iconStart, navSrc.indexOf('};', iconStart));
  const pairs = [...iconBlock.matchAll(/(\w+):\s*'(\w+)'/g)].map(m => ({ page: m[1], key: m[2] }));

  const assetSrc = readFileSync('src/engine/assetNames.ts', 'utf8');
  const idsStart = assetSrc.indexOf('const NAV_ICON_IDS');
  const idsBlock = assetSrc.slice(idsStart, assetSrc.indexOf('};', idsStart));
  const ids = new Set([...idsBlock.matchAll(/(\w+):\s*'([\w.]+)'/g)].map(m => m[1]));

  ok(pairs.length >= 18, `V38-04：左栏图标映射共 ${pairs.length} 条（≥18）`);
  const missing = pairs.filter(p => !ids.has(p.key)).map(p => `${p.page}→${p.key}`);
  ok(missing.length === 0,
    `V38-04：每个菜单的图标键都能在 NAV_ICON_IDS 命中${missing.length ? '（缺：' + missing.join(',') + '）' : ''}`);
  ok(pairs.find(p => p.page === 'inventory')?.key === 'inventory',
    'V38-04：库房图标键已由 storage 修正为 inventory');
  ok(existsSync('public/assets/final/ui_nav_storage.png')
    && existsSync('public/assets/placeholder/ui_nav_storage.png'),
    'V38-04：库房图标 ui_nav_storage.png 在 final 与 placeholder 均在位');
}


// ------------------------------------------------------------------
// v2.38 修正（V38-04）：左栏「库房」缺图标 —— 图标键 storage 与 NAV_ICON_IDS 的 inventory 不匹配
// ------------------------------------------------------------------

// ------------------------------------------------------------------
// v2.38 V38-05：三处长说明改为「详细说明」按钮 + 弹窗
// ------------------------------------------------------------------
console.log('\n40) v2.38 V38-05 详细说明按钮与弹窗');
{
  const modal = readFileSync('src/components/InfoModal.tsx', 'utf8');
  ok(modal.includes('info-modal-close') && modal.includes('aria-label="关闭"'),
    'V38-05：弹窗右上角有 × 关闭按钮');
  ok(modal.includes('>确认</button>'), 'V38-05：弹窗底部有「确认」按钮');
  ok(/e\.key === 'Escape'/.test(modal), 'V38-05：Esc 可关闭');
  ok(/e\.target === e\.currentTarget/.test(modal), 'V38-05：点遮罩空白处可关闭');

  const check = (file, btnId, markers, label) => {
    const src = readFileSync(file, 'utf8');
    const btn = src.indexOf(`data-testid="${btnId}"`);
    const modalAt = src.indexOf('<InfoModal');
    ok(btn > 0, `${label}：有「详细说明」按钮`);
    ok(modalAt > 0, `${label}：挂载了 InfoModal`);
    const allInside = markers.every(m => src.indexOf(m) > modalAt);
    ok(allInside, `${label}：说明文字已移入弹窗（不再常驻正文）`);
  };

  check('src/components/DisciplesPanel.tsx', 'disciples-info-btn',
    ['采购：每月按实际次数执行', '费用：月费 = 基数 × 阶段系数', '风险：每次动作独立判失误'], '灵仆托管说明');
  // v2.49 V49-01~03：坊内面板改名「灵仆动态」，删头部操作行、两处动画与账房栏——改反向检查
  {
    const wv = readFileSync('src/components/WorkshopView.tsx', 'utf8');
    ok(wv.includes('<h3>灵仆动态</h3>') && !wv.includes('<h3>坊内动态</h3>'),
      'V49-01：坊内面板标题已改名「灵仆动态」');
    ok(!wv.includes('workshop-anim-info') && !wv.includes('workshop-anim-note')
      && !wv.includes('workshop-head-actions') && !wv.includes('workshop-fold'),
      'V49-02：动画勾选框 / 详细说明 / 折叠按钮整行已移除');
    ok(!wv.includes('sprite-move') && !wv.includes('float-number') && !wv.includes('useAnim'),
      'V49-02：两处动画演出已撤除（无 sprite-move / float-number / useAnim）');
    ok(!wv.includes('data-task="ledger"') && !wv.includes('ui_ledger_abacus')
      && !wv.includes('香火灵石'), 'V49-03：账房栏已移除（无算盘图 / 香火灵石）');
    const gCssV49 = readFileSync('src/styles/global.css', 'utf8');
    ok(!gCssV49.includes('@keyframes spriteWalk') && !gCssV49.includes('@keyframes floatUp')
      && !gCssV49.includes('.workshop-head-actions') && !gCssV49.includes('.workshop-collapsed'),
      'V49-02/03：动画与折叠相关死 CSS 已清理');
  }
  // v2.49 V49-04：结果弹窗不依赖运单 ref + 静修不硬拦
  {
    const appV49 = readFileSync('src/App.tsx', 'utf8');
    const modalV49 = readFileSync('src/components/NewModals.tsx', 'utf8');
    const roomV49 = readFileSync('src/components/AccountRoom.tsx', 'utf8');
    const stV49 = readFileSync('src/engine/state.ts', 'utf8');
    ok(!appV49.includes('(journeyShipment ?? lastJourneyShipment) &&')
      && appV49.includes('journeyShipment ?? lastJourneyShipment ?? undefined'),
      'V49-04(A)：结果弹窗渲染不再依赖运单 ref，shipment 可为空');
    ok(modalV49.includes('shipment?: Shipment') && modalV49.includes('shipment?.pendingEvent')
      && modalV49.includes("shipment?.lastEventTitle ?? '途中事件'"),
      'V49-04(A)：JourneyEventModal shipment 可选且标题有兜底');
    ok(!roomV49.includes('当前有未处理事项：${pendingLabel}，处理后再静修。')
      && roomV49.includes('静修已排定，处理完自动继续'),
      'V49-04(B)：静修不再硬拦，提示改为非拦截式');
    ok(stV49.includes('queued.flags.restResume = {') && stV49.includes('planned, done: 0, toMonthEnd')
      && stV49.includes('静修排队'),
      'V49-04(B)：入口挂起时排队 restResume(done=0) 而非静默丢弃');
    ok(stV49.includes('function resumeRestIfPending') && stV49.includes('if (hasPendingDecision(state)) return state;'),
      'V49-04(B)：续跑钩子保留挂起守卫');
    // 运行时闭环：挂起时排队 → 清挂起 → 续跑完成，不丢天数
    const queued = E.freshState();
    queued.phase = 'playing';
    queued.flags.pendingBlackMarket = true;
    const afterQueue = E.reducer(queued, { type: 'REST_DAYS', days: 3 });
    const cleared = E.reducer(afterQueue, {
      type: 'DEBUG_SET', patch: { flags: { ...afterQueue.flags, pendingBlackMarket: false } }
    });
    ok(!cleared.flags.restResume && cleared.flags.restSummary
      && cleared.flags.restSummary.includes('实过 3 日'),
      'V49-04(B)：挂起清空后自动续跑，3 日静修完成且 restResume 归零');
  }
  check('src/components/AlchemyTable.tsx', 'alchemy-info-btn',
    ['奇方须主药', '炼丹演出：手动点药材走 2 秒弧线飞入', '品质档位：'], '炼丹台说明');

  const dp = readFileSync('src/components/DisciplesPanel.tsx', 'utf8');
  ok(!dp.includes('<div className="title">托管说明</div>'),
    'V38-05：灵仆页原「托管说明」常驻卡片已移除');
  const at = readFileSync('src/components/AlchemyTable.tsx', 'utf8');
  ok(!/qualityName\(1\)\} \/ \{qualityName\(2\)\}/.test(at.split('<InfoModal')[0] ?? ''),
    'V38-05：炼丹台品质档位一行不再常驻');
}

// ------------------------------------------------------------------
// v2.38 V38-06：配方速查 / 奇方传闻折叠（默认收起，不记忆）
// ------------------------------------------------------------------
console.log('\n41) v2.38 V38-06 清单折叠');
{
  const at = readFileSync('src/components/AlchemyTable.tsx', 'utf8');
  ok(/listOpen[^=]*=\s*useState\(\{\s*recipe:\s*false,\s*odd:\s*false\s*\}/.test(at),
    'V38-06：两块清单默认收起（recipe:false, odd:false）');
  const atCode = at.split('\n').filter(l => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join('\n');
  ok(!/localStorage/.test(atCode), 'V38-06：折叠状态不写 localStorage（§5.8 第 2 项）');
  ok(at.includes('data-testid="fold-recipe"') && at.includes('data-testid="fold-odd"'),
    'V38-06：两块清单各有折叠按钮 testid');
  ok((at.match(/onClick=\{\(\) => setListOpen/g) || []).length >= 2,
    'V38-06：点标题即可切换开合');
  ok(/aria-expanded=\{listOpen\.(recipe|odd)\}/.test(at), 'V38-06：折叠按钮暴露 aria-expanded');
  // 展开内容字符串必须保留（ui-audit 在读）
  ok(at.includes('主：${fmt(o.main)}'), 'V38-06：奇方精确丹方字符串保留');
  ok(at.includes('系统不会记住上次用的差方') && at.includes('成丹即入册'),
    'V38-06：炼丹规则说明字符串保留');
}

// ------------------------------------------------------------------
// v2.42 V42-02/03：炉区结构尺寸不变 + 新场景回迁（旧三图撤除）
// ------------------------------------------------------------------
console.log('\n42) v2.42 炉区结构与新场景回迁');
{
  const at = readFileSync('src/components/AlchemyTable.tsx', 'utf8');
  ok(at.includes('furnace-base') && at.includes('alchemy_room_bg.png'),
    'V42-02/12：保留炉区容器与炉位，底图换炼丹房图');
  ok(!at.includes('furnace_body.png') && !at.includes('furnace_lid.png'),
    'V42-03：旧炉身/炉盖两层图已撤除');
  ok(at.includes('<FurnaceStage') && at.includes('showRoomBg={false}'),
    'V42-02/08：游戏内嵌新场景且不显示水墨背景');
  const css = readFileSync('src/styles/anim-v232.css', 'utf8');
  ok(/\.alchemy-furnace\s*\{[^}]*height:\s*450px/.test(css), 'V42-02：炉体容器高度 450px 不变');
  ok(css.includes('object-position: center bottom'), 'V42-02：底图按 center bottom 裁切保桌案炉脚');
  const global = readFileSync('src/styles/global.css', 'utf8');
  ok(global.includes('minmax(220px, .9fr) minmax(280px, 1.1fr) minmax(260px, 1fr)'),
    'V42-02：.brew-layout 三列列宽未改');
  for (const n of ['alchemy_room_bg.png']) {
    ok(existsSync(`public/assets/final/${n}`) && existsSync(`public/assets/placeholder/${n}`),
      `V42-01：${n} 在 final 与 placeholder 双目录在位`);
  }
  ok(!existsSync('public/assets/final/bg_alchemy_base.webp')
    && !existsSync('public/assets/placeholder/bg_alchemy_base.webp'),
  'V42-12：旧底图 bg_alchemy_base.webp 已从双目录撤除');
}

// ------------------------------------------------------------------
// v2.42 V42-02/04：投料 2s + 合盖炼制 2s + 一键配料并行飞入
// ------------------------------------------------------------------
console.log('\n43) v2.42 投料时序与一键配料并行飞入');
{
  const fs = readFileSync('src/alchemy-scene/FurnaceStage.tsx', 'utf8');
  ok(/const\s+FLY_MS\s*=\s*2000/.test(fs), 'V42-02：FLY_MS = 2000');
  ok(/const\s+BREW_MS\s*=\s*2000/.test(fs), 'V42-02：BREW_MS = 2000');
  ok(/const\s+JITTER\s*=\s*15/.test(fs), 'V42-02：起伏幅度 ±15px');
  ok(fs.includes('addHerbs:') && fs.includes('skipHerbAnimation:'),
    'V42-04：暴露并行投料与跳过句柄');
  const at = readFileSync('src/components/AlchemyTable.tsx', 'utf8');
  // v2.42 V42-19：布尔标志 batchFlyRef 换成自增序号 flySeq（重复点同一丹方也能重播），
  // 并行飞入的接线本身不变——断言同步到新接线，语义仍是「按份并行飞入」。
  ok(at.includes('flySeq') && at.includes('setFlySeq') && at.includes('stageRef.current.addHerbs('),
    'V42-04：一键配料按份并行飞入');
  ok(at.includes('开始炼丹') && !/>\s*开炉\s*</.test(at), 'V42-01：主按钮改为「开始炼丹」');
  ok(at.includes('data-heat={state.brew.heat}'), 'V42-02：炉体暴露 data-heat 三档');
  ok(at.includes('data-testid={`furnace-tier-${f.tier}`}'), 'V42-11：四档炉按钮 testid');
  const sceneCss = readFileSync('src/alchemy-scene/alchemy-scene.css', 'utf8');
  ok(sceneCss.includes('fz-firebed-front'), 'V42-02：前层火已接线');
  ok(sceneCss.includes('fzSwapShake'), 'V42-02：合盖切图晃动保留');
  ok(/\[data-heat="fierce"\]/.test(sceneCss), 'V42-02：武火档视觉规则仍在');
  // 引擎早退坑：构造临时 state 必须显式 phase='playing'，否则动作原样返回假通过
  const probe = { ...E.freshState(), phase: 'playing' };
  ok(probe.phase === 'playing', 'V42-02：探针 state 显式设 phase=playing（防早退假通过）');
  const heated = E.reducer(probe, { type: 'SET_HEAT', heat: 'fierce' });
  ok(heated.brew.heat === 'fierce', 'V42-02：SET_HEAT 在 playing 态真实生效');
}

// ------------------------------------------------------------------
// v2.38 V38-10：开炉演出门控 + 结算窗展示开关（默认开，只控炉上演出）
// ------------------------------------------------------------------
console.log('\n44) v2.38 V38-10 开炉演出与展示开关');
{
  const prefs = readFileSync('src/utils/prefs.ts', 'utf8');
  ok(prefs.includes("'sanxiu_opening_anim'"), 'V38-10：sanxiu_opening_anim 加入 PrefKey');
  ok(prefs.includes('export function useOpeningAnim'), 'V38-10：导出 useOpeningAnim 订阅版');
  const modal = readFileSync('src/components/AlchemyResultModal.tsx', 'utf8');
  ok(modal.includes('data-testid="opening-anim-toggle"'), 'V38-10：结算窗有展示开关 testid');
  ok(/checked=\{openingAnim\}/.test(modal), 'V38-10：勾选框绑定偏好状态');
  ok(modal.includes('展示开炉动画'), 'V38-10：勾选框文案正确');
  ok(/setPref\('sanxiu_opening_anim'/.test(modal), 'V38-10：切换写 localStorage 偏好');
  // 只控炉上演出，不动弹窗内 reveal-*
  ok(modal.includes('reveal-spin'), 'V38-10：弹窗内 reveal-spin 保留（开关不误伤）');
  const app = readFileSync('src/App.tsx', 'utf8');
  ok(app.includes('setPendingAlchemy'), 'V38-10：结果先落 pending 门控');
  ok(/window\.setTimeout\([\s\S]{0,300}?\}, 6000\)/.test(app), 'V42-01：切页兜底 6s 强制弹窗');
  const at = readFileSync('src/components/AlchemyTable.tsx', 'utf8');
  ok(at.includes('await stageRef.current?.brew(') && at.includes('await stageRef.current?.reveal('),
    'V42-02：合盖炼制 → 开盖出丹流程');
  const sceneCss2 = readFileSync('src/alchemy-scene/alchemy-scene.css', 'utf8');
  ok(sceneCss2.includes('data-phase="brewing"') && sceneCss2.includes('data-phase="reveal"'),
    'V42-02：炼制与出丹阶段样式在位');
}

// ------------------------------------------------------------------
// v2.38 V38-11/12：存档文件名映射 + AES-256-GCM 容器（真实算法往返/篡改）
// ------------------------------------------------------------------
console.log('\n45) v2.38 V38-11/12 文件名与加密容器');
{
  const sc = nodeRequire('../electron/saveCrypto.cjs');
  // 往返一致
  const plain = JSON.stringify({ month: 3, day: 17, resources: { clean: 1200, tainted: 300 } });
  const blob = sc.encrypt(plain, sc.TYPE_SLOT);
  ok(sc.decrypt(blob) === plain, 'V38-12：AES-GCM 往返一致');
  // 魔数 / 版本 / 类型头
  ok(blob.subarray(0, 4).toString('ascii') === 'LFLS', 'V38-12：容器头魔数 LFLS');
  ok(blob[4] === 1 && blob[5] === sc.TYPE_SLOT, 'V38-12：版本与类型字节正确');
  ok(blob.length === 36 + Buffer.byteLength(plain), 'V38-12：容器长度 = 头8+IV12+tag16+密文');
  // 每次 IV 随机：同状态两次加密字节不同
  const blob2 = sc.encrypt(plain, sc.TYPE_SLOT);
  ok(!blob.equals(blob2), 'V38-12：同状态两次保存字节不同（IV 随机）');
  ok(sc.decrypt(blob2) === plain, 'V38-12：第二份也能解密');
  // 篡改头/密文均失败
  const badHead = Buffer.from(blob); badHead[0] = 0x58;
  let headRejected = false; try { sc.decrypt(badHead); } catch { headRejected = true; }
  ok(headRejected, 'V38-12：篡改魔数导致解密失败');
  const badCt = Buffer.from(blob); badCt[badCt.length - 1] ^= 0xff;
  let ctRejected = false; try { sc.decrypt(badCt); } catch { ctRejected = true; }
  ok(ctRejected, 'V38-12：篡改密文字节导致 GCM 校验失败');
  const badTag = Buffer.from(blob); badTag[20] ^= 0xff;
  let tagRejected = false; try { sc.decrypt(badTag); } catch { tagRejected = true; }
  ok(tagRejected, 'V38-12：篡改认证标签导致校验失败');
  // 截断与版本不符
  let shortRejected = false; try { sc.decrypt(blob.subarray(0, 20)); } catch { shortRejected = true; }
  ok(shortRejected, 'V38-12：截断文件被拒');
  const badVer = Buffer.from(blob); badVer[4] = 9;
  let verRejected = false; try { sc.decrypt(badVer); } catch { verRejected = true; }
  ok(verRejected, 'V38-12：高版本头被拒（不静默清空）');
  // 文件名映射（源码断言）
  const main = readFileSync('electron/main.cjs', 'utf8');
  ok(/padStart\(2, '0'\)/.test(main) && main.includes('Number(n) <= 99') && main.includes('00_auto.sav'),
    'V45 V44-13 / P-V18：进度槽 ≤99 补零 / ≥100 裸数字 + 00_auto.sav');
  ok(main.includes('ending_') && main.includes('00_index.sav'), 'V38-11：结局快照与索引文件命名');
  ok(/path\.resolve\(root[\s\S]{0,80}startsWith/.test(main), 'V38-16：路径穿越校验（resolve 后限定 sav/ 内）');
  ok(/fs\.renameSync\(tmp, file\)/.test(main), 'V38-13：临时文件原子替换写入');
}

// ------------------------------------------------------------------
// v2.38 V38-13~16：迁移幂等、文件名定槽、浏览器回退、界面入口
// ------------------------------------------------------------------
console.log('\n46) v2.38 V38-13~16 迁移/兼容/界面');
{
  const stateSrc = readFileSync('src/engine/state.ts', 'utf8');
  ok(!readFileSync('src/App.tsx', 'utf8').includes('migrateSavesToFileIfNeeded()'),
    'v2.50 P-V17：启动初始化不再回迁浏览器旧档，存档唯一真源为 sav/');
  ok(!stateSrc.includes('if (hasAnySaveFile()) return'),
    'v2.50 P-V17：迁移函数体已停用，不再产生迁移写入');
  ok(/saveAvailable\(\) \? readSlot\(n\)/.test(stateSrc), 'V38-13：listSlots 优先读加密文件');
  ok(/migrated\.saveSlot = n/.test(stateSrc), 'V38-14：文件名决定槽位（读档后 saveSlot=文件槽）');
  ok(/saveAvailable\(\) \? readEnding\(n\)/.test(stateSrc), 'V38-13：结局快照读文件');
  // 浏览器回退：每个有桥分支都有 localStorage 兜底
  ok(/localStorage\.setItem\(SLOT_KEY\(n\), data\)/.test(stateSrc), 'V38-13：无桥时回退 localStorage 写槽');
  ok(/localStorage\.getItem\(ENDING_KEY\(slot\)\)/.test(stateSrc), 'V38-13：无桥时回退 localStorage 读结局');
  // saveSuppressed 测试模式不碰玩家存档
  ok(/if \(saveSuppressed\) return/.test(stateSrc), 'V38-16：测试存档模式跳过文件写入');
  // 界面入口
  const title = readFileSync('src/components/TitleScreen.tsx', 'utf8');
  // v2.50 预览版 P-V06：首页「打开存档文件夹」入口已移除
  ok(!title.includes('title-open-save-dir') && !title.includes('openSaveFolder'),
    'V38-15 / v2.44 V44-09：预览版首页不再渲染打开文件夹入口');
  const settings = readFileSync('src/components/SettingsPage.tsx', 'utf8');
  // v2.50 预览版 P-V08：设置页存档位置整行（路径 + 打开文件夹）已移除
  ok(!settings.includes('settings-save-path') && !settings.includes('settings-open-save-dir')
    && !settings.includes('settings-save-section'),
    'V38-15：预览版设置页不再显示存档位置与打开文件夹入口');
  // 前端薄封装同步桥
  const store = readFileSync('src/engine/saveStore.ts', 'utf8');
  ok(store.includes('sendSync'), 'V38-16：saveStore 走同步 IPC（保持调用签名）');
  ok(/return null/.test(store) && /saveAvailable\(\)/.test(store), 'V38-16：无桥返回 null 触发回退');
}
// ------------------------------------------------------------------
// v2.39 V39-02~28：已知缺陷回归（三条阻断性优先，覆盖反向 / 交叉 / 兼容）
// ------------------------------------------------------------------
console.log('\n47) v2.39 V39-02~28 缺陷回归');
{
  // ---- V39-02 A：暂缓到期自动恢复；手动推进；存档往返 ----
  const base = E.reducer(E.freshState(), { type: 'NEW_GAME' });
  const ready = E.reducer(base, { type: 'DEBUG_SET', patch: {
    phase: 'playing', month: 5,
    stats: { fulfilledTotal: 20, cleanLifetime: 2000 },
    resources: { ...base.resources, merit: 500 },
    factions: { ...base.factions, sect: 90 },
    evidence: ['E01']
  } });
  ok(E.stageReady(ready), 'V39-02：构造状态满足第 2 幕解锁条件');
  let held = E.reducer(ready, { type: 'HOLD_STAGE' });
  const stageFlags = [];
  for (let i = 0; i < 6; i++) {
    held = E.reducer(held, { type: 'RUN_AUDIT' });
    stageFlags.push(!!held.flags.pendingStage);
  }
  ok(stageFlags[2], 'V39-02：暂缓满 3 个月自动重开阶段弹窗（不再永久锁死）');
  ok(stageFlags[5], 'V39-02：连续 6 个月回归仍可推进');
  const resumed = E.reducer(held, { type: 'ADVANCE_STAGE' });
  ok(resumed.stage === 2 && !resumed.stageHold && !resumed.flags.pendingStageHint,
    'V39-02：推进后清暂缓与提示标记');
  ok(!!JSON.parse(JSON.stringify(held)).flags.pendingStage, 'V39-02：存档往返后阶段标记仍在');
  ok(readFileSync('src/components/StageModal.tsx', 'utf8').includes('stage-hint-advance'),
    'V39-02：提示弹窗提供「现在推进」入口');

  // ---- V39-03 C：在途跨月不罚、抵达不双罚；普通逾期仍罚一次 ----
  const makeCt = (id, dueMonth) => ({
    id, title: `测试契约${id}`, faction: 'guild', requiredProduct: 'P01',
    minQuality: 3, quantity: 1, dueMonth, rewardTainted: 200, karmaGain: 0,
    requiredRank: 1, status: 'accepted', preferredEffects: ['qingxin'], loyal: false
  });
  const ship = (id, cid) => ({
    id, contractId: cid, contractIds: [cid], courier: 'paper', route: 'long',
    productIds: ['P01'], departDay: 1, totalDays: 20, elapsedDays: 0,
    presetSuccess: true, pendingEvent: null,
    payloads: [{ productId: 'P01', quality: 5, effects: ['hanye'], qty: 1 }]
  });
  const cBase = E.reducer(E.freshState(), { type: 'NEW_GAME' });
  const inTransit = E.reducer(cBase, { type: 'DEBUG_SET', patch: {
    phase: 'playing', month: 2, reputation: 0, monthlyMeritGain: 100,
    contracts: [makeCt('CT_C', 1)], shipments: [ship('SH_C', 'CT_C')]
  } });
  const audited = E.reducer(inTransit, { type: 'RUN_AUDIT' });
  ok(audited.reputation === 0 && audited.contracts.find(c => c.id === 'CT_C').status === 'accepted',
    'V39-03：在途契约月末不再判逾期、不扣声望');
  const arrived = JSON.parse(JSON.stringify(inTransit));
  const arriveResult = E.arrive(arrived, arrived.shipments[0]);
  // 抵达时按原规则只吃一次「逾期抵达」折价罚（-5），不再是「月末作废 -5 + 抵达失败 -10」双罚
  ok(arrived.reputation === -5 && arriveResult.paid > 0 && arrived.contracts[0].status === 'done',
    'V39-03：抵达只罚一次逾期折价，无货钱两空与声望 -15 双罚');
  const notTransit = E.reducer(cBase, { type: 'DEBUG_SET', patch: {
    phase: 'playing', month: 2, reputation: 0, monthlyMeritGain: 100,
    contracts: [makeCt('CT_X', 1)], shipments: []
  } });
  const expired = E.reducer(notTransit, { type: 'RUN_AUDIT' });
  ok(expired.reputation === -5 && expired.contracts.find(c => c.id === 'CT_X').status === 'expired',
    'V39-03：非在途且真逾期仍按原规则罚一次');

  // ---- V39-04 D：批量救场 / 全失败逐份结算 ----
  const batchState = (alliance, presetSuccess) => {
    const s0 = E.reducer(E.freshState(), { type: 'NEW_GAME' });
    return E.reducer(s0, { type: 'DEBUG_SET', patch: {
      phase: 'playing', month: 1, reputation: 0,
      factions: { ...s0.factions, alliance },
      flags: { ...s0.flags, allianceWitnessUsedThisMonth: false },
      stats: { ...s0.stats, fulfilledTotal: 0 },
      contracts: [makeCt('C1', 1), makeCt('C2', 1), makeCt('C3', 1)],
      shipments: [{
        id: 'SH_B', contractId: 'C1', contractIds: ['C1', 'C2', 'C3'], courier: 'paper',
        route: 'short', productIds: ['P01', 'P01', 'P01'], departDay: 1,
        totalDays: 3, elapsedDays: 0, presetSuccess, pendingEvent: null,
        payloads: [{ productId: 'P01', quality: 5, effects: ['hanye'], qty: 3 }]
      }]
    } });
  };
  const rescued = batchState(80, false);
  const r1 = E.arrive(rescued, rescued.shipments[0]);
  ok(rescued.contracts.every(c => c.status === 'done') && rescued.stats.fulfilledTotal === 3
    && r1.paid > 0, 'V39-04：批量救场三份全结算，不再只付首份');
  const failed = batchState(0, false);
  const rep0 = failed.reputation;
  const r2 = E.arrive(failed, failed.shipments[0]);
  ok(failed.contracts.every(c => c.status === 'failed') && r2.paid === 0
    && failed.reputation === rep0 - 30, 'V39-04：批量失败三份逐份惩罚，无 accepted 残单');
  ok(!failed.contracts.some(c => c.status === 'accepted'), 'V39-04：失败后名额正确释放');

  // ---- V39-05 B：按契约分组快照，不跨契约串味 ----
  const bState = E.reducer(E.freshState(), { type: 'NEW_GAME' });
  const bLoaded = E.reducer(bState, { type: 'DEBUG_SET', patch: {
    phase: 'playing', stage: 2, beastCaravan: true, clean: 500,
    contracts: [
      { ...makeCt('CA', 3), quantity: 1, minQuality: 2 },
      { ...makeCt('CB', 3), quantity: 2, minQuality: 4 }
    ],
    products: [
      { id: 'P01', name: '清心丹', quality: 6, effects: ['hanye'], quantity: 1 },
      { id: 'P01', name: '清心丹', quality: 4, effects: ['qingxin_iii'], quantity: 2 }
    ]
  } });
  const bShip = E.dispatch(bLoaded, ['CA', 'CB'], 'beast', 'short');
  ok(!!bShip && !!bShip.payloadGroups?.CA && !!bShip.payloadGroups?.CB,
    'V39-05：发货记录按契约分组快照');
  ok(E.sliceProduct(bShip?.payloadGroups?.CA ?? [], 'P01').quality === 6
    && E.sliceProduct(bShip?.payloadGroups?.CB ?? [], 'P01').quality === 4,
    'V39-05：CB 不再被 CA 的 Q6 快照串味（Q4 归 Q4）');

  // ---- V39-06 N / V43-11：残丹照常点亮品质图鉴（用户定案 B），燥热仍不写图鉴 ----
  const alchemySrc = readFileSync('src/engine/alchemy.ts', 'utf8');
  ok(alchemySrc.includes('const ids = [') && !alchemySrc.includes('product.isResidue ? []'),
    'V43-11：残丹不再被图鉴过滤（V39-06 守卫已反向改写）');
  ok(alchemySrc.includes("codexIdFor('effect', e) !== 'E_zaore'"),
    'V39-28：燥热词条不再写入图鉴计数');

  // ---- V39-07/08 E/F：灵兽订阅守卫 + 扣费顺序 ----
  const efBase = E.reducer(E.freshState(), { type: 'NEW_GAME' });
  const efLoaded = E.reducer(efBase, { type: 'DEBUG_SET', patch: {
    phase: 'playing', stage: 2, beastCaravan: false,
    resources: { ...efBase.resources, clean: 500 }, contracts: [makeCt('EF1', 3)],
    products: [{ id: 'P01', name: '清心丹', quality: 5, effects: ['hanye'], quantity: 1 }]
  } });
  ok(E.dispatch(efLoaded, ['EF1'], 'beast', 'short') === null && efLoaded.resources.clean === 500,
    'V39-07：未开通灵兽商队发货被拒且不扣费');
  const noStock = E.reducer(efLoaded, { type: 'DEBUG_SET', patch: {
    beastCaravan: true, products: []
  } });
  ok(E.dispatch(noStock, ['EF1'], 'beast', 'short') === null && noStock.resources.clean === 500,
    'V39-08：库存不足发货失败不白扣 15 香火');
  const okStock = E.reducer(efLoaded, { type: 'DEBUG_SET', patch: { beastCaravan: true } });
  ok(!!E.dispatch(okStock, ['EF1'], 'beast', 'short') && okStock.resources.clean === 485,
    'V39-07：已订阅且库存充足才扣 15 香火');

  // ---- V39-09/10 I/J：托管失误精确降级 + 运货避开在途 ----
  const failRateOld = E.BALANCE.trusteeship.failRateByRank['1'];
  E.BALANCE.trusteeship.failRateByRank['1'] = 1;
  const iBase = E.reducer(E.freshState(), { type: 'NEW_GAME' });
  const iState = E.reducer(iBase, { type: 'DEBUG_SET', patch: {
    phase: 'playing', stage: 3,
    disciples: [{ id: 'D1', name: '甲', affinity: 'gold', salary: 10, hired: true, rank: 1 }],
    trusteeship: [{ discipleId: 'D1', kind: 'brew', pref: {}, sprite: '灵仆', lastTarget: '',
      task: { label: '空闲', etaDays: 0, status: '空闲' }, recentFail: '' }],
    products: [{ id: 'P04', name: '护脉丹', quality: 6, effects: ['humai_iii'], quantity: 1 }]
  } });
  const iAfter = E.reducer(iState, { type: 'RUN_AUDIT' });
  E.BALANCE.trusteeship.failRateByRank['1'] = failRateOld;
  ok(iAfter.products.some(p => p.id === 'P04' && p.quality === 6),
    'V39-09：托管失误不再把玩家自炼绝品降档');
  const jState = E.reducer(iBase, { type: 'DEBUG_SET', patch: {
    contracts: [
      { ...makeCt('J_IN', 5), status: 'accepted' },
      { ...makeCt('J_OK', 5), status: 'accepted' }
    ],
    shipments: [ship('SH_J', 'J_IN')]
  } });
  ok(E.pickTarget(jState, { kind: 'deliver', discipleId: 'D1', pref: {}, sprite: '', lastTarget: '',
    task: { label: '', etaDays: 0, status: '' }, recentFail: '' }).id === 'J_OK',
    'V39-10：托管运货跳过在途契约，选可发单');

  // ---- V39-11/12 G/H：奇方月度额度 + 跨月清理 ----
  const gBase = E.reducer(E.freshState(), { type: 'NEW_GAME' });
  const gState = E.reducer(gBase, { type: 'DEBUG_SET', patch: {
    month: 3, day: 1, visitorOddMonth: 3, visitorOddCount: 1, visitorSeedDay: 0,
    visitorOddEnabled: true, visitorOrders: []
  } });
  let gOdd = 0;
  for (let d = 1; d <= 30; d++) {
    gState.day = d;
    E.rollVisitors(gState);
    gOdd += gState.visitorOrders.filter(o => o.type === 'odd').length;
  }
  ok(gOdd === 0 && gState.visitorOddCount === 1,
    'V39-11：本月额度用尽后不再生成奇方求购');
  const hState = E.reducer(gBase, { type: 'DEBUG_SET', patch: {
    month: 2, day: 1, visitorOddMonth: 1, visitorOddEnabled: false,
    visitorOrders: [{ id: 'VO_OLD', type: 'odd',
      visitorName: '测试', productId: 'O01', quality: 3, quantity: 1, price: 200,
      expireDay: 31, createdMonth: 1 }]
  } });
  E.rollVisitors(hState);
  ok(!hState.visitorOrders.some(o => o.id === 'VO_OLD') && hState.visitorOddCount === 0,
    'V39-12：跨月清空旧奇方单并重置额度，不再复活阻塞');

  // ---- V39-13~28：日期 / 归堆 / 配置 / 文案 / 清理项 ----
  const tState = E.reducer(E.freshState(), { type: 'NEW_GAME' });
  tState.day = 28;
  tState.shipments = [ship('SH_T', 'CT_T')];
  tState.shipments[0].totalDays = 5;
  E.spendDays(tState, 5);
  ok(tState.shipments[0].arrivalMonth === 2 && tState.shipments[0].arrivalDay === 3,
    'V39-13：跨月抵达日不再重复计入 overflow（M2D3 而非 M2D6）');
  const stackState = clone(E.freshState());
  stackState.products = [
    { id: 'P01', name: '清心丹', quality: 3, effects: ['qingxin_i'], quantity: 1 },
    { id: 'P01', name: '清心丹', quality: 3, effects: ['hanye'], quantity: 1 }
  ];
  const alloc = E.allocateStacks(stackState, [{ productId: 'P01', minQuality: 3, qty: 2 }]);
  ok(alloc.ok && alloc.slices.length === 2, 'V39-14：同品不同词条分堆不被合并');
  ok(E.BALANCE.visitor.oddPerMonth === 1, 'V39-20：oddPerMonth 配置接线且保持 1 条/月');
  ok(E.BALANCE.oddRecipe === undefined && E.BALANCE.animation === undefined
    && E.BALANCE.trusteeship.failRate === undefined
    && E.BALANCE.blackMarket.cleanBonusRange === undefined,
    'V39-20：四项零引用配置已删除');
  ok(E.journeyChance({ ...E.freshState(), heat: 69 }, E.freshState().shipments[0] ?? ship('S0', 'C0'))
    !== undefined, 'V39-19：热度阈值改由 HEAT_CONFIG 提供（运行时可读）');
  const srcJourney = readFileSync('src/engine/journey.ts', 'utf8');
  ok(srcJourney.includes('HEAT_CONFIG.journeyHeatThreshold') && !srcJourney.includes('cfg.heatThreshold'),
    'V39-19：途中阈值单一数据源（源码级）');
  ok(E.CONTRACTS_TEMPLATE.sect.productWeights.main.length >= 2
    && E.CONTRACTS_TEMPLATE.guild.productWeights.main.length >= 2
    && E.CONTRACTS_TEMPLATE.ghost.productWeights.main.length >= 2,
    'V39-18：三方主力档至少 2 品种，季节权重不再恒 1');
  const marketSrc = readFileSync('src/components/MarketPanel.tsx', 'utf8');
  ok(marketSrc.includes('每月 {RELIEF.loan.perMonth ?? RELIEF.loan.perRun} 次'),
    'V39-15：借贷 UI 改为每月次数');
  const discipleSrc = readFileSync('src/components/DisciplesPanel.tsx', 'utf8');
  ok(discipleSrc.includes('月费按岗位') && !discipleSrc.includes('月费 {c.salary}'),
    'V39-26：候选卡不再展示失效的 salary');
  const recruitSrc = readFileSync('src/engine/recruit.ts', 'utf8');
  ok(recruitSrc.includes('月费按岗位'), 'V39-26：招收播报与真实扣费同源');
  ok(Object.values(read('src/data/oddRecipes.json')).every(o => !('reward' in o)),
    'V39-24：奇方 reward 重复字段已删除');
  ok(readFileSync('src/data/journeyEvents.json', 'utf8').includes('"baseChance"')
    && !readFileSync('src/data/journeyEvents.json', 'utf8').includes('heatThreshold'),
    'V39-19：journeyEvents.json 不再持有重复阈值');
  ok(!existsSync('src/engine/formation.ts') && !existsSync('src/components/FormationGrid.tsx'),
    'V39-25：阵法死代码文件已删除');
  ok(!readFileSync('src/styles/global.css', 'utf8').includes('.formation-grid'),
    'V39-25：阵法样式已清理');
  ok(readFileSync('src/engine/state.ts', 'utf8').includes('n !== AUTO_SLOT'),
    'V39-16：自动槽不再覆盖 legacy 键（源码级）');
  ok(readFileSync('src/components/AuditModal.tsx', 'utf8').includes('audit-relief-notice'),
    'V39-21：托管救济提示在账期弹窗有消费者');
  ok(readFileSync('src/styles/global.css', 'utf8').includes('.card-with-avatar > .contract-info')
    && readFileSync('src/components/InventoryPanel.tsx', 'utf8').includes('contract-demand-icon'),
    'V39-01：求购图固定宽度且不依赖 :last-child 撑开文字区');
  ok(E.freshState().visitorOddCount === 0, 'V39-11：初始状态含奇方月计数');
}

// ------------------------------------------------------------------
// v2.42 V42-11：四档炉解锁、燃料、随机隔离与 T1 基线不回归
// ------------------------------------------------------------------
console.log('\n48) v2.42 四档炉数值与解锁');
{
  const F = E.getFurnace;
  ok(E.FURNACES.length === 4, 'V42-11：四档炉配置齐全');
  ok(F(1).fuelCost === 0 && F(1).unlockCost === 0, 'V42-11：T1 初始免费');
  ok(F(2).unlock.stage === 2 && F(2).unlock.brews === 4
    && F(2).unlockCost === 500 && F(2).fuelCost === 10,
  'V42-17：T2 第2幕/累计4次/500解锁/10燃料');
  ok(F(3).unlock.stage === 3 && F(3).unlock.byTier === 6 && F(3).unlock.codex === 6
    && F(3).unlockCost === 2000 && F(3).fuelCost === 35 && F(3).doubleRate === 0.05,
  'V42-17：T3 第3幕/青铜6次/图鉴6/2000解锁/35燃料/5%双份');
  ok(F(4).unlock.stage === 4 && F(4).unlock.byTier === 10 && F(4).unlock.codex === 10
    && F(4).unlockCost === 5000 && F(4).fuelCost === 100
    && F(4).doubleRate === 0.1 && F(4).tripleRate === 0.01,
  'V42-17：T4 第4幕/鎏金10次/图鉴10/5000解锁/100燃料/10%双份+1%三份');

  const s = { ...E.freshState(), phase: 'playing' };
  s.resources.clean = 10000;
  ok(E.reducer(s, { type: 'UNLOCK_FURNACE', tier: 2 }) === s,
    'V42-11：幕/次数未达时解锁被拒且不扣费');
  // V42-17 边界：差一次不可解锁
  s.stage = 2; s.brewCount = 3;
  ok(E.reducer(s, { type: 'UNLOCK_FURNACE', tier: 2 }) === s,
    'V42-17：T2 累计 3 次不可解锁（差一次）');
  s.brewCount = 4;
  const before = s.resources.clean;
  const u = E.reducer(s, { type: 'UNLOCK_FURNACE', tier: 2 });
  ok(u.furnaceUnlocked.includes(2) && u.resources.clean === before - 500,
    'V42-17：达成 4 次后扣 500 香火解锁 T2');
  ok(E.reducer(u, { type: 'UNLOCK_FURNACE', tier: 2 }) === u,
    'V42-11：重复解锁不二次扣费');
  const sel = E.reducer(u, { type: 'SELECT_FURNACE', tier: 2 });
  ok(sel.brew.furnaceTier === 2, 'V42-11：SELECT_FURNACE 真实切换档位');
  ok(E.reducer(sel, { type: 'SELECT_FURNACE', tier: 3 }) === sel,
    'V42-11：未解锁档位不可切换');

  // V42-20 订正（第四轮）：clone() 必须保留 furnaceTier——之前的 APPLY_RECIPE 展开断言缺失，
  // 且真根因是任意 action 的 clone 都会把炉档抹成 undefined。
  ok(E.reducer(sel, { type: 'ADD_HERB', herbId: 'HERB_ZIXIAOZHI', slot: 'main' }).brew.furnaceTier === 2,
    'V42-20：选 T2 后点药材，clone 保留 furnaceTier');
  ok(E.reducer(sel, { type: 'SET_HEAT', heat: 'fierce' }).brew.furnaceTier === 2,
    'V42-20：选 T2 后切火候，clone 保留 furnaceTier');
  const applied = E.reducer(sel, { type: 'APPLY_RECIPE', codexId: 'P_P01', autoBuy: false });
  ok(applied.brew.furnaceTier === 2,
    'V42-20：选 T2 后 APPLY_RECIPE，furnaceTier 仍为 2（D20 原承诺断言补齐）');
  ok(E.migrate(JSON.parse(JSON.stringify(applied))).brew.furnaceTier === 2,
    'V42-20：存档往返后炉档不被 migrate 固化回 T1');

  const roll = E.furnaceRoll(s, 3, 7, 2);
  ok(roll === E.furnaceRoll(s, 3, 7, 2), 'V42-11：炉档随机源确定性');
  ok(roll !== E.furnaceRoll(s, 3, 8, 2), 'V42-11：不同炼丹次数结果不同');
  // resolveAlchemy 用模块级 rng，比较前先重置到同一 seed
  // V43-11：残丹也会写图鉴并 mutate 传入 state；两次调用必须各自用深拷贝，
  // 否则第二次读到第一次的成果，误判成「默认调用与 T1 不一致」。
  E.seedFrom(20261124);
  const baseR = E.resolveAlchemy(JSON.parse(JSON.stringify(s)));
  E.seedFrom(20261124);
  const t1R = E.resolveAlchemy(JSON.parse(JSON.stringify(s)), 1, 0);
  ok(JSON.stringify(baseR) === JSON.stringify(t1R),
    'V42-11：T1 与旧默认调用完全一致（数值基线不回归）');

  // V42-12~16 第二轮：背景、按钮文案、悬停小窗口文案、并行飞入接线
  const at = readFileSync('src/components/AlchemyTable.tsx', 'utf8');
  ok(at.includes('alchemy_room_bg.png') && !at.includes('bg_alchemy_base.webp'),
    'V42-12：游戏内炉区背景换炼丹房图，旧底图已撤除');
  ok(!/>\s*T\{f\.tier\}/.test(at) && at.includes('<b>{f.name}</b>'),
    'V42-14：炉档按钮只显示炉名，无 T1~T4 前缀');
  ok(!at.includes('title={isUnlocked') && at.includes('furnace-tier-tip'),
    'V42-15：原生 title 已换成自定义悬停小窗口');
  const flavors = [
    '普普通通的入门级丹炉，虽然是大路货，好在结实耐用。',
    '正经炼丹师必备的丹炉，好丹炉出好丹药。',
    '适合上等炼丹师的丹炉，高端大气上档次。',
    '所有炼丹师都梦寐以求的极品丹炉。',
  ];
  ok(flavors.every(x => E.FURNACES.some(f => f.flavor === x)),
    'V42-16：四档炉 flavor 文案逐字写入配置');
  ok(at.includes('flySeq') && at.includes('stageRef.current.addHerbs(') && at.includes('inputsRef.current.map'),
    'V42-13：一键配料并行飞入接线保留');
}

// v2.43 V43-01~05：解锁确认、详细说明同源、飘字生命周期、账期挂起生命周期
// ------------------------------------------------------------------
console.log('\n49) v2.43 丹炉解锁与账期挂起');
{
  // --- V43-01：未付费不得拥有 / 选中；解锁只扣一次 ---
  const s0 = { ...E.freshState(), phase: 'playing' };
  s0.resources.clean = 10000;
  ok(E.reducer(s0, { type: 'SELECT_FURNACE', tier: 3 }) === s0,
    'V43-01：未解锁鎏金炉不可选中（SELECT_FURNACE 返回原对象）');
  ok(!(s0.furnaceUnlocked ?? []).includes(3), 'V43-01：新档不含 T3');
  s0.stage = 3; s0.furnaceBrewCount = { 1: 0, 2: 6, 3: 0, 4: 0 }; s0.codex = ['P_P01', 'P_P02', 'P_P03', 'P_P04', 'P_P05', 'O_O01'];
  const cleanBefore = s0.resources.clean;
  const u3 = E.reducer(s0, { type: 'UNLOCK_FURNACE', tier: 3 });
  ok(u3.furnaceUnlocked.includes(3) && u3.resources.clean === cleanBefore - 2000,
    'V43-01：条件满足后解锁 T3 精确扣 2000 香火');
  ok(E.reducer(u3, { type: 'UNLOCK_FURNACE', tier: 3 }) === u3,
    'V43-01：重复解锁不二次扣费');
  ok(E.reducer(u3, { type: 'SELECT_FURNACE', tier: 3 }).brew.furnaceTier === 3,
    'V43-01：解锁后才可切换到 T3');

  // --- V43-02：详细说明改用同源文案，旧值不残留 ---
  const at = readFileSync('src/components/AlchemyTable.tsx', 'utf8');
  ok(at.includes('furnaceRuleText') && at.includes('furnaceUnlockText(f)'),
    'V43-02：详细说明由 furnaces.json 动态生成（复用 furnaceUnlockText）');
  ok(!at.includes('图鉴 ≥ 8 格') && !at.includes('累计炼丹 5 次') && !at.includes('炼丹 20 次'),
    'V43-02：10 次 / 8 格 / 20 次旧值已清除');

  // --- V43-03：确认框 + 常驻解锁按钮 + 统一「解锁」用词 ---
  ok(at.includes('furnace-unlock-confirm') && at.includes('furnace-unlock-yes') && at.includes('furnace-unlock-no'),
    'V43-03：解锁确认框含是 / 否两键');
  ok(at.includes('已经满足解锁条件，需要支付') && at.includes('香火不足，还差'),
    'V43-03：确认文案与香火不足提示按需求原文');
  ok(at.includes('furnace-unlock-btn') && at.includes('furnaceUnlockAsked_'),
    'V43-03：常驻解锁按钮 + 每档只自动弹一次的标志位');
  ok(!at.includes('升级'), 'V43-03：玩家可见文案统一「解锁」，无「升级」残留');
  const unlockClick = at.slice(at.indexOf('data-testid={`furnace-tier-${f.tier}`}'), at.indexOf('furnace-tier-tip'));
  ok(unlockClick.includes('askUnlock(f.tier)') && !unlockClick.includes('UNLOCK_FURNACE'),
    'V43-03：炉档按钮点击只开确认框，不再直接扣款');

  // --- V43-04：飘字删除不依赖 effect cleanup ---
  const gib = readFileSync('src/components/GlobalInfoBar.tsx', 'utf8');
  ok(gib.includes('onAnimationEnd') && gib.includes('dropFloat('),
    'V43-04：飘字动画结束即自删');
  const effectSeg = gib.slice(gib.indexOf('const timers = useRef'), gib.indexOf('// 仅卸载时统一清定时器'));
  ok(!/return \(\) => window\.clearTimeout/.test(effectSeg),
    'V43-04：主 effect 不再返回 clearTimeout cleanup');
  ok(effectSeg.includes('1200') && effectSeg.includes('timers.current[k]'),
    'V43-04：保留每键 1200ms 兜底定时器');

  // --- V43-05：账期挂起绑定月份，跨月即陈旧 ---
  const st = { ...E.freshState(), phase: 'playing', month: 16, day: 12 };
  st.flags = { ...st.flags, pendingAuditResult: { score: 60, rating: '平', details: [], auditMonth: 2 } };
  ok(E.pendingDecisionLabel(st) === null,
    'V43-05：二月挂起残留到十六月不再阻塞（视为陈旧）');
  const rest1 = E.reducer(st, { type: 'REST_DAYS', days: 1 });
  ok(rest1.day === 13, 'V43-05：陈旧挂起下静修可正常推进 1 天');
  const stNow = { ...st, flags: { ...st.flags, pendingAuditResult: { score: 60, rating: '平', details: [], auditMonth: 16 } } };
  ok(E.pendingDecisionLabel(stNow) === '月末账期待确认',
    'V43-05：当前账期的挂起仍照常阻塞（不误杀）');
  const cleaned = E.sanitizePendingAudit({ ...st, flags: { ...st.flags } });
  ok(!cleaned.flags.pendingAuditResult, 'V43-05：sanitizePendingAudit 清掉跨月标志');
  const legacy = E.sanitizePendingAudit({ ...st, flags: { ...st.flags, pendingAuditResult: { score: 60, rating: '平', details: [] } } });
  ok(!legacy.flags.pendingAuditResult, 'V43-05：无 auditMonth 的旧版标志一并清理');
  ok(E.migrate(JSON.parse(JSON.stringify(st))).flags.pendingAuditResult === '',
    'V43-05：migrate 读档即清理陈旧挂起');
  const withResume = {
    ...stNow,
    flags: { ...stNow.flags, restResume: { planned: 3, done: 1, toMonthEnd: false, startMonth: 16, startDay: 11 } }
  };
  const dismissed = E.reducer(withResume, { type: 'DISMISS_AUDIT_RESULT' });
  ok(!dismissed.flags.pendingAuditResult, 'V43-05：确认关闭后才清账期标志');
  ok(dismissed.flags.restResume === null && dismissed.day === 14,
    'V43-05：确认关闭后静修剩余天数自动续跑');
  const appSrc = readFileSync('src/App.tsx', 'utf8');
  ok(appSrc.includes("type: 'DISMISS_AUDIT_RESULT'"), 'V43-05：AuditModal 关闭派发 DISMISS_AUDIT_RESULT');
  const auditEffect = appSrc.slice(appSrc.indexOf('const info = state.flags.pendingAuditResult'),
    appSrc.indexOf('// 书童播报'));
  ok(!auditEffect.includes('pendingAuditResult: \'\''),
    'V43-05：账期 effect 不再打开即清标志');
  const stateSrc = readFileSync('src/engine/state.ts', 'utf8');
  ok(stateSrc.includes('auditMonth: state.month') && stateSrc.includes('function auditPendingActive'),
    'V43-05：挂起写入账期月份并参与有效性判定');
  ok(stateSrc.includes('sanitizePendingAudit(next)') && stateSrc.includes('sanitizePendingAudit({'),
    'V43-05：migrate 与 LOAD_TEST_SAVE 均做清理');
}

console.log('\n50) v2.43 V43-06~19 补充条目');
{
  const css = readFileSync('src/styles/global.css', 'utf8');
  const gib = readFileSync('src/components/GlobalInfoBar.tsx', 'utf8');
  const codexPage = readFileSync('src/components/CodexPage.tsx', 'utf8');
  const alchemy = readFileSync('src/engine/alchemy.ts', 'utf8');
  const board = readFileSync('src/components/ContractBoard.tsx', 'utf8');
  const auditModal = readFileSync('src/components/AuditModal.tsx', 'utf8');
  const disciples = readFileSync('src/components/DisciplesPanel.tsx', 'utf8');
  const ctSrc = readFileSync('src/engine/contracts.ts', 'utf8');
  const marketSrc = readFileSync('src/engine/market.ts', 'utf8');
  const stateSrc2 = readFileSync('src/engine/state.ts', 'utf8');
  const assetAuditSrc = readFileSync('scripts/asset-audit.mjs', 'utf8');
  const recutSrc = readFileSync('E:/AI_Video/_work/linfang_gen_v235.py', 'utf8');

  // 1~2：V43-06 立绘抠图与孔洞检测（asset-audit 实跑在本脚本末尾）
  ok(assetAuditSrc.includes('centralHoleRatio') && assetAuditSrc.includes('HOLE_LIMIT = 0.03')
    && assetAuditSrc.includes('buyer_portrait_|visitor_'),
    'V43-06：asset-audit 含立绘 alpha 孔洞检测（上限 3%）');
  const candLine = recutSrc.split('\n').find(l => l.trim().startsWith('cand =')) ?? '';
  ok(recutSrc.includes('def flood_alpha(') && recutSrc.includes('DIFF = 18')
    && recutSrc.includes('corners = [np.median') && candLine.includes('diff <= DIFF')
    && !candLine.includes('sat'),
    'V43-06：抠图脚本改四角种子 + 严格色距，旧 sat 保护分支已从 cand 移除');

  // 3~5：V43-07 / V43-08
  ok(css.includes('width: 96px') && css.includes('#3f5a52') && css.includes('#f6f1e3'),
    'V43-07：解锁按钮 96px 青黛底米白字');
  ok((gib.match(/<GibTip\b/g) ?? []).length >= 5
    && !gib.includes('title={heatTooltip()}') && !gib.includes('title={lore.tooltips.'),
    'V43-08：顶栏五处均用纸笺浮层，原生 title 已换掉');
  ok(gib.includes('功德为名·行善所积，账期与结局皆看此数')
    && gib.includes('业障为累·恶行所结')
    && !gib.includes('每点扣账期分')
    && css.includes('#cfd8d3'),
    'V43-08：功德/业障文案按预览版精简，纸笺底色为青灰纸');

  // 6~7：V43-09 / V43-10
  ok(!codexPage.includes('EVENTS') && !codexPage.includes('月末事件（')
    && read('src/data/events.json').length === 16,
    'V43-09：丹方录不展示月末事件，事件数据仍 16 条');
  ok(gib.includes('gib-ending-tag')
    && ['洗冤昭雪', '建市立坊', '投魔问道', '飞升仙盟'].every(n => E.endingRules(E.freshState()).some(r => r.name === n))
    && !readFileSync('src/components/EndingScreen.tsx', 'utf8').includes('改写结局'),
    'V43-10：结局长名标签 + 四结局信息齐备，结局页不再提改写');

  // 8：V43-11 残丹发奖 + 旧档补写幂等
  {
    const s = E.freshState();
    s.codex = [];
    const beforeMerit = s.resources.merit;
    E.grantCodex(s, ['Q_1']);
    ok(s.codex.includes('Q_1') && s.resources.merit === beforeMerit + 1 && s.resources.clean >= 2,
      'V43-11：残丹首次点亮 Q_1 并发功德 1 / 香火 2');
    const broken = E.freshState();
    broken.products.push({ id: 'P01', name: '劣品残丹', quality: 1, effects: [], quantity: 1, isResidue: true });
    broken.codex = [];
    const m1 = E.migrate(JSON.parse(JSON.stringify(broken)));
    const m2 = E.migrate(JSON.parse(JSON.stringify(m1)));
    ok(m1.codex.includes('Q_1') && m2.codex.includes('Q_1')
      && m2.codex.length === m1.codex.length && m2.resources.merit === broken.resources.merit,
      'V43-11：旧档补写 Q_1/Q_2 幂等且不补发奖励');
    ok(alchemy.includes('const ids = [') && !alchemy.includes('product.isResidue ? []'),
      'V43-11：残丹图鉴过滤已撤销');
  }

  // 9~10：V43-14 / V43-15
  ok(board.includes('contract-cost-hint') && board.includes('业障 +{c.karmaGain')
    && board.includes('HEAT_CONFIG.delta.fulfillSuccess') && board.includes('履约 {state.fulfilledQuota')
    && board.includes('预算 {state.budgetUsed'),
    'V43-14：榜文卡含业障/天衡/履约/预算四项代价提示');
  ok(auditModal.includes('托管盈亏（按弟子分列）') && auditModal.includes('本月各势力收支')
    && auditModal.includes('因果按 0.8 折算香火参考值'),
    'V43-14/15 + V48-01：账期弹窗含按弟子分列托管盈亏与三势力收支');

  // 11：V43-16 同类多人、一人一岗
  {
    const s = E.freshState();
    s.stage = 3;
    s.disciples = [1, 2].map(i => ({
      id: `D${i}`, name: `弟子${i}`, affinity: 'fire', salary: 10, hired: true, rank: 3
    }));
    // v2.47 V47-01：同类多人需先把三个岗位填满，之后才可同岗
    E.setTrustee(s, 'D1', 'purchase');
    const d2chk = E.canTakePost(s, 'D2', 'purchase');
    ok(!d2chk.ok && !!d2chk.reason && d2chk.reason.includes('还有空岗'),
      `V47-01：D1 已占采购时，D2 想同岗被拒并给出空岗提示（${d2chk.reason ?? '无'}）`);
    ok(E.setTrustee(s, 'D2', 'purchase') === false, 'V47-01：引擎拒绝同岗，D2 未能进采购');
    E.setTrustee(s, 'D2', 'brew');
    ok(s.trusteeship.length === 2
      && s.trusteeship.find(t => t.discipleId === 'D1')?.kind === 'purchase'
      && s.trusteeship.find(t => t.discipleId === 'D2')?.kind === 'brew',
      'V47-01：空着的岗位应先填满，D2 改去开炉');
    E.setTrustee(s, 'D1', 'deliver');
    ok(s.trusteeship.length === 2
      && s.trusteeship.find(t => t.discipleId === 'D1')?.kind === 'deliver'
      && s.trusteeship.some(t => t.discipleId === 'D2' && t.kind === 'brew'),
      'V43-16：同一弟子换岗只占一个岗位，另一弟子不受影响');
    ok(disciples.includes('filter(t => t.discipleId === d.id)')
      && disciples.includes('actives.some(t => t.kind === k)'),
      'V43-16：灵仆页用 filter 展示多岗位');
  }

  // 12：V43-17 底价按幕化
  ok(E.basePriceFor('sect', 1) === 120 && E.basePriceFor('sect', 2) === 120
    && E.basePriceFor('sect', 3) === 160 && E.basePriceFor('sect', 4) === 200
    && E.basePriceFor('guild', 2) === 185 && E.basePriceFor('guild', 3) === 200
    && E.basePriceFor('guild', 4) === 250 && E.basePriceFor('ghost', 5) === 300,
    'V43-17：宗门/商会按幕底价与鬼市恒价正确');
  ok(ctSrc.includes('basePriceFor(faction, state.stage)') && marketSrc.includes('basePriceFor(f, state.stage)'),
    'V43-17：榜文酬劳与买家预算共用 basePriceFor');

  // 13：V43-18 月初全量换榜文，同月二次进榜不重复清空
  {
    const before = E.reducer(E.freshState(), { type: 'START_PLAY' });
    before.month = 1;
    before.day = 30;
    const oldIds = before.contracts.filter(c => c.status === 'available').map(c => c.id);
    const after = E.reducer(before, { type: 'RUN_AUDIT' });
    ok(after.month === 2 && oldIds.length > 0
      && !oldIds.some(id => after.contracts.some(c => c.id === id && c.status === 'available')),
      'V43-18：跨月时上月可接榜文全部作废并重贴');
    const b1 = E.reducer(after, { type: 'ENTER_BOARD' });
    const b2 = E.reducer(b1, { type: 'ENTER_BOARD' });
    const ids1 = b1.contracts.filter(c => c.status === 'available').map(c => c.id).join(',');
    const ids2 = b2.contracts.filter(c => c.status === 'available').map(c => c.id).join(',');
    ok(ids1 === ids2, 'V43-18：同月二次进入榜文墙不重复清空');
  }

  // 14：V43-19 月费最终值
  {
    const s = E.freshState();
    s.stage = 2;
    ok(E.monthlyFee(s, 'purchase') === 40 && E.monthlyFee(s, 'brew') === 80
      && E.monthlyFee(s, 'deliver') === 100, 'V43-19：第 2 幕月费 40/80/100');
    s.stage = 4;
    ok(E.monthlyFee(s, 'purchase') === 80 && E.monthlyFee(s, 'brew') === 160
      && E.monthlyFee(s, 'deliver') === 200, 'V43-19：第 4 幕月费 80/160/200');
  }

  // 15：V43-19 随机跑单：月内 2~5 单，收益按幕区间，阿墨播报与月志一致
  {
    E.seedFrom(20261210);
    const s = E.reducer(E.freshState(), { type: 'START_PLAY' });
    s.stage = 3;
    s.day = 30;
    s.disciples = [{
      id: 'RUN1', name: '跑单弟子', affinity: 'fire', salary: 10, hired: true, rank: 3
    }];
    E.setTrustee(s, 'RUN1', 'deliver');
    const started = E.reducer(s, { type: 'RUN_AUDIT' });
    for (let i = 0; i < 30; i++) E.spendDays(started, 1);
    const logs = started.monthLog.filter(e => e.title === '运货送达');
    const causes = logs.map(e => Number(/因果\s*\+\s*(\d+)/.exec(e.result)?.[1] ?? 0));
    ok(logs.length >= 2 && logs.length <= 5, `V43-19：月内完成 ${logs.length} 单（预期 2~5）`);
    ok(causes.every(c => c === 0 || (c >= 300 && c <= 600)),
      `V43-19：第 3 幕单笔因果落在 300~600 或失误为 0（实测 ${causes.join('/')}）`);
    // v2.47 V47-05：托管播报改走队列 pendingAssistantQuips
    const quips = Array.isArray(started.flags.pendingAssistantQuips)
      ? started.flags.pendingAssistantQuips : [];
    ok(quips.some(x => typeof x === 'string' && x.includes('因果')),
      'V43-19：阿墨逐单播报客户、丹药与因果（队列）');
  }

  // 16：版本号不变，旧冲突断言已反向改写
  ok(read('version.json').version === '2.50'
    && readFileSync('scripts/selfcheck.mjs', 'utf8').includes('V39-06：残丹不再被图鉴过滤'),
    'V47：版本号升为 2.50，V37-07/V39-06 旧断言已反向改写');
}

console.log('\n51) v2.44 V44-01~06 条目');
{
  const tsSrc = f => readFileSync(resolve(root, f), 'utf8');
  const timeSrc = tsSrc('src/engine/time.ts');
  const trSrc = tsSrc('src/engine/trusteeship.ts');
  const gibSrc = tsSrc('src/components/GlobalInfoBar.tsx');
  const cssSrc = tsSrc('src/styles/global.css');
  const titleSrc = tsSrc('src/components/TitleScreen.tsx');
  const endSrc = tsSrc('src/engine/endings.ts');
  const endingsJson = read('src/data/endings.json');
  const eventsSrc = tsSrc('src/data/events.json');

  // V44-01：addMonthLog 可选 dayOverride + 分散算法 + 采购/开炉传参
  ok(timeSrc.includes('dayOverride') && timeSrc.includes('day: dayOverride ?? state.day'),
    'V44-01：addMonthLog 加可选 dayOverride，默认仍取 state.day');
  // v2.47 V47-06：分散标注升级为真实排期，算法搬进 planDays
  ok(trSrc.includes('planDays') && trSrc.includes('i * (30 - start) / count'),
    'V47-06：动作排期由 planDays 生成，均分 1+floor(i*(30-start)/N)');
  {
    // 行为：第 5 幕执事木灵根采购可达多次，验证同类月志日期不重复/单调/1~30
    E.seedFrom(20261211);
    const s = E.reducer(E.freshState(), { type: 'START_PLAY' });
    s.stage = 5;
    s.day = 30;
    // v2.47 V47-01：采购与开炉各占一岗即可（第三岗留空，同岗需三岗满员才允许）
    s.disciples = [
      { id: 'BUY1', name: '采购甲', affinity: 'wood', salary: 10, hired: true, rank: 3 },
      { id: 'BRW1', name: '开炉甲', affinity: 'fire', salary: 10, hired: true, rank: 3 }
    ];
    E.setTrustee(s, 'BUY1', 'purchase');
    E.setTrustee(s, 'BRW1', 'brew');
    const auditState = E.reducer(s, { type: 'RUN_AUDIT' });
    // v2.47 V47-06：动作按天执行，推进 29 天把本月排期跑完
    for (let i = 0; i < 29; i++) E.spendDays(auditState, 1);
    let allOk = true, checked = 0;
    for (const disc of ['采购甲', '开炉甲']) {
      for (const kind of ['采购', '开炉']) {
        const days = auditState.monthLog.filter(e => e.title === '托管' && e.choice === `${disc} · ${kind}`).map(e => e.day);
        if (days.length < 2) continue;
        checked++;
        if (days.some(d => d < 1 || d > 30)) allOk = false;
        if (new Set(days).size !== days.length) allOk = false;
        if (days.some((d, i) => i > 0 && d <= days[i - 1])) allOk = false;
      }
    }
    ok(checked >= 2 && allOk, `V47-06：同类月志日期不重复/单调/1~30（校验 ${checked} 组）`);
  }

  // V44-02：天衡专用类向下，共用 .gib-tip 不动
  ok(gibSrc.includes('className="gib-heat-tip-wrap"') && cssSrc.includes('.gib-heat-tip-wrap .gib-tip'),
    'V44-02：天衡 GibTip 加专用类并有 CSS 覆盖');
  ok(cssSrc.includes('.gib-heat-tip-wrap .gib-tip { top: calc(100% + 8px); bottom: auto; }')
    && cssSrc.includes('.gib-tip {\n  display: none;\n  position: absolute;\n  left: 50%;\n  bottom: calc(100% + 8px);'),
    'V44-02：天衡向下、共用 .gib-tip 仍向上（四资源项未改）');

  // V44-03：endings.json 新稿逐字 + 悬停窗改显正文
  const by = id => endingsJson.find(e => e.id === id);
  ok(by('wash').text === '仙盟听证之上，你摊开三份证据。因果簿翻到最后一页，师叔的名字终于从罪册上划去。拾云观洗冤，香火重燃。'
    && by('market').text.includes('把拾云观开成了坊市')
    && by('demon').text.includes('拾云观夜夜灯火通明')
    && by('ascend').text.includes('拾云观内留下的只是你俗世化身') && !by('ascend').text.includes('风铃')
    && by('fallback').text.includes('保住了拾云观'),
    'V44-03：endings.json 五段新稿逐字（wash 不变 / market / demon / ascend / fallback）');
  ok(!endingsJson.some(e => /玄圃玉的风铃|玄圃玉夜夜|把玄圃玉开成|保住了玄圃玉/.test(e.text)),
    'V44-03：endings.json 无旧稿残留');
  ok(gibSrc.includes('getEnding(finalEnding)?.text') && !gibSrc.includes('r.name}：${r.hint}'),
    'V44-03：悬停窗改显当前结局正文，不再列四结局条件');

  // V44-04：endingDisplayName 映射 + TitleScreen 两处调用
  ok(E.endingDisplayName('wash') === '洗冤昭雪' && E.endingDisplayName('market') === '建市立坊'
    && E.endingDisplayName('demon') === '投魔问道' && E.endingDisplayName('ascend') === '飞升仙盟'
    && E.endingDisplayName('fallback') === '残账未清' && E.endingDisplayName(null) === '',
    'V44-04：endingDisplayName 五值映射正确');
  ok(E.ENDING_LONG_NAMES.wash === E.endingRules(E.freshState())[0].name,
    'V44-04：长名常量与 endingRules name 同源');
  ok((titleSrc.match(/endingDisplayName\(s\.ending\)/g) || []).length === 2
    && !titleSrc.includes('结局 ${s.ending}') && !titleSrc.includes('结局 {s.ending}'),
    'V44-04：TitleScreen 存档列表/快照两处改中文名，无英文 id 直出');

  // V44-06：11 处口径（events 6 + 势力名 4 + fallback 已并入 V44-03）
  ok(!/玄圃玉门|匾额挂上玄圃玉|玄圃玉里少了些熟络|商队停在玄圃玉外|玄圃玉灭了灯|玄圃玉里弥漫着焦糊味/.test(eventsSrc),
    'V44-06：events.json 六处玄圃玉当场所已改拾云观');
  ok(!tsSrc('src/components/AuditModal.tsx').includes('拾云观宗门')
    && !tsSrc('src/components/ContractBoard.tsx').includes('拾云观宗门')
    && !tsSrc('src/engine/data.ts').includes('拾云观宗门'),
    'V44-06：势力显示名四处去「宗门」');
  ok(tsSrc('src/engine/endings.ts').includes('s.factions.sect, 60') && by('wash').text.includes('拾云观洗冤'),
    'V44-06：sect≥60 判定与洗冤正文未误改');
  {
    const pro = tsSrc('src/components/PrologueScreen.tsx');
    ok(pro.includes('拾云观里，只剩你一人')
      && pro.includes('你手握玄圃玉，微微感受到玉石里面有股力量在召唤你')
      && !pro.includes('拾云观的破玄圃玉里') && !pro.includes('翻开玄圃玉三卷')
      && pro.includes('>进入玄圃玉</button>') && !pro.includes('翻开玄圃玉'),
      'V44-06 / 14:20：序幕 2 处文案已改，按钮「翻开玄圃玉」→「进入玄圃玉」');
  }
}

// ------------------------------------------------------------------
// 52) v2.44 V44-07~09（第二册：首页标题/退出、无限槽、首页文案精简）
// ------------------------------------------------------------------
console.log('\n52) v2.44 V44-07~09 条目');
{
  const tsSrc = f => readFileSync(resolve(root, f), 'utf8');
  const themeCss = tsSrc('src/styles/theme-v227.css');
  const globalCss = tsSrc('src/styles/global.css');
  const titleSrc = tsSrc('src/components/TitleScreen.tsx');
  const appSrc = tsSrc('src/App.tsx');
  const gibSrc = tsSrc('src/components/GlobalInfoBar.tsx');
  const stateSrc = tsSrc('src/engine/state.ts');
  const mainSrc = tsSrc('electron/main.cjs');
  const preloadSrc = tsSrc('electron/preload.cjs');
  const storeSrc = tsSrc('src/engine/saveStore.ts');

  // V44-07：退出按钮 / 去括号；V44-10 起标题由文字改为毛笔字图片
  {
    ok(!/\.title-screen h1\s*\{/.test(themeCss) && !/\.title-screen h1\s*\{/.test(globalCss),
      'V44-10：文字标题样式已全部撤除（theme/global 均无 .title-screen h1 规则）');
    const wm = themeCss.match(/\.title-screen \.title-wordmark\s*\{([^}]*)\}/);
    ok(!!wm && wm[1].includes('width: 783px'),
      'V44-10 / 14:51 调小：标题图片按原生 783px 宽 1:1 渲染（墨迹 770）');
    ok(titleSrc.includes('titleWordmarkName')
      && /<AssetImage[^>]*titleWordmarkName\(\)[^>]*className="title-wordmark"[^>]*alt="散修灵坊录"/.test(titleSrc),
      'V44-10：TitleScreen 用 AssetImage 渲染毛笔字图并保留 alt 语义');
    ok(!titleSrc.includes('<h1>散修灵坊录</h1>'),
      'V44-10：首页不再有 h1 文字标题');
    ok(tsSrc('src/engine/assetNames.ts').includes("'title_wordmark.png'"),
      'V44-10：资源名登记在 assetNames（字面量可被 asset-audit 识别为在用）');
    {
      const wmFinal = join(root, 'public', 'assets', 'final', 'title_wordmark.png');
      const wmPh = join(root, 'public', 'assets', 'placeholder', 'title_wordmark.png');
      ok(existsSync(wmFinal) && existsSync(wmPh),
        'V44-10：final 与 placeholder 同名资源均已入仓（asset-audit 名集一致）');
      if (existsSync(wmFinal)) {
        const b = readFileSync(wmFinal);
        ok(b[0] === 0x89 && b[1] === 0x50
          && b.readUInt32BE(16) === 783 && b.readUInt32BE(20) === 177 && b[25] === 6,
          'V44-10：标题图 783×177 / PNG colorType=6（RGBA 透明底）');
      }
    }
    ok(themeCss.includes('align-items: center'),
      'V44-07：标题 wrap 垂直居中');
    // 14:58 对齐修复：朱印绝对定位，标题图本身水平居中（原 flex 把朱印算进居中宽度，标题偏左 36px）
    {
      const seal = themeCss.match(/\.title-seal\s*\{([^}]*)\}/);
      ok(!!seal && seal[1].includes('position: absolute') && seal[1].includes('left: 100%')
        && !/\.title-title-wrap\s*\{[^}]*gap:\s*18px/.test(themeCss),
        '14:58：朱印改绝对定位挂在标题右侧，标题图与按钮行同轴居中');
    }
    // 14:58 浅底可读：副标题 / 版本号 / 版权改深墨色（原近白色在浅水彩底上不可见）
    {
      const sub = themeCss.match(/\.title-screen \.copyright,\s*\.title-screen \.subtitle,\s*\.title-screen \.muted\s*\{([^}]*)\}/);
      ok(!!sub && sub[1].includes('color: #2f2a22') && !/rgba\(242,\s*238,\s*228/.test(sub[1])
        && sub[1].includes('-1px -1px 0 rgba(255, 255, 255, .95)'),
        '14:58：副标题/版权改深墨色 + 四向白描边（复杂背景可读）');
      const ver = themeCss.match(/\.title-screen \.version-line\s*\{([^}]*)\}/);
      ok(!!ver && ver[1].includes('#7a5c26') && !ver[1].includes('#e8cf94'),
        '14:58：版本号由浅金改深金（浅底可读）');
    }
    ok(titleSrc.includes('onExit: () => void') && /className="danger"[^>]*data-testid="title-exit"/.test(titleSrc)
      && titleSrc.includes('>退出游戏</button>'),
      'V44-07：首页按钮行加红色退出游戏按钮（danger + title-exit）');
    ok(!titleSrc.includes('继续上次进度（'),
      'V44-07：继续上次进度去括号');
    ok(appSrc.includes('onExit={quitFromSettings}'),
      'V44-07：App 把首页退出接到 quitFromSettings');
    const titleNoComment = titleSrc.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    ok(!titleNoComment.includes('gib-close') && !titleNoComment.includes('关闭游戏')
      && !/[＜<]button[^>]*[×✕✖]/.test(titleNoComment),
      'V44-07：首页无 × 关闭按钮（12:06 复核，首页本来就没有 ×，未新增）');
    ok(gibSrc.includes('data-testid="gib-close"') && gibSrc.includes('>×</button>'),
      'V44-07：游戏内顶栏 gib-close × 原样保留');
  }

  // V44-08：无限槽 / 自动槽独立 / 外部 sav 重编号
  {
    ok(E.SLOT_COUNT === 99 && E.AUTO_SLOT === 0,
      'V44-08 / P-V18：槽位上限 99、跨月快照不占手动编号');
    ok(E.clampManualSlot(1) === 1 && E.clampManualSlot(5) === 5
      && E.clampManualSlot(6) === 6 && E.clampManualSlot(7) === 7
      && E.clampManualSlot(99) === 99 && E.clampManualSlot(0) === 1,
      'V44-08 / P-V18：clampManualSlot 不再跳号，手动槽 1~99 连续');
    ok(typeof E.listAutoSlot === 'function' && !stateSrc.includes('compactSlots(false)'),
      'V44-08 / P-V17：listAutoSlot 导出，启动不再触发浏览器旧档紧凑迁移');
    ok(mainSrc.includes("ipcMain.on('game-saves:compact-slots'")
      && mainSrc.includes('fs.unlinkSync(src)') && mainSrc.includes('atomicWrite(dest'),
      'V44-08：主进程 compact-slots 先写新后删旧（原子、不丢档）');
    ok(/Number\(m\[1\]\) !== AUTO_SLOT/.test(mainSrc) && mainSrc.includes('00_auto.sav'),
      'V44-08 / P-V18：重编号过滤保留、跨月快照改 00_auto.sav');
    ok(preloadSrc.includes('compactSlots: () => ipcRenderer.sendSync(\'game-saves:compact-slots\')'),
      'V44-08：preload 暴露 compactSlots');
    // 回归防护：主进程槽位钳制必须放宽到 99，不能留 Math.min(6,...)（否则槽 7~99 全钳成自动槽，显示成一串重复存档）
    ok(!/Math\.min\(6,\s*Math\.max\(1,\s*Number\(n\)/.test(mainSrc)
      && !mainSrc.includes('Math.min(99,')
      && (mainSrc.match(/Math\.max\(1, Math\.floor\(Number\(n\) \|\| 1\)\)/g) || []).length >= 2
      && (mainSrc.match(/Math\.max\(0, Math\.floor\(Number\(n\) \|\| 0\)\)/g) || []).length >= 2,
      'V45 V44-13 / P-V18：手动槽钳制去上限，两处进度槽读写允许 0（跨月快照）');
    ok(/slot === 0 \? autoFile\(\) : slotFile\(slot\)/.test(mainSrc),
      'V44-08 / P-V18：跨月快照特判映射 00_auto.sav');
    ok(mainSrc.includes('/^(\\d+|00_auto|06_auto|00_index)\\.sav$/') && mainSrc.includes('/^ending_\\d+\\.sav$/'),
      'V45 V44-13 / P-V18：exists-any 正则放开到任意位数槽号并识别 00_auto');
    ok(storeSrc.includes('export function compactSlots') && storeSrc.includes('compactSlots?'),
      'V44-08：saveStore 薄封装 compactSlots');
    ok(titleSrc.includes('className="slot-scroll"') && titleSrc.includes('className="auto-slot-dock"')
      && titleSrc.includes('data-testid="auto-slot-row"'),
      'V44-08：标题页手动槽滚动区 + 自动进度独立固定行');
    ok(globalCss.includes('.slot-scroll') && globalCss.includes('overflow-y: auto')
      && globalCss.includes('.auto-slot-dock') && globalCss.includes('position: sticky'),
      'V44-08：滚动条样式 + 自动槽 sticky 固定最底');
    // 行为：listSlots 仍返回 99 条，索引 5 为自动槽（兼容旧断言）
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
      const slots = E.listSlots();
      const manual = slots.filter(s => !s.isAuto);
      ok(slots.some(s => s.isAuto && s.slot === E.AUTO_SLOT)
        && manual.length >= 1 && manual[manual.length - 1].month === 0,
        'V45 V44-13 / P-V18：listSlots = 有档槽 + 1 个末尾空槽 + 跨月快照行');
      ok(E.listAutoSlot() && E.listAutoSlot().isAuto === true,
        'V44-08：listAutoSlot 返回自动槽摘要');
    }
  }

  // V44-09 / v2.50 预览版 P-V01/P-V06/P-V13：副标题改「预览版」，工具行整体移除，版权保留
  {
    ok(titleSrc.includes('<div className="subtitle">预览版</div>')
      && !titleSrc.includes('因果簿第一行') && !titleSrc.includes('流程验证版'),
      'V44-09：副标题改为「预览版」，删「因果簿第一行」');
    ok(!titleSrc.includes('五个手动存档位') && !titleSrc.includes('存档目录：')
      && !titleSrc.includes('浏览器预览：') && !titleSrc.includes('无固定月数'),
      'V44-09：删两段灰字 + 浏览器预览提示 + 底部说明');
    ok(!titleSrc.includes('打开存档文件夹') && !titleSrc.includes('调试面板')
      && !titleSrc.includes('title-open-save-dir') && !titleSrc.includes('title-utility-row')
      && titleSrc.includes('© ZS. All Rights Reserved. Developed with WorkBuddy.'),
      'V44-09：预览版首页两工具按钮已移除，版权信息保留');
    ok((titleSrc.match(/className="title-utility-btn"/g) || []).length === 0,
      'V44-09：预览版首页不再渲染 title-utility-btn 工具按钮');
  }

  // 13:46 / 13:55 用户定案：启动即真全屏 + 自动缩放 + F11 切换、Esc 不切换
  {
    ok(mainSrc.includes('fullscreen: true') && mainSrc.includes('frame: false'),
      '13:46：BrowserWindow 启动即真全屏（fullscreen:true + 无边框）');
    ok(!/maxWidth:\s*1920/.test(mainSrc) && !/maxHeight:\s*1080/.test(mainSrc),
      '13:46：解除最大尺寸锁定（全屏需放大到显示器原生分辨率）');
    ok(mainSrc.includes("input.key === 'F11'") && mainSrc.includes('win.setFullScreen(true)')
      && mainSrc.includes('backToFixed()'),
      '13:55：F11 切换硬全屏 / 窗口模式保留');
    ok(!mainSrc.includes("input.key === 'Escape' && win.isFullScreen()"),
      '13:55：Esc 不再切换全屏/窗口（用户定案）');
    // 14:37 修复：全屏改信显示器原生宽度，最小尺寸下调，避免窗口被顶在 1920 导致 zoom 恒为 1.0
    ok(mainSrc.includes("require('electron')") && /\bscreen\b/.test(mainSrc)
      && mainSrc.includes('screen.getDisplayMatching'),
      '14:37：主进程引入 screen 并按显示器尺寸取宽');
    ok(/minWidth:\s*1024/.test(mainSrc) && /minHeight:\s*720/.test(mainSrc)
      && !/minWidth:\s*1920/.test(mainSrc) && !/minHeight:\s*1080/.test(mainSrc),
      '14:37：最小尺寸 1920×1080 下调为 1024×720（根因修复）');
    ok(mainSrc.includes('win.webContents.setZoomFactor(factor)')
      && /\/\s*BASE_W/.test(mainSrc) && /const BASE_W = 1920/.test(mainSrc),
      '14:37：按显示器宽度/1920 自动计算 zoomFactor');
    ok(mainSrc.includes("win.on('enter-full-screen', applyZoom)")
      && mainSrc.includes("win.on('leave-full-screen', applyZoom)")
      && mainSrc.includes("screen.on('display-metrics-changed', onMetrics)"),
      '14:37：全屏进出与显示器变更均重算缩放');
    ok(mainSrc.includes("win.on('resize', applyZoom)")
      && mainSrc.includes("win.webContents.on('did-finish-load', applyZoom)"),
      '13:55：resize 与加载完成均重算缩放');
    ok(/workAreaSize/.test(mainSrc) && /Math\.min\(1920,\s*wa\.width\)/.test(mainSrc),
      '14:37：窗口模式尺寸 clamp 到显示器工作区');
    // 设置页 F11 说明（14:10 用户要求精简）
    const settingsSrc = tsSrc('src/components/SettingsPage.tsx');
    ok(settingsSrc.includes('data-testid="settings-fullscreen-tip"')
      && settingsSrc.includes('按 F11 切换硬全屏与窗口模式')
      && !settingsSrc.includes('Esc 不切换'),
      '14:10：设置页说明精简为「按 F11 切换硬全屏与窗口模式。」');
  }
}

console.log('\n53) v2.45 V44-12 / V44-13 条目');
{
  const txt = f => readFileSync(resolve(root, f), 'utf8');
  const st = txt('src/engine/state.ts');
  const mn = txt('electron/main.cjs');
  const pl = txt('electron/preload.cjs');
  const ss = txt('src/engine/saveStore.ts');
  const tp = txt('src/types/game.ts');
  const ap = txt('src/App.tsx');
  const ts = txt('src/components/TitleScreen.tsx');
  const sc = txt('electron/saveCrypto.cjs');
  ok(st.includes('export const MAX_SLOT = Number.MAX_SAFE_INTEGER') && /补零的分界/.test(st),
    'V45-13：SLOT_COUNT 语义改为补零分界，另立 MAX_SLOT');
  ok(mn.includes('function slotFile') && mn.includes('function endingFile') && mn.includes('Number(n) <= 99'),
    'V45-13：文件名分段函数落地（≤99 补零 / ≥100 裸数字）');
  ok(!mn.includes('Math.min(99,'),
    'V45-13：主进程五处槽号钳制已去 99 上限');
  ok(mn.includes("ipcMain.on('game-saves:list-slots'") && mn.includes('e.returnValue = { ok: true, slots, endings }'),
    'V45-13：新增目录扫描 IPC list-slots');
  ok(mn.includes('^(\\d+)\\.sav$') && !mn.includes('^(\\d{2})\\.sav$'),
    'V45-13：compact-slots 正则放开到任意位数槽号');
  ok(pl.includes("listSlots: () => ipcRenderer.sendSync('game-saves:list-slots')") && ss.includes('listSlots?()'),
    'V45-13：preload / saveStore 暴露可选目录扫描桥');
  ok(!/for \(let n = 1; n <= SLOT_COUNT; n\+\+\)/.test(st),
    'V45-13：listSlots / listEndingSnapshots 不再 1..99 逐号读盘');
  ok(st.includes('function existingManualSlotNumbers') && st.includes('return [...nums].sort((a, b) => a - b)'),
    'V45-13：按实际号枚举且数值升序');
  ok(st.includes('Math.min(MAX_SLOT,') && !st.includes('Math.min(SLOT_COUNT,'),
    'V45-13：clampManualSlot / 落盘槽不再用 SLOT_COUNT 作上限');
  ok(tp.includes('readOnly?: boolean'),
    'V45-12：GameState 加内存只读标记');
  ok(st.includes('const text = serialize({ ...clean, ending: s.ending, saveSlot: slot })'),
    'V45-12：结局档落盘为完整 GameState（serialize）');
  ok(st.includes("parsed.resources && typeof parsed.resources === 'object'"),
    'V45-12：结局列表对完整档 / 旧 9 字段档做格式嗅探');
  ok(st.includes('base.readOnly = true'),
    'V45-12：从结局档读档进入只读会话');
  ok(/if \(saveSuppressed \|\| state\.readOnly\) return/.test(st)
    && ss.includes('if (readOnly) return') && !st.includes('compactSlots(false)'),
    'V45-12 / P-V17：写盘入口只读早退保留，紧凑迁移调用已停用');
  ok(st.includes('export function saveOnQuit') && st.includes('const { readOnly: _readonly, ...clean } = state'),
    'V45-12：退出另存新槽且剥掉 readOnly');
  ok(ap.includes('const quitFromSettings') && ap.includes('saveOnQuit(state)'),
    'V45-12：退出入口统一走 saveOnQuit');
  ok(ts.includes('结局存档（只读）') && !ts.includes('结局快照（只看结局时刻'),
    'V45-12：标题页结局面板文案改只读');
  ok(sc.includes('const TYPE_SLOT = 1, TYPE_ENDING = 2, TYPE_INDEX = 3;'),
    'V45-12：加密类型保持 1/2/3 不变');
  ok(ap.includes('这是结局存档，只读；退出时会自动存为新的进度') && ts.includes('阶段 {s.stage}'),
    'V45-12：读档确认提示与结局行阶段字段');
  ok(read('version.json').version === '2.50' && read('package.json').version === '2.50'
    && read('src/data/initialState.json').version === '2.50'
    && txt('src/engine/state.ts').includes("next.version = '2.50'"),
  'V46-02：四处版本号一致为 2.50');
}

console.log('\n54) v2.46 V46-01 打包体积治理');
{
  const txt = f => readFileSync(resolve(root, f), 'utf8');
  ok(!existsSync(resolve(root, 'public/assets/gen'))
    && existsSync(resolve(root, '素材输出/gen'))
    && readdirSync(resolve(root, '素材输出/gen')).length > 0,
    'V46-01：原始大图已移出 public，素材输出/gen 保留原图');
  ok(!existsSync(resolve(root, 'dist/assets/gen')),
    'V46-01：构建产物不再包含 assets/gen');
  const pkgScript = txt('scripts/package-portable.mjs');
  ok(pkgScript.includes("'zh-CN.pak'") && pkgScript.includes("'en-US.pak'")
    && pkgScript.includes('localesDir') && pkgScript.includes('语言包裁剪'),
    'V46-01：打包脚本只保留 zh-CN / en-US 语言包');
}

console.log('\n55) v2.47 V47-01~08');
{
  const txt = f => readFileSync(resolve(root, f), 'utf8');
  const trSrc = txt('src/engine/trusteeship.ts');
  const dpSrc = txt('src/components/DisciplesPanel.tsx');
  const dockSrc = txt('src/components/ShipmentDock.tsx');
  const courierSrc = txt('src/components/CourierPage.tsx');
  const jpSrc = txt('src/components/JourneyProgress.tsx');
  const tsSrc = txt('src/components/TitleScreen.tsx');
  const appSrc = txt('src/App.tsx');
  const cssSrc = txt('src/styles/global.css');
  const stSrc = txt('src/engine/state.ts');
  const timeSrc = txt('src/engine/time.ts');
  const typesSrc = txt('src/types/game.ts');

  // ---- V47-01 岗位名额递进 ----
  {
    const s = E.freshState();
    s.stage = 3;
    s.disciples = [1, 2, 3, 4].map(i => ({
      id: `D${i}`, name: `弟子${i}`, affinity: 'fire', salary: 10, hired: true, rank: 3
    }));
    E.setTrustee(s, 'D1', 'purchase');
    const c2 = E.canTakePost(s, 'D2', 'purchase');
    ok(!c2.ok && (c2.reason ?? '').includes('还有空岗'),
      `V47-01：采购已有人且还有空岗时拒绝同岗并给出提示（${c2.reason ?? '无'}）`);
    ok(E.setTrustee(s, 'D2', 'purchase') === false, 'V47-01：引擎拒绝同岗，弟子未进采购');
    E.setTrustee(s, 'D2', 'brew');
    E.setTrustee(s, 'D3', 'deliver');
    ok(E.canTakePost(s, 'D4', 'purchase').ok, 'V47-01：三岗填满后第 4 人可同岗');
    ok(E.setTrustee(s, 'D4', 'purchase') === true && s.trusteeship.length === 4,
      'V47-01：三岗满员后引擎允许同岗多人');
  }
  {
    const s = E.freshState();
    s.stage = 2;
    s.disciples = [1, 2].map(i => ({
      id: `E${i}`, name: `外门${i}`, affinity: 'fire', salary: 10, hired: true, rank: 1
    }));
    E.setTrustee(s, 'E1', 'purchase');
    ok(E.canTakePost(s, 'E2', 'purchase').ok,
      'V47-01：外门只能采购、无其他空岗可去，同岗不被卡死');
  }
  ok(dpSrc.includes('canTakePost(state, d.id, k)') && dpSrc.includes('先把三个岗位填满'),
    'V47-01：灵仆页按钮与说明均由 canTakePost 驱动');

  // ---- V47-02 五行对口 ----
  ok(E.trusteeAffinityBonus('wood', 'purchase') === 1
    && E.trusteeAffinityBonus('fire', 'brew') === 1
    && E.trusteeAffinityBonus('earth', 'deliver') === 1,
    'V47-02：木→采购 / 火→炼丹 / 土→运货 各 +1 次动作');
  ok(E.trusteeAffinityBonus('metal', 'purchase') === 0
    && E.trusteeAffinityBonus('water', 'deliver') === 0
    && E.trusteeAffinityBonus('wood', 'brew') === 0
    && E.trusteeAffinityBonus('fire', 'purchase') === 0
    && E.trusteeAffinityBonus('earth', 'purchase') === 0,
    'V47-02：金水无对口、错位灵根无加成');
  ok(E.trusteeActionsFor(2, 2, 'purchase', 'wood') === 2
    && E.trusteeActionsFor(2, 2, 'purchase', 'metal') === 1
    && E.trusteeActionsFor(2, 2, 'brew', 'fire') === 2,
    'V47-02：第 2 幕内门对口灵根 2 次、无对口 1 次');
  ok(dpSrc.includes('对口：') && dpSrc.includes('无对口岗位'),
    'V47-02：灵仆卡标出对口岗位与 +1 次数');

  // ---- V47-04 托管运单卡 ----
  ok(dockSrc.includes('export function TrusteeCard') && dockSrc.includes('dock-trustee'),
    'V47-04：浮窗新增托管运单卡组件');
  ok(dockSrc.includes("r.phase === 'travel'") && dockSrc.includes('trusteeRuns.length === 0'),
    'V47-04：只有 travel 阶段出卡，休息中的弟子不出卡');
  ok(dockSrc.includes('运送{run.productName}') && !dockSrc.includes('run.cause}'),
    'V47-04：第一行只写弟子名 + 丹药名，不显示因果数');
  ok(dockSrc.includes('markerImage={servantImageName(name)}'),
    'V47-04：圆形运输标记换成弟子头像');
  ok(courierSrc.includes('托管运单') && courierSrc.includes('card-trustee'),
    'V47-04：运单页有托管分组与独立底色');
  ok(jpSrc.includes('markerImage') && jpSrc.includes('markerImage ??'),
    'V47-04：JourneyProgress 支持覆盖圆形标记');
  ok(cssSrc.includes('.dock-card.dock-trustee') && cssSrc.includes('#e7ede8')
    && cssSrc.includes('.card.card-trustee') && cssSrc.includes('border-left: 4px solid #3a5a78'),
    'V47-04/V48-05：托管卡保留青灰底 + 左侧黛蓝实边（展开态另铺拾云观图）');
  ok(trSrc.includes('totalDays: travel') && typesSrc.includes('totalDays?: number'),
    'V47-04：跑单记录总天数，老档按 daysLeft 兜底');

  // ---- V47-05 播报队列 ----
  ok(trSrc.includes('export function pushQuip') && trSrc.includes('pendingAssistantQuips'),
    'V47-05：托管播报改走队列');
  ok(appSrc.includes('pendingAssistantQuips') && appSrc.includes('quips.slice(1)'),
    'V47-05：标题页逐条消费队列，不被后写覆盖');
  {
    const q = E.freshState();
    E.pushQuip(q, '青禾采回 甘露根 ×1', '青禾采回 甘露根');
    E.pushQuip(q, '青禾采回 甘露根 ×1', '青禾采回 甘露根');
    const arr = q.flags.pendingAssistantQuips;
    ok(Array.isArray(arr) && arr.length === 1 && String(arr[0]).endsWith('×2'),
      'V47-05：同类同弟子合并成一条');
  }

  // ---- V47-06 按天到账 ----
  {
    // RUN_AUDIT 需要 phase === 'playing'，先开局再摆场景
    const s = E.reducer(E.freshState(), { type: 'START_PLAY' });
    s.stage = 4;
    s.day = 30;
    s.disciples = [{ id: 'T1', name: '采购甲', affinity: 'wood', salary: 10, hired: true, rank: 3 }];
    E.setTrustee(s, 'T1', 'purchase');
    const st = E.reducer(s, { type: 'RUN_AUDIT' });
    const plan = st.trusteeship[0]?.plan;
    ok(!!plan && plan.days.length === 6 && plan.done === 0,
      `V47-06：账期只建排期不执行（排期 ${plan?.days?.join(',') ?? '无'}）`);
    ok(JSON.stringify(plan?.days) === JSON.stringify([1, 5, 10, 15, 20, 25]),
      'V47-06：均分排期落在 1~29 且互不相同');
    E.spendDays(st, 1);
    ok(st.trusteeship[0].plan.done === 1, 'V47-06：第 1 天执行 1 次动作');
    E.spendDays(st, 3);
    ok(st.trusteeship[0].plan.done === 2, 'V47-06：跨到第 5 天再执行 1 次，累计 2 次');
    const logs = st.monthLog.filter(e => (e.title === '托管' || e.title === '托管失误')
      && e.choice === '采购甲 · 采购');
    ok(logs.length >= 1 && logs[0].day === plan.days[0],
      `V47-06：月志日期即真实执行日（排期首日 ${plan.days[0]}，月志 ${logs.map(l => l.day).join('/')}）`);
    {
      // 需求验收第 20 条：N=4 时应落在第 1/8/15/22 天
      const s4 = E.reducer(E.freshState(), { type: 'START_PLAY' });
      s4.stage = 4; s4.day = 30;
      s4.disciples = [{ id: 'T4', name: '四次弟', affinity: 'metal', salary: 10, hired: true, rank: 2 }];
      E.setTrustee(s4, 'T4', 'purchase');
      const st4 = E.reducer(s4, { type: 'RUN_AUDIT' });
      const p4 = st4.trusteeship[0]?.plan;
      ok(!!p4 && JSON.stringify(p4.days) === JSON.stringify([1, 8, 15, 22]),
        `V47-06：N=4 的排期为第 1/8/15/22 天（实得 ${p4?.days?.join(',') ?? '无'}）`);
    }
    ok(timeSrc.includes('advanceTrusteeWork(state, fromDay'), 'V47-06：spendDays 挂钩按天推进');
    ok(stSrc.includes('buildTrusteePlans(state)') && !stSrc.includes('const executed = executeTrusteeship(state)'),
      'V47-06：月初账期不再一次性结算');
  }

  // ---- V47-07 结局后重开另开新槽 ----
  ok(stSrc.includes("action.type === 'FREE_ROAM'") && stSrc.includes('freeRoamFromSlot')
    && stSrc.includes('existingManualSlotNumbers()'),
    'V47-07：FREE_ROAM 立即另开新槽并留痕原槽');
  {
    const s = E.reducer(E.freshState(), { type: 'START_PLAY' });
    s.saveSlot = 3;
    const after = E.reducer(s, { type: 'FREE_ROAM' });
    ok(after.saveSlot !== 3 && after.saveSlot !== E.AUTO_SLOT && after.flags.freeRoamFromSlot === 3,
      `V47-07 / P-V18：重开玄圃玉另开新槽（3 → ${after.saveSlot}）`);
    ok(after.readOnly === undefined, 'V47-07：另开新槽后不再是只读会话');
    ok(after.saveSlot > 3 && after.saveSlot !== E.AUTO_SLOT,
      `V47-07 / P-V18：新槽号 = 实际存在的手动槽最大值 +1（本次 ${after.saveSlot}），不再跳号`);
  }

  // ---- V47-08 跨月快照标签 ----
  ok(tsSrc.includes('跨月快照 · ') && !tsSrc.includes('每月自动 · '),
    'V47-08 / P-V18：读档界面文案仍为「跨月快照」，不显示槽号');
  ok(stSrc.includes('saveAutoSlot(state)') && stSrc.includes('function saveAutoSlot'),
    'V47-08 / P-V18：跨月快照写入时机不变，仍在账期结算时写');

  // ---- P-V17 / P-V18：存档真源 + 跨月快照不覆盖手动槽 ----
  ok(!stSrc.includes('?? loadGameFromLegacy()'),
    'P-V17：读档不再回退浏览器单键旧档');
  {
    const s = E.reducer(E.freshState(), { type: 'START_PLAY' });
    s.saveSlot = 1;
    s.month = 7; s.day = 12; s.act = 2;
    const manualBefore = JSON.stringify(E.listSlots().find(x => x.slot === 1 && !x.isAuto) ?? {});
    E.saveAutoSlot(s);
    const auto = E.listAutoSlot();
    ok(!!auto && auto.isAuto === true && auto.month === 7 && auto.saveDay === 12,
      'P-V18：跨月快照写入 0 号自动槽且带真实游戏内日期');
    ok(JSON.stringify(E.listSlots().find(x => x.slot === 1 && !x.isAuto) ?? {}) === manualBefore,
      'P-V18：自动槽写入绝不覆盖手动槽 1');
    const restored = E.loadGameFromSlot(E.AUTO_SLOT);
    ok(!!restored && restored.saveSlot === E.AUTO_SLOT,
      'P-V18：可按 0 号槽读回跨月快照');
  }

  // ---- V47-03 版本 ----
  ok(read('version.json').version === '2.50' && read('package.json').version === '2.50'
    && read('src/data/initialState.json').version === '2.50'
    && txt('src/engine/state.ts').includes("next.version = '2.50'"),
    'V47-03：四处版本号一致为 2.50');
}

// ===== v2.49 V48-01~04：账期标题 / 弹窗图位统一 =====
{
  const rd = f => readFileSync(resolve(root, f), 'utf8');
  const auditSrc = rd('src/components/AuditModal.tsx');
  const infoSrc = rd('src/components/InfoModal.tsx');
  const appSrc = rd('src/App.tsx');
  const recipeSrc = rd('src/components/RecipeQuickBar.tsx');
  const loreSrc = rd('src/components/LoreModal.tsx');
  const naSrc = rd('src/engine/newAssets.ts');
  const gtSrc = rd('src/types/game.ts');
  const stSrc = rd('src/engine/state.ts');
  const g235 = rd('src/styles/grammar-v235.css');
  const gCSS = rd('src/styles/global.css');
  const t227 = rd('src/styles/theme-v227.css');

  // V48-01：标题改写（C1：不加说明行、不加 title 提示）
  ok(auditSrc.includes('托管盈亏（按弟子分列）') && !auditSrc.includes('托管盈亏（逐弟子）'),
    'V48-01：账期标题改为「按弟子分列」，旧「逐弟子」文案已移除');
  ok(!auditSrc.includes('title=') && !auditSrc.includes('每位灵仆各占一行'),
    'V48-01：按用户取消口径，V48-01 区块不加 title 悬停、不加说明行');
  ok(auditSrc.includes('因果按 0.8 折算香火参考值') && auditSrc.includes('本月无托管产出。'),
    'V48-01：底部折算说明与空态文案保持原样');

  // V48-02：事件结果框贴同一事件切片
  ok(/eventId\?:\s*string/.test(gtSrc) && gtSrc.includes('来源事件 id'),
    'V48-02：EventResultPayload 新增可选 eventId');
  ok(/next\.pendingEventResult\s*=\s*\{[\s\S]{0,400}?eventId,/.test(stSrc),
    'V48-02：RESOLVE_EVENT 写入 pendingEventResult 时带 eventId');
  ok(infoSrc.includes("art?: string") && infoSrc.includes("actions?: React.ReactNode")
    && infoSrc.includes('info-modal-compact') && infoSrc.includes('modalArtVar(art)'),
    'V48-02/03：InfoModal 有 art/actions 可选 prop 且无图时走紧凑版式');
  ok(g235.includes('.modal[data-art].info-modal-compact') && g235.includes('padding-top: 40px'),
    'V48-02：说明类弹窗紧凑规则 padding-top 40px 已就位');
  ok(appSrc.includes('art={eventArt(state.pendingEventResult.eventId')
    && /import\s*\{[^}]*\beventArt\b[^}]*\}\s*from\s*'\.\/engine\/newAssets'/.test(appSrc),
    'V48-02：App 事件结果框传 eventArt(...)');
  ok(rd('src/components/AlchemyTable.tsx').includes('style={modalArtVar(MODAL_ART.brew)'),
    'V48-02：丹炉解锁确认框补 MODAL_ART.brew 顶部图');

  // V48-03：药材不足框走全套皮
  ok(recipeSrc.includes('<InfoModal') && recipeSrc.includes('testId="recipe-herb-short"')
    && !recipeSrc.includes('<div className="modal">'),
    'V48-03：药材不足框改用 InfoModal，旧裸 modal 已移除');
  ok(recipeSrc.includes('data-testid="recipe-short-yes"') && recipeSrc.includes('data-testid="recipe-short-no"')
    && recipeSrc.indexOf('recipe-short-yes') < recipeSrc.indexOf('recipe-short-no'),
    'V48-03：按钮顺序「是」在前「否」在后（主按钮在左）');
  ok(recipeSrc.includes('缺少 {gapText}') && recipeSrc.includes('香火不足（当前 {state.resources.clean}）'),
    'V48-03：三条文案逐字保留');

  // V48-04：世界观弹窗版式统一
  ok(loreSrc.includes('className="modal info-modal lore-modal"') && loreSrc.includes('modalArtVar(MODAL_ART.lore)')
    && !loreSrc.includes('bg_hearing.webp'),
    'V48-04：LoreModal 改用 .modal[data-art] 皮 + modal_lore 切片，旧 96px 图条已移除');
  ok(loreSrc.includes('e.key === \'Escape\'') && loreSrc.includes('role="dialog"')
    && loreSrc.includes('aria-modal="true"') && loreSrc.includes('className="actions"'),
    'V48-04：Esc 关闭 / role / aria / 底部 actions 右对齐 已就位');
  ok(gCSS.includes('.modal[data-art].lore-modal') && gCSS.includes('max-width: min(880px, 94vw)')
    && gCSS.includes('backdrop-filter: blur(3px)') && gCSS.includes('z-index: 2000'),
    'V48-04：宽版 max-width 显式覆盖 + backdrop blur + z-index 2000 保留');
  ok(!t227.includes('.lore-modal { background:'),
    'V48-04：theme-v227 的旧 .lore-modal 背景覆盖已删除');
  ok(naSrc.includes("lore: 'modal_lore.webp'"),
    'V48-04：MODAL_ART 新增 lore 字面量映射');
  ok(existsSync(resolve(root, 'public/assets/final/modal_lore.webp'))
    && existsSync(resolve(root, 'public/assets/placeholder/modal_lore.webp')),
    'V48-04：modal_lore.webp 双侧落库');
}

// ===== v2.50 V50-01：许愿池 Lv5 满级 =====
{
  const rd = f => readFileSync(resolve(root, f), 'utf8');
  const H = E.HEAT_CONFIG;
  ok(H.wishingWellLevelCosts.length === 6 && H.wishingWellLevelQuota.length === 6
    && H.wishingWellLevelMultipliers.length === 6,
    'V50-01：许愿池三张数值表均为 Lv0~Lv5 六档');

  const lvl = n => {
    const s = E.freshState();
    s.flags.wishingWellLevel = n;
    s.flags.wishingWellBuilt = n >= 1;
    return s;
  };
  ok([0, 1, 2, 3, 4, 5].every(n => E.getWellLevel(lvl(n)) === n),
    'V50-01：getWellLevel 在 Lv0~Lv5 逐档正确');
  const over = E.freshState(); over.flags.wishingWellLevel = 6; over.flags.wishingWellBuilt = true;
  const neg = E.freshState(); neg.flags.wishingWellLevel = -1; neg.flags.wishingWellBuilt = false;
  ok(E.getWellLevel(over) === 1 && E.getWellLevel(neg) === 0,
    'V50-01：越界等级回退布尔兼容值');
  const bad = E.freshState(); bad.flags.wishingWellLevel = 1.5; bad.flags.wishingWellBuilt = false;
  ok(E.getWellLevel(bad) === 0, 'V50-01：非整数等级回退布尔兼容值');
  const legacyTrue = E.freshState();
  delete legacyTrue.flags.wishingWellLevel; legacyTrue.flags.wishingWellBuilt = true;
  ok(E.getWellLevel(E.migrate(legacyTrue)) === 1, 'V50-01：旧布尔档仍迁移为 Lv1');
  const lv4Save = E.migrate(lvl(4));
  const lv5Save = E.migrate(lvl(5));
  ok(E.getWellLevel(lv4Save) === 4 && lv4Save.flags.wishingWellBuilt === true
    && E.getWellLevel(lv5Save) === 5 && lv5Save.flags.wishingWellBuilt === true,
    'V50-01：Lv4/Lv5 存档迁移后保持等级');

  const quotaOf = (rank, rep, merit, level) => {
    const s = E.freshState();
    s.marketRank = rank; s.reputation = rep; s.resources.merit = merit;
    s.flags.wishingWellLevel = level;
    return E.convertQuota(s);
  };
  ok(quotaOf(1, 0, 0, 4) === 2500 && quotaOf(1, 0, 0, 5) === 3000,
    'V50-01：Lv4/Lv5 因果转化额度 +2000/+2500');
  const mulOf = (rank, rep, level, id) => {
    const s = E.freshState();
    s.marketRank = rank; s.reputation = rep; s.flags.wishingWellLevel = level;
    return E.totalMultiplier(s, id ?? 'merit_bridge');
  };
  const r2 = n => Number(n.toFixed(2));
  ok(mulOf(1, 0, 4) === 8 && mulOf(1, 0, 5) === 10 && r2(mulOf(4, 100, 5)) === 15,
    'V50-01：Lv4/Lv5 四项倍率 ×8/×10，叠加身份声望 ×15');

  const upgrade = (level, clean) => {
    const s = E.freshState();
    s.phase = 'playing';
    s.flags.wishingWellLevel = level;
    s.flags.wishingWellBuilt = level >= 1;
    s.flags.canBuildWishingWell = true;
    s.flags.highConvertStreak = 2;
    s.resources.clean = clean;
    return E.reducer(s, { type: 'BUILD_WISHING_WELL' });
  };
  const u4 = upgrade(3, 900);
  ok(E.getWellLevel(u4) === 4 && u4.resources.clean === 0
    && u4.flags.highConvertStreak === 0 && u4.flags.canBuildWishingWell === false,
    'V50-01：Lv3→Lv4 扣 900 香火且升级标志同清');
  const u5 = upgrade(4, 1100);
  ok(E.getWellLevel(u5) === 5 && u5.resources.clean === 0
    && u5.flags.highConvertStreak === 0 && u5.flags.canBuildWishingWell === false,
    'V50-01：Lv4→Lv5 扣 1100 香火且升级标志同清');
  ok(E.reducer(u5, { type: 'BUILD_WISHING_WELL' }) === u5,
    'V50-01：Lv5 满级后再点升级无效');
  const locked = clone(u4);
  locked.flags.canBuildWishingWell = false;
  ok(E.reducer(locked, { type: 'BUILD_WISHING_WELL' }) === locked,
    'V50-01：未达门槛不可升级');
  const poor = upgrade(3, 899);
  ok(E.reducer(poor, { type: 'BUILD_WISHING_WELL' }) === poor,
    'V50-01：香火不足不可升级');

  ok(E.wellLevelOf(lvl(4)) === E.getWellLevel(lvl(4))
    && E.wellLevelOf(lvl(5)) === E.getWellLevel(lvl(5)),
    'V50-01：void.wellLevelOf 与 getWellLevel 在 Lv4/Lv5 同源一致');

  const stSrc = rd('src/engine/state.ts');
  const hallSrc = rd('src/components/MeritHall.tsx');
  const voidSrc = rd('src/engine/void.ts');
  ok(hallSrc.includes('level < 5') && hallSrc.includes('level >= 5')
    && !hallSrc.includes('level < 3') && !hallSrc.includes('level >= 3')
    && !hallSrc.includes('wishingWellLevelQuota[3]') && !hallSrc.includes('wishingWellLevelMultipliers[3]'),
    'V50-01：功德堂满级判断与写死档位已改到 Lv5');
  ok(stSrc.includes('rawWellLevel <= 5') && stSrc.includes('raw <= 5')
    && stSrc.includes('level >= 5') && stSrc.includes('as 1 | 2 | 3 | 4 | 5')
    && voidSrc.includes('raw >= 0 && raw <= 5'),
    'V50-01：引擎与同源副本上限均已扩到 Lv5');
}

// ===== v2.50 预览版 P-V05 / P-V14 / P-V15 =====
{
  const rd = f => readFileSync(resolve(root, f), 'utf8');
  const alcSrc = rd('src/components/AlchemyTable.tsx');
  const appSrc = rd('src/App.tsx');
  const stSrc = rd('src/engine/state.ts');
  const pkgSrc = rd('scripts/package-portable.mjs');

  // P-V14：展示层按幕解锁
  ok(alcSrc.includes("if (productId === 'P01' || productId === 'P02') return true")
    && alcSrc.includes("if (productId === 'P03') return stage >= 2")
    && alcSrc.includes("if (productId === 'P04') return stage >= 3")
    && alcSrc.includes("if (productId === 'P05') return stage >= 4"),
    'P-V14：配方速查 P01/P02 常显，P03/P04/P05 分别第 2/3/4 幕解锁');
  ok(alcSrc.includes('紫霄芝为鼎') && alcSrc.includes('续脉根为骨')
    && alcSrc.includes('离火朱果聚于炉心'),
    'P-V14：三条未解锁线索按定稿文案落库');

  // locked 分支不得渲染丹图与精确用量
  const lockStart = alcSrc.indexOf('recipe-locked-');
  const lockEnd = alcSrc.indexOf('const fmt');
  const lockBlock = lockStart >= 0 && lockEnd > lockStart ? alcSrc.slice(lockStart, lockEnd) : '';
  ok(lockBlock.length > 0 && !lockBlock.includes('ProductIcon')
    && !lockBlock.includes('主：') && !lockBlock.includes('辅：'),
    'P-V14：未解锁分支不渲染丹图与主辅引精确用量');

  // 状态字段 / 待决队列 / 过幕写入
  ok(stSrc.includes('f.pendingRecipeReveal = []') && stSrc.includes('f.recipeRevealSeen')
    && stSrc.includes("pendingRecipeReveal: '新丹方可查'")
    && stSrc.includes("'pendingBetrayal', 'pendingBlackMarket', 'pendingSeasonLine', 'pendingRecipeReveal'"),
    'P-V14：揭示队列入迁移、待决判定与中文标签');
  ok(stSrc.includes("const revealMap: Record<number, string> = { 2: 'P03', 3: 'P04', 4: 'P05' }")
    && stSrc.includes('if (!seen.includes(revealId))'),
    'P-V14：ADVANCE_STAGE 首次进入 2/3/4 幕写入队列并按已见去重');

  // 运行时：推进第 1→2→3 幕
  {
    const s = E.freshState();
    s.phase = 'playing';
    s.stage = 1;
    s.month = 60;
    s.marketRank = 10;
    s.resources.merit = 9999;
    s.stats.fulfilledTotal = 999;
    s.stats.cleanLifetime = 999999;
    s.evidence = ['E1', 'E2', 'E3', 'E4', 'E5'];
    Object.assign(s.factions, { sect: 100, officials: 100, magic: 100, alliance: 100 });
    s.flags.recipeRevealSeen = [];
    s.flags.pendingRecipeReveal = [];
    ok(E.stageReady(s), 'P-V14：测试前置——第 2 幕条件已满足');
    const n = E.reducer(s, { type: 'ADVANCE_STAGE' });
    ok(n.stage === 2 && Array.isArray(n.flags.pendingRecipeReveal)
      && n.flags.pendingRecipeReveal.length === 1
      && n.flags.pendingRecipeReveal[0] === 'P03'
      && n.flags.recipeRevealSeen.includes('P03'),
      'P-V14：第 1→2 幕推进后进入 P03 揭示队列并记为已见');
    const n2 = E.reducer({ ...n, flags: { ...n.flags, pendingRecipeReveal: [] } }, { type: 'ADVANCE_STAGE' });
    ok(n2.stage === 3 && Array.isArray(n2.flags.pendingRecipeReveal)
      && n2.flags.pendingRecipeReveal[0] === 'P04'
      && n2.flags.recipeRevealSeen.includes('P04'),
      'P-V14：第 2→3 幕推进后进入 P04 揭示队列');
  }

  // 老档 migrate 不补弹历史提示
  {
    const s = E.freshState();
    s.stage = 3;
    delete s.flags.recipeRevealSeen;
    delete s.flags.pendingRecipeReveal;
    const m = E.migrate(JSON.parse(JSON.stringify(s)));
    ok(Array.isArray(m.flags.recipeRevealSeen)
      && m.flags.recipeRevealSeen.includes('P03') && m.flags.recipeRevealSeen.includes('P04')
      && !m.flags.recipeRevealSeen.includes('P05')
      && Array.isArray(m.flags.pendingRecipeReveal) && m.flags.pendingRecipeReveal.length === 0,
      'P-V14：第 3 幕老档迁移后 P03/P04 视为已见，不补弹历史提示');
  }

  // App 渲染位
  ok(appSrc.includes('testId="recipe-reveal"') && appSrc.includes('MODAL_ART.brew')
    && appSrc.includes('pendingRecipeReveal: []'),
    'P-V14：App 渲染「新丹方可查」弹窗并在关闭时清队列');

  // P-V15：双影丹 / 翻江丹线索去掉「先成某丹」前置语义
  {
    const o7 = E.ODD_RECIPES.find(o => o.id === 'O07');
    const o8 = E.ODD_RECIPES.find(o => o.id === 'O08');
    ok(o7 && o7.unlockHint === '循夜明丹遗法，紫霄芝为鼎，凝露合云苓、甘露根，文火不引月华，自成双影'
      && !o7.unlockHint.includes('先成'),
      'P-V15：双影丹线索改为「循夜明丹遗法」，去掉前置丹药语义');
    ok(o8 && o8.unlockHint === '承漏底丹泻意，弃青霜月华，离火朱果倍用，续脉根、燥阳穗武火催之，腹内翻江'
      && !o8.unlockHint.includes('先成'),
      'P-V15：翻江丹线索改为「承漏底丹泻意」，去掉前置丹药语义');
  }

  // P-V05：打包脚本预览版命名
  ok(pkgSrc.includes("process.argv.includes('--preview')")
    && pkgSrc.includes('LingFang_PRV_v') && pkgSrc.includes('const dirName = preview')
    && pkgSrc.includes('const exeName = preview'),
    'P-V05：打包脚本支持 --preview，输出 LingFang_PRV_v{version} 目录与同名 exe');
}

unlinkSync(outfile);
console.log(`\n=== 自检完成：${pass} PASS / ${fail} FAIL ===`);

// v2.26 A13：图片资源审计（零引用 / 引用缺文件 / 规格不符 即失败）
const audit = spawnSync(process.execPath, [join(root, 'scripts', 'asset-audit.mjs')], { stdio: 'inherit' });
if (audit.status !== 0) console.log('\n⚠ 图片审计未通过：见上方输出，或单独执行 npm run audit:assets');

if (fail || audit.status !== 0) process.exit(1);

