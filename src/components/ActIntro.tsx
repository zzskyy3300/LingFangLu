import { useEffect } from 'react';
import { AssetImage } from './AssetImage';
import { actImageName } from '../engine/assetNames';
import { getStage } from '../engine/data';
import { usePref } from '../utils/prefs';
import type { StageId } from '../types/game';

const CN_ACT = ['一', '二', '三', '四', '五'];

/**
 * v2.27 CR-30：幕间插画过场。
 * 进入新一轮幕时先播 2.2 秒插画，再落回账房。
 * 尊重 reduced-motion 与「场景视差与动效」开关：关掉则 0.6 秒快速过。
 */
export function ActIntro({ act, title, note, onDone }: {
  act: StageId;
  title?: string;
  note?: string;
  onDone: () => void;
}) {
  const motion = usePref('sanxiu_motion');
  const stage = getStage(act);

  useEffect(() => {
    const reduce = !motion || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(onDone, reduce ? 600 : 2200);
    return () => window.clearTimeout(t);
  }, [onDone, motion]);

  return (
    <div className="act-intro" onClick={onDone} role="presentation" data-testid="act-intro">
      <AssetImage name={actImageName(act)} alt="" className="act-bg" />
      <div className="act-scrim" />
      <div className="act-text">
        <div className="act-no">第{CN_ACT[Math.min(5, Math.max(1, act)) - 1] ?? act}幕</div>
        <h2 className="act-title">{title ?? stage.name}</h2>
        <p className="act-note">{note ?? stage.hint}</p>
        <div className="act-rule" />
      </div>
    </div>
  );
}
