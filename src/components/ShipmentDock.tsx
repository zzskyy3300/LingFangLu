import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { GameState, Shipment } from '../types/game';
import { getShipmentMethod, getProductDef } from '../engine/data';
import { contractLabel } from '../engine/contracts';
import { getEventTitle } from '../engine/events';
import { shipmentProgress, shipmentDaysLeft } from '../engine/time';
import { isBlackMarketArrival } from '../engine/blackMarket';
import { AssetImage } from './AssetImage';

/** v2.2 CR-01：运单浮窗栏。左侧边缘纵向排列，动画跟随 spendDays 推进 */
const DOCK_KEY = 'sanxiu_dock';
/** v2.3 CR-03：浮窗位置记忆（与开关键分离） */
const POS_KEY = 'sanxiu_dock_pos';

type DockPos = { x: number; y: number };

/** v2.21 CR-08：浮窗折叠状态存储键 */
const COLLAPSE_KEY = 'sanxiu_dock_collapsed';

const COURIER_ICON: Record<string, string> = { paper: '✉', hire: '🚶', beast: '🐎' };
const COURIER_IMG: Record<string, string> = {
  paper: 'transport_paper.png', hire: 'transport_hire.png', beast: 'transport_beast.png'
};
/** v2.17：三种目的地（契约发布方）对应的浮窗背景图 */
const FACTION_DOCK_BG: Record<string, string> = {
  sect: 'dock_sect.png', guild: 'dock_guild.png', ghost: 'dock_ghost.png'
};

/** 完成动画卡片数据 */
interface ArriveFlash {
  key: string;
  title: string;
  outcome: 'success' | 'deal' | 'fail';
  detail: string;
}

/** 从月志尾部找该运单的抵达纪事，推导结果标签 */
function outcomeOfArrival(state: GameState, title: string): { outcome: ArriveFlash['outcome']; detail: string } {
  for (let i = state.monthLog.length - 1; i >= 0; i -= 1) {
    const e = state.monthLog[i];
    if (e.title === `${title}抵达` || e.title === title) {
      if (e.result.includes('履约成功')) return { outcome: 'success', detail: e.result };
      if (e.result.includes('折价') || e.result.includes('半价')) return { outcome: 'deal', detail: e.result };
      if (e.result.includes('失败') || e.result.includes('损失')) return { outcome: 'fail', detail: e.result };
      return { outcome: 'success', detail: e.result };
    }
  }
  return { outcome: 'success', detail: '已抵达' };
}

function ShipmentCard({ s, state, alert, onOpen, onRemove, cardRef, collapsed }: {
  s: Shipment;
  state: GameState;
  alert: boolean;
  onOpen: () => void;
  onRemove?: () => void;
  cardRef?: (el: HTMLDivElement | null) => void;
  collapsed?: boolean;
}) {
  const method = getShipmentMethod(s.courier);
  const ct = state.contracts.find(c => c.id === s.contractId);
  const pct = shipmentProgress(s);
  const icon = COURIER_ICON[s.courier] ?? '🚶';
  const iconImg = COURIER_IMG[s.courier] ?? 'transport_hire.png';
  // v2.17：按契约目的地选背景图；无契约时回落到通用纸底
  const bgName = ct ? (FACTION_DOCK_BG[ct.faction] ?? 'dock_sect.png') : null;
  const bgStyle: React.CSSProperties | undefined = bgName
    ? { backgroundImage: `url(${import.meta.env.BASE_URL}assets/final/${bgName})` }
    : undefined;
  return (
    <div className={`dock-card dock-themed${alert ? ' dock-alert' : ''}${s.failed ? ' dock-failed' : ''}`} ref={cardRef}
      style={bgStyle}
      onClick={s.failed ? undefined : onOpen} role="button"
      title={s.failed ? '运送失败：货物全损，本单已终止' : alert ? '途中急报！点击前往驿传处理' : '点击前往驿传'}>
      {!collapsed && (
        <div className="dock-title">
          <span className="dock-name">{ct ? contractLabel(ct) : '在途运单'}</span>
          <span className="tag">{method.name}</span>
          <span className="tag">{s.route === 'short' ? '近路' : '远路'}</span>
          {s.escort && <span className="tag q2">押送</span>}
          {s.trusteed && <span className="tag">托管</span>}
          {s.failed && <span className="tag dock-failed-tag">运送失败 · 可移除</span>}
          {alert && <span className="dock-badge">急报</span>}
        </div>
      )}
      {/* v2.19 CR-03：行程轨道改为古风驿道精细图铺底（替代 v2.17 移除的虚线示意），
          运输工具图标仍按行程百分比压在路上 */}
      <div className="dock-track" style={{
        backgroundImage: `url(${import.meta.env.BASE_URL}assets/final/dock_road.png)`
      }}>
        <span className={`dock-walker${alert ? ' dock-walker-alert' : ''}`}
          style={{ left: `calc(${pct}% - 11px)` }} title={method.name}>
          <AssetImage name={iconImg} alt={icon} style={{ width: 22, height: 22, borderRadius: '50%' }} />
        </span>
      </div>
      {!collapsed && (
        <>
          <div className="dock-meta">
            <div className="faction-bar" style={{ height: 8 }}>
              <i style={{ width: `${pct}%`, background: 'var(--teal)' }} />
            </div>
            <span>行程 {pct}% · 第 {Math.min(s.elapsedDays, s.totalDays)}/{s.totalDays} 天 · 余 {shipmentDaysLeft(s)} 天</span>
          </div>
          {alert && s.pendingEvent && <div className="dock-event">{getEventTitle(s.pendingEvent.id)}</div>}
          {s.failed && (
            <div className="dock-failed-msg">货物全损，运单终止。原契约可再次发货，请重新炼丹。</div>
          )}
          {isBlackMarketArrival(state, s) && <div className="dock-bm">黑市暗涌期抵达</div>}
          {s.failed && onRemove && (
            <button className="dock-remove" data-testid="remove-failed-shipment"
              onClick={e => { e.stopPropagation(); onRemove(); }}>移除失败运单</button>
          )}
        </>
      )}
    </div>
  );
}

export function ShipmentDock({ state, onNavigate, alertShipmentId, onRemoveFailed }: {
  state: GameState;
  onNavigate: (p: string) => void;
  alertShipmentId?: string;
  onRemoveFailed?: (shipmentId: string) => void;
}) {
  const [flashes, setFlashes] = useState<ArriveFlash[]>([]);
  const prevIdsRef = useRef<Map<string, string>>(new Map()); // id -> 契约标题
  const alertCardRef = useRef<HTMLDivElement | null>(null);
  const [line, setLine] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  // v2.21 CR-08：折叠态，只显示驿道与货物
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try { return localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; }
  });
  const toggleCollapsed = () => {
    setCollapsed(v => {
      const next = !v;
      try { localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0'); } catch { /* ignore */ }
      return next;
    });
  };

  // v2.3 CR-03：位置状态、拖动与视口边界
  const [pos, setPos] = useState<DockPos>({ x: 10, y: 90 });
  const posRef = useRef<DockPos>(pos);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);

  const setClampedPos = (x: number, y: number) => {
    const w = dockRef.current?.offsetWidth ?? 250;
    const h = Math.min(dockRef.current?.offsetHeight ?? 220, window.innerHeight - 16);
    const nextPos: DockPos = {
      x: Math.max(8, Math.min(x, window.innerWidth - w - 8)),
      y: Math.max(8, Math.min(y, window.innerHeight - h - 8))
    };
    posRef.current = nextPos;
    setPos(nextPos);
  };

  // 默认落在右栏下方；有记忆则恢复。首次无运单不渲染，故依赖「是否有运单」再取一次
  useLayoutEffect(() => {
    let saved: DockPos | null = null;
    try { saved = JSON.parse(localStorage.getItem(POS_KEY) ?? 'null') as DockPos | null; } catch { /* ignore */ }
    if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
      setClampedPos(saved.x, saved.y);
      return;
    }
    // v2.3.2：右栏现为「阿墨 + 坊内动态」纵列，浮窗默认贴其下方，避免遮住灵仆状态
    // v2.6 CR-01：顶部常驻栏变高（含资源条与证据行），默认位置需避开常驻栏底部
    const barBottom = document.querySelector('.global-info-bar')?.getBoundingClientRect().bottom ?? 0;
    const minY = Math.max(8, barBottom + 8);
    const side = document.querySelector('.side-column')?.getBoundingClientRect();
    if (side && side.width > 0 && side.right > 0) {
      setClampedPos(side.left, Math.max(minY, side.bottom + 12));
    } else {
      const rect = document.querySelector('.assistant')?.getBoundingClientRect();
      if (rect && rect.width > 0 && rect.right > 0) setClampedPos(rect.left, Math.max(minY, rect.bottom + 12));
      else setClampedPos(Math.max(8, window.innerWidth - 278), Math.max(minY, 200));
    }
  }, [state.shipments.length > 0]);

  useEffect(() => {
    const onResize = () => setClampedPos(posRef.current.x, posRef.current.y);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // 抵达 diff：运单从在途列表消失 → 弹完成卡片，3 秒自动移除
  useEffect(() => {
    const prev = prevIdsRef.current;
    const now = new Map(state.shipments.map(s => [s.id, contractLabelSafe(state, s)]));
    const gone: { id: string; title: string }[] = [];
    prev.forEach((title, id) => { if (!now.has(id)) gone.push({ id, title }); });
    if (gone.length) {
      const cards = gone.map(({ id, title }) => {
        const { outcome, detail } = outcomeOfArrival(state, title);
        return { key: `${id}_${Date.now()}`, title, outcome, detail };
      });
      setFlashes(f => [...f, ...cards]);
      const t = setTimeout(() => {
        setFlashes(f => f.filter(x => !cards.some(c => c.key === x.key)));
      }, 3000);
      prevIdsRef.current = now;
      return () => clearTimeout(t);
    }
    prevIdsRef.current = now;
    return undefined;
  }, [state.shipments, state.monthLog.length]);

  // 指示线：从途中事件弹窗连到对应运单小窗
  useLayoutEffect(() => {
    if (!alertShipmentId) { setLine(null); return; }
    const update = () => {
      const card = alertCardRef.current;
      const modal = document.querySelector('.modal-backdrop .modal') as HTMLElement | null;
      if (!card || !modal) { setLine(null); return; }
      const c = card.getBoundingClientRect();
      const m = modal.getBoundingClientRect();
      setLine({
        x1: m.left < window.innerWidth / 2 ? m.right : m.left,
        y1: m.top + Math.min(60, m.height / 3),
        x2: c.right + 4,
        y2: c.top + c.height / 2
      });
    };
    update();
    window.addEventListener('resize', update);
    const timer = setInterval(update, 400);
    return () => { window.removeEventListener('resize', update); clearInterval(timer); };
  }, [alertShipmentId, state.shipments.length]);

  if (state.shipments.length === 0 && flashes.length === 0) return null;

  return (
    <>
      {line && (
        <svg className="dock-line-svg">
          <line className="dock-line" x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} />
          <circle cx={line.x2} cy={line.y2} r="4" className="dock-line-dot" />
        </svg>
      )}
      <div className={`shipment-dock${collapsed ? ' dock-collapsed' : ''}`} ref={dockRef} style={{ left: pos.x, top: pos.y }}>
        <div className="dock-drag-handle"
          onPointerDown={e => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            dragRef.current = { dx: e.clientX - posRef.current.x, dy: e.clientY - posRef.current.y };
          }}
          onPointerMove={e => {
            if (!dragRef.current) return;
            setClampedPos(e.clientX - dragRef.current.dx, e.clientY - dragRef.current.dy);
          }}
          onPointerUp={e => {
            if (!dragRef.current) return;
            dragRef.current = null;
            e.currentTarget.releasePointerCapture(e.pointerId);
            try { localStorage.setItem(POS_KEY, JSON.stringify(posRef.current)); } catch { /* ignore */ }
          }}>
          <span className="dock-drag-title">运单浮窗</span>
          <button className="dock-collapse" data-testid="dock-collapse"
            onPointerDown={e => e.stopPropagation()}
            onClick={e => { e.stopPropagation(); toggleCollapsed(); }}
            title={collapsed ? '展开运单详情' : '折叠运单详情'}>
            {collapsed ? '▼' : '▲'}
          </button>
        </div>
        {state.shipments.map(s => (
          <ShipmentCard key={s.id} s={s} state={state} collapsed={collapsed}
            alert={!s.failed && (s.id === alertShipmentId || !!s.pendingEvent)}
            onOpen={() => onNavigate('courier')}
            onRemove={s.failed ? () => onRemoveFailed?.(s.id) : undefined}
            cardRef={s.id === alertShipmentId ? (el => { alertCardRef.current = el; }) : undefined} />
        ))}
        {!collapsed && flashes.map(f => (
          <div key={f.key} className={`dock-card dock-flash dock-flash-${f.outcome}`}>
            <div className="dock-title">
              <span className="dock-name">{f.title}</span>
              <span className={`dock-result dock-result-${f.outcome}`}>
                {f.outcome === 'success' ? '✔ 履约成功' : f.outcome === 'deal' ? '≈ 折价成交' : '✘ 亏损'}
              </span>
            </div>
            <div className="dock-flash-body">{f.detail}</div>
          </div>
        ))}
      </div>
    </>
  );
}

function contractLabelSafe(state: GameState, s: Shipment): string {
  const ct = state.contracts.find(c => c.id === s.contractId);
  if (ct) return contractLabel(ct);
  try {
    const ids = s.productIds ?? [];
    if (ids.length) return getProductDef(ids[0]).name;
  } catch { /* 忽略 */ }
  return '在途运单';
}

export function dockEnabled(): boolean {
  try { return localStorage.getItem(DOCK_KEY) !== 'off'; } catch { return true; }
}
