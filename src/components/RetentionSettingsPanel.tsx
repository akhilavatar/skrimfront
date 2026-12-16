import {
  RETENTION_CATEGORIES,
  RETENTION_DURATIONS,
  RETENTION_DURATION_LABELS,
  RetentionCategory,
  RetentionDurationDays,
  RetentionSettings,
} from '../lib/dataRetention';

interface Props {
  settings: RetentionSettings;
  onChange: (category: RetentionCategory, duration: RetentionDurationDays) => void;
}

export const RetentionSettingsPanel = ({ settings, onChange }: Props) => {
  return (
    <div className="flex flex-col gap-3 w-full max-w-[640px] mx-auto">
      <p className="text-xs text-white/70 leading-relaxed px-1">
        Shorter times delete older items for good once they pass. Deleted items can't be brought back.
      </p>
      {RETENTION_CATEGORIES.map((cat) => (
        <div key={cat.id} className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-full bg-neon-purple/15 flex items-center justify-center shrink-0 text-lg">
              {cat.icon}
            </div>
            <div className="flex-1">
              <p className="font-bold text-white text-sm">{cat.label}</p>
              <p className="text-white/60 text-xs">{cat.description}</p>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2.5" role="radiogroup" aria-label={cat.label}>
            {RETENTION_DURATIONS.map((d) => {
              const active = settings[cat.id] === d;
              return (
                <button
                  key={d}
                  role="radio"
                  aria-checked={active}
                  onClick={() => onChange(cat.id, d)}
                  className={`${d === 0 ? 'col-span-4 ' : ''}min-h-11 py-2 rounded-xl border text-sm font-bold transition-all active:scale-95 ${
                    active
                      ? 'bg-neon-purple/25 border-neon-purple-text/70 text-white'
                      : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
                  }`}
                >
                  {RETENTION_DURATION_LABELS[d]}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};
