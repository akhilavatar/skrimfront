/**
 * Word Chain with friends: an online room for 2–8 players (no bots).
 *
 * - Create a room → a 6-letter code + "Invite friends" (chat link
 *   `/games/wordchain?party=CODE` joins directly). The host picks the words
 *   (any word, or a category: Animals / Food / Countries / Cities) and 3 / 5 /
 *   8 turns each, and starts.
 * - Players take turns round the circle; each word starts with the letter the
 *   last one ended with. The server checks every word against the same
 *   dictionary as the levels, runs the fuse (25 s, 30 s on a category) and
 *   keeps the scores (lib/wordchain/party.ts ↔ /party/wordchain). Phones poll
 *   every ~1 s. Same 3D / 2D look as the levels. "Play again" keeps the wins.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Copy, Crown, Users, Wifi, Play, UserPlus, LogOut, Delete } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import type { Fx, State } from '../lib/wordchain/engine';
import { CATEGORY_INFO } from '../lib/wordchain/categories';
import { PARTY_MIN_LEN, PARTY_ROUNDS, PARTY_THEMES, type PartyTheme, type PEv } from '../lib/wordchain/party';
import { myPartyName, party, PartyHttpError, type PartyRoom } from '../lib/wordchain/partyApi';
import type { Chain3D } from '../lib/wordchain/render3d';
import { themeFor } from '../lib/wordchain/theme';
import { drawFrame, freshView, H, W, type View } from '../lib/wordchain/draw';
import { GameInviteModal } from '../components/GameInviteModal';
import { useLeftNotices, whatsAppShareUrl } from '../lib/games/round11';

const VIEW_KEY = 'wordchain_view';
type ViewMode = '3d' | '2d';
function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
function initialMode(): ViewMode {
  try { const v = localStorage.getItem(VIEW_KEY); if (v === '2d') return '2d'; if (v === '3d') return hasWebGL() ? '3d' : '2d'; } catch { /* ignore */ }
  return hasWebGL() ? '3d' : '2d';
}
const AVATARS = ['😎', '🦊', '🦉', '🐯', '🐼', '🦄', '🧙', '🐸'];
const avatarOf = (seat: number) => AVATARS[seat % AVATARS.length];
const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const THEME_INFO: Record<PartyTheme, { icon: string; label: string }> = { any: { icon: '🔤', label: 'Any word' }, ...CATEGORY_INFO };
const RARE = /[jqxz]/;

export default function WordChainFriends() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const partyCode = (params.get('party') || '').toUpperCase();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [room, setRoom] = useState<PartyRoom | null>(null);
  const back = () => setParams({}, { replace: true });

  const createRoom = async () => {
    setBusy(true); setErr('');
    try { const r = await party.create(myPartyName()); setRoom(r); setParams({ friends: '1', party: r.code }, { replace: true }); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const joinRoom = async (c: string) => {
    setBusy(true); setErr('');
    try { const r = await party.join(c, myPartyName()); setRoom(r); setParams({ friends: '1', party: r.code }, { replace: true }); }
    catch (e) { setErr((e as Error).message); setParams({ friends: '1' }, { replace: true }); } finally { setBusy(false); }
  };
  useEffect(() => { if (partyCode && !room) void joinRoom(partyCode); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  if (room) return <PartyGame initial={room} onExit={() => { setRoom(null); setParams({ friends: '1' }, { replace: true }); }} />;
  if (partyCode && busy) return <div className="h-[100dvh] bg-[#06100f] flex items-center justify-center text-white font-bold">Joining the room…</div>;

  return (
    <div className="h-[100dvh] bg-[#06100f] flex flex-col overflow-hidden select-none">
      <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
        <button onClick={back} aria-label="Back" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
        <p className="text-white font-black text-lg">Word Chain with friends 🔤</p>
        <div className="w-10" />
      </div>
      <div className="flex-1 overflow-y-auto px-4 pb-24">
        <div className="max-w-md mx-auto flex flex-col gap-3">
          <button onClick={createRoom} disabled={busy} className="rounded-3xl bg-gradient-to-br from-teal-500/25 to-cyan-400/10 border border-teal-300/30 p-4 flex items-center gap-3 text-left active:scale-[0.98] disabled:opacity-50">
            <Wifi className="w-8 h-8 text-teal-300 shrink-0" />
            <span><span className="block text-white font-black">Online Word Chain (2–8 players)</span><span className="block text-white/60 text-xs">Make a private room, invite from chat or share the code</span></span>
          </button>
          <div className="rounded-3xl bg-white/5 border border-white/10 p-4">
            <p className="text-white font-black text-sm mb-2">Got a room code?</p>
            <div className="flex gap-2">
              <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))} onKeyDown={(e) => e.key === 'Enter' && code.length === 6 && joinRoom(code)} placeholder="ABC123"
                className="flex-1 bg-black/30 border border-white/10 rounded-xl px-3 py-2.5 text-white font-black tracking-[0.3em] outline-none uppercase" />
              <button onClick={() => joinRoom(code)} disabled={code.length !== 6 || busy} className="px-4 rounded-xl bg-teal-400 text-black font-black disabled:opacity-40">Join</button>
            </div>
          </div>
          {err && <p className="text-red-300 text-sm text-center">{err}</p>}
          <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3 text-white/60 text-xs leading-relaxed">
            Take turns round the circle — each word starts with the last letter of the one before. Real words only, {PARTY_MIN_LEN}+ letters, no repeats. Long words, rare letters and quick answers score more. Run out of time and the chain breaks!
          </div>
          <button onClick={() => navigate('/games/wordchain')} className="text-white/50 text-xs underline mt-2">Back to levels</button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the online game

type Game = NonNullable<PartyRoom['game']>;

/** What the 3D / 2D views draw: the server's chain from this player's side (your words in your colours). */
function viewState(g: Game, me: number, t: number, fx: Fx[]): State {
  const won = g.phase === 'over' && !g.players[me]?.left && g.players.every((p) => p.left || p.score <= (g.players[me]?.score ?? 0));
  return {
    cfg: { fuse: g.fuse } as State['cfg'], friend: true,
    phase: g.phase === 'over' ? (won ? 'won' : 'lost') : t < 0 ? 'bot' : 'you',
    letter: g.letter, turnT: Math.max(0, t), fx,
    chain: g.chain.map((l) => ({ word: l.word, by: l.by === me ? 'you' : 'bot', pts: l.pts, broke: l.broke })),
  } as unknown as State;
}

function PartyGame({ initial, onExit }: { initial: PartyRoom; onExit: () => void }) {
  const [room, setRoom] = useState<PartyRoom>(initial);
  const roomRef = useRef(room); roomRef.current = room;
  const gotAt = useRef(performance.now());
  const sending = useRef(false);
  const serverSeen = useRef(initial.evTotal);
  const gamesSeen = useRef(initial.game?.games ?? 0);
  const fxRef = useRef<Fx[]>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<View>(freshView());
  const r3dRef = useRef<Chain3D | null>(null);
  const [rebuild, setRebuild] = useState(0);
  const [mode, setMode] = useState<ViewMode>(initialMode);
  const switchMode = useCallback((m: ViewMode) => { setMode(m); try { localStorage.setItem(VIEW_KEY, m); } catch { /* ignore */ } }, []);
  const [banner, setBanner] = useState<null | { text: string; tone: string; id: number }>(null);
  const [typed, setTyped] = useState('');
  const typedRef = useRef(''); typedRef.current = typed;
  const [shakeId, setShakeId] = useState(0);
  const [secs, setSecs] = useState(0);
  const [busy, setBusy] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [err, setErr] = useState('');
  const pollErr = useRef(false); // only a polling error is cleared by the next good poll
  const [over, setOver] = useState(initial.game?.phase === 'over');
  const [themePick, setThemePick] = useState<PartyTheme>('any');
  const [roundsPick, setRoundsPick] = useState(5);
  const me = room.me;
  const meRef = useRef(me); meRef.current = me;
  const look = useMemo(() => themeFor(1 + ([...room.code].reduce((a, c) => a + c.charCodeAt(0), 0) % 6) * 10), [room.code]);
  const say = (text: string, tone = 'text-white') => setBanner({ text, tone, id: Date.now() + Math.random() });
  useLeftNotices(room?.players, say); // Improvements round 11 (GAM-I06)

  const onEvents = useCallback((evs: PEv[], g: Game) => {
    const m = meRef.current, at = performance.now();
    for (const e of evs) {
      const name = (p: number) => (p === m ? 'You' : g.players[p]?.name ?? '');
      if (e.k === 'word') {
        fxRef.current.push({ kind: e.p === m ? 'word' : 'botword', text: e.word, at });
        if (e.combo >= 3) fxRef.current.push({ kind: 'combo', text: `Combo ×${e.combo}`, at });
        if (e.word.length >= 8) fxRef.current.push({ kind: 'long', text: 'Long word!', at });
        if (RARE.test(e.word)) fxRef.current.push({ kind: 'rare', text: 'Rare letter!', at });
        say(`${avatarOf(e.p)} ${name(e.p)}: ${e.word.toUpperCase()} +${e.pts}${e.combo >= 3 ? ` · combo ×${e.combo}` : ''}`, e.p === m ? 'text-amber-300' : 'text-teal-200');
        try { if (e.p === m) navigator.vibrate?.(15); } catch { /* ignore */ }
      } else if (e.k === 'timeout') {
        fxRef.current.push({ kind: 'timeout', at });
        say(`💔 ${name(e.p)} ran out of time — chain broken`, 'text-red-300');
      } else if (e.k === 'skip') {
        say(`No words start with “${e.from.toUpperCase()}” → use “${e.to.toUpperCase()}”`, 'text-violet-200');
      } else if (e.k === 'turn' && e.p === m) {
        setTimeout(() => say(`👉 Your turn — starts with ${e.letter.toUpperCase()}`, 'text-amber-200'), 900);
        try { navigator.vibrate?.([20, 30, 20]); } catch { /* ignore */ }
      } else if (e.k === 'over') {
        fxRef.current.push({ kind: e.winners.includes(m) ? 'won' : 'lost', at });
      }
    }
  }, []);

  // ---- mirror the server's game
  const applyRoom = useCallback((r: PartyRoom) => {
    setRoom(r); gotAt.current = performance.now();
    const g = r.game;
    if (!g) return;
    const n = r.evTotal - serverSeen.current;
    const evs = n > 0 ? r.events.slice(-Math.min(n, r.events.length)) : [];
    serverSeen.current = r.evTotal;
    if (g.games !== gamesSeen.current) {
      gamesSeen.current = g.games;
      fxRef.current = []; viewRef.current = freshView(); setRebuild((k) => k + 1); setTyped('');
      setOver(g.phase === 'over');
      return;
    }
    onEvents(evs, g);
    if (g.phase === 'over') setTimeout(() => { if (roomRef.current.game?.phase === 'over') setOver(true); }, 2200);
  }, [onEvents]);
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      if (!alive || document.hidden || sending.current) return;
      try { const r = await party.get(roomRef.current.roomId); if (alive) { applyRoom(r); if (pollErr.current) { pollErr.current = false; setErr(''); } } } catch (e) { if (alive) { pollErr.current = true; setErr((e as Error).message); } }
    };
    const t = setInterval(poll, 1000);
    return () => { alive = false; clearInterval(t); };
  }, [applyRoom]);
  const act = async (fn: () => Promise<PartyRoom>) => { try { applyRoom(await fn()); setErr(''); } catch (e) { setErr((e as Error).message); } };
  const leaveNow = async () => { await party.leave(roomRef.current.roomId).catch(() => {}); onExit(); };
  // Low round 9 (GAM-B20): leaving a room with friends asks first.
  const leave = () => { if (!window.confirm('Leave this room? The game ends for you.')) return; void leaveNow(); };

  const g = room.game;
  const myTurn = !!g && g.phase === 'turn' && g.who === me && !over;
  const myTurnRef = useRef(myTurn); myTurnRef.current = myTurn;
  // new turn → clear the box
  const turnKey = g ? `${g.games}-${g.turn}` : '';
  useEffect(() => { setTyped(''); }, [turnKey]);

  const send = useCallback(async () => {
    const r = roomRef.current, gm = r.game;
    if (!gm || sending.current || !myTurnRef.current) return;
    const word = gm.letter + typedRef.current;
    sending.current = true; setBusy(true);
    try { applyRoom(await party.word(r.roomId, gm.turn, word)); setErr(''); }
    catch (e) {
      setShakeId((k) => k + 1); try { navigator.vibrate?.([30, 30, 30]); } catch { /* ignore */ }
      fxRef.current.push({ kind: 'bad', at: performance.now() });
      if (e instanceof PartyHttpError && e.status === 422) say(`❌ ${e.message}`, 'text-red-300');
      else setErr(e instanceof PartyHttpError && e.status === 409 ? 'Too late — that turn is over.' : (e as Error).message);
    } finally { sending.current = false; setBusy(false); }
  }, [applyRoom]);
  const press = useCallback((ch: string) => { if (myTurnRef.current) setTyped((t) => (t.length < 14 ? t + ch.toLowerCase() : t)); }, []);
  const del = useCallback(() => setTyped((t) => t.slice(0, -1)), []);
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Enter') { e.preventDefault(); void send(); return; }
    if (e.key === 'Backspace') { e.preventDefault(); del(); return; }
    if (/^[a-zA-Z]$/.test(e.key)) { e.preventDefault(); press(e.key); }
  };
  useEffect(() => { const on = (e: KeyboardEvent) => keyRef.current(e); window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on); }, []);

  // ---- 3D view (downloaded when used; falls back to 2D)
  const playing = room.status !== 'lobby' && !!g;
  useEffect(() => {
    if (mode !== '3d' || !playing) return;
    const cv = canvasRef.current; if (!cv) return;
    let cancelled = false;
    import('../lib/wordchain/render3d').then(({ create3D }) => { if (!cancelled) r3dRef.current = create3D(cv, look); }).catch(() => { if (!cancelled) switchMode('2d'); });
    return () => { cancelled = true; r3dRef.current?.dispose(); r3dRef.current = null; };
  }, [mode, playing, look, switchMode, rebuild]);

  // ---- draw loop: the turn clock runs on from the last poll
  useEffect(() => {
    const cv = canvasRef.current; if (!cv || !playing) return;
    const ctx = mode === '2d' ? cv.getContext('2d') : null;
    let raf = 0, lastSecs = -1;
    const loop = (now: number) => {
      const gm = roomRef.current.game;
      if (gm) {
        const t = gm.phase === 'turn' ? Math.min(gm.fuse, gm.t + (now - gotAt.current) / 1000) : 0;
        const vs = viewState(gm, meRef.current, t, fxRef.current);
        if (ctx) { ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); drawFrame(ctx, vs, look, viewRef.current, now); }
        else if (r3dRef.current) { try { r3dRef.current.draw(vs, now); } catch { r3dRef.current = null; switchMode('2d'); } }
        const sc = gm.phase === 'turn' ? (t < 0 ? -Math.ceil(-t) : Math.max(0, Math.ceil(gm.fuse - t))) : 0;
        if (sc !== lastSecs) { lastSecs = sc; setSecs(sc); }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [look, mode, playing, switchMode, rebuild]);

  useEffect(() => { if (!over || !g) return; const top = Math.max(...g.players.filter((p) => !p.left).map((p) => p.score)); if (g.players[me]?.score === top) confetti({ particleCount: 150, spread: 100, origin: { y: 0.45 } }); }, [over]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 2000); return () => clearTimeout(t); }, [banner]);
  useEffect(() => {
    if (!(import.meta as any).env?.DEV) return;
    (window as any).__wcf = { room: () => roomRef.current, type: (w: string) => { setTyped(w.toLowerCase().slice(1)); typedRef.current = w.toLowerCase().slice(1); void send(); } };
    return () => { delete (window as any).__wcf; };
  });

  // ---- lobby
  if (room.status === 'lobby' || !g) {
    const active = room.players.filter((p) => !p.left);
    return (
      <div className="h-[100dvh] bg-[#06100f] flex flex-col overflow-hidden select-none">
        <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
          <button onClick={leave} aria-label="Leave" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
          <p className="text-white font-black text-lg">Word Chain room</p>
          <div className="w-10" />
        </div>
        <div className="flex-1 overflow-y-auto px-4 pb-24">
          <div className="max-w-md mx-auto flex flex-col gap-3">
            <div className="rounded-3xl bg-gradient-to-br from-teal-500/25 to-cyan-400/10 border border-teal-300/30 p-5 text-center">
              <p className="text-white/60 text-xs font-bold uppercase tracking-widest">Room code</p>
              <p className="text-white text-4xl font-black tracking-[0.25em] my-1">{room.code}</p>
              <div className="flex gap-2 justify-center mt-2">
                <button onClick={() => setInviteOpen(true)} className="px-4 py-2 rounded-xl bg-teal-400 text-black font-black text-sm flex items-center gap-1.5"><UserPlus className="w-4 h-4" /> Invite friends</button>
                <button onClick={() => { void navigator.clipboard?.writeText(`${window.location.origin}/games/wordchain?party=${room.code}`); say('🔗 Link copied', 'text-sky-200'); }} className="px-4 py-2 rounded-xl bg-white/10 text-white font-bold text-sm flex items-center gap-1.5"><Copy className="w-4 h-4" /> Copy link</button>
                <a href={whatsAppShareUrl(`Join my game on SkrimChat! Room code ${room.code} ${window.location.origin}/games/wordchain?party=${room.code}`)} target="_blank" rel="noopener noreferrer" className="px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-bold text-sm flex items-center gap-1.5">WhatsApp</a>
              </div>
            </div>
            <p className="text-white/70 text-sm font-bold flex items-center gap-1.5"><Users className="w-4 h-4" /> Players ({active.length}/8)</p>
            {active.map((p) => (
              <div key={p.userId} className="flex items-center gap-2 rounded-2xl bg-white/5 border border-white/10 px-3 py-2.5">
                <span className="text-lg">{avatarOf(p.seat)}</span>
                <span className="text-white font-bold flex-1 truncate">{p.name}</span>
                {p.userId === room.hostId && <span className="text-amber-300 text-xs font-black flex items-center gap-1"><Crown className="w-3.5 h-3.5" /> host</span>}
              </div>
            ))}
            {active.length < 2 && <p className="text-white/50 text-xs text-center">Waiting for friends to join…</p>}
            <HostOnly room={room} waiting={<p className="text-white/60 text-sm text-center py-2">Waiting for the host to start…</p>}>
              <ThemeRounds theme={themePick} setTheme={setThemePick} rounds={roundsPick} setRounds={setRoundsPick} />
              <button onClick={() => act(() => party.start(room.roomId, themePick, roundsPick))} disabled={active.length < 2} className="py-3.5 rounded-2xl font-black text-black bg-gradient-to-r from-teal-300 to-cyan-400 active:scale-95 disabled:opacity-40">
                {active.length < 2 ? 'Need at least 2 players' : 'START'}
              </button>
            </HostOnly>
            {err && <p className="text-red-300 text-sm text-center">{err}</p>}
            {banner && <p className={`text-center text-sm font-bold ${banner.tone}`}>{banner.text}</p>}
            <button onClick={leave} className="text-white/50 text-xs underline flex items-center gap-1 justify-center"><LogOut className="w-3.5 h-3.5" /> Leave room</button>
          </div>
        </div>
        <GameInviteModal isOpen={inviteOpen} onClose={() => setInviteOpen(false)} gameId="wordchain" gameLabel="Word Chain" gameEmoji="🔤"
          link={`/games/wordchain?party=${room.code}`} message={`🔤 Join my Word Chain room! Code ${room.code}`} />
      </div>
    );
  }

  // ---- game
  const ti = THEME_INFO[g.theme as PartyTheme] ?? THEME_INFO.any;
  const myTurns = g.players[me]?.turns ?? 0;
  const ranked = g.players.map((p, i) => ({ ...p, i })).filter((p) => !p.left).sort((a, b) => b.score - a.score);
  const top = ranked[0]?.score ?? 0;
  const iWon = !g.players[me]?.left && (g.players[me]?.score ?? -1) === top;
  const turnText = g.phase !== 'turn' ? '' : secs < 0 ? `Get ready… ${-secs}` : myTurn ? `Your turn — starts with ${g.letter.toUpperCase()}` : `${avatarOf(g.who)} ${g.players[g.who]?.name ?? ''} is thinking… (${g.letter.toUpperCase()})`;

  return (
    <div className="h-[100dvh] bg-[#06100f] flex flex-col overflow-hidden select-none">
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col pb-3">
        <div className="flex items-center justify-between px-3 pt-3 pb-2 shrink-0 gap-1">
          <button onClick={leave} aria-label="Leave game" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center shrink-0"><ChevronLeft className="w-5 h-5 text-white" /></button>
          <div className="text-center min-w-0 flex-1">
            <p className="text-white font-black text-lg truncate">🌐 Room {room.code}</p>
            <p className="text-teal-300 text-[11px] font-bold truncate">{ti.icon} {ti.label} · your turn {Math.min(myTurns + (myTurn ? 1 : 0), g.rounds)} of {g.rounds}</p>
          </div>
          <button onClick={() => switchMode(mode === '3d' ? '2d' : '3d')} disabled={mode === '2d' && !hasWebGL()} aria-label={mode === '3d' ? 'Switch to 2D' : 'Switch to 3D'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-[11px] font-black text-white disabled:opacity-30 shrink-0">{mode === '3d' ? '2D' : '3D'}</button>
        </div>
        <div className="flex gap-1.5 px-3 pb-2 overflow-x-auto shrink-0 justify-start sm:justify-center">
          {g.players.map((p, i) => (
            <div key={i} className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border ${p.left ? 'opacity-30 border-white/5' : g.who === i && g.phase === 'turn' ? 'bg-teal-400/25 border-teal-300 text-white' : 'bg-white/5 border-white/10 text-white/80'}`}>
              {avatarOf(i)} {i === me ? 'You' : p.name} <span className="text-amber-300">{p.score}</span>
            </div>
          ))}
        </div>
        <div className="flex flex-col items-center px-3 shrink-0">
          <div className="relative w-full rounded-3xl overflow-hidden border border-white/10 shadow-2xl" style={{ maxWidth: 'min(460px, max(220px, calc(100dvh - 400px)))', aspectRatio: '1 / 1' }}>
            {mode === '2d'
              ? <canvas key={`2d${rebuild}`} ref={canvasRef} width={W * 2} height={H * 2} className="w-full h-full block" />
              : <canvas key={`3d${rebuild}`} ref={canvasRef} className="w-full h-full block" />}
            {g.phase === 'turn' && secs >= 0 && (
              <div className={`absolute right-3 top-3 px-2.5 py-1 rounded-full text-xs font-black ${secs <= 5 ? 'bg-red-600 text-white animate-pulse' : 'bg-black/55 text-white'}`}>⏱ {secs}s</div>
            )}
            {g.phase === 'turn' && secs < 0 && (
              <motion.div key={secs} initial={{ scale: 1.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="absolute inset-0 flex items-center justify-center text-white text-7xl font-black drop-shadow-lg pointer-events-none">{-secs}</motion.div>
            )}
            <AnimatePresence>
              {banner && !over && (
                <motion.div key={banner.id} initial={{ opacity: 0, y: -12, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }}
                  className={`absolute left-1/2 top-[20%] -translate-x-1/2 px-4 py-2 rounded-2xl bg-black/70 text-[14px] font-black pointer-events-none border border-white/15 max-w-[94%] text-center ${banner.tone}`}>{banner.text}</motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="w-full mt-2" style={{ maxWidth: 460 }}>
            <p className="text-center text-white/70 text-[11px] font-bold h-4 truncate">{turnText}</p>
            <motion.div key={shakeId} animate={shakeId ? { x: [0, -10, 10, -6, 6, 0] } : {}} transition={{ duration: 0.35 }} className="flex items-center gap-2 mt-1">
              <div className={`flex-1 min-w-0 h-12 rounded-2xl border flex items-center px-3 gap-[2px] overflow-hidden ${myTurn ? 'bg-white/10 border-teal-300/50' : 'bg-white/5 border-white/10'}`}>
                {myTurn ? (
                  <>
                    <span className="text-xl font-black text-violet-300 tracking-widest">{g.letter.toUpperCase()}</span>
                    <span className="text-xl font-black text-white tracking-widest truncate">{typed.toUpperCase()}</span>
                    <span className="w-[2px] h-6 bg-teal-300 animate-pulse ml-0.5" />
                  </>
                ) : <span className="text-white/30 text-sm font-bold">{g.phase === 'turn' ? 'Wait for your turn…' : ''}</span>}
              </div>
              <button onClick={() => void send()} disabled={!myTurn || busy || secs < 0} className="h-12 px-4 rounded-2xl font-black text-black bg-gradient-to-r from-teal-300 to-cyan-400 active:scale-95 disabled:opacity-40">SEND</button>
            </motion.div>
            <div className="mt-2 flex flex-col gap-1.5">
              {ROWS.map((row, ri) => (
                <div key={row} className="flex justify-center gap-1">
                  {ri === 2 && <div className="w-[7%]" />}
                  {[...row].map((ch) => (
                    <button key={ch} onPointerDown={(e) => { e.preventDefault(); press(ch); }} disabled={!myTurn}
                      className={`flex-1 max-w-[42px] h-10 rounded-lg font-black text-sm text-white active:scale-90 active:bg-teal-400/40 transition disabled:opacity-40 ${ch.toLowerCase() === g.letter && myTurn && !typed ? 'bg-violet-500/40' : 'bg-white/10'}`}>{ch}</button>
                  ))}
                  {ri === 2 && <button onPointerDown={(e) => { e.preventDefault(); del(); }} disabled={!myTurn} aria-label="Delete" className="w-[13%] h-10 rounded-lg bg-white/10 text-white flex items-center justify-center active:scale-90 disabled:opacity-40"><Delete className="w-4 h-4" /></button>}
                </div>
              ))}
            </div>
            {err && <p className="text-red-300 text-xs text-center mt-2">{err}</p>}
          </div>
        </div>
      </div>
      <AnimatePresence>
        {over && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.85, y: 30 }} animate={{ scale: 1, y: 0 }} className="bg-gradient-to-b from-[#0f2a28] to-[#071312] border border-teal-400/30 p-6 rounded-3xl max-w-xs w-full text-center max-h-[92dvh] overflow-y-auto">
              <div className="text-5xl mb-2">{iWon ? '🏆' : '🔤'}</div>
              <h3 className="text-2xl font-black text-white mb-3">{iWon ? 'You win! 🎉' : `${ranked[0]?.name ?? ''} wins! 🎉`}</h3>
              <div className="flex flex-col gap-1.5 mb-4">
                {ranked.map((p, k) => (
                  <div key={p.i} className={`flex items-center gap-2 rounded-xl px-3 py-1.5 ${p.i === me ? 'bg-teal-500/20 border border-teal-300/40' : 'bg-white/5'}`}>
                    <span className="text-white/60 font-black w-5 text-left">{k + 1}</span>
                    <span>{avatarOf(p.i)}</span>
                    <span className="text-white font-bold flex-1 truncate text-left">{p.name}{p.i === me ? ' (you)' : ''}</span>
                    <span className="text-white font-black">{p.score.toLocaleString('en-IN')}</span>
                    <span className="text-yellow-300 text-[11px] font-bold">🏆{g.wins[p.i] ?? 0}</span>
                  </div>
                ))}
              </div>
              {(() => { const best = ranked.reduce((b, p) => (p.longest.length > b.longest.length ? p : b), ranked[0]); return best?.longest ? <p className="text-white/60 text-xs mb-3">📏 Longest word: <b className="text-white">{best.longest.toUpperCase()}</b> by {best.i === me ? 'you' : best.name}</p> : null; })()}
              <div className="flex flex-col gap-2">
                <HostOnly room={room} waiting={<p className="text-white/60 text-xs">Waiting for the host to start the next game…</p>}>
                  <ThemeRounds theme={themePick} setTheme={setThemePick} rounds={roundsPick} setRounds={setRoundsPick} compact />
                  <button onClick={() => act(() => party.start(room.roomId, themePick, roundsPick))} className="py-3 rounded-xl font-black text-black bg-gradient-to-r from-teal-300 to-cyan-400 flex items-center justify-center gap-2 w-full"><Play className="w-4 h-4" /> PLAY AGAIN</button>
                </HostOnly>
                {err && <p className="text-red-300 text-xs">{err}</p>}
                <button onClick={leave} className="py-2.5 rounded-xl bg-white/5 border border-white/10 text-white/70 text-sm font-bold">Leave room</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ThemeRounds({ theme, setTheme, rounds, setRounds, compact }: { theme: PartyTheme; setTheme: (t: PartyTheme) => void; rounds: number; setRounds: (n: number) => void; compact?: boolean }) {
  return (
    <div className="text-left">
      <p className="text-white/70 text-sm mb-1.5">Words</p>
      <div className={`grid ${compact ? 'grid-cols-5' : 'grid-cols-3'} gap-1.5 mb-1`}>
        {PARTY_THEMES.map((id) => (
          <button key={id} onClick={() => setTheme(id)} className={`py-2 px-1.5 rounded-xl border text-center ${theme === id ? 'bg-teal-300 text-black border-teal-200' : 'bg-white/5 text-white border-white/10'}`}>
            <span className={`font-black ${compact ? 'text-lg' : 'text-xs'}`}>{THEME_INFO[id].icon}{compact ? '' : ` ${THEME_INFO[id].label}`}</span>
          </button>
        ))}
      </div>
      <p className="text-white/70 text-sm mb-1.5 mt-2">Turns each</p>
      <div className="grid grid-cols-3 gap-1.5 mb-1">
        {PARTY_ROUNDS.map((n) => (
          <button key={n} onClick={() => setRounds(n)} className={`py-2 rounded-xl border font-black text-sm ${rounds === n ? 'bg-teal-300 text-black border-teal-200' : 'bg-white/5 text-white border-white/10'}`}>{n}</button>
        ))}
      </div>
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
