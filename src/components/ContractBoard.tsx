import type { GameState, ContractFaction, Product } from '../types/game';
import { AssetImage } from './AssetImage';
import { effectName, getProductDef, qualityName, monthLabel, getContactName } from '../engine/data';
import {
  canAccept, acceptedLimit, heldLimit, isContractInTransit,
  estimateReward, premiumRate, qualityPremiumRate
} from '../engine/contracts';
import { buyerBudget, NPC_OF } from '../engine/market';
import { buyerPortraitName } from '../engine/assetNames';
import { useStagger } from '../hooks/useStagger';

interface Props {
  state: GameState;
  onAccept: (id: string) => void;
  onSample: (faction: ContractFaction) => void;
  onBack: () => void;
}

const GROUPS: { key: ContractFaction; label: string }[] = [
  { key: 'sect', label: '拾云观宗门' },
  { key: 'guild', label: '凡人商会' },
  { key: 'ghost', label: '鬼市' }
];

export function ContractBoard({ state, onAccept, onSample, onBack }: Props) {
  // v2.19 CR-05：只显示「可接且交期未过」的榜文；标题计数与下方列表同源
  const available = state.contracts.filter(
    c => c.status === 'available' && c.dueMonth >= state.month
  );
  // v2.32 V32-26：待发 / 在途 / 在册与引擎共用同一口径，删所有字面量 3
  const pending = state.contracts.filter(
    c => c.status === 'accepted' && !isContractInTransit(state, c.id));
  const held = state.contracts.filter(c => c.status === 'accepted');
  const inTransit = held.length - pending.length;
  const limit = acceptedLimit(state);
  const full = pending.length >= limit;
  const hardFull = held.length >= heldLimit(state);
  // v2.27：榜文逐张错峰入场，避免一眼看过去是一片同时出现的白块
  const ready = useStagger(available.length);

  return (
    <div className="panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <span className="muted">拾云观 · 凡人商会 · 鬼市，三方榜文按月轮换</span>
        <span style={{ flex: 1 }} />
        <button className="ghost small" onClick={onBack}>← 返回玄圃玉</button>
      </div>
      {/* v2.28：页首改「章节画」——叠字压在左下，底缘渐隐融进纸面 */}
      <div className="board-hero" data-testid="board-hero">
        <AssetImage name="bg_contract_wall.webp" alt="榜文墙" />
        <div className="board-hero-text">
          <h2>榜文墙 · {monthLabel(state.month)}</h2>
          <span className="muted">本月契约刷新 · 待发 {pending.length}/{limit} · 在途 {inTransit} · 在册 {held.length}/{heldLimit(state)}</span>
        </div>
      </div>
      <p className="muted">
        每类榜文各 5 份，接令后自动补货。买家本月预算：
        {GROUPS.map(g => ` ${g.label} ${buyerBudget(state, g.key)}`).join(' · ')}（超额五折）。
      </p>

      {GROUPS.map(g => {
        const list = available.filter(c => c.faction === g.key);
        const relation = state.contacts[NPC_OF[g.key]];
        const canSample = !state.sampleUsedThisMonth[g.key] && state.products.some(p => p.quality >= 3);
        return (
          <div key={g.key} className="board-group" data-faction={g.key}>
            {/* v2.19 CR-05：data-available-count 供 UI 巡检断言「可接 N 份」与卡片数一致 */}
            <div className="section-head" data-faction={g.key} data-available-count={list.length}>
              <h3 style={{ margin: 0 }}>
                <AssetImage name={`faction_${g.key}.png`} className="faction-icon" alt={g.label} />
                <span className={`faction-chip ${g.key}`}>{g.label}</span>
                · 可接 {list.length} 份
                {relation >= 60 && <span className="tag q4" style={{ marginLeft: 6 }}>{getContactName(NPC_OF[g.key])} · 熟客</span>}
              </h3>
              <button className="small ghost" disabled={!canSample}
                title="赠一份中品以上丹药：关系 +10，并锁定熟客榜文（报酬 ×1.5）"
                onClick={() => onSample(g.key)}>赠礼 · 熟客试用</button>
            </div>
            <p className="muted" style={{ margin: '4px 0 0', fontSize: 12 }}>
              赠礼：送出 1 份中品以上丹药，关系 +10，并锁定该势力的熟客榜文（报酬 ×1.5）。每月每类限一次。
            </p>
            <div className="grid-3" style={{ marginTop: 8 }}>
              {/* v2.19 CR-05：某分类无榜文时保留标题与计数，下方显示「下月再议」 */}
              {list.length === 0 && <div className="muted">下月再议</div>}
              {list.map((c, i) => {
                const product = getProductDef(c.requiredProduct);
                // v2.32 V32-08：三行收益与结算共用同一引擎函数，注入品质 3/6 虚拟体
                const base = c.rewardTainted;
                const perfect: Product = {
                  id: c.requiredProduct, name: product.name, quality: 6,
                  effects: c.preferredEffects, quantity: 1
                };
                const hand = estimateReward(c, perfect);
                const wordPart = Math.round(base * premiumRate(c, perfect));
                const qualityPart = Math.round(base * qualityPremiumRate(6));
                return (
                  <div className={`card contract-card-with-portrait enter ${i < ready ? 'in' : ''}`} key={c.id}>
                    <div className="contract-card-text">
                      <div className="title">
                        {c.title}
                        {c.loyal && <span className="tag q4" style={{ marginLeft: 6 }}>熟客</span>}
                        {/* v2.36 V36-06：高价值判定与押送标签，接令前就能看见 */}
                        {c.highValue && <span className="tag q3" style={{ marginLeft: 6 }}>高价值·可押送</span>}
                      </div>
                      <div className="meta">
                        需求：<b>{product.name}</b> · 品质 ≥{qualityName(c.minQuality)} · 数量 {c.quantity}<br />
                        酬劳：<span className="reward-line"><b>{c.rewardTainted}</b>因果灵石</span>
                        {c.preferredEffects.length > 0 && (
                          <>
                            <br />偏好词条：<span style={{ color: 'var(--gold)' }}>{c.preferredEffects.map(effectName).join('、')}</span>
                            <span className="muted">（命中 1 个 +15%，2 个 +30%）</span>
                          </>
                        )}
                        <br />需求身份：{c.requiredRank}<br />
                        交期：{monthLabel(c.dueMonth)}
                      </div>
                      <div className="meta" style={{ marginTop: 6 }}>
                        基础酬劳：<b>{base}</b><br />
                        托管交付：<b>{base}</b>（无溢价、不涨交情）<br />
                        亲手交付：{base} + 词条溢价 {wordPart} + 品质溢价 {qualityPart} = <b>{hand}</b>（涨交情）<br />
                        <span className="muted">高价值 = 非奇方且为解毒丹 / 护脉丹 / 暴烈丹的单份契约，与出价高低无关。</span>
                      </div>
                      <div className="actions">
                        <button
                          className="small seal"
                          disabled={full || hardFull || !canAccept(state, c)}
                          onClick={() => onAccept(c.id)}
                        >
                          {!canAccept(state, c)
                            ? `需坊市身份 ${c.requiredRank}${c.faction === 'ghost' ? ' 或魔门≥40' : ''}`
                            : hardFull ? '在途过多'
                            : full ? '待发已满'
                            : '接令'}
                        </button>
                      </div>
                    </div>
                    {/* v2.35 V35-03：18 张逐买家画像，按 clientId 命中；老档按势力兜底 */}
                    <div className="contract-card-portrait">
                      <AssetImage name={buyerPortraitName(c.clientId, c.faction)} className="buyer-portrait" alt={c.title} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      <p className="muted" style={{ marginTop: 16 }}>
        提示：因果灵石不能直接购买升级。需在功德堂转换为香火灵石。
      </p>
    </div>
  );
}
