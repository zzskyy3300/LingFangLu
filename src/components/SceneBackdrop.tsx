import { useEffect } from 'react';
import { AssetImage } from './AssetImage';
import { hasScene, sceneImageName } from '../engine/assetNames';
import { usePref } from '../utils/prefs';

/**
 * v2.27 CR-29：全屏场景底图（L0 层）。
 * 挂在 .app-shell 之外，position:fixed + z-index:-1，
 * 靠 .app-shell 的半透明纸面透出来形成纵深。
 *
 * page 传入的是「场景键」而非页面键（hub → account_room），由 App 推导。
 */
export function SceneBackdrop({ page, dim = 0.34 }: { page: string; dim?: number }) {
  const parallaxOn = usePref('sanxiu_motion');

  // 视差：位移上限 24px，配合 .scene-img 的 scale(1.06) 不会露出白边
  useEffect(() => {
    const root = document.documentElement;
    if (!parallaxOn) {
      root.style.removeProperty('--scene-shift');
      return;
    }
    if (window.innerWidth < 1100) return;
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        const y = Math.min(24, window.scrollY * 0.1);
        root.style.setProperty('--scene-shift', `${y}px`);
        raf = 0;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [parallaxOn]);

  if (!hasScene(page)) return null;

  return (
    <div
      className="scene-layer"
      aria-hidden="true"
      data-testid="scene-layer"
      data-scene={page}
      style={{ '--scene-dim': String(dim) } as React.CSSProperties}
    >
      <AssetImage name={sceneImageName(page)} alt="" className="scene-img" />
      <div className="scene-vignette" />
    </div>
  );
}
