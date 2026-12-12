import type { Action, GameState, ContractFaction } from '../types/game';
import { buyerBudget, sampleProgress } from '../engine/market';
import { contractFactionName, monthLabel, RELIEF, getContactName } from '../engine/data';
import { reliefVisible, canRelief } from '../engine/relief';
import { AssetImage } from './AssetImage';
import { buyerImageName, sealName } from '../engine/assetNames';

interface Props {
  state: GameState;
  dispatch: React.Dispatch<Action>;
  onBack: () => void;
}

const FACTIONS: ContractFaction[] = ['sect', 'guild', 'ghost'];

export function MarketPanel({ state, dispatch, onBack }: Props) {
  const quotaBase = 5 + state.marketRank - 1;
  const visible = reliefVisible(state);

  return (
    <div className="panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>坊市 · 商情与救急</h2>
        <span className="tag">{monthLabel(state.month)}</span>
        <span style={{ flex: 1 }} />
        <button className="ghost small" onClick={onBack}>← 返回玄圃玉</button>
      </div>

      {state.debt && (
        <div className="card debt-card" style={{ marginBottom: 12, borderColor: 'var(--red)' }}>
          {/* v2.29 CR-47：魔门印鉴 */}
          <AssetImage name={sealName('momen')} className="debt-seal" alt="魔门印鉴" />
          <div className="title" style={{ color: 'var(--red)' }}>魔门债务</div>
          <div className="meta">欠 {getContactName('magicPatron')} {state.debt.amount} 香火，{monthLabel(state.debt.dueMonth)}到期。逾期将结清债务并增加业障。</div>
        </div>
      )}

      <h3 className="section-with-icon"><AssetImage name="market_buyers.png" className="section-icon" alt="" />三类买家的预算与额度</h3>
      <p className="muted">预算随人脉提升；本月额度用尽后，履约所得仅记功绩，不再支付因果灵石。</p>
      <div className="grid-3">
        {FACTIONS.map(f => {
          const budget = buyerBudget(state, f);
          const used = state.budgetUsed[f];
          const quota = Math.min(8, quotaBase);
          const done = state.fulfilledQuota[f];
          const progress = sampleProgress(state, f);
          return (
            <div className="card" key={f}>
              {/* v2.14 CR-08：三类买家前加图（复用 buyer_*.png） */}
              <div className="option-with-icon">
                <AssetImage name={buyerImageName(f)} className="option-icon" alt={contractFactionName(f)} />
                <div className="title">{contractFactionName(f)}</div>
              </div>
              <div className="meta">
                本月已付 / 预算：<b>{used}</b> / {budget}<br />
                本月已履约 / 额度：<b>{done}</b> / {quota}<br />
                熟客进度：{progress.current}/{progress.threshold}
                {progress.delta > 0
                  ? `（再送约 ${progress.approxOrders ?? 0} 单可解锁）`
                  : '（已解锁）'}
              </div>
              <div className="faction-bar" style={{ marginTop: 8 }}>
                <i style={{ width: `${Math.min(100, (used / budget) * 100)}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="divider-line" />
      <h3 className="section-with-icon"><AssetImage name="market_discount.png" className="section-icon" alt="" />超额销售折扣</h3>
      <div className="meta">
        未超额部分原价结算，超额部分按超额比例分档：≤10% 为 8 折，10%～20% 为 6 折，
        20%～30% 为 5 折，超过 30% 仍按 5 折但阿墨会提醒开拓新客源。
      </div>

      <div className="divider-line" />
      <h3 className="section-with-icon"><AssetImage name="market_heat.png" className="section-icon" alt="" />天衡警戒</h3>
      <div className="meta">
        本月警戒 <b>{state.heat}</b> / 100（≥{RELIEF.triggerClean > 0 ? 70 : 70} 将于月末触发天衡司上门）：
      </div>
      <div className={`faction-bar ${state.heat >= 70 ? 'warn' : ''}`} style={{ marginTop: 6 }}>
        <i style={{ width: `${Math.min(100, state.heat)}%` }} />
      </div>

      <div className="divider-line" />
      <h3 className="section-with-icon"><AssetImage name="market_relief.png" className="section-icon" alt="" />救急 · 四层阶梯</h3>
      {!visible ? (
        <p className="muted">香火灵石充足（≥{RELIEF.triggerClean}），救急通道关闭。</p>
      ) : (
        <div className="grid-2">
          <div className="card">
            <div className="option-with-icon"><AssetImage name="relief_scavenge.png" className="option-icon" alt="一 · 拾药渣" /><div className="title" style={{ margin: 0 }}>一 · 拾药渣</div></div>
            <div className="meta">每日 1 次，低阶药材库存 &lt; {RELIEF.scavenge.inventoryCap} 时可拾 1–2 份，耗 1 天。</div>
            <div className="actions">
              <button className="small" disabled={!canRelief(state, 'scavenge')}
                onClick={() => dispatch({ type: 'SCAVENGE' })}>去后巷拾药渣</button>
            </div>
          </div>
          <div className="card">
            <div className="option-with-icon"><AssetImage name="relief_labor.png" className="option-icon" alt="二 · 苦力令" /><div className="title" style={{ margin: 0 }}>二 · 苦力令</div></div>
            <div className="meta">每月 {RELIEF.labor.perMonth} 次，香火 +{RELIEF.labor.baseClean + (state.marketRank - 1) * RELIEF.labor.rankBonus} 左右，功绩 0，不占榜文名额。</div>
            <div className="actions">
              <button className="small" disabled={!canRelief(state, 'labor')}
                onClick={() => dispatch({ type: 'DO_LABOR' })}>接短工（余 {RELIEF.labor.perMonth - state.reliefUsed.laborCount}）</button>
            </div>
          </div>
          <div className="card">
            <div className="option-with-icon"><AssetImage name="relief_pawn.png" className="option-icon" alt="三 · 典当法器" /><div className="title" style={{ margin: 0 }}>三 · 典当法器</div></div>
            <div className="meta">每月 {RELIEF.pawn.perMonth} 次，折价六折、封顶 {RELIEF.pawn.cap} 香火。优先当低品质成品。</div>
            <div className="actions">
              <button className="small" disabled={!canRelief(state, 'pawn')}
                onClick={() => dispatch({ type: 'PAWN_ASSET' })}>典当（余 {RELIEF.pawn.perMonth - state.reliefUsed.pawnCount}）</button>
            </div>
          </div>
          <div className="card">
            <div className="option-with-icon"><AssetImage name="relief_loan.png" className="option-icon" alt="四 · 魔门借贷" /><div className="title" style={{ margin: 0 }}>四 · 魔门借贷</div></div>
            <div className="meta">香火 +{RELIEF.loan.gain}，警戒 +{RELIEF.loan.heat}，功德 {RELIEF.loan.merit}，下月还 {RELIEF.loan.repay}。每月 {RELIEF.loan.perMonth ?? RELIEF.loan.perRun} 次。</div>
            <div className="actions">
              <button className="small danger" disabled={!canRelief(state, 'loan')}
                onClick={() => dispatch({ type: 'TAKE_LOAN' })}>借贷（余 {(RELIEF.loan.perMonth ?? RELIEF.loan.perRun) - state.reliefUsed.loanCount}）</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
