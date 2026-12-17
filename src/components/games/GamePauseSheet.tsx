import { createPortal } from 'react-dom';

/**
 * Improvement round 3 (GAM-I04): one pause menu for games.
 * - mode "pause": Resume / Restart / Quit.
 * - mode "leave": for a live match against someone — leaving gives the
 *   match to the other player, so it says so before you go.
 */
export function GamePauseSheet({
  open,
  mode = 'pause',
  onResume,
  onRestart,
  onQuit,
  quitLabel,
  busy = false,
}: {
  open: boolean;
  mode?: 'pause' | 'leave';
  onResume: () => void;
  onRestart?: () => void;
  onQuit: () => void;
  quitLabel?: string;
  busy?: boolean;
}) {
  if (!open) return null;
  const leave = mode === 'leave';
  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby="game-pause-title" className="fixed inset-0 z-[400] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center" onClick={onResume}>
      <div className="w-full max-w-sm bg-[#0F0F17] border border-white/10 rounded-t-3xl sm:rounded-3xl p-6 pb-8" onClick={(e) => e.stopPropagation()}>
        <h2 id="game-pause-title" className="text-white font-black text-xl text-center mb-1">{leave ? 'Leave match?' : 'Paused'}</h2>
        <p className="text-white/60 text-sm text-center mb-5">{leave ? 'If you leave now, you forfeit and the other player wins.' : 'Take your time. Nothing moves while this is open.'}</p>
        <div className="flex flex-col gap-2">
          <button autoFocus onClick={onResume} className="min-h-12 rounded-2xl bg-gradient-to-r from-purple-600 to-pink-600 text-white font-bold text-sm">
            {leave ? 'Stay in the match' : 'Resume'}
          </button>
          {!leave && onRestart && (
            <button onClick={onRestart} className="min-h-12 rounded-2xl bg-white/10 text-white font-semibold text-sm">Restart</button>
          )}
          <button onClick={onQuit} disabled={busy} className={`min-h-12 rounded-2xl font-semibold text-sm disabled:opacity-50 ${leave ? 'bg-red-500/15 border border-red-500/40 text-red-300' : 'bg-white/5 text-white/80'}`}>
            {busy ? 'Leaving…' : quitLabel || (leave ? 'Leave and forfeit' : 'Quit')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
