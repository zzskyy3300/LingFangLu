import { useState } from 'react';
import type { GameState, GameEvent } from '../types/game';
import { getEvent } from '../engine/data';
import { applyEventEffects, eventResultTone } from '../engine/events';
import { eventArt, modalArtVar } from '../engine/newAssets';
import { optionIconName } from '../engine/optionIcon';
import { AssetImage } from './AssetImage';
import { useAnim } from '../utils/prefs';

interface Props {
  state: GameState;
  eventId: string;
  onResolve: (optionId: string, messages: string[]) => void;
}

/**
 * v2.32 V32-18：结果倾向。
 * v2.42 V42-28：实现搬到 engine/events.ts（reducer 写结果框也要用），此处保留同名导出兼容旧引用。
 */
export const resultToneOf = eventResultTone;

export function EventModal({ state, eventId, onResolve }: Props) {
  const ev: GameEvent | undefined = getEvent(eventId);
  // v2.48 V48-06：选项精细图标 + 结果反馈（场景 emoji/色块已清理，场景靠顶部插画自解释）
  const animOn = useAnim();
  const [pending, setPending] = useState<{ tone: 'good' | 'bad'; label: string } | null>(null);
  if (!ev) return null;

  const handle = (optionId: string) => {
    if (pending) return;
    const snapshot = JSON.parse(JSON.stringify(state)) as GameState;
    const option = ev.options.find(o => o.id === optionId);
    if (!option) return;
    const messages = applyEventEffects(snapshot, option.effects);
    const tone = resultToneOf(option.effects);
    if (!animOn) { onResolve(optionId, messages); return; }
    setPending({ tone, label: option.label });
    window.setTimeout(() => {
      setPending(null);
      onResolve(optionId, messages);
    }, 520);
  };

  return (
    <div className="modal-backdrop">
      <div className="modal" data-art="1" data-kind="event"
        style={modalArtVar(eventArt(ev.id)) as React.CSSProperties}>
        <h2>{ev.title} · 来报笺</h2>
        <p style={{ lineHeight: 1.9, color: 'var(--ink-soft)' }}>{ev.text}</p>
        <div className="divider-line" />
        <div className="ending-list">
          {ev.options.map((o, i) => (
            <button key={o.id} className="ending-card choice-slip"
              data-tone={i === 0 ? 'safe' : i === ev.options.length - 1 ? 'risk' : 'neutral'}
              disabled={!!pending}
              onClick={() => handle(o.id)}>
              <AssetImage name={optionIconName(o.label)} alt="" className="event-opt-icon" />
              {o.label}
            </button>
          ))}
        </div>
        {/* v2.32 V32-18：选择后绿√ / 红× 反馈（约 500ms） */}
        {pending && (
          <div className={`event-result-good ${pending.tone === 'good' ? 'event-result-good' : 'event-result-bad'}`}
            data-testid="event-result"
            style={{ textAlign: 'center', fontSize: 22, marginTop: 10 }}>
            {pending.tone === 'good' ? '✔' : '✘'}
            <span style={{ marginLeft: 8, fontSize: 14 }}>{pending.label}</span>
          </div>
        )}
      </div>
    </div>
  );
}
