import type { GameState, OfficeRole } from '../types/game';
import { OFFICES } from '../engine/data';
import { canEnterOffice, officeTasks } from '../engine/office';
import { qualityName, getProductDef } from '../engine/data';
import { PageBanner } from './PageBanner';

interface Props {
  state: GameState;
  onSetOffice: (role: OfficeRole | null) => void;
  onCompleteTask: (taskId: string) => void;
  onDeclare: () => void;
  onFreeRoam: () => void;
}

export function OfficePage({ state, onSetOffice, onCompleteTask, onDeclare, onFreeRoam }: Props) {
  const unlocked = canEnterOffice(state);
  const tasks = officeTasks(state);
  return (
    <section className="page">
      <h2>仙盟任职</h2>
      <PageBanner name="bg_office.webp" alt="仙盟任职" height={92} />
      <p className="muted">
        {unlocked ? '三职位可随时辞任或切换，切换冷却 1 个月；也可随时宣告终局。' : '尚未解锁：需达到仙盟在望阶段，并取得洗冤或建市结局。'}
      </p>
      <div className="card-list">
        {OFFICES.map(o => (
          <div className={`office-card ${state.office?.role === o.id ? 'selected' : ''}`} key={o.id}>
            <h3>{o.name}</h3>
            <p className="muted">{o.desc}</p>
            <button disabled={!unlocked} onClick={() => onSetOffice(o.id as OfficeRole)}>
              {state.office?.role === o.id ? '当前职位' : '就任'}
            </button>
          </div>
        ))}
      </div>
      {state.office && (
        <>
          <h3>本月任务链</h3>
          <div className="card-list">
            {tasks.map(t => (
              <div className="visitor-card" key={t.id}>
                <b>{t.title}</b>
                <p>交付 {getProductDef(t.productId).name}（{qualityName(t.minQuality)}以上）×{t.quantity}，酬劳 {t.rewardTainted} 因果灵石。</p>
                <button disabled={t.status === 'done'} onClick={() => onCompleteTask(t.id)}>
                  {t.status === 'done' ? '已完成' : '交付'}
                </button>
              </div>
            ))}
          </div>
          <div className="row">
            <button onClick={() => onSetOffice(null)}>辞任</button>
            <button onClick={onDeclare}>宣告终局</button>
            <button className="ghost" data-testid="office-free-roam" onClick={onFreeRoam}>自由经营模式</button>
          </div>
        </>
      )}
    </section>
  );
}
