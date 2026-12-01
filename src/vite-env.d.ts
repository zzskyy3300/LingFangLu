/// <reference types="vite/client" />

declare const __APP_VERSION__: string;

interface Window {
  /** v2.20 CR-08 / v2.22：Electron preload 暴露的退出桥；浏览器环境下为空 */
  desktopApp?: {
    quit(): Promise<void>;
    /** v2.22：先由渲染进程落盘，再由主进程 flush 后退出 */
    saveAndQuit(): Promise<void>;
  };
}
