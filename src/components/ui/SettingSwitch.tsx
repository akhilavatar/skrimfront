import { useEffect, useReducer, useRef, type ReactNode } from 'react';
import { settingSaveReducer } from '../../lib/settings/settingSave';

/**
 * Improvements round 2 (SET-I23, IDN-I02): one settings row for every
 * on/off choice. The whole row is the switch (easier to hit than the small
 * toggle), screen readers hear "switch, on/off" with its name, a short
 * "Saved ✓" shows once the change is kept, and if saving fails the switch
 * goes back and offers Retry.
 *
 * `onChange` may return a promise; a rejected promise counts as "couldn't
 * save". A plain function counts as saved straight away.
 */
interface SettingSwitchProps {
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  checked: boolean | null;
  onChange: (next: boolean) => void | Promise<unknown>;
  disabled?: boolean;
  /** Tailwind background class for the "on" colour. */
  onClassName?: string;
  testId?: string;
}

export function SettingSwitch({ title, description, icon, checked, onChange, disabled, onClassName = 'bg-neon-purple', testId }: SettingSwitchProps) {
  const [state, dispatch] = useReducer(settingSaveReducer, { shown: checked, status: 'idle', pending: null });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { dispatch({ type: 'external', value: checked }); }, [checked]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const unknown = state.shown === null;
  const on = state.shown === true;

  const save = (next: boolean, previous: boolean | null) => {
    dispatch({ type: 'toggle', next });
    let result: void | Promise<unknown>;
    try {
      result = onChange(next);
    } catch {
      dispatch({ type: 'failure', previous });
      return;
    }
    const done = () => {
      dispatch({ type: 'success' });
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => dispatch({ type: 'settle' }), 1600);
    };
    if (result && typeof (result as Promise<unknown>).then === 'function') {
      (result as Promise<unknown>).then(done, () => dispatch({ type: 'failure', previous }));
    } else {
      done();
    }
  };

  return (
    <div className="bg-white/5 rounded-2xl border border-white/10" data-testid={testId}>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={unknown ? `${title} (couldn't load)` : title}
        aria-describedby={testId ? `${testId}-desc` : undefined}
        disabled={disabled || unknown || state.status === 'saving'}
        onClick={() => save(!on, state.shown)}
        className="w-full min-h-[64px] flex items-center gap-3 p-4 text-left rounded-2xl hover:bg-white/5 transition-colors disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-neon-purple"
      >
        {icon && <span className="w-10 h-10 rounded-full bg-neon-purple/20 flex items-center justify-center shrink-0">{icon}</span>}
        <span className="flex-1 min-w-0">
          <span className="flex items-center gap-2">
            <span className="font-bold text-white">{title}</span>
            {state.status === 'saved' && <span className="text-[11px] font-semibold text-green-400" aria-live="polite">Saved ✓</span>}
            {state.status === 'saving' && <span className="text-[11px] text-white/40">Saving…</span>}
          </span>
          {description && <span id={testId ? `${testId}-desc` : undefined} className="block text-white/50 text-xs mt-0.5 leading-snug">{description}</span>}
        </span>
        <span
          aria-hidden="true"
          className={`relative block shrink-0 w-[3em] h-[1.5em] rounded-full transition-colors ${
            unknown ? 'bg-white/10 border border-dashed border-white/30' : on ? onClassName : 'bg-white/20'
          } ${disabled && !unknown ? 'opacity-50' : ''}`}
        >
          {!unknown && (
            <span
              className="absolute top-[0.125em] w-[1.25em] h-[1.25em] rounded-full bg-white shadow transition-[left] duration-200"
              style={{ left: on ? '1.625em' : '0.125em' }}
            />
          )}
        </span>
      </button>
      {state.status === 'error' && (
        <p role="alert" className="px-4 pb-3 -mt-1 text-xs text-red-400 flex items-center gap-2">
          Couldn't save.
          <button
            type="button"
            onClick={() => state.pending !== null && save(state.pending, state.shown)}
            className="min-h-8 px-2 underline font-semibold text-[#00F0FF]"
          >
            Retry
          </button>
        </p>
      )}
    </div>
  );
}
