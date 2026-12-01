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
