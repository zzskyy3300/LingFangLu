import { useState } from 'react';
import type { GameState, Contract, Courier, Route } from '../types/game';
import { getProductDef, qualityName, effectName, monthLabel } from '../engine/data';
import { displayName } from '../engine/codex';
import {
  canFulfill, estimateReward, matchedEffectCount, isContractInTransit, fulfillStacks
} from '../engine/contracts';
import { sliceProduct } from '../engine/stock';
import { AssetImage } from './AssetImage';
import { ProductIcon } from './ProductIcon';
import { buyerImageName } from '../engine/assetNames';

interface Props {
  state: GameState;
  onDispatch: (contractIds: string[], courier: Courier, route: Route) => void;
  /** v2.25 CR-05：撤令回调（仅已接、未在途） */
  onCancel: (id: string) => void;
  onBack: () => void;
}

export function InventoryPanel({ state, onDispatch, onCancel, onBack }: Props) {
  const [selected, setSelected] = useState<string[]>([]);
  const accepted = state.contracts.filter(c => c.status === 'accepted');

  // v2.24 CR-02：界面与引擎共用同一套履约判定（跨堆合并，优先扣高品级）
  const allocFor = (c: Contract) => fulfillStacks(state, c);

  const readyIds = accepted.filter(c => !isContractInTransit(state, c.id) && allocFor(c).ok).map(c => c.id);
  // v2.23 CR-02：失败运单不再占用契约，但要在发货页告知玩家可重发
  const failedShipmentFor = (c: Contract) => (state.shipments ?? []).find(s => {
    if (!s.failed) return false;
    const ids = s.contractIds?.length ? s.contractIds : (s.contractId ? [s.contractId] : []);
    return ids.includes(c.id);
  });
  const toggle = (id: string) => {
    setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  return (
    <div className="panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>货卷 · 成品与发货</h2>
        <span style={{ flex: 1 }} />
        <button className="ghost small" onClick={onBack}>← 返回玄圃玉</button>
      </div>

      <div className="grid-2">
        <div>
          <h3>成品库存</h3>
          {state.products.length === 0 && <div className="muted">尚无成品。请到炼丹台投料开炉。</div>}
          {state.products.map((p, i) => (
            <div className="card card-with-avatar" key={`${p.id}-${i}`} style={{ marginBottom: 8 }}>
              <ProductIcon productId={p.id} quality={p.quality} size={52} title={`${displayName(p, state)} · ${qualityName(p.quality)}`} />
              <div>
              <div className="title">
                {displayName(p, state)}
                <span className={`tag q${p.quality} ${p.quality === 6 ? 'peerless' : ''}`} style={{ marginLeft: 6 }}>
                  {qualityName(p.quality)}
                </span>
                {p.isResidue && <span className="tag" style={{ marginLeft: 4 }}>残丹</span>}
              </div>
              <div className="meta">
                数量 {p.quantity} · 特性：{p.effects.map((e, n) =>
                  <span key={e} className={e === 'zaore' ? 'effect-bad' : ''}>
                    {n > 0 ? ' / ' : ''}{effectName(e)}
                  </span>
                )}
              </div>
              </div>
            </div>
          ))}
        </div>

        <div>
          <h3>待履约契约 · 勾选后发货</h3>
          <p className="muted">灵兽商队可一次运 3 份（需第二幕解锁）。抵达时才揭晓成败。托管交付按基础价结算，不涨交情。</p>
          {accepted.length === 0 && <div className="muted">尚无已接契约。请到榜文墙接令。</div>}
          {accepted.map(c => {
            const alloc = allocFor(c);
            const inTransit = isContractInTransit(state, c.id);
            const failed = failedShipmentFor(c);
            // v2.24 CR-02：用分配结果代表「可用于履约的成品」，与引擎判定同源
            const product = alloc.ok ? sliceProduct(alloc.slices, c.requiredProduct) : undefined;
            const ok = !inTransit && alloc.ok && canFulfill(c, product);
            const hits = matchedEffectCount(c, product);
            const reward = estimateReward(c, product);
            return (
              <div className={`card card-with-avatar${inTransit ? ' contract-in-transit' : ''}`} key={c.id}
                style={{ marginBottom: 8, borderColor: selected.includes(c.id) ? 'var(--gold)' : undefined }}>
                <AssetImage name={buyerImageName(c.faction)} className="buyer-avatar" alt="买家" />
                <div className="contract-info">
                <div className="title">
                  <label style={{ cursor: inTransit ? 'not-allowed' : 'pointer' }}>
                    <input type="checkbox" checked={selected.includes(c.id)}
                      disabled={!ok} onChange={() => toggle(c.id)} style={{ marginRight: 6 }} />
                    {c.title}
                    {c.loyal && <span className="tag q4" style={{ marginLeft: 6 }}>熟客</span>}
                    {inTransit && <span className="tag" style={{ marginLeft: 6 }}>已在发货途中</span>}
                    {!inTransit && failed && <span className="tag" style={{ marginLeft: 6, color: 'var(--red)' }}>运送失败可重发</span>}
                  </label>
                </div>
                {!ok && !inTransit && failed && (
                  <div className="warn-text" style={{ fontSize: 12 }}>需重新炼丹发货 · 原契约可再次发货</div>
                )}
                {/* v2.24 CR-04：库存不足给出明确缺口说明，不再静默不可选 */}
                {!ok && !inTransit && !failed && alloc.gap && (
                  <div className="warn-text" style={{ fontSize: 12 }}>{alloc.gap}</div>
                )}
                {/* v2.24 CR-02：跨堆凑齐提示 */}
                {ok && alloc.slices.length > 1 && (
                  <div className="muted" style={{ fontSize: 12 }}>
                    可由 {alloc.slices.length} 堆凑齐：{alloc.slices.map(s => `${qualityName(s.quality)}×${s.qty}`).join(' + ')}
                  </div>
                )}
                <div className="meta">
                  需求 {getProductDef(c.requiredProduct).name} · 品质≥{qualityName(c.minQuality)} · 数量 {c.quantity}
                  {/* v2.33 V33-01：交期 + 三档到期标识（已过期 / 本月到期 / 无标识） */}
                  · 交期 {monthLabel(c.dueMonth)}
                  {c.dueMonth < state.month && (
                    <span className="tag due-expired" style={{ marginLeft: 6 }}>已过期 · 抵达折价半收</span>
                  )}
                  {c.dueMonth === state.month && (
                    <span className="tag q4" style={{ marginLeft: 6 }}>本月到期</span>
                  )}
                  <br />
                  基础酬劳 {c.rewardTainted} 因果灵石
                  {c.preferredEffects.length > 0 && (
                    <>
                      <br />偏好词条：{c.preferredEffects.map(effectName).join('、')}
                      <span className={hits > 0 ? 'tag q2' : 'tag'} style={{ marginLeft: 6 }}>
                        {hits > 0 ? `命中 ${hits} · 预估 ${reward}` : '未命中'}
                      </span>
                    </>
                  )}
                </div>
                {/* v2.25 CR-05：撤令入口（在途禁用，惩罚声望 -3 / 关系 -2） */}
                <div style={{ marginTop: 6 }}>
                  <button className="small ghost" disabled={inTransit}
                    title={inTransit ? '货已发出，无法撤令' : '撤令：声望 -3，对应势力关系 -2'}
                    onClick={() => onCancel(c.id)}>撤令</button>
                </div>
                </div>
                {/* v2.39 V39-01：求购丹药图放在卡片右端留白，不叠品阶框、不撑高卡片 */}
                <span className="contract-demand-icon" title={`求购：${getProductDef(c.requiredProduct).name}`}>
                  <ProductIcon productId={c.requiredProduct} size={42} showFrame={false} />
                </span>
              </div>
            );
          })}
          <div className="actions" style={{ marginTop: 12 }}>
            <span className={`tag ${selected.length ? 'q2' : ''}`}>已选 {selected.length} 份</span>
            <button className="small seal" disabled={!selected.length}
              onClick={() => onDispatch(selected, 'paper', 'long')}>发货（选方式）</button>
          </div>
          <p className="muted" style={{ marginTop: 8 }}>可发货 {readyIds.length} 份 · 点「发货」后再选信使与路线。</p>
        </div>
      </div>
    </div>
  );
}
