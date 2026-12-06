import type { AlchemyResult } from '../types/game';
import { effectName, effectTooltip, getHerb, qualityName } from '../engine/data';
import { ProductIcon } from './ProductIcon';
import { MODAL_ART, modalArtVar } from '../engine/newAssets';
import { useAnim, useOpeningAnim, setPref } from '../utils/prefs';

interface Props {
  result: AlchemyResult;
  onClose: () => void;
  onGoGoods?: () => void;
}

export function AlchemyResultModal({ result, onClose, onGoGoods }: Props) {
  const p = result.product;
  // v2.32 V32-14/20：开炉光效按品质分级（1~2 灰烟 / 3~4 白光 / 5 金光 / 6 绝世 + 微震）
  const animOn = useAnim();
  // v2.38 V38-10：开炉演出展示偏好，默认打钩；只控炉上演出，不动下方 reveal-* 动画
  const openingAnim = useOpeningAnim();
  const revealClass = !p ? 'reveal-fail'
    : p.quality <= 2 ? 'reveal-low'
      : p.quality <= 4 ? 'reveal-mid'
        : p.quality === 5 ? 'reveal-gold' : 'reveal-peerless';
  const shakeClass = animOn && p && p.quality === 6 ? ' screen-shake' : '';
  return (
    <div className="modal-backdrop">
      <div className={`modal wide brew-heavy${shakeClass}`} data-art="1"
        style={modalArtVar(MODAL_ART.brew) as React.CSSProperties}>
        <h2 className={result.success ? 'result-title-success' : 'result-title-fail'}>
          {result.success && p
            ? `✔ 炼成 ${p.name}（${qualityName(p.quality)}）×1，已入货卷`
            : '❌ 炼化失败，未得丹药'}
        </h2>
        {result.revealNarration && (
          <p className={`reveal-narration ${revealClass} ${p && p.quality >= 5 ? 'reveal-flash' : ''}`}>
            {result.revealNarration}
          </p>
        )}
        {result.success && p ? (
          <div className="card card-with-avatar" style={{ marginBottom: 12 }}>
            {/* v2.36 V36-08：兑现 v2.26 承诺的「丹药旋转出现」，关闭动效时自动退化为静态 */}
            <span className={animOn ? 'reveal-spin' : undefined}>
              <ProductIcon productId={p.id} quality={p.quality} size={64} />
            </span>
            <div>
            <div className="title">
              {p.name}
              <span className={`tag q${p.quality} ${p.quality === 6 ? 'peerless' : ''}`} style={{ marginLeft: 8 }}>
                {qualityName(p.quality)}{p.quality === 6 ? ' · 绝世罕有' : ''}
              </span>
              {p.isResidue && <span className="tag" style={{ marginLeft: 6 }}>残丹</span>}
            </div>
            <div className="meta">
              特性：{p.effects.length
                ? p.effects.map((e, i) => (
                  <span key={e} className={e === 'zaore' ? 'effect-bad' : ''} title={effectTooltip(e)}>
                    {i > 0 ? ' / ' : ''}{effectName(e)}
                  </span>
                ))
                : '无'}
            </div>
            </div>
          </div>
        ) : (
          <p className="warn-text">
            {result.failReason ?? '成丹率未掷中'}<br />
            本次未成丹：每种药材返还一半（向上取整），并获得药渣 ×{result.dregsGained}。
          </p>
        )}

        <h3>判定明细 · 成丹率 {result.rate}%</h3>
        <div className="result-lines">
          {result.lines.map((line, i) => <div key={i}>· {line}</div>)}
        </div>

        {Object.keys(result.returned).length > 0 && (
          <>
            <h3 style={{ marginTop: 14 }}>返还药材</h3>
            <div className="meta">
              {Object.entries(result.returned).map(([id, n]) => `${getHerb(id).name} ×${n}`).join('、')}
            </div>
          </>
        )}
        {result.dregsGained > 0 && (
          <p className="muted" style={{ marginTop: 10 }}>
            药渣可在药材园以 3 香火/份出售。
          </p>
        )}

        {/* v2.38 V38-10：默认打钩；取消后下一次开炉不播炉上演出（本次不召回） */}
        <label className="opening-anim-toggle" title="取消勾选后，下一次开炉不再播放炉上的掀盖与出炉演出；结算窗内的丹药动画不受影响">
          <input type="checkbox" data-testid="opening-anim-toggle"
            checked={openingAnim}
            onChange={e => setPref('sanxiu_opening_anim', e.target.checked)} />
          展示开炉动画
        </label>

        <div className="actions">
          <button onClick={onClose}>收起</button>
          {result.success && onGoGoods && (
            <button className="ghost" onClick={onGoGoods}>去货卷查看 →</button>
          )}
        </div>
      </div>
    </div>
  );
}
