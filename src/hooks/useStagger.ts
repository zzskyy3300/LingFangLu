import { useEffect, useRef, useState } from 'react';

/**
 * v2.27 CR-31：列表错峰入场。
 * 返回「当前已就绪的项数」，配合 CSS 的 .enter / .enter.in 使用：
 *   const ready = useStagger(rows.length);
 *   <div className={`card enter ${i < ready ? 'in' : ''}`}>
 * 上限 6 项，之后不再延迟 —— 长列表不该让人等动画。
 */
export function useStagger(count: number, step = 24): number {
  const [n, setN] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setN(count);
      return;
    }
    setN(0);
    const head = Math.min(count, 6);
    const timers = Array.from({ length: head }, (_, i) =>
      window.setTimeout(() => setN(i + 1), i * step));
    const rest = window.setTimeout(() => setN(count), head * step);
    return () => {
      timers.forEach(t => window.clearTimeout(t));
      window.clearTimeout(rest);
    };
  }, [count, step]);

  return n;
}

/**
 * v2.27 CR-31：数值滚动（资源、功绩等）。
 * 420ms 三次方缓出，reduced-motion 下直接给终值。
 */
export function useCountUp(target: number, ms = 420): number {
  const [v, setV] = useState(target);
  const fromRef = useRef(target);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      fromRef.current = target;
      setV(target);
      return;
    }
    const from = fromRef.current;
    if (from === target) { setV(target); return; }
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const val = Math.round(from + (target - from) * (1 - Math.pow(1 - k, 3)));
      setV(val);
      if (k < 1) raf = requestAnimationFrame(tick);
      else fromRef.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);

  return v;
}
