import { useEffect } from 'react';
import { MODAL_ART, modalArtVar } from '../engine/newAssets';
import lore from '../data/lore.json';

interface Props {
  onClose: () => void;
}

/** v2.13：世界观弹窗，首页「背景故事」与设置「阅读《玄圃玉》设定」共用 */
/** v2.48 V48-04：改用全套 .modal[data-art] 皮 —— 顶部专属切片、回纹铜轴、圆形×、Esc 关闭 */
export function LoreModal({ onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="lore-modal-backdrop" data-testid="lore-modal" onClick={onClose}>
      <div className="modal info-modal lore-modal" data-art="1" data-kind="info"
        style={modalArtVar(MODAL_ART.lore) as React.CSSProperties}
        onClick={e => e.stopPropagation()}
        role="dialog" aria-modal="true" aria-label={lore.title}>
        <button className="info-modal-close" data-testid="lore-modal-close"
          onClick={onClose} aria-label="关闭" title="关闭">×</button>
        <h2>{lore.title}</h2>
        <p className="lore-motto">{lore.motto}</p>
        <div className="lore-intro">
          {lore.intro.map((p, i) => <p key={i}>{p}</p>)}
        </div>
        <div className="divider-line" />
        <h3>机制释义 · 七问</h3>
        <div className="lore-table">
          {lore.table.map((row, i) => (
            <div className="lore-row" key={i}>
              <div className="lore-q">问：{row.q}</div>
              <div className="lore-a">{row.a}</div>
            </div>
          ))}
        </div>
        <div className="actions"><button onClick={onClose}>关闭</button></div>
      </div>
    </div>
  );
}
