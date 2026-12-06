import { useState } from 'react';
import type { GameState, TrusteeKind, TrusteePref } from '../types/game';
import { elementName, rankName, trusteeKindName, TRUSTEESHIP, actionsForStage, feeMulForStage, HERBS, RECIPES, BALANCE, getProductDef } from '../engine/data';
import { monthlyFee, totalMonthlyFee, trusteeActionsFor } from '../engine/trusteeship';
import { canRecruit, hiredCount, maxDisciples, overCap, recruitUnlocked } from '../engine/recruit';
import lore from '../data/lore.json';
import { AssetImage } from './AssetImage';
import { InfoModal } from './InfoModal';
import { servantImageName } from '../engine/assetNames';

interface Props {
  state: GameState;
  onToggleCourier: () => void;
  onToggleCaravan: () => void;
  onPromote: (discipleId: string) => void;
  onDismiss: (discipleId: string) => void;
  onTrustee: (discipleId: string, kind: TrusteeKind | null) => void;
  onPref: (discipleId: string, pref: TrusteePref) => void;
  onRecruit: (candidateId: string) => void;
  onRefreshCandidates: () => void;
  onBack: () => void;
}

const KINDS: TrusteeKind[] = ['purchase', 'brew', 'deliver'];

export function DisciplesPanel({ state, onToggleCourier, onToggleCaravan, onPromote, onDismiss, onTrustee, onPref, onRecruit, onRefreshCandidates, onBack }: Props) {
  const [confirmDismiss, setConfirmDismiss] = useState<string | null>(null);
  // v2.38 V38-05：托管规则说明收进「详细说明」弹窗
  const [infoOpen, setInfoOpen] = useState(false);
  return (
    <div className="panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>灵仆与信使</h2>
        <span style={{ flex: 1 }} />
        <button className="ghost small" onClick={onBack}>← 返回玄圃玉</button>
      </div>
      <div className="grid-2">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0 }}>门下灵仆 · 阶位决定可托管的环节</h3>
            {/* v2.38 V38-05：长段托管规则不再常驻，收进弹窗 */}
            <button className="ghost small" data-testid="disciples-info-btn"
              onClick={() => setInfoOpen(true)}>详细说明</button>
          </div>
          <p className="muted">
            当前阶段基数：每类每月 {actionsForStage(state.stage)} 次（外门 −1 / 内门 ±0 / 执事 +1，木灵根采购再 +1，最低 1 次） · 月费系数 ×{feeMulForStage(state.stage)}
            {state.trusteeship.length > 0 ? ` · 托管月费合计 ${totalMonthlyFee(state)} 香火` : ''}
          </p>
          {state.disciples.length === 0 && (
            <div className="card" style={{ marginBottom: 8, borderStyle: 'dashed' }}>
              <div className="title">玄圃玉尚无灵仆</div>
              <div className="meta">
                {recruitUnlocked(state)
                  ? '进阶之后可张榜招人：招来的灵仆能分担托管环节，并提供成丹率加成。'
                  : '师叔在时未收徒。经营到「第 2 幕·小有名气」后才可张榜招人。'}
              </div>
            </div>
          )}
          {state.disciples.map(d => {
            const cost = d.rank === 1 ? 60 : 140;
            const canPromote = d.hired && d.rank < 3 && state.resources.clean >= cost;
            const cfg = TRUSTEESHIP[`rank${d.rank}` as 'rank1' | 'rank2' | 'rank3'];
            const active = state.trusteeship.find(t => t.discipleId === d.id);
            return (
              <div className="card" key={d.id} style={{ marginBottom: 8, borderColor: active ? 'var(--gold)' : undefined }}>
                <div className="card-with-avatar">
                  <AssetImage name={servantImageName(d.name)} className="servant-avatar" alt={d.name} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="title" title={lore.tooltips.disciple}>
                      {d.name}
                      <span className="tag q2" style={{ marginLeft: 6 }}>{rankName(d.rank)}灵仆</span>
                    </div>
                    <div className="meta">
                      灵根：{elementName(d.affinity)}
                      {active && <> · 每月 {trusteeActionsFor(state.stage, d.rank, active.kind, d.affinity)} 次动作
                        （阶段 {actionsForStage(state.stage)} {d.rank - 2 >= 0 ? '+' : ''}{d.rank - 2}
                        {active.kind === 'purchase' && d.affinity === 'wood' ? ' +1 木灵根' : ''}）</>}
                    </div>
                  </div>
                </div>
                <div className="meta">
                  阶位提升开炉成功率（外门 +0 / 内门 +3% / 执事 +6%）<br />
                  可托管：{cfg.kinds.map(trusteeKindName).join('、')}（托管有失误风险，月费在账期扣除）
                  {active && <> · 当前月费 {monthlyFee(state, active.kind)} 香火</>}
                </div>
                <div className="actions">
                  <button className="small" disabled={!canPromote} onClick={() => onPromote(d.id)}
                    title={!d.hired ? '灵仆未在用' : d.rank >= 3 ? '已达最高阶' : `需香火 ${cost}`}>
                    {d.rank >= 3 ? '已达执事' : `晋升${rankName(d.rank + 1)}（${cost} 香火）`}
                  </button>
                  {confirmDismiss === d.id ? (
                    <>
                      <button className="danger small" data-testid={`dismiss-confirm-${d.id}`}
                        onClick={() => { onDismiss(d.id); setConfirmDismiss(null); }}>
                        确认解聘
                      </button>
                      <button className="ghost small" onClick={() => setConfirmDismiss(null)}>取消</button>
                    </>
                  ) : (
                    <button className="ghost small" data-testid={`dismiss-${d.id}`}
                      disabled={!d.hired} title={!d.hired ? '灵仆未在用' : '解聘后不再领月费，聘礼不退'}
                      onClick={() => setConfirmDismiss(d.id)}>
                      解聘
                    </button>
                  )}
                </div>
                {confirmDismiss === d.id && (
                  <div className="muted" style={{ marginTop: 4, fontSize: 12 }}>
                    确定解聘 {d.name}？聘礼不退，其托管环节将一并撤销。
                  </div>
                )}
                <div className="divider-line" />
                <div className="meta">托管环节（三类可同时设置）：</div>
                <div className="actions">
                  {KINDS.map(k => {
                    const allowed = cfg.kinds.includes(k);
                    const isActive = active?.kind === k;
                    return (
                      <button key={k} className={`small ${isActive ? '' : 'ghost'}`} disabled={!allowed}
                        onClick={() => onTrustee(d.id, isActive ? null : k)}
                        title={allowed ? '点击切换' : '阶位不足'}>
                        {trusteeKindName(k)}{isActive ? ' · 已托管' : ''}
                      </button>
                    );
                  })}
                </div>
                {active && (
                  <div className="pref-row" style={{ marginTop: 8 }}>
                    <span className="muted">优先：</span>
                    {active.kind === 'purchase' && (
                      <select value={active.pref?.herbClass ?? ''}
                        onChange={e => onPref(d.id, { ...active.pref, herbClass: e.target.value })}>
                        <option value="">库存最低</option>
                        {HERBS.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}
                      </select>
                    )}
                    {active.kind === 'brew' && (
                      <select value={active.pref?.recipeId ?? ''}
                        onChange={e => onPref(d.id, { ...active.pref, recipeId: e.target.value })}>
                        <option value="">默认丹方</option>
                        {RECIPES.map(r => <option key={r.productId} value={r.productId}>{getProductDef(r.productId).name}</option>)}
                      </select>
                    )}
                    {active.kind === 'deliver' && (
                      <select value={active.pref?.route ?? ''}
                        onChange={e => onPref(d.id, { ...active.pref, route: e.target.value as TrusteePref['route'] })}>
                        <option value="">近路优先</option>
                        <option value="long">远路优先</option>
                        <option value="highValue">高价值契约</option>
                      </select>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          <p className="muted" style={{ marginTop: 8 }}>
            灵仆由玄圃灵气凝形，以香火灵契而聘，无忠诚之心；托管有失误风险，月费在账期扣除，现金不足按救济处理。
          </p>

          {/* v2.3.4：张榜招人 */}
          <div className="divider-line" style={{ margin: '14px 0 10px' }} />
          <h3>张榜招人 · 聘礼 {BALANCE.recruit.signingFee} 香火</h3>
          {!recruitUnlocked(state) ? (
            <p className="muted">第 2 幕「小有名气」起方可张榜招人。当前第 {state.stage} 幕。</p>
          ) : (
            <>
              <p className="muted">
                现有 {hiredCount(state)} / {maxDisciples(state)} 人
                {overCap(state)
                  ? '（已超出本阶段编制，人手越多，月费越重）'
                  : canRecruit(state) ? '' : '（已达本阶段上限）'}
                · 聘礼一次付清，此后每月按其月费领饷
              </p>
              {state.candidates.length > 0 ? (
                <div className="grid-2" style={{ marginTop: 8 }}>
                  {state.candidates.map(c => {
                    const affordable = state.resources.clean >= BALANCE.recruit.signingFee;
                    return (
                      <div className="card" key={c.id}>
                        <div className="card-with-avatar">
                          <AssetImage name={servantImageName(c.name)} className="servant-avatar" alt={c.name} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div className="title">
                              {c.name}
                              <span className="tag q2" style={{ marginLeft: 6 }}>求门</span>
                            </div>
                            <div className="meta" title={lore.tooltips.disciple}>
                              灵根：{elementName(c.affinity)} · 月费 {c.salary} 香火
                            </div>
                          </div>
                        </div>
                        <div className="actions">
                          <button className="small" disabled={!affordable}
                            onClick={() => onRecruit(c.id)}
                            title={!affordable ? `需香火 ${BALANCE.recruit.signingFee}` : '收入门下'}>
                            收入门下（{BALANCE.recruit.signingFee} 香火）
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="muted" style={{ marginTop: 8 }}>眼下没有求门者，可重张招帖换一批。</p>
              )}
              <div className="actions" style={{ marginTop: 8 }}>
                <button className="ghost small"
                  disabled={state.resources.clean < BALANCE.recruit.refreshFee}
                  onClick={onRefreshCandidates}
                  title={`需香火 ${BALANCE.recruit.refreshFee}`}>
                  重张招帖（{BALANCE.recruit.refreshFee} 香火）
                </button>
              </div>
            </>
          )}
        </div>
        <div>
          <h3>信使与商队</h3>
          <div className="card" style={{ marginBottom: 8 }}>
            {/* v2.14 CR-07：信使前加图（复用 transport_hire.png） */}
            <div className="option-with-icon">
              <AssetImage name="transport_hire.png" className="option-icon" alt="雇佣信使" />
              <div className="title">雇佣信使 · 月费 20</div>
            </div>
            <div className="meta">成功率 95%。无一次性费用，启用后每月账期扣除。</div>
            <div className="actions">
              <button className="small" onClick={onToggleCourier}>{state.courierHired ? '关闭' : '开启'}</button>
              <span className={`tag ${state.courierHired ? 'q2' : ''}`}>{state.courierHired ? '已启用' : '未启用'}</span>
            </div>
          </div>
          <div className="card">
            {/* v2.14 CR-07：灵兽商队前加图（复用 transport_beast.png） */}
            <div className="option-with-icon">
              <AssetImage name="transport_beast.png" className="option-icon" alt="灵兽商队" />
              <div className="title">灵兽商队 · 每次 15 香火</div>
            </div>
            <div className="meta">成功率 98%，一次可批量运 3 份。第 2 幕起可用。</div>
            <div className="actions">
              <button className="small" disabled={state.stage < 2} onClick={onToggleCaravan}>{state.beastCaravan ? '关闭' : '开启'}</button>
              <span className={`tag ${state.beastCaravan ? 'q2' : ''}`}>
                {state.stage < 2 ? '第二幕解锁' : state.beastCaravan ? '已启用' : '未启用'}
              </span>
            </div>
          </div>
          <p className="muted" style={{ marginTop: 12 }}>
            纸人信使免费（成功率 80%）。雇佣信使月费在账期扣除；灵兽商队每次派运扣 15 香火。
          </p>
        </div>
      </div>

      {/* v2.38 V38-05：托管规则全文（原常驻卡片，现收进弹窗） */}
      {infoOpen && (
        <InfoModal title="托管说明" testId="disciples-info" onClose={() => setInfoOpen(false)}>
          <p>采购：每月按实际次数执行，每次自动补 1 份库存最低的药材，<b>不额外花香火</b>，每次分成 = 药材进价 ×5%。</p>
          <p>开炉：每月按实际次数执行，每次炼 1 份中品丹药，<b>不另扣药材</b>，每次分成 = 丹药基础价值 ×10%。</p>
          <p>运货：每月按实际次数执行，每次发 1 张契约（纸人近路、按基础价结算、不亲自押送），每次分成 = 实收 ×5%。</p>
          <p>费用：月费 = 基数 × 阶段系数（采购 80 / 开炉 120 / 运货 100 香火），<b>月初</b>与上月分成、职位维持费（若任职，200 香火/月）一次扣除。</p>
          <p>风险：每次动作独立判失误，阶位 1/2/3 为 5%/8%/10%；采购失误 −15 香火、开炉降一档品质、运货业障 +3。</p>
        </InfoModal>
      )}
    </div>
  );
}
