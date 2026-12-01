import type { GameState, ContractFaction } from '../types/game';
import { AssetImage } from './AssetImage';
import { effectName, getProductDef, qualityName, monthLabel, getContactName } from '../engine/data';
import { canAccept } from '../engine/contracts';
import { buyerBudget, NPC_OF } from '../engine/market';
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
  const acceptedCount = state.contracts.filter(c => c.status === 'accepted').length;
  // v2.27：榜文逐张错峰入场，避免一眼看过去是一片同时出现的白块
  const ready = useStagger(available.length);

  return (
    <div className="panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>榜文墙 · {monthLabel(state.month)}</h2>
        <span className="muted">本月契约刷新 · 持有上限 3（当前 {acceptedCount}/3）</span>
        <span style={{ flex: 1 }} />
        <button className="ghost small" onClick={onBack}>← 返回玄圃玉</button>
      </div>
      {/* v2.27：页首图从 120px 装饰条升级为「章节画」，底部渐隐融进纸面 */}
      <AssetImage
        name="bg_contract_wall.webp"
        alt="榜文墙"
        style={{
          width: '100%', height: 168, objectFit: 'cover', objectPosition: 'center 38%',
          borderRadius: 2, marginBottom: 14,
          maskImage: 'linear-gradient(to bottom, #000 58%, rgba(0,0,0,.65) 82%, transparent)',
          WebkitMaskImage: 'linear-gradient(to bottom, #000 58%, rgba(0,0,0,.65) 82%, transparent)',
        }}
      />
      <p className="muted">
        每类榜文各 5 份，接令后自动补货。买家本月预算：
        {GROUPS.map(g => ` ${g.label} ${buyerBudget(state, g.key)}`).join(' · ')}（超额五折）。
      </p>

      {GROUPS.map(g => {
        const list = available.filter(c => c.faction === g.key);
        const relation = state.contacts[NPC_OF[g.key]];
        const canSample = !state.sampleUsedThisMonth[g.key] && state.products.some(p => p.quality >= 3);
        return (
          <div key={g.key} style={{ marginTop: 14 }}>
            {/* v2.19 CR-05：data-available-count 供 UI 巡检断言「可接 N 份」与卡片数一致 */}
            <div className="section-head" data-faction={g.key} data-available-count={list.length}>
              <h3 style={{ margin: 0 }}>
                <AssetImage name={`faction_${g.key}.png`} className="faction-icon" alt={g.label} />
                {g.label} · 可接 {list.length} 份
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
                return (
                  <div className={`card enter ${i < ready ? 'in' : ''}`} key={c.id}>
                    <div className="title">
                      {c.title}
                      {c.loyal && <span className="tag q4" style={{ marginLeft: 6 }}>熟客</span>}
                    </div>
                    <div className="meta">
                      需求：<b>{product.name}</b> · 品质 ≥{qualityName(c.minQuality)} · 数量 {c.quantity}<br />
                      酬劳：<b style={{ color: 'var(--red)' }}>{c.rewardTainted} 因果灵石</b>
                      {c.preferredEffects.length > 0 && (
                        <>
                          <br />偏好词条：<span style={{ color: 'var(--gold)' }}>{c.preferredEffects.map(effectName).join('、')}</span>
                          <span className="muted">（命中 1 个 +15%，2 个 +30%）</span>
                        </>
                      )}
                      <br />需求身份：{c.requiredRank}<br />
                      交期：{monthLabel(c.dueMonth)}
                    </div>
                    <div className="actions">
                      <button
                        className="small"
                        disabled={acceptedCount >= 3 || !canAccept(state, c)}
                        onClick={() => onAccept(c.id)}
                      >
                        {canAccept(state, c) ? '接令' : `需坊市身份 ${c.requiredRank}${c.faction === 'ghost' ? ' 或魔门≥40' : ''}`}
                      </button>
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
