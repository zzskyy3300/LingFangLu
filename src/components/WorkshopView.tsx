import { useEffect, useRef, useState } from 'react';
import type { GameState } from '../types/game';
import { trusteeKindName } from '../engine/data';
import { useAnim, usePref, setPref } from '../utils/prefs';
import { AssetImage } from './AssetImage';
import { InfoModal } from './InfoModal';

/** v2.32 V32-17：岗位标区域归属（purchase→药圃 / brew→丹炉区 / deliver→货架/驿传阵） */
const POINT: Record<string, string> = {
  purchase: '药圃', brew: '丹炉区', deliver: '货架/驿传阵'
};

/** 坊内动态视图（v2.3.2：移入右栏、紧凑卡片、可折叠） */
export function WorkshopView({ state }: { state: GameState }) {
  // v2.32 V32-20：坊内视图动效与设置页共用同一个开关（走 prefs 缓存，改完即时生效）
  const enabled = usePref('sanxiu_anim');
  const [collapsed, setCollapsed] = useState(false);
  // v2.38 V38-05：动效说明收进「详细说明」弹窗
  const [infoOpen, setInfoOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  // v2.32 V32-17/20：账房区飘字取香火灵石的月内增量（同一份 diff，不另算收益）
  const [cleanDelta, setCleanDelta] = useState<number | null>(null);
  const prevClean = useRef(state.resources.clean);
  const animOn = useAnim();

  useEffect(() => {
    if (!enabled || !state.trusteeship.some(t => t.task && t.task.status !== '空闲')) return;
    setPlaying(true);
    const timer = window.setTimeout(() => setPlaying(false), 4000);
    return () => window.clearTimeout(timer);
    // 只在进入玄圃玉时播一次，不按动作次数循环
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const d = state.resources.clean - prevClean.current;
    prevClean.current = state.resources.clean;
    if (!d || !animOn) return undefined;
    setCleanDelta(d);
    const timer = window.setTimeout(() => setCleanDelta(null), 2400);
    return () => window.clearTimeout(timer);
  }, [state.resources.clean, animOn]);

  const hired = state.disciples.filter(d => d.hired);
  if (!hired.length) return null;

  return (
    <section className={`workshop-view${collapsed ? ' workshop-collapsed' : ''}`}>
      <div className="section-head">
        <h3>坊内动态</h3>
        <span className="workshop-head-actions">
          {/* v2.37 V37-01：这是全局动效总开关，不是只管坊内；把可见演出与降级条件写清楚 */}
          <label className="muted" title="全局界面动效总开关（与设置页共用）：坊内可见灵仆走动一次 + 任务飘字约 4 秒、账房 +N 香火飘字约 2.4 秒，均不循环；小屏或系统减少动态效果时不播">
            <input type="checkbox" checked={enabled}
              onChange={e => setPref('sanxiu_anim', e.target.checked)} />
            动画
          </label>
          {/* v2.38 V38-05：说明文字不再常驻，收进弹窗 */}
          <button className="ghost small" data-testid="workshop-anim-info"
            onClick={() => setInfoOpen(true)}>详细说明</button>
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
            // v2.32 V32-17：灵田飘字具体化为「+N <药材名>」，取托管任务的真实药名
            const herbName = t?.task?.label?.startsWith('采购') ? t.task.label.replace(/^采购/, '') : '';
            const floatText = t?.kind === 'purchase'
              ? (herbName ? `+1 ${herbName}` : '采购中')
              : t?.kind === 'brew' ? '成丹 ×1' : '已送达';
            return (
              <div className="workshop-point" key={d.id} data-task={t?.kind ?? 'idle'}>
                <div className="wp-line">
                  <span className={`sprite ${playing && t ? 'sprite-move' : ''}`} title={d.name}>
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
                {playing && t && t.task && t.task.status !== '失误' && (
                  <div className="float-number">{floatText}</div>
                )}
              </div>
            );
          })}
          {/* v2.32 V32-17：账房区——阿墨拨算盘 + 香火增量飘字 */}
          <div className="workshop-point" data-task="ledger">
            <div className="wp-line">
              <AssetImage name="ui_ledger_abacus.png" className="wp-zone-ledger" alt="" />
              <b>账房</b>
              <span className="status-bubble">阿墨拨算盘</span>
              <span className="workshop-zone">账房</span>
            </div>
            <div className="muted wp-task">香火灵石 {state.resources.clean}</div>
            {cleanDelta !== null && (
              <div className="float-number">{cleanDelta > 0 ? `+${cleanDelta} 香火` : `${cleanDelta} 香火`}</div>
            )}
          </div>
        </div>
      )}

      {/* v2.38 V38-05：动效说明全文（原常驻说明行，现收进弹窗；文案一字未改） */}
      {infoOpen && (
        <InfoModal title="动画 · 详细说明" testId="workshop-anim-info" onClose={() => setInfoOpen(false)}>
          <p className="muted workshop-anim-note">
            动画 = 全局界面动效总开关（与设置页共用），不是只管坊内。坊内可见两处演出：灵仆走动一次 + 任务飘字（约 4 秒）、账房 +N 香火飘字（约 2.4 秒），都不循环；
            小屏（≤900px）或系统开启「减少动态效果」时自动停用，关闭后文字与数字仍然保留。
          </p>
        </InfoModal>
      )}
    </section>
  );
}
