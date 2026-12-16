/**
 * Quiz Battle with friends: an online quiz night for 2–8 players, on the
 * same 3D game-show stage as the levels (no bots).
 *
 * - Create a room → a 6-letter code + "Invite a friend" (chat link
 *   `/games/quiz?party=CODE` joins directly). The host picks a theme and
 *   5 / 10 / 15 questions and starts. Everyone gets the same question and
 *   15 seconds; the server runs the clock and reveals when everyone has
 *   answered or time is up (lib/quiz/partyApi.ts ↔ the server's
 *   /party/quiz). Phones poll every ~1 s. Choices stay hidden until the
 *   reveal. "Play again" (host) keeps the wins.
 * - Pass & play on one phone, random online 1 vs 1 and chat challenges
 *   still use the classic screen (`?friends=classic`).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Copy, Crown, Users, Volume2, VolumeX, Wifi, Smartphone, Play, UserPlus, LogOut } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { current, newFriendsGame, places, REVEAL_TIME, THEMES, themeById, type Ev, type State } from '../lib/quiz/engine';
import { CATS } from '../lib/quiz/cats';
import { loadBank, type LoadedBank } from '../lib/quiz/loadBank';
import { FRIEND_AVATARS, playEvents, sfx } from '../lib/quiz/ui';
import { myPartyName, party, type PartyRoom } from '../lib/quiz/partyApi';
import { QuizStage, hasWebGL, type ViewMode } from '../components/quiz/QuizStage';
import { QuestionCard } from '../components/quiz/QuestionCard';
import { GameInviteModal } from '../components/GameInviteModal';

const VIEW_KEY = 'quiz_view';
function initialMode(): ViewMode {
  try { const v = localStorage.getItem(VIEW_KEY); if (v === '2d') return '2d'; if (v === '3d') return hasWebGL() ? '3d' : '2d'; } catch { /* ignore */ }
  return hasWebGL() ? '3d' : '2d';
}
const avatarOf = (seat: number) => FRIEND_AVATARS[seat % FRIEND_AVATARS.length];

export default function QuizFriends() {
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
  if (partyCode && busy) return <div className="h-[100dvh] bg-[#0a0714] flex items-center justify-center text-white font-bold">Joining the room…</div>;

  return (
    <div className="h-[100dvh] bg-[#0a0714] flex flex-col overflow-hidden select-none">
      <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
        <button onClick={back} aria-label="Back" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
        <p className="text-white font-black text-lg">Quiz night with friends 🧠</p>
        <div className="w-10" />
      </div>
      <div className="flex-1 overflow-y-auto px-4 pb-24">
        <div className="max-w-md mx-auto flex flex-col gap-3">
          <button onClick={createRoom} disabled={busy} className="rounded-3xl bg-gradient-to-br from-fuchsia-500/25 to-violet-400/10 border border-fuchsia-300/30 p-4 flex items-center gap-3 text-left active:scale-[0.98] disabled:opacity-50">
            <Wifi className="w-8 h-8 text-fuchsia-300 shrink-0" />
            <span><span className="block text-white font-black">Online quiz night (2–8 players)</span><span className="block text-white/60 text-xs">Make a private room, invite from chat or share the code</span></span>
          </button>
          <div className="rounded-3xl bg-white/5 border border-white/10 p-4">
            <p className="text-white font-black text-sm mb-2">Got a room code?</p>
            <div className="flex gap-2">
              <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))} onKeyDown={(e) => e.key === 'Enter' && code.length === 6 && joinRoom(code)} placeholder="ABC123"
                className="flex-1 bg-black/30 border border-white/10 rounded-xl px-3 py-2.5 text-white font-black tracking-[0.3em] outline-none uppercase" />
              <button onClick={() => joinRoom(code)} disabled={code.length !== 6 || busy} className="px-4 rounded-xl bg-fuchsia-400 text-black font-black disabled:opacity-40">Join</button>
            </div>
          </div>
          <button onClick={() => setParams({ friends: 'classic' })} className="rounded-3xl bg-white/5 border border-white/10 p-4 flex items-center gap-3 text-left active:scale-[0.98]">
            <Smartphone className="w-7 h-7 text-white/70 shrink-0" />
            <span><span className="block text-white font-bold text-sm">Pass & play · random online 1 vs 1</span><span className="block text-white/50 text-xs">The classic Quiz Battle — one phone, or anyone who is waiting</span></span>
          </button>
          {err && <p className="text-red-300 text-sm text-center">{err}</p>}
          <button onClick={() => navigate('/games/quiz')} className="text-white/50 text-xs underline mt-2">Back to levels</button>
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
    ...base, ...g, cfg: base.cfg, seed: 0, events,
    players: g.players.map((p) => ({ ...p, pick: p.pick === -1 && p.locked ? 9 : p.pick, planPick: -1, planAt: 0 })),
  } as State;
}

function PartyGame({ initial, onExit }: { initial: PartyRoom; onExit: () => void }) {
  const [room, setRoom] = useState<PartyRoom>(initial);
  const roomRef = useRef(room); roomRef.current = room;
  const [bank, setBank] = useState<LoadedBank | null>(null);
  const stateRef = useRef<State>(initial.game ? fromServer(initial, []) : newFriendsGame(['You', 'Friend'], 1, [], 10));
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
  const [, force] = useState(0);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [err, setErr] = useState('');
  const [over, setOver] = useState(initial.game?.phase === 'over');
  const [themePick, setThemePick] = useState('mixed');
  const [roundsPick, setRoundsPick] = useState(10);
  const me = room.me;
  const meRef = useRef(me); meRef.current = me;
  const say = (text: string, tone = 'text-white') => setBanner({ text, tone, id: Date.now() + Math.random() });
  useEffect(() => { loadBank().then(setBank).catch(() => setErr("Couldn't load the questions.")); }, []);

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
      setOver(g.phase === 'over'); setRebuild((k) => k + 1);
      return;
    }
    const s = stateRef.current;
    const next = fromServer(r, s.events);
    // keep my own pick if the server hasn't seen it yet (answer in flight)
    if (s.phase === 'ask' && next.phase === 'ask' && s.qi === next.qi && s.players[meRef.current]?.pick >= 0 && next.players[meRef.current]?.pick === -1) next.players[meRef.current].pick = s.players[meRef.current].pick;
    Object.assign(s, next, { events: s.events });
    if (evs.length) s.events.push(...evs);
    if (g.phase === 'over') setTimeout(() => setOver(true), 1600);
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

  const pick = (i: number) => {
    const s = stateRef.current, p = s.players[meRef.current];
    if (!p || s.phase !== 'ask' || s.t < 0 || p.pick !== -1) return;
    p.pick = i; force((k) => k + 1); sfx.play('tap');
    void act(() => party.answer(roomRef.current.roomId, s.qi, i));
  };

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
    playEvents(evs.filter((e) => !(e.k === 'lock' && e.p === meRef.current)), meRef.current);
    for (const e of evs) {
      if (e.k === 'reveal') {
        const ok = e.right[meRef.current];
        say(ok ? `✅ Right! +${e.gained[meRef.current]}` : s.players[meRef.current]?.pick === -2 ? '⏰ Time up!' : '❌ Not quite', ok ? 'text-emerald-300' : 'text-red-300');
      } else if (e.k === 'streak' && e.p === meRef.current) say(`🔥 ${e.n} in a row!`, 'text-orange-300');
    }
    force((k) => (k + 1) % 1e6);
  };
  useEffect(() => { if (!over) return; const s = stateRef.current; const pl = places(s); if (pl[meRef.current] === 1) confetti({ particleCount: 150, spread: 100, origin: { y: 0.45 } }); }, [over]);
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 1700); return () => clearTimeout(t); }, [banner]);

  useEffect(() => {
    if (!(import.meta as any).env?.DEV) return;
    (window as any).__quizf = { state: () => stateRef.current, room: () => roomRef.current, pick };
    return () => { delete (window as any).__quizf; };
  });

  // ---- lobby
  if (room.status === 'lobby' || !room.game) {
    const active = room.players.filter((p) => !p.left);
    return (
      <div className="h-[100dvh] bg-[#0a0714] flex flex-col overflow-hidden select-none">
        <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
          <button onClick={leave} aria-label="Leave" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
          <p className="text-white font-black text-lg">Quiz night room</p>
          <div className="w-10" />
        </div>
        <div className="flex-1 overflow-y-auto px-4 pb-24">
          <div className="max-w-md mx-auto flex flex-col gap-3">
            <div className="rounded-3xl bg-gradient-to-br from-fuchsia-500/25 to-violet-400/10 border border-fuchsia-300/30 p-5 text-center">
              <p className="text-white/60 text-xs font-bold uppercase tracking-widest">Room code</p>
              <p className="text-white text-4xl font-black tracking-[0.25em] my-1">{room.code}</p>
              <div className="flex gap-2 justify-center mt-2">
                <button onClick={() => setInviteOpen(true)} className="px-4 py-2 rounded-xl bg-fuchsia-400 text-black font-black text-sm flex items-center gap-1.5"><UserPlus className="w-4 h-4" /> Invite friends</button>
                <button onClick={() => { void navigator.clipboard?.writeText(`${window.location.origin}/games/quiz?party=${room.code}`); say('🔗 Link copied', 'text-sky-200'); }} className="px-4 py-2 rounded-xl bg-white/10 text-white font-bold text-sm flex items-center gap-1.5"><Copy className="w-4 h-4" /> Copy link</button>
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
              <button onClick={() => act(() => party.start(room.roomId, themePick, roundsPick))} disabled={active.length < 2 || !bank} className="py-3.5 rounded-2xl font-black text-black bg-gradient-to-r from-fuchsia-300 to-violet-400 active:scale-95 disabled:opacity-40">
                {active.length < 2 ? 'Need at least 2 players' : 'START QUIZ'}
              </button>
            </HostOnly>
            {err && <p className="text-red-300 text-sm text-center">{err}</p>}
            {banner && <p className={`text-center text-sm font-bold ${banner.tone}`}>{banner.text}</p>}
            <button onClick={leave} className="text-white/50 text-xs underline flex items-center gap-1 justify-center"><LogOut className="w-3.5 h-3.5" /> Leave room</button>
          </div>
        </div>
        <GameInviteModal isOpen={inviteOpen} onClose={() => setInviteOpen(false)} gameId="quiz" gameLabel="Quiz Battle" gameEmoji="🧠"
          link={`/games/quiz?party=${room.code}`} message={`🧠 Join my quiz night! Room code ${room.code}`} />
      </div>
    );
  }

  // ---- game
  const s = stateRef.current;
  const g = room.game;
  const th = themeById(g.theme);
  const avatars = s.players.map((_, i) => avatarOf(i));
  const q = current(s);
  const qd = q && bank ? bank.byId.get(q.id) : undefined;
  const waiting = s.phase === 'ask' ? s.players.filter((p, i) => i !== me && !p.left && p.pick === -1).map((p) => p.name) : [];
  const ranked = s.players.map((p, i) => ({ ...p, i })).filter((p) => !p.left).sort((a, b) => b.score - a.score);
  const pl = places(s);

  return (
    <div className="h-[100dvh] bg-[#0a0714] flex flex-col overflow-hidden select-none">
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col pb-4">
        <div className="flex items-center justify-between px-3 pt-3 pb-2 shrink-0 gap-1">
          <button onClick={leave} aria-label="Leave quiz" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center shrink-0"><ChevronLeft className="w-5 h-5 text-white" /></button>
          <div className="text-center min-w-0 flex-1">
            <p className="text-white font-black text-lg truncate">🌐 Room {room.code}</p>
            <p className="text-fuchsia-300 text-[11px] font-bold truncate">{th.icon} {th.name} · question {Math.min(s.asked + (s.phase === 'ask' ? 1 : 0), g.rounds)} of {g.rounds}</p>
          </div>
          <div className="flex gap-1.5 shrink-0">
            <button onClick={() => { const m = !sfx.muted; sfx.setMuted(m); setMuted(m); }} aria-label={muted ? 'Sound on' : 'Sound off'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center">{muted ? <VolumeX className="w-4 h-4 text-white/60" /> : <Volume2 className="w-4 h-4 text-white" />}</button>
            <button onClick={() => switchMode(viewMode === '3d' ? '2d' : '3d')} disabled={viewMode === '2d' && !hasWebGL()} aria-label={viewMode === '3d' ? 'Switch to 2D' : 'Switch to 3D'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-[11px] font-black text-white disabled:opacity-30">{viewMode === '3d' ? '2D' : '3D'}</button>
          </div>
        </div>
        <div className="flex flex-col items-center px-3 shrink-0">
          <QuizStage stateRef={stateRef} clockRef={clock} pausedRef={pausedRef} mode={viewMode} onFail3d={() => switchMode('2d')} rebuild={rebuild}
            avatars={avatars} hue={th.hue} me={me} before={before} after={after}>
            <AnimatePresence>
              {banner && !over && (
                <motion.div key={banner.id} initial={{ opacity: 0, y: -12, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }}
                  className={`absolute left-1/2 top-2 -translate-x-1/2 px-4 py-1.5 rounded-2xl bg-black/70 text-[13px] font-black pointer-events-none border border-white/15 max-w-[94%] text-center ${banner.tone}`}>{banner.text}</motion.div>
              )}
            </AnimatePresence>
          </QuizStage>
          {qd && !over && s.phase !== 'over' && (
            <QuestionCard s={s} q={qd} me={me} avatars={avatars} catLabel={`${CATS[qd.cat].icon} ${CATS[qd.cat].name}`} onPick={pick} waitingFor={waiting} />
          )}
          {!bank && <p className="text-white/60 text-sm mt-4">Loading questions…</p>}
          {err && <p className="text-red-300 text-xs text-center mt-2">{err}</p>}
        </div>
      </div>
      <AnimatePresence>
        {over && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.85, y: 30 }} animate={{ scale: 1, y: 0 }} className="bg-gradient-to-b from-[#24123d] to-[#0a0714] border border-fuchsia-400/30 p-6 rounded-3xl max-w-xs w-full text-center">
              <div className="text-5xl mb-2">{pl[me] === 1 ? '🏆' : '🧠'}</div>
              <h3 className="text-2xl font-black text-white mb-3">{pl[me] === 1 ? 'You win! 🎉' : `${ranked[0]?.name ?? ''} wins! 🎉`}</h3>
              <div className="flex flex-col gap-1.5 mb-4">
                {ranked.map((p, k) => (
                  <div key={p.i} className={`flex items-center gap-2 rounded-xl px-3 py-1.5 ${p.i === me ? 'bg-fuchsia-500/20 border border-fuchsia-300/40' : 'bg-white/5'}`}>
                    <span className="text-white/60 font-black w-5 text-left">{k + 1}</span>
                    <span>{avatars[p.i]}</span>
                    <span className="text-white font-bold flex-1 truncate text-left">{p.name}{p.i === me ? ' (you)' : ''}</span>
                    <span className="text-white font-black">{p.score.toLocaleString('en-IN')}</span>
                    <span className="text-yellow-300 text-[11px] font-bold">🏆{g.wins[p.i] ?? 0}</span>
                  </div>
                ))}
              </div>
              <div className="flex flex-col gap-2">
                <HostOnly room={room} waiting={<p className="text-white/60 text-xs">Waiting for the host to start the next quiz…</p>}>
                  <ThemeRounds theme={themePick} setTheme={setThemePick} rounds={roundsPick} setRounds={setRoundsPick} compact />
                  <button onClick={() => act(() => party.start(room.roomId, themePick, roundsPick))} className="py-3 rounded-xl font-black text-black bg-gradient-to-r from-fuchsia-300 to-violet-400 flex items-center justify-center gap-2 w-full"><Play className="w-4 h-4" /> PLAY AGAIN</button>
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
          <button key={t.id} onClick={() => setTheme(t.id)} title={t.name} className={`py-2 px-2 rounded-xl border text-left ${theme === t.id ? 'bg-fuchsia-300 text-black border-fuchsia-200' : 'bg-white/5 text-white border-white/10'}`}>
            <span className={`font-black ${compact ? 'text-lg block text-center' : 'text-sm'}`}>{t.icon}{compact ? '' : ` ${t.name}`}</span>
          </button>
        ))}
      </div>
      <p className="text-white/70 text-sm mb-1.5">Questions</p>
      <div className="grid grid-cols-3 gap-1.5 mb-1">
        {[5, 10, 15].map((n) => (
          <button key={n} onClick={() => setRounds(n)} className={`py-2 rounded-xl border font-black text-sm ${rounds === n ? 'bg-fuchsia-300 text-black border-fuchsia-200' : 'bg-white/5 text-white border-white/10'}`}>{n}</button>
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
