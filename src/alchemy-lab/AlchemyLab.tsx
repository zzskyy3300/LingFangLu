import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BrewResultCard, FurnaceStage, productImageName
} from '../alchemy-scene';
import type {
  BrewResult, FurnaceStageHandle, FurnaceTier, HeatLevel, RevealKind, ScenePhase
} from '../alchemy-scene';

/* 12 味真实药材：id 与母工程 herbs.json 一致，图片由 herbImageName 推导 */
interface Herb { id: string; name: string; slots: HerbSlot[] }
type HerbSlot = 'main' | 'side' | 'lead';

const HERBS: Herb[] = [
  { id: 'HERB_ZIXIAOZHI', name: '紫霄芝', slots: ['main'] },
  { id: 'HERB_GUYUANSHEN', name: '固元参', slots: ['main'] },
  { id: 'HERB_GANLUGEN', name: '甘露根', slots: ['main', 'side'] },
  { id: 'HERB_YUNLING', name: '云苓', slots: ['side'] },
  { id: 'HERB_NINGLU', name: '太阴凝露', slots: ['lead'] },
  { id: 'HERB_BILIANZI', name: '碧莲籽', slots: ['main'] },
  { id: 'HERB_HANTINGCAO', name: '寒汀草', slots: ['main', 'side'] },
  { id: 'HERB_XUMAIGEN', name: '续脉根', slots: ['main'] },
  { id: 'HERB_QINGSHUANGGUO', name: '青霜果', slots: ['main'] },
  { id: 'HERB_YUEHUA', name: '望月华', slots: ['lead'] },
  { id: 'HERB_LIHUOZHUGUO', name: '离火朱果', slots: ['main'] },
  { id: 'HERB_ZAOYANGSUI', name: '燥阳穗', slots: ['side'] }
];

const SLOT_LIMIT: Record<HerbSlot, number> = { main: 3, side: 2, lead: 1 };
const SLOT_NAME: Record<HerbSlot, string> = { main: '主药', side: '辅药', lead: '药引' };
const HEAT_NAME: Record<HeatLevel, string> = { mild: '文火', medium: '中火', fierce: '武火' };
const TIER_NAME: Record<FurnaceTier, string> = {
  1: '素铜炉', 2: '青铜炉', 3: '鎏金炉', 4: '八卦炉'
};
const HEAT_ORDER: Record<HeatLevel, number> = { mild: 0, medium: 1, fierce: 2 };
const QUALITY_NAME: Record<number, string> = {
  0: '炼丹失败', 1: '残丹', 2: '下品', 3: '中品', 4: '上品', 5: '极品', 6: '绝品'
};

const PRODUCTS = [
  { id: 'P01', name: '清心丹' },
  { id: 'P02', name: '回气丹' },
  { id: 'P03', name: '养元丹' },
  { id: 'P04', name: '凝神丹' },
  { id: 'P05', name: '破障丹' }
];

/* 可重放随机：调试时同一操作序列能得到同一结果 */
let seed = 20261208;
function rnd() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}

function rollQuality(heat: HeatLevel): number {
  const d = Math.abs(HEAT_ORDER[heat] - 1);   // 0 = 标准火候
  const r = rnd();
  if (d === 0) return r < 0.14 ? 6 : r < 0.84 ? 5 : r < 0.95 ? 4 : 0;
  if (d === 1) return r < 0.05 ? 6 : r < 0.46 ? 4 : r < 0.8 ? 3 : r < 0.92 ? 2 : 0;
  return r < 0.08 ? 3 : r < 0.42 ? 2 : r < 0.72 ? 1 : 0;
}

interface Input { herbId: string; slot: HerbSlot }

export function AlchemyLab() {
  const stage = useRef<FurnaceStageHandle>(null);
  const [inputs, setInputs] = useState<Input[]>([]);
  const [heat, setHeat] = useState<HeatLevel>('medium');
  const [tier, setTier] = useState<FurnaceTier>(2);
  const [animEnabled, setAnimEnabled] = useState(true);
  const [calib, setCalib] = useState(false);
  const [phase, setPhase] = useState<ScenePhase>('idle');
  const [result, setResult] = useState<BrewResult | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  const [status, setStatus] = useState('点左侧药材投料，选火候后开始炼丹。');

  // v2.42：adding 不再算忙——投料飞行中可继续点药材排队，也可直接开始炼丹跳过
  // brewed 只是「火还着、等出丹」，同样允许继续点出丹
  const busy = phase === 'brewing' || phase === 'reveal';

  const addHerb = useCallback(async (herb: Herb, btn: HTMLButtonElement) => {
    if (busy || inputs.length >= 6) return;
    const slot = herb.slots.find(s => inputs.filter(i => i.slot === s).length < SLOT_LIMIT[s]);
    if (!slot) {
      setStatus(`${herb.name} 没有可用槽位（主≤3 / 辅≤2 / 引≤1）。`);
      return;
    }
    setInputs(prev => [...prev, { herbId: herb.id, slot }]);
    setStatus(`投入 ${herb.name}（${SLOT_NAME[slot]}）……`);
    await stage.current?.addHerb(herb.id, btn);
    setStatus(`已投入 ${herb.name}（${SLOT_NAME[slot]}）。`);
  }, [busy, inputs]);

  const buildResult = useCallback((quality: number): BrewResult => {
    const q = quality;
    const p = PRODUCTS[Math.floor(rnd() * PRODUCTS.length)];
    const heatText = HEAT_NAME[heat];
    const ingText = (['main', 'side', 'lead'] as HerbSlot[])
      .map(s => {
        const list = inputs.filter(i => i.slot === s);
        if (!list.length) return '';
        const tally = list.map(i => HERBS.find(h => h.id === i.herbId)?.name ?? i.herbId);
        return `${SLOT_NAME[s]}：${tally.join('、')}`;
      })
      .filter(Boolean)
      .join(' / ');

    if (q === 0) {
      return {
        kind: 'fail',
        quality: 0,
        heatName: heatText,
        rateText: '—',
        ingredientsText: ingText || '—',
        dayText: '第 1 月 · 第 3 日',
        recipeName: '未成方',
        productName: '—',
        desc: '火候失度，药性相冲，丹药炸炉。',
        effects: ['丹毁 · 药材尽失'],
        effectsWarn: true
      };
    }
    const kind: RevealKind = q === 6 ? 'perfect' : 'success';
    return {
      kind,
      quality: q,
      productId: p.id,
      productName: p.name,
      recipeName: p.name,
      heatName: heatText,
      rateText: `${70 + q * 4}%`,
      ingredientsText: ingText || '—',
      dayText: '第 1 月 · 第 3 日',
      desc: q === 6 ? '丹光冲霄，药气凝为华盖——绝品！' : q >= 5 ? '丹香满室，火候得宜，药力大成。' : '丹成，然火候略有出入，品相平平。',
      effects: q === 6 ? ['清心·iii', '回气·ii', '澄意·i'] : ['清心·ii'],
      effectsWarn: false
    };
  }, [heat, inputs]);

  const craft = useCallback(async (force?: RevealKind | 'auto') => {
    if (busy || inputs.length === 0) return;
    setResult(null);
    setCardOpen(false);
    setStatus(`${HEAT_NAME[heat]}炼制中……`);
    await stage.current?.brew(heat, 2000);

    const q = force === 'perfect' ? 6 : force === 'success' ? 5 : force === 'fail' ? 0 : rollQuality(heat);
    const r = buildResult(q);
    setStatus(q === 0 ? '炸炉！' : `出丹：${QUALITY_NAME[q]}`);
    await stage.current?.reveal(r);
    setResult(r);
    setCardOpen(true);
  }, [busy, inputs, heat, buildResult]);

  /* 单段调试：只播某一段，不动投料 */
  const playOnly = useCallback(async (what: 'add' | 'brew' | 'perfect' | 'success' | 'fail') => {
    if (busy) return;
    if (what === 'add') {
      const btn = document.querySelector<HTMLButtonElement>('.lab-herb-btn');
      if (btn) await stage.current?.addHerb(HERBS[0].id, btn);
      return;
    }
    if (what === 'brew') {
      setStatus('单段：炼制');
      await stage.current?.brew(heat, 2000);
      setStatus('炼制结束（炉火保持，可再点出丹）');
      return;
    }
    const q = what === 'perfect' ? 6 : what === 'success' ? 5 : 0;
    const r = buildResult(q);
    await stage.current?.reveal(r);
    setResult(r);
    setCardOpen(true);
  }, [busy, heat, buildResult]);

  const closeCard = useCallback(() => {
    setCardOpen(false);
    stage.current?.reset();
    setInputs([]);
    setResult(null);
    setStatus('炉已清空。');
  }, []);

  const clearAll = useCallback(() => {
    stage.current?.reset();
    setInputs([]);
    setResult(null);
    setCardOpen(false);
    setStatus('炉已清空。');
  }, []);

  // Enter 开炉（有投料且不忙时）；Esc 关结果卡由 BrewResultCard 自己处理
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || cardOpen || busy || inputs.length === 0) return;
      e.preventDefault();
      craft();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cardOpen, busy, inputs.length, craft]);

  return (
    <div className="lab">
      <header className="lab-top">
        <div className="lab-brand">
          <h1>炼丹台</h1>
          <small>炼丹炉场景动画 · 独立调试台</small>
        </div>
        <div className="lab-toggles">
          <label className={`lab-switch${animEnabled ? ' on' : ''}`}>
            <input
              type="checkbox"
              checked={animEnabled}
              onChange={e => setAnimEnabled(e.target.checked)}
            />
            动画
          </label>
          <label className={`lab-switch${calib ? ' on' : ''}`}>
            <input type="checkbox" checked={calib} onChange={e => setCalib(e.target.checked)} />
            校准框
          </label>
        </div>
      </header>

      <main className="lab-main">
        <section className="lab-panel">
          <div className="lab-panel-head">
            <h2>药材架</h2>
            <span>{inputs.length} / 6</span>
          </div>
          <div className="lab-panel-body">
            <div className="lab-herb-grid">
              {HERBS.map(h => (
                <button
                  key={h.id}
                  className="lab-herb-btn"
                  disabled={busy || inputs.length >= 6}
                  onClick={e => addHerb(h, e.currentTarget)}
                >
                  <img src={`${import.meta.env.BASE_URL}assets/final/herb_${h.id.replace(/^HERB_/i, '').toLowerCase()}.png`} alt="" />
                  <span>{h.name}</span>
                  <em>{h.slots.map(s => SLOT_NAME[s]).join('/')}</em>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className={`lab-stage${calib ? ' lab-calib' : ''}`}>
          <div className="lab-stage-title">{TIER_NAME[tier]} · 九 转 丹 炉</div>
          <FurnaceStage
            ref={stage}
            heat={heat}
            tier={tier}
            animEnabled={animEnabled}
            onPhaseChange={setPhase}
          />
          <div className="lab-stage-foot">
            <span>阶段：{phase}</span>
            <span>火候：{HEAT_NAME[heat]}</span>
          </div>
          <div className="lab-tiers" aria-label="炼丹炉档位">
            {([1, 2, 3, 4] as FurnaceTier[]).map(t => (
              <button
                key={t}
                className={`lab-tier${tier === t ? ' active' : ''}`}
                disabled={busy}
                onClick={() => setTier(t)}
              >
                <b>T{t}</b><span>{TIER_NAME[t]}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="lab-panel">
          <div className="lab-panel-head">
            <h2>丹方 · 火候</h2>
            <span>主≤3 辅≤2 引≤1</span>
          </div>

          <div className="lab-slots">
            {(['main', 'side', 'lead'] as HerbSlot[]).map(s => (
              <div className="lab-slot-row" key={s}>
                <span className="lab-slot-label">{SLOT_NAME[s]}</span>
                <div className="lab-slot-dots">
                  {Array.from({ length: SLOT_LIMIT[s] }, (_, i) => {
                    const item = inputs.filter(x => x.slot === s)[i];
                    const herb = item ? HERBS.find(h => h.id === item.herbId) : null;
                    return (
                      <span className={`lab-dot${item ? ' filled' : ''}`} key={i} title={herb?.name ?? ''}>
                        {herb ? herb.name.slice(0, 1) : ''}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="lab-panel-body">
            <div className="lab-heats">
              {(['mild', 'medium', 'fierce'] as HeatLevel[]).map(h => (
                <button
                  key={h}
                  className={`lab-heat${heat === h ? ' active' : ''}`}
                  disabled={busy}
                  onClick={() => setHeat(h)}
                >
                  <i data-h={h} />
                  <b>{HEAT_NAME[h]}</b>
                  <small>
                    {h === 'mild' ? '幽蓝小火 · 慢燃' : h === 'medium' ? '橙焰摇曳 · 平稳' : '赤红烈焰 · 火星四溅'}
                  </small>
                </button>
              ))}
            </div>

            <button className="lab-primary" disabled={busy || inputs.length === 0} onClick={() => craft()}>
              开 始 炼 丹
            </button>
            <button className="lab-ghost" disabled={busy} onClick={clearAll}>清 炉 重 来</button>

            <div className="lab-dev">
              <div className="lab-dev-label">单段调试</div>
              <div className="lab-dev-btns">
                <button disabled={busy} onClick={() => playOnly('add')}>只投料</button>
                <button disabled={busy} onClick={() => playOnly('brew')}>只炼制</button>
              </div>
              <div className="lab-dev-label">强制出丹</div>
              <div className="lab-dev-btns">
                <button disabled={busy} onClick={() => playOnly('perfect')}>绝品</button>
                <button disabled={busy} onClick={() => playOnly('success')}>成功</button>
                <button disabled={busy} onClick={() => playOnly('fail')}>失败</button>
              </div>
            </div>

            {result && (
              <div className="lab-result-hint">
                <img src={`${import.meta.env.BASE_URL}assets/final/${productImageName(result.productId)}`} alt="" />
                <div>
                  <b>{result.productName ?? '—'}</b>
                  <small>{QUALITY_NAME[result.quality]} · {result.heatName}</small>
                </div>
                <button onClick={() => setCardOpen(true)}>看结果卡</button>
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="lab-foot">
        <span>{status}</span>
        <span className="lab-tip">快捷键：投料后按 Enter 开始炼丹；结果卡 Esc 关闭</span>
      </footer>

      {cardOpen && result && (
        <BrewResultCard result={result} onClose={closeCard} />
      )}
    </div>
  );
}
