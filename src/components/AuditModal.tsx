import type { GameState } from '../types/game';
import type { AuditResult } from '../engine/economy';
import { monthLabel, getStage } from '../engine/data';

interface Props {
  state: GameState;
  result: AuditResult;
  onClose: () => void;
}

export function AuditModal({ state, result, onClose }: Props) {
  const auditMonth = state.month - 1;
  const stageDef = getStage(state.stage);
  return (
    <div className="modal-backdrop">
      <div className="modal wide">
        <h2>{monthLabel(auditMonth)} · 月末账期</h2>
        <div style={{ textAlign: 'center' }}>
          <div className="score-badge">{result.score}</div>
          <div style={{ color: 'var(--gold)', fontSize: 18 }}>{result.rating}</div>
        </div>
        <div className="divider-line" />

        <h3>考评分明细</h3>
        <div className="result-lines">
          {result.details.map((d, i) => <div key={i}>· {d}</div>)}
        </div>

        <h3 style={{ marginTop: 14 }}>本月流水</h3>
        <div className="result-lines">
          {result.ledger && result.ledger.length
            ? result.ledger.filter(l => /香火|因果|业障|功德|债务|救急|寄放|月费|罚没|评级/.test(l))
              .slice(-14).map((l, i) => <div key={i}>· {l}</div>)
            : <div>本月无明显流水。</div>}
        </div>

        <h3 style={{ marginTop: 14 }}>本月纪事</h3>
        <div className="result-lines">
          {result.chronicle && result.chronicle.length
            ? result.chronicle.map((e, i) => (
              <div key={i}>· 第{e.day}天　{e.title}　【{e.choice}】　{e.result}</div>
            ))
            : <div>本月平静，无大事发生。</div>}
        </div>

        <div className="divider-line" />
        <div className="meta">
          证据 {state.evidence.length}/3 · 坊市身份 {state.marketRank} · 宗门编制 {state.sectRank}
          · 当前第{state.stage}幕「{stageDef.name}」
        </div>
        <div className="actions">
          <button onClick={onClose}>继续{monthLabel(state.month)}</button>
        </div>
        <p className="muted" style={{ marginBottom: 0 }}>结算后自动存档。账期已推进至 {monthLabel(state.month)}。</p>
      </div>
    </div>
  );
}
