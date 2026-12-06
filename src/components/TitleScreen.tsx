import { useState } from 'react';
import { AssetImage } from './AssetImage';
import { sealName } from '../engine/assetNames';
import { monthLabel } from '../engine/data';
import { saveDir, openSaveFolder, saveAvailable } from '../engine/saveStore';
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
  onDebug: () => void;
}

const phaseLabel: Record<string, string> = {
  prologue: '序幕',
  playing: '经营中',
  hearing: '仙盟听证',
  ending: '已结局',
  office: '仙盟任职'
};

function slotText(s: SaveSlotInfo): string {
  if (!s.month) return '无存档';
  const ending = s.ending ? ` · 结局 ${s.ending}` : '';
  const base = `${s.isAuto ? '每月自动 · ' : ''}${monthLabel(s.month)} · 第${s.act}幕${s.stageName ? `（${s.stageName}）` : ''} · ${phaseLabel[s.phase] ?? s.phase}${ending}`;
  // v2.21 CR-04 / v2.22：游戏内存档日 + 真实保存时间；旧档补记时间会标注「首次识别」
  const day = s.saveDay ? ` · 存档第${s.saveDay}天` : '';
  const time = s.savedAt
    ? ` · ${s.savedAtSource === 'migration' ? '首次识别' : '存档时间'} ${s.savedAt}`
    : ' · 旧档无时间记录';
  const origin = s.isAuto ? ` · 归属槽${s.originSlot}` : '';
  return base + day + time + origin;
}

export function TitleScreen({ slots, endingSnapshots, lastSlot, onNew, onLoad, onLoadSnapshot, onContinue, onLore, onDebug }: Props) {
  const [panel, setPanel] = useState<'main' | 'new' | 'load' | 'snapshot'>('main');
  const [pendingSlot, setPendingSlot] = useState<number | null>(null);
  const last = slots.find(s => s.slot === lastSlot && s.month > 0);
  // v2.21 CR-01：槽 1 空且其他槽也空 → 直接开槽 1；否则进入选槽界面
  const startNew = () => {
    const anySave = slots.some(s => s.slot <= 5 && s.month > 0);
    if (!anySave) { onNew(1); return; }
    setPendingSlot(null);
    setPanel('new');
  };

  return (
    <div className="title-screen">
      {/* v2.27：不再自铺一张 18% 透明度的背景，改由 SceneBackdrop 铺满整屏 */}
      <div className="content">
        <div className="title-title-wrap">
          <h1>散修灵坊录</h1>
          <AssetImage name={sealName('lingfang')} className="title-seal" alt="" />
        </div>
        <div className="version-line">V{__APP_VERSION__}</div>
        <div className="subtitle">流程验证版 · 因果簿第一行</div>

        {panel === 'main' && (
          <div className="buttons">
            {last && (
              <button onClick={onContinue}>继续上次进度（槽位{lastSlot} · {monthLabel(last.month)} · 第{last.act}幕）</button>
            )}
            <button data-testid="title-new-game" onClick={startNew}>新开一局</button>
            <button className="ghost" onClick={() => setPanel('load')}>读档</button>
            {endingSnapshots.length > 0 && (
              <button className="ghost" onClick={() => setPanel('snapshot')}>结局快照</button>
            )}
            <button className="ghost" onClick={onLore}>背景故事</button>
          </div>
        )}

        {panel === 'new' && (
          <div className="slot-panel">
            <h3>选择存档槽位（会覆盖该槽旧档）</h3>
            {slots.map(s => (
              <button key={s.slot} data-testid={`new-slot-${s.slot}`}
                className={`slot-row ${pendingSlot === s.slot ? 'active' : ''} ${s.isAuto ? 'slot-auto' : ''}`}
                disabled={s.isAuto || s.slot === 6}
                onClick={() => setPendingSlot(s.slot)}>
                <b>槽位 {s.slot}{s.isAuto ? '（每月自动）' : ''}</b> · {slotText(s)}
              </button>
            ))}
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
            {slots.map(s => (
              <button key={s.slot} data-testid={`load-slot-${s.slot}`}
                className={`slot-row ${s.isAuto ? 'slot-auto' : ''}`}
                disabled={!s.month} onClick={() => onLoad(s.slot)}>
                <b>槽位 {s.slot}{s.isAuto ? '（每月自动）' : ''}</b> · {slotText(s)}
              </button>
            ))}
            <div className="buttons">
              <button className="ghost" onClick={() => setPanel('main')}>返回</button>
            </div>
          </div>
        )}

        {panel === 'snapshot' && (
          <div className="slot-panel">
            <h3>结局快照（只看结局时刻，不影响进度存档）</h3>
            {endingSnapshots.map(s => (
              <button key={s.slot} className="slot-row" onClick={() => onLoadSnapshot(s.slot)}>
                <b>槽位 {s.slot}</b> · 结局 {s.ending} · {monthLabel(s.month)} · 功德 {s.merit} · 业障 {s.karma}
              </button>
            ))}
            <div className="buttons">
              <button className="ghost" onClick={() => setPanel('main')}>返回</button>
            </div>
          </div>
        )}

        <p className="muted title-note" style={{ marginTop: 18 }}>
          五个手动存档位 + 一个每月自动存档位；退出游戏或回主菜单会自动存到当前槽位。
        </p>
        {/* v2.38 V38-15：存档目录路径与打开入口；浏览器预览无桥时显示提示 */}
        {saveAvailable() ? (
          <>
            <p className="muted title-note" style={{ marginTop: 10 }} data-testid="title-save-dir">
              存档目录：{saveDir()}
            </p>
            <button className="ghost small" style={{ marginTop: 6 }} data-testid="title-open-save-dir"
              onClick={openSaveFolder}>打开存档文件夹</button>
          </>
        ) : (
          <p className="muted title-note" style={{ marginTop: 10 }}>
            浏览器预览：存档仍在浏览器本地（打开文件夹仅在打包版可用）。
          </p>
        )}
        <button className="ghost small" style={{ marginTop: 16 }} onClick={onDebug}>调试面板</button>
        <p className="muted title-note" style={{ marginTop: 28 }}>
          无固定月数 · 阶段推进 · 五幕 · 四结局
        </p>
        {/* v2.27：版权与制作方从主视觉区移到页脚，主菜单只留标题与操作 */}
        <p className="copyright">
          © ZS. All Rights Reserved. Developed with WorkBuddy.
        </p>
      </div>
    </div>
  );
}
