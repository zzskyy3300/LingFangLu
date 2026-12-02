/**
 * scripts/hover-contrast-probe.mjs
 * ---------------------------------------------------------------------------
 * v2.33 V33-11 · 按钮悬停对比度实测探针
 *
 * 用途：在**真实 Chromium**里逐族实测按钮在常态与悬停态下的前景/背景色，
 *       按 WCAG 相对亮度公式算对比度，把「浅底族悬停反色」这类问题变成可复现的数字。
 *
 * 跑法：
 *   1) 先构建：npm run build
 *   2) 起 Electron（带调试端口）：
 *        unset ELECTRON_RUN_AS_NODE
 *        ./node_modules/electron/dist/electron.exe . --remote-debugging-port=9223
 *   3) 跑探针：node scripts/hover-contrast-probe.mjs
 *
 * 可选参数：
 *   --patch   在内存里套上 v2.33 的「修法 A」（删 global.css 的全局 hover 强制底色
 *             + 补 5 条族规则），用于**开发前**先验证修法是否有效 —— 不改产品代码。
 *   --port N  指定调试端口（默认 9223）
 *
 * 退出码：0 = 全部达标；1 = 有族不合格（列出族名与实测对比度）。
 *
 * ⚠ 三条实测教训（写错就会得出错误结论）：
 *   ① 背景链要从 el.parentElement 开始 —— 把按钮自己算进去会二次合成，
 *      半透明族（slot-auto / assistant-more）的对比度会被算低一大截。
 *   ② 祖先底色要同时看 backgroundColor 与 backgroundImage ——
 *      .nav-rail / .notice-bar 是用 background-image 画的深色渐变，
 *      只读 backgroundColor 会把它们当成浅底。
 *   ③ 窗口 hidden 时 Input.dispatchMouseEvent 会被渲染器节流，单次派发要等好几秒
 *      （实测 31 个按钮跑 2 分多钟）。脚本会自己开焦点模拟把它压回毫秒级。
 * ---------------------------------------------------------------------------
 */
import fs from 'node:fs';

const argv = process.argv.slice(2);
const usePatch = argv.includes('--patch');
const portArg = argv.indexOf('--port');
const PORT = portArg >= 0 ? argv[portArg + 1] : (process.env.AUDIT_PORT || '9223');

const log = (m) => process.stderr.write(m + '\n');

const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const page = targets.find((t) => t.type === 'page' && t.url.includes('dist/index.html'));
if (!page) {
  console.error(`[hover-probe] 找不到 Electron 页面（端口 ${PORT}）。先按文件头的说明启动 Electron。`);
  process.exit(2);
}

const ws = new WebSocket(page.webSocketDebuggerUrl);
let nextId = 0;
const pending = new Map();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { const fn = pending.get(m.id); pending.delete(m.id); fn(m); }
});
await new Promise((res, rej) => {
  ws.addEventListener('open', res);
  setTimeout(() => rej(new Error('CDP 连接超时')), 10000);
});

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const myId = ++nextId;
    const timer = setTimeout(() => { pending.delete(myId); reject(new Error('TIMEOUT ' + method)); }, 15000);
    pending.set(myId, (m) => { clearTimeout(timer); resolve(m); });
    ws.send(JSON.stringify({ id: myId, method, params }));
  });
}
async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true });
  if (r.result?.exceptionDetails) {
    log('  EXC ' + JSON.stringify(r.result.exceptionDetails).slice(0, 240));
    return null;
  }
  return r.result?.result?.value;
}

// 隐藏窗口下输入派发会被节流 —— 先把页面「假装成可见且有焦点」
try { await send('Emulation.setFocusEmulationEnabled', { enabled: true }); } catch {}
try { await send('Page.setWebLifecycleState', { state: 'active' }); } catch {}

/* ------------------------------------------------------------------ 探针族表 */

const FAMILIES = [
  ['默认漆木', 'button', 'paper'],
  ['ghost', 'ghost', 'paper'],
  ['seal', 'seal', 'paper'],
  ['danger', 'danger', 'paper'],
  ['small', 'small', 'paper'],
  ['brew-chip', 'brew-chip', 'paper'],
  ['heat-option', 'heat-option', 'paper'],
  ['heat-option.selected', 'heat-option selected', 'paper'],
  ['herb-name', 'herb-name', 'paper'],
  ['ending-card', 'ending-card', 'paper'],
  ['assistant-topic', 'assistant-topic', 'paper'],
  ['assistant-topic.active', 'assistant-topic active', 'paper'],
  ['assistant-more', 'assistant-more', 'paper'],
  ['assistant-fold', 'assistant-fold', 'paper'],
  ['assistant-reset', 'assistant-reset', 'paper'],
  ['assistant-open', 'assistant-open', 'paper'],
  ['assistant-quick button', '', 'assistant-quick'],
  ['assistant-more-row button', '', 'assistant-more-row'],
  ['recipe-quick-btn', 'recipe-quick-btn', 'recipe-quick-list'],
  ['workshop-fold', 'workshop-fold', 'paper'],
  ['dock-remove', 'dock-remove', 'dock-card'],
  ['slot-row', 'slot-row', 'paper'],
  ['slot-row.slot-auto', 'slot-row slot-auto', 'paper'],
  ['弹窗 ending-card', 'ending-card choice-slip', 'modal'],
  ['弹窗 choice-slip', 'choice-slip', 'modal'],
  ['标题页按钮', '', 'title-buttons'],
  ['标题页 ghost', 'ghost', 'title-buttons'],
  ['顶栏 gib-strip', '', 'gib-strip'],
  ['顶栏 notice-close', 'notice-close', 'notice-bar'],
  ['左栏 nav-rail', '', 'nav-rail'],
  ['运单 dock-collapse', 'dock-collapse', 'dock-handle'],
];

// 每族都要放在**真实祖先上下文**里，否则层叠结论不成立
const WRAP = {
  paper: '<div class="probe-paper">',
  'assistant-quick': '<div class="assistant-quick">',
  'assistant-more-row': '<div class="assistant-more-row">',
  'recipe-quick-list': '<div class="recipe-quick-list">',
  'dock-card': '<div class="dock-card">',
  modal: '<div class="modal" data-art><div class="ending-list">',
  'title-buttons': '<div class="title-screen"><div class="buttons">',
  'gib-strip': '<div class="app-shell in-game"><div class="gib-topbar"><div class="gib-strip">',
  'notice-bar': '<div class="notice-bar">',
  'nav-rail': '<div class="app-shell in-game"><div class="nav-rail">',
  'dock-handle': '<div class="dock-drag-handle">',
};
const CLOSE = {
  paper: '</div>', 'assistant-quick': '</div>', 'assistant-more-row': '</div>',
  'recipe-quick-list': '</div>', 'dock-card': '</div>', modal: '</div></div>',
  'title-buttons': '</div></div>', 'gib-strip': '</div></div></div>',
  'notice-bar': '</div>', 'nav-rail': '</div></div>', 'dock-handle': '</div>',
};
const MARKUP = FAMILIES.map(([label, cls, ctx], i) =>
  '<div class="probe-row">' + WRAP[ctx] + '<button data-probe="' + i + '" class="' + cls + '">' + label + '</button>' + CLOSE[ctx] + '</div>'
).join('');

// 探针排版：只给祖先容器补真实底色，不碰按钮本身的样式
const LAYOUT_CSS = [
  '.probe-row { padding: 4px 2px; }',
  '.probe-paper { background: #f6f2e6; padding: 4px; }',
  '.dock-card { background: #f6f2e6; padding: 4px; }',
  '.modal[data-art] { background: #fffdf8; padding: 4px; }',
  '.title-screen { background: #efe9d8; padding: 4px; }',
  '.app-shell.in-game { background: #0f1614; padding: 4px; }',
  '.app-shell.in-game .nav-rail { background-color: #0e1412; }',
  '.notice-bar { background-color: #1c2421; }',
].join('\n');

// v2.33 V33-11「修法 A」：等价的源码级改写 + 5 条族规则（仅 --patch 时套上）
const PATCH_CSS = [
  '/* === v2.33 修法 A === */',
  'button.assistant-more:hover:not(:disabled) { --btn-face: rgba(244, 239, 225, .82); }',
  '.assistant-more-row button:hover:not(:disabled) { --btn-face: rgba(255, 253, 247, .86); }',
  'button.assistant-topic.active { background: var(--btn-face); }',
  'button.assistant-topic.active:hover:not(:disabled) { color: #f6f1e2; }',
  'button.seal:hover:not(:disabled) { --btn-face: linear-gradient(180deg, #b5473a, #8e2f25); }',
].join('\n');

/* ------------------------------------------------------------------ 页面内测量 */

const MEASURE = [
  '(() => {',
  '  const parse = (s) => { const m = (s && s.match(/rgba?\\([^)]+\\)/g)) || []; return m.map(x => x.match(/[\\d.]+/g).map(Number)); };',
  '  const comp = (fg, bg) => { const a = fg[3] === undefined ? 1 : fg[3]; return [fg[0]*a+bg[0]*(1-a), fg[1]*a+bg[1]*(1-a), fg[2]*a+bg[2]*(1-a), 1]; };',
  '  const lum = (c) => { const f = c.slice(0,3).map(v => { v/=255; return v<=0.03928 ? v/12.92 : Math.pow((v+0.055)/1.055,2.4); }); return 0.2126*f[0]+0.7152*f[1]+0.0722*f[2]; };',
  '  const ratio = (a,b) => { const l1=lum(a), l2=lum(b); return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05); };',
  '  const rgbStr = (c) => "rgb(" + c.slice(0,3).map(v=>Math.round(v)).join(",") + ")";',
  // ① 背景链从父元素起，不含按钮自身
  '  const backdropOf = (el) => {',
  '    let chain = [], n = el.parentElement;',
  '    while (n && n !== document.documentElement) { chain.push(n); n = n.parentElement; }',
  '    let base = [246,242,230,1];',
  '    for (let i = chain.length - 1; i >= 0; i--) { const c = parse(getComputedStyle(chain[i]).backgroundColor)[0]; if (c) base = comp(c, base); }',
  '    return base;',
  '  };',
  // ② 渐变逐色标取最差
  '  const ownLayers = (cs, backdrop) => {',
  '    let layers = [];',
  '    const bi = cs.backgroundImage;',
  '    if (bi && bi !== "none") { const stops = parse(bi); if (stops.length) layers = stops.map(s => comp(s, backdrop)); }',
  '    else { layers = [comp(parse(cs.backgroundColor)[0] || [0,0,0,0], backdrop)]; }',
  '    return layers;',
  '  };',
  '  return [...document.querySelectorAll("[data-probe]")].map(el => {',
  '    const cs = getComputedStyle(el);',
  '    const bi = cs.backgroundImage;',
  '    const backdrop = backdropOf(el);',
  '    const layers = ownLayers(cs, backdrop);',
  '    const fg = parse(cs.color)[0] || [0,0,0,1];',
  '    const textOver = comp(fg, layers[0]);',
  '    let worst = Infinity;',
  '    for (const L of layers) { const r = ratio(textOver, L); if (r < worst) worst = r; }',
  '    const fs = parseFloat(cs.fontSize), fw = Number(cs.fontWeight);',
  '    const large = fs >= 24 || (fs >= 18.66 && fw >= 700);',
  '    return { probe: el.dataset.probe, label: el.textContent.trim(), cls: el.className || "(none)",',
  '      color: cs.color, bgColor: cs.backgroundColor, bgImage: bi === "none" ? "" : bi.slice(0,110),',
  '      effectiveBg: layers.map(rgbStr).join(" | "), textOnBg: rgbStr(textOver), backdrop: rgbStr(backdrop),',
  '      fontSize: fs, fontWeight: fw, large, contrast: Math.round(worst*100)/100, threshold: large ? 3 : 4.5,',
  '      pass: worst >= (large ? 3 : 4.5) };',
  '  });',
  '})()',
].join('\n');

const HOVER_ONE = (i) => [
  '(() => {',
  '  const el = document.querySelector(\'[data-probe="' + i + '"]\');',
  '  if (!el) return null;',
  '  const cs = getComputedStyle(el);',
  '  return { color: cs.color, bgColor: cs.backgroundColor, bgImage: cs.backgroundImage === "none" ? "" : cs.backgroundImage.slice(0,110) };',
  '})()',
].join('\n');

/* ------------------------------------------------------------------ 主流程 */

const cssFile = fs.readdirSync('dist/assets').find((f) => f.endsWith('.css'));
if (!cssFile) { console.error('[hover-probe] dist/assets 里没有 CSS，先跑 npm run build'); process.exit(2); }
let css = fs.readFileSync('dist/assets/' + cssFile, 'utf8');
if (usePatch) {
  const before = css;
  css = css.replace('button:hover:not(:disabled){background:var(--teal)}', 'button:hover:not(:disabled){}');
  if (css === before) {
    console.error('[hover-probe] --patch 没命中 global.css 的 hover 强制底色（打包产物可能已修过）');
    process.exit(2);
  }
  css += '\n' + PATCH_CSS;
}

const inj = await evaluate([
  '(() => {',
  '  document.getElementById("root")?.remove();',
  '  document.querySelectorAll("link[rel=stylesheet]").forEach(l => l.remove());',
  '  let st = document.getElementById("probe-style");',
  '  if (!st) { st = document.createElement("style"); st.id = "probe-style"; document.head.appendChild(st); }',
  '  st.textContent = ' + JSON.stringify(css + '\n' + LAYOUT_CSS) + ';',
  '  document.body.innerHTML = ' + JSON.stringify(MARKUP) + ';',
  '  return document.querySelectorAll("[data-probe]").length;',
  '})()',
].join('\n'));
log('[hover-probe] 注入族数 = ' + inj);

const normal = await evaluate(MEASURE);
if (!normal) { console.error('[hover-probe] 测量失败'); process.exit(2); }

const rects = await evaluate('[...document.querySelectorAll("[data-probe]")].map(el => { const r = el.getBoundingClientRect(); return { x: r.x + r.width/2, y: r.y + r.height/2, w: r.width, h: r.height }; })');
const hovered = [];
for (let i = 0; i < rects.length; i++) {
  const r = rects[i];
  if (!r.w || !r.h) { hovered.push(null); continue; }
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r.x, y: r.y, button: 'none', buttons: 0 });
  hovered.push(await evaluate(HOVER_ONE(i)));
}

const parse = (s) => { const m = (s && s.match(/rgba?\([^)]+\)/g)) || []; return m.map((x) => x.match(/[\d.]+/g).map(Number)); };
const comp = (fg, bg) => { const a = fg[3] === undefined ? 1 : fg[3]; return [fg[0]*a+bg[0]*(1-a), fg[1]*a+bg[1]*(1-a), fg[2]*a+bg[2]*(1-a), 1]; };
const lum = (c) => { const f = c.slice(0,3).map((v) => { v/=255; return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4); }); return 0.2126*f[0]+0.7152*f[1]+0.0722*f[2]; };
const ratio = (a,b) => { const l1=lum(a), l2=lum(b); return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05); };
const rgbStr = (c) => 'rgb(' + c.slice(0,3).map((v)=>Math.round(v)).join(',') + ')';

const rows = normal.map((n, i) => {
  const h = hovered[i];
  if (!h) return { ...n, hoverContrast: null, hoverPass: null };
  const backdrop = parse(n.backdrop)[0] || [246,242,230,1];
  let layers = [];
  if (h.bgImage) layers = parse(h.bgImage).map((s) => comp(s, backdrop));
  else layers = [comp(parse(h.bgColor)[0] || [0,0,0,0], backdrop)];
  const fg = parse(h.color)[0] || [0,0,0,1];
  const textOver = comp(fg, layers[0]);
  let worst = Infinity;
  for (const L of layers) { const r = ratio(textOver, L); if (r < worst) worst = r; }
  return { ...n, hoverContrast: Math.round(worst*100)/100, hoverPass: worst >= (n.large?3:4.5),
    hoverBg: layers.map(rgbStr).join(' | '), hoverText: h.color };
});

console.log('');
console.log('======== 按钮悬停对比度实测' + (usePatch ? '（已套用修法 A）' : '') + ' ========');
console.log('族'.padEnd(21) + '常态底'.padEnd(23) + '常态字'.padEnd(19) + '常态'.padEnd(7) + '悬停底'.padEnd(23) + '悬停字'.padEnd(19) + '悬停'.padEnd(8) + '判定');
for (const r of rows) {
  console.log(
    String(r.label).padEnd(21) +
    String(r.effectiveBg).slice(0,22).padEnd(23) +
    String(r.color).slice(0,18).padEnd(19) +
    String(r.contrast).padEnd(7) +
    String(r.hoverBg ?? '-').slice(0,22).padEnd(23) +
    String(r.hoverText ?? '-').slice(0,18).padEnd(19) +
    String(r.hoverContrast ?? '-').padEnd(8) +
    (r.hoverPass === null ? '-' : r.hoverPass ? 'PASS' : 'FAIL'));
}
const hf = rows.filter((r) => r.hoverPass === false);
const nf = rows.filter((r) => r.pass === false);
console.log('');
console.log('悬停不合格 ' + hf.length + '/' + rows.length + '：' + (hf.map((r) => r.label + '=' + r.hoverContrast).join(', ') || '无'));
console.log('常态不合格 ' + nf.length + '/' + rows.length + '：' + (nf.map((r) => r.label + '=' + r.contrast).join(', ') || '无'));

ws.close();
process.exit(hf.length + nf.length > 0 ? 1 : 0);
