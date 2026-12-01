import { preloadBootAudio } from './audio';

/**
 * v2.23 CR-01：首屏资源预加载。
 * 只等待“进入游戏后立刻会看到/听到”的关键资源：
 *   - 启动图 bg_splash.webp、标题图 bg_title.webp
 *   - 3 段 BGM + 5 段 SFX（由 audio 模块内部处理）
 * 其余页面图片仍由 AssetImage 懒加载，不阻塞启动。
 *
 * 单个资源失败也按“已处理”计入；整体 8 秒兜底由 App 层负责，
 * 避免资源损坏时按钮永久不可点。
 */
const BOOT_IMAGE_NAMES = ['bg_splash.webp', 'bg_title.webp'];

function preloadImage(src: string): Promise<void> {
  return new Promise<void>(resolve => {
    const img = new Image();
    const finish = () => {
      img.onload = null;
      img.onerror = null;
      resolve();
    };
    img.onload = finish;
    img.onerror = finish;
    img.src = src;
  });
}

export function preloadBootAssets(): Promise<void> {
  const images = BOOT_IMAGE_NAMES.map(name =>
    preloadImage(`${import.meta.env.BASE_URL}assets/final/${name}`)
  );
  return Promise.all([...images, preloadBootAudio()]).then(() => undefined);
}
