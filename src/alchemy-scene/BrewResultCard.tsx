import { useEffect } from 'react';
import type { BrewResult } from './types';
import { DEFAULT_ASSET_BASE, assetUrl, productImageName } from './assets';
import './brew-result-card.css';

export interface BrewResultCardProps {
  result: BrewResult;
  /** 资源基址，与 FurnaceStage 保持一致 */
  assetBase?: string;
  onClose: () => void;
}

const QUALITY_NAME: Record<number, string> = {
  0: '炼丹失败',
  1: '残丹',
  2: '下品',
  3: '中品',
  4: '上品',
  5: '极品',
  6: '绝品',
};

/**
 * 「炼丹情况」结果卡。
 * 与舞台动画同源配色：暗青 + 鎏金，品质用 q1~q6 六档色。
 * 母工程若已有弹窗，可以只取舞台，不引这个组件。
 */
export function BrewResultCard({ result, assetBase = DEFAULT_ASSET_BASE, onClose }: BrewResultCardProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const q = result.quality || 0;
  const badge = QUALITY_NAME[q] ?? '炼丹失败';
  const rows: [string, string][] = [
    ['丹方', result.recipeName ?? '—'],
    ['火候', result.heatName ?? '—'],
    ['成丹率', result.rateText ?? '—'],
    ['品质', q ? `${QUALITY_NAME[q]} · ${q}品` : '—'],
    ['投料', result.ingredientsText ?? '—'],
    ['时日', result.dayText ?? '—'],
  ];

  return (
    <div className="fzr-mask" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="fzr-card" role="dialog" aria-modal="true" aria-label="炼丹情况">
        <div className="fzr-head">
          <h3>炼丹情况</h3>
          <span className={`fzr-badge q${q}`}>{badge}</span>
        </div>

        <div className="fzr-body">
          <div className="fzr-hero">
            {q > 0 ? (
              <img
                className="fzr-icon"
                src={assetUrl(assetBase, productImageName(result.productId))}
                alt=""
              />
            ) : (
              <div className="fzr-icon fzr-icon-fail" aria-hidden="true">灰</div>
            )}
            <div>
              <div className="fzr-name">{result.productName ?? '—'}</div>
              <div className="fzr-desc">{result.desc ?? ''}</div>
            </div>
          </div>

          <div className="fzr-grid">
            {rows.map(([k, v]) => (
              <div className="fzr-cell" key={k}>
                <span className="k">{k}</span>
                <span className="v">{v}</span>
              </div>
            ))}
          </div>

          <div className="fzr-effects">
            <div className="k">丹药特性</div>
            <div className="fzr-chips">
              {(result.effects ?? []).length === 0 && <span className="fzr-chip">无</span>}
              {(result.effects ?? []).map((e, i) => (
                <span className={`fzr-chip${result.effectsWarn ? ' warn' : ''}`} key={i}>{e}</span>
              ))}
            </div>
          </div>
        </div>

        <div className="fzr-foot">
          <button className="fzr-btn" onClick={onClose}>收 丹</button>
        </div>
      </div>
    </div>
  );
}
