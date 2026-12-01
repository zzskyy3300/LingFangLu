import type { Action, GameState } from '../types/game';
import { reliefVisible, canRelief } from '../engine/relief';
import { PageBanner } from './PageBanner';
import { AssetImage } from './AssetImage';

interface Props {
  state: GameState;
  dispatch: React.Dispatch<Action>;
  onBack: () => void;
}

export function ReliefPage({ state, dispatch, onBack }: Props) {
  const visible = reliefVisible(state);
  const kinds = ['scavenge', 'labor', 'pawn', 'loan'] as const;
  return (
    <section className="page">
      <h2>破产救济</h2>
      <PageBanner name="bg_relief.webp" alt="破产救济" height={92} />
      <p className="muted">四层阶梯均计入存档，不计功绩、声望与人物关系。</p>
      {!visible && <p className="muted">香火充足，暂无救济必要。</p>}
      <div className="card-list">
        <div className="visitor-card">
          <div className="option-with-icon"><AssetImage name="aid_01.png" className="option-icon" alt="拾药渣" /><b>拾药渣</b></div>
          <p>香火不足三十且低阶药材少于三份时，每日一次，可得少量药材。</p>
          <button disabled={!canRelief(state, 'scavenge')} onClick={() => dispatch({ type: 'SCAVENGE' })}>拾药渣</button>
        </div>
        <div className="visitor-card">
          <div className="option-with-icon"><AssetImage name="aid_02.png" className="option-icon" alt="苦力令" /><b>苦力令</b></div>
          <p>每月三次，香火 +10 并加身份酬劳，功绩为零，不占榜文名额。</p>
          <button disabled={!canRelief(state, 'labor')} onClick={() => dispatch({ type: 'DO_LABOR' })}>接苦力令</button>
        </div>
        <div className="visitor-card">
          <div className="option-with-icon"><AssetImage name="aid_03.png" className="option-icon" alt="典当法器" /><b>典当法器</b></div>
          <p>每月两次，按品质估值折价，封顶五十香火。</p>
          <button disabled={!canRelief(state, 'pawn')} onClick={() => dispatch({ type: 'PAWN_ASSET' })}>典当</button>
        </div>
        <div className="visitor-card">
          <div className="option-with-icon"><AssetImage name="aid_04.png" className="option-icon" alt="魔门借贷" /><b>魔门借贷</b></div>
          <p>+50 香火、警戒 +15、功德 -5，下月还 60；整局两次，逾期业障封顶 +5。</p>
          <button disabled={!canRelief(state, 'loan')} onClick={() => dispatch({ type: 'TAKE_LOAN' })}>借贷</button>
        </div>
      </div>
      {state.debt && (
        <p className="black-market-badge">待还债务 {state.debt.amount} 香火，第 {state.debt.dueMonth} 月到期（{kinds.length} 层救济已记录）。</p>
      )}
      <button onClick={onBack}>返回玄圃玉</button>
    </section>
  );
}
