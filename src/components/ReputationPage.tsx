import type { GameState } from '../types/game';
import { PageBanner } from './PageBanner';
import { AssetImage } from './AssetImage';
import { reputationImageName } from '../engine/assetNames';

export function ReputationPage({ state, onBack }: { state: GameState; onBack: () => void }) {
  const board = state.reputationBoard ?? [];
  return (
    <section className="page">
      <h2>本地声望榜</h2>
      <PageBanner name="bg_reputation.webp" alt="声望榜" height={92} />
      <p className="muted">仅记录本地坊市声望，不联网、不写云。</p>
      <div className="card-list">
        {board.map((r, i) => (
          <div className={`reputation-row ${r.isPlayer ? 'is-player' : ''}`} key={`${r.name}_${i}`}>
            {/* v2.14 CR-09：每个势力前加该势力图片 */}
            <span className="reputation-name">
              <AssetImage name={reputationImageName(r.name)} className="reputation-icon" alt={r.name} />
              <span>{i + 1}. {r.name}</span>
            </span>
            <b>{r.value}</b>
          </div>
        ))}
        {board.length === 0 && <p className="muted">榜单尚未生成，进入玄圃玉后再来看看。</p>}
      </div>
      <button onClick={onBack}>返回玄圃玉</button>
    </section>
  );
}
