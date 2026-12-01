import { useState } from 'react';
import type { Action, GameState, Heat, HerbSlot } from '../types/game';
import {
  HERBS, HEATS, RECIPES, ODD_RECIPES, getHerb, getHeat, getProductDef,
  weatherOf, qualityName, slotName
} from '../engine/data';
import { findRecipe, findOddRecipe, missingHerbs, tastingLines, heatEstimateText } from '../engine/alchemy';
import { herbImageName } from '../engine/assetNames';
import { AssetImage } from './AssetImage';
import { RecipeQuickBar } from './RecipeQuickBar';
import { ProductIcon } from './ProductIcon';

interface Props {
  state: GameState;
  dispatch: React.Dispatch<Action>;
  onAdd: (herbId: string, slot: HerbSlot) => void;
  onRemove: (herbId: string, slot: HerbSlot) => void;
  onHeat: (heat: Heat) => void;
  onCraft: () => void;
  onNavigateShop: () => void;
  onBack: () => void;
}

const ZONES: { slot: HerbSlot; label: string; limit: number }[] = [
  { slot: 'main', label: '主药（定丹）', limit: 3 },
  { slot: 'side', label: '辅药（提成功率）', limit: 2 },
  { slot: 'lead', label: '药引（改变异）', limit: 1 }
];

export function AlchemyTable({ state, dispatch, onAdd, onRemove, onHeat, onCraft, onNavigateShop, onBack }: Props) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const inputs = state.brew.inputs;
  const recipe = findRecipe(inputs);
  const odd = findOddRecipe(inputs);
  const tasting = tastingLines(inputs);
  const estimate = heatEstimateText(state.brew.heat, odd?.heat ?? recipe?.heat ?? null);
  const missing = missingHerbs(state);
  const canCraft = inputs.length >= 2 && missing.length === 0;
  // v2.1 CR-03：丹房提示由五行天时改为天气 + 炉温修正
  const { weather, tempMod } = weatherOf(state.month);
  const weatherTag = tempMod > 0
    ? `丹房 · ${weather}（炉温 +10%，成丹率 +5%）`
    : tempMod < 0
      ? `丹房 · ${weather}（炉温 -10%，成丹率 -5%）`
      : `丹房 · ${weather}（炉温持平）`;

  const addHerb = (herbId: string, slot: HerbSlot) => {
    onAdd(herbId, slot);
    setExpanded(null);
  };

  return (
    <div className="panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>炼丹台 · 投料 → 选火候 → 开炉</h2>
        <span className="tag">{weatherTag}</span>
        <span style={{ flex: 1 }} />
        <button className="ghost small" onClick={onNavigateShop}>前往药材园</button>
        <button className="ghost small" onClick={onBack}>← 返回玄圃玉</button>
      </div>

      <div className="brew-layout">
        <div>
          <h3>药材架 · 点击投料</h3>
          <RecipeQuickBar state={state} dispatch={dispatch} />
          <div className="herb-grid">
            {HERBS.map(h => {
              const stock = state.inventory[h.id] ?? 0;
              const totalPut = inputs.filter(i => i.herbId === h.id).length;
              const isOpen = expanded === h.id;
              return (
                <div className={`herb-card ${isOpen ? 'open' : ''}`} key={h.id}>
                  {/* v2.14 CR-05：药材名前加图（复用 12 味药材精细图） */}
                  <div className="herb-card-head">
                    <AssetImage name={herbImageName(h.id)} className="herb-thumb" alt={h.name} />
                    <button
                      className="herb-name"
                      disabled={stock <= 0 || totalPut >= 3}
                      onClick={() => h.slots.length > 1 ? setExpanded(isOpen ? null : h.id) : addHerb(h.id, h.slots[0])}
                      title={`${h.hint ?? ''} · 单价 ${h.cost} 香火 · 库存 ${stock}`}
                    >
                      {h.name}
                      <span className="muted"> ×{stock}</span>
                    </button>
                  </div>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {h.slots.map(s => slotName(s)).join(' / ')} · {h.cost} 香火
                  </div>
                  {isOpen && h.slots.length > 1 && (
                    <div className="herb-slots">
                      {h.slots.map(s => (
                        <button
                          key={s}
                          className="small ghost"
                          disabled={inputs.filter(i => i.slot === s).length >= (s === 'main' ? 3 : s === 'side' ? 2 : 1)}
                          onClick={() => addHerb(h.id, s)}
                        >投{slotName(s)}</button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <p className="muted" style={{ marginTop: 8 }}>
            每味最多投 3 份：第 2 份药效 70%，第 3 份 40%。库存不足请先采购。
          </p>
        </div>

        <div>
          <h3>投料区 · 点已投药材可撤回</h3>
          {tasting.length > 0 && (
            <div className="tasting-lines">
              {tasting.map((line, i) => <span key={i} className="tag">{line}</span>)}
            </div>
          )}
          {ZONES.map(z => {
            const items = inputs.filter(i => i.slot === z.slot);
            return (
              <div className="brew-zone" key={z.slot}>
                <div className="brew-zone-head">
                  <b>{z.label}</b>
                  <span className="muted">{items.length} / {z.limit}</span>
                </div>
                <div className="brew-chips">
                  {items.length === 0 && <span className="muted">尚未投料</span>}
                  {items.map((item, idx) => (
                    <button
                      key={`${item.herbId}-${idx}`}
                      className="brew-chip"
                      title="点击撤回 1 份"
                      onClick={() => onRemove(item.herbId, item.slot)}
                    >{getHerb(item.herbId).name} ×</button>
                  ))}
                </div>
              </div>
            );
          })}
          <div className="divider-line" />
          <h3>火候 · 三选一</h3>
          <div className="heat-options">
            {HEATS.map(h => (
              <button
                key={h.id}
                className={`heat-option ${state.brew.heat === h.id ? 'selected' : ''}`}
                onClick={() => onHeat(h.id)}
              >
                <b>{h.name}</b>
                <span className="muted">{h.hint}</span>
              </button>
            ))}
          </div>
          <div className="heat-estimate">{estimate}</div>
          {odd && (
            <div className="tag-odd" style={{ display: 'inline-block', marginTop: 10 }}>
              奇方：{odd.name} · {odd.unlockHint}
            </div>
          )}
          {recipe && !odd && (
            <div className="tag q2" style={{ display: 'inline-block', marginTop: 10 }}>
              当前方案：{getProductDef(recipe.productId).name} · 推荐{getHeat(recipe.heat).name}
            </div>
          )}
          {missing.length > 0 && (
            <div className="warn-text">库存不足：{missing.join('、')}</div>
          )}
          <div className="actions" style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <button onClick={onCraft} disabled={!canCraft}>开炉</button>
            <button className="ghost" onClick={() => inputs.forEach(i => onRemove(i.herbId, i.slot))}>
              清空投料
            </button>
          </div>
          <div className="alchemy-log-box" role="log" aria-label="炼丹记录">
            {(state.alchemyLog ?? []).length === 0 && <div className="muted">尚无炼丹记录。</div>}
            {[...(state.alchemyLog ?? [])].reverse().map(entry => (
              <div key={entry.id} className={`alchemy-log-line ${entry.success ? 'ok' : 'bad'}`}>
                第{entry.month}月第{entry.day}天 · {entry.productName}
                {entry.success
                  ? ` · 炼成 · ${qualityName(entry.quality!)}${entry.isOdd ? ' · 奇方' : ''}`
                  : ` · 失败 · ${entry.reason ?? '未成丹'}`}
              </div>
            ))}
          </div>
          <p className="mnemonic">主药定丹 · 辅药提成功率 · 药引改变异 · 火候定品质</p>
        </div>

        <div>
          <AssetImage
            name="bg_alchemy.webp"
            alt="炼丹台丹炉"
            style={{ width: '100%', height: 150, objectFit: 'cover', borderRadius: 3, border: '1px solid var(--line)' }}
          />
          <h3 style={{ marginTop: 12 }}>配方速查</h3>
          <div className="recipe-list">
            {RECIPES.map(r => {
              const fmt = (group: Record<string, number>) =>
                Object.entries(group).map(([id, n]) => `${getHerb(id).name}×${n}`).join('、') || '不放';
              return (
                <div className="recipe-line" key={r.productId}>
                  <span className="recipe-pill">
                    <ProductIcon productId={r.productId} size={32} showFrame={false} />
                    <b>{getProductDef(r.productId).name}</b>（{getHeat(r.heat).name}）
                  </span><br />
                  <span className="muted">主：{fmt(r.main)}</span><br />
                  <span className="muted">辅：{fmt(r.side)}　引：{fmt(r.lead)}</span>
                </div>
              );
            })}
          </div>
          <h3 style={{ marginTop: 12 }}>奇方传闻（8）</h3>
          <div className="recipe-list">
            {ODD_RECIPES.map(o => (
              <div className="recipe-line" key={o.id}>
                <b>{o.name}</b><span className="muted"> · {o.unlockHint}</span>
              </div>
            ))}
          </div>
          <p className="muted" style={{ marginTop: 8 }}>
            在岗灵仆最高阶位提供成丹率加成：外门 +0 / 内门 +3% / 执事 +6%。当前 +{state.disciples.filter(d => d.hired).reduce((m, d) => Math.max(m, d.rank), 0) >= 3 ? 6 : state.disciples.filter(d => d.hired).reduce((m, d) => Math.max(m, d.rank), 0) === 2 ? 3 : 0}%。
          </p>
          <p className="muted">
            品质档位：{qualityName(1)} / {qualityName(2)} / {qualityName(3)} / {qualityName(4)} / {qualityName(5)} / {qualityName(6)}。
          </p>
        </div>
      </div>
    </div>
  );
}
