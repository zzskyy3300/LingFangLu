import { AssetImage } from './AssetImage';
import lore from '../data/lore.json';

interface Props {
  onBack: () => void;
}

/** v2.5 CR-11：世界观设定页（标题页与设置页共用） */
export function LorePage({ onBack }: Props) {
  return (
    <div className="title-screen lore-screen">
      <AssetImage name="bg_hearing.webp" className="bg" alt="" />
      <div className="content lore-content">
        <h2 style={{ color: 'var(--gold)', letterSpacing: 6 }}>{lore.title}</h2>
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
        <div style={{ textAlign: 'center', marginTop: 28 }}>
          <button onClick={onBack}>返回</button>
        </div>
      </div>
    </div>
  );
}
