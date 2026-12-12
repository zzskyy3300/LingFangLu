import { useEffect, useState } from 'react';
import type { GameState } from '../types/game';
import { AssetImage } from './AssetImage';
import { ProductIcon } from './ProductIcon';
import { buyerImageName, weatherIconName } from '../engine/assetNames';
import {
  factionName, qualityName, effectName, getProductDef, getHerb, getHeat,
  RECIPES, monthLabel, evidenceName, weatherOf
} from '../engine/data';
import { displayName } from '../engine/codex';
import { pendingDecisionLabel } from '../engine/state';

interface Props {
  state: GameState;
  onNavigate: (page: string) => void;
  tab: 'customer' | 'goods' | 'karma' | 'alchemy';
  onTab: (tab: 'customer' | 'goods' | 'karma' | 'alchemy') => void;
  /** v2.21 CR-05：功课学问静修回调 */
  onRest?: (days: number, toMonthEnd?: boolean) => void;
}

type Tab = 'customer' | 'goods' | 'karma' | 'alchemy';

export function AccountRoom({ state, onNavigate, tab, onTab, onRest }: Props) {
  const accepted = state.contracts.filter(c => c.status === 'accepted');
  const { weather, tempMod } = weatherOf(state.month);
  const weatherHint = tempMod > 0 ? '炉温 +10%，成丹率 +5%'
    : tempMod < 0 ? '炉温 -10%，成丹率 -5%' : '炉温持平';
  const recentLogs = state.log.slice(-5).reverse();
  // v2.33 V33-06：解除 pendingKey 禁用 —— 静修遇事弹窗，处理后自动续跑（需求第 2 条）
  const restDisabled = state.phase !== 'playing' || !onRest;
  // v2.49 V49-04：静修不再因挂起硬拦——引擎会把请求暂存 restResume，
  // 当前事项处理完自动续跑。这里只保留一条非拦截式提示，告知玩家静修已排定。
  // 判定与引擎共用 pendingDecisionLabel，不新增口径；挂起清掉后提示自动消失。
  const pendingLabel = pendingDecisionLabel(state);
  const [restHint, setRestHint] = useState('');
  useEffect(() => {
    if (!pendingLabel) setRestHint('');
  }, [pendingLabel]);
  const doRest = (days: number, toMonthEnd = false) => {
    setRestHint(pendingLabel
      ? `当前有未处理事项：${pendingLabel}，静修已排定，处理完自动继续。`
      : '');
    onRest?.(days, toMonthEnd);
  };

  return (
    <div>
      {/* v2.12：左侧菜单已上移到 App 的常驻 NavRail，此处只保留玄圃玉内容 */}
      <div className="panel" style={{ position: 'relative', minHeight: 460 }}>
          <div style={{ position: 'relative' }}>
            {tab === 'customer' && (
              <>
                <h2>客卷 · 契约</h2>
                {accepted.length === 0 ? (
                  <div className="muted">尚无已接契约。去榜文墙看看本月有什么委托。</div>
                ) : (
                  accepted.map((c, i) => (
                    // v2.27：一屏只有第一张卡做「贴条」微倾斜，多张一起歪会像排版事故
                    <div className={`card card-with-avatar ${i === 0 ? 'card--pinned' : ''}`} key={c.id} style={{ marginBottom: 8 }}>
                      <AssetImage name={buyerImageName(c.faction)} className="buyer-avatar" alt="买家" />
                      <div>
                        <div className="title">
                          {c.title}
                          {c.loyal && <span className="tag q4" style={{ marginLeft: 6 }}>熟客</span>}
                          {c.highValue && <span className="tag-odd" style={{ marginLeft: 6 }}>高价值</span>}
                        </div>
                        <div className="meta">
                          需求 {getProductDef(c.requiredProduct).name} · 品质≥{qualityName(c.minQuality)} · 数量 {c.quantity}
                          · 酬劳 {c.rewardTainted} 因果灵石 · 交期 {monthLabel(c.dueMonth)}
                        </div>
                      </div>
                    </div>
                  ))
                )}
                <div className="divider-line" />
                <h3>交情与势力</h3>
                <div className="meta">
                  {(['tianTiao', 'magic', 'alliance', 'officials', 'sect'] as const).map(k => (
                    <span key={k} className="tag">{factionName(k)} {state.factions[k]}</span>
                  ))}
                </div>
                <div style={{ marginTop: 12 }}>
                  <button className="small" onClick={() => onNavigate('contract')}>前往榜文墙 →</button>
                </div>
              </>
            )}

            {tab === 'goods' && (
              <>
                <h2>货卷 · 库存</h2>
                {state.products.length === 0 ? (
                  <div className="muted">货卷空空。到炼丹台投料开炉，把成品入库。</div>
                ) : (
                  state.products.map((p, i) => (
                    <div className="card card-with-avatar" key={`${p.id}-${i}`} style={{ marginBottom: 8 }}>
                      <ProductIcon productId={p.id} quality={p.quality} size={48} />
                      <div>
                        <div className="title">
                          {displayName(p, state)}
                          <span className={`tag q${p.quality} ${p.quality === 6 ? 'peerless' : ''}`} style={{ marginLeft: 6 }}>
                            {qualityName(p.quality)}
                          </span>
                        </div>
                        <div className="meta">
                          数量 {p.quantity} · 词条 {p.effects.map((e, n) =>
                            <span key={e} className={e === 'zaore' ? 'effect-bad' : ''}>
                              {n > 0 ? ' / ' : ''}{effectName(e)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
                <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
                  <button className="small" onClick={() => onNavigate('alchemy')}>前往炼丹台 →</button>
                  <button className="small ghost" onClick={() => onNavigate('inventory')}>履约与封装 →</button>
                  <button className="small ghost" onClick={() => onNavigate('courier')}>查看驿传 →</button>
                </div>
              </>
            )}

            {tab === 'karma' && (
              <>
                <h2>因果卷 · 总览</h2>
                <div className="meta" style={{ lineHeight: 2 }}>
                  因果灵石 <b>{state.resources.tainted}</b> · 香火灵石 <b>{state.resources.clean}</b><br />
                  功德 <b>{state.resources.merit}</b> · 业障 <b>{state.resources.karma}</b><br />
                  坊市身份 <b>{state.marketRank}</b> · 宗门编制 <b>{state.sectRank}</b><br />
                  证据 {state.evidence.length}/3{state.evidence.length ? '（' + state.evidence.map(evidenceName).join('、') + '）' : ''}
                  {state.debt && <><br /><span className="warn-text">欠魔门 {state.debt.amount} 香火</span></>}
                </div>
                <div className="divider-line" />
                <h3>玄圃玉流水</h3>
                <div className="log-box">{recentLogs.map((l, i) => <div key={i}>· {l}</div>)}</div>
                <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
                  <button className="small ghost" onClick={() => onNavigate('karma')}>查看势力详情 →</button>
                  <button className="small ghost" onClick={() => onNavigate('contacts')}>查看人脉 →</button>
                </div>
              </>
            )}

            {tab === 'alchemy' && (
              <>
                <h2>丹卷 · 炼丹台</h2>
                <div className="meta">
                  当前天时：<b className="inline-weather">
                    <AssetImage name={weatherIconName(weather, state.month)} className="inline-weather-icon" alt="" />
                    {weather}
                  </b>（{weatherHint}，影响开炉成丹率）。<br />
                  主药定丹 · 辅药提成功率 · 药引改变异 · 火候定品质。<br />
                  当前投料：{state.brew.inputs.length === 0 ? '空'
                    : state.brew.inputs.map(i => getHerb(i.herbId).name).join('、')}
                  {' '}· 火候：{getHeat(state.brew.heat).name}
                </div>
                <div className="recipe-list" style={{ marginTop: 10 }}>
                  {RECIPES.map(r => (
                    <div className="recipe-line recipe-line-icon" key={r.productId}>
                      {/* v2.14 CR-04：丹药名前加丹药图片 */}
                      <ProductIcon productId={r.productId} size={30} showFrame={false} />
                      <b>{getProductDef(r.productId).name}</b>（{getHeat(r.heat).name}）· 主药：
                      {Object.entries(r.main).map(([id, n]) => `${getHerb(id).name}×${n}`).join('、')}
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
                  <button className="small" onClick={() => onNavigate('alchemy')}>进入炼丹台 →</button>
                  <button className="small ghost" onClick={() => onNavigate('herbShop')}>前往药材园 →</button>
                  <button className="small ghost" onClick={() => onNavigate('codex')}>丹方录 →</button>
                </div>
              </>
            )}
          </div>
          {/* v2.21 CR-05：功课学问 · 静修 */}
          <div className="divider-line" />
          <div className="card" data-testid="rest-section" style={{ marginTop: 4 }}>
            <div className="title">功课学问 · 静修</div>
            <div className="meta">
              无事可做时可静修数日，让药圃成熟、运单在途推进。期间若遇需决断之事会弹出窗口。静修不消耗香火，也不额外回复状态。
              {String(state.flags.restSummary ?? '') && <><br /><b>{String(state.flags.restSummary)}</b></>}
              {restHint && <p className="rest-block-hint" data-testid="rest-block-hint">{restHint}</p>}
            </div>
            <div className="actions" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="small" data-testid="rest-1" disabled={restDisabled} onClick={() => doRest(1)}>静修 1 天</button>
              <button className="small" data-testid="rest-3" disabled={restDisabled} onClick={() => doRest(3)}>静修 3 天</button>
              <button className="small" data-testid="rest-10" disabled={restDisabled} onClick={() => doRest(10)}>静修 10 天</button>
              <button className="small ghost" data-testid="rest-end" disabled={restDisabled} onClick={() => doRest(0, true)}>到月底</button>
            </div>
          </div>
      </div>
    </div>
  );
}
