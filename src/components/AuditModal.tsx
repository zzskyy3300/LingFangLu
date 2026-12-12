import { useState } from 'react';
import type { GameState, ContractFaction, MonthLogEntry } from '../types/game';
import type { AuditResult } from '../engine/economy';
import { monthLabel, getStage, ASSISTANT } from '../engine/data';
import { assetUrl, MODAL_ART, modalArtVar } from '../engine/newAssets';
import { useAnim } from '../utils/prefs';

interface Props {
  state: GameState;
  result: AuditResult;
  onClose: () => void;
}

const FACTIONS: { key: ContractFaction; label: string }[] = [
  { key: 'sect', label: '拾云观' },
  { key: 'guild', label: '凡人商会' },
  { key: 'ghost', label: '鬼市' }
];

/** v2.43 V43-14/15：月志文本里的结构化数值，统一按「标签 数字」解析，不另加存档字段 */
function numAfter(text: string, re: RegExp): number {
  const m = re.exec(text);
  return m ? (Number(m[1]) || 0) : 0;
}

interface DiscipleRow {
  name: string;
  actions: number;
  purchase: number;
  brew: number;
  deliver: number;
  cause: number;
  share: number;
  fee: number;
}

function aggregateTrusteeship(chronicle: MonthLogEntry[]): DiscipleRow[] {
  const rows = new Map<string, DiscipleRow>();
  const rowOf = (name: string) => {
    let row = rows.get(name);
    if (!row) {
      row = { name, actions: 0, purchase: 0, brew: 0, deliver: 0, cause: 0, share: 0, fee: 0 };
      rows.set(name, row);
    }
    return row;
  };
  for (const e of chronicle) {
    if (e.title !== '托管' && e.title !== '托管月费' && e.title !== '运货送达') continue;
    const name = String(e.choice ?? '').split(' · ')[0];
    if (!name) continue;
    const row = rowOf(name);
    const text = String(e.result ?? '');
    const fee = numAfter(text, /月费\s*-\s*(\d+(?:\.\d+)?)/);
    if (fee > 0) { row.fee += fee; continue; }
    row.share += numAfter(text, /分成\s*(\d+(?:\.\d+)?)/);
    row.cause += numAfter(text, /因果\s*\+\s*(\d+(?:\.\d+)?)/);
    const value = numAfter(text, /估值\s*(\d+(?:\.\d+)?)/);
    if (e.title === '运货送达') row.deliver += value;
    else if (String(e.choice).includes('采购')) row.purchase += value;
    else if (String(e.choice).includes('开炉')) row.brew += value;
    row.actions += 1;
  }
  return [...rows.values()].sort((a, b) => a.name.localeCompare(b.name, 'zh'));
}

function factionRows(chronicle: MonthLogEntry[], contracts: GameState['contracts']) {
  return FACTIONS.map(f => {
    const matched = chronicle.filter(e => /抵达$/.test(e.title)
      && contracts.some(c => c.faction === f.key && c.title === e.title.replace(/抵达$/, '')));
    const tainted = matched.reduce((s, e) => s + numAfter(String(e.result), /因果\s*\+\s*(\d+)/), 0);
    const karma = matched.reduce((s, e) => {
      const title = e.title.replace(/抵达$/, '');
      const ct = contracts.find(c => c.faction === f.key && c.title === title);
      return s + (ct?.karmaGain ?? 0);
    }, 0);
    return { ...f, count: matched.length, tainted, karma };
  });
}

export function AuditModal({ state, result, onClose }: Props) {
  const auditMonth = state.month - 1;
  const stageDef = getStage(state.stage);
  // v2.39 V39-21：托管月费不足被救济不再静默
  const reliefNote = String(state.flags.pendingReliefAtAudit ?? '');
  // v2.32 V32-19/20：四区场景 + 阿墨总结 + 明细折叠（原文保留，不删）
  const animOn = useAnim();
  // v2.33 V33-09：三态 —— 演出中 / 淡出中 / 已收起
  // 演出时长维持 2.2 秒不变（下方 --d = i * 0.5s 原样保留）
  const [sceneState, setSceneState] = useState<'play' | 'fading' | 'hidden'>('play');
  const [expanded, setExpanded] = useState(false);
  const showScene = animOn && sceneState !== 'hidden';
  const fading = sceneState === 'fading';

  // 四区飘字全部取现有状态，不另算收益
  const brewing = (state.alchemyLog ?? []).filter(e => e.month === auditMonth).length;
  const planting = (state.garden ?? []).filter(p => p.herbId).length;
  const inTransit = (state.shipments ?? []).filter(s => !s.failed).length;
  // v2.43 V43-14/15：账期快照在推进月份前已截取，聚合必须用 result.chronicle
  // （state.monthLog 此时已清零，直接读会得到空账）
  const chronicle = result.chronicle ?? [];
  const trusteeLedger = aggregateTrusteeship(chronicle);
  const factionSummary = factionRows(chronicle, state.contracts);
  const trustTotal = trusteeLedger.reduce((acc, r) => ({
    actions: acc.actions + r.actions,
    purchase: acc.purchase + r.purchase,
    brew: acc.brew + r.brew,
    deliver: acc.deliver + r.deliver,
    cause: acc.cause + r.cause,
    share: acc.share + r.share,
    fee: acc.fee + r.fee
  }), { actions: 0, purchase: 0, brew: 0, deliver: 0, cause: 0, share: 0, fee: 0 });
  // v2.35 V35-01：emoji 换成水墨小插画（原来写死在代码里的 emoji 被当成"表情包"）。
  // 注意：--d = i * 0.5s 与 auditScenePop .7s 一行未动，整段演出仍是 2.2 秒。
  const scenes = [
    { img: 'audit_scene_01.png', label: '灵田', text: `${planting} 块在种` },
    { img: 'audit_scene_02.png', label: '丹炉', text: `炼 ${brewing} 炉` },
    { img: 'audit_scene_03.png', label: '货架', text: `在途 ${inTransit} 批` },
    { img: 'audit_scene_04.png', label: '账房', text: `评分 ${result.score}` },
  ];

  return (
    <div className="modal-backdrop">
      <div className="modal wide" data-art="1" data-kind="confirm"
        style={modalArtVar(MODAL_ART.audit) as React.CSSProperties}>
        <h2>{monthLabel(auditMonth)} · 月末账期</h2>
        {/* v2.32 V32-19：坊内四区场景依次跳动（约 2~3 秒） */}
        {showScene && (
          <>
            <p className={`audit-scenes-caption${fading ? ' is-fading' : ''}`}>本月坊内四区概况</p>
            <div className={`audit-scenes${fading ? ' is-fading' : ''}`} data-testid="audit-scenes">
              {scenes.map((sc, i) => (
                <div key={sc.label} className="audit-scene"
                  style={{ ['--d' as string]: `${i * 0.5}s` } as React.CSSProperties}>
                  <img className="audit-scene-icon" src={assetUrl(sc.img)} alt="" />
                  <span className="audit-scene-text">{sc.label} {sc.text}</span>
                </div>
              ))}
            </div>
          </>
        )}
        <div style={{ textAlign: 'center' }}>
          <div className="score-badge">{result.score}</div>
          <div style={{ color: 'var(--gold)', fontSize: 18 }}>{result.rating}</div>
        </div>
        {/* v2.32 V32-19：阿墨一句总结（纯展示） */}
        {showScene && (
          <p className={`audit-assistant-summary${fading ? ' is-fading' : ''}`} data-testid="audit-assistant">
            {ASSISTANT.auditSummary ?? '本月账目已清，公子且看下回分解。'}
          </p>
        )}
        {reliefNote && (
          <div className="warn-text" data-testid="audit-relief-notice" style={{ marginTop: 10 }}>
            托管救济：{reliefNote}
          </div>
        )}
        <div className="divider-line" />

        {/* v2.32 V32-19：三段原文移入 details，默认收起、可展开、不删；巡检读 textContent 仍可取到
            v2.33 V33-09：改为受控单向 —— expanded 是唯一真源，
            summary 的点击直接 setExpanded 取反，不再让 onToggle 回写。 */}
        <details className="audit-details" data-testid="audit-details" open={expanded}>
          <summary onClick={e => { e.preventDefault(); setExpanded(v => !v); }}>展开账期明细</summary>
          {/* v2.33 V33-09：包一层 body/inner，做 grid-template-rows 0fr→1fr 的真实高度过渡 */}
          <div className="audit-details-body">
            <div className="audit-details-inner">
              <h3>考评分明细</h3>
              <div className="result-lines">
                {result.details.map((d, i) => <div key={i}>· {d}</div>)}
              </div>

              <h3 style={{ marginTop: 14 }}>本月流水</h3>
              <div className="result-lines">
                {result.ledger && result.ledger.length
                  ? result.ledger.filter(l => /香火|因果|业障|功德|债务|救急|寄放|月费|罚没|评级/.test(l))
                    .slice(-14).map((l, i) => <div key={i}>· {l}</div>)
                  : <div>本月无明显流水。</div>}
              </div>

              {/* v2.43 V43-15：逐弟子托管盈亏，数据来自本月月志，不新增存档字段 */}
              <h3 style={{ marginTop: 14 }}>托管盈亏（按弟子分列）</h3>
              {trusteeLedger.length ? (
                <>
                  <div className="result-lines" data-testid="audit-trustee-ledger">
                    {trusteeLedger.map(r => {
                      const net = Math.round(r.purchase + r.brew + r.cause * 0.8 - r.share - r.fee);
                      return (
                        <div key={r.name}>
                          · {r.name}：{r.actions} 次动作 · 采购 {r.purchase} / 开炉 {r.brew} / 运货估值 {r.deliver}
                          · 因果 +{r.cause} · 分成 {r.share.toFixed(1)} · 月费 {r.fee}
                          · 参考净额 {net >= 0 ? '+' : ''}{net}
                        </div>
                      );
                    })}
                    <div>
                      · 合计：{trustTotal.actions} 次动作 · 采购 {trustTotal.purchase} / 开炉 {trustTotal.brew}
                      / 运货估值 {trustTotal.deliver} · 因果 +{trustTotal.cause} · 分成 {trustTotal.share.toFixed(1)}
                      · 月费 {trustTotal.fee} · 参考净额 {(() => {
                        const net = Math.round(trustTotal.purchase + trustTotal.brew + trustTotal.cause * 0.8
                          - trustTotal.share - trustTotal.fee);
                        return `${net >= 0 ? '+' : ''}${net}`;
                      })()}
                    </div>
                  </div>
                  <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                    因果按 0.8 折算香火参考值，实际兑换受功德堂月额度限制；采购 / 开炉为入库估值，非现金到账。
                  </div>
                </>
              ) : (
                <div className="result-lines"><div>本月无托管产出。</div></div>
              )}

              <h3 style={{ marginTop: 14 }}>本月纪事</h3>
              <div className="result-lines">
                {result.chronicle && result.chronicle.length
                  ? result.chronicle.map((e, i) => (
                    <div key={i}>· 第{e.day}天　{e.title}　【{e.choice}】　{e.result}</div>
                  ))
                  : <div>本月平静，无大事发生。</div>}
              </div>

              {/* v2.43 V43-14：三势力代价汇总，避免只挑价高的鬼市做 */}
              <h3 style={{ marginTop: 14 }}>本月各势力收支</h3>
              <div className="result-lines" data-testid="audit-faction-flow">
                {factionSummary.map(f => (
                  <div key={f.key}>· {f.label}：履约 {f.count} 单 · 因果 +{f.tainted} · 业障 +{f.karma}</div>
                ))}
              </div>
            </div>
          </div>
        </details>

        <div className="divider-line" />
        <div className="meta">
          证据 {state.evidence.length}/3 · 坊市身份 {state.marketRank} · 宗门编制 {state.sectRank}
          · 当前第{state.stage}幕「{stageDef.name}」
        </div>
        <div className="actions">
          {/* v2.37 V37-09：中间「展开账期明细」一旦展开（expanded=true），底部这个按钮自动消失，
              只留「继续第X月」；未展开时仍保留，用于跳过四区演出并展开明细。 */}
          {animOn && sceneState === 'play' && !expanded && (
            /* v2.33 V33-09：文案改「展开明细」；不写 title 提示（依据答复 D 的文案口径） */
            <button className="ghost" data-testid="audit-skip-anim" onClick={() => {
              // 淡出 320ms 后再从 DOM 移除，保证有淡出过程；布局不跳由 CSS 的 min-height 占位保证
              setSceneState('fading');
              setExpanded(true);
              window.setTimeout(() => setSceneState('hidden'), 320);
            }}>
              展开明细
            </button>
          )}
          <button onClick={onClose}>继续{monthLabel(state.month)}</button>
        </div>
        <p className="muted" style={{ marginBottom: 0 }}>结算后自动存档。账期已推进至 {monthLabel(state.month)}。</p>
      </div>
    </div>
  );
}
