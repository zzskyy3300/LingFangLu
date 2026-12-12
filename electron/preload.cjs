const { contextBridge, ipcRenderer } = require('electron');

/** 只读测试存档桥：渲染进程无法直接访问 fs，也无法写 localStorage */
contextBridge.exposeInMainWorld('testSaves', {
  list: () => ipcRenderer.invoke('test-saves:list'),
  load: (file) => ipcRenderer.invoke('test-saves:load', file),
  pickDir: () => ipcRenderer.invoke('test-saves:pick-dir'),
  getDir: () => ipcRenderer.invoke('test-saves:get-dir')
});

/** v2.20 CR-08 / v2.22：设置页「退出游戏」桥（渲染进程先存档，主进程再 flush 后退出） */
contextBridge.exposeInMainWorld('desktopApp', {
  quit: () => ipcRenderer.invoke('app:quit'),
  saveAndQuit: () => ipcRenderer.invoke('app:save-and-quit')
});

/**
 * v2.38 V38-11~16：游戏存档桥。
 * 读写走 sendSync（保持 state.ts 同步函数签名），返回值即主进程 event.returnValue。
 * 浏览器预览（无 Electron）时此桥不存在，state.ts 回退 localStorage。
 */
contextBridge.exposeInMainWorld('gameSaves', {
  dir: () => ipcRenderer.sendSync('game-saves:dir'),
  openFolder: () => ipcRenderer.sendSync('game-saves:open-folder'),
  readSlot: (n) => ipcRenderer.sendSync('game-saves:read-slot', n),
  writeSlot: (n, text) => ipcRenderer.sendSync('game-saves:write-slot', n, text),
  readEnding: (n) => ipcRenderer.sendSync('game-saves:read-ending', n),
  writeEnding: (n, text) => ipcRenderer.sendSync('game-saves:write-ending', n, text),
  lastSlot: () => ipcRenderer.sendSync('game-saves:last-slot'),
  setLastSlot: (n) => ipcRenderer.sendSync('game-saves:set-last-slot', n),
  existsAny: () => ipcRenderer.sendSync('game-saves:exists-any'),
  migrate: (payload) => ipcRenderer.sendSync('game-saves:migrate', payload),
  // v2.44 V44-08：外部 sav 紧凑重编号
  compactSlots: () => ipcRenderer.sendSync('game-saves:compact-slots'),
  // v2.45 V44-13：目录扫描，返回实际存在的槽号
  listSlots: () => ipcRenderer.sendSync('game-saves:list-slots')
});
