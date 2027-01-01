import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Loader2, Smartphone, Users } from 'lucide-react';
import { useHideBottomTabs } from '../../store/bottomTabsStore';
import { amAdult } from '../../lib/truthdare/partyApi';
import { useCouplesSession } from '../../lib/couplesGames/useCouplesSession';
import { partnerName } from '../../lib/couplesGames/couplesApi';
import { PartnerPickerSheet } from './PartnerPickerSheet';

/**
 * Couples round 3: the frame around Skrim's own Couples games. It asks how
 * to play (together on one phone, or online with a partner invited from a
 * chat), runs the online session, and hands the game what it needs:
 *   mode      "same_phone" or "online"
 *   seat      0 or 1 online (0 sent the invite); 0 on one phone
 *   names     [player 0, player 1] ("You" and the partner online)
 *   send      sends a move to the partner (online only)
 *   onMove    the game's handler for the partner's moves, in order
 */
export type CouplesMode = 'same_phone' | 'online';
export interface CouplesGameApi {
  mode: CouplesMode;
  seat: 0 | 1;
  names: [string, string];
  send: (move: unknown) => Promise<boolean>;
  onMove: (handler: (move: unknown) => void) => () => void;
  /** Online: the partner left or the game ended. */
  partnerGone: boolean;
}

export function CouplesGameShell({ skrimId, title, emoji, blurb, children }: {
  skrimId: string;
  title: string;
  emoji: string;
  blurb: string;
  children: (api: CouplesGameApi) => React.ReactNode;
}) {
  const navigate = useNavigate();
  useHideBottomTabs(true);
  const [params] = useSearchParams();
  const sessionId = params.get('session');
  const [adult, setAdult] = useState<boolean | null>(null);
  const [mode, setMode] = useState<CouplesMode | null>(sessionId ? 'online' : null);
  const [pick, setPick] = useState(false);
  const [names, setNames] = useState<[string, string]>(['', '']);

  useEffect(() => { let a = true; void amAdult().then((v) => { if (a) setAdult(v); }); return () => { a = false; }; }, []);
  useEffect(() => { if (sessionId) setMode('online'); }, [sessionId]);

  // Partner moves: delivered to the game's handler; kept until the game is listening.
  const handlerRef = useRef<((move: unknown) => void) | null>(null);
  const queueRef = useRef<unknown[]>([]);
  const couples = useCouplesSession(sessionId, (move) => {
    if (handlerRef.current) handlerRef.current(move);
    else queueRef.current.push(move);
  });
  const onMove = useCallback((handler: (move: unknown) => void) => {
    handlerRef.current = handler;
    const waiting = queueRef.current;
    queueRef.current = [];
    for (const m of waiting) handler(m);
    return () => { if (handlerRef.current === handler) handlerRef.current = null; };
  }, []);

  const back = () => navigate(-1);
  const header = (
    <header className="flex items-center gap-2 px-3 h-14 border-b border-white/10 shrink-0">
      <button type="button" aria-label="Back" onClick={back} className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-white/10"><ChevronLeft className="w-6 h-6" /></button>
      <div className="flex-1 min-w-0">
        <h1 className="font-bold text-sm truncate">{emoji} {title}</h1>
        {mode === 'online' && couples.session && <p className="text-[11px] text-pink-200 truncate">Online with {partnerName(couples.session.partner)}</p>}
        {mode === 'same_phone' && <p className="text-[11px] text-pink-200">2 players on this phone</p>}
      </div>
      {mode === 'online' && (couples.status === 'playing' || couples.status === 'invited') && (
        <button type="button" onClick={() => { void couples.leave(); back(); }} className="min-h-11 px-3 rounded-full text-xs font-bold text-gray-300 hover:bg-white/10">
          {couples.status === 'invited' && couples.session?.seat === 0 ? 'Cancel' : 'Leave'}
        </button>
      )}
    </header>
  );

  const centre = (node: React.ReactNode) => (
    <div className="w-full h-full flex flex-col bg-black text-white overflow-hidden">
      {header}
      <div className="flex-1 overflow-y-auto flex items-center justify-center px-6 text-center">{node}</div>
    </div>
  );

  if (adult === null) return centre(<Loader2 className="w-8 h-8 animate-spin text-pink-400" aria-label="Loading" />);
  if (!adult) {
    return centre(
      <div>
        <p className="text-4xl" aria-hidden="true">💞</p>
        <p className="font-bold mt-2">Couples games are for accounts that are 18 or over</p>
        <p className="text-xs text-gray-400 mt-1">Add a date of birth showing 18 or over in your profile to play.</p>
      </div>,
    );
  }

  if (!mode) {
    return centre(
      <div className="w-full max-w-sm" data-testid="couples-mode-picker">
        <p className="text-5xl" aria-hidden="true">{emoji}</p>
        <p className="text-xl font-black mt-2">{title}</p>
        <p className="text-sm text-gray-300 mt-1">{blurb}</p>
        <div className="mt-6 space-y-2 text-left">
          <label className="block">
            <span className="text-xs font-bold text-gray-300">Your names (optional)</span>
            <div className="mt-1 grid grid-cols-2 gap-2">
              <input value={names[0]} onChange={(e) => setNames([e.target.value.slice(0, 20), names[1]])} placeholder="Player 1" className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-3 text-sm" aria-label="Player 1 name" />
              <input value={names[1]} onChange={(e) => setNames([names[0], e.target.value.slice(0, 20)])} placeholder="Player 2" className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-3 text-sm" aria-label="Player 2 name" />
            </div>
          </label>
          <button type="button" onClick={() => setMode('same_phone')} className="w-full min-h-14 rounded-2xl bg-pink-500 text-white font-bold inline-flex items-center justify-center gap-2">
            <Smartphone className="w-5 h-5" /> Play together on this phone
          </button>
          <button type="button" onClick={() => setPick(true)} className="w-full min-h-14 rounded-2xl bg-white/10 border border-white/10 text-white font-bold inline-flex items-center justify-center gap-2">
            <Users className="w-5 h-5" /> Invite your partner from a chat
          </button>
        </div>
        {pick && <PartnerPickerSheet gameRef={`skrim:${skrimId}`} title={title} onClose={() => setPick(false)} />}
      </div>,
    );
  }

  if (mode === 'online') {
    const s = couples.session;
    if (couples.error && !s) return centre(<p className="text-sm text-gray-300">{couples.error}</p>);
    if (!s) return centre(<Loader2 className="w-8 h-8 animate-spin text-pink-400" aria-label="Loading" />);
    const other = partnerName(s.partner);
    if (couples.status === 'invited' && s.seat === 0) {
      return centre(<div><p className="text-5xl" aria-hidden="true">⏳</p><p className="text-lg font-black mt-2">Waiting for {other} to join</p><p className="text-xs text-gray-400 mt-1">They got an invite. The game starts as soon as they join.</p></div>);
    }
    if (couples.status === 'invited') {
      return centre(
        <div>
          <p className="text-5xl" aria-hidden="true">💌</p>
          <p className="text-lg font-black mt-2">{other} invited you to play</p>
          {couples.error && <p className="text-xs text-red-300 mt-2" role="alert">{couples.error}</p>}
          <button type="button" onClick={() => void couples.accept()} className="mt-4 min-h-12 px-8 rounded-2xl bg-pink-500 font-bold">Join</button>
        </div>,
      );
    }
    const gone = couples.status === 'ended' || couples.status === 'declined';
    if (gone && couples.session?.moveCount === 0) {
      return centre(<div><p className="text-5xl" aria-hidden="true">👋</p><p className="text-lg font-black mt-2">{couples.status === 'declined' ? `${other} can't play right now` : 'This game has ended'}</p><button type="button" onClick={back} className="mt-4 min-h-12 px-6 rounded-2xl bg-white/10 font-bold">Go back</button></div>);
    }
    return (
      <div className="w-full h-full flex flex-col bg-black text-white overflow-hidden">
        {header}
        {gone && <p className="text-[11px] text-amber-200 text-center py-1" role="status">{other} left the game.</p>}
        <div className="flex-1 min-h-0 overflow-y-auto">
          {children({ mode: 'online', seat: s.seat, names: s.seat === 0 ? ['You', other] : [other, 'You'], send: couples.send, onMove, partnerGone: gone })}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col bg-black text-white overflow-hidden">
      {header}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {children({ mode: 'same_phone', seat: 0, names: [names[0].trim() || 'Player 1', names[1].trim() || 'Player 2'], send: async () => false, onMove: () => () => {}, partnerGone: false })}
      </div>
    </div>
  );
}

/** Couples round 3: the "pass the phone" cover for games on one phone. */
export function PassPhoneCover({ to, note, onReady }: { to: string; note?: string; onReady: () => void }) {
  return (
    <div className="min-h-full flex flex-col items-center justify-center gap-4 px-8 py-10 text-center" role="dialog" aria-label="Pass the phone">
      <span className="text-5xl" aria-hidden="true">📱💞</span>
      <p className="text-lg font-black">Pass the phone to {to}</p>
      {note && <p className="text-sm text-gray-300">{note}</p>}
      <button type="button" onClick={onReady} className="min-h-12 px-8 rounded-2xl bg-pink-500 text-white font-bold">I'm {to}, I'm ready</button>
    </div>
  );
}
