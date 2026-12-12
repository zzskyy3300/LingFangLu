import { useEffect, useRef, useState } from 'react';
import type { Action, AlchemyResult, GameState, Heat, HerbSlot } from '../types/game';
import {
  HERBS, HEATS, RECIPES, ODD_RECIPES, FURNACES, getFurnace,
  getHerb, getHeat, getProductDef, weatherOf, qualityName, slotName, ASSISTANT, monthLabel,
  furnaceEffectText, furnaceUnlockText, SLOT_LIMIT
} from '../engine/data';
import { findRecipe, findOddRecipe, missingHerbs, tastingLines, heatEstimateText } from '../engine/alchemy';
import { herbImageName, weatherIconName } from '../engine/assetNames';
import { AssetImage } from './AssetImage';
import { FurnaceStage } from '../alchemy-scene/FurnaceStage';
import type { FurnaceStageHandle } from '../alchemy-scene/FurnaceStage';
import type { BrewResult as SceneBrewResult } from '../alchemy-scene/types';
import { RecipeQuickBar } from './RecipeQuickBar';
import { ProductIcon } from './ProductIcon';
import { InfoModal } from './InfoModal';
import { MODAL_ART, modalArtVar } from '../engine/newAssets';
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

// v2.50 预览版 P-V14：未解锁丹方只给奇丹式线索；不改 findRecipe / 契约池 / 图鉴
export const RECIPE_HINTS: Record<string, string> = {
  P03: '回气丹 · 紫霄芝为鼎，固元参佐之，甘露根与云苓同入，太阴凝露引气，中火养之',
  P04: '护脉丹 · 续脉根为骨，固元参续之，云苓、甘露根相佐，望月华引脉，中火温养',
  P05: '暴烈丹 · 离火朱果聚于炉心，燥阳穗煽焰，甘露根稍制其暴，武火急催，无引自烈'
};

export function recipeVisible(productId: string, stage: GameState['stage']): boolean {
  if (productId === 'P01' || productId === 'P02') return true;
  if (productId === 'P03') return stage >= 2;
  if (productId === 'P04') return stage >= 3;
  if (productId === 'P05') return stage >= 4;
  return true;
}

// v2.42：投料 2s、合盖炼制 2s 的时序统一在 FurnaceStage 内，本组件只编排调用顺序
const BREW_MS = 2000;

export function AlchemyTable({ state, dispatch, pendingResult, onResultReady, onAdd, onRemove, onHeat, onCraft, onNavigateShop, onBack }: Props) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const animOn = useAnim();
  // v2.42：炉上表现全部交给纯表现组件；本组件不持有飞行/开盖状态
  const stageRef = useRef<FurnaceStageHandle | null>(null);
  // v2.42 V42-19：一键配料动画用自增序号触发，保证重复点同一丹方也重播
  const [flySeq, setFlySeq] = useState(0);
  const flySeqConsumedRef = useRef(0);
  const genRef = useRef(0);
  // v2.38 V38-05：炼丹规则长文收进「详细说明」弹窗
  const [infoOpen, setInfoOpen] = useState(false);
  // v2.38 V38-06：配方速查 / 奇方传闻两块折叠，默认收起；不写 localStorage（§5.8 第 2 项）
  const [listOpen, setListOpen] = useState({ recipe: false, odd: false });
  // v2.42 V42-27：投料被拒按三类分别弹提示框（单味达上限 / 槽位已满 / 库存不足）
  const [rejectTip, setRejectTip] = useState<{ title: string; body: string[] } | null>(null);
  // v2.43 V43-03：丹炉解锁确认框（满足条件后弹一次；拒绝后保留常驻「解锁」按钮）
  const [unlockAsk, setUnlockAsk] = useState<{ tier: 1 | 2 | 3 | 4 } | null>(null);
  const [unlockMsg, setUnlockMsg] = useState('');
  const inputs = state.brew.inputs;
  // v2.42 V42-19：effect 只依赖序号，投料内容用 ref 读最新值，避免闭包读到旧 inputs
  const inputsRef = useRef(inputs);
  inputsRef.current = inputs;
  const recipe = findRecipe(inputs);
  const odd = findOddRecipe(inputs);
  const tasting = tastingLines(inputs);
  const estimate = heatEstimateText(state.brew.heat, odd?.heat ?? recipe?.heat ?? null);
  const missing = missingHerbs(state);
  // v2.42：炉档来自存档；解锁与燃料费都走香火（resources.clean）
  const furnaceTier = state.brew.furnaceTier ?? 1;
  const furnace = getFurnace(furnaceTier);
  const unlocked = state.furnaceUnlocked ?? [1];
  // 相冲驱动炉火配色（红）+ 阿墨调侃文案；相合转橙；两者都只改表现，不改火候档与判定
  const clash = tasting.some(l => l.includes('相冲'));
  const harmony = !clash && tasting.some(l => l.includes('相合'));
  // v2.48 V48-10：药性氛围 → FurnaceStage 的 data-mood
  const mood = clash ? 'clash' : harmony ? 'harmony' : 'neutral';
  const canCraft = inputs.length >= 2 && missing.length === 0
    && unlocked.includes(furnaceTier) && state.resources.clean >= furnace.fuelCost;

  /**
   * v2.43 V43-03：把「解锁条件」与「香火是否够」拆开。
   * 非金钱条件满足即视为「可解锁」，此时按钮可点、下方出现常驻「解锁」按钮；
   * 香火不足不再静默禁用，而是进确认框后给「香火不足，还差 N」提示。
   */
  const unlockConditionsMet = (tier: number): boolean => {
    const f = getFurnace(tier);
    const brewsOk = f.unlock.brews <= 0 || (state.brewCount ?? 0) >= f.unlock.brews;
    const prev = (tier - 1) as 1 | 2 | 3 | 4;
    const byTierOk = f.unlock.byTier <= 0 || (state.furnaceBrewCount?.[prev] ?? 0) >= f.unlock.byTier;
    const codexOk = f.unlock.codex <= 0 || state.codex.length >= f.unlock.codex;
    const stageOk = state.stage >= f.unlock.stage;
    return brewsOk && byTierOk && codexOk && stageOk;
  };
  const canAffordFurnace = (tier: number): boolean =>
    state.resources.clean >= getFurnace(tier).unlockCost;
  /** 打开确认框：清掉上一次的差额提示，记录已问过（每档只自动弹一次） */
  const askUnlock = (tier: 1 | 2 | 3 | 4) => {
    setUnlockMsg('');
    setUnlockAsk({ tier });
  };
  const confirmUnlock = () => {
    if (!unlockAsk) return;
    const f = getFurnace(unlockAsk.tier);
    if (!canAffordFurnace(unlockAsk.tier)) {
      setUnlockMsg(`香火不足，还差 ${f.unlockCost - state.resources.clean} 香火`);
      return;
    }
    dispatch({ type: 'UNLOCK_FURNACE', tier: unlockAsk.tier });
    setUnlockAsk(null);
    setUnlockMsg('');
  };

  /** 逐条列差多少才能解锁，给炉档按钮的 title 用 */
  const furnaceLockReason = (tier: number): string => {
    const f = getFurnace(tier);
    const gap: string[] = [];
    if (state.stage < f.unlock.stage) gap.push(`需进入第 ${f.unlock.stage} 幕`);
    if (f.unlock.brews > 0 && (state.brewCount ?? 0) < f.unlock.brews) {
      gap.push(`还需累计炼丹 ${f.unlock.brews - (state.brewCount ?? 0)} 次`);
    }
    if (f.unlock.byTier > 0) {
      const prev = (f.tier - 1) as 1 | 2 | 3 | 4;
      const done = state.furnaceBrewCount?.[prev] ?? 0;
      if (done < f.unlock.byTier) {
        gap.push(`还需用${getFurnace(prev).name}炼丹 ${f.unlock.byTier - done} 次`);
      }
    }
    if (state.codex.length < f.unlock.codex) gap.push(`图鉴还差 ${f.unlock.codex - state.codex.length} 格`);
    if (state.resources.clean < f.unlockCost) gap.push(`香火不足 ${f.unlockCost - state.resources.clean}`);
    return gap.join('；');
  };

  /**
   * v2.43 V43-03：某档炉首次满足全部非金钱条件时自动弹一次确认框。
   * 用 `furnaceUnlockAsked_{tier}` 布尔标志随存档持久化——点「否」后不再骚扰，
   * 改由炉档下方常驻的「解锁」按钮随时再买。
   */
  useEffect(() => {
    const target = FURNACES.find(f => f.tier !== 1
      && !unlocked.includes(f.tier)
      && unlockConditionsMet(f.tier)
      && !state.flags[`furnaceUnlockAsked_${f.tier}`]);
    if (!target) return;
    setUnlockMsg('');
    setUnlockAsk({ tier: target.tier as 1 | 2 | 3 | 4 });
    dispatch({
      type: 'DEBUG_SET',
      patch: { flags: { ...state.flags, [`furnaceUnlockAsked_${target.tier}`]: true } },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.stage, state.brewCount, state.codex.length, state.furnaceBrewCount, state.furnaceUnlocked]);
  /**
   * v2.43 V43-02：「详细说明」不再写死次数 / 图鉴门槛，改为按 furnaces.json 生成，
   * 与悬停小窗口、aria-label 同源（都走 furnaceUnlockText），三处不会互相矛盾。
   */
  const furnaceRuleText = FURNACES.map(f => {
    if (f.tier === 1) return `${f.name}初始可用`;
    const bonus: string[] = [];
    if (f.doubleRate > 0) bonus.push(`炼成有 ${Math.round(f.doubleRate * 100)}% 概率得双份丹`);
    if (f.tripleRate > 0) bonus.push(`${Math.round(f.tripleRate * 100)}% 概率三份`);
    return `${f.name}：${furnaceUnlockText(f)}${bonus.length ? '，' + bonus.join('、') : ''}`;
  }).join('；');

  // v2.1 CR-03：丹房提示由五行天时改为天气 + 炉温修正
  const { weather, tempMod } = weatherOf(state.month);
  const weatherTag = tempMod > 0
    ? `丹房 · ${weather}（炉温 +10%，成丹率 +5%）`
    : tempMod < 0
      ? `丹房 · ${weather}（炉温 -10%，成丹率 -5%）`
      : `丹房 · ${weather}（炉温持平）`;

  // v2.42：结果先落 pending，炉上依次「合盖炼制 2s → 开盖出丹」后才回调弹窗。
  // 生成 token 防止切页/清炉后旧流程回写；降级/小屏直接回调，App 6s 兜底仍在。
  useEffect(() => {
    if (!pendingResult || !onResultReady) return;
    const gen = ++genRef.current;
    const reduced = typeof window !== 'undefined' && window.matchMedia
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const small = typeof window !== 'undefined' && window.innerWidth <= 900;
    const shouldPlay = openingAnimOn() && animOn && !reduced && !small;
    if (!shouldPlay) {
      onResultReady(pendingResult);
      return;
    }
    const sceneResult: SceneBrewResult = {
      kind: !pendingResult.success ? 'fail'
        : (pendingResult.quality ?? 0) >= 6 ? 'perfect' : 'success',
      quality: pendingResult.success ? Number(pendingResult.quality ?? 0) : 0,
      productId: pendingResult.product?.id,
      productName: pendingResult.product?.name,
      heatName: getHeat(state.brew.heat).name,
      rateText: `成丹率 ${Math.round(pendingResult.rate * 100)}%`,
      ingredientsText: inputs.map(i => getHerb(i.herbId).name).join('、'),
      dayText: `${monthLabel(state.month)}第${state.day}天`,
      effects: pendingResult.lines,
      desc: pendingResult.revealNarration,
    };
    let cancelled = false;
    void (async () => {
      await stageRef.current?.brew(state.brew.heat, BREW_MS);
      if (cancelled || gen !== genRef.current) return;
      await stageRef.current?.reveal(sceneResult);
      if (cancelled || gen !== genRef.current) return;
      onResultReady(pendingResult);
    })();
    return () => { cancelled = true; };
  }, [pendingResult]);

  // v2.42 V42-04/V42-19：一键配料后所有药材按份展开、同一帧起飞、并行飞入。
  // 用自增序号触发而非布尔标志：同一丹方重复点击也能重播，不会因为 inputs 内容相同被吞掉。
  useEffect(() => {
    if (!flySeq || flySeq === flySeqConsumedRef.current) return;
    flySeqConsumedRef.current = flySeq;
    if (!animOn || !stageRef.current) return;
    const buttons = new Map<string, HTMLElement>();
    document.querySelectorAll<HTMLElement>('[data-herb-id]').forEach(el => {
      const id = el.dataset.herbId;
      if (id && !buttons.has(id)) buttons.set(id, el);
    });
    // 药材按钮不在 DOM（折叠/其他页签）时的兜底起点：药材架中心
    const grid = document.querySelector<HTMLElement>('.herb-grid');
    const gr = grid?.getBoundingClientRect();
    const fallback = gr && gr.width > 0
      ? { x: gr.left + gr.width / 2, y: gr.top + gr.height / 2 }
      : undefined;
    void stageRef.current.addHerbs(inputsRef.current.map(i => ({
      herbId: i.herbId,
      fromEl: buttons.get(i.herbId) ?? null,
      from: fallback,
    })));
  }, [flySeq, animOn]);

  /**
   * v2.42 V42-27：投料被拒的三类原因。
   * 优先级与 ADD_HERB 一致：单味达上限（3 份）→ 槽位已满（主 3 / 辅 2 / 引 1，所有药材共享）→ 库存不足。
   */
  const herbReject = (herbId: string, slot: HerbSlot): { title: string; body: string[] } | null => {
    const herb = getHerb(herbId);
    const totalPut = inputs.filter(i => i.herbId === herbId).length;
    const inSlot = inputs.filter(i => i.slot === slot).length;
    const limit = SLOT_LIMIT[slot];
    const stock = state.inventory[herbId] ?? 0;
    if (totalPut >= 3) {
      return {
        title: `${herb.name} 已达单味上限`,
        body: [
          `同一味药材最多投 3 份，当前已投 ${totalPut} 份。`,
          '第 4 份起不再叠加药效（第 2 份 70%、第 3 份 40%）。先撤回一份，或换一味药材。',
        ],
      };
    }
    if (inSlot >= limit) {
      return {
        title: `${slotName(slot)}已满`,
        body: [
          `${slotName(slot)}共 ${limit} 位，当前已投满 ${inSlot} 位。`,
          `这 ${limit} 位由所有药材共享，不是每味药各占一份。先点投料区已投的药材撤回一份，再投${herb.name}。`,
        ],
      };
    }
    if (totalPut >= stock) {
      return {
        title: `${herb.name} 库存不足`,
        body: [
          `库存 ${stock} 份，已全部投进炉里。`,
          '需要更多请点「前往药材园」采购。',
        ],
      };
    }
    return null;
  };

  const addHerb = (herbId: string, slot: HerbSlot, srcEl?: HTMLElement | null) => {
    // v2.42 V42-27：被拒时不再静默，按原因分三类弹提示框
    const reject = herbReject(herbId, slot);
    if (reject) { setRejectTip(reject); return; }
    onAdd(herbId, slot);
    setExpanded(null);
    // v2.42：手动投料走 13 帧弧线 + 排队；一键配料走 addHerbs 并行分支
    if (animOn && srcEl) void stageRef.current?.addHerb(herbId, srcEl);
  };

  return (
    <div className="panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>炼丹台 · 投料 → 选火候 → 开始炼丹</h2>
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
          <RecipeQuickBar state={state} dispatch={dispatch} onPicked={() => setFlySeq(n => n + 1)} />
          <div className="herb-grid">
            {HERBS.map(h => {
              const stock = state.inventory[h.id] ?? 0;
              const totalPut = inputs.filter(i => i.herbId === h.id).length;
              const isOpen = expanded === h.id;
              // v2.42 V42-27：多槽位药是展开开关，始终可点；单槽位药投不进去就灰化（但仍可点出提示）
              const blocked = totalPut >= 3 || (h.slots.length === 1 && totalPut >= stock);
              return (
                <div className={`herb-card ${isOpen ? 'open' : ''}`} key={h.id}>
                  {/* v2.14 CR-05：药材名前加图（复用 12 味药材精细图） */}
                  <div className="herb-card-head">
                    <AssetImage name={herbImageName(h.id)} className="herb-thumb" alt={h.name} />
                    <button
                      className="herb-name"
                      data-herb-id={h.id}
                      aria-disabled={blocked || undefined}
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
                      {h.slots.map(s => {
                        const full = inputs.filter(i => i.slot === s).length >= SLOT_LIMIT[s];
                        return (
                          <button
                            key={s}
                            className="small ghost"
                            aria-disabled={full || totalPut >= 3 || totalPut >= stock || undefined}
                            onClick={e => addHerb(h.id, s, e.currentTarget)}
                          >投{slotName(s)}</button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <p className="muted" style={{ marginTop: 8 }}>
            单味最多投 3 份（第 2 份药效 70%、第 3 份 40%）；主药 3 位 / 辅药 2 位 / 药引 1 位由所有药材共享，不是每味各占一份。库存不足请先采购。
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
          {clash && (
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
          {/* v2.42 V42-11：四档炉——T1 初始持有，其余需幕/次数/图鉴/香火解锁 */}
          <h3 style={{ marginTop: 12 }}>丹炉 · 四选一</h3>
          <div className="furnace-tier-bar">
            {FURNACES.map(f => {
              const isUnlocked = unlocked.includes(f.tier);
              const selected = f.tier === furnaceTier;
              const reason = isUnlocked ? '' : furnaceLockReason(f.tier);
              // v2.43 V43-01/03：未付费只算「可解锁」，不再直接扣款；点击先进确认框
              const unlockable = !isUnlocked && unlockConditionsMet(f.tier);
              // v2.42 V42-23/24：第二行 = 条件（仅未解锁）· 每炉燃料 · 效果；
              // 燃料费作为丹炉特性保留，不再写「还差/还需/不足」的差额文字。
              const detail = isUnlocked
                ? `每炉燃料 ${f.fuelCost} 香火 · ${furnaceEffectText(f)}`
                : `${furnaceUnlockText(f)} · 每炉燃料 ${f.fuelCost} 香火 · ${furnaceEffectText(f)}`;
              return (
                <span className="furnace-tier-wrap" key={f.tier}>
                  <button
                    className={`furnace-tier-btn${selected ? ' selected' : ''}`}
                    data-testid={`furnace-tier-${f.tier}`}
                    disabled={!isUnlocked && !unlockable}
                    /* v2.42 V42-15：不挂原生 title（会与自定义悬停小窗口重叠），
                       未解锁原因改走 aria-label，读屏仍可读，鼠标不再弹系统提示 */
                    aria-label={isUnlocked ? f.name : `${f.name}：${reason}`}
                    onClick={() => {
                      if (isUnlocked) dispatch({ type: 'SELECT_FURNACE', tier: f.tier });
                      else askUnlock(f.tier);
                    }}
                  >
                    <b>{f.name}</b>
                  </button>
                  {/* v2.43 V43-03：条件已满足但未购买时，炉档下方常驻「解锁」按钮 */}
                  {unlockable && (
                    <button
                      className="furnace-unlock-btn"
                      data-testid={`furnace-unlock-${f.tier}`}
                      onClick={() => askUnlock(f.tier)}
                    >解锁</button>
                  )}
                  <span
                    className="furnace-tier-tip"
                    aria-hidden="true"
                    style={{ backgroundImage: `url(${import.meta.env.BASE_URL}assets/final/alchemy_tooltip_bg.png)` }}
                  >
                    <b>{f.name}</b>
                    <span className="furnace-tier-tip-flavor">{f.flavor}</span>
                    <span className="furnace-tier-tip-detail">{detail}</span>
                  </span>
                </span>
              );
            })}
          </div>
          {furnace.feature && (
            <div className="tag q2" style={{ display: 'inline-block', marginTop: 8 }}>
              {furnace.name}：{furnace.feature}
            </div>
          )}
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
            <button onClick={() => { stageRef.current?.skipHerbAnimation(); onCraft(); }} disabled={!canCraft}>
              开始炼丹
            </button>
            <button className="ghost" onClick={() => {
              stageRef.current?.reset();
              inputs.forEach(i => onRemove(i.herbId, i.slot));
            }}>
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
          {/* v2.42 V42-02/V42-12：原页面三栏结构、炉位与容器尺寸不变；
              旧三层炉图换成内嵌新场景；底图改用新模块炼丹房图 alchemy_room_bg.png */}
          <div
            className="alchemy-furnace"
            data-testid="alchemy-furnace"
            data-heat={state.brew.heat}
            data-tier={furnaceTier}
          >
            <AssetImage name="alchemy_room_bg.png" className="furnace-layer furnace-base" alt="炼丹房" />
            <FurnaceStage
              ref={stageRef}
              className="alchemy-stage-overlay"
              heat={state.brew.heat}
              tier={furnaceTier}
              animEnabled={animOn}
              mood={mood}
              showRoomBg={false}
            />
          </div>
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
              if (!recipeVisible(r.productId, state.stage)) {
                return (
                  <div className="recipe-line" key={r.productId} data-testid={`recipe-locked-${r.productId}`}>
                    <b>{getProductDef(r.productId).name}</b>
                    <span className="muted"> · {RECIPE_HINTS[r.productId]}</span>
                  </div>
                );
              }
              const fmt = (group: Record<string, number>) =>
                Object.entries(group).map(([id, n]) => `${getHerb(id).name}×${n}`).join('、') || '不放';
              return (
                <div className="recipe-line" key={r.productId} data-testid={`recipe-open-${r.productId}`}>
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

      {/* v2.43 V43-03：丹炉解锁确认框（是 / 否）。确认前绝不扣款，UNLOCK_FURNACE 仍是唯一扣费点 */}
      {unlockAsk && (() => {
        const f = getFurnace(unlockAsk.tier);
        return (
          <div
            className="modal-backdrop"
            data-testid="furnace-unlock-confirm"
            onClick={e => { if (e.target === e.currentTarget) { setUnlockAsk(null); setUnlockMsg(''); } }}
          >
            <div className="modal info-modal" data-art="1" data-kind="info"
              style={modalArtVar(MODAL_ART.brew) as React.CSSProperties}
              role="dialog" aria-modal="true" aria-label="解锁丹炉">
              <button className="info-modal-close" data-testid="furnace-unlock-confirm-close"
                onClick={() => { setUnlockAsk(null); setUnlockMsg(''); }}
                aria-label="关闭" title="关闭">×</button>
              <h2>解锁丹炉</h2>
              <div className="info-modal-body">
                <p data-testid="furnace-unlock-question">
                  {`「${f.name}」已经满足解锁条件，需要支付 ${f.unlockCost} 香火，是否购买？`}
                </p>
                {unlockMsg && <p className="warn-text" data-testid="furnace-unlock-msg">{unlockMsg}</p>}
              </div>
              <div className="actions">
                <button data-testid="furnace-unlock-yes" onClick={confirmUnlock}>是</button>
                <button className="ghost" data-testid="furnace-unlock-no"
                  onClick={() => { setUnlockAsk(null); setUnlockMsg(''); }}>否</button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* v2.42 V42-27：投料被拒的三类提示框（单味达上限 / 槽位已满 / 库存不足） */}
      {rejectTip && (
        <InfoModal title={rejectTip.title} testId="herb-reject-tip" onClose={() => setRejectTip(null)}>
          {rejectTip.body.map((line, i) => <p key={i}>{line}</p>)}
        </InfoModal>
      )}

      {/* v2.38 V38-05：炼丹规则全文（原常驻四段，现收进弹窗；文案一字未改） */}
      {infoOpen && (
        <InfoModal title="炼丹台 · 详细说明" testId="alchemy-info" onClose={() => setInfoOpen(false)}>
          <p>
            奇方须主药、辅药、引药与火候三项完全一致才算奇方；不成方也可能炼出普通丹或残丹，但不会记成奇方。<br />
            系统不会记住上次用的差方；「配方速查」列的是所有已炼成入册的丹方，不是上一次的配方。<br />
            成丹即入册（首次炼成解锁图鉴），之后重复炼制不会改变已入册的丹方。
          </p>
          <p>
            在岗灵仆最高阶位提供成丹率加成（与是否托管无关）：外门 +0 / 内门 +2% / 执事 +5%。当前 +{state.disciples.filter(d => d.hired).reduce((m, d) => Math.max(m, d.rank), 0) >= 3 ? 5 : state.disciples.filter(d => d.hired).reduce((m, d) => Math.max(m, d.rank), 0) === 2 ? 2 : 0}%。
          </p>
          <p>
            炼丹演出：手动点药材走 2 秒弧线飞入（可继续点其他药材排队），一键配料则全部药材同时起飞；点「开始炼丹」可跳过剩余投料动画，合盖炼制 2 秒后再开盖出丹。小屏或系统减少动态效果时停动画，数字文字照常。
          </p>
          <p>
            丹炉：{furnaceRuleText}。每炉按档位扣燃料费，成败都扣；高档位另有成丹率、品质与保底提升。
          </p>
          <p>
            品质档位：{qualityName(1)} / {qualityName(2)} / {qualityName(3)} / {qualityName(4)} / {qualityName(5)} / {qualityName(6)}。
          </p>
        </InfoModal>
      )}
    </div>
  );
}
