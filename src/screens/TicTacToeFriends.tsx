/**
 * Tic Tac Toe with friends, on the same 3D board as the levels (no bots, no
 * special squares). Boards: 3×3, 4×4, 5×5 (4 in a row), 7×7 (5 in a row) or
 * Ultimate.
 *
 * - Same phone: 2 players with names, pass the phone; a running score, and
 *   who starts swaps every game.
 * - Online room (2 players): create a room → a 6-letter code + "Invite a
 *   friend" (chat link `/games/tictactoe?party=CODE` joins directly) → the
 *   host picks the board and starts. The server checks every move
 *   (lib/ttt/partyApi.ts ↔ the server's /party/tictactoe); phones poll every
 *   ~1.2 s. "Play again" (host) keeps the score. If someone goes quiet for
 *   40 s, the other can "play their turn". Leaving = the other one wins.
 * - Random online 1 vs 1 still uses the classic screen (`?friends=classic`).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Copy, Crown, Users, Volume2, VolumeX, Wifi, Smartphone, Shuffle, Play, UserPlus, LogOut } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { legalMoves, move, newFriendsGame, type Ev, type State } from '../lib/ttt/engine';
import type { Highlight } from '../lib/ttt/draw';
import { BOARD_NAME, themeFor } from '../lib/ttt/theme';
import { playEvents, sfx } from '../lib/ttt/ui';
import { myPartyName, party, type PartyRoom } from '../lib/ttt/partyApi';
import { TttBoard, hasWebGL, type ViewMode } from '../components/ttt/TttBoard';
import { GameInviteModal } from '../components/GameInviteModal';
import { useLeftNotices, whatsAppShareUrl, loadRoomSettings, saveRoomSettings } from '../lib/games/round11';

const VIEW_KEY = 'ttt_view';
function initialMode(): ViewMode {
  try { const v = localStorage.getItem(VIEW_KEY); if (v === '2d') return '2d'; if (v === '3d') return hasWebGL() ? '3d' : '2d'; } catch { /* ignore */ }
  return hasWebGL() ? '3d' : '2d';
}
const BOARDS = ['v3', 'v4', 'v5', 'v7', 'ult'];
const BOARD_HELP: Record<string, string> = { v3: '3 in a row', v4: '3 in a row', v5: '4 in a row', v7: '5 in a row', ult: '9 small boards' };
const randomPlace = () => 1 + Math.floor(Math.random() * 69);

export default function TicTacToeFriends() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const partyCode = (params.get('party') || '').toUpperCase();
  const [view, setView] = useState<'menu' | 'setup' | 'local' | 'party'>(partyCode ? 'party' : 'menu');
  const [names, setNames] = useState(['Player 1', 'Player 2']);
  const [variant, setVariant] = useState('v3');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [room, setRoom] = useState<PartyRoom | null>(null);
  const back = () => setParams({}, { replace: true });

  const createRoom = async () => {
    setBusy(true); setErr('');
    try { const r = await party.create(myPartyName()); setRoom(r); setParams({ friends: '1', party: r.code }, { replace: true }); setView('party'); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const joinRoom = async (c: string) => {
    setBusy(true); setErr('');
    try { const r = await party.join(c, myPartyName()); setRoom(r); setParams({ friends: '1', party: r.code }, { replace: true }); setView('party'); }
    catch (e) { setErr((e as Error).message); setView('menu'); } finally { setBusy(false); }
  };
  useEffect(() => { if (partyCode && !room) void joinRoom(partyCode); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  if (view === 'local') return <FriendsGame mode={{ kind: 'local', names, variant }} onExit={() => setView('menu')} />;
  if (view === 'party') {
    if (!room) return <div className="h-[100dvh] bg-[#070b14] flex items-center justify-center text-white font-bold">{busy ? 'Joining the room…' : err || 'Loading…'}</div>;
    return <FriendsGame mode={{ kind: 'party', room }} onExit={() => { setRoom(null); setView('menu'); setParams({ friends: '1' }, { replace: true }); }} />;
  }

  return (
    <div className="h-[100dvh] bg-[#070b14] flex flex-col overflow-hidden select-none">
      <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
        <button onClick={view === 'setup' ? () => setView('menu') : back} aria-label="Back" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
        <p className="text-white font-black text-lg">Tic Tac Toe with friends ⚡</p>
        <div className="w-10" />
      </div>
      <div className="flex-1 overflow-y-auto px-4 pb-24">
        <div className="max-w-md mx-auto flex flex-col gap-3">
          {view === 'menu' ? (
            <>
              <button onClick={() => setView('setup')} className="rounded-3xl bg-gradient-to-br from-cyan-500/25 to-sky-400/10 border border-cyan-300/30 p-4 flex items-center gap-3 text-left active:scale-[0.98]">
                <Smartphone className="w-8 h-8 text-cyan-300 shrink-0" />
                <span><span className="block text-white font-black">Same phone</span><span className="block text-white/60 text-xs">2 players take turns on this phone</span></span>
              </button>
              <button onClick={createRoom} disabled={busy} className="rounded-3xl bg-gradient-to-br from-purple-500/25 to-violet-400/10 border border-purple-300/30 p-4 flex items-center gap-3 text-left active:scale-[0.98] disabled:opacity-50">
                <Wifi className="w-8 h-8 text-purple-300 shrink-0" />
                <span><span className="block text-white font-black">Online with a friend</span><span className="block text-white/60 text-xs">Make a private room, invite from chat or share the code</span></span>
              </button>
              <div className="rounded-3xl bg-white/5 border border-white/10 p-4">
                <p className="text-white font-black text-sm mb-2">Got a room code?</p>
                <div className="flex gap-2">
                  <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))} onKeyDown={(e) => e.key === 'Enter' && code.length === 6 && joinRoom(code)} placeholder="ABC123"
                    className="flex-1 bg-black/30 border border-white/10 rounded-xl px-3 py-2.5 text-white font-black tracking-[0.3em] outline-none uppercase" />
                  <button onClick={() => joinRoom(code)} disabled={code.length !== 6 || busy} className="px-4 rounded-xl bg-purple-400 text-black font-black disabled:opacity-40">Join</button>
                </div>
              </div>
              <button onClick={() => setParams({ friends: 'classic', auto: 'online' })} className="rounded-3xl bg-white/5 border border-white/10 p-4 flex items-center gap-3 text-left active:scale-[0.98]">
                <Shuffle className="w-7 h-7 text-white/70 shrink-0" />
                <span><span className="block text-white font-bold text-sm">Find an opponent (1 vs 1)</span><span className="block text-white/50 text-xs">Play anyone who is waiting — classic 3×3</span></span>
              </button>
              {err && <p className="text-red-300 text-sm text-center">{err}</p>}
              <button onClick={() => navigate('/games/tictactoe')} className="text-white/50 text-xs underline mt-2">Back to levels</button>
            </>
          ) : (
            <>
              {names.map((nm, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className={`w-8 h-8 rounded-full flex items-center justify-center font-black shrink-0 ${i === 0 ? 'bg-cyan-500/30 text-cyan-200' : 'bg-purple-500/30 text-purple-200'}`}>{i === 0 ? '⚡' : '💜'}</span>
                  <input value={nm} onChange={(e) => setNames((p) => p.map((x, j) => (j === i ? e.target.value.slice(0, 16) : x)))}
                    className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-white font-bold outline-none" />
                </div>
              ))}
              <BoardPicker value={variant} onChange={setVariant} />
              <button onClick={() => { setNames((p) => p.map((x, i) => x.trim() || `Player ${i + 1}`)); setView('local'); }} className="mt-2 py-3.5 rounded-2xl font-black text-black bg-gradient-to-r from-cyan-300 to-sky-400 active:scale-95">START GAME</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function BoardPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <p className="text-white/70 text-sm mb-1.5">Board</p>
      <div className="grid grid-cols-3 gap-1.5">
        {BOARDS.map((b) => (
          <button key={b} onClick={() => onChange(b)} className={`py-2 rounded-xl border text-center ${value === b ? 'bg-cyan-300 text-black border-cyan-200' : 'bg-white/5 text-white border-white/10'}`}>
            <span className="block font-black text-sm">{BOARD_NAME[b]}</span>
            <span className={`block text-[10px] ${value === b ? 'text-black/70' : 'text-white/50'}`}>{BOARD_HELP[b]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the game (same phone or online)

type Mode = { kind: 'local'; names: string[]; variant: string } | { kind: 'party'; room: PartyRoom };

function FriendsGame({ mode, onExit }: { mode: Mode; onExit: () => void }) {
  const online = mode.kind === 'party';
  const [room, setRoom] = useState<PartyRoom | null>(online ? mode.room : null);
  const roomRef = useRef(room); roomRef.current = room;
  const [place, setPlace] = useState(randomPlace);
  const theme = useMemo(() => themeFor(place), [place]);
  const names = online ? (room?.players.map((p) => p.name) ?? []) : mode.names;
  const namesRef = useRef(names); namesRef.current = names;
  const me = online ? (room?.me ?? -1) : -1; // online: 0 = ⚡, 1 = 💜
  const meRef = useRef(me); meRef.current = me;
  const [localWins, setLocalWins] = useState([0, 0]);
  const [games, setGames] = useState(0);
  const stateRef = useRef<State>(newFriendsGame(online ? (mode.room.game?.variant ?? 'v3') : mode.variant, 1, 1));
  const serverSeen = useRef(-1);
  const gamesSeen = useRef(-1);
  const overRef = useRef(false);
  const clock = useRef(0);
  const pausedRef = useRef(false);
  const [rebuild, setRebuild] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>(initialMode);
  const switchMode = useCallback((m: ViewMode) => { setViewMode(m); try { localStorage.setItem(VIEW_KEY, m); } catch { /* ignore */ } }, []);
  const [muted, setMuted] = useState(sfx.muted);
  const [banner, setBanner] = useState<null | { text: string; tone: string; id: number }>(null);
  const [, force] = useState(0);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [err, setErr] = useState('');
  const [over, setOver] = useState<null | { winner: number }>(null);
  // Improvements round 11 (GAM-I06): a new room starts with the board you picked last time.
  const [variantPick, setVariantPickState] = useState(() => loadRoomSettings('tictactoe', { variant: 'v3' }).variant as string);
  const setVariantPick = (v: string) => { setVariantPickState(v); saveRoomSettings('tictactoe', { variant: v }); };
  const say = (text: string, tone = 'text-white') => setBanner({ text, tone, id: Date.now() + Math.random() });
  useLeftNotices(room?.players, say); // Improvements round 11 (GAM-I06)

  // ---- online: mirror the server's game
  const applyRoom = useCallback((r: PartyRoom) => {
    setRoom(r);
    const g = r.game;
    if (!g) return;
    const s = stateRef.current;
    const fresh = serverSeen.current < 0 || g.games !== gamesSeen.current || s.cfg.variant !== g.variant;
    if (fresh) {
      const ns = newFriendsGame(g.variant, 0, g.turn);
      Object.assign(ns, { ...g, cfg: ns.cfg, events: [], seed: 0 });
      gamesSeen.current = g.games;
      stateRef.current = ns; serverSeen.current = r.evTotal; overRef.current = g.phase !== 'play'; setOver(g.phase !== 'play' ? { winner: g.winner } : null); setRebuild((n) => n + 1);
      return;
    }
    const n = r.evTotal - serverSeen.current;
    const evs = n > 0 ? r.events.slice(-Math.min(n, r.events.length)) : [];
    Object.assign(s, { ...g, cfg: s.cfg, events: s.events, seed: 0 });
    if (evs.length) s.events.push(...evs);
    serverSeen.current = r.evTotal;
    if (g.phase !== 'play' && !overRef.current) { overRef.current = true; setTimeout(() => setOver({ winner: g.winner }), 1500); }
  }, []);

  useEffect(() => { if (online && room?.game) applyRoom(room); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!online) return;
    let alive = true;
    const tick = async () => {
      if (!alive || document.hidden || !roomRef.current) return;
      try { const r = await party.get(roomRef.current.roomId); if (alive) applyRoom(r); setErr(''); } catch (e) { if (alive) setErr((e as Error).message); }
    };
    const t = setInterval(tick, 1200);
    return () => { alive = false; clearInterval(t); };
  }, [online, applyRoom]);
  const act = async (fn: () => Promise<PartyRoom>) => { try { applyRoom(await fn()); } catch (e) { setErr((e as Error).message); } };
  const leaveNow = async () => { if (online && roomRef.current) await party.leave(roomRef.current.roomId).catch(() => {}); onExit(); };
  // Low round 9 (GAM-B20): leaving a room with friends asks first.
  const leave = () => { if (online && !window.confirm('Leave this room? The game ends for you.')) return; void leaveNow(); };

  const myTurnNow = () => { const st = stateRef.current; return st.phase === 'play' && (online ? st.turn === meRef.current + 1 : true); };
  const play = (c: number) => {
    const st = stateRef.current;
    if (!myTurnNow()) return;
    if (!legalMoves(st).includes(c)) { sfx.play('mud'); return; }
    if (online) { void act(() => party.play(roomRef.current!.roomId, c)); return; }
    move(st, c); force((n) => n + 1);
    if (st.phase !== 'play') {
      setGames((g) => g + 1);
      if (st.winner) setLocalWins((w) => w.map((x, i) => (i === st.winner - 1 ? x + 1 : x)));
      setTimeout(() => setOver({ winner: st.winner }), 1500);
    }
  };
  const playAgainLocal = () => {
    const starter: 1 | 2 = games % 2 === 0 ? 1 : 2;
    stateRef.current = newFriendsGame(mode.kind === 'local' ? mode.variant : 'v3', 1, starter);
    setPlace(randomPlace()); setRebuild((n) => n + 1); setOver(null);
  };

  const after = (_now: number, evs: Ev[]) => {
    playEvents(evs, (p) => (online ? p === meRef.current + 1 : true));
    for (const e of evs) {
      if (e.k === 'sub' && e.p !== 3) say(`🧩 ${namesRef.current[e.p - 1] ?? ''} won a small board`, e.p === 1 ? 'text-cyan-200' : 'text-purple-200');
      else if (e.k === 'line') say(`${e.p === 1 ? '⚡' : '💜'} ${namesRef.current[e.p - 1] ?? ''} got the line!`, e.p === 1 ? 'text-cyan-200' : 'text-purple-200');
      else if (e.k === 'draw') say('🤝 Draw', 'text-white/80');
    }
    force((n) => (n + 1) % 1e6);
  };
  const highlight = (): Highlight => {
    const st = stateRef.current;
    const allowed = st.cfg.ultimate && st.phase === 'play' && myTurnNow() ? (st.next >= 0 && st.macro[st.next] === 0 ? [st.next] : [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((b) => st.macro[b] === 0)) : [];
    return { hint: -1, allowed, legal: myTurnNow() };
  };
  useEffect(() => { if (over === null) return; sfx.play(over.winner ? 'win' : 'tap'); if (over.winner) confetti({ particleCount: 140, spread: 90, origin: { y: 0.5 } }); }, [over]);
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 1700); return () => clearTimeout(t); }, [banner]);

  useEffect(() => {
    if (!(import.meta as any).env?.DEV) return;
    (window as any).__tttf = { state: () => stateRef.current, room: () => roomRef.current, play };
    return () => { delete (window as any).__tttf; };
  });

  // ---- lobby
  if (online && room && room.status === 'lobby') {
    const active = room.players.filter((p) => !p.left);
    return (
      <div className="h-[100dvh] bg-[#070b14] flex flex-col overflow-hidden select-none">
        <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
          <button onClick={leave} aria-label="Leave" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
          <p className="text-white font-black text-lg">Tic Tac Toe room</p>
          <div className="w-10" />
        </div>
        <div className="flex-1 overflow-y-auto px-4 pb-24">
          <div className="max-w-md mx-auto flex flex-col gap-3">
            <div className="rounded-3xl bg-gradient-to-br from-purple-500/25 to-cyan-400/10 border border-purple-300/30 p-5 text-center">
              <p className="text-white/60 text-xs font-bold uppercase tracking-widest">Room code</p>
              <p className="text-white text-4xl font-black tracking-[0.25em] my-1">{room.code}</p>
              <div className="flex gap-2 justify-center mt-2">
                <button onClick={() => setInviteOpen(true)} className="px-4 py-2 rounded-xl bg-purple-400 text-black font-black text-sm flex items-center gap-1.5"><UserPlus className="w-4 h-4" /> Invite a friend</button>
                <button onClick={() => { void navigator.clipboard?.writeText(`${window.location.origin}/games/tictactoe?party=${room.code}`); say('🔗 Link copied', 'text-sky-200'); }} className="px-4 py-2 rounded-xl bg-white/10 text-white font-bold text-sm flex items-center gap-1.5"><Copy className="w-4 h-4" /> Copy link</button>
                <a href={whatsAppShareUrl(`Join my game on SkrimChat! Room code ${room.code} ${window.location.origin}/games/tictactoe?party=${room.code}`)} target="_blank" rel="noopener noreferrer" className="px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-bold text-sm flex items-center gap-1.5">WhatsApp</a>
              </div>
            </div>
            <p className="text-white/70 text-sm font-bold flex items-center gap-1.5"><Users className="w-4 h-4" /> Players ({active.length}/2)</p>
            {active.map((p, i) => (
              <div key={p.userId} className="flex items-center gap-2 rounded-2xl bg-white/5 border border-white/10 px-3 py-2.5">
                <span className="text-lg">{i === 0 ? '⚡' : '💜'}</span>
                <span className="text-white font-bold flex-1 truncate">{p.name}</span>
                {p.userId === room.hostId && <span className="text-amber-300 text-xs font-black flex items-center gap-1"><Crown className="w-3.5 h-3.5" /> host</span>}
              </div>
            ))}
            {active.length < 2 && <p className="text-white/50 text-xs text-center">Waiting for your friend to join…</p>}
            <HostOnly room={room} waiting={<p className="text-white/60 text-sm text-center py-2">Waiting for the host to start…</p>}>
              <BoardPicker value={variantPick} onChange={setVariantPick} />
              <button onClick={() => act(() => party.start(room.roomId, variantPick))} disabled={active.length < 2} className="py-3.5 rounded-2xl font-black text-black bg-gradient-to-r from-cyan-300 to-sky-400 active:scale-95 disabled:opacity-40">
                {active.length < 2 ? 'Need 2 players' : 'START GAME'}
              </button>
            </HostOnly>
            {err && <p className="text-red-300 text-sm text-center">{err}</p>}
            {banner && <p className={`text-center text-sm font-bold ${banner.tone}`}>{banner.text}</p>}
            <button onClick={leave} className="text-white/50 text-xs underline flex items-center gap-1 justify-center"><LogOut className="w-3.5 h-3.5" /> Leave room</button>
          </div>
        </div>
        <GameInviteModal isOpen={inviteOpen} onClose={() => setInviteOpen(false)} gameId="tictactoe" gameLabel="Tic Tac Toe" gameEmoji="⚡"
          link={`/games/tictactoe?party=${room.code}`} message={`⚡ Play Tic Tac Toe with me! Room code ${room.code}`} />
      </div>
    );
  }

  // ---- game
  const st = stateRef.current;
  const mine = myTurnNow();
  const wins = online ? (room?.game?.wins ?? [0, 0]) : localWins;
  const curName = names[st.turn - 1] ?? `Player ${st.turn}`;
  const status = over ? '' : st.phase !== 'play' ? 'Game over' : online ? (mine ? `${st.turn === 1 ? '⚡' : '💜'} Your turn — tap a square` : `⏳ Waiting for ${curName}…`) : `${st.turn === 1 ? '⚡' : '💜'} ${curName}'s turn`;

  return (
    <div className="h-[100dvh] bg-[#070b14] flex flex-col overflow-hidden select-none">
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col pb-4">
        <div className="flex items-center justify-between px-3 pt-3 pb-2 shrink-0 gap-1">
          <button onClick={leave} aria-label="Leave game" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center shrink-0"><ChevronLeft className="w-5 h-5 text-white" /></button>
          <div className="text-center min-w-0 flex-1">
            <p className="text-white font-black text-lg truncate">{online ? `🌐 Room ${room?.code ?? ''}` : '📱 Friends game'}</p>
            <p className="text-cyan-300 text-[11px] font-bold truncate">{BOARD_NAME[st.cfg.variant]} · {st.cfg.ultimate ? '3 small boards in a row' : `${st.cfg.k} in a row`} · {theme.icon} {theme.name}</p>
          </div>
          <div className="flex gap-1.5 shrink-0">
            <button onClick={() => { const m = !sfx.muted; sfx.setMuted(m); setMuted(m); }} aria-label={muted ? 'Sound on' : 'Sound off'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center">{muted ? <VolumeX className="w-4 h-4 text-white/60" /> : <Volume2 className="w-4 h-4 text-white" />}</button>
            <button onClick={() => switchMode(viewMode === '3d' ? '2d' : '3d')} disabled={viewMode === '2d' && !hasWebGL()} aria-label={viewMode === '3d' ? 'Switch to 2D' : 'Switch to 3D'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-[11px] font-black text-white disabled:opacity-30">{viewMode === '3d' ? '2D' : '3D'}</button>
          </div>
        </div>
        <div className="flex flex-wrap justify-center gap-1.5 px-3 pb-2 text-[11px] font-bold shrink-0">
          {[0, 1].map((i) => (
            <span key={i} className={`px-2.5 py-1 rounded-full bg-white/5 ${i === 0 ? 'text-cyan-200' : 'text-purple-200'} ${st.turn === i + 1 && st.phase === 'play' ? 'ring-1 ring-white/70 bg-white/10' : ''}`}>
              {i === 0 ? '⚡' : '💜'} {names[i] ?? `Player ${i + 1}`}{online && i === me ? ' (you)' : ''} · {wins[i] ?? 0}
            </span>
          ))}
        </div>
        <div className="flex flex-col items-center px-3 shrink-0">
          <TttBoard stateRef={stateRef} clockRef={clock} pausedRef={pausedRef} theme={theme} mode={viewMode} onFail3d={() => switchMode('2d')} rebuild={rebuild}
            highlight={highlight} before={() => {}} after={after} onTap={play}>
            <AnimatePresence>
              {banner && !over && (
                <motion.div key={banner.id} initial={{ opacity: 0, y: -12, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }}
                  className={`absolute left-1/2 top-3 -translate-x-1/2 px-4 py-2 rounded-2xl bg-black/70 text-[14px] font-black pointer-events-none border border-white/15 max-w-[94%] text-center ${banner.tone}`}>{banner.text}</motion.div>
              )}
            </AnimatePresence>
          </TttBoard>
          <div className="w-full mt-2 flex flex-col items-center gap-2" style={{ maxWidth: 520 }}>
            {status && <div className={`w-fit max-w-full px-3 py-1.5 rounded-full text-[12px] font-black text-center ${mine ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-400/30' : 'bg-purple-500/15 text-purple-200 border border-purple-400/30'}`}>{status}</div>}
            {online && room?.canNudge && !mine && st.phase === 'play' && (
              <button onClick={() => act(() => party.nudge(room.roomId))} className="px-4 py-2 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-200 text-xs font-black">⏰ {curName} is away — play their turn</button>
            )}
            {err && <p className="text-red-300 text-xs text-center">{err}</p>}
          </div>
        </div>
      </div>
      <AnimatePresence>
        {over && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.85, y: 30 }} animate={{ scale: 1, y: 0 }} className="bg-gradient-to-b from-[#10233a] to-[#070b14] border border-cyan-400/30 p-6 rounded-3xl max-w-xs w-full text-center">
              <div className="text-5xl mb-2">{over.winner ? '🏆' : '🤝'}</div>
              <h3 className="text-2xl font-black text-white mb-1">{!over.winner ? 'A draw!' : online && over.winner === me + 1 ? 'You win! 🎉' : `${names[over.winner - 1] ?? `Player ${over.winner}`} wins! 🎉`}</h3>
              {/* Low round 9 (GAM-B20): say why the game ended when the other player left. */}
              {online && room && room.players.some((p) => p.left) && <p className="text-amber-200 text-sm font-bold mb-1">Your opponent left the room.</p>}
              <p className="text-white/60 text-sm mb-4">⚡ {names[0] ?? 'Player 1'} {wins[0] ?? 0} — {wins[1] ?? 0} {names[1] ?? 'Player 2'} 💜</p>
              <div className="flex flex-col gap-2">
                {!online && <button onClick={playAgainLocal} className="py-3 rounded-xl font-black text-black bg-gradient-to-r from-cyan-300 to-sky-400 flex items-center justify-center gap-2"><Play className="w-4 h-4" /> PLAY AGAIN</button>}
                {online && room && room.players.filter((p) => !p.left).length >= 2 && (
                  <HostOnly room={room} waiting={<p className="text-white/60 text-xs">Waiting for the host to start the next game…</p>}>
                    <button onClick={() => act(() => party.start(room.roomId, st.cfg.variant))} className="py-3 rounded-xl font-black text-black bg-gradient-to-r from-cyan-300 to-sky-400 flex items-center justify-center gap-2 w-full"><Play className="w-4 h-4" /> PLAY AGAIN</button>
                  </HostOnly>
                )}
                <button onClick={leave} className="py-2.5 rounded-xl bg-white/5 border border-white/10 text-white/70 text-sm font-bold">{online ? 'Leave room' : 'Change players'}</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Shows children to the room's host only (the token's `sub` is compared with the host id). */
function HostOnly({ room, waiting, children }: { room: PartyRoom; waiting: React.ReactNode; children: React.ReactNode }) {
  const [amHost, setAmHost] = useState<boolean | null>(null);
  useEffect(() => {
    import('../store/authStore').then(({ useAuthStore }) => {
      const tok = useAuthStore.getState().accessToken || '';
      try { const sub = JSON.parse(atob(tok.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub; setAmHost(sub === room.hostId); } catch { setAmHost(null); }
    });
  }, [room.hostId]);
  if (amHost === false) return <>{waiting}</>;
  return <>{children}</>;
}
