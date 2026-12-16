import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';

/**
 * Improvements round 2 (SET-I22): every settings page has the same top bar:
 * ← Back on the left, the page title, and Done on the right.
 */
export function SettingsHeader({ title, icon, onBack, onDone, backLabel = 'Back to settings' }: {
  title: string;
  icon?: ReactNode;
  onBack?: () => void;
  onDone: () => void;
  backLabel?: string;
}) {
  return (
    <div className="px-4 sm:px-6 flex items-center gap-2 pb-4 shrink-0 border-b border-white/5" data-testid="settings-header">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          aria-label={backLabel}
          className="min-w-11 h-11 -ml-1 pr-2 flex items-center gap-0.5 hover:bg-white/10 rounded-full transition-colors text-white/70 text-sm font-semibold"
        >
          <ChevronLeft className="w-5 h-5" aria-hidden="true" /> <span className="hidden sm:inline">Back</span>
        </button>
      ) : null}
      <h2 className="flex-1 min-w-0 text-xl font-bold text-white flex items-center gap-2 truncate">{icon}{title}</h2>
      <button
        type="button"
        onClick={onDone}
        className="min-h-11 px-4 rounded-full text-sm font-bold text-neon-blue hover:bg-white/10 transition-colors"
      >
        Done
      </button>
    </div>
  );
}
