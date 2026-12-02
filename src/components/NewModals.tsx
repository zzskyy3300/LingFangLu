import type { GameState, Shipment, JourneyEvent } from '../types/game';
import { getEvent, getShipmentMethod, getProductDef, HEAT_CONFIG, ODD_RECIPES } from '../engine/data';
import { contractLabel, isContractInTransit, previewArrival, checkDispatch, effectiveRate } from '../engine/contracts';
import { haggleAnchor } from '../engine/contacts';
import { NPC_OF } from '../engine/market';
import { endingRules } from '../engine/endings';
import { MARKER_IMG, MODAL_ART, modalArtVar, eventArt } from '../engine/newAssets';
import { eventVisualOf } from '../engine/eventVisuals';
import { sealName } from '../engine/assetNames';
import { AssetImage } from './AssetImage';

/** 天衡突袭弹窗：打点 / 硬扛 */
export function RaidModal({ onChoose }: { onChoose: (optionId: string) => void }) {
  const ev = getEvent('ev_raid');
  if (!ev) return null;
  const visual = eventVisualOf(ev.id, ev.title);
  return (
    <div className="modal-backdrop">
      <div className="modal" data-art="1" style={modalArtVar(MODAL_ART.stage) as React.CSSProperties}>
        <div className="event-scene" data-testid="event-scene">
          <span className="event-scene-icon" aria-hidden="true">{visual.icon}</span>
          <span className={`event-scene-block ${visual.color}`} aria-hidden="true" />
        </div>
        <h2>{ev.title}</h2>
        <p style={{ lineHeight: 1.9, color: 'var(--ink-soft)' }}>{ev.text}</p>
        <div className="divider-line" />
        <div className="ending-list">
          {ev.options.map((o, i) => (
            <button key={o.id} className="ending-card choice-slip" data-tone={i === 0 ? 'risk' : 'safe'}
              onClick={() => onChoose(o.id)}>{o.label}</button>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * 途中事件弹窗：即时三选一/二选一。
 *
 * v2.33 V33-07：改为**同一个弹窗的两种状态** —— 点选后原地切到结果态，
 * 不再叠第二个模态（用户反馈「点完还要再点一次」）。
 */
export function JourneyEventModal({
  shipment, state, onChoose, resultLines, onResultClose
}: {
  shipment: Shipment; state?: GameState; onChoose: (choiceId: string) => void;
  /** v2.33 V33-07：结果态（点选后原地切换，不再叠第二个模态） */
  resultLines?: string[];
  onResultClose?: () => void;
}) {
  const ev: JourneyEvent | null = shipment.pendingEvent ?? null;
  const inResult = !!resultLines?.length;
  // 结果态：即使 pendingEvent 已清空也要能渲染
  if (!ev && !inResult) return null;
  // v2.32 V32-18：途中事件复用同一套场景图标映射
  const visual = ev ? eventVisualOf(ev.id, ev.title) : null;
  const failed = inResult && resultLines!.some(l => l.includes('运送失败'));
  const title = inResult
    ? `${shipment.lastEventTitle ?? '途中事件'} · 处置结果`
    : `${ev!.title} · 途中急报`;
  return (
    <div className="modal-backdrop">
      <div className="modal" data-art="1" data-kind="urgent"
        style={modalArtVar(eventArt(ev?.id ?? 'ev_road_audit')) as React.CSSProperties}>
        {!inResult && ev && (
          <>
            <div className="event-scene" data-testid="event-scene">
              <span className="event-scene-icon" aria-hidden="true">{visual!.icon}</span>
              <span className={`event-scene-block ${visual!.color}`} aria-hidden="true" />
            </div>
            <h2>{title}</h2>
            <div className="journey-ticket">
              <img src={`${import.meta.env.BASE_URL}assets/final/${MARKER_IMG[shipment.courier] ?? MARKER_IMG.hire}`} alt="运送方式" />
              <span>驿票：{(() => {
                const ct = state?.contracts.find(c => c.id === shipment.contractId);
                return ct ? contractLabel(ct) : '在途运单';
              })()} · 对应运单卡正在呼吸闪动</span>
            </div>
            <p style={{ lineHeight: 1.9, color: 'var(--ink-soft)' }}>{ev.text}</p>
            <div className="divider-line" />
            <div className="ending-list">
              {ev.options.map((o, i) => (
                <button key={o.id} className="ending-card choice-slip"
                  data-tone={i === 0 ? 'risk' : i === 1 ? 'neutral' : 'safe'}
                  onClick={() => onChoose(o.id)}>{o.label}</button>
              ))}
            </div>
          </>
        )}
        {inResult && (
          <>
            <h2>{title}</h2>
            <p style={{ lineHeight: 1.9, color: 'var(--ink-soft)' }} data-testid="journey-result-lines">{resultLines!.join('；')}</p>
            {failed && (
              <p className="muted">货物已全数损失，运单停在原地不再结算。契约保留，可重新炼丹后再次发货。</p>
            )}
            <div className="divider-line" />
            <div className="actions">
              <button className="seal" data-testid="journey-result-continue" onClick={onResultClose}>继续</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** v2.5 CR-04 抵达弹窗：先显示成败与结算明细，议价实时刷新，确认后才真正入账 */
export function ArrivalModal({
  state, shipment, onConfirm, onHaggle
}: {
  state: GameState;
  shipment: Shipment;
  onConfirm: () => void;
  onHaggle: (tier: 0 | 1 | 2) => void;
}) {
  const ct = state.contracts.find(c => c.id === shipment.contractId);
  const method = getShipmentMethod(shipment.courier);
  const canHaggle = shipment.route === 'short'
    && (shipment.contractIds ?? [shipment.contractId]).length === 1
    && !shipment.haggled;
  const reward = ct?.rewardTainted ?? 0;
  const npc = ct ? NPC_OF[ct.faction] : 'official';
  const anchor = haggleAnchor(state, reward, npc);
  const tiers = [anchor, Math.round(anchor * 1.15), Math.round(anchor * 1.3)];

  // 克隆预演：弹窗打开即见结果，点确认前不改动任何状态
  const preview = previewArrival(state, shipment);
  const badge = preview.status === 'success'
    ? { text: '✔ 履约成功', cls: 'arrival-ok' }
    : preview.status === 'discount'
      ? { text: '≈ 折价成交', cls: 'arrival-discount' }
      : { text: '❌ 履约失败', cls: 'arrival-fail' };

  return (
    <div className="modal-backdrop">
      <div className="modal arrival-modal seal-stamped" data-art="1" data-kind="confirm"
        style={modalArtVar(MODAL_ART.audit) as React.CSSProperties}>
        <h2>运单抵达 · {method.name}</h2>
        <p style={{ lineHeight: 1.9, color: 'var(--ink-soft)' }}>
          {ct ? contractLabel(ct) : '在途运单'} 已在第 {shipment.departDay + shipment.totalDays} 天抵达。
          {shipment.note ? `途中：${shipment.note}。` : '一路无事。'}
        </p>
        {/* v2.35 V35-02：成败在发货瞬间按成功率判定，途中事件只改见闻/天数——这里讲清楚 */}
        {typeof shipment.presetRate === 'number' && (
          <p className="muted" style={{ marginTop: -6, fontSize: 12 }}>
            本次成功率 {Math.round(shipment.presetRate * 100)}%（发货时已判定，途中事件不改成败）
          </p>
        )}
        <div className={`arrival-badge ${badge.cls}`} data-testid="arrival-status">{badge.text}</div>
        <div className="arrival-detail">
          <b>结算明细预览</b>
          {preview.detailLines.map((line, i) => <div key={i} className="detail-line">· {line}</div>)}
          {preview.status === 'fail' && (
            <p className="warn-text">失败原因：押运未成——发货时已按成功率判定，本次未成，货物损失、无酬劳入账。</p>
          )}
        </div>
        <p className="muted" style={{ fontSize: 12 }}>以上为预演数值；点「确认结算并关闭」后方才正式入账。</p>

        {canHaggle && (
          <>
            <div className="divider-line" />
            <h3>与买家议价（近路单份）</h3>
            <p className="muted">关系越高越易加价，但失败的议价会损伤人脉。基准价约 {anchor} 因果灵石。选定档位后上方明细会实时刷新。</p>
            <div className="actions" style={{ justifyContent: 'flex-start' }}>
              {([0, 1, 2] as const).map(tier => (
                <button key={tier} className="small ghost" onClick={() => onHaggle(tier)}>
                  {tier === 0 ? '照原价' : tier === 1 ? `加价至 ${tiers[tier]}` : `力争 ${tiers[tier]}`}
                </button>
              ))}
            </div>
            <p className="muted" style={{ fontSize: 12 }}>提示：加价档越高，被拒绝的概率越大。可照原价跳过议价。</p>
          </>
        )}

        <div className="actions">
          <button className="seal" data-testid="arrival-confirm" onClick={onConfirm}>确认结算并关闭</button>
        </div>
      </div>
    </div>
  );
}

/** v2.5 CR-05 阿墨因果积压提醒弹窗（每月最后两天、因果≥100 时一次） */
export function KarmaReminderModal({ tainted, onGoMerit, onDismiss }: {
  tainted: number;
  onGoMerit: () => void;
  onDismiss: () => void;
}) {
  return (
    <div className="modal-backdrop">
      <div className="modal" data-art="1" style={modalArtVar(MODAL_ART.audit) as React.CSSProperties}>
        <h2>阿墨提醒 · 账期将近</h2>
        <p style={{ lineHeight: 1.9, color: 'var(--ink-soft)' }}>
          「还有两天账期结算，手里 <b>{tainted}</b> 因果没转。月底每满 100 记 1 点业障，快去功德堂化浊为清！」
        </p>
        <p className="muted">因果为债，积压生业障；去功德堂可化浊为清、转出香火。</p>
        <div className="divider-line" />
        <div className="actions">
          <button className="ghost" onClick={onDismiss}>知道了</button>
          <button data-testid="karma-go-merit" onClick={onGoMerit}>去功德堂</button>
        </div>
      </div>
    </div>
  );
}

/** v2.5 CR-06 仙盟听证二次确认弹窗：参数清单 + 四结局逐条对照 */
export function HearingConfirmModal({ state, onCancel, onConfirm }: {
  state: GameState;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const rules = endingRules(state);
  const available = rules.filter(r => r.ok);
  return (
    <div className="modal-backdrop">
      <div className="modal hearing-confirm seal-stamped" data-art="1" data-kind="confirm"
        style={modalArtVar(MODAL_ART.stage) as React.CSSProperties}>
        {/* v2.29 CR-47：仙盟印鉴 —— 走 sealName 映射，不硬编码文件名 */}
        <AssetImage name={sealName('xianmeng')} className="modal-seal" alt="仙盟印鉴" />
        <h2>仙盟听证 · 行前确认</h2>
        <p className="muted">踏入听证堂后须当场定局。请先看清自己的账目与可达结局。</p>
        <div className="divider-line" />
        <h3>当前参数</h3>
        <div className="meta" style={{ lineHeight: 1.9 }}>
          证据 <b>{state.evidence.length}</b> · 功德 <b>{state.resources.merit}</b> · 业障 <b>{state.resources.karma}</b><br />
          宗门品阶（编制）<b>{state.sectRank}</b> · 坊市身份 <b>{state.marketRank}</b><br />
          宗门 <b>{state.factions.sect}</b> · 魔门 <b>{state.factions.magic}</b> · 散修盟 <b>{state.factions.alliance}</b> · 天衡司交情 <b>{state.factions.tianTiao}</b>
        </div>
        <div className="divider-line" />
        <h3>四结局要求对照</h3>
        <div className="ending-list" data-testid="hearing-rules">
          {rules.map(r => (
            <div className="card" key={r.id} style={{ marginBottom: 8 }}>
              <div className="title">
                {r.name}
                {r.ok && <span className="tag q2" style={{ marginLeft: 6 }}>可达成</span>}
              </div>
              <div className="meta">
                {r.items.map((it, i) => (
                  <span key={i} className={it.ok ? '' : 'warn-text'} style={{ marginRight: 10 }}>
                    {it.label} {it.current}{it.op}{it.need} {it.ok ? '✔' : '✘'}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
        {available.length === 0 ? (
          <p className="warn-text" style={{ lineHeight: 1.9 }}>
            四结局均不可达：将只能以「残账未清」收尾——证据不足，师叔的名字洗不白，玄圃玉保住但旧案无解。
          </p>
        ) : (
          <p className="muted">当前可达结局：{available.map(r => r.name).join('、')}。</p>
        )}
        <div className="divider-line" />
        <div className="actions">
          <button className="ghost" data-testid="hearing-cancel" onClick={onCancel}>再想想</button>
          <button className="seal" data-testid="hearing-confirm" onClick={onConfirm}>确认进入听证</button>
        </div>
      </div>
    </div>
  );
}

/** 发货弹窗：选方式 + 路线 + 批量勾选 */
export function ShipmentModal({
  state, contractIds, courier, route, escort, onCourier, onRoute, onEscort, onDispatch, onClose, error
}: {
  state: GameState;
  contractIds: string[];
  courier: 'paper' | 'hire' | 'beast';
  route: 'short' | 'long';
  escort: boolean;
  onCourier: (c: 'paper' | 'hire' | 'beast') => void;
  onRoute: (r: 'short' | 'long') => void;
  onEscort: (v: boolean) => void;
  onDispatch: () => void;
  onClose: () => void;
  /** v2.24 CR-04：发货被拒时的明确原因 */
  error?: string;
}) {
  // v2.32 V32-02：天数与成功率与 shipments.json 同源，禁止硬编码旧基准
  const methods = [
    { id: 'paper' as const, name: '纸人信使', cost: '免费' },
    { id: 'hire' as const, name: '雇佣信使', cost: '月费 20' },
    { id: 'beast' as const, name: '灵兽商队', cost: '每次 15' }
  ].map(m => {
    const d = getShipmentMethod(m.id);
    const short = d.daysShort[0] === d.daysShort[1] ? `${d.daysShort[0]}` : `${d.daysShort[0]}–${d.daysShort[1]}`;
    const long = d.daysLong[0] === d.daysLong[1] ? `${d.daysLong[0]}` : `${d.daysLong[0]}–${d.daysLong[1]}`;
    return { ...m, rate: Math.round(d.baseRate * 100), batch: d.batch, days: `近 ${short} / 远 ${long}` };
  });
  // v2.35 V35-02：展示「本次有效成功率」，与引擎 computeRate 同源，不复制公式、不改判定
  const faction = state.contracts.find(c => c.id === contractIds[0])?.faction ?? 'sect';
  const rateMods = [
    route === 'short' ? '近路 −10%' : '',
    state.factions.tianTiao >= 70 && route === 'short' ? '天条≥70 −10%' : '',
    state.resources.merit >= 70 && route === 'short' ? '功绩≥70 +5%' : '',
    faction === 'ghost' ? '鬼市 −5%' : '',
  ].filter(Boolean).join(' · ') || '无修正';
  const fd = HEAT_CONFIG.factionDistance;
  const chosen = methods.find(m => m.id === courier)!;
  // v2.24 CR-04：与引擎同源的发货预检，库存不足直接给出缺口说明
  const check = checkDispatch(state, contractIds);
  const disabled = (courier === 'hire' && !state.courierHired)
    || (courier === 'beast' && state.stage < 2)
    || contractIds.length > chosen.batch
    || (courier === 'beast' && state.resources.clean < 15)
    // v2.3 CR-04：在途契约不可二次发货
    || contractIds.some(id => isContractInTransit(state, id))
    || !check.ok;

  return (
    <div className="modal-backdrop">
      <div className="modal" data-art="1" style={modalArtVar(MODAL_ART.road) as React.CSSProperties}>
        <h2>发货 · 选运货方式</h2>
        <p className="muted">本次发出 {contractIds.length} 份契约：{contractIds.map(id => {
          const c = state.contracts.find(x => x.id === id);
          return c ? getProductDef(c.requiredProduct).name : id;
        }).join('、')}</p>
        <div className="ending-list">
          {methods.map(m => (
            <button key={m.id} className={`ending-card ${courier === m.id ? 'active' : ''}`} onClick={() => onCourier(m.id)}>
              <b>{m.name}</b>
              <span className="muted">本次有效成功率 {Math.round(effectiveRate(state, m.id, route, faction) * 100)}% · {m.cost} · 一次最多 {m.batch} 份 · {m.days} 天</span>
            </button>
          ))}
        </div>
        <p className="muted" style={{ marginTop: 6 }}>
          成功率修正：{rateMods}（基础率 {chosen.rate}%）
        </p>
        <div className="divider-line" />
        <h3>路线</h3>
        <div className="actions" style={{ justifyContent: 'flex-start' }}>
          <button className={route === 'long' ? '' : 'ghost'} onClick={() => onRoute('long')}>远路（安全、较慢）</button>
          <button className={route === 'short' ? '' : 'ghost'} onClick={() => onRoute('short')}>近路（快、稽查高、可议价）</button>
        </div>
        <p className="muted" style={{ marginTop: 8 }}>
          买家远近会影响实际天数：宗门 ×{fd.sect.toFixed(1)} / 商会 ×{fd.guild.toFixed(1)} / 鬼市 ×{fd.ghost.toFixed(1)}（近路最低 3 天，意外延误最高 12 天）
        </p>
        {/* v2.35 V35-05：押送区常驻；不满足条件时置灰并写明原因，不再整块隐藏 */}
        {(() => {
          const esc = state.contracts.find(c => c.id === contractIds[0]);
          const canEscort = contractIds.length === 1 && !!esc?.highValue;
          const isOdd = !!esc && ODD_RECIPES.some(o => o.id === esc.requiredProduct);
          const productLabel = esc ? getProductDef(esc.requiredProduct).name : '指定丹药';
          return (
            <>
              <h3>押送方式</h3>
              <div className="actions" style={{ justifyContent: 'flex-start' }}>
                <button className={escort ? 'ghost' : ''} onClick={() => onEscort(false)}>普通在途</button>
                <button className={escort ? '' : 'ghost'} disabled={!canEscort}
                  title={canEscort ? undefined : '仅单份高价值契约可亲自押送'}
                  onClick={() => onEscort(true)}>亲自押送</button>
              </div>
              <p className="muted" style={{ marginTop: 6 }}>
                {canEscort
                  ? `此单是${productLabel}（解毒丹 / 护脉丹 / 暴烈丹之一）、单份、非奇方，故可亲自押送；途中事件概率降为六成，硬闯 +10%。抵达仍可议价、涨交情。`
                  : contractIds.length > 1
                    ? '亲自押送仅支持单份契约；本次是多份发货，无法押送。'
                    : isOdd
                      ? '奇方单不可亲自押送；只有非奇方的指定丹药单可以。'
                      : `此单是${productLabel}，不在高价值清单（解毒丹 / 护脉丹 / 暴烈丹），不可亲自押送。`}
              </p>
            </>
          );
        })()}
        <div className="actions">
          <button className="ghost" onClick={onClose}>取消</button>
          <button className="seal" disabled={disabled} onClick={onDispatch}>发出运单</button>
        </div>
        {/* v2.24 CR-04：拒绝原因可见 */}
        {(error || !check.ok) && (
          <div className="warn-text" style={{ marginTop: 8 }}>{error || check.reason}</div>
        )}
      </div>
    </div>
  );
}

/** v2.33 V33-10：× 关闭确认窗 —— 回到主界面 / 退出游戏 / 取消 */
export function CloseConfirmModal({ onHome, onQuit, onCancel }: {
  onHome: () => void; onQuit: () => void; onCancel: () => void;
}) {
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal" data-art="1" data-kind="confirm"
        style={modalArtVar(MODAL_ART.stage) as React.CSSProperties}
        onClick={e => e.stopPropagation()}>
        <h2>离开玄圃玉</h2>
        <p className="muted">回到主界面会保存当前进度；退出游戏会保存当前进度后关闭程序。</p>
        <div className="divider-line" />
        <div className="actions">
          <button className="seal" data-testid="close-home" onClick={onHome}>回到主界面</button>
          <button className="ghost" data-testid="close-quit" onClick={onQuit}>退出游戏</button>
          <button className="ghost" data-testid="close-cancel" onClick={onCancel}>取消</button>
        </div>
      </div>
    </div>
  );
}
