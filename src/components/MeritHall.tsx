import type { Action, GameState } from '../types/game';
import { MERIT_ACTIONS, HEAT_CONFIG, VOID } from '../engine/data';
import { convertQuota, getWellLevel, totalMultiplier } from '../engine/state';
import {
  ascendStatus, guildDues, memoryCostTotal, memoryRestored,
  nextMemory, restoredMemories, seatActive, voidTier
} from '../engine/void';
import { AssetImage } from './AssetImage';

interface Props {
  state: GameState;
  dispatch: React.Dispatch<Action>;
  onBack: () => void;
}

/** v2.38：阶数中文化（与 ActIntro 的「第X幕」同一套读法） */
const CN_TIER = ['一', '二', '三'];

export function MeritHall({ state, dispatch, onBack }: Props) {
  const quota = convertQuota(state);
  const remain = Math.max(0, quota - state.convertUsed);
  // v2.32 V32-04/05：引擎与 UI 共用等级、倍率函数，禁止本地副本
  const level = getWellLevel(state);
  const wellMul = HEAT_CONFIG.wishingWellLevelMultipliers[level] ?? 1;
  const rankPct = Math.round((state.marketRank - 1) * HEAT_CONFIG.meritRankBonusPerRank * 100);
  const repPct = Math.round(Math.floor(Math.max(0, state.reputation) / 50) * HEAT_CONFIG.meritReputationBonusPer50 * 100);
  const cost = HEAT_CONFIG.wishingWellLevelCosts[level + 1] ?? 0;
  const canUpgrade = level < 5 && !!state.flags.canBuildWishingWell && state.resources.clean >= cost;
  const absolveQuotaTotal = HEAT_CONFIG.absolveQuotaBase + Math.floor(state.resources.merit / HEAT_CONFIG.absolveQuotaPerMerit);
  const absolveRemain = Math.max(0, absolveQuotaTotal - state.absolveUsed);
  // v2.42 V42-29：因果灵石可能为负（事件扣除允许透支），托管费按 0 兜底，不产生负费用
  const escrowFee = Math.ceil(Math.max(0, state.resources.tainted) * 0.08);
  // v2.38 V38-01/02/03：灵墟香火工程三件套
  const dues = guildDues(state.act);
  const inSeat = seatActive(state);
  const tier = voidTier(state);
  const asc = ascendStatus(state);
  const restored = memoryRestored(state);
  const upcoming = nextMemory(state);
  const restoredList = restoredMemories(state);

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
        {level >= 1 && <><br />许愿池 Lv{level} · 因果转化 +{HEAT_CONFIG.wishingWellLevelQuota[level]} · 四项 ×{wellMul}
        · 坊市身份 +{rankPct}% / 声望 +{repPct}%，合计 ×{Number((wellMul * (1 + rankPct / 100 + repPct / 100)).toFixed(2))}</>}
      </p>
      <div className="grid-2">
        {MERIT_ACTIONS.filter(a => a.kind !== 'absolve').map(a => {
          const mul = totalMultiplier(state, a.id);
          const taintedCost = Math.round(a.taintedCost * mul);
          const affordable = state.resources.tainted >= taintedCost;
          const withinQuota = state.convertUsed + taintedCost <= quota;
          const ok = affordable && withinQuota;
          let rawClean = a.cleanGain * mul;
          if (a.id === 'merit_demon' && state.factions.magic >= 70) rawClean *= 1.2;
          const cleanGain = Math.round(rawClean);
          return (
            <div className="card" key={a.id}>
              <div className="option-with-icon">
                <AssetImage name={`${a.id}.png`} className="option-icon" alt={a.name} />
                <div className="title" style={{ margin: 0 }}>
                  {a.name}{mul > 1 && <span className="warn-text" style={{ marginLeft: 6 }}>许愿池Lv{level} ×{Number(mul.toFixed(2))}</span>}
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

      {/* v2.32 V32-04 / v2.50 V50-01：许愿池 Lv0~Lv5 升级 */}
      {(level >= 1 || state.flags.canBuildWishingWell) && (
        <div className="card" data-testid="wishing-well-card" style={{ marginBottom: 12 }}>
          <div className="title">许愿池 Lv{level}</div>
          <div className="meta">
            {level >= 5 ? (
              <>已满级：因果转化额度 +{HEAT_CONFIG.wishingWellLevelQuota[5]}，四项 ×{HEAT_CONFIG.wishingWellLevelMultipliers[5]}。</>
            ) : level === 0 ? (
              <>累计 2 个月因果转化额达当月限额 <b>70%</b>，可花 <b>{cost}</b> 香火修建：限额 +{HEAT_CONFIG.wishingWellLevelQuota[1]}、四项 ×{HEAT_CONFIG.wishingWellLevelMultipliers[1]}。</>
            ) : (
              <>累计 2 个月达标可升级：花费 <b>{cost}</b> 香火 → Lv{level + 1}，限额 +{HEAT_CONFIG.wishingWellLevelQuota[level + 1]}、四项 ×{HEAT_CONFIG.wishingWellLevelMultipliers[level + 1]}（功德、交情、业障不变）。</>
            )}
          </div>
          <div className="actions">
            <button className="small" data-testid="build-wishing-well" disabled={!canUpgrade}
              onClick={() => dispatch({ type: 'BUILD_WISHING_WELL' })}>
              {level === 0 ? `修建（${cost} 香火）` : level >= 5 ? '已满级' : `升至 Lv${level + 1}（${cost} 香火）`}
            </button>
          </div>
        </div>
      )}

      <div className="divider-line" />
      <h3 style={{ margin: '4px 0 6px' }}>灵墟 · 香火工程</h3>
      <p className="muted" style={{ marginTop: 0, marginBottom: 12 }}>
        三处都只收<b>香火灵石</b>，不收因果、不涨收入：常例买席位、升格买上限、旧梦买往事。
      </p>

      {/* v2.38 V38-01：仙盟常例 —— 账期自动扣，卡面只报状态 */}
      <div className="card" data-testid="void-dues-card" style={{ marginBottom: 12 }}>
        <div className="title">
          仙盟常例 · 席位（{dues > 0 ? (inSeat ? '在席' : '暂停') : '未入盟'}）
        </div>
        <div className="meta">
          {dues > 0 ? (
            <>
              本月规费 <b>{dues}</b> 香火（第 {state.act} 幕），月初账期自动扣除。<br />
              在席效果：榜文待发上限 <b>+{VOID.guildSeat.acceptedLimitBonus}</b>，散修盟关系每月 <b>+{VOID.guildSeat.alliancePerMonth}</b>。<br />
              缴不上只停席位：不扣钱、不滚债、不罚业障，下月缴足即恢复。
            </>
          ) : (
            <>
              第三幕起才有仙盟常例：每月月初账期自动缴 <b>{guildDues(3)}</b> 香火，保「席位」——榜文上限 +{VOID.guildSeat.acceptedLimitBonus}、散修盟每月 +{VOID.guildSeat.alliancePerMonth}。
            </>
          )}
        </div>
      </div>

      {/* v2.38 V38-02：灵墟升格 —— 三阶终局工程 */}
      <div className="card" data-testid="void-ascend-card" style={{ marginBottom: 12 }}>
        <div className="title">灵墟升格 · 当前 {tier} / {VOID.ascend.length} 阶</div>
        <div className="meta">
          {VOID.ascend.map(a => {
            const done = a.tier <= tier;
            const next = a.tier === tier + 1;
            return (
              <div key={a.tier} style={{ marginTop: 4 }}>
                <b>{done ? '✓ ' : '· '}{CN_TIER[a.tier - 1] ?? a.tier}阶 · {a.name}</b>
                ：{a.cost} 香火 → {a.effect}
                {done && <span className="muted">（已完成）</span>}
                {!done && !next && <span className="muted">（需先完成上一阶）</span>}
              </div>
            );
          })}
        </div>
        <div className="actions">
          <button className="small" data-testid="void-ascend" disabled={!asc.ok}
            onClick={() => dispatch({ type: 'VOID_ASCEND' })}>
            {!asc.def ? '已满三阶' : `升${CN_TIER[asc.def.tier - 1] ?? asc.def.tier}阶（${asc.def.cost} 香火）`}
          </button>
          {asc.missing.length > 0 && <span className="warn-text">{asc.missing.join(' · ')}</span>}
        </div>
      </div>

      {/* v2.38 V38-03：灵墟旧梦 —— 六段叙事回收 */}
      <div className="card" data-testid="void-memory-card">
        <div className="title">灵墟旧梦 · 已修复 {restored} / {VOID.memories.length}</div>
        <div className="meta">
          六段记忆，第三幕起按序修复，共 <b>{memoryCostTotal()}</b> 香火。每段只换一段往事；
          第 3、6 段各附一条隐藏丹方线索。
        </div>
        {upcoming ? (
          <>
            <div className="meta" style={{ marginTop: 8 }}>
              下一段：<b>{upcoming.title}</b> · {upcoming.theme} · <b>{upcoming.cost}</b> 香火
            </div>
            <div className="actions">
              <button className="small" data-testid="void-memory"
                disabled={state.act < 3 || state.resources.clean < upcoming.cost}
                onClick={() => dispatch({ type: 'RESTORE_MEMORY' })}>
                修复（{upcoming.cost} 香火）
              </button>
              {state.act < 3 && <span className="warn-text">第三幕起可修复</span>}
              {state.act >= 3 && state.resources.clean < upcoming.cost && (
                <span className="warn-text">香火还差 {upcoming.cost - state.resources.clean}</span>
              )}
            </div>
          </>
        ) : (
          <div className="meta" style={{ marginTop: 8 }}>六段已尽，灵墟再无回声。</div>
        )}
        {restoredList.length > 0 && (
          <details style={{ marginTop: 8 }}>
            <summary>回看已修复的 {restoredList.length} 段</summary>
            {restoredList.map(m => (
              <div key={m.id} className="meta" style={{ marginTop: 6 }}>
                <b>{m.id}. {m.title}</b>（{m.theme}）<br />{m.text}
                {m.clue && <><br /><span className="warn-text">{m.clue}</span></>}
              </div>
            ))}
          </details>
        )}
      </div>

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
          归还按月末账期结算：当月任意日寄存，均在<b>下月第 1 天</b>回流，不是「寄存日一个月后」。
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
