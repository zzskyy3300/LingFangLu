import { usePref } from '../utils/prefs';

/**
 * v2.27 CR-29：宣纸纹理层（L2 层）。
 * 作为绝对定位子元素插进 .app-shell —— 用 multiply 混色压在内容之上，
 * 视觉上等于「纸纹覆在字上」，而不是「在内容后面垫一张纸」。
 * 4K 屏上纹理可能产生摩尔纹，设置里可关。
 */
export function PaperPanel() {
  const on = usePref('sanxiu_paper');
  return <div className={`paper-tex ${on ? '' : 'off'}`} aria-hidden="true" data-testid="paper-tex" />;
}
