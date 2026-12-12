import type { GameState, Shipment } from '../types/game';
import { getShipmentMethod, getProductDef } from '../engine/data';
import { contractLabel } from '../engine/contracts';
import { getEventTitle } from '../engine/events';
import { shipmentProgress, shipmentDaysLeft } from '../engine/time';
import { isBlackMarketArrival } from '../engine/blackMarket';
import { AssetImage } from './AssetImage';
import { JourneyProgress } from './JourneyProgress';
import { assetUrl, MARKER_IMG, SCROLL_ROAD } from '../engine/newAssets';
import { servantImageName } from '../engine/assetNames';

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
  // v2.47 V47-04：托管跑单里只有「在途」阶段的出卡，休息中不出卡
  const trusteeRuns = (state.trusteeRuns ?? []).filter(r => r.phase === 'travel');
  return (
    <div className="panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>驿传 · 在途运单</h2>
        <span className="tag">在途 {activeCount} 批{trusteeRuns.length > 0 ? ` · 托管 ${trusteeRuns.length} 单` : ''}</span>
        {failedCount > 0 && <span className="tag" style={{ color: 'var(--red)' }}>失败 {failedCount} 批</span>}
        <span style={{ flex: 1 }} />
        <button className="ghost small" onClick={onBack}>← 返回玄圃玉</button>
      </div>
      <div className="board-hero courier-hero" data-testid="courier-hero"
        style={{ backgroundImage: `url(${assetUrl(SCROLL_ROAD)})` }}>
        <div className="board-hero-text"><h2>驿传卷轴</h2></div>
      </div>
      <p className="muted">
        运单出发后即进入在途，抵达时才揭晓成败。远程运单逐日推进，途中可能遭遇稽查或劫掠。
        托管交付按基础价结算，不涨交情；亲手交付才涨交情。右侧书童会在有急报时提醒你。
      </p>
      {shipments.length === 0 && trusteeRuns.length === 0 ? (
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
                  <AssetImage name={MARKER_IMG[s.courier] ?? MARKER_IMG.hire} alt={method.name}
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
                  {/* v2.33 V33-03：撤掉简版路线图，恢复精细驿道底图（JourneyProgress 内即用 SCROLL_ROAD） */}
                  <JourneyProgress pct={pct} courier={s.courier} paused={!!s.pendingEvent} />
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
      {/* v2.47 V47-04：托管运单分组。不进 state.shipments，底色与玩家运单一眼可分 */}
      {trusteeRuns.length > 0 && (
        <>
          <h3 style={{ marginTop: 18 }}>托管运单</h3>
          <div className="grid-2" style={{ marginTop: 8 }}>
            {trusteeRuns.map(r => {
              const d = state.disciples.find(x => x.id === r.discipleId);
              const name = d?.name ?? r.discipleId;
              const total = Math.max(1, r.totalDays ?? r.daysLeft);
              const elapsed = Math.max(0, Math.min(total, total - r.daysLeft));
              const pct = Math.round((elapsed / total) * 100);
              return (
                <div className="card card-trustee" key={`tr_${r.discipleId}`}
                  style={{ backgroundImage: `url(${import.meta.env.BASE_URL}assets/final/dock_shiyunguan.png)`,
                    backgroundSize: 'cover', backgroundPosition: 'center' }}
                  data-testid={`courier-trustee-${r.discipleId}`}>
                  <div className="title">
                    <AssetImage name={servantImageName(name)} alt={name}
                      style={{ width: 26, height: 26, objectFit: 'cover', borderRadius: '50%', verticalAlign: 'middle', marginRight: 6 }} />
                    {name} · 运送{r.productName}
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <JourneyProgress pct={pct} courier="trustee" markerImage={servantImageName(name)} />
                    <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                      行程 {pct}% · 第 {elapsed} / {total} 天 · 余 {Math.max(0, r.daysLeft)} 天
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
