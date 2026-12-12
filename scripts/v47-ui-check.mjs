// v2.47 UI 静态渲染检查：托管运单卡 / 运单页托管分组 / 灵仆岗位按钮
import { build } from 'esbuild';
import { resolve, join } from 'node:path';

// ---- 先 mock 浏览器环境（组件在渲染期会读 localStorage / import.meta.env） ----
const store = new Map();
globalThis.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k),
  clear: () => store.clear(),
  key: i => [...store.keys()][i] ?? null,
  get length() { return store.size; }
};
globalThis.window = {
  localStorage: globalThis.localStorage,
  innerWidth: 1920, innerHeight: 1080,
  setTimeout: (...a) => setTimeout(...a),
  clearTimeout: (...a) => clearTimeout(...a),
  requestAnimationFrame: cb => setTimeout(() => cb(Date.now()), 0),
  cancelAnimationFrame: id => clearTimeout(id),
  addEventListener: () => {}, removeEventListener: () => {},
  matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })
};
globalThis.document = { querySelector: () => null, body: {}, documentElement: {} };
try { Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true }); } catch { /* 忽略 */ }

const root = resolve('.');
const outfile = join(root, 'scripts', '.tmp-v47ui.mjs');
await build({
  stdin: {
    contents: `
      export { ShipmentDock, TrusteeCard } from './src/components/ShipmentDock.tsx';
      export { CourierPage } from './src/components/CourierPage.tsx';
      export { DisciplesPanel } from './src/components/DisciplesPanel.tsx';
      export { freshState } from './src/engine/data.ts';
      export { setTrustee } from './src/engine/trusteeship.ts';
      export { renderToStaticMarkup } from 'react-dom/server.browser';
      import React from 'react';
      export { React };
    `,
    resolveDir: root,
    loader: 'ts'
  },
  jsx: 'automatic',
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile,
  define: { 'import.meta.env.BASE_URL': '"./"', 'process.env.NODE_ENV': '"production"' },
  loader: { '.png': 'dataurl', '.webp': 'dataurl', '.jpg': 'dataurl', '.svg': 'dataurl' },
  logLevel: 'error'
});

const E = await import('file:///' + outfile.replace(/\\/g, '/'));
const ok = (c, m) => console.log(`${c ? '✅' : '❌'} ${m}`);

function makeState() {
  const s = E.freshState();
  s.stage = 3;
  s.resources.clean = 800;
  s.disciples = [
    { id: 'D1', name: '青禾', affinity: 'fire', salary: 20, hired: true, rank: 3 },
    { id: 'D2', name: '柳瓢', affinity: 'wood', salary: 20, hired: true, rank: 2 }
  ];
  E.setTrustee(s, 'D1', 'deliver');
  E.setTrustee(s, 'D2', 'purchase');
  s.trusteeRuns = [{
    discipleId: 'D1', phase: 'travel', daysLeft: 3, totalDays: 6,
    clientName: '散修集市·孙牙人', productName: '回气丹', cause: 440, failed: false
  }];
  return s;
}

// ---------- 1. 运单浮窗：托管卡 ----------
{
  const s = makeState();
  const html = E.renderToStaticMarkup(E.React.createElement(E.ShipmentDock, {
    state: s, onNavigate: () => {}
  }));
  const hasTrustee = html.includes('dock-trustee');
  ok(hasTrustee, '浮窗出现托管运单卡（dock-trustee）');
  ok(/青禾 · 运送回气丹/.test(html), '第一行是「弟子名 · 运送丹药名」');
  ok(!html.includes('近路') && !html.includes('远路'), '第二行运输方式 / 路线整行不渲染');
  ok(!html.includes('440') && !html.includes('因果'), '不显示「送达可得 X 因果」');
  ok(/行程 50% · 第 3\/6 天 · 余 3 天/.test(html),
    `末行与玩家运单同格式：行程 50% · 第 3/6 天 · 余 3 天`);
  ok(html.includes('servant_'), '圆形标记使用弟子头像');
  const dockHtml = html.match(/<div class="dock-card dock-trustee"[\s\S]*?<\/div><\/div>/)?.[0] ?? '';
  ok(!/class="tag"/.test(dockHtml), '托管卡内没有运输方式 / 路线 / 托管标签');
}

// ---------- 2. 休息中的弟子不出卡 ----------
{
  const s = makeState();
  s.trusteeRuns[0].phase = 'rest';
  const html = E.renderToStaticMarkup(E.React.createElement(E.ShipmentDock, {
    state: s, onNavigate: () => {}
  }));
  ok(!html.includes('dock-trustee'), 'phase = rest 时不出托管运单卡');
}

// ---------- 3. 运单页：托管分组 ----------
{
  const s = makeState();
  const html = E.renderToStaticMarkup(E.React.createElement(E.CourierPage, {
    state: s, onBack: () => {}
  }));
  ok(html.includes('托管运单'), '运单页出现「托管运单」分组标题');
  ok(html.includes('card-trustee'), '运单页托管卡使用独立底色类');
  ok(/青禾 · 运送回气丹/.test(html), '运单页托管卡第一行格式一致');
  ok(html.includes('托管 1 单'), '顶部徽标显示托管单数');
}

// ---------- 4. 灵仆页：岗位按钮 ----------
{
  const s = makeState();
  // 青禾已占运货、柳瓢已占采购，第三个岗位（开炉）空着 → 再让人进采购应被拒
  s.disciples.push({ id: 'D3', name: '玄真', affinity: 'earth', salary: 20, hired: true, rank: 3 });
  s.disciples.push({ id: 'D4', name: '无相', affinity: 'water', salary: 20, hired: true, rank: 3 });
  const html = E.renderToStaticMarkup(E.React.createElement(E.DisciplesPanel, {
    state: s, onToggleCourier: () => {}, onToggleCaravan: () => {}, onPromote: () => {},
    onDismiss: () => {}, onTrustee: () => {}, onPref: () => {}, onRecruit: () => {},
    onRefreshCandidates: () => {}, onBack: () => {}
  }));
  ok(html.includes('先把三个岗位填满'), '灵仆页文案改为「先把三个岗位填满」');
  ok(html.includes('还有空岗'), '被拒的岗位按钮 title 给出「还有空岗」原因');
  ok(html.includes('对口：'), '灵根行标出对口岗位');
  ok(html.includes('无对口岗位'), '无对口灵根显示「无对口岗位」');
  const d3 = html.match(/data-testid="trustee-btn-D3-purchase"[\s\S]{0,220}/)?.[0] ?? '';
  ok(/disabled/.test(d3), '空岗未填满时，同岗按钮为 disabled');
}

console.log('\n=== UI 渲染检查结束 ===');
