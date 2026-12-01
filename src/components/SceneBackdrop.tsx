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
export function SceneBackdrop({ page, dim }: { page: string; dim?: number }) {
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

  // v2.29 CR-49：灵坊全景（山坳主殿 + 药圃 + 溪流）整体比室内账房亮，
  // 压暗度从默认 .46 提到 .54 才不抢纸面文字；构图偏左，让右侧云海留白给主区。
  const isPano = page === 'lingfang';
  const effDim = dim ?? (isPano ? '0.54' : 'var(--scene-dim-default)');

  return (
    <div
      className="scene-layer"
      aria-hidden="true"
      data-testid="scene-layer"
      data-scene={page}
      style={{ '--scene-dim': effDim } as React.CSSProperties}
    >
      {/* v2.28：换场景时镜头从略远处推近；key 让动画每次换页都重播 */}
      <div className="scene-frame" key={page} data-pano={isPano ? '1' : '0'}>
        <AssetImage name={sceneImageName(page)} alt="" className="scene-img" />
      </div>
      <div className="scene-vignette" />
    </div>
  );
}
