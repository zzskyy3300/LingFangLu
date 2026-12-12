import type { GameState } from '../types/game';
import { getEnding, monthLabel } from '../engine/data';
import { AssetImage } from './AssetImage';
import { endingImageById, sealName } from '../engine/assetNames';

interface Props {
  state: GameState;
  onRestart: () => void;
  onFreeRoam: () => void;
}

/**
 * v2.29 CR-46：结局页重制。
 * 四张结局插画（ending_<id>.webp）各有不同构图重心，
 * 因此插画只做氛围层，全部文字收进居中的「叙事卷轴笺」里，
 * 绝不压在图上。印鉴按结局取仙盟/灵坊/魔门三枚，走 sealName 映射函数。
 */
export function EndingScreen({ state, onRestart, onFreeRoam }: Props) {
  const endingId = state.ending ?? 'fallback';
  const def = getEnding(endingId);
  const isFallback = endingId === 'fallback';

  // 插画：wash / market / demon / ascend，未知 id 一律回退 wash（由 endingImageById 保证）
  const art = endingImageById(endingId);

  // 印鉴：失败态不盖章（视觉上「没落定」）；投魔盖魔门印，建市盖灵坊自印，
  // 洗冤与飞升是仙盟给的凭证，盖仙盟印。
  const seal =
    isFallback ? null
      : endingId === 'demon' ? sealName('momen')
        : endingId === 'market' ? sealName('lingfang')
          : sealName('xianmeng');

  return (
    <div className="ending-stage">
      <AssetImage name={art} className="ending-art" alt="" />
      <div className="ending-art-veil" aria-hidden="true" />

      <div className="ending-scroll">
        <div className="ending-scroll-inner">
          <p className="ending-kicker">终 章</p>
          <h2 className={`ending-name ${isFallback ? 'ending-name-dim' : ''}`}>
            {def?.name ?? '残账未清'}
          </h2>
          {seal && (
            <div className="ending-seal">
              <AssetImage name={seal} alt="" />
            </div>
          )}
          {isFallback && (
            <p className="muted ending-fallback">（失败收尾态 · 不计入四结局）</p>
          )}

          <div className="ending-rule" aria-hidden="true"><i /></div>

          <p className="ending-text">{def?.text}</p>

          <div className="ending-ledger">
            <div className="ending-ledger-row">
              <span>最终月份</span><b>{monthLabel(state.month)}</b>
              <span>功德</span><b>{state.resources.merit}</b>
              <span>业障</span><b>{state.resources.karma}</b>
            </div>
            <div className="ending-ledger-row">
              <span>坊市身份</span><b>{state.marketRank}</b>
              <span>宗门编制</span><b>{state.sectRank}</b>
              <span>证据</span><b>{state.evidence.length}/3</b>
            </div>
            <div className="ending-ledger-row">
              <span>累计功绩</span><b>{state.meritPoints.toFixed(1)}</b>
              <span>声望</span><b>{state.reputation}</b>
            </div>
          </div>

          <div className="ending-actions">
            <button data-testid="free-roam" onClick={onFreeRoam}>自由经营模式</button>
            <button className="ghost" onClick={onRestart}>再走一遍</button>
          </div>
          <p className="muted ending-hint">
            自由经营保留当前月数、资源、灵仆与运单；结局已定，不再另行申请听证。
          </p>
        </div>
      </div>
    </div>
  );
}
