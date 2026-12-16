/**
 * Snakes & Ladders with friends, on the new 3D boards (same rules as the
 * levels: roll two dice and use one, specials, moving snakes — no bots).
 *
 * - Same phone: 2–4 players with names, pass the phone.
 * - Online party room (2–4): create a room → a 6-letter code + "Invite
 *   friends" (sends a chat link `/games/snakesladders?party=CODE` that joins
 *   the room directly) → the host starts. The server runs the game and rolls
 *   the dice (lib/snl/partyApi.ts ↔ the server's /party/snakesladders);
 *   phones poll every ~1.5 s and animate the moves. If someone goes quiet
 *   for 40 s, anyone can "play their turn". Leaving = your piece is skipped.
 * - Random online 1 vs 1 (and chat challenges) still use the classic screen
 *   (`?friends=classic`).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Copy, Crown, Users, Volume2, VolumeX, Wifi, Smartphone, Shuffle, Play, UserPlus, LogOut } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { choose, newFriendsGame, roll, type State } from '../lib/snl/engine';
import { Animator, type FxNow } from '../lib/snl/anim';
import type { DiceView } from '../lib/snl/render3d';
import { PIECE_COLORS, themeFor } from '../lib/snl/theme';
import { diceTags, diceTint, playFx, rollText, sfx } from '../lib/snl/ui';
import { myPartyName, party, type PartyRoom } from '../lib/snl/partyApi';
import { SnlBoard, hasWebGL, type ViewMode } from '../components/snl/SnlBoard';
import { DiceTray } from '../components/snl/DiceTray';
import { GameInviteModal } from '../components/GameInviteModal';

const ROLL_TIME = 0.75;
const VIEW_KEY = 'snl_view';
function initialMode(): ViewMode {
  try { const v = localStorage.getItem(VIEW_KEY); if (v === '2d') return '2d'; if (v === '3d') return hasWebGL() ? '3d' : '2d'; } catch { /* ignore */ }
  return hasWebGL() ? '3d' : '2d';
}
const randomBoard = () => 25 + Math.floor(Math.random() * 2475);

export default function SnakesLaddersFriends() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const partyCode = (params.get('party') || '').toUpperCase();
  const [view, setView] = useState<'menu' | 'setup' | 'local' | 'party'>(partyCode ? 'party' : 'menu');
  const [players, setPlayers] = useState(['Player 1', 'Player 2']);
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

  if (view === 'local') return <FriendsGame mode={{ kind: 'local', names: players }} onExit={() => setView('menu')} />;
  if (view === 'party') {
    if (!room) return <div className="h-[100dvh] bg-[#07110a] flex items-center justify-center text-white font-bold">{busy ? 'Joining the room…' : err || 'Loading…'}</div>;
    return <FriendsGame mode={{ kind: 'party', room }} onExit={() => { setRoom(null); setView('menu'); setParams({ friends: '1' }, { replace: true }); }} />;
  }

  return (
    <div className="h-[100dvh] bg-[#07110a] flex flex-col overflow-hidden select-none">
      <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
        <button onClick={view === 'setup' ? () => setView('menu') : back} aria-label="Back" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <p className="text-white font-black text-lg">Play with friends 🐍</p>
        <div className="w-10" />
      </div>
      <div className="flex-1 overflow-y-auto px-4 pb-24">
        <div className="max-w-md mx-auto flex flex-col gap-3">
          {view === 'menu' ? (
            <>
              <button onClick={() => setView('setup')} className="rounded-3xl bg-gradient-to-br from-lime-500/25 to-yellow-400/10 border border-lime-300/30 p-4 flex items-center gap-3 text-left active:scale-[0.98]">
                <Smartphone className="w-8 h-8 text-lime-300 shrink-0" />
                <span><span className="block text-white font-black">Same phone</span><span className="block text-white/60 text-xs">2–4 players take turns on this phone</span></span>
              </button>
              <button onClick={createRoom} disabled={busy} className="rounded-3xl bg-gradient-to-br from-sky-500/25 to-violet-400/10 border border-sky-300/30 p-4 flex items-center gap-3 text-left active:scale-[0.98] disabled:opacity-50">
                <Wifi className="w-8 h-8 text-sky-300 shrink-0" />
                <span><span className="block text-white font-black">Online with friends (2–4)</span><span className="block text-white/60 text-xs">Make a private room, invite friends from chat or share the code</span></span>
              </button>
              <div className="rounded-3xl bg-white/5 border border-white/10 p-4">
                <p className="text-white font-black text-sm mb-2">Got a room code?</p>
                <div className="flex gap-2">
                  <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))} onKeyDown={(e) => e.key === 'Enter' && code.length === 6 && joinRoom(code)} placeholder="ABC123"
                    className="flex-1 bg-black/30 border border-white/10 rounded-xl px-3 py-2.5 text-white font-black tracking-[0.3em] outline-none uppercase" />
                  <button onClick={() => joinRoom(code)} disabled={code.length !== 6 || busy} className="px-4 rounded-xl bg-sky-400 text-black font-black disabled:opacity-40">Join</button>
                </div>
              </div>
              <button onClick={() => setParams({ friends: 'classic' })} className="rounded-3xl bg-white/5 border border-white/10 p-4 flex items-center gap-3 text-left active:scale-[0.98]">
                <Shuffle className="w-7 h-7 text-white/70 shrink-0" />
                <span><span className="block text-white font-bold text-sm">Random online match (1 vs 1)</span><span className="block text-white/50 text-xs">Play anyone who is waiting — classic board</span></span>
              </button>
              {err && <p className="text-red-300 text-sm text-center">{err}</p>}
              <button onClick={() => navigate('/games/snakesladders')} className="text-white/50 text-xs underline mt-2">Back to levels</button>
            </>
          ) : (
            <>
              <p className="text-white/70 text-sm">How many players?</p>
              <div className="flex bg-white/5 p-1 rounded-xl border border-white/10">
                {[2, 3, 4].map((n) => (
                  <button key={n} onClick={() => setPlayers((p) => Array.from({ length: n }, (_, i) => p[i] ?? `Player ${i + 1}`))}
                    className={`flex-1 py-2 rounded-lg font-black ${players.length === n ? 'bg-lime-300 text-black' : 'text-white/60'}`}>{n}</button>
                ))}
              </div>
              {players.map((nm, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0" style={{ background: PIECE_COLORS[i], color: i === 3 ? '#111' : '#fff' }}>{i + 1}</span>
                  <input value={nm} onChange={(e) => setPlayers((p) => p.map((x, j) => (j === i ? e.target.value.slice(0, 16) : x)))}
                    className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-white font-bold outline-none" />
                </div>
              ))}
              <button onClick={() => { setPlayers((p) => p.map((x, i) => x.trim() || `Player ${i + 1}`)); setView('local'); }} className="mt-2 py-3.5 rounded-2xl font-black text-black bg-gradient-to-r from-lime-300 to-yellow-400 active:scale-95">START GAME</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the game (same phone or online)

type Mode = { kind: 'local'; names: string[] } | { kind: 'party'; room: PartyRoom };
interface Show { vals: number[]; t0: number; who: number; pick: number | null }

function FriendsGame({ mode, onExit }: { mode: Mode; onExit: () => void }) {
  const online = mode.kind === 'party';
  const [room, setRoom] = useState<PartyRoom | null>(online ? mode.room : null);
  const roomRef = useRef(room); roomRef.current = room;
  const boardLevel = useMemo(() => (online ? mode.room.game?.boardLevel ?? 0 : randomBoard()), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [level, setLevel] = useState(boardLevel);
  const theme = useMemo(() => themeFor(level || 31), [level]);
  const names = online ? (room?.players.map((p) => p.name) ?? []) : mode.names;
  const namesRef = useRef(names); namesRef.current = names;
  const me = online ? (room?.me ?? -1) : -1; // -1 = local: everyone is "me" on their turn
  const meRef = useRef(me); meRef.current = me;
  const makeState = (lv: number, n: number) => newFriendsGame(lv || 31, Math.max(2, n), Math.floor(Math.random() * 2 ** 31));
  const stateRef = useRef<State>(makeState(level, online ? (mode.room.game?.players.length ?? mode.room.players.length) : mode.names.length));
  const animRef = useRef<Animator>(new Animator(stateRef.current));
  const clock = useRef(0);
  const evSeen = useRef(0);          // events of stateRef.current already given to the animation
  const serverSeen = useRef(-1);     // party: server evTotal already mirrored
  const show = useRef<Show | null>(null);
  const holdUntil = useRef(0);
  const pausedRef = useRef(false);
  const [rebuild, setRebuild] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>(initialMode);
  const switchMode = useCallback((m: ViewMode) => { setViewMode(m); try { localStorage.setItem(VIEW_KEY, m); } catch { /* ignore */ } }, []);
  const [muted, setMuted] = useState(sfx.muted);
  const [banner, setBanner] = useState<null | { text: string; tone: string; id: number }>(null);
  const [, force] = useState(0);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [err, setErr] = useState('');
  const [winner, setWinner] = useState<number | null>(null);
  const lastTurn = useRef('');
  const say = (text: string, tone = 'text-white') => setBanner({ text, tone, id: Date.now() + Math.random() });

  // ---- online: mirror the server's game into our local state
  const applyRoom = useCallback((r: PartyRoom) => {
    setRoom(r);
    const g = r.game;
    if (!g) return;
    let s = stateRef.current;
    if (serverSeen.current < 0 || g.boardLevel !== s.cfg.level || s.players.length !== g.players.length) {
      s = makeState(g.boardLevel, g.players.length);
      Object.assign(s, { ...g, cfg: s.cfg, events: [], seed: 0 });
      stateRef.current = s; animRef.current = new Animator(s); evSeen.current = 0; serverSeen.current = r.evTotal;
      setLevel(g.boardLevel); setRebuild((n) => n + 1);
      return;
    }
    const n = r.evTotal - serverSeen.current;
    const fresh = n > 0 ? (n <= r.events.length ? r.events.slice(-n) : null) : [];
    const mover = fresh?.find((e) => 'p' in e) as { p: number } | undefined;
    Object.assign(s, { ...g, cfg: s.cfg, events: s.events, seed: 0 });
    if (fresh === null) { animRef.current.snap(s); evSeen.current = s.events.length; }
    else if (fresh.length) {
      // someone else's move: show their dice first
      if (mover && mover.p !== r.me && g.lastDice.length) { show.current = { vals: g.lastDice, t0: clock.current, who: mover.p, pick: g.lastPick }; holdUntil.current = clock.current + ROLL_TIME + 0.2; sfx.play('dice'); }
      s.events.push(...fresh);
    }
    serverSeen.current = r.evTotal;
    // my own roll came back: spin my dice
    if (g.phase === 'choose' && g.cur === r.me && g.dice && (!show.current || show.current.who !== r.me || show.current.pick !== null)) {
      show.current = { vals: [...g.dice], t0: clock.current, who: r.me, pick: null };
    }
    if (g.phase === 'won') setTimeout(() => setWinner(g.winner), 900);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (online && room?.game) applyRoom(room); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!online) return;
    let alive = true;
    const tick = async () => {
      if (!alive || document.hidden || !roomRef.current) return;
      try { const r = await party.get(roomRef.current.roomId); if (alive) applyRoom(r); setErr(''); } catch (e) { if (alive) setErr((e as Error).message); }
    };
    const t = setInterval(tick, 1500);
    return () => { alive = false; clearInterval(t); };
  }, [online, applyRoom]);
  const act = async (fn: () => Promise<PartyRoom>) => { try { applyRoom(await fn()); } catch (e) { setErr((e as Error).message); } };
  const leaveNow = async () => { if (online && roomRef.current) await party.leave(roomRef.current.roomId).catch(() => {}); onExit(); };
  // Low round 9 (GAM-B20): leaving a room with friends asks first.
  const leave = () => { if (online && !window.confirm('Leave this room? The game ends for you.')) return; void leaveNow(); };

  // ---- moves
  const s = stateRef.current;
  const myTurnNow = () => { const st = stateRef.current; return online ? st.cur === meRef.current : true; };
  const doRoll = () => {
    const st = stateRef.current;
    if (st.phase !== 'roll' || animRef.current.busy || !myTurnNow() || pausedRef.current) return;
    sfx.play('dice');
    if (online) { show.current = { vals: [1, 1], t0: clock.current, who: meRef.current, pick: null }; void act(() => party.roll(roomRef.current!.roomId)); return; }
    roll(st); show.current = { vals: [...st.dice!], t0: clock.current, who: st.cur, pick: null };
  };
  const doChoose = (i: number) => {
    const st = stateRef.current;
    if (st.phase !== 'choose' || !myTurnNow() || (show.current && clock.current - show.current.t0 < ROLL_TIME)) return;
    sfx.play('tap');
    show.current = { vals: [...st.dice!], t0: clock.current - 1, who: st.cur, pick: i };
    if (online) { void act(() => party.choose(roomRef.current!.roomId, i)); return; }
    choose(st, i);
  };
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); doRoll(); }
    else if (e.key === '1' || e.key === 'ArrowLeft') { e.preventDefault(); doChoose(0); }
    else if (e.key === '2' || e.key === 'ArrowRight') { e.preventDefault(); doChoose(1); }
    else if (e.key === 'm' || e.key === 'M') { const m = !sfx.muted; sfx.setMuted(m); setMuted(m); }
  };
  useEffect(() => { const k = (e: KeyboardEvent) => keyRef.current(e); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);

  const before = (now: number) => {
    const st = stateRef.current, anim = animRef.current;
    // local, one die: move by itself after the roll
    if (!online && st.phase === 'choose' && st.dice?.length === 1 && show.current && now - show.current.t0 >= ROLL_TIME) { choose(st, 0); show.current = { vals: st.lastDice, t0: now - 1, who: show.current.who, pick: 0 }; }
    if (st.events.length > evSeen.current && now >= holdUntil.current) { anim.push(st.events.slice(evSeen.current), st); evSeen.current = st.events.length; }
    if (!anim.busy && (st.phase === 'roll' || st.phase === 'choose')) {
      const key = `${st.cur}-${st.round}-${st.sixes}-${evSeen.current}`;
      if (key !== lastTurn.current && st.phase === 'roll') {
        lastTurn.current = key;
        const nm = namesRef.current[st.cur] ?? `Player ${st.cur + 1}`;
        if (online && st.cur === meRef.current) { say('🎲 Your turn!', 'text-lime-300'); sfx.play('turn'); }
        else say(online ? `⏳ ${nm}'s turn` : `🎲 ${nm}'s turn — pass the phone`, 'text-sky-200');
      }
    }
    if (!online && st.phase === 'won' && !anim.busy && winner === null) setWinner(st.winner);
  };
  const after = (now: number, fx: FxNow[]) => {
    playFx(fx);
    for (const f of fx) {
      const nm = namesRef.current[f.p ?? 0] ?? '';
      if (f.kind === 'snake') say(`🐍 ${nm} got bitten! Down to ${f.to}`, 'text-red-300');
      else if (f.kind === 'ladder') say(`🪜 ${nm} climbs to ${f.to}`, 'text-lime-300');
      else if (f.kind === 'six') say(`🎲 ${nm} rolled a six — again!`, 'text-yellow-300');
      else if (f.kind === 'shield') say(`🛡️ ${nm}'s shield blocked the snake`, 'text-sky-300');
      else if (f.kind === 'mud') say(`🟫 ${nm} is stuck in mud`, 'text-amber-300');
      else if (f.kind === 'finish') say(`🏁 ${nm} reached 100!`, 'text-lime-300');
    }
    void now;
    force((n) => (n + 1) % 1e6);
  };
  useEffect(() => { if (winner === null) return; sfx.play('win'); confetti({ particleCount: 160, spread: 90, origin: { y: 0.5 } }); }, [winner]);
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 1700); return () => clearTimeout(t); }, [banner]);
  const diceView = (): DiceView | null => { const d = show.current; if (!d || clock.current - d.t0 > 4) return null; return { vals: d.vals, t0: d.t0, tint: diceTint(d.who, true), pick: clock.current - d.t0 >= ROLL_TIME ? d.pick : null }; };
  const highlight = () => { const st = stateRef.current; if (st.phase !== 'choose' || !st.dice || !myTurnNow() || !show.current || clock.current - show.current.t0 < ROLL_TIME) return []; return diceTags(st, st.cur).map((t) => ({ cell: t.cell, good: t.good })); };
  const labels = useMemo(() => s.players.map((_, i) => String(i + 1)), [s.players.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // dev-only hook for the automated browser test
  useEffect(() => {
    if (!(import.meta as any).env?.DEV) return;
    (window as any).__snlf = { state: () => stateRef.current, room: () => roomRef.current, busy: () => animRef.current.busy, roll: doRoll, choose: doChoose };
    return () => { delete (window as any).__snlf; };
  });

  // ---- lobby
  if (online && room && room.status === 'lobby') {
    return (
      <div className="h-[100dvh] bg-[#07110a] flex flex-col overflow-hidden select-none">
        <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
          <button onClick={leave} aria-label="Leave" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
          <p className="text-white font-black text-lg">Party room</p>
          <div className="w-10" />
        </div>
        <div className="flex-1 overflow-y-auto px-4 pb-24">
          <div className="max-w-md mx-auto flex flex-col gap-3">
            <div className="rounded-3xl bg-gradient-to-br from-sky-500/25 to-violet-400/10 border border-sky-300/30 p-5 text-center">
              <p className="text-white/60 text-xs font-bold uppercase tracking-widest">Room code</p>
              <p className="text-white text-4xl font-black tracking-[0.25em] my-1">{room.code}</p>
              <div className="flex gap-2 justify-center mt-2">
                <button onClick={() => setInviteOpen(true)} className="px-4 py-2 rounded-xl bg-sky-400 text-black font-black text-sm flex items-center gap-1.5"><UserPlus className="w-4 h-4" /> Invite friends</button>
                <button onClick={() => { void navigator.clipboard?.writeText(`${window.location.origin}/games/snakesladders?party=${room.code}`); say('🔗 Link copied', 'text-sky-200'); }} className="px-4 py-2 rounded-xl bg-white/10 text-white font-bold text-sm flex items-center gap-1.5"><Copy className="w-4 h-4" /> Copy link</button>
              </div>
            </div>
            <p className="text-white/70 text-sm font-bold flex items-center gap-1.5"><Users className="w-4 h-4" /> Players ({room.players.filter((p) => !p.left).length}/4)</p>
            {room.players.filter((p) => !p.left).map((p, i) => (
              <div key={p.userId} className="flex items-center gap-2 rounded-2xl bg-white/5 border border-white/10 px-3 py-2.5">
                <span className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-black" style={{ background: PIECE_COLORS[i], color: i === 3 ? '#111' : '#fff' }}>{i + 1}</span>
                <span className="text-white font-bold flex-1 truncate">{p.name}</span>
                {p.userId === room.hostId && <span className="text-amber-300 text-xs font-black flex items-center gap-1"><Crown className="w-3.5 h-3.5" /> host</span>}
              </div>
            ))}
            {room.players.filter((p) => !p.left).length < 2 && <p className="text-white/50 text-xs text-center">Waiting for friends to join…</p>}
            <StartButton room={room} onStart={() => act(() => party.start(room.roomId))} />
            {err && <p className="text-red-300 text-sm text-center">{err}</p>}
            {banner && <p className={`text-center text-sm font-bold ${banner.tone}`}>{banner.text}</p>}
            <button onClick={leave} className="text-white/50 text-xs underline flex items-center gap-1 justify-center"><LogOut className="w-3.5 h-3.5" /> Leave room</button>
          </div>
        </div>
        <GameInviteModal isOpen={inviteOpen} onClose={() => setInviteOpen(false)} gameId="snakesladders" gameLabel="Snakes & Ladders" gameEmoji="🐍"
          link={`/games/snakesladders?party=${room.code}`} message={`🐍 Join my Snakes & Ladders room (code ${room.code})!`} />
      </div>
    );
  }

  // ---- game
  const st = stateRef.current;
  const busyNow = animRef.current.busy || clock.current < holdUntil.current;
  const rolling = !!show.current && clock.current - show.current.t0 < ROLL_TIME;
  const mine = myTurnNow();
  const canChoose = st.phase === 'choose' && mine && !rolling && (st.dice?.length ?? 0) > 1;
  const canRoll = st.phase === 'roll' && mine && !busyNow && winner === null;
  const d = show.current;
  const tray = d && clock.current - d.t0 < 6 ? { vals: d.vals, tint: diceTint(d.who, true), rolling, pick: rolling ? null : d.pick } : null;
  const curName = names[st.cur] ?? `Player ${st.cur + 1}`;
  const status = winner !== null ? '' : online ? (st.cur === me ? (canChoose ? 'Tap the dice you want to use' : '🎲 Your turn — roll!') : `⏳ Waiting for ${curName}…`) : canChoose ? `${curName}: tap the dice you want to use` : `🎲 ${curName}'s turn`;
  const caption = !d ? '' : rolling ? `${d.who === me ? 'You are' : `${names[d.who] ?? ''} is`} rolling…` : d.pick !== null ? `${d.who === me ? 'You' : names[d.who] ?? ''} ${rollText(d.vals, d.pick, st.players[d.who]?.pos ?? 0).replace(/^rolled/, 'rolled')}` : '';

  return (
    <div className="h-[100dvh] bg-[#07110a] flex flex-col overflow-hidden select-none">
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col pb-4">
        <div className="flex items-center justify-between px-3 pt-3 pb-2 shrink-0 gap-1">
          <button onClick={leave} aria-label="Leave game" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center shrink-0"><ChevronLeft className="w-5 h-5 text-white" /></button>
          <div className="text-center min-w-0 flex-1">
            <p className="text-white font-black text-lg truncate">{online ? `🌐 Room ${room?.code ?? ''}` : '📱 Friends game'}</p>
            <p className="text-lime-300 text-[11px] font-bold truncate">{theme.icon} {theme.name} · first to 100 wins</p>
          </div>
          <div className="flex gap-1.5 shrink-0">
            <button onClick={() => { const m = !sfx.muted; sfx.setMuted(m); setMuted(m); }} aria-label={muted ? 'Sound on' : 'Sound off'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center">{muted ? <VolumeX className="w-4 h-4 text-white/60" /> : <Volume2 className="w-4 h-4 text-white" />}</button>
            <button onClick={() => switchMode(viewMode === '3d' ? '2d' : '3d')} disabled={viewMode === '2d' && !hasWebGL()} aria-label={viewMode === '3d' ? 'Switch to 2D' : 'Switch to 3D'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-[11px] font-black text-white disabled:opacity-30">{viewMode === '3d' ? '2D' : '3D'}</button>
          </div>
        </div>
        <div className="flex flex-wrap justify-center gap-1.5 px-3 pb-2 text-[11px] font-bold shrink-0">
          {st.players.map((p, i) => (
            <span key={i} className={`px-2.5 py-1 rounded-full bg-white/5 flex items-center gap-1 ${st.cur === i && winner === null ? 'ring-1 ring-white/70 bg-white/10' : ''} ${p.left ? 'opacity-40 line-through' : ''}`}>
              <span className="w-4 h-4 rounded-full text-[9px] font-black flex items-center justify-center" style={{ background: PIECE_COLORS[i], color: i === 3 ? '#111' : '#fff' }}>{i + 1}</span>
              <span className="text-white/90">{names[i] ?? `Player ${i + 1}`}{online && i === me ? ' (you)' : ''} · {p.pos}</span>
              {p.shield && <span>🛡️</span>}
            </span>
          ))}
        </div>
        <div className="flex flex-col items-center px-3 shrink-0">
          <SnlBoard stateRef={stateRef} animRef={animRef} clockRef={clock} pausedRef={pausedRef} theme={theme} mode={viewMode} onFail3d={() => switchMode('2d')} rebuild={rebuild}
            speed={() => 1} dice={diceView} highlight={highlight} labels={labels} before={before} after={after}>
            <AnimatePresence>
              {banner && winner === null && (
                <motion.div key={banner.id} initial={{ opacity: 0, y: -12, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }}
                  className={`absolute left-1/2 top-3 -translate-x-1/2 px-4 py-2 rounded-2xl bg-black/70 text-[14px] font-black pointer-events-none border border-white/15 max-w-[94%] text-center ${banner.tone}`}>{banner.text}</motion.div>
              )}
            </AnimatePresence>
          </SnlBoard>
          <div className="w-full mt-2" style={{ maxWidth: 520 }}>
            {winner === null && <div className={`mx-auto w-fit max-w-full px-3 py-1.5 rounded-full text-[12px] font-black text-center ${mine ? 'bg-lime-500/15 text-lime-200 border border-lime-400/30' : 'bg-sky-500/15 text-sky-200 border border-sky-400/30'}`}>{status}</div>}
            <div className="mt-1 flex items-center justify-center gap-4">
              <DiceTray dice={tray} caption={caption} tags={canChoose ? diceTags(st, st.cur) : undefined} onPick={canChoose ? doChoose : undefined} />
              {!canChoose && winner === null && (
                <button onClick={doRoll} disabled={!canRoll} className="px-8 py-4 rounded-2xl font-black text-black text-lg bg-gradient-to-r from-lime-300 to-yellow-400 active:scale-95 disabled:opacity-40 shrink-0">
                  🎲 {canRoll ? 'ROLL' : mine && rolling ? 'ROLLING…' : 'WAIT'}
                </button>
              )}
            </div>
            {online && room?.canNudge && st.cur !== me && winner === null && (
              <button onClick={() => act(() => party.nudge(room.roomId))} className="mx-auto mt-2 block px-4 py-2 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-200 text-xs font-black">⏰ {curName} is away — play their turn</button>
            )}
            {err && <p className="text-red-300 text-xs text-center mt-1">{err}</p>}
          </div>
        </div>
      </div>
      <AnimatePresence>
        {winner !== null && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.85, y: 30 }} animate={{ scale: 1, y: 0 }} className="bg-gradient-to-b from-[#16301a] to-[#08130a] border border-lime-400/30 p-6 rounded-3xl max-w-xs w-full text-center">
              <div className="text-5xl mb-2">🏆</div>
              <h3 className="text-2xl font-black text-white mb-1">{online && winner === me ? 'You win! 🎉' : `${names[winner] ?? `Player ${winner + 1}`} wins! 🎉`}</h3>
              <p className="text-white/60 text-sm mb-4">{st.players.map((p, i) => `${names[i] ?? i + 1}: ${p.pos}`).join(' · ')}</p>
              <div className="flex flex-col gap-2">
                {!online && <button onClick={() => { const ns = makeState(randomBoard(), st.players.length); stateRef.current = ns; animRef.current = new Animator(ns); evSeen.current = 0; show.current = null; setLevel(ns.cfg.level); setRebuild((n) => n + 1); setWinner(null); }} className="py-3 rounded-xl font-black text-black bg-gradient-to-r from-lime-300 to-yellow-400 flex items-center justify-center gap-2"><Play className="w-4 h-4" /> PLAY AGAIN (new board)</button>}
                <button onClick={leave} className="py-2.5 rounded-xl bg-white/5 border border-white/10 text-white/70 text-sm font-bold">{online ? 'Back' : 'Change players'}</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StartButton({ room, onStart }: { room: PartyRoom; onStart: () => void }) {
  const active = room.players.filter((p) => !p.left).length;
  // the server decides who the host is; everyone else sees a waiting note
  const [amHost, setAmHost] = useState<boolean | null>(null);
  useEffect(() => {
    // the room view doesn't say "you" before the game starts, so ask the token
    import('../store/authStore').then(({ useAuthStore }) => {
      const tok = useAuthStore.getState().accessToken || '';
      try { const sub = JSON.parse(atob(tok.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub; setAmHost(sub === room.hostId); } catch { setAmHost(null); }
    });
  }, [room.hostId]);
  if (amHost === false) return <p className="text-white/60 text-sm text-center py-2">Waiting for the host to start…</p>;
  return (
    <button onClick={onStart} disabled={active < 2} className="py-3.5 rounded-2xl font-black text-black bg-gradient-to-r from-lime-300 to-yellow-400 active:scale-95 disabled:opacity-40">
      {active < 2 ? 'Need at least 2 players' : `START GAME (${active} players)`}
    </button>
  );
}
