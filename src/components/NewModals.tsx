import type { GameState, Shipment, JourneyEvent } from '../types/game';
import { getEvent, getShipmentMethod, getProductDef } from '../engine/data';
import { contractLabel, isContractInTransit, previewArrival, checkDispatch } from '../engine/contracts';
import { haggleAnchor } from '../engine/contacts';
import { NPC_OF } from '../engine/market';
import { endingRules } from '../engine/endings';

/** 天衡突袭弹窗：打点 / 硬扛 */
export function RaidModal({ onChoose }: { onChoose: (optionId: string) => void }) {
  const ev = getEvent('ev_raid');
  if (!ev) return null;
  return (
    <div className="modal-backdrop">
      <div className="modal">
        <h2>{ev.title}</h2>
        <p style={{ lineHeight: 1.9, color: 'var(--ink-soft)' }}>{ev.text}</p>
        <div className="divider-line" />
        <div className="ending-list">
          {ev.options.map(o => (
            <button key={o.id} className="ending-card" onClick={() => onChoose(o.id)}>{o.label}</button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** 途中事件弹窗：即时三选一/二选一 */
export function JourneyEventModal({
  shipment, state, onChoose
}: { shipment: Shipment; state?: GameState; onChoose: (choiceId: string) => void }) {
  const ev: JourneyEvent | null = shipment.pendingEvent ?? null;
  if (!ev) return null;
  return (
    <div className="modal-backdrop">
      <div className="modal">
        <h2>{ev.title} · 途中急报</h2>
        <p className="muted" style={{ marginTop: -6 }}>📦 来自运单：{(() => {
          const ct = state?.contracts.find(c => c.id === shipment.contractId);
          return ct ? contractLabel(ct) : '在途运单';
        })()}（左侧浮窗已高亮）</p>
        <p style={{ lineHeight: 1.9, color: 'var(--ink-soft)' }}>{ev.text}</p>
        <div className="divider-line" />
        <div className="ending-list">
          {ev.options.map(o => (
            <button key={o.id} className="ending-card" onClick={() => onChoose(o.id)}>{o.label}</button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** v2.3.3 途中事件结果弹窗：三选一后显示结果，点确认关闭 */
export function JourneyResultModal({ lines, onClose }: { lines: string[]; onClose: () => void }) {
  if (!lines.length) return null;
  const failed = lines.some(l => l.includes('运送失败'));
  return (
    <div className="modal-backdrop">
      <div className="modal">
        <h2>{failed ? '运送失败' : '途中事件 · 处置结果'}</h2>
        <p style={{ lineHeight: 1.9, color: 'var(--ink-soft)' }}>{lines.join('；')}</p>
        {failed && (
          <p className="muted">货物已全数损失，运单停在原地不再结算。契约保留，可重新炼丹后再次发货。</p>
        )}
        <div className="divider-line" />
        <div className="actions">
          <button onClick={onClose}>确认</button>
        </div>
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
      <div className="modal arrival-modal">
        <h2>运单抵达 · {method.name}</h2>
        <p style={{ lineHeight: 1.9, color: 'var(--ink-soft)' }}>
          {ct ? contractLabel(ct) : '在途运单'} 已在第 {shipment.departDay + shipment.totalDays} 天抵达。
          {shipment.note ? `途中：${shipment.note}。` : '一路无事。'}
        </p>
        <div className={`arrival-badge ${badge.cls}`} data-testid="arrival-status">{badge.text}</div>
        <div className="arrival-detail">
          <b>结算明细预览</b>
          {preview.detailLines.map((line, i) => <div key={i} className="detail-line">· {line}</div>)}
          {preview.status === 'fail' && (
            <p className="warn-text">失败原因：货物在途中损失或逾期过久，无酬劳入账。</p>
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
          <button data-testid="arrival-confirm" onClick={onConfirm}>确认结算并关闭</button>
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
      <div className="modal">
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
      <div className="modal hearing-confirm">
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
          <button data-testid="hearing-confirm" onClick={onConfirm}>确认进入听证</button>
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
  const methods = [
    { id: 'paper' as const, name: '纸人信使', rate: 80, cost: '免费', batch: 1, days: '近 2–3 / 远 5–7' },
    { id: 'hire' as const, name: '雇佣信使', rate: 95, cost: '月费 20', batch: 1, days: '近 1–2 / 远 3–4' },
    { id: 'beast' as const, name: '灵兽商队', rate: 98, cost: '每次 15', batch: 3, days: '近 1 / 远 2–3' }
  ];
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
      <div className="modal">
        <h2>发货 · 选运货方式</h2>
        <p className="muted">本次发出 {contractIds.length} 份契约：{contractIds.map(id => {
          const c = state.contracts.find(x => x.id === id);
          return c ? getProductDef(c.requiredProduct).name : id;
        }).join('、')}</p>
        <div className="ending-list">
          {methods.map(m => (
            <button key={m.id} className={`ending-card ${courier === m.id ? 'active' : ''}`} onClick={() => onCourier(m.id)}>
              <b>{m.name}</b>
              <span className="muted">成功率约 {m.rate}% · {m.cost} · 一次最多 {m.batch} 份 · {m.days} 天</span>
            </button>
          ))}
        </div>
        <div className="divider-line" />
        <h3>路线</h3>
        <div className="actions" style={{ justifyContent: 'flex-start' }}>
          <button className={route === 'long' ? '' : 'ghost'} onClick={() => onRoute('long')}>远路（安全、较慢）</button>
          <button className={route === 'short' ? '' : 'ghost'} onClick={() => onRoute('short')}>近路（快、稽查高、可议价）</button>
        </div>
        {contractIds.length === 1 && state.contracts.find(c => c.id === contractIds[0])?.highValue && (
          <>
            <h3>押送方式</h3>
            <div className="actions" style={{ justifyContent: 'flex-start' }}>
              <button className={escort ? 'ghost' : ''} onClick={() => onEscort(false)}>普通在途</button>
              <button className={escort ? '' : 'ghost'} onClick={() => onEscort(true)}>亲自押送（途中事件概率 ×0.6，硬闯 +10%）</button>
            </div>
          </>
        )}
        <div className="actions">
          <button className="ghost" onClick={onClose}>取消</button>
          <button disabled={disabled} onClick={onDispatch}>发出运单</button>
        </div>
        {/* v2.24 CR-04：拒绝原因可见 */}
        {(error || !check.ok) && (
          <div className="warn-text" style={{ marginTop: 8 }}>{error || check.reason}</div>
        )}
      </div>
    </div>
  );
}
