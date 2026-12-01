import type { GameState } from '../types/game';
import { endingRules, getAvailableEndings } from '../engine/endings';
import { getEnding, monthLabel } from '../engine/data';
import { AssetImage } from './AssetImage';

interface Props {
  state: GameState;
  onChoose: (id: string) => void;
}

export function HearingScreen({ state, onChoose }: Props) {
  const available = getAvailableEndings(state);
  const rules = endingRules(state);

  return (
    <div className="panel">
      <AssetImage
        name="bg_hearing.webp"
        alt="仙盟听证堂"
        style={{ width: '100%', height: 180, objectFit: 'cover', borderRadius: 3, marginBottom: 16 }}
      />
      <h2 style={{ textAlign: 'center', letterSpacing: 6 }}>仙盟听证</h2>
      <div className="grid-2" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="title">你的账目</div>
          <div className="meta" style={{ lineHeight: 2 }}>
            月份：{monthLabel(state.month)} · 幕：第{state.stage}幕<br />
            功德：<b>{state.resources.merit}</b> · 业障：<b>{state.resources.karma}</b><br />
            坊市身份：<b>{state.marketRank}</b> · 宗门编制：<b>{state.sectRank}</b><br />
            天衡司交情 {state.factions.tianTiao} · 魔门 {state.factions.magic} · 散修盟 {state.factions.alliance}<br />
            宗门 {state.factions.sect} · 坊官 {state.factions.officials}<br />
            证据：<b>{state.evidence.length}/3</b>
            {state.factions.alliance >= 70 && <><br /><span className="tag q2">散修盟证人</span></>}
          </div>
        </div>
        <div className="card">
          <div className="title">听证结论</div>
          {available.length === 0 ? (
            <>
              <div className="muted">四项正式结局的条件均未满足。你只能以「残账未清」收场。</div>
              <div style={{ marginTop: 12 }}>
                <button className="danger" onClick={() => onChoose('fallback')}>接受残账未清</button>
              </div>
            </>
          ) : (
            <>
              <div className="muted">以下条件已满足，请选择你的结局：</div>
              <div className="ending-list" style={{ marginTop: 10 }}>
                {rules.filter(r => r.ok).map(r => {
                  const def = getEnding(r.id);
                  return (
                    <button className="ending-card" key={r.id} onClick={() => onChoose(r.id)}>
                      <b>{def?.name ?? r.name}</b>
                      <span className="muted">{r.hint}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
