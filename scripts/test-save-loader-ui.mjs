/**
 * v2.15 游戏内测试存档读取器 UI 验证（需先在 9223 端口启动 Electron）
 * 验证：IPC 桥 / 144 份存档 / 分页 / 点击载入 / localStorage 零改动
 */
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
    const id = ++nextId;
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const r = await send('Runtime.evaluate', {
    expression, awaitPromise: true, returnByValue: true
  });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.text);
  return r.result?.result?.value;
}
const wait = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
function ok(cond, label) {
  if (cond) { pass++; console.log(`  ✓ ${label}`); }
  else { fail++; console.log(`  ✗ ${label}`); }
}

const clickByText = text => evaluate(`
  (() => {
    const b = Array.from(document.querySelectorAll('button'))
      .find(x => x.textContent.trim() === ${JSON.stringify(text)});
    if (!b) return false;
    b.click(); return true;
  })()
`);

// 0) 进入游戏（若仍在启动页 / 标题页）
await evaluate(`document.querySelector('[data-testid="splash-enter"]')?.click()`);
await wait(150);
const titleLoad = await evaluate(`
  (() => { const b = Array.from(document.querySelectorAll('button'))
    .find(x => x.textContent.trim() === '读档' || x.textContent.includes('继续'));
    if (b && document.querySelector('.title-screen')) { b.click(); return true; } return false; })()
`);
void titleLoad;
await wait(150);
// 关掉上一次运行可能残留的调试面板，保证从干净状态开始
await evaluate(`
  (() => {
    const close = Array.from(document.querySelectorAll('.debug-panel button'))
      .find(b => b.textContent.trim() === '✕');
    if (close) close.click();
    return !!close;
  })()
`);
await wait(120);

// 1) IPC 桥与存档数量
ok((await evaluate(`typeof window.testSaves`)) === 'object', 'Electron 注入只读测试存档桥');
const list = await evaluate(`window.testSaves.list().then(r => ({ total: r.total, dir: r.dir, first: r.entries[0]?.name }))`);
ok(list.total === 144, `目录内 144 份测试存档（实际 ${list.total}）`);
ok(String(list.dir).includes('ending-saves'), `默认目录指向 ending-saves（${list.dir}）`);
ok(String(list.first || '').includes('第01_结局'), '首份存档带结局与月份标注');

// 2) 打开调试面板 → 测试存档页签 → 分页
const inGameEntry = await evaluate(`!!document.querySelector('[data-testid="debug-open"]')`);
if (inGameEntry) await evaluate(`document.querySelector('[data-testid="debug-open"]').click()`);
else await clickByText('调试面板');
await wait(120);
ok(await clickByText('测试存档'), '调试面板打开「测试存档」页签');
await wait(250);
ok((await evaluate(`document.querySelectorAll('.debug-save-row').length`)) === 10, '每页显示 10 份存档');
const pager = await evaluate(`document.querySelector('.debug-save-pager')?.textContent || ''`);
ok(/第\s*1\s*\/\s*15\s*页/.test(pager), `分页显示 1/15（${pager.trim()}）`);
const firstBefore = await evaluate(`document.querySelector('.debug-save-row .debug-save-sub')?.textContent || ''`);

// 3) 载入前快照 localStorage，点击载入
const storageBefore = await evaluate(`JSON.stringify(Object.entries(localStorage).sort())`);
ok(await evaluate(`
  (() => { const b = document.querySelector('.debug-save-row button');
    if (!b) return false; b.click(); return true; })()
`), '点击「载入」载入测试存档');
await wait(400);
ok(await evaluate(`!!document.querySelector('[data-testid="test-mode-banner"]')`), '显示测试模式横幅');
ok(await evaluate(`!document.querySelector('.debug-panel')`), '载入后调试面板自动关闭');
const storageAfter = await evaluate(`JSON.stringify(Object.entries(localStorage).sort())`);
ok(storageBefore === storageAfter, '载入与运行期间 localStorage 完全未改动');
const firstAfter = await evaluate(`document.querySelector('.debug-save-row .debug-save-sub')?.textContent || ''`);
ok(!firstAfter || firstAfter !== firstBefore, '游戏界面已切换到测试存档状态');

// 4) 再次打开面板翻页，验证无限存档翻页读取
const entry2 = await evaluate(`!!document.querySelector('[data-testid="debug-open"]')`);
if (entry2) await evaluate(`document.querySelector('[data-testid="debug-open"]').click()`);
else await clickByText('调试面板');
await wait(120);
await clickByText('测试存档');
await wait(250);
ok(await evaluate(`
  (() => { const b = Array.from(document.querySelectorAll('.debug-save-pager button'))
    .find(x => x.textContent.includes('下一页')); if (!b) return false; b.click(); return true; })()
`), '点击「下一页」');
await wait(180);
const pager2 = await evaluate(`document.querySelector('.debug-save-pager')?.textContent || ''`);
ok(/第\s*2\s*\/\s*15\s*页/.test(pager2), `翻页到 2/15（${pager2.trim()}）`);
const secondRow = await evaluate(`document.querySelector('.debug-save-row .debug-save-sub')?.textContent || ''`);
ok(secondRow !== firstBefore, '第二页显示不同月份存档');

console.log(`\n=== 测试存档读取器 UI 验证：${pass} PASS / ${fail} FAIL ===`);
ws.close();
if (fail) process.exit(1);
