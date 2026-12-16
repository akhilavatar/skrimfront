/**
 * Ludo with friends, on the same 3D board as the levels (classic rules, no
 * bots): 4 tokens each, or a quick game with 2.
 *
 * - Same phone: 2–4 players with names, pass the phone.
 * - Online party room (2–4): create a room → a 6-letter code + "Invite
 *   friends" (chat link `/games/ludo?party=CODE` joins directly) → the host
 *   picks 2 or 4 tokens and starts. The server runs the game and rolls the
 *   dice (lib/ludo/partyApi.ts ↔ the server's /party/ludo); phones poll every
 *   ~1.5 s and animate the moves. If someone goes quiet for 40 s, anyone can
 *   "play their turn". Leaving = your tokens leave the board.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Copy, Crown, Users, Volume2, VolumeX, Wifi, Smartphone, Play, UserPlus, LogOut } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { colorsFor, legalMoves, move, newFriendsGame, onlyChoice, roll, type State } from '../lib/ludo/engine';
import { Animator, type FxNow } from '../lib/ludo/anim';
import type { DiceView } from '../lib/ludo/render3d';
import { nearestToken, type Highlight } from '../lib/ludo/draw';
import { themeFor, TOKEN } from '../lib/ludo/theme';
import { diceTint, landingOf, moveTags, playFx, sfx } from '../lib/ludo/ui';
import { myPartyName, party, type PartyRoom } from '../lib/ludo/partyApi';
import { LudoBoard, hasWebGL, type ViewMode } from '../components/ludo/LudoBoard';
import { DiceTray } from '../components/snl/DiceTray';
import { GameInviteModal } from '../components/GameInviteModal';

const ROLL_TIME = 0.75;
const VIEW_KEY = 'ludo_view';
function initialMode(): ViewMode {
  try { const v = localStorage.getItem(VIEW_KEY); if (v === '2d') return '2d'; if (v === '3d') return hasWebGL() ? '3d' : '2d'; } catch { /* ignore */ }
  return hasWebGL() ? '3d' : '2d';
}
const FRIENDS_LEVEL = 1; // classic board: no ⚡, no blockades
const randomPlace = () => 1 + Math.floor(Math.random() * 69);

export default function LudoFriends() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const partyCode = (params.get('party') || '').toUpperCase();
  const [view, setView] = useState<'menu' | 'setup' | 'local' | 'party'>(partyCode ? 'party' : 'menu');
  const [players, setPlayers] = useState(['Player 1', 'Player 2']);
  const [tokens, setTokens] = useState(4);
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

  if (view === 'local') return <FriendsGame mode={{ kind: 'local', names: players, tokens }} onExit={() => setView('menu')} />;
  if (view === 'party') {
    if (!room) return <div className="h-[100dvh] bg-[#100a07] flex items-center justify-center text-white font-bold">{busy ? 'Joining the room…' : err || 'Loading…'}</div>;
    return <FriendsGame mode={{ kind: 'party', room }} onExit={() => { setRoom(null); setView('menu'); setParams({ friends: '1' }, { replace: true }); }} />;
  }
  const cols = colorsFor(players.length);

  return (
    <div className="h-[100dvh] bg-[#100a07] flex flex-col overflow-hidden select-none">
      <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
        <button onClick={view === 'setup' ? () => setView('menu') : back} aria-label="Back" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <p className="text-white font-black text-lg">Ludo with friends 🎲</p>
        <div className="w-10" />
      </div>
      <div className="flex-1 overflow-y-auto px-4 pb-24">
        <div className="max-w-md mx-auto flex flex-col gap-3">
          {view === 'menu' ? (
            <>
              <button onClick={() => setView('setup')} className="rounded-3xl bg-gradient-to-br from-amber-500/25 to-yellow-400/10 border border-amber-300/30 p-4 flex items-center gap-3 text-left active:scale-[0.98]">
                <Smartphone className="w-8 h-8 text-amber-300 shrink-0" />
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
              {err && <p className="text-red-300 text-sm text-center">{err}</p>}
              <button onClick={() => navigate('/games/ludo')} className="text-white/50 text-xs underline mt-2">Back to levels</button>
            </>
          ) : (
            <>
              <p className="text-white/70 text-sm">How many players?</p>
              <div className="flex bg-white/5 p-1 rounded-xl border border-white/10">
                {[2, 3, 4].map((n) => (
                  <button key={n} onClick={() => setPlayers((p) => Array.from({ length: n }, (_, i) => p[i] ?? `Player ${i + 1}`))}
                    className={`flex-1 py-2 rounded-lg font-black ${players.length === n ? 'bg-amber-300 text-black' : 'text-white/60'}`}>{n}</button>
                ))}
              </div>
              {players.map((nm, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full shrink-0 border-2 border-white/70" style={{ background: TOKEN[cols[i]].main }} />
                  <input value={nm} onChange={(e) => setPlayers((p) => p.map((x, j) => (j === i ? e.target.value.slice(0, 16) : x)))}
                    className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-white font-bold outline-none" />
                </div>
              ))}
              <p className="text-white/70 text-sm mt-1">Tokens each</p>
              <div className="flex bg-white/5 p-1 rounded-xl border border-white/10">
                {[[4, '4 · classic'], [2, '2 · quick game']].map(([n, label]) => (
                  <button key={n} onClick={() => setTokens(n as number)} className={`flex-1 py-2 rounded-lg font-black text-sm ${tokens === n ? 'bg-amber-300 text-black' : 'text-white/60'}`}>{label}</button>
                ))}
              </div>
              <button onClick={() => { setPlayers((p) => p.map((x, i) => x.trim() || `Player ${i + 1}`)); setView('local'); }} className="mt-2 py-3.5 rounded-2xl font-black text-black bg-gradient-to-r from-amber-300 to-yellow-400 active:scale-95">START GAME</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the game (same phone or online)

type Mode = { kind: 'local'; names: string[]; tokens: number } | { kind: 'party'; room: PartyRoom };
interface Show { val: number | null; t0: number; who: number }

function FriendsGame({ mode, onExit }: { mode: Mode; onExit: () => void }) {
  const online = mode.kind === 'party';
  const [room, setRoom] = useState<PartyRoom | null>(online ? mode.room : null);
  const roomRef = useRef(room); roomRef.current = room;
  const [place, setPlace] = useState(randomPlace);
  const theme = useMemo(() => themeFor(place), [place]);
  const names = online ? (room?.players.map((p) => p.name) ?? []) : mode.names;
  const namesRef = useRef(names); namesRef.current = names;
  const me = online ? (room?.me ?? -1) : -1; // -1 = local: everyone is "me" on their turn
  const meRef = useRef(me); meRef.current = me;
  const makeState = (n: number, tokens: number) => newFriendsGame(FRIENDS_LEVEL, Math.max(2, n), Math.floor(Math.random() * 2 ** 31), tokens);
  const stateRef = useRef<State>(makeState(online ? (mode.room.game?.players.length ?? mode.room.players.length) : mode.names.length, online ? (mode.room.game?.tokens ?? 4) : mode.tokens));
  const animRef = useRef<Animator>(new Animator(stateRef.current));
  const clock = useRef(0);
  const evSeen = useRef(0);
  const serverSeen = useRef(-1);
  const rollSeen = useRef(0);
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
  const [tokenPick, setTokenPick] = useState(4);
  const lastTurn = useRef('');
  const say = (text: string, tone = 'text-white') => setBanner({ text, tone, id: Date.now() + Math.random() });

  // ---- online: mirror the server's game into our local state
  const applyRoom = useCallback((r: PartyRoom) => {
    setRoom(r);
    const g = r.game;
    if (!g) return;
    let s = stateRef.current;
    if (serverSeen.current < 0 || s.players.length !== g.players.length || s.cfg.tokens !== g.tokens) {
      s = makeState(g.players.length, g.tokens);
      Object.assign(s, { ...g, cfg: s.cfg, events: [], seed: 0 });
      stateRef.current = s; animRef.current = new Animator(s); evSeen.current = 0; serverSeen.current = r.evTotal; rollSeen.current = g.rollNo;
      setRebuild((n) => n + 1);
      return;
    }
    const n = r.evTotal - serverSeen.current;
    const fresh = n > 0 ? (n <= r.events.length ? r.events.slice(-n) : null) : [];
    Object.assign(s, { ...g, cfg: s.cfg, events: s.events, seed: 0 });
    if (g.rollNo !== rollSeen.current) {
      rollSeen.current = g.rollNo;
      const mine = g.lastMover === r.me && show.current && show.current.who === r.me && show.current.val === null;
      if (mine) show.current = { ...show.current!, val: g.lastDice };
      else { show.current = { val: g.lastDice, t0: clock.current, who: g.lastMover }; sfx.play('dice'); }
      holdUntil.current = Math.max(holdUntil.current, show.current.t0 + ROLL_TIME);
    }
    if (fresh === null) { animRef.current.snap(s); evSeen.current = s.events.length; }
    else if (fresh.length) s.events.push(...fresh);
    serverSeen.current = r.evTotal;
    if (g.phase === 'won') setTimeout(() => setWinner(g.winner), 1200);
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
  const act = async (fn: () => Promise<PartyRoom>) => { try { applyRoom(await fn()); } catch (e) { setErr((e as Error).message); if (show.current?.val === null) show.current = null; } };
  const leaveNow = async () => { if (online && roomRef.current) await party.leave(roomRef.current.roomId).catch(() => {}); onExit(); };
  // Low round 9 (GAM-B20): leaving a room with friends asks first.
  const leave = () => { if (online && !window.confirm('Leave this room? The game ends for you.')) return; void leaveNow(); };

  // ---- moves
  const myTurnNow = () => { const st = stateRef.current; return online ? st.cur === meRef.current : true; };
  const rollingNow = () => !!show.current && (show.current.val === null || clock.current - show.current.t0 < ROLL_TIME);
  const doRoll = () => {
    const st = stateRef.current;
    if (st.phase !== 'roll' || animRef.current.busy || clock.current < holdUntil.current || !myTurnNow() || pausedRef.current || winner !== null) return;
    sfx.play('dice');
    if (online) { show.current = { val: null, t0: clock.current, who: meRef.current }; void act(() => party.roll(roomRef.current!.roomId)); return; }
    roll(st); show.current = { val: st.lastDice, t0: clock.current, who: st.cur }; rollSeen.current = st.rollNo;
    holdUntil.current = clock.current + ROLL_TIME;
  };
  const doMove = (t: number) => {
    const st = stateRef.current;
    if (st.phase !== 'choose' || !myTurnNow() || rollingNow() || !legalMoves(st, st.cur, st.dice).includes(t)) return;
    sfx.play('tap');
    if (online) { void act(() => party.move(roomRef.current!.roomId, t)); return; }
    move(st, t);
  };
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); doRoll(); }
    else if (/^[1-4]$/.test(e.key)) { e.preventDefault(); doMove(Number(e.key) - 1); }
    else if (e.key === 'm' || e.key === 'M') { const m = !sfx.muted; sfx.setMuted(m); setMuted(m); }
  };
  useEffect(() => { const k = (e: KeyboardEvent) => keyRef.current(e); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);

  const before = (now: number) => {
    const st = stateRef.current, anim = animRef.current;
    // local: a roll with no real choice moves by itself (online, the server does it)
    if (!online && st.phase === 'choose' && show.current && now - show.current.t0 >= ROLL_TIME + 0.05) { const only = onlyChoice(st, st.cur); if (only !== null) move(st, only); }
    if (st.events.length > evSeen.current && now >= holdUntil.current) { anim.push(st.events.slice(evSeen.current), st); evSeen.current = st.events.length; }
    if (!anim.busy && now >= holdUntil.current && st.phase === 'roll') {
      const key = `${st.cur}-${st.rollNo}`;
      if (key !== lastTurn.current) {
        lastTurn.current = key;
        const nm = namesRef.current[st.cur] ?? `Player ${st.cur + 1}`;
        if (online && st.cur === meRef.current) { say(st.sixes ? '🎲 Roll again!' : '🎲 Your turn!', 'text-lime-300'); sfx.play('turn'); }
        else say(online ? `⏳ ${nm}'s turn` : `🎲 ${nm}'s turn${st.sixes ? ' — again!' : ' — pass the phone'}`, 'text-sky-200');
      }
    }
    if (!online && st.phase === 'won' && !anim.busy && winner === null) setWinner(st.winner);
  };
  const after = (_now: number, fx: FxNow[]) => {
    playFx(fx);
    for (const f of fx) {
      const nm = namesRef.current[f.p ?? 0] ?? '';
      if (f.kind === 'capture') say(`💥 ${nm} knocked out ${namesRef.current[f.vp ?? 0] ?? ''}!`, 'text-orange-300');
      else if (f.kind === 'home') say(`🏠 ${nm} got a token home`, 'text-lime-300');
      else if (f.kind === 'six') say(`🎲 ${nm} rolled a six — again!`, 'text-yellow-300');
      else if (f.kind === 'threesix') say(`🎲🎲🎲 Three sixes — ${nm}'s turn is over`, 'text-amber-300');
      else if (f.kind === 'nomove') say(`${nm} can't move`, 'text-white/80');
    }
    force((n) => (n + 1) % 1e6);
  };
  useEffect(() => { if (winner === null) return; sfx.play('win'); confetti({ particleCount: 160, spread: 90, origin: { y: 0.5 } }); }, [winner]);
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 1700); return () => clearTimeout(t); }, [banner]);
  const diceView = (): DiceView | null => { const d = show.current; if (!d || clock.current - d.t0 > 5) return null; const val = d.val ?? 1 + (Math.floor(clock.current * 12) % 6); return { val, t0: d.val === null ? clock.current : d.t0, tint: diceTint(stateRef.current, d.who, true), who: d.who }; };
  const choosing = () => { const st = stateRef.current; return st.phase === 'choose' && myTurnNow() && !rollingNow() && onlyChoice(st, st.cur) === null; };
  const highlight = (): Highlight => {
    const st = stateRef.current;
    if (!choosing()) return { tokens: [], targets: [] };
    const legal = legalMoves(st, st.cur, st.dice);
    return { tokens: legal.map((t) => ({ p: st.cur, t })), targets: legal.map((t) => landingOf(st, st.cur, t)) };
  };
  const onTap = (x: number, y: number) => {
    const st = stateRef.current;
    if (!choosing()) { if (st.phase === 'roll') doRoll(); return; }
    const pick = nearestToken(animRef.current.pieces, legalMoves(st, st.cur, st.dice).map((t) => ({ p: st.cur, t })), x, y, 1.1);
    if (pick) doMove(pick.t);
  };
  const labels = useMemo(() => stateRef.current.players.map((pl) => pl.tokens.map((_, t) => String(t + 1))), [rebuild]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!(import.meta as any).env?.DEV) return;
    (window as any).__ludof = { state: () => stateRef.current, room: () => roomRef.current, busy: () => animRef.current.busy || clock.current < holdUntil.current, roll: doRoll, move: doMove };
    return () => { delete (window as any).__ludof; };
  });

  // ---- lobby
  if (online && room && room.status === 'lobby') {
    const active = room.players.filter((p) => !p.left);
    const cols = colorsFor(Math.max(2, active.length));
    return (
      <div className="h-[100dvh] bg-[#100a07] flex flex-col overflow-hidden select-none">
        <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
          <button onClick={leave} aria-label="Leave" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
          <p className="text-white font-black text-lg">Ludo party room</p>
          <div className="w-10" />
        </div>
        <div className="flex-1 overflow-y-auto px-4 pb-24">
          <div className="max-w-md mx-auto flex flex-col gap-3">
            <div className="rounded-3xl bg-gradient-to-br from-sky-500/25 to-violet-400/10 border border-sky-300/30 p-5 text-center">
              <p className="text-white/60 text-xs font-bold uppercase tracking-widest">Room code</p>
              <p className="text-white text-4xl font-black tracking-[0.25em] my-1">{room.code}</p>
              <div className="flex gap-2 justify-center mt-2">
                <button onClick={() => setInviteOpen(true)} className="px-4 py-2 rounded-xl bg-sky-400 text-black font-black text-sm flex items-center gap-1.5"><UserPlus className="w-4 h-4" /> Invite friends</button>
                <button onClick={() => { void navigator.clipboard?.writeText(`${window.location.origin}/games/ludo?party=${room.code}`); say('🔗 Link copied', 'text-sky-200'); }} className="px-4 py-2 rounded-xl bg-white/10 text-white font-bold text-sm flex items-center gap-1.5"><Copy className="w-4 h-4" /> Copy link</button>
              </div>
            </div>
            <p className="text-white/70 text-sm font-bold flex items-center gap-1.5"><Users className="w-4 h-4" /> Players ({active.length}/4)</p>
            {active.map((p, i) => (
              <div key={p.userId} className="flex items-center gap-2 rounded-2xl bg-white/5 border border-white/10 px-3 py-2.5">
                <span className="w-7 h-7 rounded-full border-2 border-white/70" style={{ background: TOKEN[cols[i] ?? 'blue'].main }} />
                <span className="text-white font-bold flex-1 truncate">{p.name}</span>
                {p.userId === room.hostId && <span className="text-amber-300 text-xs font-black flex items-center gap-1"><Crown className="w-3.5 h-3.5" /> host</span>}
              </div>
            ))}
            {active.length < 2 && <p className="text-white/50 text-xs text-center">Waiting for friends to join…</p>}
            <StartButton room={room} tokens={tokenPick} setTokens={setTokenPick} onStart={() => act(() => party.start(room.roomId, tokenPick))} />
            {err && <p className="text-red-300 text-sm text-center">{err}</p>}
            {banner && <p className={`text-center text-sm font-bold ${banner.tone}`}>{banner.text}</p>}
            <button onClick={leave} className="text-white/50 text-xs underline flex items-center gap-1 justify-center"><LogOut className="w-3.5 h-3.5" /> Leave room</button>
          </div>
        </div>
        <GameInviteModal isOpen={inviteOpen} onClose={() => setInviteOpen(false)} gameId="ludo" gameLabel="Ludo" gameEmoji="🎲"
          link={`/games/ludo?party=${room.code}`} message={`🎲 Join my Ludo room (code ${room.code})!`} />
      </div>
    );
  }

  // ---- game
  const st = stateRef.current;
  const busyNow = animRef.current.busy || clock.current < holdUntil.current;
  const rolling = rollingNow();
  const mine = myTurnNow();
  const canChoose = choosing();
  const canRoll = st.phase === 'roll' && mine && !busyNow && winner === null;
  const d = show.current;
  const tray = d && clock.current - d.t0 < 6 ? { vals: [d.val ?? 1], tint: diceTint(st, d.who, true), rolling, pick: rolling ? null : 0 } : null;
  const curName = names[st.cur] ?? `Player ${st.cur + 1}`;
  const curCol = TOKEN[st.players[st.cur]?.color ?? 'red'];
  const status = winner !== null ? '' : online ? (st.cur === me ? (canChoose ? '👆 Tap the glowing token to move' : '🎲 Your turn — roll!') : `⏳ Waiting for ${curName}…`) : canChoose ? `${curName}: tap the glowing token to move` : `🎲 ${curName}'s turn (${curCol.name})`;
  const caption = !d ? '' : rolling ? `${d.who === me ? 'You are' : `${names[d.who] ?? ''} is`} rolling…` : `${d.who === me ? 'You' : names[d.who] ?? ''} rolled ${d.val}`;
  const tags = canChoose ? moveTags(st, st.cur) : [];

  return (
    <div className="h-[100dvh] bg-[#100a07] flex flex-col overflow-hidden select-none">
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col pb-4">
        <div className="flex items-center justify-between px-3 pt-3 pb-2 shrink-0 gap-1">
          <button onClick={leave} aria-label="Leave game" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center shrink-0"><ChevronLeft className="w-5 h-5 text-white" /></button>
          <div className="text-center min-w-0 flex-1">
            <p className="text-white font-black text-lg truncate">{online ? `🌐 Room ${room?.code ?? ''}` : '📱 Friends game'}</p>
            <p className="text-amber-300 text-[11px] font-bold truncate">{theme.icon} {theme.name} · all {st.cfg.tokens} tokens home wins</p>
          </div>
          <div className="flex gap-1.5 shrink-0">
            <button onClick={() => { const m = !sfx.muted; sfx.setMuted(m); setMuted(m); }} aria-label={muted ? 'Sound on' : 'Sound off'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center">{muted ? <VolumeX className="w-4 h-4 text-white/60" /> : <Volume2 className="w-4 h-4 text-white" />}</button>
            <button onClick={() => switchMode(viewMode === '3d' ? '2d' : '3d')} disabled={viewMode === '2d' && !hasWebGL()} aria-label={viewMode === '3d' ? 'Switch to 2D' : 'Switch to 3D'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-[11px] font-black text-white disabled:opacity-30">{viewMode === '3d' ? '2D' : '3D'}</button>
          </div>
        </div>
        <div className="flex flex-wrap justify-center gap-1.5 px-3 pb-2 text-[11px] font-bold shrink-0">
          {st.players.map((p, i) => (
            <span key={i} className={`px-2.5 py-1 rounded-full bg-white/5 flex items-center gap-1 ${st.cur === i && winner === null ? 'ring-1 ring-white/70 bg-white/10' : ''} ${p.left ? 'opacity-40 line-through' : ''}`}>
              <span className="w-3.5 h-3.5 rounded-full" style={{ background: TOKEN[p.color].main }} />
              <span className="text-white/90">{names[i] ?? `Player ${i + 1}`}{online && i === me ? ' (you)' : ''} · 🏠 {p.home}/{st.cfg.tokens}</span>
            </span>
          ))}
        </div>
        <div className="flex flex-col items-center px-3 shrink-0">
          <LudoBoard stateRef={stateRef} animRef={animRef} clockRef={clock} pausedRef={pausedRef} theme={theme} mode={viewMode} onFail3d={() => switchMode('2d')} rebuild={rebuild}
            speed={() => 1} dice={diceView} highlight={highlight} labels={labels} before={before} after={after} onTap={onTap}>
            <AnimatePresence>
              {banner && winner === null && (
                <motion.div key={banner.id} initial={{ opacity: 0, y: -12, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }}
                  className={`absolute left-1/2 top-3 -translate-x-1/2 px-4 py-2 rounded-2xl bg-black/70 text-[14px] font-black pointer-events-none border border-white/15 max-w-[94%] text-center ${banner.tone}`}>{banner.text}</motion.div>
              )}
            </AnimatePresence>
          </LudoBoard>
          <div className="w-full mt-2" style={{ maxWidth: 520 }}>
            {winner === null && <div className={`mx-auto w-fit max-w-full px-3 py-1.5 rounded-full text-[12px] font-black text-center ${mine ? 'bg-lime-500/15 text-lime-200 border border-lime-400/30' : 'bg-sky-500/15 text-sky-200 border border-sky-400/30'}`}>{status}</div>}
            <div className="mt-1 flex items-center justify-center gap-3 flex-wrap">
              <DiceTray dice={tray} caption={caption} />
              {canChoose ? (
                <div className="flex flex-wrap gap-1.5 justify-center max-w-[300px]">
                  {tags.map((tg) => (
                    <button key={tg.t} onClick={() => doMove(tg.t)} className={`px-3 py-2 rounded-xl border text-left active:scale-95 ${tg.tone === 'good' ? 'bg-lime-500/15 border-lime-300/50' : 'bg-white/5 border-white/15'}`}>
                      <span className="block text-white font-black text-[12px]"><span className="inline-block w-2.5 h-2.5 rounded-full mr-1" style={{ background: curCol.main }} />Token {tg.t + 1}</span>
                      <span className={`block text-[10px] font-bold ${tg.tone === 'good' ? 'text-lime-300' : 'text-white/60'}`}>{tg.text}</span>
                    </button>
                  ))}
                </div>
              ) : winner === null && (
                <button onClick={doRoll} disabled={!canRoll} className="px-8 py-4 rounded-2xl font-black text-black text-lg bg-gradient-to-r from-amber-300 to-yellow-400 active:scale-95 disabled:opacity-40 shrink-0">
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
            <motion.div initial={{ scale: 0.85, y: 30 }} animate={{ scale: 1, y: 0 }} className="bg-gradient-to-b from-[#302016] to-[#130c08] border border-amber-400/30 p-6 rounded-3xl max-w-xs w-full text-center">
              <div className="text-5xl mb-2">🏆</div>
              <h3 className="text-2xl font-black text-white mb-1">{online && winner === me ? 'You win! 🎉' : `${names[winner] ?? `Player ${winner + 1}`} wins! 🎉`}</h3>
              <p className="text-white/60 text-sm mb-4">{st.players.map((p, i) => `${names[i] ?? i + 1}: 🏠 ${p.home}`).join(' · ')}</p>
              <div className="flex flex-col gap-2">
                {!online && <button onClick={() => { const ns = makeState(st.players.length, st.cfg.tokens); stateRef.current = ns; animRef.current = new Animator(ns); evSeen.current = 0; show.current = null; holdUntil.current = 0; setPlace(randomPlace()); setRebuild((n) => n + 1); setWinner(null); }} className="py-3 rounded-xl font-black text-black bg-gradient-to-r from-amber-300 to-yellow-400 flex items-center justify-center gap-2"><Play className="w-4 h-4" /> PLAY AGAIN</button>}
                <button onClick={leave} className="py-2.5 rounded-xl bg-white/5 border border-white/10 text-white/70 text-sm font-bold">{online ? 'Back' : 'Change players'}</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StartButton({ room, tokens, setTokens, onStart }: { room: PartyRoom; tokens: number; setTokens: (n: number) => void; onStart: () => void }) {
  const active = room.players.filter((p) => !p.left).length;
  const [amHost, setAmHost] = useState<boolean | null>(null);
  useEffect(() => {
    import('../store/authStore').then(({ useAuthStore }) => {
      const tok = useAuthStore.getState().accessToken || '';
      try { const sub = JSON.parse(atob(tok.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub; setAmHost(sub === room.hostId); } catch { setAmHost(null); }
    });
  }, [room.hostId]);
  if (amHost === false) return <p className="text-white/60 text-sm text-center py-2">Waiting for the host to start…</p>;
  return (
    <>
      <div className="flex bg-white/5 p-1 rounded-xl border border-white/10">
        {[[4, '4 tokens · classic'], [2, '2 tokens · quick']].map(([n, label]) => (
          <button key={n} onClick={() => setTokens(n as number)} className={`flex-1 py-2 rounded-lg font-black text-sm ${tokens === n ? 'bg-amber-300 text-black' : 'text-white/60'}`}>{label}</button>
        ))}
      </div>
      <button onClick={onStart} disabled={active < 2} className="py-3.5 rounded-2xl font-black text-black bg-gradient-to-r from-amber-300 to-yellow-400 active:scale-95 disabled:opacity-40">
        {active < 2 ? 'Need at least 2 players' : `START GAME (${active} players)`}
      </button>
    </>
  );
}
