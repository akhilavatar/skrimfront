/**
 * Medium round 11 (SET-B26, SET-B27): one on/off switch for every settings
 * screen. Screen readers hear it as a switch with its name and state, the
 * tap area is at least 44 px, and its size follows the text size setting
 * (it is measured in em). `checked={null}` means the real value couldn't be
 * loaded, so the switch shows neither on nor off and can't be pressed.
 */
interface SwitchProps {
  checked: boolean | null;
  onChange: (next: boolean) => void;
  /** What the switch turns on or off, read out by screen readers. */
  label: string;
  disabled?: boolean;
  /** Tailwind background class for the "on" colour. */
  onClassName?: string;
  className?: string;
}

export function Switch({ checked, onChange, label, disabled, onClassName = 'bg-neon-purple', className = '' }: SwitchProps) {
  const unknown = checked === null;
  const on = checked === true;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={unknown ? `${label} (couldn't load)` : label}
      disabled={disabled || unknown}
      onClick={() => onChange(!on)}
      className={`shrink-0 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon-purple disabled:cursor-not-allowed ${className}`}
    >
      <span
        aria-hidden="true"
        className={`relative block w-[3em] h-[1.5em] rounded-full transition-colors ${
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
  );
}
