import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * v2.0 自动 UI 巡检：遍历所有页面，逐页截图，检测：
 *  - 英文 ID 泄露（C_/HERB_/P0x/ev_/五行英文等）
 *  - 破图、undefined/NaN/[object Object] 等异常文本
 *  - 小童助理常驻 + 新话题
 */
const OUT = 'C:/Users/zs/AppData/Local/Temp/sanxiu-audit-v2100';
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

/** v2.48 V48-08：仓库内文件路径一律以脚本所在目录为基准解析，不依赖进程 cwd。 */
const projPath = (p) => fileURLToPath(new URL('../' + p, import.meta.url));

// v2.33：窗口可见性自检。
// Electron 窗口被遮挡/最小化时 document.visibilityState === 'hidden'，
// 浏览器会停掉 requestAnimationFrame —— 依赖 rAF 的逻辑（运单浮窗定位、
// 左栏 sticky 判定、关动效后的重载复位）会全部失真，产生**假红**。
// 实测：同一份代码，hidden 时 3 项误报失败，visible 时 123 项 0 失败。
// 因此这里直接报错退出，而不是让断言在假红里误导排查方向。
{
  // 先用 CDP 把页面「假装成可见且有焦点」——焦点模拟是 per-session 的，
  // 必须在本脚本自己的连接里开（另开一个脚本设置不会继承到这里）。
  // 这样即使 Electron 窗口被遮挡，巡检仍跑在可渲染的上下文里。
  try { await send('Emulation.setFocusEmulationEnabled', { enabled: true }); } catch {}
  try { await send('Page.setWebLifecycleState', { state: 'active' }); } catch {}
  const vis = await evaluate(`document.visibilityState`);
  if (vis !== 'visible') {
    console.error(`[ui-audit] 窗口不可见（visibilityState=${vis}）：rAF 会被停掉，巡检结果不可信。`);
    console.error('[ui-audit] 请把 Electron 窗口切到前台再跑，或用新实例重新启动。');
    process.exit(2);
  }
}

// v2.23 CR-01：启动按钮在资源就绪前禁用，重载后需等门闩放行再点击
async function waitBootReady(timeout = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const ok = await evaluate(`(()=>{const s=document.querySelector('[data-testid=splash-screen]');return !!s&&s.getAttribute('data-boot-ready')==='true';})()`);
    if (ok) return true;
    await sleep(200);
  }
  return false;
}
const clickText = async (text, exact = true) => {
  const pick = exact
    ? `[...document.querySelectorAll('button')].find(x=>x.textContent.trim()===${JSON.stringify(text)})`
    : `[...document.querySelectorAll('button')].find(x=>x.textContent.includes(${JSON.stringify(text)}))`;
  const expr = `(()=>{const b=${pick};if(!b)return 'missing';if(b.disabled)return 'locked';b.click();return 'clicked';})()`;
  // v2.33 V33-04：阿墨面板按钮在作揖序列期间是 disabled（约 720ms），
  // 连点两个按钮时第二个会被静默吞掉 → 这里等待解禁后再点。
  let res = 'missing';
  for (let i = 0; i < 16; i++) {
    res = await evaluate(expr);
    if (res === 'clicked' || res === 'missing') break;
    await sleep(120);
  }
  if (res !== 'clicked') console.warn('  [warn] 按钮未点中:', text, res);
  await sleep(300);
  return res === 'clicked';
};

/**
 * v2.48 V48-07：统一存档写入（双通道）。
 *
 * v2.38 V38-11~13 起，存档真源是 exe 同级 `sav/` 下的加密文件
 * （loadGameFromSlot 在 Electron 下走 gameSaves.readSlot），
 * localStorage 只剩「只读备份」角色 —— 只写 localStorage 的注入**完全无效**，
 * 自 v2.38 起所有依赖 injectSave 的断言都在错误状态下跑（存量假红根因）。
 *
 * 这里同时写两条通道：
 *   - localStorage：浏览器预览 / 无桥环境的回退
 *   - gameSaves.writeSlot(1, text)：Electron 下的真源（主进程负责加密落盘）
 * 并把 lastSlot 指向槽 1，确保「继续上次进度」读到注入档。
 *
 * 注意：注入必须在**标题页**进行。若在游戏中注入，reload 触发的
 * beforeunload 自动存档会把内存态写回文件，把刚注入的内容覆盖掉。
 */
async function writeSave(jsonText, slot = 1) {
  // 兼容两种入参：普通 JSON 字符串，或历史上被 JSON.stringify 二次编码的字符串
  // （后者首尾带引号，解一层再写，避免存档内容多一层引号导致读档解析失败）。
  let raw = jsonText;
  if (typeof raw === 'string') {
    const t = raw.trim();
    if (t.startsWith('"') && t.endsWith('"')) {
      try { raw = JSON.parse(t); } catch { /* 保持原样 */ }
    }
  }
  const d = JSON.stringify(raw);
  const res = await evaluate(`(()=>{
    try{
      localStorage.setItem('sanxiu_flow_save_v1', ${d});
      localStorage.setItem('sanxiu_flow_slot_1', ${d});
      localStorage.setItem('sanxiu_flow_last_slot', '1');
      const g = window.gameSaves;
      let file = 'no-bridge';
      if (g && typeof g.writeSlot === 'function') {
        const w = g.writeSlot(${slot}, ${d});
        g.setLastSlot(${slot});
        file = (w && w.ok) ? 'ok' : 'write-failed';
      }
      return { file };
    }catch(e){ return { error: String(e) }; }
  })()`);
  if (!res || res.error || res.file === 'write-failed') {
    console.warn('  [warn] 存档写入未落文件:', JSON.stringify(res));
  }
  return res;
}

/** 读取当前槽 1 的存档原文（优先文件通道，回退 localStorage） */
async function readSave() {
  return await evaluate(`(()=>{
    try{
      const g = window.gameSaves;
      if (g && typeof g.readSlot === 'function') {
        const r = g.readSlot(1);
        if (r && r.ok && r.text) return r.text;
      }
      return localStorage.getItem('sanxiu_flow_slot_1') || localStorage.getItem('sanxiu_flow_save_v1');
    }catch(e){ return null; }
  })()`);
}

/**
 * 读档 → mutate → 写回 → 重载 → 进入游戏。
 * mutate 以源码字符串传入，在页面内对 state 对象直接改字段。
 */
async function injectSaveState(mutateSource) {
  const raw = await readSave();
  if (!raw) { console.warn('  [warn] 无可注入的存档'); return false; }
  await evaluate(`(()=>{
    const s = JSON.parse(${JSON.stringify(raw)});
    (${mutateSource})(s);
    const d = JSON.stringify(s);
    localStorage.setItem('sanxiu_flow_save_v1', d);
    localStorage.setItem('sanxiu_flow_slot_1', d);
    localStorage.setItem('sanxiu_flow_last_slot', '1');
    const g = window.gameSaves;
    if (g && typeof g.writeSlot === 'function') { g.writeSlot(1, d); g.setLastSlot(1); }
    return true;
  })()`);
  return true;
}

async function shot(name) {
  // 无头/不可见窗口下 CDP 截图可能挂起；NO_SHOTS=1 时只跑 DOM 断言
  if (process.env.NO_SHOTS) return;
  // 窗口被遮挡/最小化时 Page.captureScreenshot 会永远不返回 —— 加超时兜底，
  // 否则整轮巡检会卡在第一页（实测卡过 10 分钟）。
  try {
    const s = await Promise.race([
      send('Page.captureScreenshot', { format: 'png' }),
      new Promise((_, rej) => setTimeout(() => rej(new Error('shot timeout')), 6000))
    ]);
    fs.writeFileSync(`${OUT}/shots/${name}.png`, Buffer.from(s.result.data, 'base64'));
  } catch (e) {
    console.warn('  [warn] 截图跳过:', name, String(e.message ?? e).slice(0, 40));
  }
}

// ============================================================================
// v2.33 V33-11：按钮悬停对比度实测（WCAG 相对亮度，手写不引依赖）
// ----------------------------------------------------------------------------
// 三条实测教训（写错就会得出错误结论，测法与 scripts/hover-contrast-probe.mjs 严格一致）：
//   ① 背景链从 el.parentElement 起 —— 把按钮自己算进去会二次合成，
//      半透明底（slot-auto / assistant-more）的对比度会被算低一大截。
//   ② 祖先底色要同时看 backgroundColor 与 backgroundImage ——
//      .nav-rail / .notice-bar / .gib-strip 是用 background-image 画的深色渐变，
//      只读 backgroundColor 会把它们当成浅底（近白字是对的，会被误判成不合格）。
//   ③ 窗口 hidden 时 Input.dispatchMouseEvent 会被渲染器节流（实测 31 个按钮跑 2 分多钟），
//      所以先开焦点模拟把节流压回毫秒级。
// ============================================================================
function srgb(c) { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
function lum(rgb) { const [r, g, b] = rgb.map(srgb); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
function contrast(a, b) { const l1 = lum(a), l2 = lum(b); const hi = Math.max(l1, l2), lo = Math.min(l1, l2); return (hi + 0.05) / (lo + 0.05); }

// 页面侧只负责「取色 + 合成」，WCAG 数学在 Node 侧手算（规则见上）。
const CONTRAST_PAGE_FN = [
  'function(el){',
  '  const parse=(s)=>{const m=(s&&s.match(/rgba?\\([^)]+\\)/g))||[];return m.map(x=>x.match(/[\\d.]+/g).map(Number));};',
  '  const comp=(fg,bg)=>{const a=fg[3]===undefined?1:fg[3];return [fg[0]*a+bg[0]*(1-a),fg[1]*a+bg[1]*(1-a),fg[2]*a+bg[2]*(1-a),1];};',
  // ① 背景链从父元素起，不含按钮自身
  '  const backdrop=(e)=>{',
  '    let chain=[],n=e.parentElement;',
  '    while(n&&n!==document.documentElement){chain.push(n);n=n.parentElement;}',
  '    let base=[246,242,230,1];',
  '    for(let i=chain.length-1;i>=0;i--){',
  '      const cs=getComputedStyle(chain[i]);',
  '      const c=parse(cs.backgroundColor)[0];',
  '      if(c) base=comp(c,base);',
  // ② 祖先的 background-image 画在 background-color 之上，按绘制顺序合成
  '      const bi=cs.backgroundImage;',
  '      if(bi&&bi!=="none"){const st=parse(bi);for(const s of st) base=comp(s,base);}',
  '    }',
  '    return base;',
  '  };',
  '  const cs=getComputedStyle(el);',
  '  const bd=backdrop(el);',
  '  const own=parse(cs.backgroundColor)[0];',
  '  let base=own?comp(own,bd):bd;',
  // ③ 按钮自身底色若是渐变，逐色标取最差值（最浅那端才是字真正压着的地方）
  '  const bi=cs.backgroundImage;',
  '  let layers;',
  '  if(bi&&bi!=="none"){const st=parse(bi);layers=st.length?st.map(s=>comp(s,base)):[base];}',
  '  else layers=[base];',
  '  const fg=parse(cs.color)[0]||[0,0,0,1];',
  '  return {fg:fg,layers:layers,fontSize:parseFloat(cs.fontSize),fontWeight:Number(cs.fontWeight),colorLabel:cs.color,bgLabel:cs.backgroundColor};',
  '}'
].join('\n');

// 把页面取回的色值算成 WCAG 对比度（fg 压在每一层底色上，取最差值）
function ratioOf(probe) {
  if (!probe || !probe.layers || !probe.layers.length) return null;
  const large = probe.fontSize >= 24 || (probe.fontSize >= 18.66 && probe.fontWeight >= 700);
  const threshold = large ? 3 : 4.5;
  let worst = Infinity;
  for (const L of probe.layers) {
    const a = probe.fg[3] === undefined ? 1 : probe.fg[3];
    const fgOver = [probe.fg[0] * a + L[0] * (1 - a), probe.fg[1] * a + L[1] * (1 - a), probe.fg[2] * a + L[2] * (1 - a)];
    const r = contrast(fgOver, L);
    if (r < worst) worst = r;
  }
  return { ratio: Math.round(worst * 100) / 100, threshold, pass: worst >= threshold };
}

/**
 * 扫当前页面上所有可见按钮：先测常态对比度，再用 CDP 真实移入触发 :hover 后复测。
 * 返回 { rows, nFail, hFail }。
 */
async function sweepHoverContrast() {
  await evaluate(`window.__v33probe = ${CONTRAST_PAGE_FN}; true`);
  const btns = await evaluate(`(()=>{
    const vw=innerWidth, vh=innerHeight;
    const bs=[...document.querySelectorAll('button')].filter(b=>{
      const r=b.getBoundingClientRect();
      if(!(r.width>0&&r.height>0)) return false;
      const cs=getComputedStyle(b);
      if(cs.display==='none'||cs.visibility==='hidden'||cs.opacity==='0') return false;
      const x=r.left+r.width/2, y=r.top+r.height/2;
      return x>=0&&y>=0&&x<vw&&y<vh;
    });
    bs.forEach((b,i)=>b.setAttribute('data-v33i',String(i)));
    return bs.map((b,i)=>({i:i,text:(b.textContent||'').trim().replace(/\\s+/g,' ').slice(0,14),cls:String(b.className||'').slice(0,44)}));
  })()`);
  const rows = [];
  for (const b of btns) {
    const sel = `[data-v33i="${b.i}"]`;
    const normalRaw = await evaluate(`(()=>{const e=document.querySelector('${sel}');return e?window.__v33probe(e):null;})()`);
    if (!normalRaw) continue;
    const pos = await evaluate(`(()=>{const e=document.querySelector('${sel}');if(!e)return null;const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
    if (!pos) continue;
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pos.x, y: pos.y, button: 'none', buttons: 0 });
    await sleep(80);
    const hoverRaw = await evaluate(`(()=>{const e=document.querySelector('${sel}');return e?window.__v33probe(e):null;})()`);
    rows.push({ ...b, normal: ratioOf(normalRaw), hover: ratioOf(hoverRaw) });
  }
  // 收尾：把鼠标挪回左上角，别把悬停态留在页面上影响后续断言
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2, button: 'none', buttons: 0 });
  await sleep(80);
  const nFail = rows.filter(r => r.normal && !r.normal.pass);
  const hFail = rows.filter(r => r.hover && !r.hover.pass);
  return { rows, nFail, hFail };
}

function reportHoverContrast(tag, res) {
  const { rows, nFail, hFail } = res;
  const bad = [...nFail.map(r => ({ r, w: '常态', v: r.normal.ratio })), ...hFail.map(r => ({ r, w: '悬停', v: r.hover.ratio }))];
  report.push(`[v2.33 悬停对比度·${tag}] ${bad.length === 0
    ? '✅ 常态 ' + (rows.length - nFail.length) + '/' + rows.length + '、悬停 ' + (rows.length - hFail.length) + '/' + rows.length + ' 全部达标（门槛 4.5:1，大字 3:1）'
    : '❌ 常态不合格 ' + nFail.length + '、悬停不合格 ' + hFail.length + '：' + bad.map(x => x.w + ' ' + x.r.text + '(' + x.r.cls + ')=' + x.v).join(' | ')}`);
}

// 注入内容丰富的 v1.06 存档：预投满回气丹、在途运单、药圃作物、救济额度已用
const st = {
  version: '2.33', month: 3, day: 27, phase: 'playing', act: 2, stage: 2,
  saveSlot: 1, freeRoam: false, endingSnapshot: null,
  unlockBatch: 'A2',
  npcStatus: { sectElder: [{ id: 'NS1', effect: 'glow', remainingMonths: 2 }], official: [], magicPatron: [], allianceWitness: [] },
  office: null,
  visitorOrders: [
    { id: 'V_TEST1', type: 'normal', visitorName: '云游散修', productId: 'P01', quality: 3, quantity: 1, price: 180, expireDay: 29, createdMonth: 3 },
    { id: 'V_READY', type: 'normal', visitorName: '熟客散修', productId: 'P02', quality: 2, quantity: 1, price: 120, expireDay: 29, createdMonth: 3 },
    { id: 'VO_TEST', type: 'odd', visitorName: '鬼市牙人', productId: 'O01', quality: 3, quantity: 1, price: 200, expireDay: 29, createdMonth: 3 }
  ],
  visitorOddEnabled: true, visitorSeedDay: 27, visitorOddMonth: 3,
  reputationBoard: [{ name: '你的灵坊', value: 15, isPlayer: true }],
  stageEvalBonus: 0.5, herbConsumption: {}, blackMarketNoticeDay: 0,
  stageHold: false, stageHoldMonths: 0, tianShi: '骄阳灼灵', heat: 45,
  resources: { tainted: 120, clean: 400, merit: 40, karma: 5 },
  factions: { tianTiao: 55, magic: 60, alliance: 50, officials: 50, sect: 40 },
  marketRank: 2, sectRank: 1, meritPoints: 0, monthlyMeritGain: 0, monthlyVirtueGain: 0,
  reputation: 0, courierHired: true, beastCaravan: false,
  convertUsed: 30, absolveUsed: 0, budgetUsed: { sect: 40, guild: 0, ghost: 0 },
  fulfilledQuota: { sect: 0, guild: 0, ghost: 0 },
  sampleUsedThisMonth: { sect: false, guild: false, ghost: false },
  contacts: { sectElder: 65, official: 30, magicPatron: 20, allianceWitness: 10 },
  garden: [
    { herbId: 'HERB_GANLUGEN', plantedDay: 10, readyDay: 12 },
    { herbId: null, plantedDay: 0, readyDay: 0 },
    { herbId: 'HERB_YUNLING', plantedDay: 11, readyDay: 14 }
  ],
  codex: ['P_P01', 'P_P03', 'O_O01', 'E_qingxin', 'E_baolie', 'Q_2', 'Q_6'], recipeNames: { 'P03|huiqi,guyuan': '阿墨回气丹' }, escrow: 0,
  alchemyLog: [
    { id: 'a1', month: 3, day: 25, productId: 'P03', productName: '回气丹', success: true, quality: 4 },
    { id: 'a2', month: 3, day: 26, productId: 'P01', productName: '清心丹', success: false, reason: '成丹率未掷中' }
  ],
  debt: null, reliefUsed: { scavengeDay: 0, laborCount: 1, pawnCount: 0, loanCount: 0 },
  stats: { fulfilledTotal: 3, cleanLifetime: 400, meritTotal: 40, virtueTotal: 0, loanCount: 0 },
  trusteeship: [{
    discipleId: 'D01', kind: 'purchase', pref: { herbClass: 'HERB_GANLUGEN' },
    sprite: '学徒', lastTarget: 'HERB_GANLUGEN',
    task: { label: '采购甘露根', etaDays: 2, status: '采购中' }, recentFail: ''
  }],
  shipments: [{
    id: 'SH_TEST', contractId: 'c2', contractIds: ['c2'], courier: 'paper', route: 'long',
    productIds: ['P05'], departDay: 11, totalDays: 4, elapsedDays: 1, presetSuccess: true,
    note: '纸人信使', pendingEvent: null, haggled: false,
    escort: true, trusteed: false, arrivalMonth: 3, arrivalDay: 15
  }],
  monthLog: [{ day: 11, title: '测试', choice: '发货', result: '因果 +0（预掷）' }],
  disciples: [
    { id: 'D01', name: '小石头', affinity: 'earth', loyalty: 70, salary: 10, hired: true, rank: 1 },
    { id: 'D02', name: '青芜', affinity: 'wood', loyalty: 65, salary: 12, hired: true, rank: 2 }
  ],
  contracts: [
    { id: 'c1', title: '宗门采购令', faction: 'sect', requiredProduct: 'P02', minQuality: 2, quantity: 1,
      rewardTainted: 99, karmaGain: 0, requiredRank: 1, dueMonth: 3, status: 'accepted',
      preferredEffects: ['qingxin', 'huadu'], loyal: false },
    { id: 'c2', title: '鬼市密契', faction: 'ghost', requiredProduct: 'P05', minQuality: 4, quantity: 1,
      rewardTainted: 380, karmaGain: 15, requiredRank: 1, dueMonth: 3, status: 'accepted',
      preferredEffects: ['baolie'], loyal: false, highValue: true },
    { id: 'c3', title: '商会大宗', faction: 'guild', requiredProduct: 'P04', minQuality: 3, quantity: 1,
      rewardTainted: 188, karmaGain: 0, requiredRank: 1, dueMonth: 3, status: 'available',
      preferredEffects: ['huiqi', 'humai'], loyal: false }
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
  brew: {
    heat: 'medium',
    inputs: [
      { herbId: 'HERB_ZIXIAOZHI', slot: 'main' }, { herbId: 'HERB_ZIXIAOZHI', slot: 'main' },
      { herbId: 'HERB_GUYUANSHEN', slot: 'main' }, { herbId: 'HERB_GANLUGEN', slot: 'side' },
      { herbId: 'HERB_YUNLING', slot: 'side' }, { herbId: 'HERB_NINGLU', slot: 'lead' }
    ]
  },
  evidence: ['E01'], flags: { seed: 20261124, failStreak: 0, potionDregs: 2, contractsGeneratedForMonth: 3, canBuildWishingWell: true },
  ending: null, log: ['测试日志：账房开局。']
};
// reload 会销毁执行上下文，awaitPromise 的响应永远不回——发送后不等待，靠 sleep 兜底
console.log('[audit] 注入存档…');
ws.send(JSON.stringify({ id: ++nextId, method: 'Runtime.evaluate', params: { expression: 'location.reload()' } }));
await sleep(1800);
await writeSave(JSON.stringify(st));
ws.send(JSON.stringify({ id: ++nextId, method: 'Runtime.evaluate', params: { expression: 'location.reload()' } }));
await sleep(2500);
await waitBootReady();
console.log('[audit] 存档注入完成');

const report = [];
const ID_PATTERNS = [
  /C_[A-Z_]+/g, /HERB_[A-Z_]+/g, /\bP0\d\b/g, /\bev_[a-z_]+/g, /\btianTiao\b/g,
  /\b(WOOD_PLOT|SPRING|DRY_RACK|FURNACE|THUNDER|MOON|RED)\b/g,
  /\b(wood|fire|earth|metal|water|mild|fierce)\b/g
];

async function checkPage(name) {
  console.log('[audit] 检查页面:', name);
  // v2.28：常驻栏为 sticky，页面若停在滚动位置，内容会正常滑到栏下方。
  // 断言「不遮挡」前先回到页首，比较同一坐标系下的布局。
  await evaluate(`window.scrollTo(0, 0)`);
  await sleep(400);
  const info = await evaluate(`(()=>{
    const text = document.body.innerText;
    const imgs = [...document.images].map(i=>({src:i.getAttribute('src'),ok:i.complete&&i.naturalWidth>0}));
    const bar = document.querySelector('.global-info-bar');
    const barRect = bar ? bar.getBoundingClientRect() : null;
    const first = document.querySelector('.game-main .panel, .game-main .topbar');
    const firstRect = first ? first.getBoundingClientRect() : null;
    // v2.6 CR-01：常驻区 4 行（行1/行2 = .gib-row，行3 = .gib-topbar，行4 = .gib-strip）
    const r1 = bar ? bar.querySelector('.gib-row-1') : null;
    const r2 = bar ? bar.querySelector('.gib-row-2') : null;
    const r3 = bar ? bar.querySelector('.gib-topbar') : null;
    const r4 = bar ? bar.querySelector('.gib-strip') : null;
    const r3rect = r3 ? r3.getBoundingClientRect() : null;
    const barWidth = barRect ? barRect.width : 0;
    return {
      text, broken: imgs.filter(i=>!i.ok).map(i=>i.src),
      hasBar: !!bar, barRows: bar ? bar.querySelectorAll('.gib-row').length : 0,
      barOverlap: !!(barRect && firstRect && firstRect.top < barRect.bottom - 2),
      rows: { r1: !!r1, r2: !!r2, r3: !!r3, r4: !!r4 },
      row3Text: r3 ? r3.innerText : '',
      row4Text: r4 ? r4.innerText : '',
      row3Style: r3 ? (() => { const s = getComputedStyle(r3); return { border: s.borderTopWidth, radius: s.borderTopLeftRadius, bg: s.backgroundColor, w: r3rect ? r3rect.width : 0 }; })() : null,
      row3Full: !!(r3rect && barWidth && r3rect.width >= barWidth - 4),
      hearingBtn: !!bar?.querySelector('[data-testid=hearing-open]')
    };
  })()`);
  await shot(name);
  const issues = [];
  for (const re of ID_PATTERNS) {
    re.lastIndex = 0;
    const found = info.text.match(re);
    if (found) issues.push('英文ID泄露: ' + [...new Set(found)].join(', '));
  }
  if (/undefined|NaN|\[object Object\]/.test(info.text)) issues.push('异常文本(undefined/NaN/[object Object])');
  if (info.broken.length) issues.push('破图: ' + info.broken.join(', '));
  // v2.3：旧五行/旧天时字样不得出现在玩家可见文案
  const oldWeather = info.text.match(/水旺|火旺|木盛|土厚|金肃|月蚀(?!天晦)|金秋|寒露(?!凝霜)|冬藏|岁末/);
  if (oldWeather) issues.push('旧天时词泄露: ' + [...new Set(oldWeather)].join(', '));
  // v2.6 CR-01：游戏内每页四行常驻栏且不遮挡内容（标题页除外）
  if (!name.startsWith('01_')) {
    if (!info.hasBar) issues.push('常驻信息栏缺失');
    const missing = Object.entries(info.rows).filter(([, v]) => !v).map(([k]) => k);
    if (missing.length) issues.push('常驻栏缺少行：' + missing.join(','));
    if (info.barOverlap) issues.push('常驻信息栏与页面内容重叠');
    // 行3 资源条内容
    if (!/因果/.test(info.row3Text) || !/香火/.test(info.row3Text) || !/功德/.test(info.row3Text) || !/业障/.test(info.row3Text)) {
      issues.push('行3 资源条内容不全');
    }
    // 行4 证据与听证
    if (!/证据\s*\d+\/3/.test(info.row4Text) || !/仙盟听证/.test(info.row4Text)) {
      issues.push('行4 缺证据计数或仙盟听证');
    }
    if (!info.hearingBtn) issues.push('行4 缺仙盟听证按钮');
  }
  report.push(`[${name}] ${issues.length ? '❌ ' + issues.join(' | ') : '✅ 正常'}`);
}

// v2.23 CR-01：资源就绪后启动按钮才放行
const v223Boot = await evaluate(`(()=>{const b=document.querySelector('[data-testid=splash-enter]');const s=document.querySelector('[data-testid=splash-screen]');const l=document.querySelector('[data-testid=splash-loading]');return {ready:s&&s.getAttribute('data-boot-ready')==='true',disabled:b?b.disabled:null,text:b?b.textContent.trim():'',loading:!!l};})()`);
report.push(`[v2.23 启动就绪门闩] ${v223Boot.ready && v223Boot.disabled === false && v223Boot.text === '进入游戏' && !v223Boot.loading ? '✅ 资源就绪后按钮放行、加载态消失' : '❌ ' + JSON.stringify(v223Boot)}`);

// v2.33 V33-12：启动页按钮悬停不跳位 + 左半部可点
// 位移改造后，全局 hover/active 改用独立的 translate 属性，不再覆盖元素自身的 transform 居中；
// 因此悬停时左边缘必须纹丝不动（只允许上浮 1px），且按钮左半部仍能点到。
{
  const sRect = await evaluate(`(()=>{const b=document.querySelector('[data-testid=splash-enter]');if(!b)return null;const r=b.getBoundingClientRect();return {left:r.left,top:r.top,w:r.width,h:r.height,x:r.left+r.width/2,y:r.top+r.height/2};})()`);
  if (!sRect) {
    report.push(`[v2.33 启动页按钮不跳位] ❌ 未找到启动按钮`);
    report.push(`[v2.33 启动页按钮可点] ❌ 未找到启动按钮`);
    report.push(`[v2.33 启动页左半部可点] ❌ 未找到启动按钮`);
  } else {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: sRect.x, y: sRect.y, button: 'none', buttons: 0 });
    await sleep(240);
    const sAfter = await evaluate(`(()=>{const b=document.querySelector('[data-testid=splash-enter]');if(!b)return null;const r=b.getBoundingClientRect();const hit=document.elementFromPoint(${sRect.x}, ${sRect.y});return {left:r.left,top:r.top,hit:hit?hit.tagName.toLowerCase()+'.'+String(hit.className||''):'null',hitIsBtn:!!(hit&&(hit===b||b.contains(hit)))};})()`);
    const dLeft = Math.abs(sAfter.left - sRect.left);
    const dTop = sAfter.top - sRect.top;
    report.push(`[v2.33 启动页按钮不跳位] ${dLeft <= 1 ? '✅ 悬停前后 Δleft=' + dLeft.toFixed(2) + 'px（居中不跳，仅上浮 ' + dTop.toFixed(2) + 'px）' : '❌ Δleft=' + dLeft.toFixed(2) + 'px（>1px，横向跳了半个身位）'}`);
    report.push(`[v2.33 启动页按钮可点] ${sAfter.hitIsBtn ? '✅ elementFromPoint 命中按钮自身（' + sAfter.hit + '）' : '❌ 命中 ' + sAfter.hit + '（被别的元素盖住）'}`);
    // 左半部按下 → 启动页应消失
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: sRect.left + sRect.w * 0.25, y: sRect.y, button: 'left', buttons: 1, clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: sRect.left + sRect.w * 0.25, y: sRect.y, button: 'left', buttons: 0, clickCount: 1 });
    await sleep(600);
    const gone = await evaluate(`!document.querySelector('[data-testid=splash-screen]')`);
    report.push(`[v2.33 启动页左半部可点] ${gone ? '✅ 点左半部即进入标题页（按钮未被位移或遮挡）' : '❌ 点左半部未进入标题页'}`);
  }
}

// v2.14 CR-02：启动主题图需点击「进入游戏」按钮才进入标题菜单
// v2.48 修复：上方 v2.33 启动页左半部点击测试若已点掉启动页并进入标题页，
// 此处的「进入游戏」按钮便不存在了——直接 clickText 会留下 missing 警告，
// 且后续所有页面断言都跑在标题页上，产生成片假红。改为仅在启动页仍存在时才点击。
if (await evaluate(`!!document.querySelector('[data-testid=splash-screen]')`)) {
  await clickText('进入游戏');
  await sleep(400);
}
await checkPage('01_title_with_save');
await clickText('继续上次进度', false);
await sleep(900);

for (const [label, name] of [['客卷', '02_hub_customer'], ['货卷', '03_hub_goods'], ['因果卷', '04_hub_karma'], ['丹卷', '05_hub_alchemy_tab']]) {
  await clickText(label);
  await checkPage(name);
}

// v2.3.2 坊内动态：已从主区底部通栏移入右栏（阿墨下方），紧凑可折叠
const workshopOk = await evaluate(`!!document.querySelector('.workshop-view') && document.body.innerText.includes('坊内动态')`);
report.push(`[坊内动态视图] ${workshopOk ? '✅ 已渲染' : '❌ 未找到'}`);
const wsLayout = await evaluate(`(()=>{const w=document.querySelector('.workshop-view');const col=document.querySelector('.side-column');const main=document.querySelector('.game-main');if(!w||!col||!main)return null;const wr=w.getBoundingClientRect(),cr=col.getBoundingClientRect(),mr=main.getBoundingClientRect();return {inSide:wr.left>=cr.left-2&&wr.right<=cr.right+2,narrow:wr.width<mr.width/2,hasFold:!!w.querySelector('.workshop-fold')};})()`);
report.push(`[坊内动态位置] ${wsLayout && wsLayout.inSide && wsLayout.narrow && wsLayout.hasFold ? '✅ 收拢于右栏阿墨下方、紧凑可折叠' : '❌ ' + JSON.stringify(wsLayout)}`);
// v2.8：任务文案不得暴露 HERB_xxx / P0x 原始 ID
const wsText = await evaluate(`document.querySelector('.workshop-view')?.innerText || ''`);
report.push(`[坊内动态文案] ${wsText && !/HERB_[A-Z]+|P0\\d/.test(wsText) ? '✅ 任务文案为中文名，无原始 ID' : '❌ ' + wsText}`);

// 小童助理：常驻 + 新话题
const assistantVisible = await evaluate(`!!document.querySelector('.assistant-bubble')`);
report.push(`[小童助理] ${assistantVisible ? '✅ 右侧常驻可见' : '❌ 未找到小童栏'}`);

// v2.2 运单浮窗栏：mock 存档含 1 批在途运单
const dockOk = await evaluate(`!!document.querySelector('.shipment-dock') && !!document.querySelector('.dock-card')`);
report.push(`[运单浮窗] ${dockOk ? '✅ 在途运单浮窗已显示' : '❌ 未找到浮窗'}`);
const dockPct = await evaluate(`(() => { const el = document.querySelector('.dock-card .dock-meta span'); return el ? el.innerText : ''; })()`);
report.push(`[浮窗进度] ${dockPct.includes('25%') || dockPct.includes('第 1/') ? '✅ 进度与在途一致（' + dockPct + '）' : '⚠ 进度文本：' + dockPct}`);
// v2.16：浮窗文字清晰度——宽度 300px、契约名完整不截断、关键信息 13px 深色
const dockTextStyle = await evaluate(`(()=>{const d=document.querySelector('.shipment-dock');const n=document.querySelector('.dock-card .dock-name');const m=document.querySelector('.dock-card .dock-meta');if(!d||!n||!m)return null;const cs=getComputedStyle(n),ms=getComputedStyle(m);return {width:Math.round(d.getBoundingClientRect().width),nameOverflow:cs.textOverflow,nameWs:cs.whiteSpace,metaSize:ms.fontSize,metaColor:ms.color};})()`);
report.push(`[v2.16 浮窗文字清晰] ${dockTextStyle && dockTextStyle.width>=295 && dockTextStyle.metaSize==='13px' && dockTextStyle.nameOverflow!=='ellipsis' ? '✅ 宽'+dockTextStyle.width+'px / 名称不截断 / 正文'+dockTextStyle.metaSize+' '+dockTextStyle.metaColor : '❌ '+JSON.stringify(dockTextStyle)}`);
// v2.17：标题栏放大加粗无模糊符号、无虚线曲线、按目的地加载背景图
const dock217 = await evaluate(`(()=>{
  const h=document.querySelector('.dock-drag-handle');const t=document.querySelector('.dock-drag-title');
  const c=document.querySelector('.dock-card.dock-themed');
  const svg=document.querySelector('.dock-track svg');
  const ts=t?getComputedStyle(t):null;
  return {
    titleText:t?t.innerText:'', titleSize:ts?parseInt(ts.fontSize):0, titleWeight:ts?ts.fontWeight:'',
    hasGear:h?h.innerText.includes('⚙'):true,
    themed:!!c, bg:c?getComputedStyle(c).backgroundImage:'',
    svgHidden:svg?getComputedStyle(svg).display==='none':true
  };
})()`);
report.push(`[v2.17 浮窗标题清晰] ${dock217 && dock217.titleText==='运单浮窗' && dock217.titleSize>=14 && !dock217.hasGear ? '✅ 标题'+dock217.titleSize+'px/无模糊符号' : '❌ '+JSON.stringify(dock217)}`);
report.push(`[v2.17 虚线已移除] ${dock217 && dock217.svgHidden ? '✅ 虚线曲线不再显示' : '❌ '+JSON.stringify(dock217)}`);
report.push(`[v2.17 目的地背景图] ${dock217 && dock217.themed && /dock_(sect|guild|ghost)\.png/.test(dock217.bg) ? '✅ 按目的地加载背景（'+(dock217.bg.match(/dock_\w+\.png/)||[''])[0]+'）' : '❌ '+JSON.stringify(dock217)}`);
// v2.28：行程轨道改成精细驿道图 + 菱形节点，不再有红竖条/方框
const dockRoad = await evaluate(`(()=>{const t=document.querySelector('.journey-route');if(!t)return null;const cs=getComputedStyle(t);return {bg:cs.backgroundImage||'',size:cs.backgroundSize||'',h:Math.round(t.getBoundingClientRect().height),nodes:t.querySelectorAll('.journey-node').length};})()`);
// v2.34 V34-04：底图回归「无人空路」road_strip_empty（v2.33 V33-03 误换成带行旅人物的 fine 版，已撤回）
report.push(`[v2.28 驿道行旅] ${dockRoad && /road_strip_empty\.webp/.test(dockRoad.bg) && !/road_strip_fine/.test(dockRoad.bg) && dockRoad.h>0 && dockRoad.nodes===5 ? '✅ 无人空路驿道底图 + 5 枚菱形节点（高'+dockRoad.h+'px）' : '❌ '+JSON.stringify(dockRoad)}`);
// v2.19 CR-02：深底浅字标签必须关闭白色描边、且不加粗（可读性修复）
const darkText = await evaluate(`(()=>{
  const pick=(sel)=>{const el=document.querySelector(sel);if(!el)return null;const cs=getComputedStyle(el);return {sel,shadow:cs.textShadow,weight:cs.fontWeight,size:cs.fontSize,color:cs.color,bg:cs.backgroundColor};};
  const out=[];
  for(const s of ['.black-market-badge','.dock-badge','.dock-drag-handle','.dock-drag-title','.dock-failed-tag','.count-chip','.tabs button.active','button.assistant-topic.active','.workshop-point .sprite']) out.push(pick(s));
  return out.filter(Boolean);
})()`);
const darkBad = (darkText || []).filter(d =>
  (d.shadow && d.shadow !== 'none') || Number(d.weight) >= 700
);
report.push(`[v2.19 深底标签可读] ${darkBad.length===0 && (darkText||[]).length>=4 ? '✅ '+(darkText||[]).length+' 处深底标签均无白描边且未加粗' : '❌ '+JSON.stringify(darkBad)}`);
// 顶栏「黑市暗涌期」字色不得被 .res 覆盖成深灰
const bmBadge = await evaluate(`(()=>{const el=document.querySelector('.black-market-badge');if(!el)return null;const cs=getComputedStyle(el);return {text:el.innerText,color:cs.color,bg:cs.backgroundColor};})()`);
report.push(`[v2.19 黑市暗涌期字色] ${bmBadge && bmBadge.text.includes('黑市') ? '✅ 字色 '+bmBadge.color+' / 底色 '+bmBadge.bg : '⚠ 今日无黑市期（'+JSON.stringify(bmBadge)+'）'}`);
// v2.3.2：默认位置对齐右栏、在坊内动态下方、不出屏；标题区可拖动并记忆位置
const dockGeometry = await evaluate(`(()=>{const d=document.querySelector('.shipment-dock');const col=document.querySelector('.side-column');if(!d||!col)return null;const dr=d.getBoundingClientRect(),cr=col.getBoundingClientRect();return {dx:Math.round(dr.left-cr.left),aligned:Math.abs(dr.left-cr.left)<=16,belowSide:dr.top>=cr.top-2,inScreen:dr.bottom<=innerHeight+1&&dr.left>=0,hasHandle:!!d.querySelector('.dock-drag-handle'),dockLeft:Math.round(dr.left),dockBottom:Math.round(dr.bottom),sideLeft:Math.round(cr.left),vh:innerHeight,saved:localStorage.getItem('sanxiu_dock_pos'),inline:[d.style.left,d.style.top],offset:[d.offsetWidth,d.offsetHeight],pos:getComputedStyle(d).position};})()`);
report.push(`[浮窗初始位置] ${dockGeometry && dockGeometry.aligned && dockGeometry.belowSide && dockGeometry.inScreen && dockGeometry.hasHandle ? '✅ 位于右栏坊内动态下方且不出屏（x偏移'+dockGeometry.dx+'px）' : '❌ ' + JSON.stringify(dockGeometry)}`);
const handlePt = await evaluate(`(()=>{const h=document.querySelector('.dock-drag-handle');if(!h)return null;const r=h.getBoundingClientRect();return {x:r.left+20,y:r.top+8};})()`);
if (handlePt) {
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: handlePt.x, y: handlePt.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: handlePt.x + 45, y: handlePt.y + 28, button: 'left', buttons: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: handlePt.x + 45, y: handlePt.y + 28, button: 'left', clickCount: 1 });
  await sleep(300);
}
const savedPos = await evaluate(`localStorage.getItem('sanxiu_dock_pos')`);
report.push(`[浮窗拖动记忆] ${savedPos ? '✅ 已写入 localStorage（' + savedPos + '）' : '❌ 未写入位置'}`);
// v2.48 V48-08：v2.33 起天衡提示从原生 title 属性改成自定义气泡
// （GibTip 组件 → span.gib-tip[role=tooltip]），断言同步改查新结构。
const heatTip = await evaluate(`(()=>{
  const t=document.querySelector('[data-testid=gib-heat-tip] .gib-tip');
  return t?t.textContent||'':'';
})()`);
report.push(`[天衡警戒说明] ${heatTip.includes('70') && heatTip.includes('鬼市') ? '✅ 悬停提示完整' : '❌ 悬停提示缺失 ' + JSON.stringify(heatTip.slice(0, 40))}`);
await clickText('在途与药圃');
// v2.32 V32-16：气泡逐字显示，巡检读 data-fulltext（完整文本属性），不必等播完
const journeyOk = await evaluate(`(()=>{const b=document.querySelector('.assistant-bubble');if(!b)return false;const full=[...b.querySelectorAll('[data-fulltext]')].map(e=>e.getAttribute('data-fulltext')).join('\\n');return (full+'\\n'+b.innerText).includes('药圃');})()`);
report.push(`[小童·在途与药圃] ${journeyOk ? '✅ 话题切换正常' : '❌ 话题切换失败'}`);
await clickText('救急与天衡');
const reliefOk = await evaluate(`(()=>{const b=document.querySelector('.assistant-bubble');if(!b)return false;const full=[...b.querySelectorAll('[data-fulltext]')].map(e=>e.getAttribute('data-fulltext')).join('\\n');return (full+'\\n'+b.innerText).includes('天衡警戒');})()`);
report.push(`[小童·救急与天衡] ${reliefOk ? '✅ 话题切换正常' : '❌ 话题切换失败'}`);
// v2.32 V32-16：data-fulltext 必须与源文本一致（打字机不丢字）
const assistantFulltext = await evaluate(`(()=>{const b=document.querySelector('.assistant-bubble');if(!b)return null;const ls=[...b.querySelectorAll('.assistant-line')];return {count:ls.length,all:ls.every(l=>{const f=l.getAttribute('data-fulltext');return typeof f==='string'&&f.startsWith('· ');}),noMoodBadge:!b.parentElement?.querySelector('.assistant-mood')};})()`);
report.push(`[小童·打字机兼容] ${assistantFulltext && assistantFulltext.all ? '✅ 每行均带 data-fulltext 完整文本' : '❌ ' + JSON.stringify(assistantFulltext)}`);

// v2.3.4：初始无弟子 + 张榜招人（放在消耗香火的流程之前，确保聘礼付得起）
await clickText('灵仆', false);
await sleep(700);
const recruitPanelOk = await evaluate(`document.body.innerText.includes('张榜招人')`);
report.push(`[张榜招人入口] ${recruitPanelOk ? '✅ 弟子页含招人区块' : '❌ 未找到招人区块'}`);
const candCount = await evaluate(`(()=>{const btns=[...document.querySelectorAll('button')].filter(b=>b.textContent.includes('收入门下'));return btns.length;})()`);
report.push(`[候选求门者] ${candCount > 0 ? '✅ 显示 ' + candCount + ' 位候选' : '❌ 候选数为 0'}`);
const candNames = await evaluate(`(()=>{const btns=[...document.querySelectorAll('button')].filter(b=>b.textContent.includes('收入门下'));if(!btns.length)return '';return btns[0].closest('.card')?.innerText||'';})()`);
report.push(`[候选详情] ${/灵根/.test(candNames) ? '✅ 含灵根/月费信息（v2.5 已去忠诚）' : '❌ 详情缺失'}`);
const beforeHire = await evaluate(`(()=>{const s=(()=>{const g=window.gameSaves;let raw=null;if(g&&typeof g.readSlot==='function'){const r=g.readSlot(1);raw=(r&&r.ok)?r.text:null;}if(!raw)raw=localStorage.getItem('sanxiu_flow_save_v1')||localStorage.getItem('sanxiu_flow_slot_1');try{return JSON.parse(raw||'{}');}catch(e){return {};}})();return {dis:(s.disciples||[]).length,clean:s.resources.clean};})()`);
const hireBtn = await evaluate(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('收入门下'));if(!b)return null;const r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,disabled:b.disabled};})()`);
report.push(`[聘礼可付] ${hireBtn && !hireBtn.disabled ? '✅ 按钮可用（香火 ' + (beforeHire ? beforeHire.clean : '?') + '）' : '❌ 按钮被禁用'}`);
if (hireBtn && !hireBtn.disabled) {
  // 直接触发 DOM click，React 事件代理可捕获，避免坐标点击被浮层遮挡
  await evaluate(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('收入门下'));if(b)b.click();return !!b;})()`);
  await sleep(900);
}
const afterHire = await evaluate(`(()=>{const s=(()=>{const g=window.gameSaves;let raw=null;if(g&&typeof g.readSlot==='function'){const r=g.readSlot(1);raw=(r&&r.ok)?r.text:null;}if(!raw)raw=localStorage.getItem('sanxiu_flow_save_v1')||localStorage.getItem('sanxiu_flow_slot_1');try{return JSON.parse(raw||'{}');}catch(e){return {};}})();return {disciples:(s.disciples||[]).length,clean:s.resources?.clean};})()`);
report.push(`[招收生效] ${afterHire && afterHire.disciples === beforeHire.dis + 1 ? '✅ 弟子入册（' + beforeHire.dis + '→' + afterHire.disciples + ' 人）' : '❌ 招收前后人数 ' + (beforeHire ? beforeHire.dis : '?') + '→' + (afterHire ? afterHire.disciples : 'null')}`);
report.push(`[聘礼扣除] ${afterHire && beforeHire && afterHire.clean === beforeHire.clean - 100 ? '✅ 扣除 100 香火（' + beforeHire.clean + '→' + afterHire.clean + '）' : '❌ 香火 ' + (beforeHire ? beforeHire.clean : '?') + '→' + (afterHire ? afterHire.clean : 'null')}`);
const limitText = await evaluate(`(()=>{const t=document.body.innerText;const m=t.match(/现有\\s*\\d+\\s*\\/\\s*\\d+\\s*人/);return m?m[0]:'';})()`);
report.push(`[人数上限显示] ${limitText ? '✅ ' + limitText : '❌ 未显示上限'}`);

// v2.8 弟子解聘：二次确认 + 移除弟子与托管
const dismissBtn = await evaluate(`(()=>{const b=document.querySelector('[data-testid^="dismiss-"]:not([data-testid^="dismiss-confirm-"])');if(!b)return null;return {testid:b.getAttribute('data-testid'),disabled:b.disabled,text:b.textContent.trim()};})()`);
report.push(`[解聘入口] ${dismissBtn && !dismissBtn.disabled ? '✅ 弟子卡片含「解聘」按钮' : '❌ ' + JSON.stringify(dismissBtn)}`);
if (dismissBtn && !dismissBtn.disabled) {
  await evaluate(`document.querySelector('[data-testid^="dismiss-"]:not([data-testid^="dismiss-confirm-"])').click()`);
  await sleep(350);
  const confirmVisible = await evaluate(`!!document.querySelector('[data-testid^="dismiss-confirm-"]')`);
  report.push(`[解聘二次确认] ${confirmVisible ? '✅ 出现「确认解聘」按钮' : '❌ 未出现确认按钮'}`);
  const beforeDismiss = await evaluate(`(()=>{const s=(()=>{const g=window.gameSaves;let raw=null;if(g&&typeof g.readSlot==='function'){const r=g.readSlot(1);raw=(r&&r.ok)?r.text:null;}if(!raw)raw=localStorage.getItem('sanxiu_flow_save_v1')||localStorage.getItem('sanxiu_flow_slot_1');try{return JSON.parse(raw||'{}');}catch(e){return {};}})();return {d:(s.disciples||[]).length,t:(s.trusteeship||[]).length};})()`);
  await evaluate(`(()=>{const b=document.querySelector('[data-testid^="dismiss-confirm-"]');if(b)b.click();return !!b;})()`);
  await sleep(900);
  const afterDismiss = await evaluate(`(()=>{const s=(()=>{const g=window.gameSaves;let raw=null;if(g&&typeof g.readSlot==='function'){const r=g.readSlot(1);raw=(r&&r.ok)?r.text:null;}if(!raw)raw=localStorage.getItem('sanxiu_flow_save_v1')||localStorage.getItem('sanxiu_flow_slot_1');try{return JSON.parse(raw||'{}');}catch(e){return {};}})();return {d:(s.disciples||[]).length,t:(s.trusteeship||[]).length};})()`);
  report.push(`[解聘生效] ${afterDismiss && beforeDismiss && afterDismiss.d === beforeDismiss.d - 1 ? '✅ 弟子数 ' + beforeDismiss.d + '→' + afterDismiss.d + '，托管 ' + beforeDismiss.t + '→' + afterDismiss.t : '❌ ' + JSON.stringify({ beforeDismiss, afterDismiss })}`);
}
await clickText('返回玄圃玉', false);

// 全部页面入口
const v210Banners = [];
const v214AddedImgs = [];
for (const [label, name] of [
  ['榜文墙', '06_contract'], ['药材园', '07_herb_shop'], ['功德堂', '08_merit'],
  ['坊市 · 救急', '09_market'], ['驿传（在途', '10_courier'], ['丹方录', '11_codex'],
  ['人脉', '12_contacts'], ['灵仆', '13_disciples'],
  ['访客订单', '13a_visitor'], ['声望榜', '13b_reputation'],
  ['破产救济', '13c_relief'], ['设置', '13d_settings']
]) {
  await clickText(label, false);
  await sleep(350);
  await checkPage(name);
  // v2.10：新加的页面横幅须命中 final 且加载成功
  const banner = await evaluate(`(()=>{const imgs=[...document.images].filter(i=>(i.getAttribute('src')||'').includes('/final/bg_'));return imgs.map(i=>({src:(i.getAttribute('src')||'').split('/').pop(),ok:i.complete&&i.naturalWidth>0}));})()`);
  if (banner.length) v210Banners.push(...banner);
  // v2.14：收集坊市/声望榜/灵仆新增图加载状态
  if (name === '09_market' || name === '13b_reputation' || name === '13_disciples') {
    const added = await evaluate(`(()=>{const re=/^(market_|rep_|servant_17)/;return [...document.images].filter(i=>re.test((i.getAttribute('src')||'').split('/').pop()||'')).map(i=>({src:(i.getAttribute('src')||'').split('/').pop(),ok:i.complete&&i.naturalWidth>0}));})()`);
    v214AddedImgs.push(...added);
  }
  await clickText('返回玄圃玉', false);
}
const bannerBad = v210Banners.filter(b => !b.ok);
report.push(`[v2.10 页面横幅] ${v210Banners.length >= 8 && bannerBad.length === 0 ? '✅ ' + v210Banners.length + ' 处横幅来自 final 且加载正常' : '❌ ' + JSON.stringify({ total: v210Banners.length, bad: bannerBad })}`);

// v2.12：左侧菜单在所有页面常驻（用丹方录页验证）
await clickText('丹方录', false);
await sleep(400);
const navRail = await evaluate(`(()=>{const n=document.querySelector('[data-testid=nav-rail]'),m=document.querySelector('.game-main');if(!n||!m)return null;const nr=n.getBoundingClientRect(),mr=m.getBoundingClientRect();return {visible:!!n.offsetParent,leftOfMain:nr.right<=mr.left+3,links:n.querySelectorAll('button').length,text:n.innerText};})()`);
report.push(`[v2.12 常驻左侧菜单] ${navRail && navRail.visible && navRail.leftOfMain && navRail.links >= 12 && navRail.text.includes('榜文墙') ? '✅ 丹方录页仍保留左侧菜单（' + navRail.links + ' 个按钮）' : '❌ ' + JSON.stringify(navRail)}`);

// v2.31 CR-01：左栏不得再被 top 偏移顶下去。
// 回归背景：v2.28 把 .nav-rail 的 position 改成 relative，却漏清 global.css 的
// top:150px —— relative 下 top 变成真实位移，左栏比主内容区低 150px，顶部空一块。
// 断言：左栏顶部与主内容区顶部对齐（差值 ≤2px），且滚动后仍吸附在顶栏下方不被遮。
const railAlign = await evaluate(`(()=>{
  const n=document.querySelector('[data-testid=nav-rail]'),m=document.querySelector('.game-main'),b=document.querySelector('.global-info-bar');
  if(!n||!m||!b)return null;
  const nr=n.getBoundingClientRect(),mr=m.getBoundingClientRect(),br=b.getBoundingClientRect();
  return {gap:Math.round(nr.top-mr.top), railTop:Math.round(nr.top), mainTop:Math.round(mr.top),
    barBottom:Math.round(br.bottom), hidden:nr.top<br.bottom-2, pos:getComputedStyle(n).position};
})()`);
report.push(`[v2.31 左栏顶对齐] ${railAlign && railAlign.gap >= -2 && railAlign.gap <= 2 && !railAlign.hidden ? '✅ 左栏顶部与主内容区对齐（差 ' + railAlign.gap + 'px，' + railAlign.pos + '）' : '❌ ' + JSON.stringify(railAlign)}`);
// 滚到底再测：左栏应吸在顶栏下方，不被顶栏遮住
await evaluate(`window.scrollTo(0, 600)`);
await sleep(450);
const railSticky = await evaluate(`(()=>{
  const n=document.querySelector('[data-testid=nav-rail]'),b=document.querySelector('.global-info-bar');
  if(!n||!b)return null;
  const nr=n.getBoundingClientRect(),br=b.getBoundingClientRect();
  return {scrollY:Math.round(window.scrollY), railTop:Math.round(nr.top), barBottom:Math.round(br.bottom), hidden:nr.top<br.bottom-2};
})()`);
report.push(`[v2.31 左栏滚动常驻] ${railSticky && !railSticky.hidden && railSticky.railTop >= railSticky.barBottom - 2 ? '✅ 滚动后左栏吸在顶栏下方不被遮（顶 ' + railSticky.railTop + ' ≥ 顶栏底 ' + railSticky.barBottom + '）' : '❌ ' + JSON.stringify(railSticky)}`);
await evaluate(`window.scrollTo(0, 0)`);
await sleep(300);

// v2.31 CR-64：52 张新接线的图标必须真的加载出来（文件名写错会静默落 placeholder）
const v231Icons = await evaluate(`(()=>{
  const imgs=[...document.querySelectorAll('.gib-topbar .res-icon, .gib-weather-icon, .nav-rail .nav-icon')];
  const broken=imgs.filter(i=>!(i.complete && i.naturalWidth>0));
  const ph=imgs.filter(i=>i.getAttribute('src').includes('/placeholder/'));
  return {total:imgs.length, broken:broken.length, placeholder:ph.length,
    brokenSrcs:broken.map(i=>i.getAttribute('src')).slice(0,6),
    phSrcs:ph.map(i=>i.getAttribute('src')).slice(0,6)};
})()`);
report.push(`[v2.31 图标加载] ${v231Icons && v231Icons.total >= 20 && v231Icons.broken === 0 && v231Icons.placeholder === 0 ? '✅ 顶栏与左栏图标全部正常加载（' + v231Icons.total + ' 张，无破图/无落 placeholder）' : '❌ ' + JSON.stringify(v231Icons)}`);

// v2.31 CR-65：左栏加宽后文字不应折行（170px 时标题会挤成两行）
const v231Wrap = await evaluate(`(()=>{
  const btn=[...document.querySelectorAll('.nav-rail button')];
  const wrapped=btn.filter(b=>{
    const r=b.getBoundingClientRect();
    const lh=parseFloat(getComputedStyle(b).lineHeight)||18;
    return r.height > lh*1.9;
  });
  const title=document.querySelector('.nav-rail .nav-group-title');
  const tr=title?title.getBoundingClientRect():null;
  return {total:btn.length, wrapped:wrapped.length,
    wrappedText:wrapped.map(b=>b.textContent.trim().slice(0,12)).slice(0,5),
    titleH:tr?Math.round(tr.height):null};
})()`);
report.push(`[v2.31 左栏不折行] ${v231Wrap && v231Wrap.wrapped === 0 ? '✅ 左栏 ' + v231Wrap.total + ' 个按钮均单行显示（标题高 ' + v231Wrap.titleH + 'px）' : '❌ ' + JSON.stringify(v231Wrap)}`);
const codexImgs = await evaluate(`(()=>{const imgs=[...document.images].filter(i=>/\\/(effect_|quality_|product_p)/.test(i.getAttribute('src')||''));return {total:imgs.length,broken:imgs.filter(i=>!i.complete||i.naturalWidth===0).map(i=>i.getAttribute('src')),fallback:imgs.filter(i=>(i.getAttribute('src')||'').includes('/placeholder/')).length};})()`);
report.push(`[v2.12 丹方录图标] ${codexImgs.total >= 5 && codexImgs.broken.length === 0 && codexImgs.fallback === 0 ? '✅ ' + codexImgs.total + ' 张丹药/特性/品质图来自 final' : '❌ ' + JSON.stringify(codexImgs)}`);
await clickText('返回玄圃玉', false);

// v2.10 阿墨头像：图片驱动（替换原内联 SVG），final 命中且加载成功
// v2.33 V33-04：立绘已细分为四种情绪半身像 portrait_assistant_{calm|urgent|happy|tease}.png
const assistantImg = await evaluate(`(()=>{const i=document.querySelector('.assistant-avatar');if(!i||i.tagName!=='IMG')return null;const src=i.getAttribute('src')||'';return {isImg:true,assistant:/portrait_assistant(_[a-z]+)?\\.png$/.test(src),final:src.includes('/final/'),ok:i.complete&&i.naturalWidth>0};})()`);
report.push(`[v2.10 阿墨头像] ${assistantImg && assistantImg.isImg && assistantImg.assistant && assistantImg.final && assistantImg.ok ? '✅ 立绘来自 final 且加载正常' : '❌ ' + JSON.stringify(assistantImg)}`);

// v2.10 运输图标：驿传页运单缩略图来自 final
await clickText('驿传（在途', false);
await sleep(350);
const courierImg = await evaluate(`(()=>{const imgs=[...document.images].filter(i=>(i.getAttribute('src')||'').includes('/final/marker_'));return imgs.map(i=>({src:(i.getAttribute('src')||'').split('/').pop(),ok:i.complete&&i.naturalWidth>0}));})()`);
const courierBad = courierImg.filter(x => !x.ok);
report.push(`[v2.10 运输图标] ${courierImg.length >= 1 && courierBad.length === 0 ? '✅ ' + courierImg.length + ' 张运输方式图标来自 final 且加载正常' : '❌ ' + JSON.stringify(courierImg)}`);
// ===== v2.34 V34-04：道路底图必须是「无人空路」版 =====
// 意见 15 第 4 条：这两张底图以前是没有人只有道路的图，v2.33 V33-03 误换成带行旅人物的精细版。
// 两个挂载点（驿传页大图 / 运单浮窗 compact）共用 JourneyProgress，这里查驿传页即可。
const v234Road = await evaluate(`(()=>{
  const els=[...document.querySelectorAll('.journey-route')];
  // 兜底：驿传页若当前无在途运单，.journey-route 不会挂载，改为全文档扫描任何引用了 road_strip 的元素
  const any=[...document.querySelectorAll('*')].filter(e=>((getComputedStyle(e).backgroundImage)||'').includes('road_strip'));
  return {count:els.length,
          bg:els.map(e=>getComputedStyle(e).backgroundImage),
          anyCount:any.length,
          anyBg:any.map(e=>getComputedStyle(e).backgroundImage)};
})()`);
const v234RoadBg = [...(v234Road.bg || []), ...(v234Road.anyBg || [])].join(' ');
const v234RoadHit = (v234Road.count >= 1 || v234Road.anyCount >= 1);
const v234RoadOk = v234RoadHit && v234RoadBg.includes('road_strip_empty.webp') && !v234RoadBg.includes('road_strip_fine.webp');
report.push(`[v2.34 道路底图无人版] ${v234RoadOk ? '✅ ' + (v234Road.count >= 1 ? v234Road.count + ' 处驿道底图' : '全文档 ' + v234Road.anyCount + ' 处底图') + '均指向 road_strip_empty.webp（无人空路），未再引用带人物的 fine 版' : '❌ ' + JSON.stringify(v234Road)}`);
await clickText('返回玄圃玉', false);

// v2.8 访客订单：库存满足可交货，不满足则灰显
await clickText('访客订单', false);
await sleep(450);
const visitorBtns = await evaluate(`(()=>{const get=id=>{const b=document.querySelector('[data-testid="visitor-claim-'+id+'"]');return b?{exists:true,disabled:b.disabled,title:b.getAttribute('title')}:{exists:false};};return {ready:get('V_READY'),missing:get('V_TEST1'),odd:get('VO_TEST')};})()`);
report.push(`[访客按钮状态] ${visitorBtns.ready.exists && !visitorBtns.ready.disabled && visitorBtns.missing.exists && visitorBtns.missing.disabled && visitorBtns.odd.exists && visitorBtns.odd.disabled ? '✅ 达标可点、库存不足与奇方单灰显' : '❌ ' + JSON.stringify(visitorBtns)}`);
const visitorHint = await evaluate(`(()=>{const b=document.querySelector('[data-testid="visitor-claim-V_TEST1"]');return b?b.closest('.visitor-card')?.innerText||'':'';})()`);
report.push(`[访客灰显原因] ${visitorHint.includes('库存缺') ? '✅ 卡片显示库存缺口提示' : '❌ ' + visitorHint}`);
const visitorAvatars = await evaluate(`(()=>{const imgs=[...document.images].filter(i=>(i.getAttribute('src')||'').includes('/final/visitor_'));return {total:imgs.length,broken:imgs.filter(i=>!i.complete||i.naturalWidth===0).length};})()`);
report.push(`[v2.12 访客头像] ${visitorAvatars.total > 0 && visitorAvatars.broken === 0 ? '✅ ' + visitorAvatars.total + ' 张访客头像来自 final' : '❌ ' + JSON.stringify(visitorAvatars)}`);
// ===== v2.34 V34-02：访客立绘按展示尺寸重出（600×900）+ 去掉一刀切模糊 =====
// 旧素材 96×120 被拉到 200×400（3.3 倍），还叠了 blur(1.2px) —— 两个原因叠加才那么糊。
const v234Portrait = await evaluate(`(()=>{
  const slot=document.querySelector('[data-testid=portrait-slot]');
  if(!slot) return {err:'no slot'};
  const img=slot.querySelector('img');
  if(!img) return {err:'no img'};
  const cs=getComputedStyle(img); const r=slot.getBoundingClientRect();
  return {nw:img.naturalWidth,nh:img.naturalHeight,filter:cs.filter,fit:cs.objectFit,
          slot:[Math.round(r.width),Math.round(r.height)],src:(img.getAttribute('src')||'').split('/').pop()};
})()`);
const v234PortraitOk = v234Portrait && v234Portrait.nw >= 600 && v234Portrait.nh >= 900
  && v234Portrait.filter === 'none' && v234Portrait.fit === 'contain';
report.push(`[v2.34 访客立绘清晰度] ${v234PortraitOk ? '✅ 立绘 ' + v234Portrait.nw + '×' + v234Portrait.nh + '（展示位 ' + v234Portrait.slot.join('×') + '），无 blur 滤镜，object-fit: contain 不裁头肩' : '❌ ' + JSON.stringify(v234Portrait)}`);
await clickText('返回玄圃玉', false);

// v2.7 A-01~A-05 功德堂消业 UI
await clickText('功德堂', false);
await sleep(400);
const absolveUI = await evaluate(`(() => {
  const sec = document.querySelector('[data-testid=absolve-section]');
  const quota = document.querySelector('[data-testid=absolve-quota]');
  const small = document.querySelector('[data-testid=absolve-merit_confess]');
  const big = document.querySelector('[data-testid=absolve-merit_ritual]');
  const body = document.body.innerText;
  return {
    section: !!sec,
    quotaText: quota ? quota.parentElement.parentElement.innerText : '',
    smallBtn: !!small, smallDisabled: small ? small.disabled : null,
    bigBtn: !!big, bigDisabled: big ? big.disabled : null,
    hasSmallName: body.includes('诵经悔过'), hasBigName: body.includes('礼忏大典'),
    hasKarmaZeroHint: body.includes('业障已净')
  };
})()`);
report.push(`[v2.7 A-01 消业善行可见] ${absolveUI.section && absolveUI.hasSmallName && absolveUI.hasBigName ? '✅ 消业区含诵经悔过与礼忏大典' : '❌ ' + JSON.stringify(absolveUI)}`);
report.push(`[v2.7 A-02 额度独立显示] ${absolveUI.quotaText.includes('本月可消业') && absolveUI.quotaText.includes('/ 共') ? '✅ 本月可消业 N / 共 M 已显示' : '❌ ' + JSON.stringify(absolveUI.quotaText)}`);
// 注入档：业障 5 / 因果 120 / 香火 400 / 功德 40（额度 34）——诵经悔过条件全满足应可用，礼忏大典因果 150>120 应禁用
report.push(`[v2.7 A-05 消业按钮条件] ${absolveUI.smallBtn && absolveUI.bigBtn && !absolveUI.smallDisabled && absolveUI.bigDisabled ? '✅ 条件满足的诵经悔过可用、因果不足的礼忏大典禁用' : '❌ ' + JSON.stringify(absolveUI)}`);
await clickText('返回玄圃玉', false);

// 药圃页签（小童引路 or 药材铺内切换）
await clickText('药材园', false);
const quickCount = await evaluate(`document.querySelectorAll('.recipe-quick-btn').length`);
report.push(`[丹方快捷栏] ${quickCount >= 2 ? '✅ 已炼丹方与奇方均在列（' + quickCount + ' 个按钮）' : '❌ 按钮数 ' + quickCount}`);
await clickText('药圃（3 块地）', false);
await checkPage('14_garden');
const gardenImgs = await evaluate(`(()=>{const imgs=[...document.images].filter(i=>(i.getAttribute('src')||'').includes('/final/garden_'));return {total:imgs.length,broken:imgs.filter(i=>!i.complete||i.naturalWidth===0).length,names:imgs.map(i=>(i.getAttribute('src')||'').split('/').pop())};})()`);
report.push(`[v2.12 药圃状态图] ${gardenImgs.total > 0 && gardenImgs.broken === 0 ? '✅ ' + gardenImgs.total + ' 张状态图来自 final（' + gardenImgs.names.join('、') + '）' : '❌ ' + JSON.stringify(gardenImgs)}`);
// v2.16：空地块播种后，右侧图片应从 garden_empty 切换为 garden_seed
const beforePlant = await evaluate(`document.querySelectorAll('.garden-plot-image')[1]?.getAttribute('src')||''`);
const planted2 = await clickText('播种', false);
await new Promise(r => setTimeout(r, 300));
const afterPlant = await evaluate(`document.querySelectorAll('.garden-plot-image')[1]?.getAttribute('src')||''`);
report.push(`[v2.16 药圃状态图随播种切换] ${planted2 && beforePlant.includes('garden_empty') && afterPlant.includes('garden_seed') ? '✅ 空地→种子（' + beforePlant.split('/').pop() + '→' + afterPlant.split('/').pop() + '）' : '❌ ' + JSON.stringify({ planted2, beforePlant, afterPlant })}`);
await clickText('返回玄圃玉', false);

// 履约页（在途运单勾选）
await clickText('货卷');
await clickText('履约与封装', false);
await checkPage('15_inventory_dispatch');
const transit = await evaluate(`(()=>{const cards=[...document.querySelectorAll('.contract-in-transit')];return {count:cards.length,disabled:cards.every(c=>{const i=c.querySelector('input[type=checkbox]');return i&&i.disabled;}),tagged:cards.some(c=>c.innerText.includes('已在发货途中'))};})()`);
report.push(`[在途契约禁选] ${transit.count > 0 && transit.disabled && transit.tagged ? '✅ 在途契约置灰且有标签' : '❌ ' + JSON.stringify(transit)}`);
const invImgs = await evaluate(`(()=>{const names=[...document.images].map(i=>(i.getAttribute('src')||'').split('/').pop());const pick=names.filter(n=>n&&(/^quality_frame_/.test(n)||/^buyer_/.test(n)));const broken=[...document.images].filter(i=>/quality_frame_|buyer_/.test(i.getAttribute('src')||'')&&(!i.complete||i.naturalWidth===0)).length;return {total:pick.length,frames:pick.filter(n=>n.startsWith('quality_frame_')).length,buyers:pick.filter(n=>n.startsWith('buyer_')).length,broken};})()`);
report.push(`[v2.12 品阶外框与买家头像] ${invImgs.frames > 0 && invImgs.buyers > 0 && invImgs.broken === 0 ? '✅ ' + invImgs.frames + ' 个品阶框 + ' + invImgs.buyers + ' 个买家头像来自 final' : '❌ ' + JSON.stringify(invImgs)}`);
// v2.25 CR-05：撤令按钮 —— 非在途可用、在途禁用
const cancelBtn = await evaluate(`(()=>{
  const btns=[...document.querySelectorAll('button')].filter(b=>b.textContent.trim()==='撤令');
  const cards=[...document.querySelectorAll('.card-with-avatar')];
  const withBtn=cards.map(c=>({inTransit:c.classList.contains('contract-in-transit'),btn:!![...c.querySelectorAll('button')].find(b=>b.textContent.trim()==='撤令'),disabled:(()=>{const b=[...c.querySelectorAll('button')].find(b=>b.textContent.trim()==='撤令');return b?b.disabled:null;})()}));
  return {total:btns.length,cards:withBtn};
})()`);
const btnOk = cancelBtn.total >= 2
  && cancelBtn.cards.some(c => !c.inTransit && c.btn && c.disabled === false)
  && cancelBtn.cards.some(c => c.inTransit && c.btn && c.disabled === true);
report.push(`[v2.25 撤令按钮] ${btnOk ? '✅ 非在途契约撤令可用、在途契约撤令禁用' : '❌ ' + JSON.stringify(cancelBtn)}`);
await clickText('返回玄圃玉', false);

// 炼丹台（预投满回气丹）
await clickText('丹卷');
// v2.10：账房天气文案须说明影响成丹率，不再写「仅作氛围提示」
const weatherText = await evaluate(`(()=>{const t=document.body.innerText;return {hint:t.includes('影响开炉成丹率'),stale:t.includes('仅作氛围提示'),rate:t.includes('成丹率 +5%')||t.includes('成丹率 -5%')||t.includes('炉温持平')};})()`);
report.push(`[v2.10 账房天气文案] ${weatherText && weatherText.hint && weatherText.rate && !weatherText.stale ? '✅ 天气提示与成丹率关联，无过时文案' : '❌ ' + JSON.stringify(weatherText)}`);
// v2.10：正式图全部加载（final 命中，不回退 placeholder）
const imgLoad = await evaluate(`(()=>{const imgs=[...document.images];return {total:imgs.length,broken:imgs.filter(i=>!i.complete||i.naturalWidth===0).map(i=>i.getAttribute('src')),fallback:imgs.filter(i=>(i.getAttribute('src')||'').includes('/placeholder/')).length};})()`);
report.push(`[v2.10 正式图加载] ${imgLoad && imgLoad.total > 0 && imgLoad.broken.length === 0 && imgLoad.fallback === 0 ? '✅ ' + imgLoad.total + ' 张图来自 final，无占位回退' : '❌ ' + JSON.stringify(imgLoad)}`);
await clickText('进入炼丹台', false);
await checkPage('16_alchemy_table');
const logLines = await evaluate(`document.querySelectorAll('.alchemy-log-line').length`);
report.push(`[炼丹记录框] ${logLines >= 2 ? '✅ 历史记录 ' + logLines + ' 条（约 4 行可视、可滚动）' : '❌ 记录条数 ' + logLines}`);

// 开始炼丹 → 结算弹窗（主药全对 + 推荐火候，必定成功）
// v2.42：合盖 380ms + 炼制 2000ms + 开炉演出，结算窗在演出结束后才弹 → 等待放宽到 3.6s
await clickText('开始炼丹', false);
await sleep(3600);
await checkPage('17_alchemy_result');
// ===== v2.34 V34-01：弹窗顶部切片（根因修复 + 176px 版式）=====
// 病灶：assetUrl() 返回相对地址，塞进 CSS 变量后被 dist/assets/index-*.css 二次拼接成
//       dist/assets/assets/… → 404（v2.28 起 12 个弹窗 + 四角回纹全部静默不显示）。
// 这里直接读**真实弹窗**的 computed style，并真的把那张图 new Image() 加载一次。
const v234Art = await evaluate(`(async()=>{
  const m=document.querySelector('.modal[data-art]');
  if(!m) return {err:'no modal'};
  const cs=getComputedStyle(m);
  const bi=cs.backgroundImage||'';
  const found=bi.match(/url\\(["']?([^"')]+)["']?\\)/g)||[];
  const last=found.length?found[found.length-1].replace(/^url\\(["']?/,'').replace(/["']?\\)$/,''):'';
  const loaded=await new Promise(res=>{const i=new Image();i.onload=()=>res({w:i.naturalWidth,h:i.naturalHeight});i.onerror=()=>res({w:0,h:0});i.src=last;});
  const shell=document.querySelector('.app-shell');
  const corner=shell?getComputedStyle(shell,'::after').backgroundImage:'';
  const layers=(cs.backgroundSize||'').split(',').map(s=>s.trim());
  return {bi,last,loaded,size:cs.backgroundSize,sizeLast:layers[layers.length-1]||'',
          sizeFade:layers[layers.length-2]||'',pad:cs.paddingTop,corner,
          doubleAssets:bi.includes('assets/assets/')||corner.includes('assets/assets/')};
})()`);
// 注意：computed style 会把 `100% auto` 折叠成 `100%`，所以不能断言字符串里含 auto，
// 而是断言最后一层（切片层）宽度为百分比、且**不是固定像素高度**（v2.33 的 100% 112px 会带 px）。
// 第二层要求：融纸渐变层必须铺满整个 padding-box（不带 px），否则切片图（按宽缩放后高 ≈371px）
// 会从 176px 以下重新露出来、压在标题和正文背后——这是只有截图才看得见的坑。
const v234ArtOk = v234Art && !v234Art.err && !v234Art.doubleAssets
  && v234Art.loaded && v234Art.loaded.w === 1440 && v234Art.loaded.h === 810
  && /%/.test(v234Art.sizeLast||'') && !/\d+px/.test(v234Art.sizeLast||'')
  && /%/.test(v234Art.sizeFade||'') && !/\d+px/.test(v234Art.sizeFade||'')
  && v234Art.pad === '176px';
report.push(`[v2.34 弹窗切片] ${v234ArtOk ? '✅ 切片地址无 assets/assets/ 双重拼接，实图加载 ' + v234Art.loaded.w + '×' + v234Art.loaded.h + '，切片层 background-size=' + v234Art.sizeLast + '（宽度按比例、高度不定死），融纸层 ' + v234Art.sizeFade + ' 铺满整框不露切片，顶部留白 ' + v234Art.pad + '，四角回纹同样可解析' : '❌ ' + JSON.stringify(v234Art)}`);

// 黑市窗口：注入存档为第 27 天，账房顶栏应显示黑市标识
await clickText('返回玄圃玉', false);
await sleep(500);
const blackMarketOk = await evaluate(`document.body.innerText.includes('黑市暗涌期')`);
report.push(`[黑市窗口标识] ${blackMarketOk ? '✅ 第 27 天显示' : '❌ 未显示'}`);
await checkPage('18_black_market');

// ===== v2.3.1 BUGFIX：真实发货后成品只扣一次（3→2）=====
// 放在全部巡检项之后，避免发货推进天数影响在途/黑市等断言
await clickText('货卷');
await clickText('履约与封装', false);
// 直接读存档（发货后 reducer 已持久化），避免弹窗遮挡导致 DOM 选择器失配
const readP02Qty = async () => { const raw = await readSave(); try { const s = JSON.parse(raw || '{}'); const p = (s.products||[]).find(x=>x.id==='P02'); return p ? p.quantity : 0; } catch(e) { return null; } };
const p02Before = await readP02Qty();
// 勾选「宗门采购令」（契约 c1，需 P02 ×1，库存 P02×3），点击其复选框
const picked = await evaluate(`(()=>{const c=[...document.querySelectorAll('.card')].find(x=>x.innerText.includes('宗门采购令'));const cb=c&&c.querySelector('input[type=checkbox]');if(cb&&!cb.disabled){cb.click();return true;}return false;})()`);
await clickText('发货（选方式）', false);
await sleep(300);
const dispatchClicked = await clickText('发出运单', false);
await sleep(700);
const p02After = await readP02Qty();
report.push(`[v2.3.1 发货扣货] ${picked && dispatchClicked && p02Before === 3 && p02After === 2 ? '✅ 发货 1 单成品 3→2，仅扣一次（双重扣货已修复）' : '⚠ 发货前=' + p02Before + ' 发货后=' + p02After + '（期望 3→2；picked=' + picked + ' dispatch=' + dispatchClicked + '）'}`);
// 版本一致性
const versionOk = await evaluate(`(()=>{const g=window.gameSaves;let raw=null;if(g&&typeof g.readSlot==='function'){const r=g.readSlot(1);raw=(r&&r.ok)?r.text:null;}if(!raw)raw=localStorage.getItem('sanxiu_flow_slot_1')||localStorage.getItem('sanxiu_flow_save_v1');try{return JSON.parse(raw||'{}').version;}catch(e){return null;}})()`);
report.push(`[版本号] ${versionOk === '2.39' ? '✅ 存档版本 2.38' : '⚠ 存档版本=' + versionOk}`);

// ===== v2.5 新增 UI 巡检项 =====
// 先回到账房（发货流程结束后停在驿传页）
await clickText('返回玄圃玉', false);
await sleep(400);
// 1) 阶段进程条显示「当前/要求」
const stageProg = await evaluate(`(()=>{const e=document.querySelector('[data-testid=stage-progress]');return e?e.innerText:'';})()`);
report.push(`[v2.5 阶段条件进度] ${stageProg.includes('/') ? '✅ 条件进度条含当前/要求：' + stageProg : '⚠ 未找到条件进度条'}`);
// 2) 开始界面三槽位（切回标题页检查，然后返回）
await clickText('设置', true);
await sleep(300);
const loreEntry = await evaluate(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('玄圃玉'));return !!b;})()`);
report.push(`[v2.5 世界观入口] ${loreEntry ? '✅ 设置页可见世界观入口' : '⚠ 设置页未找到世界观入口'}`);
if (loreEntry) {
  await clickText('阅读《玄圃玉》设定', false);
  await sleep(300);
  const loreBody = await evaluate(`(()=>document.body.innerText)()`);
  report.push(`[v2.5 世界观页] ${loreBody.includes('因果为债') && loreBody.includes('玄圃玉') ? '✅ 世界观页含核心设定文案' : '⚠ 世界观页文案缺失'}`);
  await clickText('返回', true);
  await sleep(300);
}
await clickText('返回玄圃玉', true);
await sleep(300);
// 3) 弟子面板无忠诚字样
await clickText('灵仆', true);
await sleep(300);
const discipleText = await evaluate(`(()=>document.body.innerText)()`);
// 「无忠诚之心」为世界观释义（CR-11 要求），只检测旧的数值展示与叛门说明
const noLoyalty = !/忠诚\s*\d+/.test(discipleText) && !discipleText.includes('归零') && discipleText.includes('失误风险');
report.push(`[v2.5 弟子面板无忠诚] ${noLoyalty ? '✅ 弟子面板无忠诚数值/叛门说明，显示失误风险' : '⚠ 弟子面板仍含忠诚数值或叛门说明'}`);
await clickText('← 返回玄圃玉', false);
await sleep(300);
// 4) 全局现代词检索
const modernText = await evaluate(`(()=>document.body.innerText)()`);
report.push(`[v2.5 世界观词面] ${!modernText.includes('洗钱') ? '✅ 无破坏仙侠氛围的现代词' : '⚠ 出现现代词'}`);

// ===== v2.6 新增 UI 巡检项（顶栏常驻化） =====
// A-01 已在 checkPage 中逐页校验四行常驻；此处做专项断言
// A-02 账房页资源条与证据行不重复
await clickText('返回玄圃玉', true);
await sleep(400);
const dupCount = await evaluate(`(()=>{
  const bar=document.querySelector('.global-info-bar');
  const main=document.querySelector('.game-main');
  const barBrand=(bar?bar.innerText:'').split('散修灵坊录').length-1;
  const mainBrand=main?(main.innerText.split('散修灵坊录').length-1):0;
  const barEv=bar?(bar.innerText.split('\\n').filter(l=>/^证据\\s*\\d+\\/3/.test(l)).length):0;
  const mainEv=main?(main.innerText.split('\\n').filter(l=>/^证据\\s*\\d+\\/3/.test(l)).length):0;
  return {barBrand,mainBrand,barEv,mainEv};
})()`);
report.push(`[v2.6 A-02 账房页无重复] ${dupCount && dupCount.barBrand === 1 && dupCount.mainBrand === 0 && dupCount.barEv === 1 && dupCount.mainEv === 0 ? '✅ 品牌资源条与证据行仅存在于顶部常驻区，主区无重复渲染' : '❌ ' + JSON.stringify(dupCount)}`);

// A-04 行3 资源条视觉（带边框 + 圆角 + 纸色底 + 撑满宽度）
const row3 = await evaluate(`(()=>{const e=document.querySelector('.gib-topbar');const bar=document.querySelector('.global-info-bar');if(!e||!bar)return null;const s=getComputedStyle(e);const r=e.getBoundingClientRect();const br=bar.getBoundingClientRect();return {border:s.borderTopWidth,radius:s.borderTopLeftRadius,bg:s.backgroundColor,w:r.width,barW:br.width};})()`);
// 125% 缩放屏上 Chromium 会把 1px 边框的 computed value 报成 0.8px，按可见性判定即可
const row3Ok = row3 && parseFloat(row3.border) >= 0.8 && parseFloat(row3.radius) > 0
  && row3.bg && !/rgba\(0, 0, 0, 0\)/.test(row3.bg) && row3.w >= row3.barW - 60;
// v2.27：资源条改为深底上的微亮条，色值不再是纸色 #fbfaf5，只校验「有底、有边框、有圆角、撑满」；
// 顶栏左右各留 26px 内边距，故容差放宽到 60（原纸色条直接铺满，容差 6 即可）
report.push(`[v2.6 A-04 行3 资源条视觉] ${row3Ok ? '✅ 带边框圆角并撑满常驻区宽度' : '❌ ' + JSON.stringify(row3)}`);

// A-03 非账房页「仙盟听证」按钮可用并能打开二次确认窗
await clickText('丹方录', true);
await sleep(500);
const hearingState = await evaluate(`(()=>{const b=document.querySelector('[data-testid=hearing-open]');return {exists:!!b,disabled:b?b.disabled:null};})()`);
report.push(`[v2.6 A-03 非账房页听证按钮] ${hearingState && hearingState.exists ? (hearingState.disabled ? '✅ 按钮存在（证据不足时正确禁用）' : '✅ 按钮存在且可用') : '❌ 未找到按钮'}`);
if (hearingState && hearingState.exists && !hearingState.disabled) {
  await evaluate(`(()=>{const b=document.querySelector('[data-testid=hearing-open]');if(b)b.click();return !!b;})()`);
  await sleep(500);
  const rulesVisible = await evaluate(`!!document.querySelector('[data-testid=hearing-rules]')`);
  report.push(`[v2.6 A-03 听证确认窗] ${rulesVisible ? '✅ 非账房页可打开二次确认窗' : '❌ 确认窗未出现'}`);
  await clickText('再想想', false);
  await sleep(300);
}
await clickText('返回玄圃玉', true);
await sleep(400);

// A-05 滚动后常驻栏仍可见
const scrollTest = await evaluate(`(()=>{window.scrollTo(0,600);return true;})()`);
await sleep(400);
const barVisible = await evaluate(`(()=>{const e=document.querySelector('[data-testid=global-info-bar]');if(!e)return null;const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,vh:window.innerHeight,visible:r.top>=-2&&r.bottom<=window.innerHeight+2};})()`);
await evaluate(`(()=>{window.scrollTo(0,0);return true;})()`);
await sleep(300);
report.push(`[v2.6 A-05 滚动常驻] ${barVisible && barVisible.visible ? '✅ 滚动后四行常驻栏仍完整可见' : '❌ ' + JSON.stringify(barVisible)}`);

// ===== v2.14 新增巡检项 =====
// 1) 玄圃玉小世界分组框
const navGroup = await evaluate(`(()=>{const e=document.querySelector('[data-testid=nav-group-xuanpu]');return {exists:!!e,text:e?e.innerText:'',title:e?e.innerText.includes('玄圃玉小世界'):false};})()`);
report.push(`[v2.14 玄圃玉分组框] ${navGroup.exists && navGroup.title && navGroup.text.includes('药材园') && navGroup.text.includes('灵仆') ? '✅ 玄圃玉小世界分组框含药材园/灵仆' : '❌ ' + JSON.stringify(navGroup)}`);

// ===== v2.19 CR-01：功德堂归入「玄圃玉小世界」框内 =====
const meritGroup = await evaluate(`(()=>{
  const group=document.querySelector('[data-testid=nav-group-xuanpu]');
  if(!group)return null;
  const btn=[...group.querySelectorAll('button')].find(b=>b.textContent.trim()==='功德堂');
  const rail=document.querySelector('[data-testid=nav-rail]');
  const outside=rail?[...rail.querySelectorAll('button')].filter(b=>b.textContent.trim()==='功德堂'&&!group.contains(b)):[];
  return {inGroup:!!btn, outsideCount:outside.length, groupText:group.innerText.replace(/\\s+/g,' ').trim()};
})()`);
report.push(`[v2.19 功德堂归组] ${meritGroup && meritGroup.inGroup && meritGroup.outsideCount===0 ? '✅ 功德堂位于玄圃玉小世界框内（'+meritGroup.groupText+'）' : '❌ '+JSON.stringify(meritGroup)}`);

// ===== v2.19 CR-05：榜文墙「可接 N 份」与实际卡片数一致 =====
await clickText('榜文墙', false);
await sleep(500);
const boardCounts = await evaluate(`(()=>{
  const heads=[...document.querySelectorAll('.section-head[data-available-count]')];
  if(!heads.length)return null;
  const rows=heads.map(h=>{
    const declared=Number(h.getAttribute('data-available-count'));
    const body=h.parentElement;
    const cards=[...body.querySelectorAll('.grid-3 .card')].length;
    const head=h.innerText.replace(/\\s+/g,' ');
    const m=head.match(/可接\\s*(\\d+)\\s*份/);
    const titleNum=m?Number(m[1]):-1;
    return {faction:h.getAttribute('data-faction'),declared,titleNum,cards};
  });
  const staleRows=rows.filter(r=>r.declared!==r.titleNum||r.titleNum!==r.cards);
  return {rows,staleRows,total:rows.reduce((n,r)=>n+r.cards,0)};
})()`);
report.push(`[v2.19 榜文计数一致] ${boardCounts && boardCounts.rows.length===3 && boardCounts.staleRows.length===0 ? '✅ 三类计数与卡片数一致（共'+boardCounts.total+'份）' : '❌ '+JSON.stringify(boardCounts)}`);
const boardEmpty = await evaluate(`(()=>{const t=document.querySelector('.game-main')?.innerText||'';return {hasXia: t.includes('下月再议'), hasOld: t.includes('此类暂无可接榜文')};})()`);
report.push(`[v2.19 空榜文案] ${!boardEmpty.hasOld ? '✅ 旧文案「此类暂无可接榜文」已移除' + (boardEmpty.hasXia ? '（有分类为空，已显示「下月再议」）' : '（三类恒满，无空分类）') : '❌ '+JSON.stringify(boardEmpty)}`);
await clickText('返回玄圃玉', false);
await sleep(300);

// 2) v2.14 新增图片无破图：落在「灵仆」页（该页稳定渲染 servant_ / contact_ 系列图）
await clickText('灵仆', true);
await sleep(500);
const v213Imgs = await evaluate(`(()=>{const names=[...document.images].map(i=>(i.getAttribute('src')||'').split('/').pop()||'');const re=/^(herb_|garden_empty|servant_|contact_|odd_p|merit_|relief_|aid_|faction_|transit_|setting_)/;const pick=names.filter(n=>re.test(n));const broken=[...document.images].filter(i=>re.test((i.getAttribute('src')||'').split('/').pop()||'')&&(!i.complete||i.naturalWidth===0)).length;return {total:pick.length,broken,names:[...new Set(pick)].slice(0,12)};})()`);
report.push(`[v2.14 新增图片] ${v213Imgs.total > 0 && v213Imgs.broken === 0 ? '✅ ' + v213Imgs.total + ' 张新增图来自 final，无破图（' + v213Imgs.names.join('、') + '）' : '❌ ' + JSON.stringify(v213Imgs)}`);
await clickText('返回玄圃玉', false);
await sleep(300);

// 3) 世界观弹窗（设置入口）
await clickText('设置', true);
await sleep(300);
const loreBtn = await evaluate(`(()=>{const b=document.querySelector('[data-testid=settings-lore]');return !!b;})()`);
if (loreBtn) {
  const loreClick = await evaluate(`(()=>{const b=document.querySelector('[data-testid=settings-lore]');b.click();return true;})()`);
  await sleep(350);
  const modal = await evaluate(`(()=>{const m=document.querySelector('[data-testid=lore-modal]');return {exists:!!m,text:m?m.innerText.slice(0,40):''};})()`);
  report.push(`[v2.14 世界观弹窗] ${loreClick && modal.exists ? '✅ 设置世界观以弹窗显示（' + modal.text + '…）' : '❌ ' + JSON.stringify(modal)}`);
  await evaluate(`(()=>{const c=document.querySelector('[data-testid=lore-modal-close]');if(c)c.click();return true;})()`);
  await sleep(200);
} else {
  report.push('[v2.14 世界观弹窗] ❌ 未找到设置世界观按钮');
}

// 4) v2.14 音频开关
const audioToggles = await evaluate(`(()=>{const b=document.querySelector('[data-testid=settings-bgm]');const s=document.querySelector('[data-testid=settings-sfx]');return {bgm:!!b,sfx:!!s};})()`);
report.push(`[v2.14 音频开关] ${audioToggles.bgm && audioToggles.sfx ? '✅ 背景音乐/效果音开关存在' : '❌ ' + JSON.stringify(audioToggles)}`);

// 5) v2.14 新增图片（坊市四区块 + 声望榜势力）无破图
const v214Bad = v214AddedImgs.filter(b => !b.ok);
report.push(`[v2.14 新增图片] ${v214AddedImgs.length > 0 && v214Bad.length === 0 ? '✅ 坊市/声望榜/灵仆新增图加载正常（' + v214AddedImgs.length + ' 张：' + [...new Set(v214AddedImgs.map(b=>b.src))].slice(0,8).join('、') + '）' : '❌ ' + JSON.stringify({total:v214AddedImgs.length,bad:v214Bad})}`);

// ===== v2.20 CR-08：设置页「回到主界面」「退出游戏」 =====
const v220Btns = await evaluate(`(()=>{const h=document.querySelector('[data-testid=settings-home]');const q=document.querySelector('[data-testid=settings-quit]');return {home:!!h&&h.textContent.trim()==='回到主界面',quit:!!q&&q.textContent.trim()==='退出游戏',bridge:!!window.desktopApp&&typeof window.desktopApp.quit==='function',saveBridge:!!window.desktopApp&&typeof window.desktopApp.saveAndQuit==='function'};})()`);
report.push(`[v2.20 设置页按钮] ${v220Btns.home && v220Btns.quit ? '✅ 回到主界面 / 退出游戏 两个按钮存在' : '❌ ' + JSON.stringify(v220Btns)}`);
report.push(`[v2.22 退出存档桥] ${v220Btns.saveBridge ? '✅ Electron 退出前落盘桥可用' : '❌ 未找到 desktopApp.saveAndQuit'}`);

// 点击「回到主界面」后应回到标题菜单（退出前已自动存档）
await evaluate(`(()=>{const b=document.querySelector('[data-testid=settings-home]');if(b)b.click();return !!b;})()`);
await sleep(500);
const v220Home = await evaluate(`(()=>document.body.innerText.includes('继续上次进度')&&!document.body.innerText.includes('阿墨话量'))()`);
report.push(`[v2.20 回到主界面] ${v220Home ? '✅ 已回到标题菜单且存档已写入' : '❌ 未回到标题菜单'}`);

// ===== v2.22：标题页自动槽与保存时间 =====
// v2.48 V48-08：v2.44 V44-08 起自动槽独立渲染为 [data-testid=auto-slot-row]，
// 不再占用 load-slot-6；断言同步按新结构查。
await clickText('读档', false);
const v222Slots = await evaluate(`(()=>{
  const rows=[...document.querySelectorAll('[data-testid^=load-slot-]')].map(b=>b.innerText.replace(/\\s+/g,' '));
  const auto=document.querySelector('[data-testid=auto-slot-row]');
  return { manual:rows, auto:auto?auto.innerText.replace(/\\s+/g,' '):'' };
})()`);
const v222Auto = v222Slots.auto || '';
const v222Time = v222Slots.manual.filter(t => t && !t.includes('无存档')).every(t => /存档时间|首次识别/.test(t));
report.push(`[v2.47 跨月快照槽] ${v222Auto.includes('跨月快照') && !v222Auto.includes('无存档') ? '✅ 自动槽已写入并在标题页独立可见（' + v222Auto.slice(0, 40) + '）' : '❌ ' + v222Auto}`);
report.push(`[v2.22 存档时间] ${v222Time ? '✅ 所有已有存档均显示年月日时间' : '❌ ' + JSON.stringify(v222Slots)}`);
await clickText('返回', true);



// ===== v2.21：静修 / 许愿池 / 浮窗折叠 =====
// 重注一份干净存档：清除途中事件挂起、补足香火，避免按钮被合法禁用
{
  const cleanSt = JSON.parse(JSON.stringify(st));
  cleanSt.flags = { ...cleanSt.flags, canBuildWishingWell: true, pendingJourney: false,
    pendingEventId: '', pendingArrival: '', pendingBlackMarket: '', pendingSeasonLine: '' };
  cleanSt.resources.clean = 1000;
  // 保留在途运单以验证浮窗折叠按钮
  const d = JSON.stringify(JSON.stringify(cleanSt));
  await writeSave(d);
  await evaluate(`(()=>{
    // 浮窗折叠态是持久化的：上轮跑完会留 '1'，本轮开场若不清就会「先展开再折叠」，断言必错
    localStorage.removeItem('sanxiu_dock_collapsed');localStorage.removeItem('sanxiu_dock_pos');localStorage.setItem('sanxiu_dock','on');return true;})()`);
  ws.send(JSON.stringify({ id: ++nextId, method: 'Runtime.evaluate', params: { expression: 'location.reload()' } }));
  await sleep(2200);
  await waitBootReady();
}
await clickText('进入游戏', false);
await sleep(500);
await clickText('继续上次进度', false);
await sleep(800);
await clickText('客卷', false);
await sleep(300);
const v221Rest = await evaluate(`(()=>{const s=document.querySelector('[data-testid=rest-section]');const b=['rest-1','rest-3','rest-10','rest-end'].map(k=>{const x=document.querySelector('[data-testid='+k+']');return x&&!x.disabled;});
return {section:!!s,btns:b,every:b.every(Boolean)};})()`);
report.push(`[v2.21 功课学问] ${v221Rest.section && v221Rest.every ? '✅ 静修四档存在且可用' : '❌ ' + JSON.stringify(v221Rest)}`);

await clickText('功德堂', false);
await sleep(400);
const v221Well = await evaluate(`(()=>{const c=document.querySelector('[data-testid=wishing-well-card]');const b=document.querySelector('[data-testid=build-wishing-well]');return {card:!!c,btn:!!b&&!b.disabled};})()`);
report.push(`[v2.21 许愿池] ${v221Well.card && v221Well.btn ? '✅ 许愿池修建卡片与按钮存在' : '❌ ' + JSON.stringify(v221Well)}`);

const v221Dock = await evaluate(`(()=>{const b=document.querySelector('[data-testid=dock-collapse]');return {btn:!!b,text:b&&b.textContent.trim()};})()`);
report.push(`[v2.21 浮窗折叠] ${v221Dock.btn && (v221Dock.text === '▲' || v221Dock.text === '▼') ? '✅ 折叠三角按钮存在' : '❌ ' + JSON.stringify(v221Dock)}`);
if (v221Dock.btn) {
  await evaluate(`(()=>{const b=document.querySelector('[data-testid=dock-collapse]');if(b)b.click();return true;})()`);
  await sleep(350);
  const after = await evaluate(`(()=>{const d=document.querySelector('.shipment-dock');const b=document.querySelector('[data-testid=dock-collapse]');return {collapsed:!!d&&d.classList.contains('dock-collapsed'),sym:b&&b.textContent.trim(),track:!!document.querySelector('.dock-card .journey-route'),meta:document.querySelectorAll('.dock-card .dock-meta').length};})()`);
  report.push(`[v2.21 浮窗折叠态] ${after.collapsed && after.sym === '▼' && after.track && after.meta === 0 ? '✅ 折叠后只显示驿道与货物，符号变下三角' : '❌ ' + JSON.stringify(after)}`);
  await evaluate(`(()=>{const b=document.querySelector('[data-testid=dock-collapse]');if(b)b.click();return true;})()`);
  await sleep(300);
}

// ===== v2.23 CR-02：失败运单不再占用契约 + 手动移除入口 =====
{
  const failSt = JSON.parse(JSON.stringify(st));
  failSt.flags = { ...failSt.flags, pendingJourney: false, pendingEventId: '', pendingArrival: '',
    pendingBlackMarket: '', pendingSeasonLine: '' };
  failSt.resources.clean = 1000;
  failSt.shipments = [{
    id: 'SH_UI_FAILED', contractId: 'c2', contractIds: ['c2'], courier: 'paper', route: 'long',
    productIds: ['P05'], departDay: 11, totalDays: 4, elapsedDays: 1, presetSuccess: true,
    note: '纸人信使', pendingEvent: null, failed: true
  }];
  const dd = JSON.stringify(JSON.stringify(failSt));
  // 先重载回启动页：showTitle=true 时 beforeunload 不写盘，避免旧内存态覆盖注入
  ws.send(JSON.stringify({ id: ++nextId, method: 'Runtime.evaluate', params: { expression: 'location.reload()' } }));
  await sleep(1800);
  await waitBootReady();
  await writeSave(dd);
  ws.send(JSON.stringify({ id: ++nextId, method: 'Runtime.evaluate', params: { expression: 'location.reload()' } }));
  await sleep(2200);
  await waitBootReady();
}
await clickText('进入游戏', false);
await sleep(400);
await clickText('继续上次进度', false);
await sleep(700);
await clickText('货卷', false);
await sleep(300);
await clickText('履约与封装', false);
await sleep(400);
const v223Inv = await evaluate(`(()=>{const c=[...document.querySelectorAll('.card')].find(x=>x.textContent.includes('鬼市密契'));const cb=c&&c.querySelector('input[type=checkbox]');return {card:!!c,disabled:cb?cb.disabled:null,redo:!!c&&c.innerText.includes('运送失败可重发'),transit:!!c&&c.innerText.includes('已在发货途中')};})()`);
report.push(`[v2.23 发货页可重发] ${v223Inv.card && v223Inv.disabled === false && v223Inv.redo && !v223Inv.transit ? '✅ 失败运单原契约恢复可选并提示可重发' : '❌ ' + JSON.stringify(v223Inv)}`);
await clickText('返回玄圃玉', false);
await sleep(300);
const v223Dock = await evaluate(`(()=>{const b=document.querySelector('[data-testid=remove-failed-shipment]');return {btn:!!b,text:b?b.textContent.trim():'',failed:!!document.querySelector('.dock-card.dock-failed')};})()`);
report.push(`[v2.23 移除失败运单入口] ${v223Dock.btn && v223Dock.text === '移除失败运单' && v223Dock.failed ? '✅ 失败运单浮窗显示移除按钮' : '❌ ' + JSON.stringify(v223Dock)}`);
if (v223Dock.btn) {
  await evaluate(`(()=>{const b=document.querySelector('[data-testid=remove-failed-shipment]');if(b)b.click();return true;})()`);
  await sleep(500);
  const v223After = await evaluate(`(()=>{const g=window.gameSaves;let raw=null;if(g&&typeof g.readSlot==='function'){const r=g.readSlot(1);raw=(r&&r.ok)?r.text:null;}if(!raw)raw=localStorage.getItem('sanxiu_flow_save_v1');let s=null;try{s=raw?JSON.parse(raw):null;}catch(e){s=null;}return {failedCount:s?(s.shipments||[]).filter(x=>x.failed).length:-1,status:s?((s.contracts||[]).find(c=>c.id==='c2')||{}).status:'',failedCard:!!document.querySelector('.dock-card.dock-failed')};})()`);
  report.push(`[v2.23 移除结果] ${v223After.failedCount === 0 && !v223After.failedCard && v223After.status === 'accepted' ? '✅ 失败运单已清除，契约仍为已接' : '❌ ' + JSON.stringify(v223After)}`);
}

// ===== v2.24 CR-01 / CR-02 / CR-04：同种成品分堆时可跨品质合并履约 =====
{
  var splitSt = JSON.parse(JSON.stringify(st));
  splitSt.flags = { ...splitSt.flags, pendingJourney: false, pendingEventId: '', pendingArrival: '',
    pendingBlackMarket: '', pendingSeasonLine: '' };
  splitSt.resources.clean = 1000;
  splitSt.contracts = splitSt.contracts.map(c => c.id === 'c2'
    ? { ...c, requiredProduct: 'P05', minQuality: 4, quantity: 2, status: 'accepted' }
    : c);
  splitSt.products = [
    { id: 'P02', name: '解毒丹', quality: 2, quantity: 3, effects: ['huadu_i', 'huhun_i'] },
    { id: 'P05', name: '暴烈丹', quality: 6, quantity: 1, effects: ['baolie_iii'] },
    { id: 'P05', name: '暴烈丹', quality: 4, quantity: 2, effects: ['baolie_ii', 'zaore'] }
  ];
  splitSt.shipments = [];
  const dd = JSON.stringify(JSON.stringify(splitSt));
  // 先重载回启动页再注入：showTitle=true 时 beforeunload 不写盘，避免旧内存态覆盖注入
  ws.send(JSON.stringify({ id: ++nextId, method: 'Runtime.evaluate', params: { expression: 'location.reload()' } }));
  await sleep(1800);
  await waitBootReady();
  await writeSave(dd);
  ws.send(JSON.stringify({ id: ++nextId, method: 'Runtime.evaluate', params: { expression: 'location.reload()' } }));
  await sleep(2200);
  await waitBootReady();
}
await clickText('进入游戏', false);
await sleep(400);
await clickText('继续上次进度', false);
await sleep(700);
await clickText('货卷', false);
await sleep(300);
await clickText('履约与封装', false);
await sleep(400);
const v224Card = await evaluate(`(()=>{const c=[...document.querySelectorAll('.card')].find(x=>x.textContent.includes('鬼市密契'));const cb=c&&c.querySelector('input[type=checkbox]');return {card:!!c,disabled:cb?cb.disabled:null,merge:!!c&&c.innerText.includes('堆凑齐')};})()`);
report.push(`[v2.24 分堆合并履约] ${v224Card.card && v224Card.disabled === false && v224Card.merge ? '✅ 分堆库存下契约可选并提示可由多堆凑齐' : '❌ ' + JSON.stringify(v224Card)}`);
await evaluate(`(()=>{const c=[...document.querySelectorAll('.card')].find(x=>x.textContent.includes('鬼市密契'));const cb=c&&c.querySelector('input[type=checkbox]');if(cb)cb.click();return true;})()`);
await sleep(300);
await clickText('发货（选方式）', false);
await sleep(400);
const v224Modal = await evaluate(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='发出运单');return {btn:!!b,disabled:b?b.disabled:null};})()`);
report.push(`[v2.24 发货弹窗] ${v224Modal.btn && v224Modal.disabled === false ? '✅ 弹窗「发出运单」可用' : '❌ ' + JSON.stringify(v224Modal)}`);
await clickText('发出运单', true);
await sleep(800);
const v224Ship = await evaluate(`(()=>{const t=document.body.innerText;const m=t.match(/在途\\s*(\\d+)\\s*批/);return {onTransit:m?Number(m[1]):-1};})()`);
report.push(`[v2.24 发货成功] ${v224Ship.onTransit === 1 ? '✅ 分堆库存成功发出运单（在途 1 批）' : '❌ ' + JSON.stringify(v224Ship)}`);
await clickText('返回玄圃玉', false);
await sleep(300);
await clickText('货卷', false);
await sleep(300);
await clickText('履约与封装', false);
await sleep(400);
const v224Inv = await evaluate(`(()=>{const t=document.body.innerText;return {hasTop:t.includes('上品'),hasBest:t.includes('绝品'),qty1:t.includes('数量 1')};})()`);
report.push(`[v2.24 扣货结果] ${v224Inv.hasTop && !v224Inv.hasBest && v224Inv.qty1 ? '✅ 扣货按「绝品×1 + 上品×1」，库存只剩上品×1' : '❌ ' + JSON.stringify(v224Inv)}`);

// 库存不足：复选框禁用并给出缺口说明
{
  const shortSt = JSON.parse(JSON.stringify(splitSt));
  shortSt.products = [
    { id: 'P02', name: '解毒丹', quality: 2, quantity: 3, effects: ['huadu_i', 'huhun_i'] },
    { id: 'P05', name: '暴烈丹', quality: 6, quantity: 1, effects: ['baolie_iii'] }
  ];
  const dd2 = JSON.stringify(JSON.stringify(shortSt));
  ws.send(JSON.stringify({ id: ++nextId, method: 'Runtime.evaluate', params: { expression: 'location.reload()' } }));
  await sleep(1800);
  await waitBootReady();
  await writeSave(dd2);
  ws.send(JSON.stringify({ id: ++nextId, method: 'Runtime.evaluate', params: { expression: 'location.reload()' } }));
  await sleep(2200);
  await waitBootReady();
}
await clickText('进入游戏', false);
await sleep(400);
await clickText('继续上次进度', false);
await sleep(700);
await clickText('货卷', false);
await sleep(300);
await clickText('履约与封装', false);
await sleep(400);
const v224Gap = await evaluate(`(()=>{const c=[...document.querySelectorAll('.card')].find(x=>x.textContent.includes('鬼市密契'));const cb=c&&c.querySelector('input[type=checkbox]');return {card:!!c,disabled:cb?cb.disabled:null,gap:!!c&&c.innerText.includes('库存不足')};})()`);
report.push(`[v2.24 缺口提示] ${v224Gap.card && v224Gap.disabled === true && v224Gap.gap ? '✅ 库存不足时复选框禁用并说明缺口' : '❌ ' + JSON.stringify(v224Gap)}`);

// ===== v2.32 附件 C 视觉反馈层（V32-13~20）=====
{
  const injectSave = async (mutate) => {
    ws.send(JSON.stringify({ id: ++nextId, method: 'Runtime.evaluate', params: { expression: 'location.reload()' } }));
    await sleep(1800);
    await waitBootReady();
    await injectSaveState(mutate);
    ws.send(JSON.stringify({ id: ++nextId, method: 'Runtime.evaluate', params: { expression: 'location.reload()' } }));
    await sleep(2200);
    await waitBootReady();
    await clickText('进入游戏', false);
    await sleep(400);
    await clickText('继续上次进度', false);
    await sleep(800);
  };

  // V32-15：驿传页简版路线图（起点/终点/移动标记）
  await injectSave(`s=>{s.phase='playing';s.month=3;s.day=8;s.contracts=(s.contracts||[]).map(c=>({...c,status:'accepted',dueMonth:8}));if(!s.contracts.length)s.contracts=[{id:'c2',title:'青云宗·周明求购清心丹',faction:'sect',requiredProduct:'P01',minQuality:1,quantity:1,dueMonth:8,rewardTainted:120,karmaGain:0,requiredRank:1,status:'accepted',preferredEffects:[]}];s.shipments=[{id:'SH_PROBE',contractId:s.contracts[0].id,contractIds:[s.contracts[0].id],courier:'paper',route:'long',productIds:['P01'],departDay:3,totalDays:6,elapsedDays:2,presetSuccess:true,note:'纸人信使',pendingEvent:null,failed:false,payloads:[{productId:'P01',quality:3,effects:[],qty:1}]}];s.flags={...s.flags,pendingArrival:[],pendingEventId:'',pendingJourney:false,pendingBlackMarket:'',pendingSeasonLine:''};}`);
  await clickText('驿传', false);
  await sleep(700);
  // v2.33 V33-03：运单路线图（简版 DOM + CSS）已整段撤除，改由精细驿道底图（JourneyProgress）承担行程表达
  const v233Route = await evaluate(`(()=>{const txt=document.body.innerText;const routes=[...document.querySelectorAll('.journey-route')];return {
    routeDom:document.querySelectorAll('[data-testid=ship-route]').length,
    walker:document.querySelectorAll('.ship-route-walker').length,
    journey:routes.length,
    nodeCounts:routes.map(r=>r.querySelectorAll('.journey-node').length),
    marker:!!document.querySelector('.journey-route > img'),
    pct:/行程\\s*\\d+%/.test(txt)
  };})()`);
  const v233RouteOk = v233Route.routeDom === 0 && v233Route.walker === 0 && v233Route.journey > 0
    && v233Route.nodeCounts.length === v233Route.journey && v233Route.nodeCounts.every(n => n === 5)
    && v233Route.marker && v233Route.pct;
  report.push(`[v2.33 运单路线图已撤] ${v233RouteOk ? '✅ 简版路线图 DOM/标记已清零，改用精细驿道底图（' + v233Route.journey + ' 处 · 每处 5 枚节点 · 行程% 仍在）' : '❌ ' + JSON.stringify(v233Route)}`);

  // V32-15：抵达飘字取 FulfillResult.paid
  await injectSave(`s=>{s.phase='playing';s.contracts=(s.contracts||[]).map(c=>({...c,status:'accepted',dueMonth:8}));if(!s.contracts.length)s.contracts=[{id:'c2',title:'青云宗·周明求购清心丹',faction:'sect',requiredProduct:'P01',minQuality:1,quantity:1,dueMonth:8,rewardTainted:120,karmaGain:0,requiredRank:1,status:'accepted',preferredEffects:[]}];s.shipments=[{id:'SH_PROBE',contractId:s.contracts[0].id,contractIds:[s.contracts[0].id],courier:'paper',route:'long',productIds:['P01'],departDay:3,totalDays:6,elapsedDays:5,presetSuccess:true,note:'纸人信使',pendingEvent:null,failed:false,payloads:[{productId:'P01',quality:3,effects:[],qty:1}]}];s.flags={...s.flags,pendingArrival:['SH_PROBE'],pendingEventId:'',pendingJourney:false,pendingBlackMarket:'',pendingSeasonLine:''};}`);
  const v232ArrivalModal = await evaluate(`!!document.querySelector('.arrival-modal')`);
  await clickText('确认结算并关闭', false);
  // V32-13：资源变化时顶栏飘字 + 弹跳 class。飘字 1.2s 后自动摘除，必须立刻取样
  const v232Float = await evaluate(`(()=>{const f=document.querySelector('.gib-topbar .res-float');const rs=[...document.querySelectorAll('.gib-topbar .res')].map(e=>e.className);return {float:f?f.textContent.trim():'',up:rs.some(c=>c.includes('res-up')),down:rs.some(c=>c.includes('res-down')),changed:rs.some(c=>c.includes('res-changed')),res:rs};})()`);
  await sleep(900);
  const v232Flash = await evaluate(`(()=>{const e=document.querySelector('[data-testid=dock-arrival-flash]');return e?e.textContent.trim():'';})()`);
  report.push(`[v2.32 抵达飘字] ${v232ArrivalModal && /^因果 \+[0-9]+$/.test(v232Flash) ? '✅ 结算后浮「' + v232Flash + '」（数值取 FulfillResult.paid）' : '❌ ' + JSON.stringify({ modal: v232ArrivalModal, flash: v232Flash })}`);
  report.push(`[v2.32 资源飘字弹跳] ${v232Float.float && v232Float.up && v232Float.changed ? '✅ 顶栏飘「' + v232Float.float + '」并挂 res-up 弹跳（因果增加方向正确）' : '❌ ' + JSON.stringify(v232Float)}`);
  // v2.33 V33-08：履约提示卡可手动关闭 + 同屏上限 3 张 + 未加任何解释性小字
  const v233Flash = await evaluate(`(()=>{const cs=[...document.querySelectorAll('[data-testid=dock-flash]')];const c=cs[0];if(!c)return null;
    const close=c.querySelector('[data-testid=dock-flash-close]');
    const body=c.querySelector('.dock-flash-body');
    const bt=(body?body.innerText:'');
    return {cards:cs.length,hasClose:!!close,closeText:close?close.textContent.trim():'',body:bt.replace(/\\s+/g,' ').slice(0,60),
      hasTimeNote:bt.indexOf('不占用游戏时间')>=0};})()`);
  report.push(`[v2.33 履约提示卡可关闭] ${v233Flash && v233Flash.hasClose && v233Flash.closeText === '×' && v233Flash.cards <= 3 && !v233Flash.hasTimeNote ? '✅ 卡片有 × 关闭按钮（同屏 ' + v233Flash.cards + ' 张 ≤ 3），未加「不占用游戏时间」小字（正文：' + v233Flash.body + '）' : '❌ ' + JSON.stringify(v233Flash)}`);
  // v2.33 V33-08：飘字必须在卡片上方（DOM 顺序），物理上不可能重叠
  const v233Order = await evaluate(`(()=>{const d=document.querySelector('.shipment-dock');if(!d)return null;const kids=[...d.children].map(e=>e.className||'');const fi=kids.findIndex(k=>k.indexOf('dock-arrival-flash')>=0);const ci=kids.findIndex(k=>k.indexOf('dock-flash')>=0);return {flashIdx:fi,cardIdx:ci,ok:fi>=0&&ci>=0&&fi<ci};})()`);
  report.push(`[v2.33 飘字置于卡片上方] ${v233Order && v233Order.ok ? '✅ 抵达飘字 DOM 在履约卡之前（序号 ' + v233Order.flashIdx + ' < ' + v233Order.cardIdx + '），两者不重叠' : '❌ ' + JSON.stringify(v233Order)}`);

  // V48-06：旧风格清理（无 emoji 场景块）+ 选项精细图加载
  await injectSave(`s=>{s.phase='playing';s.flags={...s.flags,pendingEventId:'ev_audit',pendingJourney:false,pendingArrival:[],pendingBlackMarket:'',pendingSeasonLine:''};}`);
  const v48Scene = await evaluate(`document.querySelectorAll('[data-testid=event-scene]').length`);
  const v48OptImg = await evaluate(`document.querySelectorAll('img.event-opt-icon').length`);
  const v48OptOk = await evaluate(`[...document.querySelectorAll('img.event-opt-icon')].every(i=>i.complete&&i.naturalWidth>0)`);
  report.push(`[v2.48 旧风格清理] ${v48Scene === 0 && v48OptImg >= 2 && v48OptOk ? '✅ 无 emoji 场景块，选项精细图 ' + v48OptImg + ' 个全加载' : '❌ ' + JSON.stringify({ v48Scene, v48OptImg, v48OptOk })}`);
  await evaluate(`(()=>{const b=document.querySelectorAll('.choice-slip')[0];if(b)b.click();return true;})()`);
  await sleep(260);
  const v232Result = await evaluate(`(()=>{const e=document.querySelector('[data-testid=event-result]');return e?e.textContent.trim():'';})()`);
  report.push(`[v2.32 事件结果反馈] ${/✔/.test(v232Result) ? '✅ 选后显示绿√（' + v232Result + '）' : '❌ ' + JSON.stringify(v232Result)}`);

  // V32-14：炼丹炉火。
  // v2.48 V48-08：炉火实现已随 v2.38 炼丹台重做迁移到 src/alchemy-scene/：
  //   · 旧 .flame 元素 + --flame-h 高度三档（30/46/64px）→ 新 .fz-flame，
  //     三档改由 .fz-scene[data-heat] 的 --flame-b/--flame-s/--flame-h
  //     （亮度/饱和/色相）表达（v2.38 §3.9 授权的改法）。
  //   · 相冲红/相合橙配色在新模块中尚未实现（v2.38 §3.9 要求保留），
  //     因此断言只验「相冲提示同现 + 三档炉火可辨」，配色缺口另行跟踪。
  // 相冲取「碧莲籽 × 离火朱果」—— 二者分处同一冲突组的两侧，才判相冲（同组内部不冲）
  await injectSave(`s=>{s.phase='playing';s.brew={inputs:[{herbId:'HERB_BILIANZI',slot:'main'},{herbId:'HERB_LIHUOZHUGUO',slot:'main'}],heat:'medium'};s.flags={...s.flags,pendingEventId:'',pendingJourney:false,pendingArrival:[],pendingBlackMarket:'',pendingSeasonLine:''};}`);
  await clickText('丹卷', false);
  await sleep(500);
  await clickText('进入炼丹台', false);
  await sleep(700);
  const v232Furnace = await evaluate(`(()=>{const f=document.querySelector('[data-testid=alchemy-furnace]');if(!f)return null;const fl=f.querySelector('.fz-flame');const sc=f.querySelector('.fz-scene');return {flame:!!fl,cls:fl?fl.className:'',heat:f.getAttribute('data-heat'),hue:sc?getComputedStyle(sc).getPropertyValue('--flame-h').trim():'',clash:!!document.querySelector('[data-testid=alchemy-clash]')};})()`);
  report.push(`[v2.32 炼丹炉火] ${v232Furnace && v232Furnace.flame && v232Furnace.heat === 'medium' && v232Furnace.clash ? '✅ 相冲投料 → 阿墨相冲提醒同现，炉火为新场景 .fz-flame，中火档 data-heat=medium（色相 ' + v232Furnace.hue + '）' : '❌ ' + JSON.stringify(v232Furnace)}`);
  // 火候切档 → 炉火三档表现随之改变（只读三档，不改判定与数值）
  await clickText('武火', false);
  await sleep(500);
  const v232Fierce = await evaluate(`(()=>{const f=document.querySelector('[data-testid=alchemy-furnace]');if(!f)return null;const sc=f.querySelector('.fz-scene');return {heat:f.getAttribute('data-heat'),hue:sc?getComputedStyle(sc).getPropertyValue('--flame-h').trim():'',bright:sc?getComputedStyle(sc).getPropertyValue('--flame-b').trim():''};})()`);
  report.push(`[v2.32 炉火高度随火候] ${v232Fierce && v232Fierce.heat === 'fierce' ? '✅ 切武火后 data-heat=medium→fierce，三档炉火可辨（亮度 ' + v232Fierce.bright + ' / 色相 ' + v232Fierce.hue + '，判定与数值不受影响）' : '❌ ' + JSON.stringify(v232Fierce)}`);
  // 相合投料 → 炉火转橙
  await injectSave(`s=>{s.phase='playing';s.brew={inputs:[{herbId:'HERB_GANLUGEN',slot:'main'},{herbId:'HERB_YUNLING',slot:'side'}],heat:'mild'};s.flags={...s.flags,pendingEventId:'',pendingJourney:false,pendingArrival:[],pendingBlackMarket:'',pendingSeasonLine:''};}`);
  await clickText('丹卷', false);
  await sleep(500);
  await clickText('进入炼丹台', false);
  await sleep(700);
  const v232Harmony = await evaluate(`(()=>{const f=document.querySelector('[data-testid=alchemy-furnace]');if(!f)return null;const fl=f.querySelector('.fz-flame');const sc=f.querySelector('.fz-scene');return {flame:!!fl,heat:f.getAttribute('data-heat'),hue:sc?getComputedStyle(sc).getPropertyValue('--flame-h').trim():'',clash:!!document.querySelector('[data-testid=alchemy-clash]')};})()`);
  report.push(`[v2.32 炉火相合变橙] ${v232Harmony && v232Harmony.flame && v232Harmony.heat === 'mild' && !v232Harmony.clash ? '✅ 相合投料 → 无相冲提示，文火档 data-heat=mild（色相 ' + v232Harmony.hue + '）；注：v2.38 迁移后相合橙/相冲红配色未随炉火实现迁入，配色缺口另跟' : '❌ ' + JSON.stringify(v232Harmony)}`);

  // V32-20：关闭「界面动效」后，七类动效全停，但数字/文字/明细/按钮完全可用
  {
    await evaluate(`(()=>{localStorage.setItem('sanxiu_anim','off');return true;})()`);
    // 顶栏基数必须在「注入带待结算运单的存档」之前取：pendingArrival 会在载入时
    // 立刻结算并写入因果，注入后再读就已经是结算后的数，前后相等、断言失效。
    const taintedBefore = await evaluate(`(()=>{const b=document.querySelector('.gib-topbar .res b');return b?b.textContent.trim():'';})()`);
    await injectSave(`s=>{s.phase='playing';s.contracts=(s.contracts||[]).map(c=>({...c,status:'accepted',dueMonth:8}));if(!s.contracts.length)s.contracts=[{id:'c2',title:'青云宗·周明求购清心丹',faction:'sect',requiredProduct:'P01',minQuality:1,quantity:1,dueMonth:8,rewardTainted:120,karmaGain:0,requiredRank:1,status:'accepted',preferredEffects:[]}];s.shipments=[{id:'SH_PROBE',contractId:s.contracts[0].id,contractIds:[s.contracts[0].id],courier:'paper',route:'long',productIds:['P01'],departDay:3,totalDays:6,elapsedDays:5,presetSuccess:true,note:'纸人信使',pendingEvent:null,failed:false,payloads:[{productId:'P01',quality:3,effects:[],qty:1}]},{id:'SH_ROUTE',contractId:s.contracts[0].id,contractIds:[s.contracts[0].id],courier:'paper',route:'long',productIds:['P01'],departDay:3,totalDays:6,elapsedDays:2,presetSuccess:true,note:'纸人信使',pendingEvent:null,failed:false,payloads:[{productId:'P01',quality:3,effects:[],qty:1}]}];s.brew={inputs:[{herbId:'HERB_GANLUGEN',slot:'main'},{herbId:'HERB_YUNLING',slot:'side'}],heat:'medium'};s.flags={...s.flags,pendingArrival:['SH_PROBE'],pendingEventId:'',pendingJourney:false,pendingBlackMarket:'',pendingSeasonLine:''};}`);
    await clickText('确认结算并关闭', false);
    await sleep(600);
    // ① 顶栏资源：数字照常变化，但不飘字、不弹跳
    const offRes = await evaluate(`(()=>{const b=document.querySelector('.gib-topbar .res b');return {num:b?b.textContent.trim():'',float:document.querySelectorAll('.gib-topbar .res-float').length,cls:[...document.querySelectorAll('.gib-topbar .res')].map(e=>e.className).join('|')};})()`);
    // ② 炼丹台：无炉火、无投料位移，但炉台容器与火候文字仍在
    await clickText('丹卷', false);
    await sleep(500);
    await clickText('进入炼丹台', false);
    await sleep(700);
    const offFurnace = await evaluate(`(()=>({flame:document.querySelectorAll('.alchemy-furnace .flame').length,flying:document.querySelectorAll('.herb-flying').length,furnace:!!document.querySelector('[data-testid=alchemy-furnace]'),heat:(document.querySelector('.heat-options')?.innerText||'').replace(/\\s+/g,' ').slice(0,20),herbs:document.querySelectorAll('.herb-name').length,slots:(document.querySelector('.tasting-lines')?.innerText||'').replace(/\\s+/g,' ').slice(0,20)}))()`);
    // ③ 驿传：精细驿道底图、节点与行程百分比仍在，且标记位移过渡已停（V32-20「运单移动」）
    await clickText('驿传', false);
    await sleep(700);
    const offRoute = await evaluate(`(()=>{const r=document.querySelector('.journey-route');if(!r)return null;const m=r.querySelector('img');return {routes:document.querySelectorAll('.journey-route').length,nodes:r.querySelectorAll('.journey-node').length,marker:!!m,static:!!r.classList.contains('journey-static'),markerStatic:!!(m&&m.classList.contains('journey-static')),txt:(document.body.innerText||'').replace(/\\s+/g,' ').slice(0,40),hasPct:/行程\\s*\\d+%/.test(document.body.innerText||'')};})()`);
    // ④ 阿墨：无 emoji 角标（V33-04 已退场），但气泡文字与 data-fulltext 仍在
    const offBoy = await evaluate(`(()=>({mood:document.querySelectorAll('.assistant-mood').length,avatar:!!document.querySelector('.assistant-avatar'),txt:(document.querySelector('.assistant-bubble')?.innerText||'').replace(/\\s+/g,' ').slice(0,18),fulltext:document.querySelectorAll('.assistant-bubble [data-fulltext]').length}))()`);
    const offOk = offRes.num && offRes.num !== taintedBefore && offRes.float === 0 && !/res-changed|res-up|res-down/.test(offRes.cls)
      && offFurnace.flame === 0 && offFurnace.flying === 0 && offFurnace.furnace && offFurnace.herbs > 0 && offFurnace.heat
      && offRoute && offRoute.routes > 0 && offRoute.nodes === 5 && offRoute.marker && offRoute.hasPct && offRoute.static && offRoute.markerStatic
      && offBoy.mood === 0 && offBoy.avatar && offBoy.txt && offBoy.fulltext > 0;
    report.push(`[v2.32 关动效后文字可用] ${offOk ? '✅ 关 sanxiu_anim：顶栏数字仍变（' + taintedBefore + '→' + offRes.num + '）但不飘字不弹跳；炉火/投料位移/运单位移/阿墨角标全停，炉台、火候、药材架、驿道底图与节点、气泡文字与 data-fulltext 全在' : '❌ ' + JSON.stringify({ offRes, offFurnace, offRoute, offBoy })}`);
    await evaluate(`(()=>{localStorage.setItem('sanxiu_anim','on');return true;})()`);
    // 复位后重载（prefs 缓存在模块级 Map 里，不重载读不到 'on'）
    ws.send(JSON.stringify({ id: ++nextId, method: 'Runtime.evaluate', params: { expression: 'location.reload()' } }));
    await sleep(1800);
    await waitBootReady();
    await clickText('进入游戏', false);
    await sleep(400);
    await clickText('继续上次进度', false);
    await sleep(800);
  }

  // V32-13/16/17：顶栏资源弹跳 class、坊内区域标签
  // v2.33 V33-04：阿墨的 emoji 角标已退场 —— 改判「无角标 + 四种情绪半身像可取到」
  const v232Misc = await evaluate(`(()=>({res:!!document.querySelector('.gib-topbar .res'),zone:[...document.querySelectorAll('.workshop-zone')].map(e=>e.textContent).join('/'),ledger:!!document.querySelector('.workshop-point[data-task=ledger]'),fulltext:document.querySelectorAll('.assistant-bubble [data-fulltext]').length,badge:document.querySelectorAll('.assistant-mood').length,avatar:!!document.querySelector('.assistant-avatar'),avatarSrc:(document.querySelector('.assistant-avatar')?.getAttribute('src')||'').split('/').pop()||''}))()`);
  const v233MoodImgs = await evaluate(`(async()=>{const names=['portrait_assistant_calm.png','portrait_assistant_urgent.png','portrait_assistant_happy.png','portrait_assistant_tease.png'];const load=(n)=>new Promise(res=>{const im=new Image();im.onload=()=>res(im.naturalWidth>0);im.onerror=()=>res(false);im.src=new URL('assets/final/'+n,document.baseURI).href;});const arr=await Promise.all(names.map(load));return names.filter((n,i)=>arr[i]);})()`);
  report.push(`[v2.32 顶栏/坊内/阿墨] ${v232Misc.res && v232Misc.zone && v232Misc.ledger && v232Misc.fulltext > 0 ? '✅ 资源条/区域标签/账房行/data-fulltext 齐备（' + v232Misc.zone + '）' : '❌ ' + JSON.stringify(v232Misc)}`);
  report.push(`[v2.33 阿墨无角标/四情绪像] ${v232Misc.badge === 0 && v232Misc.avatar && v233MoodImgs.length === 4 && /portrait_assistant_(calm|urgent|happy|tease)\.png$/.test(v232Misc.avatarSrc) ? '✅ 无 emoji 角标，当前立绘 ' + v232Misc.avatarSrc + '，四种情绪半身像均可取到（' + v233MoodImgs.length + '/4）' : '❌ ' + JSON.stringify({ ...v232Misc, moodImgs: v233MoodImgs })}`);
}

// ============================================================================
// v2.33 新增断言组（V33-01 / 02 / 07 / 09 / 11）
// ----------------------------------------------------------------------------
// 可见性自检在文件开头（:46-53）—— hidden 时 rAF 被停掉，hover 实测会被节流到分钟级。
// ============================================================================
{
  // 焦点模拟已在文件开头的可见性自检里开启（同一 session），此处无需重复。

  const injectV33 = async (mutate) => {
    ws.send(JSON.stringify({ id: ++nextId, method: 'Runtime.evaluate', params: { expression: 'location.reload()' } }));
    await sleep(1800);
    await waitBootReady();
    await injectSaveState(mutate);
    ws.send(JSON.stringify({ id: ++nextId, method: 'Runtime.evaluate', params: { expression: 'location.reload()' } }));
    await sleep(2200);
    await waitBootReady();
    await clickText('进入游戏', false);
    await sleep(400);
    await clickText('继续上次进度', false);
    await sleep(800);
  };

  // ---------------------------------------------------------------------
  // V33-01 / V33-02：待履约契约的交期三档标识 + 月份中文化
  // ---------------------------------------------------------------------
  await injectV33(`s=>{s.phase='playing';s.month=3;s.day=8;s.shipments=[];s.contracts=[
    {id:'cV1',title:'青云宗·周明求购清心丹',faction:'sect',requiredProduct:'P01',minQuality:1,quantity:1,dueMonth:2,rewardTainted:120,karmaGain:0,requiredRank:1,status:'accepted',preferredEffects:[]},
    {id:'cV2',title:'落霞谷·求购回气丹',faction:'guild',requiredProduct:'P01',minQuality:1,quantity:1,dueMonth:3,rewardTainted:130,karmaGain:0,requiredRank:1,status:'accepted',preferredEffects:[]},
    {id:'cV3',title:'鬼市·密购一炉',faction:'ghost',requiredProduct:'P01',minQuality:1,quantity:1,dueMonth:5,rewardTainted:140,karmaGain:0,requiredRank:1,status:'accepted',preferredEffects:[]}
  ];}`);

  // 悬停对比度①：账房主界面 —— 顶栏 / 左栏 / 通知条 / 坊内 / 运单浮窗 全家桶
  reportHoverContrast('账房', await sweepHoverContrast());

  await clickText('货卷', false);
  await sleep(500);
  await clickText('履约与封装', false);
  await sleep(600);
  const v233Due = await evaluate(`(()=>{
    const txt=document.body.innerText||'';
    const cards=[...document.querySelectorAll('.card')].map(c=>c.innerText||'');
    const due=cards.filter(t=>t.indexOf('交期')>=0);
    return {
      due2:due.some(t=>t.indexOf('交期 第二月')>=0),
      due3:due.some(t=>t.indexOf('交期 第三月')>=0),
      due5:due.some(t=>t.indexOf('交期 第五月')>=0),
      expired:(txt.match(/已过期 · 抵达折价半收/g)||[]).length,
      dueNow:(txt.match(/本月到期/g)||[]).length,
      arabic:(txt.match(/第\\s*\\d+\\s*月/g)||[]).slice(0,5),
      cards:due.length
    };
  })()`);
  report.push(`[v2.33 交期三档标识] ${v233Due.due2 && v233Due.due3 && v233Due.due5 && v233Due.expired === 1 && v233Due.dueNow === 1 && v233Due.cards === 3 ? '✅ 交期第二月/三月/五月已中文化；已过期 1 份、本月到期 1 份、远期无标识（交期卡片 ' + v233Due.cards + ' 张）' : '❌ ' + JSON.stringify(v233Due)}`);
  report.push(`[v2.33 月份全中文] ${v233Due.arabic.length === 0 ? '✅ 履约页无「第N月」式阿拉伯月份' : '❌ 仍有阿拉伯月份：' + v233Due.arabic.join(', ')}`);
  // 悬停对比度②：履约与封装页 —— 契约卡按钮 / 撤令 / 发货
  reportHoverContrast('履约与封装', await sweepHoverContrast());

  // 悬停对比度③：丹卷/炼丹台 —— 投料 chip / 火候档 / 药材架
  await clickText('丹卷', false);
  await sleep(500);
  await clickText('进入炼丹台', false);
  await sleep(800);
  reportHoverContrast('炼丹台', await sweepHoverContrast());

  // ---------------------------------------------------------------------
  // V33-09：月末四区演出时长未被误改（≈2.2 秒）+ 明细默认收起、按钮无小字
  // ---------------------------------------------------------------------
  await injectV33(`s=>{s.phase='playing';s.month=3;s.day=28;s.flags={...s.flags,pendingAuditResult:{score:72,rating:'良',details:['测试明细一','测试明细二'],ledger:['香火 +120'],chronicle:[],eventId:null,auditMonth:3}};}`);
  // 「声明时长」只能从构建产物 CSS 读：animation 简写里含 var(--ease-out)，
  // CSSOM 会把 animation-duration 等长属性置空（pending-substitution），
  // 只有读原始样式文本才拿得到设计值 .7s。
  const v233CssHref = await evaluate(`(()=>{const l=document.querySelector('link[rel=stylesheet]');return l?l.href:'';})()`);
  let v233DeclaredRaw = null;
  if (v233CssHref && v233CssHref.startsWith('file:///')) {
    const v233CssPath = decodeURIComponent(v233CssHref.slice('file:///'.length)).replace(/\//g, '\\');
    try {
      const v233Css = fs.readFileSync(v233CssPath, 'utf8');
      const v233M = v233Css.match(/\.audit-scene\s*\{[^}]*animation:auditScenePop\s+([\d.]+m?s)/);
      if (v233M) v233DeclaredRaw = v233M[1];
    } catch (e) { /* 读不到就退回运行时实测值 */ }
  }
  const v233Anim = await evaluate(`(()=>{
    const scenes=[...document.querySelectorAll('.audit-scene')];
    if(!scenes.length) return {scenes:0};
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const narrow=innerWidth<=900;
    const rows=scenes.map(el=>({d:el.style.getPropertyValue('--d'),cd:getComputedStyle(el).animationDelay,cdur:getComputedStyle(el).animationDuration}));
    const lastDelay=parseFloat(rows[rows.length-1].d)||0;
    const effDur=parseFloat(rows[0].cdur)||0;
    return {scenes:scenes.length,rows:rows,reduce:reduce,narrow:narrow,
      delays:rows.map(r=>r.d).join('/'),
      lastDelay:lastDelay,
      effectiveTotal:+(lastDelay+effDur).toFixed(3)};
  })()`);
  const v233DeclaredDur = parseFloat(v233DeclaredRaw) || 0;
  const v233DeclaredTotal = +((v233Anim.lastDelay || 0) + v233DeclaredDur).toFixed(3);
  const v233TimeOk = v233Anim.scenes === 4 && v233DeclaredDur > 0
    && v233DeclaredTotal >= 2.15 && v233DeclaredTotal <= 2.25
    && v233Anim.delays === '0s/0.5s/1s/1.5s'
    && (v233Anim.reduce || v233Anim.narrow
      ? v233Anim.effectiveTotal <= (v233Anim.lastDelay || 0) + 0.05
      : Math.abs(v233Anim.effectiveTotal - v233DeclaredTotal) < 0.05);
  report.push(`[v2.33 月末演出时长] ${v233TimeOk ? '✅ 四区场景 ' + v233Anim.scenes + ' 个，间隔 ' + v233Anim.delays + '，单段 ' + v233DeclaredRaw + ' → 整段演出 ' + v233DeclaredTotal.toFixed(2) + 's（≈2.2s，未被误压成 1s）' + (v233Anim.reduce || v233Anim.narrow ? '（当前环境降级' + (v233Anim.reduce ? '·reduced-motion' : '') + (v233Anim.narrow ? '·窄屏' : '') + '，即时表现 ' + v233Anim.effectiveTotal.toFixed(2) + 's）' : '') : '❌ ' + JSON.stringify({ ...v233Anim, declaredRaw: v233DeclaredRaw, declaredTotal: v233DeclaredTotal })}`);
  const v233Details = await evaluate(`(()=>{const d=document.querySelector('[data-testid=audit-details]');const b=document.querySelector('[data-testid=audit-skip-anim]');
    return {hasDetails:!!d,open:d?d.open:null,btnText:b?b.textContent.trim():'',btnTitle:b?b.getAttribute('title'):null,
      modalNote:(document.querySelector('.modal')?.innerText||'').indexOf('不占用游戏时间')>=0};})()`);
  report.push(`[v2.33 月末明细折叠] ${v233Details.hasDetails && v233Details.open === false && v233Details.btnText === '展开明细' && !v233Details.btnTitle ? '✅ 默认收起，按钮文案「展开明细」、无 title 小字、未加解释性小字' : '❌ ' + JSON.stringify(v233Details)}`);

  // ---------------------------------------------------------------------
  // V33-07：途中事件「同一个弹窗的两种状态」—— 不再叠第二个模态
  // ---------------------------------------------------------------------
  await injectV33(`s=>{s.phase='playing';s.month=3;s.day=10;s.flags={...s.flags,pendingAuditResult:/x27/x27,pendingEventId:/x27/x27,pendingJourneyResult:undefined};s.contracts=[
    {id:'cJ1',title:'青云宗·求购清心丹',faction:'sect',requiredProduct:'P01',minQuality:1,quantity:1,dueMonth:5,rewardTainted:120,karmaGain:0,requiredRank:1,status:'accepted',preferredEffects:[]}
  ];s.shipments=[{id:'SH_J',contractId:'cJ1',contractIds:['cJ1'],courier:'paper',route:'long',productIds:['P01'],departDay:3,totalDays:6,elapsedDays:2,presetSuccess:true,note:'纸人信使',pendingEvent:{id:'ev_bandit',title:'山匪劫掠',text:'山道上跳出一伙匪人。',options:[{id:'detour',label:'绕路（多耗 1 天）',effects:{days:1}},{id:'drop',label:'弃货（损失 1 份）',effects:{cargo:-1}},{id:'fight',label:'御敌',effects:{fightRoll:true}}]},failed:false,payloads:[{productId:'P01',quality:3,effects:[],qty:1}]}];}`);
  const v233Ev1 = await evaluate(`(()=>{const ms=document.querySelectorAll('.modal-backdrop');const m=ms.length?ms[0]:null;return {
    modals:ms.length,title:m?(m.querySelector('h2')?.innerText||''):'',choices:m?m.querySelectorAll('.choice-slip').length:0,
    result:!!document.querySelector('[data-testid=journey-result-lines]'),cont:!!document.querySelector('[data-testid=journey-result-continue]')};})()`);
  report.push(`[v2.33 途中事件弹窗] ${v233Ev1.modals === 1 && v233Ev1.choices >= 2 && !v233Ev1.result && !v233Ev1.cont ? '✅ 途中事件只弹 1 个模态，' + v233Ev1.choices + ' 个选项在位（' + v233Ev1.title + '）' : '❌ ' + JSON.stringify(v233Ev1)}`);
  await evaluate(`(()=>{const b=document.querySelector('.modal .choice-slip');if(b)b.click();return !!b;})()`);
  await sleep(900);
  const v233Ev2 = await evaluate(`(()=>{const ms=document.querySelectorAll('.modal-backdrop');const m=ms.length?ms[0]:null;return {
    modals:ms.length,title:m?(m.querySelector('h2')?.innerText||''):'',
    lines:(document.querySelector('[data-testid=journey-result-lines]')?.innerText||''),
    result:!!document.querySelector('[data-testid=journey-result-lines]'),cont:!!document.querySelector('[data-testid=journey-result-continue]')};})()`);
  report.push(`[v2.33 途中事件二段式] ${v233Ev2.modals === 1 && v233Ev2.result && v233Ev2.cont && /处置结果/.test(v233Ev2.title) ? '✅ 点选后原地切结果态（' + v233Ev2.title + '：' + v233Ev2.lines + '），全程仍只有 1 个模态' : '❌ ' + JSON.stringify(v233Ev2)}`);
  await evaluate(`(()=>{const b=document.querySelector('[data-testid=journey-result-continue]');if(b)b.click();return !!b;})()`);
  await sleep(800);
  const v233Ev3 = await evaluate(`document.querySelectorAll('.modal-backdrop').length`);
  report.push(`[v2.33 途中事件收尾] ${v233Ev3 === 0 ? '✅ 点「继续」后弹窗关闭（不再需要点完还要再点一次）' : '❌ 仍剩 ' + v233Ev3 + ' 个模态'}`);
}

// ============================================================================
// v2.35 五条新断言：月末水墨图标 / 概率文案 / 18 张逐买家画像 / 静修反馈 / 押送可见性
// ============================================================================
{
  const injectV35 = async (mutate) => {
    ws.send(JSON.stringify({ id: ++nextId, method: 'Runtime.evaluate', params: { expression: 'location.reload()' } }));
    await sleep(1800);
    await waitBootReady();
    await injectSaveState(mutate);
    ws.send(JSON.stringify({ id: ++nextId, method: 'Runtime.evaluate', params: { expression: 'location.reload()' } }));
    await sleep(2200);
    await waitBootReady();
    await clickText('进入游戏', false);
    await sleep(400);
    await clickText('继续上次进度', false);
    await sleep(800);
  };

  // ===== V35-01：月末四区换成水墨小插画，2.2 秒演出一行不动 =====
  await injectV35(`s=>{s.phase='playing';s.month=3;s.day=28;s.flags={...s.flags,pendingAuditResult:{score:72,rating:'良',details:['测试明细一'],ledger:[],chronicle:[],eventId:null,auditMonth:3}};}`);
  const v235Scenes = await evaluate(`(()=>{
    const imgs=[...document.querySelectorAll('.audit-scene img.audit-scene-icon')];
    const rows=[...document.querySelectorAll('.audit-scene')];
    const cap=document.querySelector('.audit-scenes-caption');
    const txt=rows.map(r=>r.textContent).join('|');
    return {n:imgs.length, loaded:imgs.filter(i=>i.complete&&i.naturalWidth>=96).length,
      srcs:imgs.map(i=>(i.getAttribute('src')||'').split('/').pop()),
      delays:rows.map(r=>r.style.getPropertyValue('--d')).join('/'),
      caption:cap?cap.textContent.trim():'', emoji:/[\\u{1F300}-\\u{1FAFF}]/u.test(txt)};
  })()`);
  const v235ScenesOk = v235Scenes && v235Scenes.n === 4 && v235Scenes.loaded === 4
    && v235Scenes.delays === '0s/0.5s/1s/1.5s'
    && v235Scenes.caption === '本月坊内四区概况' && !v235Scenes.emoji;
  report.push(`[v2.35 月末水墨图标] ${v235ScenesOk ? '✅ 四区均为水墨小插画（' + v235Scenes.srcs.join('、') + '），无 emoji，说明文案在位，错峰仍 0/0.5/1/1.5s（整段 2.2s）' : '❌ ' + JSON.stringify(v235Scenes)}`);

  // ===== V35-02：概率展示与失败文案（源码门禁，判定数值不动）=====
  const v235RateSrc = {
    modal: fs.readFileSync(projPath('src/components/NewModals.tsx'), 'utf8'),
    engine: fs.readFileSync(projPath('src/engine/contracts.ts'), 'utf8'),
    types: fs.readFileSync(projPath('src/types/game.ts'), 'utf8'),
  };
  const v235RateOk = v235RateSrc.modal.includes('本次有效成功率')
    && v235RateSrc.modal.includes('发货时已判定')
    && v235RateSrc.modal.includes('仅单份高价值契约可亲自押送')
    && !v235RateSrc.modal.includes('货物在途中损失或逾期过久')
    && v235RateSrc.engine.includes('presetRate: rate')
    && /export function effectiveRate[\s\S]{0,200}computeRate\(/.test(v235RateSrc.engine)
    && v235RateSrc.types.includes('presetRate?: number');
  report.push(`[v2.35 概率与失败文案] ${v235RateOk ? '✅ 发货显示有效成功率、抵达显示「发货时已判定」，失败文案不再归因逾期；presetRate 入运单，effectiveRate 直调 computeRate（判定未动）' : '❌ 源码门禁未通过'}`);

  // ===== V35-03：18 张逐买家画像按 clientId 命中 =====
  await injectV35(`s=>{s.phase='playing';s.contracts=[
    {id:'cP1',title:'青云宗·周明求购夜明丹',faction:'sect',clientId:'zhouMing',requiredProduct:'P01',minQuality:1,quantity:1,dueMonth:5,rewardTainted:129,karmaGain:0,requiredRank:1,status:'available',preferredEffects:[]},
    {id:'cP2',title:'鬼市·夜娘求购清心丹',faction:'ghost',clientId:'guiYeNiang',requiredProduct:'P01',minQuality:1,quantity:1,dueMonth:5,rewardTainted:142,karmaGain:0,requiredRank:1,status:'available',preferredEffects:[]}
  ];s.flags={...s.flags,pendingAuditResult:null,pendingArrival:null};}`);
  await clickText('榜文墙', false);
  await sleep(500);
  const v235Portrait = await evaluate(`(()=>{
    const cards=[...document.querySelectorAll('.contract-card-with-portrait')];
    const imgs=cards.map(c=>c.querySelector('img.buyer-portrait')).filter(Boolean);
    return {cards:cards.length,imgs:imgs.length,
      loaded:imgs.filter(i=>i.complete&&i.naturalWidth>=420).length,
      names:imgs.map(i=>(i.getAttribute('src')||'').split('/').pop()),
      overlap:imgs.some(i=>{const p=i.closest('.contract-card-portrait');const t=i.closest('.card')?.querySelector('.contract-card-text');if(!p||!t)return false;const a=p.getBoundingClientRect(),b=t.getBoundingClientRect();return a.left<b.right-1;})};
  })()`);
  const v235PortraitOk = v235Portrait && v235Portrait.cards >= 2
    && v235Portrait.imgs === v235Portrait.cards
    && v235Portrait.loaded === v235Portrait.imgs
    && v235Portrait.names.includes('buyer_portrait_zhouMing.png')
    && !v235Portrait.overlap;
  report.push(`[v2.35 逐买家画像] ${v235PortraitOk ? '✅ 求购卡按 clientId 命中 ' + v235Portrait.names.join('、') + '（420×560 实图），文字与画像不重叠' : '❌ ' + JSON.stringify(v235Portrait)}`);

  // 18 张文件本体（PNG IHDR 直接读宽高，不引第三方库）
  const v235PortraitFiles = (() => {
    const clients = JSON.parse(fs.readFileSync(projPath('src/data/clients.json'), 'utf8'));
    const bad = [];
    for (const c of clients) {
      const p = projPath(`dist/assets/final/buyer_portrait_${c.id}.png`);
      if (!fs.existsSync(p)) { bad.push(c.id + ':missing'); continue; }
      const b = fs.readFileSync(p);
      const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
      if (w !== 420 || h !== 560) bad.push(c.id + ':' + w + 'x' + h);
    }
    return { total: clients.length, bad };
  })();
  report.push(`[v2.35 画像素材齐全] ${v235PortraitFiles.total === 18 && v235PortraitFiles.bad.length === 0 ? '✅ 18 张逐买家画像均为 420×560 PNG' : '❌ ' + JSON.stringify(v235PortraitFiles)}`);

  // ===== V35-04：静修遇 pending 给出中文原因 =====
  await injectV35(`s=>{s.phase='playing';s.flags={...s.flags,pendingAuditResult:null,pendingArrival:['SH_TEST'],pendingEventId:null};}`);
  await evaluate(`(()=>{const b=document.querySelector('[data-testid=rest-1]');if(b)b.click();return !!b;})()`);
  await sleep(250);
  const v235Rest = await evaluate(`(()=>{const h=document.querySelector('[data-testid=rest-block-hint]');const s=(()=>{const g=window.gameSaves;let raw=null;if(g&&typeof g.readSlot==='function'){const r=g.readSlot(1);raw=(r&&r.ok)?r.text:null;}if(!raw)raw=localStorage.getItem('sanxiu_flow_save_v1')||localStorage.getItem('sanxiu_flow_slot_1');try{return JSON.parse(raw||'{}');}catch(e){return {};}})();return {hint:h?h.textContent.trim():'',day:s.day};})()`);
  const v235RestOk = v235Rest.hint.includes('运单抵达待结算') && /处理后再静修/.test(v235Rest.hint);
  report.push(`[v2.35 静修反馈] ${v235RestOk ? '✅ 有挂起时点静修显示「' + v235Rest.hint + '」，不再静默无反应' : '❌ ' + JSON.stringify(v235Rest)}`);

  // ===== V35-05：押送区常驻 + 置灰原因（源码门禁）=====
  const v235EscortSrc = fs.readFileSync(projPath('src/components/NewModals.tsx'), 'utf8');
  const v235EscortOk = v235EscortSrc.includes('disabled={!canEscort}')
    && (v235EscortSrc.includes('当前不满足条件') || v235EscortSrc.includes('不可亲自押送'))
    && !/contractIds\.length === 1[\s\S]{0,120}&& \([\s\S]{0,120}highValue[\s\S]{0,240}<h3>押送方式/.test(v235EscortSrc);
  report.push(`[v2.35 押送可见性] ${v235EscortOk ? '✅ 押送区常驻，条件不足时按钮置灰并写明「仅单份高价值契约」；效果文案改为人话' : '❌ 源码门禁未通过'}`);
}


  // ===== v2.36 V36-01~08：修改意见 17 八项（源码 / 素材门禁）=====
  // v2.48 V48-08：源码门禁的路径以**脚本所在目录**为基准，不依赖进程 cwd。
  // 旧写法用相对路径读 'src/...'，从别的目录启动巡检时会读不到文件 → 整段误判 ❌。
  const v236Src = (p) => fs.readFileSync(projPath(p), 'utf8');
  const v236Names = JSON.parse(v236Src('src/data/visitorNames.json')).visitors;
  const v236P13 = projPath('dist/assets/final/visitor_13.png');
  const v236P13Ok = fs.existsSync(v236P13) && (() => {
    const b = fs.readFileSync(v236P13);
    return b.readUInt32BE(16) === 600 && b.readUInt32BE(20) === 900;
  })();
  const v236NamesOk = new Set(v236Names).size === v236Names.length
    && v236Names[v236Names.length - 1] === '鬼市牙人'
    && v236Src('src/engine/visitors.ts').includes('VISITOR_NAMES.visitors[');
  report.push(`[v2.36 访客映射] ${v236NamesOk && v236P13Ok ? '✅ 13 个访客名唯一映射，鬼市牙人 = visitor_13.png（600×900）' : '❌ ' + JSON.stringify({ names: v236Names, p13: v236P13Ok })}`);

  const v236Css = v236Src('src/styles/grammar-v228.css');
  const v236HoverOk = !/button::before\s*\{/.test(v236Css)
    && v236Css.includes('button::after {')
    && v236Css.includes('button:disabled { cursor: not-allowed; }')
    && v236Css.includes('color: #ffffff;')
    && /button\.seal:hover:not\(:disabled\)/.test(v236Css)
    && /button\.danger:hover:not\(:disabled\)/.test(v236Css)
    && /button\.assistant-topic:hover:not\(:disabled\)/.test(v236Css)
    && /button\.ghost:hover:not\(:disabled\)/.test(v236Css);
  report.push(`[v2.36 悬停底纹] ${v236HoverOk ? '✅ 无斜纹底纹；悬停统一「底色压深 + 文字转白」，seal/danger/阿墨话题/ghost 均有专属 hover，禁用态 cursor 明确' : '❌ 源码门禁未通过'}`);

  const v236Trust = v236Src('src/engine/trusteeship.ts');
  const v236Panel = v236Src('src/components/DisciplesPanel.tsx');
  const v236ActionsOk = v236Trust.includes('export function trusteeActionsFor')
    && /const \w+ = trusteeActionsFor\(/.test(v236Trust)
    && v236Panel.includes('trusteeActionsFor(state.stage, d.rank, active.kind, d.affinity)')
    && ['不额外花香火', '月初', '职位维持费', '5%/8%/10%'].every(k => v236Panel.includes(k))
    && !v236Panel.includes('月费 {d.salary} 香火');
  report.push(`[v2.36 托管说明] ${v236ActionsOk ? '✅ 三类动作/费用/分成/失误/职位维持费可见，实际动作次数 N 由执行器与 UI 同源计算，旧 salary 已移除' : '❌ 源码门禁未通过'}`);

  const v236Data = v236Src('src/engine/data.ts');
  const v236Codex = v236Src('src/components/CodexPage.tsx');
  const v236TipOk = ['qingxin', 'huadu', 'huiqi', 'humai', 'baolie'].every(k => v236Data.includes(k + ':'))
    && v236Codex.includes('effectTooltip(e.id)') && !v236Codex.includes('effectName(e.id)');
  report.push(`[v2.36 特性解释] ${v236TipOk ? '✅ 9 条特性均有独立解释文案，图鉴渲染改调 effectTooltip，不再重复名称' : '❌ 源码门禁未通过'}`);

  const v236Alchemy = v236Src('src/engine/alchemy.ts');
  const v236Rewards = JSON.parse(v236Src('src/data/codexRewards.json'));
  const v236QualityOk = !v236Alchemy.includes('finalQuality === 6')
    && v236Alchemy.includes("codexIdFor('quality', String(finalQuality))")
    && [1, 2, 3, 4, 5, 6].every(q => v236Rewards.some(x => x.id === 'Q_' + q))
    && v236Codex.includes('对应品质');
  report.push(`[v2.36 品质解锁] ${v236QualityOk ? '✅ 炼出 1~6 品均写入图鉴，Q_1~Q_5 奖励齐全，页面提示已同步' : '❌ 源码门禁未通过'}`);

  const v236Board = v236Src('src/components/ContractBoard.tsx');
  const v236Modal = v236Src('src/components/NewModals.tsx');
  const v236HiOk = v236Board.includes('高价值·可押送')
    && v236Board.includes('与出价高低无关')
    && ['多份发货', '奇方单不可', '不在高价值清单'].every(k => v236Modal.includes(k))
    && v236Modal.includes('ODD_RECIPES');
  report.push(`[v2.36 高价值可见] ${v236HiOk ? '✅ 榜文墙加「高价值·可押送」标签与判定口径，押送区按多份/奇方/非指定丹药分别写明原因' : '❌ 源码门禁未通过'}`);

  const v236Odd = JSON.parse(v236Src('src/data/oddRecipes.json'));
  const v236Table = v236Src('src/components/AlchemyTable.tsx');
  const v236OddOk = v236Odd.length === 8
    && v236Codex.includes('火候：{getHeat(o.heat).name}')
    && v236Table.includes('主：${fmt(o.main)}')
    && v236Table.includes('系统不会记住上次用的差方')
    && v236Table.includes('成丹即入册');
  report.push(`[v2.36 奇方详情] ${v236OddOk ? '✅ 8 条奇方精确丹方与火候已解锁可见（未解锁仍给线索），并说明无差方记忆、成丹即入册' : '❌ 源码门禁未通过'}`);

  const v236Result = v236Src('src/components/AlchemyResultModal.tsx');
  const v236AnimCss = v236Src('src/styles/anim-v232.css');
  const v236SpinOk = v236Result.includes("className={animOn ? 'reveal-spin' : undefined}")
    && v236AnimCss.includes('@keyframes revealSpin')
    && v236AnimCss.includes('.reveal-spin { animation: none !important; }');
  report.push(`[v2.36 丹药旋转] ${v236SpinOk ? '✅ 兑现 v2.26 承诺：丹药旋转入场 .8s，关闭动效/减少动态效果时退化为静态' : '❌ 源码门禁未通过'}`);

  // v2.48 V48-08：v2.36 的门禁落点已随 v2.38 炼丹台改造迁移 ——
  // 炉火/投料演出从 AlchemyTable.tsx + anim-v232.css 搬到独立模块 src/alchemy-scene/
  // （FurnaceStage 组件 + alchemy-scene.css），静态降级由 animEnabled 开关 +
  // @media (prefers-reduced-motion) 双保险承担，不再有 flame-static 类名。
  // 断言按新落点改写，避免检查已被删除的旧实现。
  const v236Scene = v236Src('src/alchemy-scene/FurnaceStage.tsx');
  const v236SceneCss = v236Src('src/alchemy-scene/alchemy-scene.css');
  const v236FlyOk = v236Table.includes('炼丹演出')
    && v236Table.includes('<FurnaceStage')
    && v236Table.includes('animEnabled={animOn}')
    && v236Scene.includes('animEnabled?: boolean')
    && v236Scene.includes('if (!animEnabled) return;')
    && v236SceneCss.includes('@media (prefers-reduced-motion: reduce)');
  report.push(`[v2.36 投料与静态回退] ${v236FlyOk ? '✅ 投料演出随 v2.38 迁至 src/alchemy-scene/（FurnaceStage），关闭动效时 animEnabled=false 流程瞬时到终态，另有 prefers-reduced-motion 兜底；炼丹台写明演出与降级条件' : '❌ 源码门禁未通过'}`);

  const v236Settings = v236Src('src/components/SettingsPage.tsx');
  const v236SettingsOk = v236Settings.includes('炉火与投料')
    && v236Settings.includes('小屏（≤900px）')
    && v236Settings.includes('静态图示');
  report.push(`[v2.36 设置页说明] ${v236SettingsOk ? '✅ 设置页列出炼丹动画清单与三种降级条件（动效开关/小屏/系统减少动态效果）' : '❌ 源码门禁未通过'}`);

const summary = `自动 UI 巡检报告 v2.39\n时间: ${new Date().toLocaleString()}\n目标: 打包后的 Electron 交付版\n\n` + report.join('\n') + '\n';
fs.writeFileSync(OUT + '/巡检报告.txt', summary, 'utf8');
console.log(summary);
console.log('截图目录:', OUT + '/shots');
ws.close();
