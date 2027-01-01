import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  listCouplesSessions, acceptCouplesSession, declineCouplesSession, onCouplesEvent, couplesSessionPath, partnerName, type CouplesSession,
} from '../../lib/couplesGames/couplesApi';

/**
 * Couples round 2: invites from your partner, and games you're in, at the
 * top of the Couples tab. Updates live when an invite arrives.
 */
export function CouplesInvitesList() {
  const navigate = useNavigate();
  const [data, setData] = useState<{ invites: CouplesSession[]; playing: CouplesSession[]; sent: CouplesSession[] } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => { listCouplesSessions().then(setData).catch(() => setData(null)); }, []);
  useEffect(() => {
    load();
    return onCouplesEvent((ev) => { if (ev.type !== 'couples-move') load(); });
  }, [load]);

  if (!data || (data.invites.length === 0 && data.playing.length === 0 && data.sent.length === 0)) return null;

  const accept = async (s: CouplesSession) => {
    setBusy(s.sessionId); setError(null);
    try { const joined = await acceptCouplesSession(s.sessionId); navigate(couplesSessionPath(joined)); }
    catch (e) { setError((e as Error)?.message || "Couldn't join."); load(); }
    finally { setBusy(null); }
  };
  const decline = async (s: CouplesSession) => {
    setBusy(s.sessionId);
    await declineCouplesSession(s.sessionId).catch(() => {});
    setBusy(null);
    load();
  };

  return (
    <section aria-label="Couples invites" className="mb-6 space-y-2" data-testid="couples-invites">
      {error && <p className="text-xs text-red-300" role="alert">{error}</p>}
      {data.invites.map((s) => (
        <div key={s.sessionId} className="rounded-2xl bg-pink-500/15 border border-pink-400/40 p-3 flex items-center gap-3">
          <span className="text-2xl" aria-hidden="true">💌</span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-white truncate">{partnerName(s.partner)} invited you</p>
            <p className="text-[11px] text-pink-100/80 truncate">{s.title}</p>
          </div>
          <button type="button" disabled={busy !== null} onClick={() => void accept(s)} className="min-h-11 px-4 rounded-xl bg-pink-500 text-white text-xs font-bold disabled:opacity-50">Join</button>
          <button type="button" disabled={busy !== null} onClick={() => void decline(s)} className="min-h-11 px-3 rounded-xl bg-white/10 text-gray-200 text-xs font-bold disabled:opacity-50">Not now</button>
        </div>
      ))}
      {data.playing.map((s) => (
        <button key={s.sessionId} type="button" onClick={() => navigate(couplesSessionPath(s))} className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 flex items-center gap-3 text-left">
          <span className="text-2xl" aria-hidden="true">🎮</span>
          <span className="flex-1 min-w-0">
            <span className="block text-sm font-bold text-white truncate">{s.title}</span>
            <span className="block text-[11px] text-gray-400 truncate">With {partnerName(s.partner)} · tap to go back in</span>
          </span>
        </button>
      ))}
      {data.sent.map((s) => (
        <button key={s.sessionId} type="button" onClick={() => navigate(couplesSessionPath(s))} className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 flex items-center gap-3 text-left">
          <span className="text-2xl" aria-hidden="true">⏳</span>
          <span className="flex-1 min-w-0">
            <span className="block text-sm font-bold text-white truncate">{s.title}</span>
            <span className="block text-[11px] text-gray-400 truncate">Waiting for {partnerName(s.partner)} to join</span>
          </span>
        </button>
      ))}
    </section>
  );
}
