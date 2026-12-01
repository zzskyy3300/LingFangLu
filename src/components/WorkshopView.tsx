import { useEffect, useState } from 'react';
import type { GameState } from '../types/game';
import { trusteeKindName } from '../engine/data';

const POINT: Record<string, string> = {
  purchase: '药圃', brew: '炼丹台', deliver: '驿传点'
};

/** 坊内动态视图（v2.3.2：移入右栏、紧凑卡片、可折叠） */
export function WorkshopView({ state }: { state: GameState }) {
  const [enabled, setEnabled] = useState(() => {
    try { return localStorage.getItem('sanxiu_anim') !== 'off'; } catch { return true; }
  });
  const [collapsed, setCollapsed] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!enabled || !state.trusteeship.some(t => t.task && t.task.status !== '空闲')) return;
    setPlaying(true);
    const timer = window.setTimeout(() => setPlaying(false), 4000);
    return () => window.clearTimeout(timer);
    // 只在进入玄圃玉时播一次，不按动作次数循环
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hired = state.disciples.filter(d => d.hired);
  if (!hired.length) return null;

  return (
    <section className={`workshop-view${collapsed ? ' workshop-collapsed' : ''}`}>
      <div className="section-head">
        <h3>坊内动态</h3>
        <span className="workshop-head-actions">
          <label className="muted" title="开关灵仆走动动画">
            <input type="checkbox" checked={enabled}
              onChange={e => {
                const v = e.target.checked;
                setEnabled(v);
                try { localStorage.setItem('sanxiu_anim', v ? 'on' : 'off'); } catch { /* 忽略 */ }
              }} />
            动画
          </label>
          <button className="workshop-fold" onClick={() => setCollapsed(v => !v)}
            title={collapsed ? '展开坊内动态' : '收起坊内动态'}>{collapsed ? '+' : '−'}</button>
        </span>
      </div>
      {!collapsed && (
        <div className="workshop-points">
          {hired.map(d => {
            const t = state.trusteeship.find(x => x.discipleId === d.id);
            const status = t?.task?.status ?? '空闲';
            const label = t ? trusteeKindName(t.kind) : '空闲';
            return (
              <div className="workshop-point" key={d.id}>
                <div className="wp-line">
                  <span className={`sprite ${playing && t ? 'sprite-move' : ''}`} title={d.name}>
                    {t?.sprite ?? '灵仆'}
                  </span>
                  <b>{d.name}</b>
                  <span className="status-bubble">{status}{t ? `：${POINT[t.kind] ?? label}` : ''}</span>
                </div>
                <div className="muted wp-task">
                  {t?.task?.label ?? '尚未安排'}
                  {t?.task && t.task.etaDays > 0 ? ` · 预计 ${t.task.etaDays} 天` : ''}
                </div>
                {t?.recentFail && <div className="muted wp-fail">最近失误：{t.recentFail}</div>}
                {playing && t && t.task && t.task.status !== '失误' && (
                  <div className="float-number">
                    {t.kind === 'purchase' ? '+1 灵草' : t.kind === 'brew' ? '成丹 ×1' : '已送达'}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
