import { useState } from 'react';
import type { GameState } from '../types/game';
import type { AuditResult } from '../engine/economy';
import { monthLabel, getStage, ASSISTANT } from '../engine/data';
import { assetUrl, MODAL_ART, modalArtVar } from '../engine/newAssets';
import { useAnim } from '../utils/prefs';

interface Props {
  state: GameState;
  result: AuditResult;
  onClose: () => void;
}

export function AuditModal({ state, result, onClose }: Props) {
  const auditMonth = state.month - 1;
  const stageDef = getStage(state.stage);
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

              <h3 style={{ marginTop: 14 }}>本月纪事</h3>
              <div className="result-lines">
                {result.chronicle && result.chronicle.length
                  ? result.chronicle.map((e, i) => (
                    <div key={i}>· 第{e.day}天　{e.title}　【{e.choice}】　{e.result}</div>
                  ))
                  : <div>本月平静，无大事发生。</div>}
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
