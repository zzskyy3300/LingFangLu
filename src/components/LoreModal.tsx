import { AssetImage } from './AssetImage';
import lore from '../data/lore.json';

interface Props {
  onClose: () => void;
}

/** v2.13：世界观弹窗，首页「背景故事」与设置「阅读《玄圃玉》设定」共用 */
export function LoreModal({ onClose }: Props) {
  return (
    <div className="lore-modal-backdrop" data-testid="lore-modal" onClick={onClose}>
      <div className="lore-modal" onClick={e => e.stopPropagation()}>
        <button className="ghost small lore-modal-close" data-testid="lore-modal-close"
          onClick={onClose} aria-label="关闭">×</button>
        <AssetImage name="bg_hearing.webp" alt=""
          style={{ width: '100%', height: 96, objectFit: 'cover', borderRadius: 3, marginBottom: 14 }} />
        <h2 style={{ color: 'var(--gold)', letterSpacing: 6, margin: '0 0 8px' }}>{lore.title}</h2>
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
        <div style={{ textAlign: 'center', marginTop: 20 }}>
          <button onClick={onClose}>关闭</button>
        </div>
      </div>
    </div>
  );
}
