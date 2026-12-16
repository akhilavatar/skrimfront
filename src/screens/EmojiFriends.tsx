/**
 * Emoji Guess with friends: an online room for 2–8 players, on the same 3D
 * puzzle studio as the levels (no rival bot).
 *
 * - Create a room → a 6-letter code + "Invite friends" (chat link
 *   `/games/emoji?party=CODE` joins directly). The host picks a theme and
 *   5 / 8 / 12 puzzles and starts. Everyone gets the same emoji clue and
 *   the same letter tiles; each phone spells with its own tiles and sends
 *   the finished word, which the server checks (lib/emoji/partyApi.ts ↔ the
 *   server's /party/emoji). First solver gets +50. The hint line shows up
 *   halfway through the timer. Phones poll every ~1 s. "Play again" (host)
 *   keeps the wins.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Copy, Crown, Users, Volume2, VolumeX, Wifi, Play, UserPlus, LogOut } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { current, newFriendsGame, REVEAL_TIME, THEMES, themeById, type Ev, type State } from '../lib/emoji/engine';
import { CATS } from '../lib/emoji/cats';
import { FRIEND_AVATARS, playEvents, sfx } from '../lib/emoji/ui';
import { myPartyName, party, PartyHttpError, type PartyRoom } from '../lib/emoji/partyApi';
import { EmojiStage, hasWebGL, type ViewMode } from '../components/emoji/EmojiStage';
import { TileBoard, type TileView } from '../components/emoji/TileBoard';
import { GameInviteModal } from '../components/GameInviteModal';

const VIEW_KEY = 'emoji_view';
const places = (s: State) => s.players.map((p) => 1 + s.players.filter((o) => o.score > p.score).length);
function initialMode(): ViewMode {
  try { const v = localStorage.getItem(VIEW_KEY); if (v === '2d') return '2d'; if (v === '3d') return hasWebGL() ? '3d' : '2d'; } catch { /* ignore */ }
  return hasWebGL() ? '3d' : '2d';
}
const avatarOf = (seat: number) => FRIEND_AVATARS[seat % FRIEND_AVATARS.length];

export default function EmojiFriends() {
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
  if (partyCode && busy) return <div className="h-[100dvh] bg-[#120a0c] flex items-center justify-center text-white font-bold">Joining the room…</div>;

  return (
    <div className="h-[100dvh] bg-[#120a0c] flex flex-col overflow-hidden select-none">
      <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
        <button onClick={back} aria-label="Back" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <p className="text-white font-black text-lg">Emoji night with friends 🤔</p>
        <div className="w-10" />
      </div>
      <div className="flex-1 overflow-y-auto px-4 pb-24">
        <div className="max-w-md mx-auto flex flex-col gap-3">
          <button onClick={createRoom} disabled={busy} className="rounded-3xl bg-gradient-to-br from-amber-500/25 to-pink-400/10 border border-amber-300/30 p-4 flex items-center gap-3 text-left active:scale-[0.98] disabled:opacity-50">
            <Wifi className="w-8 h-8 text-amber-300 shrink-0" />
            <span><span className="block text-white font-black">Online emoji race (2–8 players)</span><span className="block text-white/60 text-xs">Make a private room, invite from chat or share the code</span></span>
          </button>
          <div className="rounded-3xl bg-white/5 border border-white/10 p-4">
            <p className="text-white font-black text-sm mb-2">Got a room code?</p>
            <div className="flex gap-2">
              <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))} onKeyDown={(e) => e.key === 'Enter' && code.length === 6 && joinRoom(code)} placeholder="ABC123"
                className="flex-1 bg-black/30 border border-white/10 rounded-xl px-3 py-2.5 text-white font-black tracking-[0.3em] outline-none uppercase" />
              <button onClick={() => joinRoom(code)} disabled={code.length !== 6 || busy} className="px-4 rounded-xl bg-amber-400 text-black font-black disabled:opacity-40">Join</button>
            </div>
          </div>
          {err && <p className="text-red-300 text-sm text-center">{err}</p>}
          <button onClick={() => navigate('/games/emoji')} className="text-white/50 text-xs underline mt-2">Back to levels</button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the online game

/** Rebuild a playable local copy of the server's game. */
function fromServer(r: PartyRoom, events: Ev[]): State {
  const g = r.game!;
  const base = newFriendsGame(g.players.map((p) => p.name), 1, [], g.rounds, g.theme);
  return {
    ...base, ...g, cfg: base.cfg, seed: 0, events, order: [], slots: [], fixed: [], gone: [],
    players: g.players.map((p) => ({ ...p, planOk: false, planAt: 0 })),
  } as State;
}
const slotCount = (a: string) => a.replace(/ /g, '').length;
function freshView(s: State): TileView {
  const p = current(s);
  if (!p) return { order: [], slots: [], fixed: [], gone: [] };
  return { order: p.tiles.map((_, i) => i), slots: new Array(slotCount(p.a)).fill(-1), fixed: [], gone: [] };
}

function PartyGame({ initial, onExit }: { initial: PartyRoom; onExit: () => void }) {
  const [room, setRoom] = useState<PartyRoom>(initial);
  const roomRef = useRef(room); roomRef.current = room;
  const stateRef = useRef<State>(initial.game ? fromServer(initial, []) : newFriendsGame(['You', 'Friend'], 1, [], 8));
  const viewRef = useRef<TileView>(freshView(stateRef.current));
  const viewPi = useRef(stateRef.current.pi);
  const sending = useRef(false);
  const serverSeen = useRef(initial.evTotal);
  const gamesSeen = useRef(initial.game?.games ?? 0);
  const clock = useRef(0);
  const lastNow = useRef(0);
  const lastUi = useRef(0);
  const pausedRef = useRef(false);
  const [rebuild, setRebuild] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>(initialMode);
  const switchMode = useCallback((m: ViewMode) => { setViewMode(m); try { localStorage.setItem(VIEW_KEY, m); } catch { /* ignore */ } }, []);
  const [muted, setMuted] = useState(sfx.muted);
  const [banner, setBanner] = useState<null | { text: string; tone: string; id: number }>(null);
  const [wrongPulse, setWrongPulse] = useState(0);
  const [, force] = useState(0);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [err, setErr] = useState('');
  const [over, setOver] = useState(initial.game?.phase === 'over');
  const [themePick, setThemePick] = useState('mixed');
  const [roundsPick, setRoundsPick] = useState(8);
  const me = room.me;
  const meRef = useRef(me); meRef.current = me;
  const say = (text: string, tone = 'text-white') => setBanner({ text, tone, id: Date.now() + Math.random() });

  // ---- mirror the server's game
  const applyRoom = useCallback((r: PartyRoom) => {
    setRoom(r);
    const g = r.game;
    if (!g) return;
    const fresh = g.games !== gamesSeen.current || stateRef.current.players.length !== g.players.length;
    const n = r.evTotal - serverSeen.current;
    const evs = n > 0 ? r.events.slice(-Math.min(n, r.events.length)) : [];
    serverSeen.current = r.evTotal;
    if (fresh) {
      gamesSeen.current = g.games;
      stateRef.current = fromServer(r, []);
      viewRef.current = freshView(stateRef.current); viewPi.current = stateRef.current.pi;
      setOver(g.phase === 'over'); setRebuild((k) => k + 1);
      return;
    }
    const s = stateRef.current;
    Object.assign(s, fromServer(r, s.events), { events: s.events });
    if (s.pi !== viewPi.current) { viewRef.current = freshView(s); viewPi.current = s.pi; }
    if (evs.length) s.events.push(...evs);
    if (g.phase === 'over') setTimeout(() => { if (stateRef.current.phase === 'over') setOver(true); }, 1600);
  }, []);
  useEffect(() => { if (initial.game) applyRoom(initial); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      if (!alive || document.hidden) return;
      try { const r = await party.get(roomRef.current.roomId); if (alive) { applyRoom(r); setErr(''); } } catch (e) { if (alive) setErr((e as Error).message); }
    };
    const t = setInterval(poll, 1000);
    return () => { alive = false; clearInterval(t); };
  }, [applyRoom]);
  const act = async (fn: () => Promise<PartyRoom>) => { try { applyRoom(await fn()); } catch (e) { setErr((e as Error).message); } };
  const leaveNow = async () => { await party.leave(roomRef.current.roomId).catch(() => {}); onExit(); };
  // Low round 9 (GAM-B20): leaving a room with friends asks first.
  const leave = () => { if (!window.confirm('Leave this room? The game ends for you.')) return; void leaveNow(); };

  // ---- my tiles (kept on this phone; only the finished word goes to the server)
  const canPlay = () => { const s = stateRef.current, p = s.players[meRef.current]; return !!p && s.phase === 'ask' && s.t >= 0 && p.at < 0 && !sending.current; };
  const send = async () => {
    const s = stateRef.current, v = viewRef.current, p = current(s);
    if (!p) return;
    const word = v.slots.map((ti) => p.tiles[ti]).join('');
    sending.current = true;
    try { applyRoom(await party.guess(roomRef.current.roomId, s.pi, word)); setErr(''); }
    catch (e) {
      if (e instanceof PartyHttpError && e.status === 422) { setWrongPulse((k) => k + 1); sfx.play('mud'); say('❌ Not quite — try again', 'text-red-300'); try { navigator.vibrate?.([50, 30, 50]); } catch { /* ignore */ } }
      else setErr((e as Error).message);
    } finally { sending.current = false; force((k) => k + 1); }
  };
  const tapTile = (ti: number) => {
    if (!canPlay()) return;
    const v = viewRef.current;
    if (v.slots.includes(ti)) return;
    const k = v.slots.indexOf(-1); if (k < 0) return;
    v.slots[k] = ti; sfx.play('tap'); force((n) => n + 1);
    if (v.slots.every((x) => x >= 0)) void send();
  };
  const tapSlot = (k: number) => { if (!canPlay()) return; const v = viewRef.current; if (v.slots[k] >= 0) { v.slots[k] = -1; sfx.play('hop'); force((n) => n + 1); } };
  const shuffleMine = () => { const o = viewRef.current.order; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } force((n) => n + 1); };
  const clearMine = () => { const v = viewRef.current; v.slots = v.slots.map(() => -1); force((n) => n + 1); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      const s = stateRef.current, p = current(s); if (!p) return;
      if (e.key === 'Backspace') { e.preventDefault(); const v = viewRef.current; for (let k = v.slots.length - 1; k >= 0; k--) if (v.slots[k] >= 0) { tapSlot(k); break; } return; }
      if (e.key === ' ') { e.preventDefault(); shuffleMine(); return; }
      if (/^[a-z0-9]$/i.test(e.key)) { const ch = e.key.toUpperCase(), v = viewRef.current; const ti = v.order.find((i) => p.tiles[i] === ch && !v.slots.includes(i)); if (ti != null) { e.preventDefault(); tapTile(ti); } }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // the server runs the clock; between polls the timer just counts down here
  const before = (now: number) => {
    const dt = Math.min(0.1, Math.max(0, now - lastNow.current)); lastNow.current = now;
    const s = stateRef.current;
    if (s.phase === 'ask') s.t = Math.min(s.limit, s.t + dt);
    else if (s.phase === 'reveal') s.rt = Math.min(REVEAL_TIME, s.rt + dt);
    if (now - lastUi.current > 0.1) { lastUi.current = now; force((k) => (k + 1) % 1e6); }
  };
  const after = (_now: number, evs: Ev[]) => {
    const s = stateRef.current;
    playEvents(evs, meRef.current);
    for (const e of evs) {
      if (e.k === 'solved') {
        if (e.p === meRef.current) say(`✅ Solved! +${e.gained}${e.first ? ' · first!' : ''}`, 'text-emerald-300');
        else say(`${e.first ? '⚡' : '✅'} ${s.players[e.p]?.name ?? 'Someone'} solved it${e.first ? ' first!' : ''}`, 'text-pink-200');
      } else if (e.k === 'reveal' && !e.solved[meRef.current]) say('⏰ Time up!', 'text-red-300');
    }
    force((k) => (k + 1) % 1e6);
  };
  useEffect(() => { if (!over) return; const s = stateRef.current; const pl = places(s); if (pl[meRef.current] === 1) confetti({ particleCount: 150, spread: 100, origin: { y: 0.45 } }); }, [over]);
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 1700); return () => clearTimeout(t); }, [banner]);

  useEffect(() => {
    if (!(import.meta as any).env?.DEV) return;
    (window as any).__emojif = { state: () => stateRef.current, room: () => roomRef.current, view: () => viewRef.current, tap: tapTile };
    return () => { delete (window as any).__emojif; };
  });

  // ---- lobby
  if (room.status === 'lobby' || !room.game) {
    const active = room.players.filter((p) => !p.left);
    return (
      <div className="h-[100dvh] bg-[#120a0c] flex flex-col overflow-hidden select-none">
        <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
          <button onClick={leave} aria-label="Leave" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
          <p className="text-white font-black text-lg">Emoji room</p>
          <div className="w-10" />
        </div>
        <div className="flex-1 overflow-y-auto px-4 pb-24">
          <div className="max-w-md mx-auto flex flex-col gap-3">
            <div className="rounded-3xl bg-gradient-to-br from-amber-500/25 to-pink-400/10 border border-amber-300/30 p-5 text-center">
              <p className="text-white/60 text-xs font-bold uppercase tracking-widest">Room code</p>
              <p className="text-white text-4xl font-black tracking-[0.25em] my-1">{room.code}</p>
              <div className="flex gap-2 justify-center mt-2">
                <button onClick={() => setInviteOpen(true)} className="px-4 py-2 rounded-xl bg-amber-400 text-black font-black text-sm flex items-center gap-1.5"><UserPlus className="w-4 h-4" /> Invite friends</button>
                <button onClick={() => { void navigator.clipboard?.writeText(`${window.location.origin}/games/emoji?party=${room.code}`); say('🔗 Link copied', 'text-sky-200'); }} className="px-4 py-2 rounded-xl bg-white/10 text-white font-bold text-sm flex items-center gap-1.5"><Copy className="w-4 h-4" /> Copy link</button>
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
              <button onClick={() => act(() => party.start(room.roomId, themePick, roundsPick))} disabled={active.length < 2} className="py-3.5 rounded-2xl font-black text-black bg-gradient-to-r from-amber-300 to-pink-400 active:scale-95 disabled:opacity-40">
                {active.length < 2 ? 'Need at least 2 players' : 'START'}
              </button>
            </HostOnly>
            {err && <p className="text-red-300 text-sm text-center">{err}</p>}
            {banner && <p className={`text-center text-sm font-bold ${banner.tone}`}>{banner.text}</p>}
            <button onClick={leave} className="text-white/50 text-xs underline flex items-center gap-1 justify-center"><LogOut className="w-3.5 h-3.5" /> Leave room</button>
          </div>
        </div>
        <GameInviteModal isOpen={inviteOpen} onClose={() => setInviteOpen(false)} gameId="emoji_guess" gameLabel="Emoji Guess" gameEmoji="🤔"
          link={`/games/emoji?party=${room.code}`} message={`🤔 Join my Emoji Guess room! Code ${room.code}`} />
      </div>
    );
  }

  // ---- game
  const s = stateRef.current;
  const g = room.game;
  const th = themeById(g.theme);
  const avatars = s.players.map((_, i) => avatarOf(i));
  const q = current(s);
  const mine = s.players[me];
  const ranked = s.players.map((p, i) => ({ ...p, i })).filter((p) => !p.left).sort((a, b) => b.score - a.score);
  const pl = places(s);

  return (
    <div className="h-[100dvh] bg-[#120a0c] flex flex-col overflow-hidden select-none">
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col pb-4">
        <div className="flex items-center justify-between px-3 pt-3 pb-2 shrink-0 gap-1">
          <button onClick={leave} aria-label="Leave game" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center shrink-0"><ChevronLeft className="w-5 h-5 text-white" /></button>
          <div className="text-center min-w-0 flex-1">
            <p className="text-white font-black text-lg truncate">🌐 Room {room.code}</p>
            <p className="text-amber-300 text-[11px] font-bold truncate">{th.icon} {th.name} · puzzle {Math.min(s.pi + 1, g.rounds)} of {g.rounds}</p>
          </div>
          <div className="flex gap-1.5 shrink-0">
            <button onClick={() => { const m = !sfx.muted; sfx.setMuted(m); setMuted(m); }} aria-label={muted ? 'Sound on' : 'Sound off'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center">{muted ? <VolumeX className="w-4 h-4 text-white/60" /> : <Volume2 className="w-4 h-4 text-white" />}</button>
            <button onClick={() => switchMode(viewMode === '3d' ? '2d' : '3d')} disabled={viewMode === '2d' && !hasWebGL()} aria-label={viewMode === '3d' ? 'Switch to 2D' : 'Switch to 3D'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-[11px] font-black text-white disabled:opacity-30">{viewMode === '3d' ? '2D' : '3D'}</button>
          </div>
        </div>
        <div className="flex flex-col items-center px-3 shrink-0">
          <EmojiStage stateRef={stateRef} clockRef={clock} pausedRef={pausedRef} mode={viewMode} onFail3d={() => switchMode('2d')} rebuild={rebuild}
            avatars={avatars} hue={th.hue} me={me} before={before} after={after}>
            <AnimatePresence>
              {banner && !over && (
                <motion.div key={banner.id} initial={{ opacity: 0, y: -12, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }}
                  className={`absolute left-1/2 top-2 -translate-x-1/2 px-4 py-1.5 rounded-2xl bg-black/70 text-[13px] font-black pointer-events-none border border-white/15 max-w-[94%] text-center ${banner.tone}`}>{banner.text}</motion.div>
              )}
            </AnimatePresence>
          </EmojiStage>
          {q && !over && s.phase !== 'over' && (
            <TileBoard s={s} view={viewRef.current} catLabel={`${CATS[q.cat]?.icon ?? '🧩'} ${CATS[q.cat]?.name ?? ''}`} hint={q.h || null} wrongPulse={wrongPulse}
              done={!!mine && mine.at >= 0} onTile={tapTile} onSlot={tapSlot} onShuffle={shuffleMine} onClear={clearMine} />
          )}
          {err && <p className="text-red-300 text-xs text-center mt-2">{err}</p>}
        </div>
      </div>
      <AnimatePresence>
        {over && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.85, y: 30 }} animate={{ scale: 1, y: 0 }} className="bg-gradient-to-b from-[#3a1a24] to-[#120a0c] border border-amber-400/30 p-6 rounded-3xl max-w-xs w-full text-center">
              <div className="text-5xl mb-2">{pl[me] === 1 ? '🏆' : '🤔'}</div>
              <h3 className="text-2xl font-black text-white mb-3">{pl[me] === 1 ? 'You win! 🎉' : `${ranked[0]?.name ?? ''} wins! 🎉`}</h3>
              <div className="flex flex-col gap-1.5 mb-4">
                {ranked.map((p, k) => (
                  <div key={p.i} className={`flex items-center gap-2 rounded-xl px-3 py-1.5 ${p.i === me ? 'bg-amber-500/20 border border-amber-300/40' : 'bg-white/5'}`}>
                    <span className="text-white/60 font-black w-5 text-left">{k + 1}</span>
                    <span>{avatars[p.i]}</span>
                    <span className="text-white font-bold flex-1 truncate text-left">{p.name}{p.i === me ? ' (you)' : ''}</span>
                    <span className="text-white font-black">{p.score.toLocaleString('en-IN')}</span>
                    <span className="text-yellow-300 text-[11px] font-bold">🏆{g.wins[p.i] ?? 0}</span>
                  </div>
                ))}
              </div>
              <div className="flex flex-col gap-2">
                <HostOnly room={room} waiting={<p className="text-white/60 text-xs">Waiting for the host to start the next game…</p>}>
                  <ThemeRounds theme={themePick} setTheme={setThemePick} rounds={roundsPick} setRounds={setRoundsPick} compact />
                  <button onClick={() => act(() => party.start(room.roomId, themePick, roundsPick))} className="py-3 rounded-xl font-black text-black bg-gradient-to-r from-amber-300 to-pink-400 flex items-center justify-center gap-2 w-full"><Play className="w-4 h-4" /> PLAY AGAIN</button>
                </HostOnly>
                <button onClick={leave} className="py-2.5 rounded-xl bg-white/5 border border-white/10 text-white/70 text-sm font-bold">Leave room</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ThemeRounds({ theme, setTheme, rounds, setRounds, compact }: { theme: string; setTheme: (t: string) => void; rounds: number; setRounds: (n: number) => void; compact?: boolean }) {
  return (
    <div className="text-left">
      <p className="text-white/70 text-sm mb-1.5">Theme</p>
      <div className={`grid ${compact ? 'grid-cols-5' : 'grid-cols-2'} gap-1.5 mb-3`}>
        {THEMES.map((t) => (
          <button key={t.id} onClick={() => setTheme(t.id)} title={t.name} className={`py-2 px-2 rounded-xl border text-left ${theme === t.id ? 'bg-amber-300 text-black border-amber-200' : 'bg-white/5 text-white border-white/10'}`}>
            <span className={`font-black ${compact ? 'text-lg block text-center' : 'text-sm'}`}>{t.icon}{compact ? '' : ` ${t.name}`}</span>
          </button>
        ))}
      </div>
      <p className="text-white/70 text-sm mb-1.5">Puzzles</p>
      <div className="grid grid-cols-3 gap-1.5 mb-1">
        {[5, 8, 12].map((n) => (
          <button key={n} onClick={() => setRounds(n)} className={`py-2 rounded-xl border font-black text-sm ${rounds === n ? 'bg-amber-300 text-black border-amber-200' : 'bg-white/5 text-white border-white/10'}`}>{n}</button>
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
