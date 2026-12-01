import { useState } from 'react';
import type { GameState } from '../types/game';
import type { AuditResult } from '../engine/economy';
import { monthLabel, getStage, ASSISTANT } from '../engine/data';
import { MODAL_ART, modalArtVar } from '../engine/newAssets';
import { useAnim } from '../utils/prefs';

interface Props {
  state: GameState;
  result: AuditResult;
  onClose: () => void;
}

export function AuditModal({ state, result, onClose }: Props) {
  const auditMonth = state.month - 1;
  const stageDef = getStage(state.stage);
  // v2.32 V32-19/20：四区场景 + 阿墨总结 + 明细折叠（原文保留，不删）
  const animOn = useAnim();
  const [skipped, setSkipped] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const showScene = animOn && !skipped;

  // 四区飘字全部取现有状态，不另算收益
  const brewing = (state.alchemyLog ?? []).filter(e => e.month === auditMonth).length;
  const planting = (state.garden ?? []).filter(p => p.herbId).length;
  const inTransit = (state.shipments ?? []).filter(s => !s.failed).length;
  const scenes = [
    { icon: '🌾', label: '灵田', text: `${planting} 块在种` },
    { icon: '🔥', label: '丹炉', text: `炼 ${brewing} 炉` },
    { icon: '📦', label: '货架', text: `在途 ${inTransit} 批` },
    { icon: '🧮', label: '账房', text: `评分 ${result.score}` },
  ];

  return (
    <div className="modal-backdrop">
      <div className="modal wide" data-art="1" data-kind="confirm"
        style={modalArtVar(MODAL_ART.audit) as React.CSSProperties}>
        <h2>{monthLabel(auditMonth)} · 月末账期</h2>
        {/* v2.32 V32-19：坊内四区场景依次跳动（约 2~3 秒） */}
        {showScene && (
          <div className="audit-scenes" data-testid="audit-scenes">
            {scenes.map((sc, i) => (
              <div key={sc.label} className="audit-scene"
                style={{ ['--d' as string]: `${i * 0.5}s` } as React.CSSProperties}>
                {sc.icon}
                <span className="audit-scene-text">{sc.label} {sc.text}</span>
              </div>
            ))}
          </div>
        )}
        <div style={{ textAlign: 'center' }}>
          <div className="score-badge">{result.score}</div>
          <div style={{ color: 'var(--gold)', fontSize: 18 }}>{result.rating}</div>
        </div>
        {/* v2.32 V32-19：阿墨一句总结（纯展示） */}
        {showScene && (
          <p className="audit-assistant-summary" data-testid="audit-assistant">
            {ASSISTANT.auditSummary ?? '本月账目已清，公子且看下回分解。'}
          </p>
        )}
        <div className="divider-line" />

        {/* v2.32 V32-19：三段原文移入 details，默认收起、可展开、不删；巡检读 textContent 仍可取到 */}
        <details className="audit-details" data-testid="audit-details" open={expanded}
          onToggle={e => setExpanded((e.currentTarget as HTMLDetailsElement).open)}>
          <summary>展开账期明细</summary>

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
        </details>

        <div className="divider-line" />
        <div className="meta">
          证据 {state.evidence.length}/3 · 坊市身份 {state.marketRank} · 宗门编制 {state.sectRank}
          · 当前第{state.stage}幕「{stageDef.name}」
        </div>
        <div className="actions">
          {animOn && !skipped && (
            <button className="ghost" data-testid="audit-skip-anim" onClick={() => { setSkipped(true); setExpanded(true); }}>
              跳过动画并展开明细
            </button>
          )}
          <button onClick={onClose}>继续{monthLabel(state.month)}</button>
        </div>
        <p className="muted" style={{ marginBottom: 0 }}>结算后自动存档。账期已推进至 {monthLabel(state.month)}。</p>
      </div>
    </div>
  );
}
