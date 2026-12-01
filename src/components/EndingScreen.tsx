import type { GameState } from '../types/game';
import { getEnding, monthLabel } from '../engine/data';
import { AssetImage } from './AssetImage';

interface Props {
  state: GameState;
  onRestart: () => void;
  onFreeRoam: () => void;
}

export function EndingScreen({ state, onRestart, onFreeRoam }: Props) {
  const def = getEnding(state.ending ?? 'fallback');
  const isFallback = state.ending === 'fallback';

  return (
    <div className="title-screen">
      <AssetImage name="bg_ending.webp" className="bg" alt="" />
      <div className="content prologue-text">
        <h2 style={{ textAlign: 'center', color: isFallback ? 'var(--ink-soft)' : 'var(--gold)', letterSpacing: 8 }}>
          {def?.name ?? '残账未清'}
        </h2>
        {isFallback && (
          <p className="muted" style={{ textAlign: 'center' }}>（失败收尾态 · 不计入四结局）</p>
        )}
        <p style={{ textAlign: 'center' }}>{def?.text}</p>
        <div className="divider-line" />
        <div className="meta" style={{ lineHeight: 2, textAlign: 'center' }}>
          最终月份 {monthLabel(state.month)} · 功德 {state.resources.merit} · 业障 {state.resources.karma}<br />
          坊市身份 {state.marketRank} · 宗门编制 {state.sectRank} · 证据 {state.evidence.length}/3<br />
          累计功绩 {state.meritPoints.toFixed(1)} · 声望 {state.reputation}
        </div>
        <div className="actions" style={{ justifyContent: 'center', marginTop: 28 }}>
          <button data-testid="free-roam" onClick={onFreeRoam} style={{ fontSize: 16, padding: '10px 28px' }}>自由经营模式</button>
          <button className="ghost" onClick={onRestart}>再走一遍</button>
        </div>
        <p className="muted" style={{ textAlign: 'center', fontSize: 12 }}>
          自由经营保留当前月数、资源、灵仆与运单，可随时再申请听证改写结局。
        </p>
      </div>
    </div>
  );
}
