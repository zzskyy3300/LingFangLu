import { useEffect, useRef, useState } from 'react';
import type { GameState } from '../types/game';
import { getStage, HEAT_CONFIG, monthLabel, weatherOf } from '../engine/data';
import { NoticeBar } from './NoticeBar';
import { heatTooltip } from '../engine/heat';
import { stageProgressText } from '../engine/stages';
import { isBlackMarketDay } from '../engine/blackMarket';
import { useCountUp } from '../hooks/useStagger';
import { AssetImage } from './AssetImage';
import { resIconName, weatherIconName } from '../engine/assetNames';
import { useAnim } from '../utils/prefs';
import lore from '../data/lore.json';

/**
 * v2.6 CR-01：全局常驻信息栏（对应布局图「1」区）。
 * 4 行全部常驻，任何页面切换都不遮挡：
 *   行1 月份/天数/天气/警戒 · 行2 阶段进程 · 行3 资源条 · 行4 证据 + 仙盟听证。
 * 作为 grid 流内元素占位（不覆盖页面内容），sticky 保证滚动时始终可见。
 */
type ResFloat = { key: number; text: string; up: boolean };
/** v2.32 V32-13：资源变化方向（用于挂 res-up / res-down 弹跳 class） */
type ResDir = 'res-up' | 'res-down';

export function GlobalInfoBar({ state, onHearing, onClose, notice }: {
  state: GameState;
  onHearing: () => void;
  /** v2.33 V33-10：× 关闭按钮回调 */
  onClose: () => void;
  notice?: string;
}) {
  // v2.32 V32-13/20：资源弹跳 + 飘字，纯只读展示（本组件不 dispatch、不写 state）
  const animOn = useAnim();
  const [floats, setFloats] = useState<Record<string, ResFloat>>({});
  const [dirs, setDirs] = useState<Record<string, ResDir>>({});
  const prevRes = useRef({ ...state.resources });
  const floatKey = useRef(0);
  useEffect(() => {
    const prev = prevRes.current;
    const diff: Record<string, ResFloat> = {};
    const dirs: Record<string, ResDir> = {};
    (['tainted', 'clean', 'merit', 'karma'] as const).forEach(k => {
      const delta = state.resources[k] - prev[k];
      if (delta !== 0) {
        floatKey.current += 1;
        diff[k] = { key: floatKey.current, text: `${delta > 0 ? '+' : '−'}${Math.abs(delta)}`, up: delta > 0 };
        dirs[k] = delta > 0 ? 'res-up' : 'res-down';
      }
    });
    prevRes.current = { ...state.resources };
    if (!Object.keys(diff).length) return;
    if (!animOn) return;   // 关闭动效：数字照常变化，只是不弹跳、不飘字
    setFloats(f => ({ ...f, ...diff }));
    setDirs(d => ({ ...d, ...dirs }));
    const timer = window.setTimeout(() => {
      setFloats(f => {
        const next = { ...f };
        Object.keys(diff).forEach(k => { delete next[k]; });
        return next;
      });
      setDirs(d => {
        const next = { ...d };
        Object.keys(diff).forEach(k => { delete next[k]; });
        return next;
      });
    }, 1200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.resources, animOn]);

  /** v2.32 V32-13：单项资源的弹跳 class（业障增加额外抖动） */
  const resCls = (k: 'tainted' | 'clean' | 'merit' | 'karma') => {
    const d = dirs[k];
    if (!d) return '';
    const karmaShake = k === 'karma' && d === 'res-up' ? ' karma-shake' : '';
    return ` res-changed ${d}${karmaShake}`;
  };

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
        <span className="gib-weather">
          <AssetImage name={weatherIconName(weather, state.month)} className="gib-weather-icon" alt="" />
          {weather}
        </span>
        <span className="gib-heat" title={heatTooltip()}>
          天衡警戒 <b className={state.heat >= HEAT_CONFIG.threshold ? 'gib-danger' : ''}>{state.heat}</b>
          <small>/{HEAT_CONFIG.threshold}</small>
        </span>
        {/* v2.34 V34-03：× 关闭按钮移到窗口右上角（第 1 行最右端，绝对定位贴 10px）。
            窗口是 frame:false，没有系统标题栏，这个 × 事实承担「关闭窗口」的角色，
            因此位置对齐系统关闭按钮的常规位置。行为与 V33-10 完全一致：三键确认窗。 */}
        <button className="gib-close"
          title="关闭游戏" aria-label="关闭游戏"
          data-testid="gib-close"
          onClick={onClose}>×</button>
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
        <span className={`res${resCls('tainted')}`} title={lore.tooltips.tainted}><AssetImage name={resIconName('tainted')} className="res-icon" alt="" /> 因果 <b>{tainted}</b>
          {floats.tainted && <span key={floats.tainted.key} aria-hidden="true" className={`res-float ${floats.tainted.up ? 'up' : 'down'}`}>{floats.tainted.text}</span>}</span>
        <span className={`res${resCls('clean')}`} title={lore.tooltips.clean}><AssetImage name={resIconName('clean')} className="res-icon" alt="" /> 香火 <b>{clean}</b>
          {floats.clean && <span key={floats.clean.key} aria-hidden="true" className={`res-float ${floats.clean.up ? 'up' : 'down'}`}>{floats.clean.text}</span>}</span>
        <span className={`res${resCls('merit')}`}><AssetImage name={resIconName('merit')} className="res-icon" alt="" /> 功德 <b>{merit}</b>
          {floats.merit && <span key={floats.merit.key} aria-hidden="true" className={`res-float ${floats.merit.up ? 'up' : 'down'}`}>{floats.merit.text}</span>}</span>
        <span className={`res${resCls('karma')}`}><AssetImage name={resIconName('karma')} className="res-icon" alt="" /> 业障 <b>{karma}</b>
          {floats.karma && <span key={floats.karma.key} aria-hidden="true" className={`res-float ${floats.karma.up ? 'up' : 'down'}${floats.karma.up ? '' : ' karma'}`}>{floats.karma.text}</span>}</span>
        {isBlackMarketDay(state.day) && <span className="res black-market-badge">黑市暗涌期</span>}
      </div>

      {/* 行4：证据计数 + 仙盟听证（v2.34 V34-03：× 已上移到第 1 行窗口右上角） */}
      <div className="gib-strip" data-testid="gib-strip">
        <span className="muted">证据 {state.evidence.length}/3</span>
        <span className="muted" data-testid="stage-progress" style={{ marginLeft: 12 }}>{stageProgressText(state)}</span>
        <button className="small"
          style={{ marginLeft: 'auto' }}
          disabled={!canHear}
          title={canHear ? '查看结局要求后申请仙盟听证' : '至少需 2 份证据'}
          data-testid="hearing-open"
          onClick={onHearing}>仙盟听证</button>
      </div>

      {/* v2.28：顶栏下方的即时通知条（深墨底 + 朱砂印块），可关闭、可在设置里关 */}
      <NoticeBar text={notice ?? ''} />
    </header>
  );
}
