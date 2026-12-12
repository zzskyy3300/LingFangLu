import type { GameState } from '../types/game';
import { trusteeKindName } from '../engine/data';

/** v2.32 V32-17：岗位标区域归属（purchase→药圃 / brew→丹炉区 / deliver→货架/驿传阵） */
const POINT: Record<string, string> = {
  purchase: '药圃', brew: '丹炉区', deliver: '货架/驿传阵'
};

/**
 * 灵仆动态视图（v2.3.2 移入右栏、紧凑卡片；v2.49 V49-01 改名）。
 * v2.49 V49-02/03：移除头部操作行、两处动画演出与最下账房栏，只保留灵仆状态列表。
 */
export function WorkshopView({ state }: { state: GameState }) {
  const hired = state.disciples.filter(d => d.hired);
  if (!hired.length) return null;

  return (
    <section className="workshop-view">
      <div className="section-head">
        <h3>灵仆动态</h3>
      </div>
      <div className="workshop-points">
        {hired.map(d => {
          const t = state.trusteeship.find(x => x.discipleId === d.id);
          const status = t?.task?.status ?? '空闲';
          const label = t ? trusteeKindName(t.kind) : '空闲';
          return (
            <div className="workshop-point" key={d.id} data-task={t?.kind ?? 'idle'}>
              <div className="wp-line">
                <span className="sprite" title={d.name}>
                  {t?.sprite ?? '灵仆'}
                </span>
                <b>{d.name}</b>
                <span className="status-bubble">{status}</span>
                {t && <span className="workshop-zone">{POINT[t.kind] ?? label}</span>}
              </div>
              <div className="muted wp-task">
                {t?.task?.label ?? '尚未安排'}
                {t?.task && t.task.etaDays > 0 ? ` · 预计 ${t.task.etaDays} 天` : ''}
              </div>
              {t?.recentFail && <div className="muted wp-fail">最近失误：{t.recentFail}</div>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
