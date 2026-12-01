import type { GameState } from '../types/game';
import { factionName, evidenceName } from '../engine/data';
import { PageBanner } from './PageBanner';

interface Props {
  state: GameState;
  onBack: () => void;
}

const FACTION_IDS = ['tianTiao', 'magic', 'alliance', 'officials', 'sect'] as const;
export function KarmaLedger({ state, onBack }: Props) {
  return (
    <div className="panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>因果卷 · 五方势力</h2>
        <span style={{ flex: 1 }} />
        <button className="ghost small" onClick={onBack}>← 返回玄圃玉</button>
      </div>
      <PageBanner name="bg_karma.webp" alt="因果卷" height={92} />
      <div className="grid-2">
        <div>
          {FACTION_IDS.map(k => {
            const v = state.factions[k];
            const warn = (k === 'tianTiao' && v >= 70) || (k === 'magic' && v >= 70) || (k === 'alliance' && v >= 70) || (k === 'sect' && v <= 20);
            return (
              <div className="ledger-row" key={k}>
                <span style={{ width: 100 }}>{factionName(k)}</span>
                <div className={`faction-bar ${warn ? 'warn' : ''}`}>
                  <i style={{ width: `${v}%` }} />
                </div>
                <b style={{ width: 34, textAlign: 'right' }}>{v}</b>
              </div>
            );
          })}
          <div className="ledger-row">
            <span style={{ width: 100 }}>业障</span>
            <div className={`faction-bar ${state.resources.karma >= 70 ? 'warn' : ''}`}>
              <i style={{ width: `${Math.min(100, state.resources.karma)}%` }} />
            </div>
            <b style={{ width: 34, textAlign: 'right' }}>{state.resources.karma}</b>
          </div>
          <div className="ledger-row">
            <span style={{ width: 100 }}>功德</span>
            <div className="faction-bar">
              <i style={{ width: `${Math.min(100, state.resources.merit)}%`, background: 'var(--gold)' }} />
            </div>
            <b style={{ width: 34, textAlign: 'right' }}>{state.resources.merit}</b>
          </div>
          <p className="muted" style={{ marginTop: 12 }}>
            势力交情（长期，不清零）阈值会触发效果：天衡司≥70 稽查、魔门≥70 快渠加成、散修盟≥70 证人、
            宗门≤20 停任务、业障≥70 心魔、功德≥70 稽查减半。
          </p>
        </div>
        <div>
          <h3>证据</h3>
          {['E01', 'E02', 'E03'].map(id => {
            const owned = state.evidence.includes(id);
            return (
              <div className="ledger-row" key={id}>
                <span style={{ flex: 1, color: owned ? 'var(--teal-dark)' : 'var(--ink-soft)' }}>
                  {evidenceName(id)}
                </span>
                <span className={`tag ${owned ? 'q2' : ''}`}>{owned ? '已获得' : '未获得'}</span>
              </div>
            );
          })}
          <div className="divider-line" />
          <h3>当前身份</h3>
          <div className="meta" style={{ lineHeight: 2 }}>
            坊市身份：<b>{state.marketRank}</b>（建市结局需 ≥4）<br />
            宗门编制：<b>{state.sectRank}</b>（飞升结局需 ≥4）<br />
            声望：<b>{state.reputation}</b><br />
            累计功绩：<b>{state.meritPoints.toFixed(1)}</b>
          </div>
        </div>
      </div>
    </div>
  );
}
