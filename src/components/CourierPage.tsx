import type { GameState, Shipment } from '../types/game';
import { getShipmentMethod, getProductDef } from '../engine/data';
import { contractLabel } from '../engine/contracts';
import { getEventTitle } from '../engine/events';
import { shipmentProgress, shipmentDaysLeft } from '../engine/time';
import { isBlackMarketArrival } from '../engine/blackMarket';
import { AssetImage } from './AssetImage';

const COURIER_IMG: Record<string, string> = {
  paper: 'transport_paper.png', hire: 'transport_hire.png', beast: 'transport_beast.png'
};

interface Props {
  state: GameState;
  onBack: () => void;
  /** v2.23 CR-02：手动清除失败运单，契约本身保留 */
  onRemoveFailed?: (shipmentId: string) => void;
}

export function CourierPage({ state, onBack, onRemoveFailed }: Props) {
  const shipments = state.shipments;
  const activeCount = shipments.filter(s => !s.failed).length;
  const failedCount = shipments.length - activeCount;
  return (
    <div className="panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>驿传 · 在途运单</h2>
        <span className="tag">在途 {activeCount} 批</span>
        {failedCount > 0 && <span className="tag" style={{ color: 'var(--red)' }}>失败 {failedCount} 批</span>}
        <span style={{ flex: 1 }} />
        <button className="ghost small" onClick={onBack}>← 返回玄圃玉</button>
      </div>
      <AssetImage name="bg_courier.webp" alt="驿传"
        style={{ width: '100%', height: 110, objectFit: 'cover', borderRadius: 3, marginBottom: 12 }} />
      <p className="muted">
        运单出发后即进入在途，抵达时才揭晓成败。远程运单逐日推进，途中可能遭遇稽查或劫掠。
        右侧书童会在有急报时提醒你。
      </p>
      {shipments.length === 0 ? (
        <div className="muted" style={{ marginTop: 16 }}>当前没有在途运单。到货卷选一批货发出吧。</div>
      ) : (
        <div className="grid-2" style={{ marginTop: 12 }}>
          {shipments.map((s: Shipment) => {
            const method = getShipmentMethod(s.courier);
            const ct = state.contracts.find(c => c.id === s.contractId);
            const pct = shipmentProgress(s);
            return (
              <div className="card" key={s.id}>
                <div className="title">
                  <AssetImage name={COURIER_IMG[s.courier] ?? 'transport_hire.png'} alt={method.name}
                    style={{ width: 26, height: 26, objectFit: 'cover', borderRadius: '50%', verticalAlign: 'middle', marginRight: 6 }} />
                  {ct ? contractLabel(ct) : '在途运单'}
                  <span className="tag" style={{ marginLeft: 6 }}>{method.name}</span>
                  <AssetImage
                    name={s.failed ? 'transit_fail.png'
                      : isBlackMarketArrival(state, s) ? 'transit_black.png'
                      : s.escort ? 'transit_escort.png'
                      : s.trusteed ? 'transit_trustee.png'
                      : s.route === 'short' ? 'transit_near.png' : 'transit_far.png'}
                    className="transit-icon" alt="在途状态" />
                  <span className="tag" style={{ marginLeft: 4 }}>{s.route === 'short' ? '近路' : '远路'}</span>
                  {s.escort && <span className="tag q2" style={{ marginLeft: 4 }}>亲自押送</span>}
                  {s.trusteed && <span className="tag" style={{ marginLeft: 4 }}>托管交付</span>}
                  {s.failed && <span className="tag" style={{ marginLeft: 4, color: 'var(--red)' }}>运送失败 · 可移除</span>}
                  {isBlackMarketArrival(state, s) && (
                    <span className="black-market-badge" style={{ marginLeft: 4 }}>黑市抵达</span>
                  )}
                </div>
                <div className="meta">
                  出发于第 {s.departDay} 天 · 共 {s.totalDays} 天 · 剩余约 {shipmentDaysLeft(s)} 天<br />
                  货物：{(s.productIds ?? []).map(id => {
                    try {
                      const n = Number(String(id).replace(/^P0?/i, ''));
                      const img = n >= 1 && n <= 5 ? `product_p0${n}.png` : 'product_p01.png';
                      return <span key={id} style={{ marginRight: 8, whiteSpace: 'nowrap' }}>
                        <AssetImage name={img} className="transit-icon" alt={getProductDef(id).name} />
                        {getProductDef(id).name}
                      </span>;
                    } catch { return ct ? contractLabel(ct) : '货物'; }
                  })}
                  {s.pendingEvent && (
                    <><br /><span className="warn-text">急报：{getEventTitle(s.pendingEvent.id)}（请处理弹窗）</span></>
                  )}
                  {s.note && <><br /><span className="muted">途中：{s.note}</span></>}
                </div>
                <div style={{ marginTop: 10 }}>
                  <div className="faction-bar" style={{ height: 14 }}>
                    <i style={{ width: `${pct}%`, background: 'var(--teal)' }} />
                  </div>
                  <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                    行程 {pct}% · 第 {Math.min(s.elapsedDays, s.totalDays)} / {s.totalDays} 天
                    {s.failed && ' · 运单已终止，不再抵达结算；原契约可再次发货，请重新炼丹'}
                  </div>
                </div>
                {s.failed && onRemoveFailed && (
                  <div style={{ marginTop: 8, textAlign: 'right' }}>
                    <button className="small" data-testid="remove-failed-shipment"
                      onClick={() => onRemoveFailed(s.id)}>移除失败运单</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
