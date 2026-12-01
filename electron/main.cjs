const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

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
    // v2.28：默认「无边框满屏」且锁定 1920×1080 设计分辨率。
    // 不用 fullscreen:true——那会跟着显示器原生分辨率走（4K 屏上 CSS 视口变 2560+），
    // 破坏 1840 的栅格基准。F11 可临时切真全屏，Esc 退回 1920×1080。
    width: 1920,
    height: 1080,
    minWidth: 1920,
    minHeight: 1080,
    maxWidth: 1920,
    maxHeight: 1080,
    frame: false,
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

  // F11 临时切真全屏；Esc 退回 1920×1080 无边框窗。
  // 真全屏期间解除最大尺寸限制，否则部分平台不会放大到原生分辨率。
  const backToFixed = () => {
    win.setFullScreen(false);
    win.setMaximumSize(1920, 1080);
    win.setSize(1920, 1080);
    win.center();
  };
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      event.preventDefault();
      if (win.isFullScreen()) backToFixed();
      else { win.setMaximumSize(0, 0); win.setFullScreen(true); }
    } else if (input.key === 'Escape' && win.isFullScreen()) {
      event.preventDefault();
      backToFixed();
    }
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
