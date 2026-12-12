// v1.06 reducer 端到端流程测试（模拟 localStorage，Node 环境）
const mockStorage = {};
globalThis.localStorage = {
  getItem: k => mockStorage[k] ?? null,
  setItem: (k, v) => { mockStorage[k] = v; },
  removeItem: k => { delete mockStorage[k]; }
};

const { build } = require('esbuild');
const path = require('path');
const fs = require('fs');

let pass = 0, fail = 0;
const ok = (cond, msg) => {
  if (cond) { pass++; console.log('  ✓', msg); }
  else { fail++; console.log('  ✗ FAIL:', msg); }
};

(async () => {
  const outfile = path.join(__dirname, '.tmp-engine.mjs');
  await build({
    entryPoints: [path.join(__dirname, '../src/engine/state.ts')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile,
    logLevel: 'silent'
  });
  const { reducer, initialGameState, SAVE_KEY, SLOT_KEY, ENDING_KEY, migrateLegacySave, listSlots, listEndingSnapshots, lastSlot, saveAutoSlot } = await import('file://' + outfile.replace(/\\/g, '/'));

  console.log('=== v1.06 端到端流程测试 ===\n');
  let s = initialGameState();
  console.log('初始:', s.phase, `第${s.day}天/第${s.month}月`, '| 阶段', s.stage, '| 香火', s.resources.clean);

  s = reducer(s, { type: 'NEW_GAME' });
  s = reducer(s, { type: 'START_PLAY' });
  ok(s.phase === 'playing' && s.contracts.length === 15, `进入账房并生成 ${s.contracts.length} 份契约`);
  ok(s.day >= 1 && s.version === '2.51', '30 天制 day 字段与版本 2.51 正常');

  // 三步炼丹：回气丹 = 紫霄芝×2 + 固元参×1 / 甘露根×1 + 云苓×1 / 太阴凝露×1，中火
  const before = { ...s.inventory };
  for (const [herbId, slot] of [
    ['HERB_ZIXIAOZHI', 'main'], ['HERB_ZIXIAOZHI', 'main'], ['HERB_GUYUANSHEN', 'main'],
    ['HERB_GANLUGEN', 'side'], ['HERB_YUNLING', 'side'], ['HERB_NINGLU', 'lead']
  ]) s = reducer(s, { type: 'ADD_HERB', herbId, slot });
  ok(s.brew.inputs.length === 6, '投料 6 份进入 brew.inputs');
  s = reducer(s, { type: 'ADD_HERB', herbId: 'HERB_ZIXIAOZHI', slot: 'main' });
  ok(s.brew.inputs.length === 6, '超出主药上限的第 4 份被拒绝');

  s = reducer(s, { type: 'SET_HEAT', heat: 'medium' });
  s = reducer(s, { type: 'CRAFT' });
  const result = s.lastAlchemyResult;
  ok(!!result && result.success && result.product.id === 'P03', '开炉产出 P03 回气丹');
  ok(result.product.quality >= 3 && result.product.effects.includes('huiqi_iii'),
    `主药全对+中火 → ${result.product.quality} 品、回气 Ⅲ`);
  ok(result.product.effects.includes('guyuan_i'), '辅药全对 → 副特性 固元 Ⅰ');
  ok(Array.isArray(result.codexUnlocked), '炼丹结算含图鉴解锁列表');
  ok(s.brew.inputs.length === 0 && s.products.some(p => p.id === 'P03' && p.quality >= 3), '投料清空、成品入货卷');
  ok(before.HERB_ZIXIAOZHI - s.inventory.HERB_ZIXIAOZHI === 2
    && before.HERB_NINGLU - s.inventory.HERB_NINGLU === 1, '成功时按实际投放份数全额扣料');
  ok(result.lines.length >= 5, '结算弹窗含逐条判定理由');
  s = reducer(s, { type: 'CLEAR_ALCHEMY_RESULT' });

  // 药圃播种与命名
  s = reducer(s, { type: 'PLANT_HERB', plotIndex: 0, herbId: 'HERB_GANLUGEN' });
  ok(s.garden[0].herbId === 'HERB_GANLUGEN', '药圃播种生效');
  ok(true, 'v2.1 CR-01：播种不耗时（costOf 归 0，由 selfcheck 断言）');
  s = reducer(s, { type: 'NAME_RECIPE', productId: 'P03', name: '阿墨回气丹' });
  ok(Object.values(s.recipeNames).includes('阿墨回气丹'), '自创丹名写入存档');

  // 发货：注入一份已接契约后 DISPATCH，进入在途
  s = reducer(s, {
    type: 'DEBUG_SET',
    patch: {
      contracts: [...s.contracts, {
        id: 'CT_TEST', title: '商会大宗（测试）', faction: 'guild', requiredProduct: 'P03',
        minQuality: 3, quantity: 1, dueMonth: s.month, rewardTainted: 200, karmaGain: 0,
        requiredRank: 1, status: 'accepted', preferredEffects: ['huiqi', 'guyuan'], loyal: false
      }]
    }
  });
  const taintedBefore = s.resources.tainted;
  const dayBefore = s.day;
  s = reducer(s, { type: 'DISPATCH', contractIds: ['CT_TEST'], courier: 'paper', route: 'long' });
  ok(s.shipments.length === 1, '发货后在途运单 +1');
  ok(s.shipments[0].totalDays > 0 && s.day > dayBefore, '在途运单有行程天数且消耗行动日');
  ok(s.resources.tainted === taintedBefore, '发货时未即时结算报酬（预掷成败）');
  ok(s.shipments[0].productIds.includes('P03') && !s.shipments[0].productIds.includes('CT_TEST'),
    '在途运单 productIds 为成品 ID 而非契约 ID');
  ok(['accepted', 'shipped'].includes(s.contracts.find(c => c.id === 'CT_TEST').status), '发货后契约仍占用直至抵达结算');

  // 推进直到运单抵达
  let guard = 0;
  while (s.shipments.length > 0 && guard++ < 20) {
    const sh = s.shipments[0];
    // 途中事件优先处置
    if (sh.pendingEvent) s = reducer(s, { type: 'RESOLVE_JOURNEY', choiceId: 'go' });
    else s = reducer(s, { type: 'RESOLVE_ARRIVAL', shipmentId: sh.id });
  }
  ok(s.shipments.length === 0, '在途运单推进后抵达结算完成');
  ok(s.resources.tainted >= taintedBefore, '抵达后结算报酬到账');

  // v2.23 CR-02：货全损后原契约解除占用，可重新炼丹发货并移除失败运单
  s = reducer(s, {
    type: 'DEBUG_SET',
    patch: {
      contracts: s.contracts.map(c => c.id === 'CT_TEST' ? { ...c, status: 'accepted' } : c),
      products: [...s.products, { id: 'P03', name: '再炼回气丹', quality: 6, effects: [], quantity: 2 }],
      shipments: [{
        id: 'SH_FAILED_E2E', contractId: 'CT_TEST', contractIds: ['CT_TEST'],
        courier: 'paper', route: 'short', productIds: ['P03'],
        departDay: s.day, totalDays: 3, elapsedDays: 1, presetSuccess: true,
        pendingEvent: null, failed: true
      }]
    }
  });
  const redispQty = s.products.find(p => p.id === 'P03' && p.quality === 6).quantity;
  s = reducer(s, { type: 'DISPATCH', contractIds: ['CT_TEST'], courier: 'paper', route: 'short' });
  ok(s.shipments.length === 2 && s.shipments.some(x => !x.failed && x.contractId === 'CT_TEST'),
    'v2.23 CR-02：失败运单存在时同一契约仍可重新发货');
  ok(s.products.find(p => p.id === 'P03' && p.quality === 6).quantity === redispQty - 1,
    'v2.23 CR-02：重新发货只扣一次货');
  s = reducer(s, { type: 'REMOVE_FAILED_SHIPMENT', shipmentId: 'SH_FAILED_E2E' });
  ok(s.shipments.length === 1 && !s.shipments.some(x => x.failed)
    && s.contracts.find(c => c.id === 'CT_TEST').status === 'accepted',
    'v2.23 CR-02：移除失败运单后契约仍保持已接');
  s = reducer(s, { type: 'DEBUG_SET', patch: { shipments: [] } });

  // v2.24 CR-01：同种成品分堆时可跨品质凑数发货（修复前引擎静默拒发）
  s = reducer(s, {
    type: 'DEBUG_SET',
    patch: {
      contracts: s.contracts.map(c => c.id === 'CT_TEST'
        ? { ...c, requiredProduct: 'P03', minQuality: 4, quantity: 2, status: 'accepted' }
        : c),
      products: [
        { id: 'P03', name: '回气丹', quality: 6, effects: ['huiqi'], quantity: 1 },
        { id: 'P03', name: '回气丹', quality: 4, effects: ['huiqi'], quantity: 2 }
      ],
      shipments: []
    }
  });
  s = reducer(s, { type: 'DISPATCH', contractIds: ['CT_TEST'], courier: 'paper', route: 'long' });
  ok(s.shipments.length === 1, 'v2.24 CR-01：分堆库存下发货成功（此前被静默拒绝）');
  ok((s.products.find(p => p.quality === 6)?.quantity ?? 0) === 0
    && (s.products.find(p => p.quality === 4)?.quantity ?? 0) === 1,
    'v2.24 CR-01：优先扣高品级，剩余低一档 1 份');
  ok(!!s.shipments[0].payloads && s.shipments[0].payloads.length === 2,
    'v2.24 CR-03：运单记录两堆成品快照');

  // v2.24 CR-01：库存不足整单拒绝且不扣货
  s = reducer(s, {
    type: 'DEBUG_SET',
    patch: {
      products: [{ id: 'P03', name: '回气丹', quality: 6, effects: ['huiqi'], quantity: 1 }],
      shipments: []
    }
  });
  const shortQty = s.products[0].quantity;
  s = reducer(s, { type: 'DISPATCH', contractIds: ['CT_TEST'], courier: 'paper', route: 'long' });
  ok(s.shipments.length === 0 && s.products[0].quantity === shortQty,
    'v2.24 CR-01：库存不足整单拒绝且不扣任何货');
  s = reducer(s, {
    type: 'DEBUG_SET',
    patch: { contracts: s.contracts.map(c => c.id === 'CT_TEST' ? { ...c, status: 'available' } : c) }
  });

  // 功德堂转换
  s = reducer(s, { type: 'DEBUG_SET', patch: { resources: { ...s.resources, tainted: 300 } } });
  const cleanBefore = s.resources.clean;
  s = reducer(s, { type: 'DO_MERIT', actionId: 'merit_porridge' });
  ok(s.resources.clean > cleanBefore, '功德堂施粥：因果转换为香火');

  // 采购 / 药渣 / 救济
  const cleanBeforeBuy = s.resources.clean;
  s = reducer(s, { type: 'BUY_HERB', herbId: 'HERB_LIHUOZHUGUO', qty: 5 });
  ok(s.inventory.HERB_LIHUOZHUGUO === 5 && s.resources.clean < cleanBeforeBuy, '药材铺采购 ×5 生效');
  s = reducer(s, { type: 'DEBUG_SET', patch: { flags: { ...s.flags, potionDregs: 2 } } });
  const cleanBeforeDregs = s.resources.clean;
  s = reducer(s, { type: 'SELL_DREGS' });
  ok(s.resources.clean - cleanBeforeDregs === 6 && Number(s.flags.potionDregs) === 0, '药渣 2 份出售得 6 香火');

  s = reducer(s, { type: 'DEBUG_SET', patch: { resources: { ...s.resources, clean: 5 } } });
  s = reducer(s, { type: 'SCAVENGE' });
  ok(Number(s.flags.potionDregs) >= 0, '破产救济·拾药渣 action 可执行');
  s = reducer(s, { type: 'DO_LABOR' });
  ok(s.resources.clean > 5, '破产救济·苦力令增加香火');

  // 30 天月底结算：推进到月底，本月纪事写入
  s = reducer(s, { type: 'DEBUG_SET', patch: { day: 30 } });
  const monthBefore = s.month;
  s = reducer(s, { type: 'RUN_AUDIT' });
  ok(s.month === monthBefore + 1 || s.day < 30, `月底结算推进账期：第${monthBefore}月 → 第${s.month}月`);
  const audit = s.flags.pendingAuditResult;
  ok(audit && Array.isArray(audit.chronicle) && audit.chronicle.length > 0, '月底结算弹窗含本月纪事');
  ok(audit && Array.isArray(audit.ledger) && audit.ledger.length > 0, '月底结算弹窗含考评分明细');

  // 阶段推进（v2.5 方案 A：4单/400香火/满2月）
  s = reducer(s, {
    type: 'DEBUG_SET',
    patch: { stats: { ...s.stats, fulfilledTotal: 4, cleanLifetime: 400 }, month: 3 }
  });
  s = reducer(s, { type: 'ADVANCE_STAGE' });
  ok(s.stage === 2 && s.evidence.includes('E01'), '达标后推进阶段并发 E01');
  s = reducer(s, { type: 'HOLD_STAGE' });
  ok(typeof s.stageHold === 'boolean', '阶段暂缓开关可用');

  // 条件驱动听证：不再依赖第几个月
  s = reducer(s, { type: 'DEBUG_SET', patch: { stage: 4, evidence: ['E01', 'E02', 'E03'] } });
  s = reducer(s, { type: 'REQUEST_HEARING' });
  ok(s.phase === 'hearing', '证据齐备后进入仙盟听证');
  s = reducer(s, { type: 'SET_ENDING', id: 'wash' });
  ok(s.phase === 'ending' && s.ending === 'wash', '听证选择后进入结局');

  // 旧存档迁移（v1.03 → v1.06）
  const oldSave = {
    version: '1.03', month: 3, day: 8, phase: 'playing', act: 2, stage: 1, tianShi: '火旺',
    resources: { tainted: 77, clean: 45, merit: 12, karma: 9 },
    factions: { tianTiao: 50, magic: 20, alliance: 50, officials: 50, sect: 40 },
    marketRank: 2, sectRank: 1, meritPoints: 0, monthlyMeritGain: 0, monthlyVirtueGain: 0,
    reputation: 0, courierHired: false, beastCaravan: false,
    disciples: [{ id: 'D01', name: '小石头', affinity: 'earth', loyalty: 70, salary: 10, hired: true, rank: 1 }],
    contracts: [{ id: 'OLD', title: '旧契约', faction: 'sect', requiredProduct: 'P02', minQuality: 2,
      quantity: 1, dueMonth: 3, rewardTainted: 100, karmaGain: 0, requiredRank: 1,
      status: 'accepted', preferredEffects: ['huichun'] }],
    products: [{ id: 'P02', name: '清心草·回春', quality: 3, effects: ['huichun'], quantity: 2 }],
    formation: [{ index: 0, element: 'wood', componentId: 'C_WOOD_PLOT' }],
    evidence: [], flags: { seed: 20261124 }, ending: null, log: []
  };
  // v2.50 预览版 P-V17：浏览器侧旧档不再回迁；直接把旧格式档放进槽 1，验证读档时的字段补齐
  delete mockStorage[SLOT_KEY(1)]; delete mockStorage[SLOT_KEY(2)]; delete mockStorage[SLOT_KEY(3)];
  mockStorage[SAVE_KEY] = JSON.stringify(oldSave);
  mockStorage[SLOT_KEY(1)] = JSON.stringify(oldSave);
  s = reducer(s, { type: 'LOAD_GAME' });
  ok(s.version === '2.51' && !s.formation, 'v2.8 旧存档迁移：版本升级为 2.51 且删除 formation');
  ok(Array.isArray(s.alchemyLog) && s.alchemyLog.length === 0, 'v2.3 旧档迁移：补齐炼丹日志');
  ok(s.tianShi === '骄阳灼灵', 'v2.3 旧档迁移：五行天时换算为天气词');
  ok(Object.keys(s.inventory).length === 12 && !!s.brew, '旧存档迁移：补齐 12 味药材与 brew');
  ok(Array.isArray(s.garden) && s.garden.length === 3 && Array.isArray(s.shipments), '旧存档迁移：补齐药圃与在途字段');
  ok(typeof s.day === 'number' && typeof s.heat === 'number' && !!s.contacts, '旧存档迁移：补齐天数/警戒/人脉字段');
  ok(s.resources.clean === 45 && s.contracts[0].status === 'accepted', '旧存档迁移：资源与契约保留');
  ok(s.products[0].name === '解毒丹' && s.products[0].effects[0] === 'huadu', '旧存档迁移：产品名与词条映射');
  ok(s.contracts[0].preferredEffects[0] === 'huadu', '旧存档迁移：契约词条映射');
  // v2.3.4：旧档已有弟子保留，不被「初始无弟子」规则清空
  ok(s.disciples.length === 1 && s.disciples[0].name === '小石头', 'v2.3.4 旧档迁移：已有弟子保留');
  ok(Array.isArray(s.candidates), 'v2.3.4 旧档迁移：补齐候选池字段');

  console.log('\nv2.0 端到端流程');
  s = reducer(s, { type: 'NEW_GAME' });
  s = reducer(s, { type: 'START_PLAY' });
  ok(s.version === '2.51' && s.visitorOrders.length > 0, '新档生成访客订单并初始化 v2.51 状态');
  ok(s.reputationBoard.length === 10, '本地声望榜初始化 10 条');
  // v2.3.4：新开局无弟子；第 2 幕解锁后可招人
  ok(s.disciples.length === 0, 'v2.3.4 新开局：门下无弟子');
  s.stage = 2;
  s.resources.clean = 500;
  s = reducer(s, { type: 'ENSURE_CANDIDATES' });
  ok(s.candidates.length === 3, 'v2.3.4：第 2 幕生成候选池');
  const cand = s.candidates[0];
  const cleanBeforeHire = s.resources.clean;
  s = reducer(s, { type: 'RECRUIT_DISCIPLE', candidateId: cand.id });
  ok(s.disciples.length === 1 && s.disciples[0].name === cand.name, 'v2.3.4：招收弟子入册');
  ok(s.resources.clean === cleanBeforeHire - 100, 'v2.3.4：聘礼扣除 100 香火');

  const visitor = s.visitorOrders.find(o => o.type === 'normal');
  if (visitor) {
    const quotaBefore = s.fulfilledQuota.guild;
    s = reducer(s, {
      type: 'DEBUG_SET',
      patch: {
        products: [{
          id: visitor.productId, name: '丹', quality: visitor.quality,
          effects: [], quantity: 1
        }]
      }
    });
    s = reducer(s, { type: 'CLAIM_VISITOR', id: visitor.id });
    ok(s.fulfilledQuota.guild === quotaBefore, '访客单完全隔离：不占榜文额度');
    ok(s.stats.fulfilledTotal >= 1, '访客单计入履约总数');
  }

  s = reducer(s, {
    type: 'DEBUG_SET',
    patch: {
      contracts: [{
        id: 'HIGH', title: '高价值密契', faction: 'ghost', requiredProduct: 'P05',
        minQuality: 4, quantity: 1, dueMonth: s.month, rewardTainted: 400,
        karmaGain: 0, requiredRank: 1, status: 'accepted', preferredEffects: [], highValue: true
      }],
      products: [{ id: 'P05', name: '暴烈丹', quality: 4, effects: [], quantity: 2 }]
    }
  });
  s = reducer(s, { type: 'DISPATCH', contractIds: ['HIGH'], courier: 'paper', route: 'long', escort: true });
  ok(s.shipments.some(sh => sh.escort === true && sh.trusteed === false), '高价值契约可选择亲自押送');
  ok(s.shipments.every(sh => sh.productIds.every(id => id.startsWith('P'))), '押送运单的 productIds 仍是产品 id');

  s = reducer(s, { type: 'NEW_GAME' });
  s = reducer(s, { type: 'START_PLAY' });
  s = reducer(s, { type: 'DEBUG_SET', patch: { stage: 5 } });
  s = reducer(s, { type: 'SET_ENDING', id: 'wash' });
  ok(s.phase === 'office' && s.ending === 'wash', '洗冤结局后进入仙盟任职层而非直接锁死');
  s = reducer(s, { type: 'SET_OFFICE', role: 'regulator' });
  ok(s.office?.role === 'regulator' && s.phase === 'office', '任职层可选择职位');
  s = reducer(s, { type: 'DECLARE_ENDING' });
  ok(s.phase === 'ending', '任职中可主动宣告终局');

  s = reducer(s, { type: 'NEW_GAME' });
  s = reducer(s, { type: 'START_PLAY' });
  s = reducer(s, { type: 'DEBUG_SET', patch: { stage: 5 } });
  s = reducer(s, { type: 'SET_ENDING', id: 'demon' });
  ok(s.phase === 'ending', '投魔结局不进入任职层');

  console.log('\nv2.1 交期与逾期');
  s = reducer(s, { type: 'NEW_GAME' });
  s = reducer(s, { type: 'START_PLAY' });
  s = reducer(s, { type: 'DEBUG_SET', patch: {
    month: 3, day: 10, reputation: 50,
    contracts: [{
      id: 'CT_OLD', title: '商会旧单', faction: 'guild', requiredProduct: 'P03',
      minQuality: 3, quantity: 1, dueMonth: 2, rewardTainted: 200, karmaGain: 0,
      requiredRank: 1, status: 'accepted', preferredEffects: [], loyal: false
    }],
    products: [{ id: 'P03', name: '回气丹', quality: 4, effects: [], quantity: 2 }]
  } });
  s = reducer(s, { type: 'DISPATCH', contractIds: ['CT_OLD'], courier: 'paper', route: 'short' });
  ok(s.shipments.length === 1, 'v2.1：逾期契约可正常发货');
  s = reducer(s, { type: 'DEBUG_SET', patch: { shipments: s.shipments.map(x => ({ ...x, presetSuccess: true })) } });
  const repBeforeOverdue = s.reputation;
  const taintedBeforeOverdue = s.resources.tainted;
  let guard2 = 0;
  while (s.shipments.length > 0 && guard2++ < 15) {
    const sh2 = s.shipments[0];
    if (sh2.pendingEvent) s = reducer(s, { type: 'RESOLVE_JOURNEY', choiceId: 'show' });
    else s = reducer(s, { type: 'RESOLVE_ARRIVAL', shipmentId: sh2.id });
  }
  ok(s.contracts.find(c => c.id === 'CT_OLD').status === 'done', 'v2.1：逾期运单抵达按折价成交');
  ok(s.reputation === repBeforeOverdue - 5, 'v2.1：逾期抵达声望 -5');
  ok(s.resources.tainted > taintedBeforeOverdue, 'v2.1：逾期抵达仍获半价报酬');

  // 月底结算：交期已过作废、未到期跨月保留
  s = reducer(s, { type: 'DEBUG_SET', patch: { day: 30, reputation: 50, contracts: [
    { id: 'CT_LATE', title: '宗门迟单', faction: 'sect', requiredProduct: 'P01',
      minQuality: 2, quantity: 1, dueMonth: 2, rewardTainted: 100, karmaGain: 0,
      requiredRank: 1, status: 'accepted', preferredEffects: [], loyal: false },
    { id: 'CT_FUT', title: '商会远单', faction: 'guild', requiredProduct: 'P03',
      minQuality: 3, quantity: 1, dueMonth: 6, rewardTainted: 100, karmaGain: 0,
      requiredRank: 1, status: 'accepted', preferredEffects: [], loyal: false }
  ] } });
  const repBeforeAudit = s.reputation;
  s = reducer(s, { type: 'RUN_AUDIT' });
  ok(s.contracts.find(c => c.id === 'CT_LATE').status === 'expired', 'v2.1：交期已过的契约月底作废');
  ok(s.contracts.find(c => c.id === 'CT_FUT').status === 'accepted', 'v2.1：交期未到的契约跨月保留');
  ok(s.reputation <= repBeforeAudit - 5, 'v2.1：逾期作废声望 -5（月末事件可能有额外增减）');

  // ===== v2.3 端到端 =====
  console.log('\nv2.3 端到端流程');
  s = reducer(s, { type: 'NEW_GAME' });
  s = reducer(s, { type: 'START_PLAY' });
  s = reducer(s, { type: 'DEBUG_SET', patch: {
    codex: ['P_P01'],
    inventory: { ...s.inventory, HERB_BILIANZI: 0, HERB_HANTINGCAO: 0,
      HERB_GANLUGEN: 0, HERB_YUNLING: 0, HERB_NINGLU: 0 },
    resources: { ...s.resources, clean: 1000 }
  } });
  const cleanBefore23 = s.resources.clean;
  s = reducer(s, { type: 'APPLY_RECIPE', codexId: 'P_P01', autoBuy: true });
  ok(s.brew.inputs.length === 6 && s.resources.clean < cleanBefore23,
    'v2.3：一键配料自动购药后投料完整且扣款');
  s = reducer(s, { type: 'CRAFT' });
  ok(s.alchemyLog.length === 1, 'v2.3：开炉后炼丹记录新增一条');
  const logEntry = s.alchemyLog[0];
  ok(logEntry.month === s.month && typeof logEntry.success === 'boolean',
    'v2.3：炼丹记录含日期与成败');
  ok(!logEntry.success || s.products.some(p => p.id === logEntry.productId),
    'v2.3：成功时成品入货卷');

  s = reducer(s, { type: 'DEBUG_SET', patch: {
    products: [{ id: 'P01', name: '清心丹', quality: 4, effects: [], quantity: 5 }],
    contracts: [{ id: 'CT_V23', title: 'v23 测试契约', faction: 'sect', requiredProduct: 'P01',
      minQuality: 2, quantity: 1, dueMonth: 6, rewardTainted: 100, karmaGain: 0,
      requiredRank: 1, status: 'accepted', preferredEffects: [] }],
    shipments: []
  } });
  s = reducer(s, { type: 'DISPATCH', contractIds: ['CT_V23'], courier: 'paper', route: 'long' });
  ok(s.shipments.length === 1, 'v2.3：首次发货成功');
  const blocked = reducer(s, { type: 'DISPATCH', contractIds: ['CT_V23'], courier: 'paper', route: 'long' });
  ok(blocked === s, 'v2.3：在途契约二次发货被 reducer 拒绝');
  const shipId = s.shipments[0].id;
  s = reducer(s, { type: 'RESOLVE_ARRIVAL', shipmentId: shipId });
  ok(s.shipments.length === 0 && ['done', 'failed'].includes(s.contracts.find(c => c.id === 'CT_V23').status),
    'v2.3：结算后运单移除且契约状态正确');
  s = reducer(s, { type: 'LOAD_GAME' });
  ok(s.alchemyLog.length === 1, 'v2.3：炼丹记录随存档持久化');

  // ===== v2.3.1 BUGFIX 端到端：发 1 单只减 1 个成品 =====
  console.log('\nv2.3.1 成品扣货端到端');
  // 炼成 3 个同种成品 + 3 张已接契约（quantity=1）
  s = reducer(s, { type: 'DEBUG_SET', patch: {
    products: [{ id: 'P02', name: '解毒丹', quality: 3, effects: [], quantity: 3 }],
    contracts: [0, 1, 2].map(i => ({
      id: `CT_BF${i}`, title: `v231契约${i}`, faction: 'sect', requiredProduct: 'P02',
      minQuality: 2, quantity: 1, dueMonth: 9, rewardTainted: 100, karmaGain: 0,
      requiredRank: 1, status: 'accepted', preferredEffects: []
    })),
    shipments: []
  } });
  const bfContract = s.contracts.filter(c => c.id.startsWith('CT_BF'));
  ok(bfContract.length === 3 && s.products[0].quantity === 3, 'v2.3.1：测试前置状态就绪（成品 3 / 契约 3）');
  // 发第 1 单：3 → 2
  s = reducer(s, { type: 'DISPATCH', contractIds: ['CT_BF0'], courier: 'paper', route: 'long' });
  ok(s.products.length === 1 && s.products[0].quantity === 2,
    'v2.3.1：发货 1 单后成品 3→2（非 3→1，双重扣货已修复）');
  // 抵达后不再扣：仍 2
  const bfShip0 = s.shipments.find(x => x.contractIds?.includes('CT_BF0'));
  s = reducer(s, { type: 'RESOLVE_ARRIVAL', shipmentId: bfShip0.id });
  ok(s.products[0].quantity === 2, 'v2.3.1：抵达后成品仍为 2（不再二次扣减）');
  // 连发 2 单：2 → 1 → 0
  s = reducer(s, { type: 'DISPATCH', contractIds: ['CT_BF1'], courier: 'paper', route: 'long' });
  ok(s.products[0].quantity === 1, 'v2.3.1：第 2 单后成品 2→1');
  s = reducer(s, { type: 'DISPATCH', contractIds: ['CT_BF2'], courier: 'paper', route: 'long' });
  ok(s.products.length === 0, 'v2.3.1：第 3 单后成品 1→0');
  // 日志与库存解耦：清空库存不影响之前的炼丹记录
  ok(s.alchemyLog.length === 1, 'v2.3.1：成品归零后炼丹日志仍保留（日志与库存解耦）');

  ok(!!mockStorage[SAVE_KEY], '存档写入正常');

  // ===== v2.3.3 BUGFIX：读档不得丢弃运单上挂起的途中事件 =====
  {
    const st = reducer(initialGameState(), { type: 'NEW_GAME' });
    st.phase = 'playing';
    st.shipments = [{
      id: 'SH_PEND', contractId: 'CT_P', contractIds: ['CT_P'], courier: 'paper', route: 'long',
      productIds: ['P02'], departDay: 1, totalDays: 4, elapsedDays: 1, presetSuccess: true,
      note: '', pendingEvent: {
        id: 'ev_bandit', title: '山匪劫掠', text: '山道上跳出一伙匪人。',
        options: [{ id: 'drop', label: '弃货（损失 1 份）', effects: { cargo: -1 } }]
      },
      haggled: false, escort: false, trusteed: false, arrivalMonth: 1, arrivalDay: 5
    }];
    // v2.5：写入槽位1后按槽位读档（LOAD_GAME 现在走 lastSlot）
    mockStorage[SAVE_KEY] = JSON.stringify(st);
    mockStorage[SLOT_KEY(1)] = JSON.stringify(st);
    const loaded = reducer(st, { type: 'LOAD_GAME_SLOT', slot: 1 });
    const ship = loaded.shipments.find(s => s.id === 'SH_PEND');
    ok(!!ship && !!ship.pendingEvent && ship.pendingEvent.id === 'ev_bandit',
      'v2.3.3：读档保留运单挂起的途中事件（不再被 migrate 清空）');
    ok(loaded.flags.pendingJourney === true, 'v2.3.3：读档后 pendingJourney 标记同步为 true');
    // 结构不合法的事件应被清掉
    const bad = { ...st, shipments: [{ ...st.shipments[0], pendingEvent: { id: 'x' } }] };
    mockStorage[SAVE_KEY] = JSON.stringify(bad);
    mockStorage[SLOT_KEY(1)] = JSON.stringify(bad);
    const loadedBad = reducer(bad, { type: 'LOAD_GAME_SLOT', slot: 1 });
    ok(!loadedBad.shipments[0].pendingEvent, 'v2.3.3：结构不合法的事件在读档时被清理');
  }

  // ===== v2.5 多存档 / 自由经营 / 结局快照 / 旧档迁移 =====
  console.log('\nv2.5 多存档与自由经营');
  {
    // 清理槽位，从干净状态开始
    for (let n = 1; n <= 3; n++) { delete mockStorage[SLOT_KEY(n)]; delete mockStorage[ENDING_KEY(n)]; }
    let a = reducer(initialGameState(), { type: 'NEW_GAME', slot: 1 });
    ok(a.saveSlot === 1 && !!mockStorage[SLOT_KEY(1)], 'v2.5 CR-08：新开一局写入槽位1');
    a = reducer(a, { type: 'DEBUG_SET', patch: { month: 7, day: 12, stage: 3, act: 3 } });
    saveSlotHelper(a, 1);
    let b = reducer(initialGameState(), { type: 'NEW_GAME', slot: 2 });
    ok(b.saveSlot === 2 && !!mockStorage[SLOT_KEY(2)], 'v2.5 CR-08：另一局写入槽位2且互不干扰');
    ok(listSlots().filter(x => x.month > 0).length >= 2, 'v2.5 CR-08：槽位摘要列出两个存档');
    ok(lastSlot() === 2, 'v2.5 CR-09：最近使用槽位记录为2');
    a = reducer(a, { type: 'LOAD_GAME_SLOT', slot: 1 });
    ok(a.month === 7 && a.day === 12 && a.saveSlot === 1, 'v2.5 CR-08：从槽位1读回进度正确');
    // 结局快照：终局时自动写独立键（SET_ENDING 在 playing 阶段可用）
    a = reducer(a, { type: 'DEBUG_SET', patch: { phase: 'playing' } });
    a = reducer(a, { type: 'SET_ENDING', id: 'wash' });
    ok(!!a.endingSnapshot && a.endingSnapshot.ending === 'wash', 'v2.5 CR-07：结局落定生成快照对象');
    ok(!!mockStorage[ENDING_KEY(1)] && listEndingSnapshots().some(x => x.slot === 1),
      'v2.5 CR-07：结局快照写入独立键并可列出');
    // 自由经营：解除终局锁、保留数据，不覆盖快照
    const monthAtEnd = a.month;
    a = reducer(a, { type: 'FREE_ROAM' });
    ok(a.phase === 'playing' && a.freeRoam === true && a.month === monthAtEnd,
      'v2.5 CR-07：自由经营回到账房且保留月数与资源');
    ok(!!mockStorage[ENDING_KEY(1)], 'v2.5 CR-07：自由经营不覆盖结局快照');
    a = reducer(a, { type: 'DEBUG_SET', patch: { evidence: ['E01', 'E02', 'E03'] } });
    a = reducer(a, { type: 'REQUEST_HEARING' });
    ok(a.phase === 'hearing', 'v2.5 CR-07：自由经营下可再次申请听证');
    // 结局快照读档
    const snapState = reducer(a, { type: 'LOAD_ENDING_SNAPSHOT', slot: 1 });
    ok(snapState.phase === 'ending' && snapState.ending === 'wash', 'v2.5 CR-07：可从结局快照回放结局');
    // 关闭自动存档：reducer 内 saveGame 写当前槽位
    let c = reducer(initialGameState(), { type: 'NEW_GAME', slot: 3 });
    c = reducer(c, { type: 'DEBUG_SET', patch: { month: 11, day: 4 } });
    ok(!!mockStorage[SLOT_KEY(3)], 'v2.5 CR-09：每次操作后自动写入当前槽位3');
    // 旧档迁移：单键存档 → 槽位1（已存在则不覆盖）
    const beforeSlot1 = mockStorage[SLOT_KEY(1)];
    migrateLegacySave();
    ok(mockStorage[SLOT_KEY(1)] === beforeSlot1, 'v2.5 CR-08：旧档迁移不覆盖已有槽位1');
  }

  // v2.7 功德堂消业流程
  {
    let s = reducer(initialGameState(), { type: 'NEW_GAME', slot: 2 });
    s = reducer(s, { type: 'FREE_ROAM' });
    s = reducer(s, { type: 'DEBUG_SET', patch: { resources: { ...s.resources, tainted: 400, clean: 300, karma: 70 } } });
    const k0 = s.resources.karma, q0 = s.absolveUsed;
    s = reducer(s, { type: 'DO_MERIT', actionId: 'merit_confess' });
    ok(s.resources.karma === k0 - 10, 'v2.7 E2E：诵经悔过业障 70→60');
    ok(s.absolveUsed === q0 + 10, 'v2.7 E2E：消业额度占用 +10');
    ok(s.log.some(l => l.includes('诵经悔过') && l.includes('业障 -10')), 'v2.7 E2E：日志含消业记录');

    // 初始额度 30：做完诵经悔过（占 10）后仅剩 20，礼忏大典（占 25）应被额度拒绝
    const k1 = s.resources.karma;
    s = reducer(s, { type: 'DO_MERIT', actionId: 'merit_ritual' });
    ok(s.resources.karma === k1, 'v2.7 E2E：剩余额度不足时礼忏大典被拒绝');
    ok(s.log.some(l => l.includes('消业额度已尽')), 'v2.7 E2E：额度不足有提示日志');

    // 再消一次小的：10+10=20，刚好用尽额度
    const k2 = s.resources.karma;
    s = reducer(s, { type: 'DO_MERIT', actionId: 'merit_confess' });
    ok(s.resources.karma === k2 - 10, 'v2.7 E2E：额度内可继续诵经悔过（业障 60→50）');
    ok(s.absolveUsed === 20, 'v2.7 E2E：累计消业额度 20（用尽）');

    // 第三次：20+10=30 刚好用满额度（功德 8 仍不足以提额），可执行
    const k3 = s.resources.karma;
    s = reducer(s, { type: 'DO_MERIT', actionId: 'merit_confess' });
    ok(s.resources.karma === k3 - 10, 'v2.7 E2E：额度刚好用满（业障 50→40）');
    ok(s.absolveUsed === 30, 'v2.7 E2E：累计消业额度 30（满）');
    // 第四次：30+10 > 30，应被拒
    const k4 = s.resources.karma;
    s = reducer(s, { type: 'DO_MERIT', actionId: 'merit_confess' });
    ok(s.resources.karma === k4, 'v2.7 E2E：额度满后再消业无效');

    // 账期重置后可做大消业：把 karma 调回 70、额度已重置
    s = reducer(s, { type: 'RUN_AUDIT' });
    ok(s.absolveUsed === 0, 'v2.7 E2E：账期后消业额度重置');
    s = reducer(s, { type: 'DEBUG_SET', patch: { resources: { ...s.resources, tainted: 400, clean: 300, karma: 70 } } });
    s = reducer(s, { type: 'DO_MERIT', actionId: 'merit_ritual' });
    ok(s.resources.karma === 45, 'v2.7 E2E：新月份额度足够，礼忏大典业障 70→45');
    ok(s.log.some(l => l.includes('礼忏大典')), 'v2.7 E2E：日志含礼忏大典记录');
  }

  // v2.8 弟子解聘 + 访客交货可用性
  {
    let s = reducer(initialGameState(), { type: 'NEW_GAME', slot: 3 });
    s = reducer(s, { type: 'FREE_ROAM' });
    const order = {
      id: 'V_E2E', type: 'normal', visitorName: '测试访客', productId: 'P01',
      quality: 3, quantity: 1, price: 100, expireDay: 8, createdMonth: 1
    };
    s = reducer(s, {
      type: 'DEBUG_SET',
      patch: {
        day: 5, stage: 2,
        disciples: [
          { id: 'D_A', name: '甲弟子', affinity: 'wood', salary: 20, hired: true, rank: 1 },
          { id: 'D_B', name: '乙弟子', affinity: 'fire', salary: 20, hired: true, rank: 2 }
        ],
        trusteeship: [
          { discipleId: 'D_A', kind: 'purchase', pref: {}, lastTarget: '', task: { label: '采购甘露根', etaDays: 1, status: '采购中' }, recentFail: '' }
        ],
        visitorOrders: [order],
        products: [{ id: 'P01', name: '清心丹', quality: 4, effects: [], quantity: 1 }]
      }
    });
    const dismissed = reducer(s, { type: 'DISMISS_DISCIPLE', discipleId: 'D_A' });
    ok(dismissed.disciples.length === 1 && dismissed.trusteeship.length === 0,
      'v2.8 E2E：解聘后弟子与托管同步移除');
    ok(dismissed.log.some(l => l.includes('解聘灵仆：甲弟子')), 'v2.8 E2E：解聘写入日志');

    const claimed = reducer(s, { type: 'CLAIM_VISITOR', id: order.id });
    ok(claimed.resources.tainted === s.resources.tainted + order.price
      && !claimed.visitorOrders.some(o => o.id === order.id), 'v2.8 E2E：库存达标可交货');
    const low = reducer(s, {
      type: 'DEBUG_SET', patch: { products: [{ id: 'P01', name: '清心丹', quality: 2, effects: [], quantity: 1 }] }
    });
    const blocked = reducer(low, { type: 'CLAIM_VISITOR', id: order.id });
    ok(blocked.resources.tainted === low.resources.tainted
      && blocked.visitorOrders.some(o => o.id === order.id), 'v2.8 E2E：品质不足交货被拒');
  }

  // 辅助：把状态写入指定槽位（模拟关闭窗口自动存档）
  function saveSlotHelper(st, slot) {
    mockStorage[SLOT_KEY(slot)] = JSON.stringify(st);
    mockStorage[SAVE_KEY] = JSON.stringify(st);
  }

  // ===== v2.19 修改意见7 端到端 =====
  console.log('\nv2.19 榜文墙跨月补给与过期作废');
  {
    s = reducer(s, { type: 'NEW_GAME' });
    s = reducer(s, { type: 'START_PLAY' });
    ok(s.contracts.length === 15, `v2.19：开局生成 ${s.contracts.length} 份榜文（每类 5 份）`);

    // 连续 12 个月月末结算：榜文墙不得空
    let emptyMonths = 0;
    let staleSeen = 0;
    let cur = s;
    for (let m = 1; m <= 12; m++) {
      cur = reducer(cur, { type: 'DEBUG_SET', patch: { day: 30 } });
      cur = reducer(cur, { type: 'RUN_AUDIT' });
      const avail = cur.contracts.filter(c => c.status === 'available' && c.dueMonth >= cur.month);
      const byFaction = ['sect', 'guild', 'ghost'].map(f => avail.filter(c => c.faction === f).length);
      if (avail.length === 0 || byFaction.some(n => n === 0)) emptyMonths++;
      if (cur.contracts.some(c => c.status === 'available' && c.dueMonth < cur.month)) staleSeen++;
    }
    ok(emptyMonths === 0, `v2.19：连续 12 个月榜文墙每类恒有可接榜文（空月 ${emptyMonths}）`);
    ok(staleSeen === 0, 'v2.19：榜文墙不残留交期已过的可接榜文');

    // 进入榜文墙触发刷新（ENTER_BOARD）
    const entered = reducer(cur, { type: 'ENTER_BOARD' });
    const availAfter = entered.contracts.filter(c => c.status === 'available' && c.dueMonth >= entered.month);
    ok(availAfter.length > 0 && entered.day === cur.day,
      'v2.19：ENTER_BOARD 刷新榜文且不耗天');

    // 交期已过的未接榜文 → 直接作废，不惩罚
    const staleState = reducer(entered, { type: 'DEBUG_SET', patch: {
      reputation: 50,
      contracts: [{
        id: 'CT_V219_STALE', title: '过期榜文', faction: 'sect', requiredProduct: 'P01',
        minQuality: 1, quantity: 1, dueMonth: entered.month - 1, rewardTainted: 100, karmaGain: 0,
        requiredRank: 1, status: 'available', preferredEffects: [], loyal: false
      }]
    } });
    const afterStale = reducer(staleState, { type: 'ENTER_BOARD' });
    ok(afterStale.contracts.find(c => c.id === 'CT_V219_STALE').status === 'expired',
      'v2.19：交期已过的未接榜文进入榜文墙即作废');
    ok(afterStale.reputation === 50,
      'v2.19：未接榜文作废不扣声望（不施加逾期罚则）');

    // 已接榜文逾期罚则保留（v2.1 CR-02 回归红线）
    const acceptedOverdue = reducer(afterStale, { type: 'DEBUG_SET', patch: {
      reputation: 50,
      contracts: [{
        id: 'CT_V219_ACC', title: '已接逾期', faction: 'sect', requiredProduct: 'P01',
        minQuality: 1, quantity: 1, dueMonth: entered.month - 1, rewardTainted: 100, karmaGain: 0,
        requiredRank: 1, status: 'accepted', preferredEffects: [], loyal: false
      }]
    } });
    const audited = reducer(reducer(acceptedOverdue, { type: 'DEBUG_SET', patch: { day: 30 } }), { type: 'RUN_AUDIT' });
    ok(audited.contracts.find(c => c.id === 'CT_V219_ACC').status === 'expired'
      && audited.reputation <= 45,
      'v2.19：已接榜文逾期仍月末作废并声望 -5（回归红线保留）');
  }

  // ===== v2.20：死事件 / 叛门效果通道 =====
  {
    const st = JSON.parse(JSON.stringify(s));
    st.stage = 2;
    st.disciples = [{ id: 'D_TEST', name: '测试', affinity: 'wood', salary: 0, hired: true, rank: 1 }];
    st.month = 4;
    st.flags.pendingEventId = 'ev_betrayal';
    st.flags.pendingBetrayal = false;
    const cleanBefore = st.resources.clean;
    const allyBefore = st.factions.alliance;
    const resolvedState = reducer(st, { type: 'RESOLVE_EVENT', optionId: 'chase' });
    ok(resolvedState.resources.clean === Math.max(0, cleanBefore - 20),
      'v2.20 CR-04：叛门「托散修盟追回」扣香火 20');
    ok(resolvedState.factions.alliance === Math.min(100, allyBefore + 5),
      'v2.20 CR-04：叛门「托散修盟追回」散修盟 +5');
    ok(resolvedState.flags.pendingEventId === '', 'v2.20 CR-04：事件弹窗已清除');

    // 旧档残留 pendingBetrayal 也走统一通道
    const st2 = JSON.parse(JSON.stringify(s));
    st2.flags.pendingEventId = '';
    st2.flags.pendingBetrayal = true;
    const clean2 = st2.resources.clean;
    const resolvedLegacy = reducer(st2, { type: 'RESOLVE_EVENT', optionId: 'chase' });
    ok(resolvedLegacy.resources.clean === Math.max(0, clean2 - 20)
      && resolvedLegacy.flags.pendingBetrayal === false,
      'v2.20 CR-04：旧档 pendingBetrayal 选项效果生效且标记清除');
  }


  // ===== v2.21：槽位 6 / 静修 / 许愿池 / 借贷月度 =====
  {
    const st = JSON.parse(JSON.stringify(s));
    st.phase = 'playing'; st.day = 5; st.flags = { ...st.flags };
    st.resources.tainted = 0;
    const rested = reducer(st, { type: 'REST_DAYS', days: 3 });
    ok(rested.day === 8, 'v2.21 CR-05：静修 3 天后天数 +3');
    ok(!!rested.flags.restSummary, 'v2.21 CR-05：静修摘要写入 flags');

    const ws = JSON.parse(JSON.stringify(s));
    ws.phase = 'playing'; ws.flags = { ...ws.flags, canBuildWishingWell: true };
    ws.resources.clean = 300;
    const built = reducer(ws, { type: 'BUILD_WISHING_WELL' });
    ok(built.flags.wishingWellBuilt === true, 'v2.21 CR-06：许愿池修建成功');
    const ws2 = JSON.parse(JSON.stringify(built));
    ws2.resources.tainted = 1000; ws2.resources.clean = 0;
    const meritDone = reducer(ws2, { type: 'DO_MERIT', actionId: 'merit_bridge' });
    ok(meritDone.resources.clean === 128, 'v2.21 CR-06：许愿池后修灵桥香火 128');

    const loanState = JSON.parse(JSON.stringify(s));
    loanState.phase = 'playing';
    loanState.resources.clean = 0;
    loanState.contacts.magicPatron = 50;
    loanState.reliefUsed.loanCount = 0;
    loanState.debt = null;
    const loan = reducer(loanState, { type: 'TAKE_LOAN' });
    ok(loan.reliefUsed.loanCount === 1, 'v2.21 CR-07：借贷计数 +1');
  }

  // v2.25 CR-05：撤令端到端（已接可撤 + 惩罚；在途不可撤）
  {
    const cs = initialGameState();
    cs.phase = 'playing'; cs.month = 7; cs.day = 10;
    cs.reputation = 50;
    cs.factions.magic = 50; cs.factions.sect = 50; cs.factions.officials = 50;
    cs.contracts = [{
      id: 'CT_E2E_CANCEL', title: '端到端撤令测试', faction: 'ghost', requiredProduct: 'P05',
      minQuality: 4, quantity: 1, dueMonth: 10, rewardTainted: 420, karmaGain: 15,
      requiredRank: 1, status: 'accepted', preferredEffects: []
    }];
    cs.shipments = [];
    const after = reducer(cs, { type: 'CANCEL_CONTRACT', id: 'CT_E2E_CANCEL' });
    ok(after.contracts[0].status === 'cancelled' && after.reputation === 47 && after.factions.magic === 48,
      'v2.25 CR-05：E2E 撤令后 status=cancelled、声望 -3、鬼市关系 -2');

    const transit = JSON.parse(JSON.stringify(cs));
    transit.shipments = [{
      id: 'SH_E2E', contractIds: ['CT_E2E_CANCEL'], contractId: 'CT_E2E_CANCEL', failed: false,
      courier: 'paper', route: 'long', productIds: ['P05'], departDay: 10, totalDays: 3,
      elapsedDays: 0, presetSuccess: true, pendingEvent: null, escort: false, trusteed: false,
      payloads: [{ productId: 'P05', quality: 4, effects: [], qty: 1 }]
    }];
    const afterT = reducer(transit, { type: 'CANCEL_CONTRACT', id: 'CT_E2E_CANCEL' });
    ok(afterT.contracts[0].status === 'accepted' && afterT.reputation === 50,
      'v2.25 CR-05：E2E 在途契约不可撤');
  }

  // v2.32 V32-07：托管整月净现金流为正 + 月费只扣一次 + 分成随实际产出浮动
  // 口径：整月结束时，托管相关香火支出 = baseFee×阶段系数 + 分成 + 任职保证金，
  //       **不含弟子 salary 的二次扣款**（双扣修复前会是 100，修复后是 80）。
  {
    let s = reducer(initialGameState(), { type: 'NEW_GAME', slot: 3 });
    s = reducer(s, { type: 'FREE_ROAM' });
    s = reducer(s, {
      type: 'DEBUG_SET',
      patch: {
        day: 1, month: 1, stage: 2, blackMarketNoticeDay: 1,
        flags: { pendingJourney: false, pendingEventId: '', pendingArrival: [], pendingBlackMarket: '', pendingSeasonLine: '' },
        resources: { tainted: 0, clean: 300, merit: 60, karma: 0 },
        factions: { alliance: 100, sect: 100, magic: 0, officials: 0, tianTiao: 0 },
        monthlyMeritGain: 100, monthlyVirtueGain: 100,
        disciples: [{ id: 'D_CF', name: '托管弟子', affinity: 'wood', salary: 20, hired: true, rank: 1 }],
        trusteeship: [{
          discipleId: 'D_CF', kind: 'purchase', pref: {}, lastTarget: '',
          task: { label: '空闲', etaDays: 0, status: '空闲' }, recentFail: ''
        }],
        inventory: { HERB_ZIXIAOZHI: 0, HERB_GUYUANSHEN: 0, HERB_GANLUGEN: 3, HERB_YUNLING: 2, HERB_NINGLU: 1 }
      }
    });
    const clean0 = s.resources.clean;
    // v2.47 V47-06：采购动作改为按天执行，分成在动作发生当天累积、账期扣完即清零，
    // 因此必须在账期到来之前捕获分成快照。
    let shareBeforeAudit = 0;
    // 逐日推进到月末（清事件挂起，避免静修被途中事件打断）
    for (let i = 0; i < 40; i++) {
      s = reducer(s, {
        type: 'DEBUG_SET',
        patch: {
          flags: {
            ...s.flags, pendingEventId: '', pendingJourney: false, pendingJourneyResult: '',
            pendingBlackMarket: '', pendingSeasonLine: '', pendingRaid: false, pendingAuditResult: ''
          }
        }
      });
      const m0 = s.month;
      const sh = s.flags.pendingTrusteeShare ?? {};
      if ((sh.purchase ?? 0) > 0) shareBeforeAudit = sh.purchase;
      s = reducer(s, { type: 'REST_DAYS', days: 1, toMonthEnd: false });
      if (s.month !== m0) break;
    }
    const feeEntry = (s.monthLog ?? []).find(e => e.title === '月初账期');
    const feeText = feeEntry?.result ?? '';
    const fee = Number((feeText.match(/香火 -(\d+)/) ?? [])[1] ?? 0);
    // v2.47 V47-06：动作改到本月各天执行后，分成属于本月产出，本月账期一并扣除
    const trusteePart = Number((feeText.match(/托管 (\d+)/) ?? [])[1] ?? 0);
    ok(s.month === 2, 'v2.32 V32-07：托管整月推进到第 2 月（账期已跑）');
    ok(trusteePart === 40,
      `V43-19：整月只扣一次托管月费（采购 40），未叠加弟子 salary 20（${feeText || '无账期记录'}）`);
    ok(s.resources.clean === clean0 - fee && s.resources.clean > 0,
      `v2.32 V32-07：整月净现金流不为负（香火 ${clean0} → ${s.resources.clean}，支出 ${fee}）`);
    ok(shareBeforeAudit > 0,
      `v2.32 V32-07：分成随实际产出浮动（采购分成 ${shareBeforeAudit.toFixed(2)} = 成功次数 × 药材成本 × 5%）`);
    ok(Object.values(s.inventory).some(v => (v ?? 0) > 0),
      'v2.32 V32-07：托管采购有真实产出入库');
  }


  // ===== v2.33 V33-06：静修挂起 → 处理后自动续跑到期 =====
  {
    let s2 = reducer(initialGameState(), { type: 'NEW_GAME' });
    s2 = reducer(s2, { type: 'START_PLAY' });
    const day0 = s2.day;
    // 注入「静修 10 天、走到第 3 天遇事中断」的运行期状态
    s2 = reducer(s2, { type: 'DEBUG_SET', patch: {
      day: day0 + 3,
      flags: {
        ...s2.flags,
        restResume: { planned: 10, done: 3, toMonthEnd: false, startMonth: s2.month, startDay: day0 },
        pendingJourney: true,
      },
    } });
    ok(!!s2.flags.restResume, 'V33-06：静修挂起时剩余天数写回 restResume');
    // 玩家处理完挂起 → reducer 自动续跑剩余 7 天
    const cleared = reducer(s2, { type: 'DEBUG_SET', patch: { flags: {
      ...s2.flags,
      pendingEventId: '', pendingJourney: false, pendingJourneyResult: [],
      pendingArrival: [], pendingRaid: false, pendingBlackMarket: '',
      pendingSeasonLine: '', pendingAuditResult: '', pendingStage: false,
      pendingStageHint: false, pendingBetrayal: false,
    } } });
    ok(!cleared.flags.restResume, 'V33-06：挂起清空后 restResume 被消费');
    ok(String(cleared.flags.restSummary ?? '').includes('实过 10 日'),
      `V33-06：静修续跑走到原定到期（${cleared.flags.restSummary}）`);
    ok(!String(cleared.flags.restSummary ?? '').includes('因中途事件提前结束'),
      'V33-06：最终到期按完整结束表述');
    ok(cleared.day === day0 + 10,
      `V33-06：续跑推进了剩余 7 天（day ${day0} → ${cleared.day}）`);
  }

  // ===== v2.33 V33-07：途中事件单弹窗二段式 =====
  {
    let s3 = reducer(initialGameState(), { type: 'NEW_GAME' });
    s3 = reducer(s3, { type: 'START_PLAY' });
    const journeyEv = {
      id: 'ev_check', title: '路引稽查', text: '关卡要查路引。',
      options: [
        { id: 'show', label: '出示路引', effects: { days: 1 } },
        { id: 'bribe', label: '塞点银子', effects: { clean: -5 } },
      ],
    };
    s3.shipments = [{
      id: 'S_V33', contractId: 'C_V33', courier: 'paper', route: 'short',
      productIds: ['P01'], departDay: s3.day, totalDays: 3, elapsedDays: 0,
      presetSuccess: true, pendingEvent: journeyEv,
    }];
    const after = reducer(s3, { type: 'RESOLVE_JOURNEY', choiceId: journeyEv.options[0].id });
    ok(Array.isArray(after.flags.pendingJourneyResult) && after.flags.pendingJourneyResult.length > 0,
      'V33-07：点选后结果写进 pendingJourneyResult（不再叠第二个模态）');
    ok(!after.shipments.find(x => x.id === 'S_V33')?.pendingEvent,
      'V33-07：点选后运单 pendingEvent 已清空');
    const dismissed = reducer(after, { type: 'DISMISS_JOURNEY_RESULT' });
    ok(!dismissed.flags.pendingJourneyResult?.length,
      'V33-07：「继续」关闭后结果清空');
  }

  // ===== v2.39 V39-02~28：阻断性修复与交叉场景 =====
  {
    const b = reducer(initialGameState(), { type: 'NEW_GAME' });
    const ready = reducer(b, { type: 'DEBUG_SET', patch: {
      phase: 'playing', month: 5,
      stats: { fulfilledTotal: 20, cleanLifetime: 2000 },
      resources: { ...b.resources, merit: 500 }, factions: { ...b.factions, sect: 90 },
      evidence: ['E01']
    } });
    let held = reducer(ready, { type: 'HOLD_STAGE' });
    for (let i = 0; i < 3; i++) held = reducer(held, { type: 'RUN_AUDIT' });
    ok(!!held.flags.pendingStage, 'V39-02：暂缓满 3 个月自动重开阶段弹窗');
    const advanced = reducer(held, { type: 'ADVANCE_STAGE' });
    ok(advanced.stage === 2 && !advanced.stageHold, 'V39-02：推进后暂缓标记解除');
  }
  {
    const b = reducer(initialGameState(), { type: 'NEW_GAME' });
    const ct = { id: 'CT_V39', title: '在途测试榜文', faction: 'guild', requiredProduct: 'P01',
      minQuality: 3, quantity: 1, dueMonth: 1, rewardTainted: 200, karmaGain: 0,
      requiredRank: 1, status: 'accepted', preferredEffects: ['qingxin'], loyal: false };
    const st = reducer(b, { type: 'DEBUG_SET', patch: {
      phase: 'playing', month: 2, reputation: 0, monthlyMeritGain: 100,
      contracts: [ct], shipments: [{ id: 'SH_V39', contractId: 'CT_V39', contractIds: ['CT_V39'],
        courier: 'paper', route: 'long', productIds: ['P01'], departDay: 1, totalDays: 20,
        elapsedDays: 0, presetSuccess: true, pendingEvent: null,
        payloads: [{ productId: 'P01', quality: 5, effects: ['hanye'], qty: 1 }] }]
    } });
    const audited = reducer(st, { type: 'RUN_AUDIT' });
    ok(audited.reputation === 0 && audited.contracts[0].status === 'accepted',
      'V39-03：在途契约跨月不被判逾期');
    const arrived = reducer(audited, { type: 'RESOLVE_ARRIVAL', shipmentId: 'SH_V39' });
    ok(arrived.contracts[0].status === 'done' && arrived.reputation === -5,
      'V39-03：抵达只吃一次逾期折价罚，不再货钱两空');
  }
  {
    const b = reducer(initialGameState(), { type: 'NEW_GAME' });
    const mk = id => ({ id, title: id, faction: 'guild', requiredProduct: 'P01', minQuality: 3,
      quantity: 1, dueMonth: 3, rewardTainted: 200, karmaGain: 0, requiredRank: 1,
      status: 'accepted', preferredEffects: [], loyal: false });
    const st = reducer(b, { type: 'DEBUG_SET', patch: {
      phase: 'playing', reputation: 0,
      factions: { ...b.factions, alliance: 80 },
      flags: { ...b.flags, allianceWitnessUsedThisMonth: false },
      stats: { ...b.stats, fulfilledTotal: 0 },
      contracts: [mk('E1'), mk('E2'), mk('E3')],
      shipments: [{ id: 'SH_V39B', contractId: 'E1', contractIds: ['E1', 'E2', 'E3'],
        courier: 'paper', route: 'short', productIds: ['P01', 'P01', 'P01'], departDay: 1,
        totalDays: 3, elapsedDays: 0, presetSuccess: false, pendingEvent: null,
        payloads: [{ productId: 'P01', quality: 5, effects: ['hanye'], qty: 3 }] }]
    } });
    const done = reducer(st, { type: 'RESOLVE_ARRIVAL', shipmentId: 'SH_V39B' });
    ok(done.contracts.every(c => c.status === 'done') && done.stats.fulfilledTotal === 3,
      'V39-04：批量救场三份逐份结算');
  }
  {
    const st = reducer(initialGameState(), { type: 'NEW_GAME' });
    const marker = JSON.stringify({ version: '2.39', marker: 'manual-slot' });
    mockStorage[SAVE_KEY] = marker;
    saveAutoSlot(st);
    ok(mockStorage[SAVE_KEY] === marker, 'V39-16：自动槽不再覆盖 legacy 存档键');
  }
  {
    const b = reducer(initialGameState(), { type: 'NEW_GAME' });
    const st = reducer(b, { type: 'DEBUG_SET', patch: {
      phase: 'playing', stage: 2,
      resources: { ...b.resources, clean: 0 },
      disciples: [{ id: 'D1', name: '甲', affinity: 'wood', salary: 10, hired: true, rank: 1 }],
      trusteeship: [{ discipleId: 'D1', kind: 'brew', pref: {}, sprite: '灵仆', lastTarget: '',
        task: { label: '空闲', etaDays: 0, status: '空闲' }, recentFail: '' }]
    } });
    const audited = reducer(st, { type: 'RUN_AUDIT' });
    ok(String(audited.flags.pendingReliefAtAudit ?? '').includes('救济'),
      'V39-21：托管救济写标记，账期弹窗可读');
  }

  fs.unlinkSync(outfile);
  console.log(`\n=== E2E 完成：${pass} PASS / ${fail} FAIL ===`);
  if (fail) process.exit(1);
})().catch(e => { console.error('FAIL:', e); process.exit(1); });
