import type { GameState, ContactKey } from '../types/game';
import { CONTACTS_DEF, contractFactionName, npcEffectName } from '../engine/data';
import { PageBanner } from './PageBanner';
import { AssetImage } from './AssetImage';
import { contactImageName } from '../engine/assetNames';

interface Props {
  state: GameState;
  onBack: () => void;
}

export function ContactsPage({ state, onBack }: Props) {
  return (
    <div className="panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>人脉 · 四方人物</h2>
        <span style={{ flex: 1 }} />
        <button className="ghost small" onClick={onBack}>← 返回玄圃玉</button>
      </div>
      <PageBanner name="bg_contacts.webp" alt="人脉" height={92} />
      <p className="muted">人物关系影响对应买家的预算、熟客榜文的出现，以及关键线索的获取方式。履约、赠品与事件会改变关系。</p>
      <div className="grid-2" style={{ marginTop: 12 }}>
        {CONTACTS_DEF.map(def => {
          const value = state.contacts[def.id as ContactKey];
          const note = value >= 70 ? '（亲近）' : value <= 20 ? '（疏远）' : '';
          return (
            <div className="card" key={def.id}>
              <div className="card-with-avatar">
                <AssetImage name={contactImageName(def.id)} className="contact-avatar" alt={def.name} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="title">{def.name}</div>
                  <div className="meta">
                    {def.faction ? contractFactionName(def.faction) : '中立'} · {def.desc}<br />
                    关系 <b>{value}</b> / 100 {note}
                  </div>
                </div>
              </div>
              <div className={`faction-bar ${value >= 70 ? '' : ''}`} style={{ marginTop: 8 }}>
                <i style={{ width: `${value}%`, background: value >= 60 ? 'var(--gold)' : 'var(--teal)' }} />
              </div>
              {value >= 60 && <div className="tag q2" style={{ marginTop: 8 }}>熟客门槛已达</div>}
              {(state.npcStatus?.[def.id as ContactKey] ?? []).map(st => (
                <div className="npc-status-tag" key={st.id}>
                  {npcEffectName(st.effect)} · 还剩 {st.remainingMonths} 个月
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
