import type { Action, GameState } from '../types/game';
import { MERIT_ACTIONS, HEAT_CONFIG } from '../engine/data';
import { convertQuota } from '../engine/state';
import { AssetImage } from './AssetImage';

interface Props {
  state: GameState;
  dispatch: React.Dispatch<Action>;
  onBack: () => void;
}

export function MeritHall({ state, dispatch, onBack }: Props) {
  const quota = convertQuota(state);
  const remain = Math.max(0, quota - state.convertUsed);
  // v2.21 CR-06：许愿池翻倍白名单，仅这三项显示翻倍后的消耗/香火
  const wellBoostIds = ['merit_bridge', 'merit_shrine', 'merit_demon'];
  const wellBuilt = !!state.flags.wishingWellBuilt;
  const boostOf = (id: string) => wellBuilt && wellBoostIds.includes(id) ? HEAT_CONFIG.wishingWellMultiplier : 1;
  const absolveQuotaTotal = HEAT_CONFIG.absolveQuotaBase + Math.floor(state.resources.merit / HEAT_CONFIG.absolveQuotaPerMerit);
  const absolveRemain = Math.max(0, absolveQuotaTotal - state.absolveUsed);
  const escrowFee = Math.ceil(state.resources.tainted * 0.08);

  return (
    <div className="panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>功德堂 · 因果转香火</h2>
        <span style={{ flex: 1 }} />
        <button className="ghost small" onClick={onBack}>← 返回玄圃玉</button>
      </div>
      <AssetImage
        name="bg_merit_hall.webp"
        alt="功德堂"
        style={{ width: '100%', height: 130, objectFit: 'cover', borderRadius: 3, marginBottom: 14 }}
      />
      <p className="muted" style={{ marginTop: 0, marginBottom: 14 }}>
        因果灵石<b>不能</b>直接购买升级。在此转换为香火灵石与功德。当前因果灵石：
        <b style={{ color: 'var(--red)' }}>{state.resources.tainted}</b> · 本月可转 <b>{remain}</b> / 共 {quota}
        <br />本月可消业 <b data-testid="absolve-quota">{absolveRemain}</b> / 共 {absolveQuotaTotal}
      </p>
      <div className="grid-2">
        {MERIT_ACTIONS.filter(a => a.kind !== 'absolve').map(a => {
          const mul = boostOf(a.id);
          const taintedCost = a.taintedCost * mul;
          const affordable = state.resources.tainted >= taintedCost;
          const withinQuota = state.convertUsed + taintedCost <= quota;
          const ok = affordable && withinQuota;
          const demonBoost = a.id === 'merit_demon' && state.factions.magic >= 70;
          const cleanGain = demonBoost ? Math.round(a.cleanGain * mul * 1.2) : a.cleanGain * mul;
          return (
            <div className="card" key={a.id}>
              <div className="option-with-icon">
                <AssetImage name={`${a.id}.png`} className="option-icon" alt={a.name} />
                <div className="title" style={{ margin: 0 }}>
                  {a.name}{mul > 1 && <span className="warn-text" style={{ marginLeft: 6 }}>许愿池×2</span>}
                </div>
              </div>
              <div className="meta">
                消耗因果 <b>{taintedCost}</b> → 香火 <b>{cleanGain}</b><br />
                {a.desc}
                {!withinQuota && <><br /><span className="warn-text">本月转化额度不足，下月恢复</span></>}
              </div>
              <div className="actions">
                <button className={a.id === 'merit_demon' ? 'danger small' : 'small'} disabled={!ok} onClick={() => dispatch({ type: 'DO_MERIT', actionId: a.id })}>执行</button>
              </div>
            </div>
          );
        })}
      </div>

      {/* v2.21 CR-06：许愿池修建 */}
      {(wellBuilt || state.flags.canBuildWishingWell) && (
        <div className="card" data-testid="wishing-well-card" style={{ marginBottom: 12 }}>
          <div className="title">修建许愿池</div>
          <div className="meta">
            {wellBuilt ? (
              <>已修建：因果转化限额 +{HEAT_CONFIG.wishingWellQuotaBonus}，修灵桥 / 守护神庙捐献 / 魔门快渠 因果与香火 ×2，功德与交情不变。</>
            ) : (
              <>
                连续 2 个月因果转化额达限额 80%，可花 <b>{HEAT_CONFIG.wishingWellCost}</b> 香火修建许愿池：
                限额 +{HEAT_CONFIG.wishingWellQuotaBonus}，仅修灵桥 / 守护神庙捐献 / 魔门快渠的因果与香火 ×2（功德、交情、业障不变）。
              </>
            )}
          </div>
          <div className="actions">
            <button className="small" data-testid="build-wishing-well" disabled={wellBuilt || state.resources.clean < HEAT_CONFIG.wishingWellCost}
              onClick={() => dispatch({ type: 'BUILD_WISHING_WELL' })}>
              {wellBuilt ? '已修建' : `修建（${HEAT_CONFIG.wishingWellCost} 香火）`}
            </button>
          </div>
        </div>
      )}

      <div className="divider-line" />
      <h3 style={{ margin: '4px 0 10px' }}>礼忏消业（化解已有业障）</h3>
      <div className="grid-2" data-testid="absolve-section">
        {MERIT_ACTIONS.filter(a => a.kind === 'absolve').map(a => {
          const hasKarma = state.resources.karma > 0;
          const affordable = state.resources.tainted >= a.taintedCost && state.resources.clean >= (a.cleanCost ?? 0);
          const withinQuota = state.absolveUsed + (a.absolveQuotaCost ?? 0) <= absolveQuotaTotal;
          const ok = hasKarma && affordable && withinQuota;
          return (
            <div className="card" key={a.id}>
              <div className="option-with-icon">
                <AssetImage name={`${a.id}.png`} className="option-icon" alt={a.name} />
                <div className="title" style={{ margin: 0 }}>{a.name}</div>
              </div>
              <div className="meta">
                消耗因果 <b>{a.taintedCost}</b> · 香火 <b>{a.cleanCost ?? 0}</b> → 业障 <b>{a.karmaGain ?? 0}</b><br />
                {a.desc}
                {!hasKarma && <><br /><span className="muted">业障已净，无须消业</span></>}
                {!withinQuota && <><br /><span className="warn-text">本月消业额度已尽，下月恢复</span></>}
              </div>
              <div className="actions">
                <button className="small" data-testid={`absolve-${a.id}`} disabled={!ok} onClick={() => dispatch({ type: 'DO_MERIT', actionId: a.id })}>执行</button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="divider-line" />
      <div className="card">
        <div className="title">寄放因果灵石（买时间）</div>
        <div className="meta">
          手续费 8%（当前需 <b>{escrowFee}</b> 香火）。把因果灵石延至下月，免当期「积压业障」判定；下月仍会计入转化额度。
          当前寄放中：<b>{state.escrow}</b>。
        </div>
        <div className="actions">
          <button className="small ghost" disabled={state.resources.tainted <= 0 || state.resources.clean < escrowFee}
            onClick={() => dispatch({ type: 'ESCROW_TAINTED' })}>寄放当前因果（手续费 {escrowFee}）</button>
        </div>
      </div>
    </div>
  );
}
