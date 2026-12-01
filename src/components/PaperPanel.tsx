import { usePref } from '../utils/prefs';
import { assetUrl } from '../engine/newAssets';

/**
 * v2.27 CR-29：宣纸纹理层（L2 层）。
 * 作为绝对定位子元素插进 .app-shell —— 用 multiply 混色压在内容之上，
 * 视觉上等于「纸纹覆在字上」，而不是「在内容后面垫一张纸」。
 * 4K 屏上纹理可能产生摩尔纹，设置里可关。
 *
 * v2.29 CR-48：接入真宣纸纹 tile_paper.png。
 *
 * 【实现约束】Electron 的 file:// 下 CSS 绝对路径图片会失效，所以真图不能写在 CSS 里；
 * 而 CSS 里的相对 url() 是相对「样式表地址」解析的（dist/assets/index.css → 多一层 assets），
 * 只有 inline style 的 url() 才相对「文档地址」解析。
 * 因此真图必须写在 inline style 里，且必须独立成层——不能通过 var() 塞进 CSS 规则的
 * background-image 列表（var() 展开后的 url() 仍按样式表解析）。
 */
export function PaperPanel() {
  const on = usePref('sanxiu_paper');
  return (
    <>
      {/* 真纸纹层：只乘在纸面上（在内容之下），给底色真实的纤维感 */}
      <div
        className={`paper-tile ${on ? '' : 'off'}`}
        aria-hidden="true"
        data-testid="paper-tile"
        style={{ backgroundImage: `url(${assetUrl('tile_paper.png')})` }}
      />
      {/* 程序化纹理层：仍压在内容之上，保持 v2.27「纸纹覆字」的质感 */}
      <div
        className={`paper-tex ${on ? '' : 'off'}`}
        aria-hidden="true"
        data-testid="paper-tex"
      />
    </>
  );
}
