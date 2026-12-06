import { useEffect, useRef, useState } from 'react';
import type { Action, AlchemyResult, GameState, Heat, HerbSlot } from '../types/game';
import {
  HERBS, HEATS, RECIPES, ODD_RECIPES, getHerb, getHeat, getProductDef,
  weatherOf, qualityName, slotName, ASSISTANT, monthLabel
} from '../engine/data';
import { findRecipe, findOddRecipe, missingHerbs, tastingLines, heatEstimateText } from '../engine/alchemy';
import { herbImageName, weatherIconName } from '../engine/assetNames';
import { AssetImage } from './AssetImage';
import { RecipeQuickBar } from './RecipeQuickBar';
import { ProductIcon } from './ProductIcon';
import { InfoModal } from './InfoModal';
import { useAnim, openingAnimOn } from '../utils/prefs';

interface Props {
  state: GameState;
  dispatch: React.Dispatch<Action>;
  /** v2.38 V38-10：开炉结果先落这里，炉上演出播完再回调弹窗 */
  pendingResult?: AlchemyResult | null;
  onResultReady?: (r: AlchemyResult) => void;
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

// v2.38 V38-08：投料飞行 1.5s；开盖/合盖单独计时，与飞行分开定义（§5.8 第 4 项）
const FLY_MS = 1500;
const LID_MS = 300;

export function AlchemyTable({ state, dispatch, pendingResult, onResultReady, onAdd, onRemove, onHeat, onCraft, onNavigateShop, onBack }: Props) {
  const [expanded, setExpanded] = useState<string | null>(null);
  // v2.32 V32-14/20：炉火与投料位移（只读展示，不改任何数值判定）
  const animOn = useAnim();
  const furnaceRef = useRef<HTMLDivElement | null>(null);
  const [flying, setFlying] = useState<{ id: string; x: number; y: number; fx: number; fy: number } | null>(null);
  // v2.38 V38-08：投料时炉盖开→飞入→合盖（纯视觉，不改判定）
  const [lidOpen, setLidOpen] = useState(false);
  // v2.38 V38-10：开炉演出阶段 idle→quiet→open→rise→回调；只演炉上，不改结算
  const [showStage, setShowStage] = useState<'idle' | 'quiet' | 'open' | 'rise'>('idle');
  // v2.38 V38-05：炼丹规则长文收进「详细说明」弹窗
  const [infoOpen, setInfoOpen] = useState(false);
  // v2.38 V38-06：配方速查 / 奇方传闻两块折叠，默认收起；不写 localStorage（§5.8 第 2 项）
  const [listOpen, setListOpen] = useState({ recipe: false, odd: false });
  const inputs = state.brew.inputs;
  const recipe = findRecipe(inputs);
  const odd = findOddRecipe(inputs);
  const tasting = tastingLines(inputs);
  const estimate = heatEstimateText(state.brew.heat, odd?.heat ?? recipe?.heat ?? null);
  const missing = missingHerbs(state);
  const canCraft = inputs.length >= 2 && missing.length === 0;
  // 炉火只读 tastingLines() 的相合/相冲结果，不改判定
  const taste = tasting.some(l => l.includes('相冲')) ? 'clash' : tasting.length > 1 ? 'harmony' : 'normal';
  // 炉火高度只读 state.brew.heat 三档（仅 CSS 高度，不接预估文本、不接成丹率）
  const flameH = state.brew.heat === 'mild' ? 30 : state.brew.heat === 'medium' ? 46 : 64;
  // v2.1 CR-03：丹房提示由五行天时改为天气 + 炉温修正
  const { weather, tempMod } = weatherOf(state.month);
  const weatherTag = tempMod > 0
    ? `丹房 · ${weather}（炉温 +10%，成丹率 +5%）`
    : tempMod < 0
      ? `丹房 · ${weather}（炉温 -10%，成丹率 -5%）`
      : `丹房 · ${weather}（炉温持平）`;

  // v2.38 V38-10：开炉演出门控。降级或关开关 → 立即回调弹窗；否则 quiet→open→rise 约 1.7s 后回调。
  // 演出只改炉上 class，不碰 reducer 结算；切页卸载时清 timer，由 App 的 3s 兜底接手。
  useEffect(() => {
    if (!pendingResult || !onResultReady) return;
    const reduced = typeof window !== 'undefined' && window.matchMedia
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const small = typeof window !== 'undefined' && window.innerWidth <= 900;
    const shouldPlay = openingAnimOn() && animOn && !reduced && !small;
    const timers: number[] = [];
    if (!shouldPlay) {
      onResultReady(pendingResult);
      return;
    }
    setShowStage('quiet');
    timers.push(window.setTimeout(() => setShowStage('open'), 200));    // ① 静场 0.2s
    timers.push(window.setTimeout(() => setShowStage('rise'), 800));    // ② 掀盖 0.6s
    timers.push(window.setTimeout(() => {                               // ③ 出炉 0.9s
      setShowStage('idle');
      onResultReady(pendingResult);
    }, 1700));
    return () => timers.forEach(t => window.clearTimeout(t));
  }, [pendingResult]);

  const addHerb = (herbId: string, slot: HerbSlot, srcEl?: HTMLElement | null) => {
    // v2.32 V32-14 / v2.38 V38-08：开盖 → 慢飞 1.5s → 合盖，纯视觉；一键配料无 srcEl 不走飞入
    if (animOn && srcEl && furnaceRef.current) {
      const from = srcEl.getBoundingClientRect();
      const to = furnaceRef.current.getBoundingClientRect();
      setLidOpen(true);
      window.setTimeout(() => {
        setFlying({
          id: herbId,
          x: from.left + from.width / 2 - 14,
          y: from.top + from.height / 2 - 14,
          fx: (to.left + to.width / 2) - (from.left + from.width / 2),
          fy: (to.top + to.height / 2) - (from.top + from.height / 2),
        });
        window.setTimeout(() => { setFlying(null); setLidOpen(false); }, FLY_MS);
      }, LID_MS);
    }
    onAdd(herbId, slot);
    setExpanded(null);
  };

  return (
    <div className="panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>炼丹台 · 投料 → 选火候 → 开炉</h2>
        <span className="tag">
          <AssetImage name={weatherIconName(weather, state.month)} className="inline-weather-icon" alt="" />
          {weatherTag}
        </span>
        {/* v2.38 V38-05：奇方规则 / 成丹率 / 演出 / 品质档位收进弹窗 */}
        <button className="ghost small" data-testid="alchemy-info-btn"
          onClick={() => setInfoOpen(true)}>详细说明</button>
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
                      onClick={e => h.slots.length > 1 ? setExpanded(isOpen ? null : h.id) : addHerb(h.id, h.slots[0], e.currentTarget)}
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
                          onClick={e => addHerb(h.id, s, e.currentTarget)}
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
          {/* v2.32 V32-14：投料相冲时阿墨调侃（纯展示，数值判定不变） */}
          {taste === 'clash' && (
            <div className="warn-text" data-testid="alchemy-clash">
              {ASSISTANT.clashQuip ?? '公子，这几味药性相冲，炉里怕是要闹脾气。'}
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
                {monthLabel(entry.month)}第{entry.day}天 · {entry.productName}
                {entry.success
                  ? ` · 炼成 · ${qualityName(entry.quality!)}${entry.isOdd ? ' · 奇方' : ''}`
                  : ` · 失败 · ${entry.reason ?? '未成丹'}`}
              </div>
            ))}
          </div>
          <p className="mnemonic">主药定丹 · 辅药提成功率 · 药引改变异 · 火候定品质</p>
        </div>

        <div>
          {/* v2.32 V32-14：炉火层（相合橙 / 相冲红 / 中性常规），高度只读火候三档 */}
          <div
            className={`alchemy-furnace${showStage !== 'idle' ? ` stage-${showStage}` : ''}${lidOpen ? ' lid-open' : ''}`}
            data-testid="alchemy-furnace"
            data-heat={state.brew.heat}
            data-stage={showStage}
            ref={furnaceRef}
            style={{ '--flame-h': `${flameH}px` } as React.CSSProperties}
          >
            {/* v2.38 V38-07：炉体三层（底图/炉身/炉盖）——底图 1920×1080 场景，body/lid 抠底透明叠加 */}
            <AssetImage name="bg_alchemy_base.webp" className="furnace-layer furnace-base" alt="炼丹台丹炉" />
            <AssetImage name="furnace_body.png" className="furnace-layer furnace-body" alt="" />
            <AssetImage name="furnace_lid.png" className="furnace-layer furnace-lid" alt="" />
            {animOn
              ? <i className={`flame flame-${taste}`} aria-hidden="true" />
              // v2.36 V36-08：关闭动效时给静态炉火图示，不再是一片空白
              : <i className="flame-static" data-testid="flame-static" aria-hidden="true" />}
            {/* v2.38 V38-10：出炉演出——静场熄灭炉火，掀盖后丹药升起（失败冒灰烟） */}
            {showStage !== 'idle' && pendingResult && (
              <span className={`opening-reveal ${pendingResult.success ? `q${pendingResult.quality}` : 'opening-fail'}`}
                data-testid="opening-reveal" aria-hidden="true" />
            )}
          </div>
          {/* v2.32 V32-14：投料位移（药材图标飞向炉口） */}
          {animOn && flying && (
            <AssetImage
              name={herbImageName(flying.id)}
              alt=""
              className="herb-flying"
              style={{
                left: flying.x, top: flying.y,
                ['--fx' as string]: `${flying.fx}px`,
                ['--fy' as string]: `${flying.fy}px`,
              } as React.CSSProperties}
            />
          )}
          {/* v2.38 V38-06：点标题或三角均可展开/收起，默认收起；展开内容一字不改 */}
          <h3 style={{ marginTop: 12 }}>
            <button className="fold-toggle" data-testid="fold-recipe"
              aria-expanded={listOpen.recipe}
              onClick={() => setListOpen(o => ({ ...o, recipe: !o.recipe }))}>
              <span className={`fold-caret ${listOpen.recipe ? 'open' : ''}`} aria-hidden="true">▾</span> 配方速查
            </button>
          </h3>
          {listOpen.recipe && <div className="recipe-list">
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
          </div>}
          <h3 style={{ marginTop: 12 }}>
            <button className="fold-toggle" data-testid="fold-odd"
              aria-expanded={listOpen.odd}
              onClick={() => setListOpen(o => ({ ...o, odd: !o.odd }))}>
              <span className={`fold-caret ${listOpen.odd ? 'open' : ''}`} aria-hidden="true">▾</span> 奇方传闻（8）
            </button>
          </h3>
          {listOpen.odd && <div className="recipe-list">
            {ODD_RECIPES.map(o => {
              // v2.36 V36-07：已解锁才显示精确丹方与火候，未解锁只给线索
              const found = state.codex.includes(`O_${o.id}`);
              const fmt = (g: Record<string, number>) =>
                Object.entries(g).map(([id, n]) => `${getHerb(id).name}×${n}`).join('、') || '不放';
              return (
                <div className="recipe-line" key={o.id}>
                  <b>{o.name}</b><span className="muted"> · {found
                    ? `主：${fmt(o.main)} · 辅：${fmt(o.side)} · 引：${fmt(o.lead)} · 火候：${getHeat(o.heat).name}`
                    : o.unlockHint}</span>
                </div>
              );
            })}
          </div>}
        </div>
      </div>

      {/* v2.38 V38-05：炼丹规则全文（原常驻四段，现收进弹窗；文案一字未改） */}
      {infoOpen && (
        <InfoModal title="炼丹台 · 详细说明" testId="alchemy-info" onClose={() => setInfoOpen(false)}>
          <p>
            奇方须主药、辅药、引药与火候三项完全一致才算奇方；不成方也可能炼出普通丹或残丹，但不会记成奇方。<br />
            系统不会记住上次用的差方；「配方速查」列的是所有已炼成入册的丹方，不是上一次的配方。<br />
            成丹即入册（首次炼成解锁图鉴），之后重复炼制不会改变已入册的丹方。
          </p>
          <p>
            在岗灵仆最高阶位提供成丹率加成：外门 +0 / 内门 +3% / 执事 +6%。当前 +{state.disciples.filter(d => d.hired).reduce((m, d) => Math.max(m, d.rank), 0) >= 3 ? 6 : state.disciples.filter(d => d.hired).reduce((m, d) => Math.max(m, d.rank), 0) === 2 ? 3 : 0}%。
          </p>
          <p>
            炼丹演出：炉火常亮、点药材投料飞入（一键配料不走飞入）、按品质分级的开炉光效、绝品微震、丹药旋转入场；小屏或系统减少动态效果时停动画，炉火改为静态图示，数字文字照常。
          </p>
          <p>
            品质档位：{qualityName(1)} / {qualityName(2)} / {qualityName(3)} / {qualityName(4)} / {qualityName(5)} / {qualityName(6)}。
          </p>
        </InfoModal>
      )}
    </div>
  );
}
