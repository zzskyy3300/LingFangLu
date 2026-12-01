import fs from 'node:fs';

/**
 * v2.3.3 专项 UI 巡检：验证本轮四项改动在真实界面生效
 *  1. 榜文墙接令：接令本身不扣天，离开榜文墙整次只扣 1 天
 *  2. 阿墨播报：无英文 JSON 泄露；月费不变写「保持 N」
 *  3. 途中事件：选择后弹结果框；货全损写「运送失败」且运单停住
 *  4. 因果转化上限基数 500（+ 向下取整(功德÷5)）
 */
const OUT = 'C:/Users/zs/AppData/Local/Temp/sanxiu-audit-v233';
fs.mkdirSync(OUT + '/shots', { recursive: true });

const PORT = process.env.AUDIT_PORT || '9223';
const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const page = targets.find(t => t.type === 'page' && t.url.includes('dist/index.html'));
if (!page) throw new Error('no electron page target');

const ws = new WebSocket(page.webSocketDebuggerUrl);
let nextId = 0;
const pending = new Map();
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
};
await new Promise(r => { ws.onopen = r; });

function send(method, params = {}) {
  return new Promise(resolve => {
    const myId = ++nextId;
    pending.set(myId, resolve);
    ws.send(JSON.stringify({ id: myId, method, params }));
  });
}
async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails));
  return r.result?.result?.value;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function clickText(text, exact = true) {
  const expr = exact
    ? `(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()===${JSON.stringify(text)});if(b)b.click();return !!b;})()`
    : `(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes(${JSON.stringify(text)}));if(b)b.click();return !!b;})()`;
  const found = await evaluate(expr);
  if (!found) console.warn('  [warn] 未找到按钮:', text);
  await sleep(320);
  return found;
}
async function shot(name) {
  if (process.env.NO_SHOTS) return;
  const s = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`${OUT}/shots/${name}.png`, Buffer.from(s.result.data, 'base64'));
}

const report = [];
const ok = (cond, good, bad) => report.push(`${cond ? '✅' : '❌'} ${cond ? good : bad}`);

/** 基础存档：v2.3.3 版，第 3 月 27 天 */
function baseState(overrides = {}) {
  return {
    version: '2.3.3', month: 3, day: 27, phase: 'playing', act: 2, stage: 2,
    unlockBatch: 'A2',
    npcStatus: { sectElder: [], official: [], magicPatron: [], allianceWitness: [] },
    office: null,
    visitorOrders: [], visitorOddEnabled: true, visitorSeedDay: 27, visitorOddMonth: 3,
    reputationBoard: [{ name: '你的灵坊', value: 15, isPlayer: true }],
    stageEvalBonus: 0.5, herbConsumption: {}, blackMarketNoticeDay: 0,
    stageHold: false, stageHoldMonths: 0, tianShi: '骄阳灼灵', heat: 45,
    resources: { tainted: 120, clean: 200, merit: 40, karma: 5 },
    factions: { tianTiao: 55, magic: 60, alliance: 50, officials: 50, sect: 40 },
    marketRank: 2, sectRank: 1, meritPoints: 0, monthlyMeritGain: 0, monthlyVirtueGain: 0,
    reputation: 0, courierHired: true, beastCaravan: false,
    convertUsed: 0, budgetUsed: { sect: 40, guild: 0, ghost: 0 },
    fulfilledQuota: { sect: 0, guild: 0, ghost: 0 },
    sampleUsedThisMonth: { sect: false, guild: false, ghost: false },
    contacts: { sectElder: 65, official: 30, magicPatron: 20, allianceWitness: 10 },
    garden: [0, 1, 2].map(() => ({ herbId: null, plantedDay: 0, readyDay: 0 })),
    codex: ['P_P01'], recipeNames: {}, escrow: 0, alchemyLog: [],
    debt: null, reliefUsed: { scavengeDay: 0, laborCount: 0, pawnCount: 0, loanCount: 0 },
    stats: { fulfilledTotal: 3, cleanLifetime: 400, meritTotal: 40, virtueTotal: 0, loanCount: 0 },
    trusteeship: [],
    shipments: [],
    monthLog: [],
    disciples: [
      { id: 'D01', name: '小石头', affinity: 'earth', loyalty: 70, salary: 10, hired: true, rank: 1 },
      { id: 'D02', name: '青芜', affinity: 'wood', loyalty: 65, salary: 12, hired: true, rank: 2 }
    ],
    contracts: [
      { id: 'cA', title: '宗门采购令', faction: 'sect', requiredProduct: 'P02', minQuality: 2, quantity: 1,
        rewardTainted: 99, karmaGain: 0, requiredRank: 1, dueMonth: 3, status: 'available',
        preferredEffects: ['qingxin', 'huadu'], loyal: false },
      { id: 'cB', title: '商会大宗', faction: 'guild', requiredProduct: 'P04', minQuality: 3, quantity: 1,
        rewardTainted: 188, karmaGain: 0, requiredRank: 1, dueMonth: 3, status: 'available',
        preferredEffects: ['huiqi', 'humai'], loyal: false },
      { id: 'cC', title: '鬼市密契', faction: 'ghost', requiredProduct: 'P05', minQuality: 4, quantity: 1,
        rewardTainted: 380, karmaGain: 15, requiredRank: 1, dueMonth: 3, status: 'available',
        preferredEffects: ['baolie'], loyal: false, highValue: true }
    ],
    products: [
      { id: 'P02', name: '解毒丹', quality: 2, quantity: 3, effects: ['huadu_i', 'huhun_i'] },
      { id: 'P05', name: '暴烈丹', quality: 6, quantity: 1, effects: ['baolie_iii', 'zaore'] }
    ],
    inventory: {
      HERB_ZIXIAOZHI: 4, HERB_GUYUANSHEN: 3, HERB_GANLUGEN: 5, HERB_YUNLING: 4,
      HERB_NINGLU: 3, HERB_BILIANZI: 2, HERB_HANTINGCAO: 2, HERB_XUMAIGEN: 1,
      HERB_QINGSHUANGGUO: 1, HERB_YUEHUA: 1, HERB_LIHUOZHUGUO: 3, HERB_ZAOYANGSUI: 2
    },
    brew: { heat: 'medium', inputs: [] },
    evidence: ['E01'],
    flags: { seed: 20261124, failStreak: 0, potionDregs: 2, contractsGeneratedForMonth: 3 },
    ending: null, log: [],
    ...overrides
  };
}

async function injectSave(st) {
  // 第一次 reload：回到标题页（showTitle=true，beforeunload 不会写盘覆盖存档）
  ws.send(JSON.stringify({ id: ++nextId, method: 'Runtime.evaluate', params: { expression: 'location.reload()' } }));
  await sleep(1800);
  await evaluate(`localStorage.setItem('sanxiu_flow_save_v1', ${JSON.stringify(JSON.stringify(st))}); localStorage.removeItem('sanxiu_dock_pos'); localStorage.setItem('sanxiu_dock','on'); true`);
  // 第二次 reload：这次加载的是刚注入的新存档
  ws.send(JSON.stringify({ id: ++nextId, method: 'Runtime.evaluate', params: { expression: 'location.reload()' } }));
  await sleep(2600);
}
const readSave = `(()=>{try{return JSON.parse(localStorage.getItem('sanxiu_flow_save_v1')||'{}');}catch(e){return null;}})()`;

// ============================================================
// 用例 1：榜文墙接令 —— 接令不扣天，离开榜文墙整次只扣 1 天
// ============================================================
console.log('[v233] 用例 1：榜文墙接令扣天');
await injectSave(baseState({ day: 10, month: 2 }));
await clickText('继续进度', false);
await sleep(800);

await clickText('榜文墙', false);
await sleep(400);
const dayBefore = (await evaluate(readSave)).day;
// 分次连接两个令（React 每次渲染会重建按钮列表，必须逐次点击）
const clickAccept = `(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='接令'&&!x.disabled);if(b){b.click();return true;}return false;})()`;
const accept1 = await evaluate(clickAccept);
await sleep(600);
const accept2 = await evaluate(clickAccept);
await sleep(600);
const dayAfterAccept = (await evaluate(readSave)).day;
ok(accept1 && accept2 && dayAfterAccept === dayBefore,
  `接两个令后天数不变（${dayBefore}→${dayAfterAccept}）`,
  `接令后不应扣天，但 ${dayBefore}→${dayAfterAccept}（点中 ${accept1}/${accept2}）`);

await clickText('返回账房', false);
await sleep(600);
const dayAfterLeave = (await evaluate(readSave)).day;
ok(dayAfterLeave === dayBefore + 1,
  `离开榜文墙整次只扣 1 天（${dayBefore}→${dayAfterLeave}）`,
  `离开榜文墙应只扣 1 天，实际 ${dayBefore}→${dayAfterLeave}`);

const pendingFlag = (await evaluate(readSave)).flags?.boardAcceptPending;
ok(pendingFlag === false, '离开后接令标记已清零', `boardAcceptPending=${pendingFlag}`);
await shot('01_board_day_cost');

// 未接令直接离开：不扣天
await clickText('榜文墙', false);
await sleep(400);
const dayBefore2 = (await evaluate(readSave)).day;
await clickText('返回账房', false);
await sleep(600);
const dayAfterLeave2 = (await evaluate(readSave)).day;
ok(dayAfterLeave2 === dayBefore2,
  `未接令离开榜文墙不扣天（${dayBefore2}→${dayAfterLeave2}）`,
  `未接令离开不应扣天，实际 ${dayBefore2}→${dayAfterLeave2}`);

// ============================================================
// 用例 2：阿墨播报 —— 无英文 JSON；月费不变写「保持 N」
// ============================================================
console.log('[v233] 用例 2：阿墨播报文案');
// 模拟旧档：pendingStageUpgrade 里塞整段 JSON
await injectSave(baseState({
  day: 10, month: 2,
  flags: {
    seed: 20261124, failStreak: 0, potionDregs: 2, contractsGeneratedForMonth: 3,
    pendingStageUpgrade: '{"oldFee":80,"newFee":80,"actions":2,"text":"弟子产能提升，每类每月 2 次动作，月费从 80 升至 80，请确认现金流。"}'
  }
}));
await clickText('继续进度', false);
await sleep(1000);
const notice = await evaluate(`document.querySelector('.assistant-notice')?.innerText || ''`);
ok(notice.length > 0, `阿墨播报已显示：「${notice}」`, '阿墨播报未显示');
ok(!notice.includes('{') && !notice.includes('"') && !notice.includes('}'),
  '播报无英文 JSON 泄露',
  `播报仍含 JSON：${notice}`);
ok(notice.includes('保持 80'), '月费不变写「保持 80」', `月费文案未归一：${notice}`);
await shot('02_assistant_notice');

// ============================================================
// 用例 3：途中事件结果框 + 运送失败
// ============================================================
console.log('[v233] 用例 3：途中事件结果框与运送失败');
// 注入一单在途运单并挂起山匪事件；货只有 1 份 → 弃货即全损
const journeySt = baseState({
  day: 10, month: 2,
  contracts: [
    { id: 'cA', title: '宗门采购令', faction: 'sect', requiredProduct: 'P02', minQuality: 2, quantity: 1,
      rewardTainted: 99, karmaGain: 0, requiredRank: 1, dueMonth: 3, status: 'accepted',
      preferredEffects: [], loyal: false }
  ],
  shipments: [{
    id: 'SH_FAIL', contractId: 'cA', contractIds: ['cA'], courier: 'paper', route: 'long',
    productIds: ['P02'], departDay: 8, totalDays: 4, elapsedDays: 1, presetSuccess: true,
    note: '纸人信使',
    pendingEvent: {
      id: 'ev_bandit', title: '山匪劫掠', text: '山道上跳出一伙匪人。',
      options: [
        { id: 'detour', label: '绕路（多耗 2 天）', effects: { days: 2 } },
        { id: 'drop', label: '弃货（损失 1 份）', effects: { cargo: -1 } },
        { id: 'fight', label: '御敌', effects: { fightRoll: true } }
      ]
    },
    haggled: false, escort: false, trusteed: false, arrivalMonth: 2, arrivalDay: 14
  }]
});
await injectSave(journeySt);
await clickText('继续进度', false);
await sleep(1000);

const evModal = await evaluate(`(()=>{const h=document.querySelector('.modal h2');return h?h.innerText:'';})()`);
ok(evModal.includes('山匪劫掠'), `途中事件弹窗已弹出（「${evModal}」）`, `途中事件弹窗未出现：${evModal}`);
await shot('03_journey_event_modal');

const chose = await clickText('弃货（损失 1 份）', false);
await sleep(800);
const resultModal = await evaluate(`(()=>{
  const m=document.querySelector('.modal'); if(!m) return null;
  return { title: m.querySelector('h2')?.innerText||'', body: m.innerText, hasConfirm: !!([...m.querySelectorAll('button')].find(b=>b.textContent.trim()==='确认')) };
})()`);
ok(!!resultModal && resultModal.title.includes('运送失败'),
  `结果框标题为「运送失败」（${resultModal?.title ?? '无'}）`,
  `结果框标题异常：${resultModal?.title ?? '无'}`);
ok(!!resultModal && resultModal.body.includes('运送失败'),
  '结果框正文含「运送失败」',
  `结果框正文缺「运送失败」：${resultModal?.body ?? '无'}`);
ok(!!resultModal && resultModal.hasConfirm, '结果框有「确认」按钮', '结果框缺「确认」按钮');
await shot('04_journey_result_failed');

// 点确认关闭
await clickText('确认');
await sleep(600);
const afterClose = await evaluate(`(()=>({modal:!!document.querySelector('.modal'), dock:document.querySelector('.dock-card')?.innerText||''}))()`);
ok(!afterClose.modal, '点确认后结果框关闭', '点确认后结果框仍在');
ok(afterClose.dock.includes('运送失败'), `送货窗口提示失败（浮窗：「${afterClose.dock.split('\\n').join(' / ')}」）`, `浮窗未提示失败：${afterClose.dock}`);

// 失败运单不再推进天数、不进抵达队列
const stAfterFail = await evaluate(readSave);
const failShip = stAfterFail.shipments?.find(s => s.id === 'SH_FAIL');
ok(!!failShip && failShip.failed === true, '运单标记 failed', '运单未标记 failed');
ok(!(stAfterFail.flags?.pendingArrival || []).includes('SH_FAIL'), '失败运单不进入抵达队列', '失败运单进了抵达队列');

// 移除失败运单
const removed = await clickText('移除运单', false);
await sleep(600);
const stAfterRemove = await evaluate(readSave);
ok(removed && !stAfterRemove.shipments?.some(s => s.id === 'SH_FAIL'), '失败运单可移除', '失败运单未能移除');
await shot('05_failed_shipment_removed');

// ============================================================
// 用例 4：因果转化上限基数 500
// ============================================================
console.log('[v233] 用例 4：因果转化上限');
await injectSave(baseState({
  day: 10, month: 2,
  resources: { tainted: 900, clean: 200, merit: 70, karma: 5 },
  convertUsed: 30
}));
await clickText('继续进度', false);
await sleep(900);
await clickText('功德堂', false);
await sleep(600);
const meritText = await evaluate(`document.body.innerText`);
const quotaM = meritText.match(/本月可转\s*(\d+)\s*\/\s*共\s*(\d+)/);
ok(!!quotaM, `功德堂显示可转/总额（${quotaM ? quotaM[0] : '未找到'}）`, '功德堂未显示可转/总额');
if (quotaM) {
  const remain = Number(quotaM[1]);
  const quota = Number(quotaM[2]);
  ok(quota === 500 + Math.floor(70 / 5), `总额 = 500 + ⌊功德70÷5⌋ = ${quota}`, `总额应为 514，实为 ${quota}`);
  ok(remain === quota - 30, `可转 = 总额 − 已用30 = ${remain}`, `可转应为 ${quota - 30}，实为 ${remain}`);
}
await shot('06_merit_quota');

const summary = `v2.3.3 专项 UI 巡检报告\n时间: ${new Date().toLocaleString()}\n目标: 打包后的 Electron 交付版\n\n` + report.join('\n') + '\n';
fs.writeFileSync(OUT + '/巡检报告.txt', summary, 'utf8');
console.log(summary);
console.log('截图目录:', OUT + '/shots');
ws.close();
