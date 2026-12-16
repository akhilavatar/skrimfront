import { useEffect, useRef, useState } from 'react';
import {
  STATUS_MAX, STATUS_PRESETS, CLEAR_AFTER_OPTIONS, presetStatus, clearTimeFor, clearsLabel, counterText,
  type ClearAfter,
} from '../../lib/settings/statusPresets';

/**
 * Improvements round 2:
 *  - SET-I07: the status saves when you leave the box (or press Enter),
 *    shows "Saved ✓" and a 12/60 counter.
 *  - IDN-I05: quick statuses (Busy 🎮, Studying 📚 …) and when it clears
 *    (1 hour, today, or never).
 *
 * `onSave` resolves true when the server kept it.
 */
export function StatusEditor({ current, expiresAt, onSave, autoFocus = false }: {
  current: string;
  expiresAt?: string | null;
  onSave: (text: string, expiresAt: string | null) => Promise<boolean>;
  autoFocus?: boolean;
}) {
  const [draft, setDraft] = useState(current);
  const [clearAfter, setClearAfter] = useState<ClearAfter>(expiresAt ? 'today' : 'never');
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const lastSaved = useRef(current);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { setDraft(current); lastSaved.current = current; }, [current]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const save = async (text: string, choice: ClearAfter = clearAfter, force = false) => {
    const next = text.trim().slice(0, STATUS_MAX);
    if (!force && next === lastSaved.current) return;
    setState('saving');
    const ok = await onSave(next, next ? clearTimeFor(choice) : null);
    if (ok) {
      lastSaved.current = next;
      setState('saved');
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setState('idle'), 1800);
    } else {
      setState('error');
    }
  };

  const clears = clearsLabel(expiresAt);

  return (
    <div className="flex flex-col gap-3" data-testid="status-editor">
      <div className="flex gap-2 items-center">
        <input
          type="text"
          value={draft}
          autoFocus={autoFocus}
          onChange={(e) => { setDraft(e.target.value.slice(0, STATUS_MAX)); if (state !== 'saving') setState('idle'); }}
          onBlur={() => void save(draft)}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
          placeholder="e.g. 🎮 Gaming, back in 2h…"
          maxLength={STATUS_MAX}
          aria-label="Status"
          aria-describedby="status-editor-hint"
          className="flex-1 min-w-0 min-h-11 bg-black/30 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-neon-blue/40 transition"
        />
        {draft && (
          <button
            type="button"
            onClick={() => { setDraft(''); void save('', 'never'); }}
            className="shrink-0 min-h-11 px-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs text-gray-300"
          >
            Clear
          </button>
        )}
      </div>
      <div id="status-editor-hint" className="flex items-center justify-between text-[11px] px-1 -mt-1">
        <span aria-live="polite" className={state === 'error' ? 'text-red-400' : state === 'saved' ? 'text-green-400 font-semibold' : 'text-white/40'}>
          {state === 'saving' ? 'Saving…'
            : state === 'saved' ? 'Saved ✓'
            : state === 'error' ? "Couldn't save. Try again."
            : clears || 'Saves when you leave the box'}
        </span>
        <span className={draft.length >= STATUS_MAX ? 'text-amber-400' : 'text-white/40'}>{counterText(draft)}</span>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Quick statuses">
        {STATUS_PRESETS.map((p) => {
          const text = presetStatus(p);
          return (
            <button
              key={p.text}
              type="button"
              onClick={() => { setDraft(text); void save(text, clearAfter, true); }}
              aria-pressed={draft === text}
              className={`min-h-11 px-3 rounded-full border text-sm transition ${draft === text ? 'bg-neon-blue/20 border-neon-blue/60 text-white' : 'bg-white/5 border-white/10 text-white/80 hover:bg-white/10'}`}
            >
              {p.emoji} {p.text}
            </button>
          );
        })}
      </div>

      <div>
        <p className="text-white/50 text-xs mb-1.5 px-1">Clear after</p>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Clear status after">
          {CLEAR_AFTER_OPTIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={clearAfter === o.id}
              onClick={() => { setClearAfter(o.id); if (draft.trim()) void save(draft, o.id, true); }}
              className={`min-h-11 rounded-xl border text-sm font-semibold transition ${clearAfter === o.id ? 'bg-neon-purple/25 border-neon-purple/60 text-white' : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'}`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
