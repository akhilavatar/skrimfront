import React, { useState } from 'react';
import { X } from 'lucide-react';
import { REPORT_REASONS, reportCreatorGame, CreatorGamesApiError } from '../../lib/creatorGamesApi';

/**
 * Creator round 6: report a creator game. One report per person; after a
 * few reports the game is hidden until a reviewer checks it. The creator
 * never sees who reported.
 */
export function ReportGameSheet({ gameId, title, onClose }: { gameId: string; title: string; onClose: () => void }) {
  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (!reason || sending) return;
    setSending(true);
    setError(null);
    try {
      const removed = await reportCreatorGame(gameId, reason, details);
      setDone(removed ? "Thanks. This game has been removed." : "Thanks. We'll keep an eye on this game.");
    } catch (e) {
      if (e instanceof CreatorGamesApiError && e.serverCode === 'ALREADY_REPORTED') setDone("You've already reported this game. Thanks.");
      else setError((e as Error)?.message || "Couldn't send the report. Try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-end justify-center">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/70" />
      <div role="dialog" aria-label={`Report ${title}`} className="relative w-full max-w-md bg-skrim-surface-3 rounded-t-3xl border-t border-white/10 p-5 pb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-white">Report this game</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-white/60">
            <X className="w-4 h-4" />
          </button>
        </div>
        {done ? (
          <p className="text-sm text-gray-200">{done}</p>
        ) : (
          <>
            <div className="flex flex-col gap-2" role="radiogroup" aria-label="Reason">
              {REPORT_REASONS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  role="radio"
                  aria-checked={reason === r.id}
                  onClick={() => setReason(r.id)}
                  className={`min-h-11 px-4 rounded-xl text-left text-sm border ${reason === r.id ? 'border-neon-purple bg-neon-purple/15 text-white' : 'border-white/10 bg-white/5 text-gray-300'}`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value.slice(0, 500))}
              placeholder="Anything else we should know? (optional)"
              className="mt-3 w-full min-h-20 rounded-xl bg-black/40 border border-white/10 p-3 text-sm text-white"
            />
            {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
            <button type="button" disabled={!reason || sending} onClick={send} className="mt-4 w-full min-h-11 rounded-xl bg-red-500/80 disabled:opacity-40 text-white font-bold text-sm">
              {sending ? 'Sending…' : 'Send report'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
