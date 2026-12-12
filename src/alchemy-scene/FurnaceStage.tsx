import {
  forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState
} from 'react';
import { createPortal } from 'react-dom';
import type { BrewResult, FurnaceTier, HeatLevel, ScenePhase } from './types';
import { STAGE, TIER_GEOMETRY } from './types';
import {
  DEFAULT_ASSET_BASE, assetUrl, furnaceBodyName, furnaceLiddedName,
  herbImageName, productImageName, FIRE_IMAGE_NAME, REVEAL_GLOW_IMAGE_NAME,
  ROOM_BG_IMAGE_NAME,
} from './assets';
import { useAutoScale } from './useAutoScale';
import './alchemy-scene.css';

/* —— 时序常量（集中在这里，改节奏只改这里） —— */
const FLY_MS = 2000;      // v2.42：单味投料弧线时长
const LID_MS = 380;       // v2.42：切图晃动时长
const BREW_MS = 2000;     // v2.42：合盖炼制时长
const REVEAL_MS = { perfect: 2400, success: 2000, fail: 2000 } as const;
const ARC = 60;           // 上抛弧线峰值抬升
const JITTER = 15;        // ±15px 随机起伏幅度

export interface FurnaceStageProps {
  /** 火候：只影响火焰配色/尺寸/频率，不参与任何数值判定 */
  heat?: HeatLevel;
  /** 炉子档位 1~4，默认 2（青铜）。只换贴图与几何，不改任何玩法数值 */
  tier?: FurnaceTier;
  /** 关闭动画：所有流程瞬时到终态（低配 / 晕动症 / 窄屏） */
  animEnabled?: boolean;
  /** v2.48 V48-10：药性氛围（相冲红 / 相合橙 / 中性）。只改火焰配色，不改火候档与判定。 */
  mood?: 'clash' | 'harmony' | 'neutral';
  /** 资源基址，默认母工程 public/assets/final/ */
  assetBase?: string;
  /** v2.42 V42-08：是否显示炼丹房水墨背景；游戏内 false（沿用原底图），调试台 true */
  showRoomBg?: boolean;
  /** 固定缩放；不传则按容器宽度自适应 */
  scale?: number;
  className?: string;
  onPhaseChange?: (phase: ScenePhase) => void;
}

export interface FurnaceStageHandle {
  /** 手动投一味药：从 fromEl 中心弧线飞入炉口。无 fromEl 或关动画时直接返回 */
  addHerb: (herbId: string, fromEl?: HTMLElement | null) => Promise<void>;
  /** v2.42：一键配料——全部药材同一帧起飞、并行飞入。fromEl 缺失时用 from 兜底坐标 */
  addHerbs: (herbs: { herbId: string; fromEl?: HTMLElement | null; from?: { x: number; y: number } }[]) => Promise<void>;
  /** v2.42：立即取消全部飞行体与队列（药材判定已由调用方完成，不丢药） */
  skipHerbAnimation: () => void;
  /** 开炉：合盖晃动、青烟、炉底火，持续 durationMs 后返回 */
  brew: (heat?: HeatLevel, durationMs?: number) => Promise<void>;
  /** 出丹：光柱 + 丹药升腾 + 火星；失败改浓烟 */
  reveal: (result: BrewResult) => Promise<void>;
  /** 立即复位 */
  reset: () => void;
}

interface FlyState {
  id: number;
  herbId: string;
  x0: number; y0: number;
  x1: number; y1: number;
  keyframes: Keyframe[];
}

interface Spark { id: number; sx: number; sy: number; delay: number; size: number }
interface Puff { id: number; delay: number; drift: number }

/**
 * 炼丹炉舞台。
 * 纯表现组件：命令式驱动（addHerb → brew → reveal → reset），不持有玩法状态。
 * 几何全部来自 STAGE 常量，配合 transform: scale 自适应。
 */
export const FurnaceStage = forwardRef<FurnaceStageHandle, FurnaceStageProps>(
  function FurnaceStage(
    { heat = 'mild', tier = 2, animEnabled = true, mood = 'neutral', assetBase = DEFAULT_ASSET_BASE, showRoomBg = true, scale: fixedScale, className, onPhaseChange },
    ref
  ) {
    const geo = TIER_GEOMETRY[tier] ?? TIER_GEOMETRY[2];
    const { hostRef, scale, height } = useAutoScale(STAGE.W, STAGE.H, fixedScale);
    const sceneRef = useRef<HTMLDivElement | null>(null);
    const aliveRef = useRef(true);
    const timersRef = useRef<number[]>([]);

    const [phase, setPhase] = useState<ScenePhase>('idle');
    const [lidOpen, setLidOpen] = useState(false);
    const [flies, setFlies] = useState<FlyState[]>([]);
    const queueRef = useRef<{ herbId: string; fromEl: HTMLElement | null }[]>([]);
    const animRef = useRef<Map<number, Animation>>(new Map());
    // v2.42 V42-19 订正：portal 节点挂载后由 ref 回调登记，playBatch 从 Map 里可靠取节点，
    // 不再靠 rAF 里 querySelector 碰运气（React 未 commit 时会查不到而静默丢动画）。
    const flyNodesRef = useRef<Map<number, HTMLElement>>(new Map());
    const flyIdRef = useRef(0);
    const runningRef = useRef(false);
    const genRef = useRef(0);   // 清炉/跳过后废弃旧的异步流程
    const [result, setResult] = useState<BrewResult | null>(null);
    const [sparks, setSparks] = useState<Spark[]>([]);
    const [puffs, setPuffs] = useState<Puff[]>([]);

    useEffect(() => () => {
      aliveRef.current = false;
      timersRef.current.forEach(id => window.clearTimeout(id));
    }, []);

    const later = useCallback((ms: number) => new Promise<void>(resolve => {
      const id = window.setTimeout(() => {
        timersRef.current = timersRef.current.filter(t => t !== id);
        resolve();
      }, ms);
      timersRef.current.push(id);
    }), []);

    const goPhase = useCallback((p: ScenePhase) => {
      if (!aliveRef.current) return;
      setPhase(p);
      onPhaseChange?.(p);
    }, [onPhaseChange]);

    /** 元素中心的视口坐标。飞行体挂到 document.body，必须用视口坐标而非舞台逻辑坐标，
        否则药材从第一栏飞向第三栏时，起点会被炉区容器的 overflow:hidden 裁掉。 */
    const centerOf = useCallback((el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, []);

    /** 炉口在视口中的位置（舞台 transform: scale 后要乘回缩放比） */
    const mouthViewport = useCallback(() => {
      const scene = sceneRef.current;
      if (!scene) return null;
      const r = scene.getBoundingClientRect();
      const s = r.width / STAGE.W || 1;
      return { x: r.left + geo.mouthCx * s, y: r.top + geo.mouthCy * s };
    }, [geo.mouthCx, geo.mouthCy]);

    const skipHerbAnimation = useCallback(() => {
      genRef.current += 1;
      queueRef.current = [];
      runningRef.current = false;
      animRef.current.forEach(a => { try { a.cancel(); } catch { /* noop */ } });
      animRef.current.clear();
      flyNodesRef.current.clear();
      setFlies([]);
    }, []);

    const reset = useCallback(() => {
      skipHerbAnimation();
      setLidOpen(false);
      setResult(null);
      setSparks([]);
      setPuffs([]);
      goPhase('idle');
    }, [goPhase, skipHerbAnimation]);

    /** v2.42：生成一味药的 13 帧弧线（上抛 + ±15px 随机起伏 + 先大后小）。
        from/to 都是视口坐标，飞行体 fixed 定位在 body 上，跨栏可见。 */
    const makeFly = useCallback((
      id: number, herbId: string,
      from: { x: number; y: number }, to: { x: number; y: number }
    ): FlyState => {
      const x1 = to.x, y1 = to.y;
      const dx = x1 - from.x, dy = y1 - from.y;
      const keyframes: Keyframe[] = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const env = Math.sin(Math.PI * t);
        const jitter = (Math.random() * 2 - 1) * JITTER * env;
        const scale = t <= 0.45 ? 1 + 0.3 * (t / 0.45) : 1.3 - 1.1 * ((t - 0.45) / 0.55);
        keyframes.push({
          offset: t,
          transform: `translate(${from.x + dx * t}px,${from.y + dy * t - ARC * 4 * t * (1 - t) + jitter}px) scale(${scale.toFixed(3)})`,
          opacity: t > 0.88 ? Number(((1 - t) / 0.12).toFixed(3)) : 1
        });
      }
      return { id, herbId, x0: from.x, y0: from.y, x1, y1, keyframes };
    }, []);

    /** 真正播放一批飞行体：同一帧生成、并行播放、全部落定后回到 idle */
    const playBatch = useCallback(async (items: { herbId: string; from: { x: number; y: number } }[]) => {
      const gen = genRef.current;
      const to = mouthViewport();
      if (!to) return;
      setLidOpen(true);
      goPhase('adding');
      const batch = items.map(it => makeFly(++flyIdRef.current, it.herbId, it.from, to));
      const ids = batch.map(f => f.id);
      setFlies(prev => [...prev, ...batch]);
      // V42-19 订正：setFlies 是异步更新，rAF 里 querySelector 常查不到节点而静默跳动画。
      // 改为轮询 flyNodesRef（portal 挂载时由 ref 回调登记），最多 40 帧后兜底完成。
      const promises = batch.map((f, i) => new Promise<void>(resolve => {
        let tries = 0;
        const tick = () => {
          if (!aliveRef.current || gen !== genRef.current) { resolve(); return; }
          const el = flyNodesRef.current.get(ids[i]);
          if (el) {
            const anim = el.animate(f.keyframes, { duration: FLY_MS, easing: 'linear', fill: 'forwards' });
            animRef.current.set(ids[i], anim);
            anim.finished.then(() => resolve()).catch(() => resolve());
            return;
          }
          if (++tries >= 40) { resolve(); return; }   // 兜底：超时也不静默丢药
          window.requestAnimationFrame(tick);
        };
        window.requestAnimationFrame(tick);
      }));
      await Promise.all(promises);
      if (!aliveRef.current || gen !== genRef.current) return;
      ids.forEach(id => animRef.current.delete(id));
      setFlies(prev => prev.filter(f => !batch.includes(f)));
      if (!runningRef.current || queueRef.current.length === 0) {
        runningRef.current = false;
        setLidOpen(false);
        goPhase('idle');
      }
    }, [goPhase, makeFly, mouthViewport]);

    const addHerb = useCallback(async (herbId: string, fromEl?: HTMLElement | null) => {
      // V42-31：新一轮投料先清掉上一炉的出丹表现（丹药图/光芒/文字/火星），
      // 否则出丹后关弹窗直接投料会让丹药图一直悬浮在炉上。
      setResult(null);
      setSparks([]);
      if (!animEnabled || !fromEl) return;
      queueRef.current.push({ herbId, fromEl });
      if (runningRef.current) return;
      runningRef.current = true;
      const gen = genRef.current;
      while (runningRef.current && queueRef.current.length && gen === genRef.current) {
        const item = queueRef.current.shift()!;
        if (!item.fromEl) continue;
        await playBatch([{ herbId: item.herbId, from: centerOf(item.fromEl) }]);
      }
      if (gen === genRef.current) { runningRef.current = false; setLidOpen(false); goPhase('idle'); }
    }, [animEnabled, centerOf, playBatch, goPhase]);

    const addHerbs = useCallback(async (
      herbs: { herbId: string; fromEl?: HTMLElement | null; from?: { x: number; y: number } }[]
    ) => {
      // V42-31：一键配料同样清掉上一炉的出丹残留。
      setResult(null);
      setSparks([]);
      if (!animEnabled || herbs.length === 0) return;
      // v2.42 V42-19：药材按钮不在 DOM 时不再静默丢弃该味，改用调用方给的兜底起点；
      // 连兜底都没有时退回舞台左侧固定投料点，保证「点了丹方一定有动画」。
      const sr = sceneRef.current?.getBoundingClientRect();
      const stageFallback = sr ? { x: sr.left + 60, y: sr.top + sr.height * 0.55 } : null;
      const items = herbs
        .map(h => {
          const from = h.fromEl ? centerOf(h.fromEl) : (h.from ?? stageFallback);
          return from ? { herbId: h.herbId, from } : null;
        })
        .filter((h): h is { herbId: string; from: { x: number; y: number } } => !!h);
      if (!items.length) return;
      skipHerbAnimation();
      runningRef.current = true;
      await playBatch(items);
      runningRef.current = false;
    }, [animEnabled, centerOf, playBatch, skipHerbAnimation]);

    const brew = useCallback(async (_heat?: HeatLevel, durationMs = BREW_MS) => {
      skipHerbAnimation();              // v2.42：先跳过剩余投料动画
      const gen = genRef.current;
      setResult(null);
      setSparks([]);
      setLidOpen(false);                // 合盖（切有盖整图 + swapShake）
      goPhase('brewing');
      if (!animEnabled) return;

      // 青烟：四缕错峰上升
      setPuffs([0, 1, 2, 3].map(i => ({
        id: i,
        delay: i * 420,
        drift: (i % 2 === 0 ? 1 : -1) * (10 + i * 6),
      })));

      await later(durationMs);
      if (!aliveRef.current || gen !== genRef.current) return;
      setPuffs([]);
      // 火还着，等出丹；此时允许外部继续操作（不算 busy）
      goPhase('brewed');
    }, [animEnabled, later, goPhase]);

    const reveal = useCallback(async (r: BrewResult) => {
      setResult(r);
      setPuffs([]);
      goPhase('reveal');
      if (!animEnabled) return;

      // 出丹要掀盖；失败则保持盖着——闷在炉里炸，烟从盖缝冲出来
      if (r.kind !== 'fail') setLidOpen(true);

      if (r.kind !== 'fail') {
        const n = r.kind === 'perfect' ? 22 : 12;
        setSparks(Array.from({ length: n }, (_, i) => {
          const ang = Math.random() * Math.PI * 2;
          const dist = 70 + Math.random() * 150;
          return {
            id: i,
            sx: Math.cos(ang) * dist,
            sy: -Math.abs(Math.sin(ang)) * dist - 20,
            delay: Math.random() * 520,
            size: 4 + Math.random() * 4,
          };
        }));
      }

      await later(REVEAL_MS[r.kind]);
      if (!aliveRef.current) return;
      setSparks([]);
    }, [animEnabled, later, goPhase]);

    useImperativeHandle(
      ref,
      () => ({ addHerb, addHerbs, skipHerbAnimation, brew, reveal, reset }),
      [addHerb, addHerbs, skipHerbAnimation, brew, reveal, reset]
    );

    const productSrc = useMemo(
      () => assetUrl(assetBase, productImageName(result?.productId)),
      [assetBase, result?.productId]
    );
    const kind = result?.kind ?? 'success';

    return (
      <div
        className={`fz-stage${className ? ` ${className}` : ''}`}
        ref={hostRef}
        style={{ height: `${height}px` }}
        data-testid="furnace-stage"
      >
        <div
          className="fz-scene"
          ref={sceneRef}
          data-phase={phase}
          data-heat={heat}
          data-mood={mood}
          data-kind={kind}
          data-tier={tier}
          data-show-bg={showRoomBg ? 'true' : 'false'}
          style={{
            transform: `scale(${scale})`,
            ['--body-left' as string]: `${geo.bodyLeft}px`,
            ['--body-top' as string]: `${geo.bodyTop}px`,
            ['--body-w' as string]: `${geo.bodyW}px`,
            ['--body-h' as string]: `${geo.bodyH}px`,
            ['--mouth-left' as string]: `${geo.mouthCx - geo.mouthW / 2}px`,
            ['--mouth-top' as string]: `${geo.mouthCy - geo.mouthH / 2}px`,
            ['--mouth-w' as string]: `${geo.mouthW}px`,
            ['--mouth-h' as string]: `${geo.mouthH}px`,
            ['--mouth-cx' as string]: `${geo.mouthCx}px`,
            ['--mouth-cy' as string]: `${geo.mouthCy}px`,
            ['--bed-left' as string]: `${geo.bedCx - geo.bedW / 2}px`,
            ['--bed-top' as string]: `${geo.bedCy - geo.bedH / 2}px`,
            ['--bed-w' as string]: `${geo.bedW}px`,
            ['--bed-h' as string]: `${geo.bedH}px`,
            ['--bed-cx' as string]: `${geo.bedCx}px`,
            ['--bed-cy' as string]: `${geo.bedCy}px`,
            ['--lid-left' as string]: `${geo.lidCx - geo.lidW / 2}px`,
            ['--lid-top' as string]: `${geo.lidCy - geo.lidH / 2}px`,
            ['--lid-w' as string]: `${geo.lidW}px`,
            ['--lid-h' as string]: `${geo.lidH}px`,
            ['--lid-color' as string]: geo.lidColor,
            ['--lid-border' as string]: geo.lidBorder,
            ['--lid-edge' as string]: geo.lidEdge,
            ['--pill-bottom' as string]: `${STAGE.H - geo.pillStartY}px`,
          }}
        >
          {/* v2.42 V42-08：水墨炼丹房背景。游戏内 showRoomBg=false，沿用原底图 */}
          {showRoomBg && (
            <img
              className="fz-bg"
              src={assetUrl(assetBase, ROOM_BG_IMAGE_NAME)}
              alt=""
              draggable={false}
            />
          )}

          {/* 环境光与地面投影 */}
          <div className="fz-ambient" aria-hidden="true" />
          <div className="fz-ground" aria-hidden="true" />

          {/* 炉身整图：两张贴图切换——无盖 / 带盖。
              切换瞬间由 CSS 做几下震动，掩盖跳变；不再叠加独立盖图层。 */}
          <img
            className="fz-body"
            key={lidOpen ? 'bare' : 'lidded'}
            src={assetUrl(assetBase, lidOpen ? furnaceBodyName(tier) : furnaceLiddedName(tier))}
            alt=""
            draggable={false}
          />

          {/* 炉底火：火在炉体外侧、三足之间的地面上，画在炉身图层之下，
              炉身不透明部分会自然遮挡，火从足缝里透出来。 */}
          <div className="fz-firebed" aria-hidden="true">
            <div className="fz-bed-glow" />
            {/* 三簇精细火焰贴图，黑底用 screen 混合吃掉；程序控制摆动/缩放/色温 */}
            <div className="fz-bed-fire">
              {[0, 1, 2].map(i => (
                <img
                  className={`fz-flame f${i + 1}`}
                  key={i}
                  src={assetUrl(assetBase, FIRE_IMAGE_NAME)}
                  alt=""
                  draggable={false}
                />
              ))}
            </div>
            {/* 火星放在不裁剪的层里，共 24 颗，由 --ember-count 决定显示几颗 */}
            <div className="fz-embers">
              {Array.from({ length: 24 }, (_, i) => <i className="fz-ember" key={i} />)}
            </div>
          </div>

          {/* v2.41→v2.42 前层火：画在炉身之前（z-index 4），更矮更淡，
              只舔到炉腹下缘，不遮炉身纹饰；与后层火共用同一张贴图。 */}
          <div className="fz-firebed-front" aria-hidden="true">
            <div className="fz-bed-fire">
              {[0, 1, 2].map(i => (
                <img
                  className={`fz-flame f${i + 1}`}
                  key={i}
                  src={assetUrl(assetBase, FIRE_IMAGE_NAME)}
                  alt=""
                  draggable={false}
                />
              ))}
            </div>
          </div>

          {/* 足根受光 + 腹下缘受烤：火候的次要读出点 */}
          <div className="fz-leg-light" aria-hidden="true" />
          <div className="fz-scorch" aria-hidden="true" />

          {/* 炉口：盖子合着时看不到，掀盖出丹时才亮起来 */}
          <div className="fz-mouth" aria-hidden="true">
            <div className="fz-mouth-glow" />
          </div>


          {/* 炼制青烟 */}
          <div className="fz-smoke" aria-hidden="true">
            {puffs.map(p => (
              <i
                className="fz-puff"
                key={p.id}
                style={{ animationDelay: `${p.delay}ms`, ['--drift' as string]: `${p.drift}px` }}
              />
            ))}
          </div>

          {/* 出丹层 */}
          {result && (
            <div className="fz-reveal" data-on="true" data-kind={result.kind} aria-hidden="true">
              {result.kind !== 'fail' && (
                <>
                  {/* 精细光芒图：程序控制升起 → 脉冲 → 消散；绝品另加一次强闪 */}
                  <img
                    className="fz-glow"
                    data-perfect={result.kind === 'perfect'}
                    src={assetUrl(assetBase, REVEAL_GLOW_IMAGE_NAME)}
                    alt=""
                    draggable={false}
                  />
                  <div
                    className="fz-pill"
                    style={{ backgroundImage: `url(${productSrc})` }}
                  />
                </>
              )}
              {result.kind === 'fail' && (
                <>
                  <i className="fz-fail-smoke" />
                  <i className="fz-fail-smoke s2" />
                  <i className="fz-fail-smoke s3" />
                </>
              )}
              <div className="fz-word">
                {result.kind === 'perfect' ? '绝 品 丹 成' : result.kind === 'fail' ? '炼 丹 失 败' : '丹 成'}
              </div>
              {sparks.map(s => (
                <i
                  className="fz-spark"
                  key={s.id}
                  style={{
                    ['--sx' as string]: `${s.sx}px`,
                    ['--sy' as string]: `${s.sy}px`,
                    width: `${s.size}px`,
                    height: `${s.size}px`,
                    animationDelay: `${s.delay}ms`,
                  }}
                />
              ))}
            </div>
          )}

          {/* v2.42：飞行药材——可多个同帧起飞、并行飞入；轨迹由 WAAPI 逐帧驱动。
              Portal 到 body：药材架在第一栏、炉区在第三栏，若留在场景内会被
              .alchemy-furnace 的 overflow:hidden 裁掉跨栏起点。 */}
          {flies.map(f => createPortal(
            <img
              className="fz-fly-portal"
              data-fly-id={f.id}
              key={f.id}
              ref={el => {
                if (el) flyNodesRef.current.set(f.id, el);
                else flyNodesRef.current.delete(f.id);
              }}
              src={assetUrl(assetBase, herbImageName(f.herbId))}
              alt=""
              draggable={false}
            />,
            document.body
          ))}

        </div>
      </div>
    );
  }
);
