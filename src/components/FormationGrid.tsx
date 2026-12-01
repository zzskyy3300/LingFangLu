import { useState } from 'react';
import type { GameState } from '../types/game';
import { COMPONENTS, elementName, getMonthConfig, weatherOf } from '../engine/data';
import { previewFormation, checkApprentice } from '../engine/formation';
import { AssetImage } from './AssetImage';
import { componentImageName } from '../engine/assetNames';

interface Props {
  state: GameState;
  onPlace: (index: number, componentId: string) => void;
  onClear: (index: number) => void;
  onCraft: () => void;
  onBack: () => void;
}

export function FormationGrid({ state, onPlace, onClear, onCraft, onBack }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const preview = previewFormation(state);
  const apprentice = checkApprentice(state);

  const handleCell = (index: number) => {
    if (selected) {
      onPlace(index, selected);
      setSelected(null);
    } else {
      onClear(index);
    }
  };

  return (
    <div className="panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>灵脉图 · 九宫布阵</h2>
        <span className="tag">天时：{weatherOf(state.month).weather}{getMonthConfig(state.month).formationBonusMultiplier ? ' ×2' : ''}</span>
        <span style={{ flex: 1 }} />
        <button className="ghost small" onClick={onBack}>← 返回玄圃玉</button>
      </div>

      <div className="formation-wrap">
        <div>
          <div className="formation-grid">
            {(state.formation ?? []).map(cell => {
              const comp = cell.componentId
                ? COMPONENTS.find(c => c.id === cell.componentId)
                : undefined;
              return (
                <div
                  key={cell.index}
                  className={`formation-cell ${comp ? 'selected' : ''}`}
                  onClick={() => handleCell(cell.index)}
                  onDragOver={e => e.preventDefault()}
                  onDrop={e => {
                    e.preventDefault();
                    const id = e.dataTransfer.getData('text/plain');
                    if (id) onPlace(cell.index, id);
                  }}
                  title={comp ? '点击清空该格' : '放置组件'}
                >
                  <span className="elem">{elementName(cell.element)}</span>
                  {comp && (
                    <>
                      <AssetImage
                        name={componentImageName(comp.id)}
                        className="formation-comp-img"
                        alt=""
                      />
                      <span className="comp">{comp.name}</span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
          <p className="muted" style={{ marginTop: 8 }}>
            先选组件，再点格子；也可直接拖拽。点击已有组件的格子可清空。
          </p>
        </div>

        <div>
          <h3>组件栏（免费 · 无限取用）</h3>
          <div className="component-bar">
            {COMPONENTS.map(c => (
              <div
                key={c.id}
                className={`component-chip ${selected === c.id ? 'selected' : ''}`}
                draggable
                onDragStart={e => e.dataTransfer.setData('text/plain', c.id)}
                onClick={() => setSelected(selected === c.id ? null : c.id)}
              >
                <AssetImage name={componentImageName(c.id)} className="component-chip-img" alt="" />
                <span className="component-chip-text">
                  {c.name} <span className="muted">[{elementName(c.element)}]</span>
                </span>
              </div>
            ))}
          </div>

          <div className="divider-line" />
          <AssetImage
            name="bg_formation.webp"
            alt="九宫阵盘"
            style={{ width: '100%', height: 120, objectFit: 'cover', borderRadius: 3 }}
          />

          <div className="divider-line" />
          <h3>灵仆分工</h3>
          <div className={apprentice.ok ? 'tag q2' : 'tag'} style={{ display: 'inline-block' }}>
            {apprentice.ok ? '可开炉' : '不可开炉'} · {apprentice.reason}
          </div>
          <div className="muted" style={{ lineHeight: 1.8, marginTop: 6 }}>
            2 种组件需外门灵仆 · 3 种需内门 · 4 种以上需执事。<br />
            可在「灵仆与信使」页花费香火晋升灵仆阶位。
          </div>

          <div className="divider-line" />
          <h3>品质试算</h3>
          {preview.product ? (
            <>
              <div style={{ fontSize: 18, color: 'var(--gold)', fontWeight: 600, marginBottom: 6 }}>
                {preview.product.name} · {preview.product.quality} 品
              </div>
              <div className="muted" style={{ lineHeight: 1.8 }}>
                {preview.lines.map((line, i) => <div key={i}>· {line}</div>)}
              </div>
            </>
          ) : (
            <div className="muted">尚未放置组件</div>
          )}

          <div className="actions" style={{ marginTop: 16, display: 'flex', gap: 8 }}>
            <button onClick={onCraft} disabled={!preview.product || !apprentice.ok}>开炉炼制</button>
            <button className="ghost" onClick={() => (state.formation ?? []).forEach(c => onClear(c.index))}>清空阵盘</button>
          </div>
        </div>
      </div>
    </div>
  );
}
