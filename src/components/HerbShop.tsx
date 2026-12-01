import { useEffect, useState } from 'react';
import type { Action, GameState } from '../types/game';
import { HERBS, slotName, getHerb, monthLabel } from '../engine/data';
import { DREG_PRICE } from '../engine/herbs';
import { plant, harvest, daysToReady } from '../engine/garden';
import { RecipeQuickBar } from './RecipeQuickBar';
import { PageBanner } from './PageBanner';
import { AssetImage } from './AssetImage';
import { playSfx } from '../engine/audio';
import { gardenStage, gardenImageName, herbImageName } from '../engine/assetNames';

interface Props {
  state: GameState;
  dispatch: React.Dispatch<Action>;
  onBack: () => void;
  onNavigate?: (page: string) => void;
  initialTab?: 'buy' | 'garden';
}

export function HerbShop({ state, dispatch, onBack, onNavigate, initialTab = 'buy' }: Props) {
  const [tab, setTab] = useState<'buy' | 'garden'>(initialTab);
  useEffect(() => { setTab(initialTab); }, [initialTab]);
  const [selectedHerb, setSelectedHerb] = useState(HERBS[0].id);
  const dregs = Number(state.flags.potionDregs ?? 0);

  return (
    <div className="panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>药材园</h2>
        <span className="tag">香火灵石 {state.resources.clean}</span>
        <span style={{ flex: 1 }} />
        <button className="ghost small" onClick={onBack}>← 返回玄圃玉</button>
      </div>
      <PageBanner name="bg_herb_shop.webp" alt="药圃" height={92} />
      <div className="tabs">
        <button className={tab === 'buy' ? 'active' : 'ghost'} onClick={() => setTab('buy')}>采购药材</button>
        <button className={tab === 'garden' ? 'active' : 'ghost'} onClick={() => setTab('garden')}>药圃（3 块地）</button>
      </div>

      {tab === 'buy' ? (
        <>
          <p className="muted">因果灵石不可直接购买药材，请先到功德堂转换为香火灵石。</p>
          <RecipeQuickBar state={state} dispatch={dispatch} onPicked={() => onNavigate?.('alchemy')} />
          <div className="herb-shop-grid">
            {HERBS.map(h => {
              const cost1 = h.cost;
              const cost5 = h.cost * 5;
              return (
                <div className="card" key={h.id}>
                  <div className="herb-card-head">
                    <AssetImage name={herbImageName(h.id)} className="herb-thumb" alt={h.name} />
                    <div className="title" style={{ margin: 0 }}>
                      {h.name}
                      <span className="tag" style={{ marginLeft: 6 }}>库存 {state.inventory[h.id] ?? 0}</span>
                    </div>
                  </div>
                  <div className="meta">
                    {h.slots.map(s => slotName(s)).join(' / ')} · 单价 {cost1} 香火<br />
                    <span className="muted">{h.hint ?? ''}</span>
                  </div>
                  <div className="actions">
                    <button className="small" disabled={state.resources.clean < cost1}
                      onClick={() => dispatch({ type: 'BUY_HERB', herbId: h.id, qty: 1 })}>买 ×1（{cost1}）</button>
                    <button className="small ghost" disabled={state.resources.clean < cost5}
                      onClick={() => dispatch({ type: 'BUY_HERB', herbId: h.id, qty: 5 })}>买 ×5（{cost5}）</button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="divider-line" />
          <div className="card">
            <div className="title">药渣 · 库存 {dregs} 份</div>
            <div className="meta">炼丹失败时每炉获得 1 份药渣，可换 {DREG_PRICE} 香火/份。</div>
            <div className="actions">
              <button className="small" disabled={dregs <= 0}
                onClick={() => dispatch({ type: 'SELL_DREGS' })}>全部出售（+{dregs * DREG_PRICE} 香火）</button>
            </div>
          </div>
        </>
      ) : (
        <>
          <p className="muted">
            播种花费种子费，2–4 天后成熟，采收 +2 份药材；跨月保留，不随月份清空。
          </p>
          <div className="card" style={{ marginBottom: 12 }}>
            <div className="title">播种 · 选药材</div>
            <div className="actions" style={{ alignItems: 'center' }}>
              <select value={selectedHerb} onChange={e => setSelectedHerb(e.target.value)}
                style={{ padding: 6, fontFamily: 'var(--font)' }}>
                {HERBS.map(h => <option key={h.id} value={h.id}>{h.name}（种子 {h.seedCost ?? Math.ceil(h.cost * 0.5)} 香火，{h.growthDays ?? 3} 天）</option>)}
              </select>
              <span className="muted">选中后点下方空地播种</span>
            </div>
          </div>
          <div className="grid-3">
            {state.garden.map((plot, i) => {
              const herb = plot.herbId ? getHerb(plot.herbId) : null;
              const left = daysToReady(state, plot);
              const ready = !!herb && left === 0;
              const stage = gardenStage(state, plot);
              const stageImg = gardenImageName(stage);
              return (
                <div className="card garden-plot" key={i} data-testid={`garden-plot-${i + 1}`}>
                  <div className="garden-plot-body">
                    <div className="title" style={{ margin: 0, marginBottom: 6 }}>药圃 {i + 1}</div>
                    <div className="meta">
                      {herb ? (
                        <>
                          种植：{herb.name}<br />
                          {ready ? <span style={{ color: 'var(--green)' }}>已成熟，可采收</span> : `还需 ${left} 天成熟`}
                        </>
                      ) : <span className="muted">空地 · 点击播种</span>}
                    </div>
                    <div className="actions" style={{ marginTop: 8 }}>
                      {herb ? (
                        <button className="small" disabled={!ready} onClick={() => { playSfx('harvest'); dispatch({ type: 'HARVEST_PLOT', plotIndex: i }); }}>采收 +2</button>
                      ) : (
                        <button className="small" disabled={state.resources.clean < (getHerb(selectedHerb).seedCost ?? 0)}
                          onClick={() => dispatch({ type: 'PLANT_HERB', plotIndex: i, herbId: selectedHerb })}>播种</button>
                      )}
                    </div>
                  </div>
                  <AssetImage name={stageImg} className="garden-plot-image"
                    alt={stage === 'empty' ? '空地' : stage === 'seed' ? '种子' : stage === 'leaf' ? '长叶' : '结果'} />
                </div>
              );
            })}
          </div>
          <p className="muted" style={{ marginTop: 12 }}>当前 {monthLabel(state.month)}，药圃成熟按绝对天数计算，跨月继续生长。</p>
        </>
      )}
    </div>
  );
}
