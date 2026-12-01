import type { GameState } from '../types/game';
import { PRODUCTS, EFFECT_NAMES_ALL, QUALITY_ALL } from '../engine/codexView';
import { effectName, qualityName, ODD_RECIPES, RECIPES, getHeat } from '../engine/data';
import { PageBanner } from './PageBanner';
import { AssetImage } from './AssetImage';
import { ProductIcon } from './ProductIcon';

interface Props {
  state: GameState;
  onBack: () => void;
}

export function CodexPage({ state, onBack }: Props) {
  const has = (id: string) => state.codex.includes(id);
  return (
    <div className="panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>丹方录 · 已发现 {state.codex.length} 项</h2>
        <span style={{ flex: 1 }} />
        <button className="ghost small" onClick={onBack}>← 返回玄圃玉</button>
      </div>
      <PageBanner name="bg_codex.webp" alt="丹方录" height={92} />
      <p className="muted">首次炼成丹药、特性或绝品时自动记入丹方录，并给予一次性奖励。未发现的条目显示为「？」。</p>

      <h3 style={{ marginTop: 12 }}>丹药</h3>
      <div className="grid-3">
        {PRODUCTS.map(p => {
          const found = has(`P_${p.id}`);
          return (
            <div className={`card ${found ? '' : 'muted'}`} key={p.id}>
              <div className="codex-card-head">
                {found && <ProductIcon productId={p.id} size={42} showFrame={false} />}
                <div className="title" style={{ margin: 0 }}>{found ? p.name : '？'}</div>
              </div>
              <div className="meta">
                {found
                  ? `已收录 · 推荐${getHeat(RECIPES.find(r => r.productId === p.id)?.heat ?? 'medium').name}`
                  : '尚未炼成'}
              </div>
            </div>
          );
        })}
      </div>

      <h3 style={{ marginTop: 12 }}>特性</h3>
      <div className="grid-3">
        {EFFECT_NAMES_ALL.map(e => {
          const found = has(`E_${e.id}`);
          return (
            <div className={`card ${found ? '' : 'muted'}`} key={e.id}>
              <div className="codex-card-head">
                {found && <AssetImage name={`effect_${e.id}.png`} className="codex-icon" alt={e.name} />}
                <div className="title" style={{ margin: 0 }}>{found ? e.name : '？'}</div>
              </div>
              <div className="meta">{found ? effectName(e.id) : '尚未发现'}</div>
            </div>
          );
        })}
      </div>

      <h3 style={{ marginTop: 12 }}>品质</h3>
      <div className="grid-3">
        {QUALITY_ALL.map(q => {
          const found = has(`Q_${q}`);
          return (
            <div className={`card ${found ? '' : 'muted'}`} key={q}>
              <div className="codex-card-head">
                {found && <AssetImage name={`quality_${q}.png`} className="codex-icon" alt={qualityName(q)} />}
                <div className="title" style={{ margin: 0 }}>{found ? qualityName(q) : '？'}</div>
              </div>
              <div className="meta">{found ? '已达成' : '尚未炼出'}</div>
            </div>
          );
        })}
      </div>

      <h3 style={{ marginTop: 12 }}>奇方（8）</h3>
      <div className="grid-3">
        {ODD_RECIPES.map((o, i) => {
          const found = has(`O_${o.id}`);
          return (
            <div className={`card ${found ? '' : 'muted'}`} key={o.id}>
              <div className="codex-card-head">
                {found && <AssetImage name={`odd_p${String(i + 1).padStart(2, '0')}.png`}
                  className="odd-pill-img" alt={o.name} />}
                <div className="title" style={{ margin: 0 }}>{found ? o.name : '？'}</div>
              </div>
              <div className="meta">{found ? o.sideText : o.unlockHint}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
