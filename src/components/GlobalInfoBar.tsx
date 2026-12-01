import type { GameState } from '../types/game';
import { getStage, HEAT_CONFIG, monthLabel, weatherOf } from '../engine/data';
import { heatTooltip } from '../engine/heat';
import { stageProgressText } from '../engine/stages';
import { isBlackMarketDay } from '../engine/blackMarket';
import { useCountUp } from '../hooks/useStagger';
import lore from '../data/lore.json';

/**
 * v2.6 CR-01：全局常驻信息栏（对应布局图「1」区）。
 * 4 行全部常驻，任何页面切换都不遮挡：
 *   行1 月份/天数/天气/警戒 · 行2 阶段进程 · 行3 资源条 · 行4 证据 + 仙盟听证。
 * 作为 grid 流内元素占位（不覆盖页面内容），sticky 保证滚动时始终可见。
 */
export function GlobalInfoBar({ state, onHearing }: {
  state: GameState;
  onHearing: () => void;
}) {
  const { weather } = weatherOf(state.month);
  const canHear = state.evidence.length >= 2;
  // v2.27：资源数字滚动（420ms 三次方缓出，reduced-motion 下直出终值）
  const tainted = useCountUp(state.resources.tainted);
  const clean = useCountUp(state.resources.clean);
  const merit = useCountUp(state.resources.merit);
  const karma = useCountUp(state.resources.karma);
  return (
    <header className="global-info-bar on-scene" data-testid="global-info-bar">
      <div className="gib-row gib-row-1">
        <span>{monthLabel(state.month)}</span>
        <span>第 {state.day}/30 天</span>
        <span>{weather}</span>
        <span className="gib-heat" title={heatTooltip()}>
          天衡警戒 <b className={state.heat >= HEAT_CONFIG.threshold ? 'gib-danger' : ''}>{state.heat}</b>
          <small>/{HEAT_CONFIG.threshold}</small>
        </span>
      </div>
      <div className="gib-row gib-row-2">
        <span>阶段进程：</span>
        {[1, 2, 3, 4, 5].map(n => (
          <span key={n} className={`stage-dot ${n <= state.stage ? 'done' : ''}`}>第{n}幕</span>
        ))}
        <span className="muted">· {getStage(state.stage).name}</span>
      </div>

      {/* 行3：带边框资源条 */}
      <div className="gib-topbar" data-testid="gib-topbar">
        <span className="brand">散修灵坊录</span>
        <span className="res" title={lore.tooltips.tainted}><i className="res-icon tainted" /> 因果 <b>{tainted}</b></span>
        <span className="res" title={lore.tooltips.clean}><i className="res-icon clean" /> 香火 <b>{clean}</b></span>
        <span className="res"><i className="res-icon merit" /> 功德 <b>{merit}</b></span>
        <span className="res"><i className="res-icon karma" /> 业障 <b>{karma}</b></span>
        {isBlackMarketDay(state.day) && <span className="res black-market-badge">黑市暗涌期</span>}
      </div>

      {/* 行4：证据计数 + 仙盟听证 */}
      <div className="gib-strip" data-testid="gib-strip">
        <span className="muted">证据 {state.evidence.length}/3</span>
        <span className="muted" data-testid="stage-progress" style={{ marginLeft: 12 }}>{stageProgressText(state)}</span>
        <button className="small" style={{ marginLeft: 'auto' }}
          disabled={!canHear}
          title={canHear ? '查看结局要求后申请仙盟听证' : '至少需 2 份证据'}
          data-testid="hearing-open"
          onClick={onHearing}>仙盟听证</button>
      </div>
    </header>
  );
}
