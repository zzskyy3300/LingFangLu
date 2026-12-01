import type { GameState, GameEvent } from '../types/game';
import { getEvent } from '../engine/data';
import { applyEventEffects } from '../engine/events';

interface Props {
  state: GameState;
  eventId: string;
  onResolve: (optionId: string, messages: string[]) => void;
}

export function EventModal({ state, eventId, onResolve }: Props) {
  const ev: GameEvent | undefined = getEvent(eventId);
  if (!ev) return null;

  const handle = (optionId: string) => {
    const snapshot = JSON.parse(JSON.stringify(state)) as GameState;
    const option = ev.options.find(o => o.id === optionId);
    const messages = option ? applyEventEffects(snapshot, option.effects) : [];
    onResolve(optionId, messages);
  };

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <h2>{ev.title}</h2>
        <p style={{ lineHeight: 1.9, color: 'var(--ink-soft)' }}>{ev.text}</p>
        <div className="divider-line" />
        <div className="ending-list">
          {ev.options.map(o => (
            <button key={o.id} className="ending-card" onClick={() => handle(o.id)}>
              {o.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
