import { useState } from 'react';
import { AssetImage } from './AssetImage';
import { sealName, titleWordmarkName } from '../engine/assetNames';
import { monthLabel } from '../engine/data';
import { endingDisplayName } from '../engine/endings';
import type { SaveSlotInfo, EndingSnapshotInfo } from '../types/game';

interface Props {
  slots: SaveSlotInfo[];
  endingSnapshots: EndingSnapshotInfo[];
  lastSlot: number;
  onNew: (slot: number) => void;
  onLoad: (slot: number) => void;
  onLoadSnapshot: (slot: number) => void;
  onContinue: () => void;
  onLore: () => void;
  onExit: () => void;
}

const phaseLabel: Record<string, string> = {
  prologue: '序幕',
  playing: '经营中',
  hearing: '仙盟听证',
  ending: '已结局',
  office: '仙盟任职'
};

function slotText(s: SaveSlotInfo, showAutoLabel = true): string {
  if (!s.month) return '无存档';
  const ending = s.ending ? ` · 结局 ${endingDisplayName(s.ending)}` : '';
  const base = `${s.isAuto && showAutoLabel ? '跨月快照 · ' : ''}${monthLabel(s.month)} · 第${s.act}幕${s.stageName ? `（${s.stageName}）` : ''} · ${phaseLabel[s.phase] ?? s.phase}${ending}`;
  // v2.21 CR-04 / v2.22：游戏内存档日 + 真实保存时间；旧档补记时间会标注「首次识别」
  const day = s.saveDay ? ` · 存档第${s.saveDay}天` : '';
  const time = s.savedAt
    ? ` · ${s.savedAtSource === 'migration' ? '首次识别' : '存档时间'} ${s.savedAt}`
    : ' · 旧档无时间记录';
  const origin = s.isAuto ? ` · 归属槽${s.originSlot}` : '';
  return base + day + time + origin;
}

export function TitleScreen({ slots, endingSnapshots, lastSlot, onNew, onLoad, onLoadSnapshot, onContinue, onLore, onExit }: Props) {
  const [panel, setPanel] = useState<'main' | 'new' | 'load' | 'snapshot'>('main');
  const [pendingSlot, setPendingSlot] = useState<number | null>(null);
  const last = slots.find(s => s.slot === lastSlot && s.month > 0);
  // v2.44 V44-08：手动槽与自动槽分离；只显示「有档手动槽 + 一个末尾新空槽」，无中间空档
  const manualSlots = slots.filter(s => !s.isAuto);
  const autoSlot = slots.find(s => s.isAuto) ?? null;
  const shownSlots = [
    ...manualSlots.filter(s => s.month > 0),
    ...manualSlots.filter(s => s.month === 0).slice(0, 1)
  ];
  // v2.21 CR-01：无任一手动槽有档 → 直接开槽 1；否则进入选槽界面（v2.44 放宽，不再只判槽 1~5）
  const startNew = () => {
    const anySave = manualSlots.some(s => s.month > 0);
    if (!anySave) { onNew(1); return; }
    setPendingSlot(null);
    setPanel('new');
  };

  return (
    <div className="title-screen">
      {/* v2.27：不再自铺一张 18% 透明度的背景，改由 SceneBackdrop 铺满整屏 */}
      <div className="content">
        <div className="title-title-wrap">
          {/* v2.44 V44-10：标题由文字改为毛笔字图片（964×215，含米白描边），1:1 渲染 */}
          <AssetImage name={titleWordmarkName()} className="title-wordmark" alt="散修灵坊录" />
          <AssetImage name={sealName('lingfang')} className="title-seal" alt="" />
        </div>
        <div className="version-line">V{__APP_VERSION__}</div>
        <div className="subtitle">预览版</div>

        {panel === 'main' && (
          <div className="buttons">
            {last && (
              <button onClick={onContinue}>继续上次进度</button>
            )}
            <button data-testid="title-new-game" onClick={startNew}>新开一局</button>
            <button className="ghost" onClick={() => setPanel('load')}>读档</button>
            {endingSnapshots.length > 0 && (
              <button className="ghost" onClick={() => setPanel('snapshot')}>结局快照</button>
            )}
            <button className="ghost" onClick={onLore}>背景故事</button>
            {/* v2.44 V44-07：首页退出游戏按钮；首页不加 ×，游戏内顶栏 gib-close × 原样保留 */}
            <button className="danger" data-testid="title-exit" onClick={onExit}>退出游戏</button>
          </div>
        )}

        {panel === 'new' && (
          <div className="slot-panel">
            <h3>选择存档槽位（会覆盖该槽旧档）</h3>
            <div className="slot-scroll">
              {shownSlots.map(s => (
                <button key={s.slot} data-testid={`new-slot-${s.slot}`}
                  className={`slot-row ${pendingSlot === s.slot ? 'active' : ''}`}
                  onClick={() => setPendingSlot(s.slot)}>
                  <b>槽位 {s.slot}</b> · {slotText(s)}
                </button>
              ))}
            </div>
            {/* v2.44 V44-08：自动进度独立固定最底，不参与滚动、不在手动槽框内 */}
            {autoSlot && <div className="auto-slot-dock">
              <div className="slot-row slot-auto" data-testid="auto-slot-row">
                <b>跨月快照 · 自动进度</b> · {slotText(autoSlot, false)}
              </div>
            </div>}
            <div className="buttons">
              <button disabled={pendingSlot === null}
                onClick={() => { if (pendingSlot !== null) onNew(pendingSlot); }}>
                确认新开（槽位 {pendingSlot ?? '-'}）
              </button>
              <button className="ghost" onClick={() => setPanel('main')}>返回</button>
            </div>
          </div>
        )}

        {panel === 'load' && (
          <div className="slot-panel">
            <h3>读取进度</h3>
            <div className="slot-scroll">
              {shownSlots.map(s => (
                <button key={s.slot} data-testid={`load-slot-${s.slot}`}
                  className="slot-row"
                  disabled={!s.month} onClick={() => onLoad(s.slot)}>
                  <b>槽位 {s.slot}</b> · {slotText(s)}
                </button>
              ))}
            </div>
            {/* v2.44 V44-08：自动进度独立固定最底，可点击读取自动槽 */}
            {autoSlot && <div className="auto-slot-dock">
              <button className="slot-row slot-auto" data-testid="auto-slot-row"
                disabled={!autoSlot.month} onClick={() => onLoad(autoSlot.slot)}>
                <b>跨月快照 · 自动进度</b> · {slotText(autoSlot, false)}
              </button>
            </div>}
            <div className="buttons">
              <button className="ghost" onClick={() => setPanel('main')}>返回</button>
            </div>
          </div>
        )}

        {panel === 'snapshot' && (
          <div className="slot-panel">
            <h3>结局存档（只读）</h3>
            {endingSnapshots.map(s => (
              <button key={s.slot} data-testid={`snapshot-slot-${s.slot}`} className="slot-row" onClick={() => onLoadSnapshot(s.slot)}>
                <b>槽位 {s.slot}</b> · 结局 {endingDisplayName(s.ending)} · {monthLabel(s.month)} · 阶段 {s.stage} · 功德 {s.merit} · 业障 {s.karma} · {s.savedAt} · <em>只读</em>
              </button>
            ))}
            <div className="buttons">
              <button className="ghost" onClick={() => setPanel('main')}>返回</button>
            </div>
          </div>
        )}

        {/* v2.50 预览版 P-V01/P-V06：首页调试与打开存档目录入口均不渲染；版权行保留 */}
        {/* v2.27：版权与制作方从主视觉区移到页脚，主菜单只留标题与操作 */}
        <p className="copyright">
          © ZS. All Rights Reserved. Developed with WorkBuddy.
        </p>
      </div>
    </div>
  );
}
