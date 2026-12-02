import { useState } from 'react';
import type { GameState } from '../types/game';
import { getProductDef, qualityName } from '../engine/data';
import { visitorClaimBlocker } from '../engine/visitors';
import { AssetImage } from './AssetImage';
import { PortraitSlot } from './PortraitSlot';
import { visitorImageName } from '../engine/assetNames';

interface Props {
  state: GameState;
  onClaim: (id: string) => void;
  onToggleOdd: () => void;
  onBack: () => void;
}

export function VisitorPage({ state, onClaim, onToggleOdd, onBack }: Props) {
  const orders = state.visitorOrders;
  // v2.27 CR-32：右侧立绘位跟第一位到访者走，让页面有「人站在那儿」的纵深
  // v2.33 V33-05：立绘跟随悬停切换；离开全部卡片回落第一位
  const [hoverId, setHoverId] = useState<string | null>(null);
  const focusOrder = orders.find(o => o.id === hoverId) ?? orders[0];
  const focusName = focusOrder?.visitorName ?? null;
  return (
    <section className="page">
      <div className="board-hero visitor-hero" data-testid="visitor-hero">
        <AssetImage name="bg_visitor.webp" alt="访客" />
        <div className="board-hero-text"><h2>访客订单</h2></div>
      </div>
      <div className="page-with-portrait">
        <div>
          <p className="muted">访客单不占榜文名额、不占熟客额度、不计人物关系；奇方求购可一键关闭。</p>
          <div className="section-head">
            <h3>今日到访</h3>
            <label className="muted">
              <input type="checkbox" checked={state.visitorOddEnabled} onChange={onToggleOdd} />
              接收奇方求购
            </label>
          </div>
          <div className="card-list">
            {orders.length === 0 && <p className="muted">今日暂无访客。</p>}
            {orders.map(o => {
              const left = Math.max(0, o.expireDay - state.day + 1);
              const blocker = visitorClaimBlocker(state, o);
              return (
                <div className="visitor-card card-with-avatar" key={o.id}
                  onMouseEnter={() => setHoverId(o.id)}
                  onMouseLeave={() => setHoverId(prev => prev === o.id ? null : prev)}
                  onFocus={() => setHoverId(o.id)}
                  onBlur={() => setHoverId(prev => prev === o.id ? null : prev)}
                  tabIndex={0}>
                  <AssetImage name={visitorImageName(o.visitorName)} className="visitor-avatar" alt={o.visitorName} />
                  <div>
                    <div className="row">
                      <b>{o.visitorName}</b>
                      <span className={o.type === 'odd' ? 'tag-odd' : 'muted'}>
                        {o.type === 'odd' ? '奇方求购' : '普通访客'}
                      </span>
                    </div>
                    <p>
                      求购 {getProductDef(o.productId).name}（{qualityName(o.quality)}以上）×{o.quantity}
                      ，出价 <b>{o.price}</b> 因果灵石。
                    </p>
                    <div className="row">
                      <span className="muted">还剩 {left} 天</span>
                      <button className="seal" data-testid={`visitor-claim-${o.id}`} disabled={!!blocker}
                        title={blocker ?? '库存满足要求，可交货'} onClick={() => onClaim(o.id)}>
                        交货
                      </button>
                    </div>
                    {blocker && <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{blocker}</div>}
                  </div>
                </div>
              );
            })}
          </div>
          <button onClick={onBack}>返回玄圃玉</button>
        </div>
        {/* v2.33 V33-05：单访客不做切换；多访客时叠放全部立绘，靠悬停交叉淡入淡出 */}
        {focusName && (orders.length <= 1
          ? <PortraitSlot imageName={visitorImageName(focusName)} />
          : <PortraitSlot
            images={orders.map(o => ({ name: visitorImageName(o.visitorName), key: o.id }))}
            activeKey={focusOrder?.id} />)}
      </div>
    </section>
  );
}
