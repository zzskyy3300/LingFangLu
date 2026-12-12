import { useEffect, useRef, useState } from 'react';

/**
 * 舞台自适应缩放。
 * 舞台内部一律用逻辑像素（640×620）定位，外层按容器宽度算出一个 scale，
 * 由 transform: scale() 统一缩放——这样所有 px 位移/尺寸都不必改成百分比，
 * 动画也不会因为容器变化而错位。
 */
export function useAutoScale(baseW: number, baseH: number, fixed?: number) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(fixed ?? 1);

  useEffect(() => {
    if (fixed != null) {
      setScale(fixed);
      return;
    }
    const el = hostRef.current;
    if (!el) return;
    const apply = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(Math.min(w / baseW, 1.6));
    };
    apply();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', apply);
      return () => window.removeEventListener('resize', apply);
    }
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, [baseW, fixed]);

  return { hostRef, scale, height: baseH * scale };
}
