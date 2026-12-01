import { useState } from 'react';
import type { GameState, GameEvent, EventEffect } from '../types/game';
import { getEvent } from '../engine/data';
import { applyEventEffects } from '../engine/events';
import { eventArt, modalArtVar } from '../engine/newAssets';
import { eventVisualOf, optionIconOf } from '../engine/eventVisuals';
import { useAnim } from '../utils/prefs';

interface Props {
  state: GameState;
  eventId: string;
  onResolve: (optionId: string, messages: string[]) => void;
}

/**
 * v2.32 V32-18：结果倾向。
 * 优先读 effects.resultTone 显式字段（A8 拍板，16 条事件逐选项已标注）；
 * 未标注时按 effects 数值符号兜底，绝不解析 messages 中文。
 */
export function resultToneOf(effects: EventEffect): 'good' | 'bad' {
  if (effects.resultTone === 'good' || effects.resultTone === 'bad') return effects.resultTone;
  const neg = (effects.tainted ?? 0) < 0 || (effects.clean ?? 0) < 0
    || (effects.karma ?? 0) > 0 || (effects.reputation ?? 0) < 0;
  const pos = (effects.tainted ?? 0) > 0 || (effects.clean ?? 0) > 0
    || (effects.karma ?? 0) < 0 || (effects.reputation ?? 0) > 0 || (effects.merit ?? 0) > 0;
  if (neg && !pos) return 'bad';
  return 'good';
}

export function EventModal({ state, eventId, onResolve }: Props) {
  const ev: GameEvent | undefined = getEvent(eventId);
  // v2.32 V32-18/20：场景图标、选项图标与结果反馈
  const animOn = useAnim();
  const [pending, setPending] = useState<{ tone: 'good' | 'bad'; label: string } | null>(null);
  if (!ev) return null;

  const visual = eventVisualOf(ev.id, ev.title);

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
        {/* v2.32 V32-18：极简场景图标 + 色块（不改动 ev.text 与选项文案） */}
        <div className="event-scene" data-testid="event-scene">
          <span className="event-scene-icon" aria-hidden="true">{visual.icon}</span>
          <span className={`event-scene-block ${visual.color}`} aria-hidden="true" />
        </div>
        <h2>{ev.title} · 来报笺</h2>
        <p style={{ lineHeight: 1.9, color: 'var(--ink-soft)' }}>{ev.text}</p>
        <div className="divider-line" />
        <div className="ending-list">
          {ev.options.map((o, i) => (
            <button key={o.id} className="ending-card choice-slip"
              data-tone={i === 0 ? 'safe' : i === ev.options.length - 1 ? 'risk' : 'neutral'}
              disabled={!!pending}
              onClick={() => handle(o.id)}>
              <span className="event-opt-icon" aria-hidden="true">{optionIconOf(o.label)}</span>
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
