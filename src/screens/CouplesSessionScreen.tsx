import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Loader2 } from 'lucide-react';
import { useHideBottomTabs } from '../store/bottomTabsStore';
import {
  getCouplesSession, acceptCouplesSession, declineCouplesSession, couplesSessionPath, partnerName, type CouplesSession,
} from '../lib/couplesGames/couplesApi';

/**
 * Couples round 2: where an invite opens (from Signal). Shows who invited
 * you to which game, with Join and Not now; a game you're already in opens
 * straight away.
 */
export default function CouplesSessionScreen() {
  const { sessionId = '' } = useParams();
  const navigate = useNavigate();
  useHideBottomTabs(true);
  const [session, setSession] = useState<CouplesSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    getCouplesSession(sessionId)
      .then((s) => {
        if (!active) return;
        if (s.status === 'playing' || (s.status === 'invited' && s.seat === 0)) navigate(couplesSessionPath(s), { replace: true });
        else setSession(s);
      })
      .catch((e) => { if (active) setError(e?.message || "This invite isn't available any more."); });
    return () => { active = false; };
  }, [sessionId, navigate]);

  const join = async () => {
    if (!session) return;
    setBusy(true); setError(null);
    try { navigate(couplesSessionPath(await acceptCouplesSession(session.sessionId)), { replace: true }); }
    catch (e) { setError((e as Error)?.message || "Couldn't join."); }
    finally { setBusy(false); }
  };
  const notNow = async () => {
    if (!session) return;
    setBusy(true);
    await declineCouplesSession(session.sessionId).catch(() => {});
    navigate('/discover', { replace: true });
  };

  return (
    <div className="w-full h-full flex flex-col bg-black text-white">
      <header className="flex items-center gap-2 px-3 h-14 border-b border-white/10 shrink-0">
        <button type="button" aria-label="Back" onClick={() => navigate(-1)} className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-white/10"><ChevronLeft className="w-6 h-6" /></button>
        <h1 className="font-bold">Couples game</h1>
      </header>
      <div className="flex-1 flex items-center justify-center px-8 text-center">
        {error && !session ? (
          <p className="text-sm text-gray-300">{error}</p>
        ) : !session ? (
          <Loader2 className="w-8 h-8 animate-spin text-pink-400" aria-label="Loading" />
        ) : session.status === 'invited' ? (
          <div>
            <p className="text-5xl" aria-hidden="true">💌</p>
            <p className="text-lg font-black mt-3">{partnerName(session.partner)} invited you to play</p>
            <p className="text-sm text-pink-200 mt-1">{session.title}</p>
            {error && <p className="text-xs text-red-300 mt-3" role="alert">{error}</p>}
            <div className="mt-6 flex gap-2 justify-center">
              <button type="button" disabled={busy} onClick={() => void join()} className="min-h-12 px-8 rounded-2xl bg-pink-500 font-bold disabled:opacity-50">Join</button>
              <button type="button" disabled={busy} onClick={() => void notNow()} className="min-h-12 px-5 rounded-2xl bg-white/10 font-bold disabled:opacity-50">Not now</button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-gray-300">{session.status === 'declined' ? 'This invite was turned down.' : 'This game has ended. Ask your partner to send a new invite.'}</p>
        )}
      </div>
    </div>
  );
}
