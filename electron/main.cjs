const { app, BrowserWindow, ipcMain, dialog, shell, screen } = require('electron');
const path = require('path');
const fs = require('fs');
// v2.38 V38-12：加解密纯函数抽到独立模块，selfcheck 可在 Node 中直接测往返/篡改
const { encrypt: encryptPayload, decrypt: decryptPayload,
  TYPE_SLOT, TYPE_ENDING, TYPE_INDEX } = require('./saveCrypto.cjs');

/* ===================================================================
   v2.38 V38-11~16：游戏存档（exe 同级 sav/ 下的 AES-256-GCM 加密文件）
   - 文件名定槽，不绑机器/账号/路径；复制即搬运
   - 同步 IPC（event.returnValue）保持渲染层调用签名不变
   =================================================================== */

let saveDirOverride = '';
function gameSaveDir() {
  if (saveDirOverride) return saveDirOverride;
  try {
    // 打包版：exe 同级 sav/；开发版（npm run electron）：项目根 sav/
    if (app.isPackaged) return path.join(path.dirname(app.getPath('exe')), 'sav');
    return path.join(process.cwd(), 'sav');
  } catch { return path.join(process.cwd(), 'sav'); }
}
function ensureSaveDir() {
  const d = gameSaveDir();
  try { fs.mkdirSync(d, { recursive: true }); } catch { /* 只读目录：保存时再报 */ }
  return d;
}
// v2.45 V44-13：≤99 补零、≥100 裸数字；跨月快照独立为 00_auto.sav（另一函数）
function slotFile(n) { const v = String(n); return `${Number(n) <= 99 ? v.padStart(2, '0') : v}.sav`; }
function autoFile() { return '00_auto.sav'; }
function endingFile(n) { const v = String(n); return `ending_${Number(n) <= 99 ? v.padStart(2, '0') : v}.sav`; }
const INDEX_FILE = '00_index.sav';

function safePath(name) {
  const root = path.resolve(ensureSaveDir());
  const full = path.resolve(root, String(name || ''));
  if (full !== root && !full.startsWith(root + path.sep)) throw new Error('存档路径越界');
  return full;
}
function atomicWrite(file, buf) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, buf);
  fs.renameSync(tmp, file); // 原子替换，失败保留旧文件
}
function readText(name) {
  try {
    const buf = fs.readFileSync(safePath(name));
    return { ok: true, text: decryptPayload(buf) };
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}
function writeText(name, text, type) {
  try {
    atomicWrite(safePath(name), encryptPayload(text, type));
    return { ok: true };
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}

// 同步 IPC：渲染层 sendSync 调用，结果放 event.returnValue
ipcMain.on('game-saves:dir', (e) => { e.returnValue = ensureSaveDir(); });
ipcMain.on('game-saves:open-folder', (e) => {
  const d = ensureSaveDir();
  try { shell.openPath(d); } catch { /* 忽略 */ }
  e.returnValue = { ok: true, dir: d };
});
ipcMain.on('game-saves:read-slot', (e, n) => {
  // v2.50 预览版 P-V18：跨月快照用 0 标识，手动槽仍从 1 起
  const slot = Math.max(0, Math.floor(Number(n) || 0));
  e.returnValue = readText(slot === 0 ? autoFile() : slotFile(slot));
});
ipcMain.on('game-saves:write-slot', (e, n, text) => {
  // v2.50 预览版 P-V18：跨月快照用 0 标识，手动槽仍从 1 起
  const slot = Math.max(0, Math.floor(Number(n) || 0));
  e.returnValue = writeText(slot === 0 ? autoFile() : slotFile(slot), String(text), TYPE_SLOT);
});
ipcMain.on('game-saves:read-ending', (e, n) => {
  // v2.50 预览版 P-V18：结局快照仍从 1 起，与跨月快照无关
  const slot = Math.max(1, Math.floor(Number(n) || 1));
  e.returnValue = readText(endingFile(slot));
});
ipcMain.on('game-saves:write-ending', (e, n, text) => {
  // v2.50 预览版 P-V18：结局快照仍从 1 起，与跨月快照无关
  const slot = Math.max(1, Math.floor(Number(n) || 1));
  e.returnValue = writeText(endingFile(slot), String(text), TYPE_ENDING);
});
ipcMain.on('game-saves:last-slot', (e) => {
  const r = readText(INDEX_FILE);
  e.returnValue = r.ok ? { ok: true, slot: Number(JSON.parse(r.text).lastSlot) || 1 } : { ok: false, slot: 1 };
});
ipcMain.on('game-saves:set-last-slot', (e, n) => {
  // v2.45 V44-13：槽位数量不限（槽 6 仍特判映射自动槽文件）
  const slot = Math.max(1, Math.floor(Number(n) || 1));
  e.returnValue = writeText(INDEX_FILE, JSON.stringify({ lastSlot: slot }), TYPE_INDEX);
});
ipcMain.on('game-saves:exists-any', (e) => {
  try {
    const d = ensureSaveDir();
    const any = fs.readdirSync(d).some(f => /^(\d+|00_auto|06_auto|00_index)\.sav$/.test(f) || /^ending_\d+\.sav$/.test(f));
    e.returnValue = any;
  } catch { e.returnValue = false; }
});
ipcMain.on('game-saves:migrate', (e, payload) => {
  // 旧 IPC 保留以兼容外部脚本；v2.50 预览版渲染层已不再触发，不会回迁浏览器旧档
  // payload: { slots: {n: text|null}, endings: {n: text|null}, lastSlot: n }
  try {
    ensureSaveDir();
    let written = 0;
    for (let n = 1; n <= 6; n++) {
      const text = payload && payload.slots && payload.slots[n];
      if (!text) continue;
      const name = n === 6 ? autoFile() : slotFile(n);
      if (fs.existsSync(safePath(name))) continue; // 不覆盖已有
      atomicWrite(safePath(name), encryptPayload(String(text), TYPE_SLOT));
      written++;
    }
    for (let n = 1; n <= 6; n++) {
      const text = payload && payload.endings && payload.endings[n];
      if (!text) continue;
      const name = endingFile(n);
      if (fs.existsSync(safePath(name))) continue;
      atomicWrite(safePath(name), encryptPayload(String(text), TYPE_ENDING));
      written++;
    }
    if (!fs.existsSync(safePath(INDEX_FILE))) {
      atomicWrite(safePath(INDEX_FILE), encryptPayload(JSON.stringify({ lastSlot: payload?.lastSlot || 1 }), TYPE_INDEX));
    }
    e.returnValue = { ok: true, written };
  } catch (err) { e.returnValue = { ok: false, error: String(err && err.message || err) }; }
});

// v2.44 V44-08：外部复制进来的手动槽文件（NN.sav）紧凑重编号。
// v2.50 预览版 P-V18：跨月快照独立成 00_auto.sav，手动编号连续 1,2,3…，不再跳过任何槽号。
// 有档文件按编号升序依次重排到目标槽；先写新文件、成功后删旧文件，保证原子不丢档。
ipcMain.on('game-saves:compact-slots', (e) => {
  const AUTO_SLOT = 0, MAX_FILE_SLOT = 100000;
  const moved = [];
  try {
    const d = ensureSaveDir();
    const manual = fs.readdirSync(d)
      .map(f => /^(\d+)\.sav$/.exec(f))
      .filter(m => m && Number(m[1]) >= 1 && Number(m[1]) <= MAX_FILE_SLOT && Number(m[1]) !== AUTO_SLOT)
      .map(m => ({ n: Number(m[1]), file: m[0] }))
      .filter(o => {
        // 空槽文件（解密失败/无 month）视为可丢弃，不占目标编号
        try {
          const parsed = JSON.parse(decryptPayload(fs.readFileSync(path.join(d, o.file))));
          return typeof parsed.month === 'number' && !!parsed.resources;
        } catch { return false; }
      })
      .sort((a, b) => a.n - b.n);
    // 目标编号序列：手动槽连续排列，自动槽不占编号
    const targets = [];
    for (let t = 1; t <= manual.length; t++) targets.push(t);
    for (let i = 0; i < manual.length; i++) {
      const { n, file } = manual[i];
      const to = targets[i];
      if (n === to) continue;
      const src = path.join(d, file);
      // 解密 → 改 saveSlot → 重新加密写回目标文件
      const text = decryptPayload(fs.readFileSync(src));
      let payload;
      try { payload = JSON.parse(text); } catch { payload = {}; }
      payload.saveSlot = to;
      const dest = path.join(d, slotFile(to));
      atomicWrite(dest, encryptPayload(JSON.stringify(payload), TYPE_SLOT));
      fs.unlinkSync(src);
      moved.push({ from: n, to });
    }
    e.returnValue = { ok: true, moved, maxSlot: targets[targets.length - 1] || 0 };
  } catch (err) {
    e.returnValue = { ok: false, moved, error: String(err && err.message || err) };
  }
});

// v2.45 V44-13：目录扫描，返回实际存在的手动槽号 / 结局槽号（数值升序）。
// 槽位取消上限后不能再 for n=1..上限 逐号 sendSync，否则会无限阻塞主进程。
ipcMain.on('game-saves:list-slots', (e) => {
  try {
    const d = ensureSaveDir();
    const slots = [], endings = [];
    const MAX_FILE_SLOT = 100000;
    for (const f of fs.readdirSync(d)) {
      let m = /^(\d+)\.sav$/.exec(f);
      if (m) {
        const n = Number(m[1]);
        if (n >= 1 && n <= MAX_FILE_SLOT) slots.push(n);
        continue;
      }
      m = /^ending_(\d+)\.sav$/.exec(f);
      if (m) {
        const n = Number(m[1]);
        if (n >= 1 && n <= MAX_FILE_SLOT) endings.push(n);
      }
    }
    slots.sort((a, b) => a - b);
    endings.sort((a, b) => a - b);
    e.returnValue = { ok: true, slots, endings };
  } catch {
    e.returnValue = { ok: false, slots: [], endings: [] };
  }
});

let version = '2.14';
try { version = require('./version.json').version; }
catch { version = require('../version.json').version; }

/** 测试存档默认目录：优先随包内置，其次源码目录 */
function defaultSaveDir() {
  const candidates = [
    path.join(__dirname, 'tests', 'ending-saves'),
    path.join(__dirname, '..', 'tests', 'ending-saves'),
    path.join(process.cwd(), 'tests', 'ending-saves')
  ];
  return candidates.find(p => {
    try { return fs.statSync(p).isDirectory(); } catch { return false; }
  }) || candidates[0];
}

let customSaveDir = '';
function currentSaveDir() { return customSaveDir || defaultSaveDir(); }

function collectJson(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectJson(full, out);
    else if (entry.name.toLowerCase().endsWith('.json') && entry.name !== 'manifest.json') out.push(full);
  }
}

function readMeta(file) {
  try {
    const json = JSON.parse(fs.readFileSync(file, 'utf-8'));
    return json && json._meta && typeof json._meta === 'object' ? json._meta : {};
  } catch { return {}; }
}

ipcMain.handle('test-saves:list', async () => {
  const dir = currentSaveDir();
  const files = [];
  if (fs.existsSync(dir)) collectJson(dir, files);
  files.sort((a, b) => a.localeCompare(b, 'zh-CN'));
  const entries = files.map(full => ({
    id: path.relative(dir, full).split(path.sep).join('/'),
    name: path.basename(full),
    meta: readMeta(full)
  }));
  return { dir, total: entries.length, entries };
});

ipcMain.handle('test-saves:load', async (_event, file) => {
  const dir = currentSaveDir();
  const target = path.resolve(dir, String(file || ''));
  const root = path.resolve(dir);
  if (target !== root && !target.startsWith(root + path.sep)) throw new Error('存档路径不在测试目录内');
  const json = JSON.parse(fs.readFileSync(target, 'utf-8'));
  const state = json && json.state ? json.state : json;
  if (!state || typeof state.month !== 'number' || !state.resources) throw new Error('存档格式不正确');
  return { state, meta: json._meta || {} };
});

ipcMain.handle('test-saves:pick-dir', async () => {
  const res = await dialog.showOpenDialog({
    title: '选择测试存档目录',
    properties: ['openDirectory']
  });
  if (res.canceled || !res.filePaths[0]) return null;
  customSaveDir = res.filePaths[0];
  return customSaveDir;
});

ipcMain.handle('test-saves:get-dir', async () => currentSaveDir());

/** v2.22：把渲染进程刚写入的 localStorage 同步刷到磁盘，避免 app.quit 抢在落盘前 */
function flushSaveStorage(sender) {
  try {
    if (sender && sender.session && typeof sender.session.flushStorageData === 'function') {
      sender.session.flushStorageData();
      return;
    }
  } catch { /* 静默 */ }
  try {
    for (const win of BrowserWindow.getAllWindows()) {
      if (!win.webContents.isDestroyed() && typeof win.webContents.session.flushStorageData === 'function') {
        win.webContents.session.flushStorageData();
      }
    }
  } catch { /* 静默 */ }
}

/** v2.20 CR-08 / v2.22：设置页「退出游戏」——先 flush 存档，再退出 */
ipcMain.handle('app:quit', async (event) => {
  flushSaveStorage(event.sender);
  app.quit();
});

/** v2.22：渲染进程已经 saveGame，主进程仅负责落盘刷写并退出 */
ipcMain.handle('app:save-and-quit', async (event) => {
  flushSaveStorage(event.sender);
  app.quit();
});

function createWindow() {
  const win = new BrowserWindow({
    // v2.44 13:46 用户定案：启动即真全屏（跟随显示器原生分辨率）。
    // v2.44 13:55：加自动缩放——界面固定像素布局，全屏后按显示器宽度/1920
    // 设 webContents zoomFactor，使任意分辨率下 CSS 视口逻辑宽恒为 1920，观感一致。
    // F11 切换全屏/窗口模式；Esc 不切换（13:55 用户定案）。
    // v2.44 14:37 修复：最小尺寸原为 1920×1080，在 1680×1050 屏上把窗口顶在 1920×1080，
    // 全屏也不缩、getContentSize() 恒返回 1920，导致 zoomFactor 恒为 1.0（缩放失效且右侧被裁）。
    width: 1920,
    height: 1080,
    minWidth: 1024,
    minHeight: 720,
    frame: false,
    fullscreen: true,
    resizable: false,
    center: true,
    title: `散修灵坊录 · 流程验证版 v${version}`,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs'),
      spellcheck: false
    }
  });

  // v2.44 13:55：按屏幕/内容区宽度自动缩放，CSS 视口逻辑宽锁定 1920 基准。
  // 全屏 4K（3840）→ zoom 2.0，内容仍按 1920 逻辑渲染；小屏（1680）→ zoom 0.875，不溢出不裁切。
  // v2.44 14:37 修复：全屏时改信显示器原生宽度——窗口尺寸可能被最小尺寸/系统约束污染，
  // 直接读 getContentSize() 会拿到 1920，算出 factor=1.0（等于不缩放）。
  const BASE_W = 1920;
  const applyZoom = () => {
    try {
      const w = win.isFullScreen()
        ? (screen.getDisplayMatching(win.getBounds()).size.width || BASE_W)
        : (win.getContentSize()[0] || BASE_W);
      const factor = Math.max(0.5, Math.min(3, w / BASE_W));
      if (Math.abs(win.webContents.getZoomFactor() - factor) > 0.001) {
        win.webContents.setZoomFactor(factor);
      }
    } catch { /* 缩放失败不影响游戏 */ }
  };
  // resizable:false 下全屏切换不一定发 resize，必须多挂几个时机
  win.on('resize', applyZoom);
  win.on('enter-full-screen', applyZoom);
  win.on('leave-full-screen', applyZoom);
  win.on('maximize', applyZoom);
  win.on('unmaximize', applyZoom);
  win.webContents.on('dom-ready', applyZoom);
  win.webContents.on('did-finish-load', applyZoom);
  const onMetrics = () => applyZoom();
  screen.on('display-metrics-changed', onMetrics);
  win.on('closed', () => screen.removeListener('display-metrics-changed', onMetrics));

  // F11 切换真全屏 / 1920×1080 无边框窗口；Esc 不参与切换。
  // 切全屏时解除最大尺寸限制，否则部分平台不会放大到原生分辨率。
  // v2.44 14:37：窗口模式同样 clamp 到显示器工作区，小屏上不再超出屏幕。
  const backToFixed = () => {
    const wa = screen.getDisplayMatching(win.getBounds()).workAreaSize;
    const w = Math.min(1920, wa.width);
    const h = Math.min(1080, wa.height);
    win.setFullScreen(false);
    win.setMaximumSize(0, 0);
    win.setSize(w, h);
    win.center();
    applyZoom();
  };
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      event.preventDefault();
      if (win.isFullScreen()) backToFixed();
      else { win.setMaximumSize(0, 0); win.setFullScreen(true); applyZoom(); }
    }
    // v2.44 13:55：Esc 不再具有切换全屏/窗口的功能
  });

  const htmlCandidates = [
    path.join(__dirname, 'dist', 'index.html'),
    path.join(__dirname, '..', 'dist', 'index.html')
  ];
  win.loadFile(htmlCandidates.find(p => fs.existsSync(p)) || htmlCandidates[0]);
  win.setMenu(null);
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

/** v2.22：任何退出路径（含窗口关闭）都再刷一次存档，防止最后一步写盘丢失 */
app.on('before-quit', () => {
  flushSaveStorage();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
