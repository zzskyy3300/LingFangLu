import type { GameState } from '../types/game';
import { evidenceName } from '../engine/data';
import { nextStage, stageReady, stageProgressText, stageMissingText } from '../engine/stages';
import { MODAL_ART, modalArtVar } from '../engine/newAssets';

interface Props {
  state: GameState;
  onAdvance: () => void;
  onHold: () => void;
}

export function StageModal({ state, onAdvance, onHold }: Props) {
  const def = nextStage(state);
  if (!def) return null;
  const ready = stageReady(state);
  const missing = stageMissingText(state);

  return (
    <div className="modal-backdrop">
      <div className="modal" data-art="1" style={modalArtVar(MODAL_ART.stage) as React.CSSProperties}>
        <h2>阶段推进</h2>
        <p style={{ color: 'var(--gold)', fontSize: 18 }}>下一阶段：第{def.id}幕 · {def.name}</p>
        <p style={{ lineHeight: 1.9, color: 'var(--ink-soft)' }}>{def.hint}</p>
        <div className="divider-line" />
        <div className="detail-line" data-testid="stage-progress-detail">条件进度：{stageProgressText(state)}</div>
        {def.evidence && <div className="detail-line">推进后获得：{evidenceName(def.evidence)}</div>}
        {missing && <div className="warn-text">尚缺：{missing}</div>}
        <div className="actions">
          <button className="ghost" onClick={onHold}>暂缓，继续经营</button>
          <button data-testid="stage-advance" disabled={!ready} onClick={onAdvance}>进入第{def.id}幕</button>
        </div>
        <p className="muted" style={{ marginBottom: 0 }}>阶段只升不降；暂缓满三个月会自动重开此弹窗，也可在提醒里立即推进。</p>
      </div>
    </div>
  );
}

/** 暂缓三个月后的一次性软提示 */
export function StageHintModal({ state, onClose, onAdvance }: {
  state: GameState; onClose: () => void; onAdvance: () => void;
}) {
  const def = nextStage(state);
  const witness = state.contacts.allianceWitness >= 40;
  const speaker = witness ? '散修盟证人 · 柳瓢' : '书童 · 阿墨';
  const ready = stageReady(state);
  return (
    <div className="modal-backdrop">
      <div className="modal" data-art="1" style={modalArtVar(MODAL_ART.visitor) as React.CSSProperties}>
        <h2>故人提点</h2>
        <p style={{ lineHeight: 1.9, color: 'var(--ink-soft)' }}>
          {speaker}捎来一句话：「账可以慢慢做，可听证堂的门不会一直开着。
          {def ? `你已满足进入「${def.name}」的条件，要不要往前走一步？` : '眼下时机已到，该做个了断了。'}」
        </p>
        {/* v2.39 V39-02：提示弹窗不再只有「知道了」，可当场推进，杜绝暂缓硬锁 */}
        <div className="actions">
          <button className="ghost" onClick={onClose}>知道了</button>
          <button data-testid="stage-hint-advance" disabled={!ready} onClick={onAdvance}>
            现在推进{def ? `至第${def.id}幕` : ''}
          </button>
        </div>
        <p className="muted" style={{ marginBottom: 0 }}>暂缓满三个月会自动重开阶段弹窗，也可在此立即推进。</p>
      </div>
    </div>
  );
}
