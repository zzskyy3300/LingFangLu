import { AssetImage } from './AssetImage';
import { assetUrl, MARKER_IMG, ROAD_STRIP } from '../engine/newAssets';
import { useAnim } from '../utils/prefs';

/**
 * v2.28：驿道行旅进度（替代红竖条 + 方框 + emoji）。
 * 底图是 AI 生成的空路驿道，标记用圆形金边精细插画，
 * 下方五枚菱形节点里当前站是朱砂圆点——不用任何条状进度条。
 *
 * v2.33：V33-03 撤掉简版路线图后，这里成了驿传页唯一的行程表达，
 * 因此必须自己接住 V32-20 的「关界面动效」开关 —— 标记的位移过渡属于
 * 七类动效里的「运单移动」，关掉后要立刻落位，不能再慢慢滑过去。
 */
export function JourneyProgress({ pct, courier, compact = false, paused = false, markerImage }: {
  pct: number;
  courier: string;
  compact?: boolean;
  /** v2.32 V32-15：途中事件时标记停住（暂停位移与闪烁） */
  paused?: boolean;
  /** v2.47 V47-04：托管运单用弟子头像覆盖默认运输标记 */
  markerImage?: string;
}) {
  const animOn = useAnim();
  const clamped = Math.max(2, Math.min(98, pct));
  const marker = markerImage ?? MARKER_IMG[courier] ?? MARKER_IMG.hire;
  const nodes = [0, 25, 50, 75, 100];
  return (
    <div className={`journey-route${paused ? ' dock-walker-paused' : ''}${animOn ? '' : ' journey-static'}`}
      data-compact={compact ? 'true' : 'false'}
      style={{ backgroundImage: `url(${assetUrl(ROAD_STRIP)})` }}>
      <AssetImage name={marker} alt="运送方式"
        className={`${paused ? 'dock-walker-paused' : ''}${animOn ? '' : ' journey-static'}`}
        style={{ left: `calc(${clamped}% - 13px)` }} />
      <div className="journey-nodes">
        {nodes.map(n => (
          <i key={n}
            className={`journey-node ${n < clamped ? 'done' : ''} ${Math.abs(n - clamped) <= 12 ? 'now' : ''}`}
            style={{ left: `${n}%` }} />
        ))}
      </div>
    </div>
  );
}
