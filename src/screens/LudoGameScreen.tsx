/**
 * Ludo, level-based (10,000 missions against bots).
 *
 * - Level map: continue, a saved half-played level, pages of 100, go-to,
 *   stars, and "Play with friends" (LudoFriends.tsx: same phone 2–4 or an
 *   online party room 2–4).
 * - The game: real Ludo (lib/ludo/engine.ts). Roll, then tap the token to
 *   move (on the board or the token buttons); each movable token glows and
 *   its landing square is marked; a single choice moves by itself. Bots have
 *   names, roll their die in their own corner in their colour, and every
 *   roll is announced. Goals: race, capture N tokens, or rush home in N rolls.
 * - Sounds (🔊), ⏩ fast bots (on by default), one-time "New!" cards
 *   (capture/rush missions, three bots, ⚡ boosts, blockades, only-6 start).
 * - Restart replays the same dice; a new attempt gets new dice after the
 *   level ends. A half-played level is saved on the server + this phone.
 * - "Challenge a friend" after a win sends a chat link: they play the same
 *   level to beat your rolls; nothing is saved.
 * - Board: components/ludo/LudoBoard.tsx (3D or 2D, same animation).
 * - Keys: Space/Enter roll, 1–4 move that token, P/Esc pause, R restart,
 *   F fast bots, M sound. One score session per attempt.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, RotateCcw, Trophy, RefreshCw, Lock, Star, Pause, Play, Users, Volume2, VolumeX, Swords } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import LudoFriends from './LudoFriends';
import { botTurn, GOAL_TEXT, legalMoves, levelConfig, MAX_LEVEL, move, newGame, roll, scoreOf, starsFor, type LevelConfig, type State } from '../lib/ludo/engine';
import { Animator, type FxNow } from '../lib/ludo/anim';
import { humanMove } from '../lib/ludo/autoPlayer';
import type { DiceView } from '../lib/ludo/render3d';
import { nearestToken, type Highlight } from '../lib/ludo/draw';
import { botName, featuresOf, themeFor, TOKEN } from '../lib/ludo/theme';
import { attemptOf, diceTint, fastPref, landingOf, markSeen, moveTags, nextAttempt, onlyChoice, playFx, seenFeatures, setFastPref, sfx } from '../lib/ludo/ui';
import { cachedProgress, loadProgress, saveLevel, ludoSave, starsOf, type Progress, type SavedState } from '../lib/ludo/progress';
import { myPartyName } from '../lib/ludo/partyApi';
import type { LevelSave } from '../lib/levelSave';
import { LudoBoard, hasWebGL, type ViewMode } from '../components/ludo/LudoBoard';
import { DiceTray } from '../components/snl/DiceTray';
import { GameInviteModal } from '../components/GameInviteModal';
import { useGameNav } from '../lib/gameNav';
import { ViewWalletLink } from '../components/games/ViewWalletLink';
import { LevelRewardNote } from '../components/games/LevelRewardNote';
import { currentLevelProps, useScrollToCurrentLevel, useQuickStart } from '../lib/games/round11';

const PAGE = 100;
const VIEW_KEY = 'ludo_view';
function initialMode(): ViewMode {
  try { const v = localStorage.getItem(VIEW_KEY); if (v === '2d') return '2d'; if (v === '3d') return hasWebGL() ? '3d' : '2d'; } catch { /* ignore */ }
  return hasWebGL() ? '3d' : '2d';
}
const GOAL_INFO: Record<LevelConfig['goal'], { icon: string; name: string }> = {
  race: { icon: '🏁', name: 'Race home' },
  capture: { icon: '💥', name: 'Capture mission' },
  rush: { icon: '⏱️', name: 'Rush mission' },
};

// ---------------------------------------------------------------- level map

function LevelMap({ progress, saved, onPlay, onFriends }: { progress: Progress; saved: LevelSave<SavedState> | null; onPlay: (level: number) => void; onFriends: () => void }) {
  useScrollToCurrentLevel(); // Improvements round 11 (GAM-I02)
  const next = Math.min(MAX_LEVEL, progress.highestLevel + 1);
  const [page, setPage] = useState(Math.floor((next - 1) / PAGE));
  useEffect(() => { setPage(Math.floor((next - 1) / PAGE)); }, [next]);
  const [jump, setJump] = useState('');
  // Players never see a total: the map only goes as far as the page with their next level.
  const pages = Math.floor((next - 1) / PAGE) + 1;
  const first = page * PAGE + 1;
  const [jumpMsg, setJumpMsg] = useState<string | null>(null);
  const go = () => {
    const n = Math.floor(Number(jump));
    if (!n || n < 1) return;
    // Low round 9 (GAM-B18): a locked level says so instead of quietly opening another one.
    if (n > next) { setPage(Math.floor((next - 1) / PAGE)); setJumpMsg(`Level ${n.toLocaleString('en-IN')} is locked. Play level ${next.toLocaleString('en-IN')} to keep going.`); return; }
    setJumpMsg(null);
    const lvl = n;
    setPage(Math.floor((lvl - 1) / PAGE)); setJump(''); onPlay(lvl);
  };
  const th = themeFor(next), c = levelConfig(next), gi = GOAL_INFO[c.goal];
  const canResume = saved && saved.level <= next;
  const savedHome = saved?.state.players?.[0]?.home ?? 0;
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--bottom-nav-h)+3rem)] w-full">
      <div className="max-w-xl mx-auto w-full">
        {canResume && (
          <button onClick={() => onPlay(saved!.level)} className="w-full mb-3 rounded-2xl bg-gradient-to-r from-emerald-500/25 to-lime-400/10 border border-emerald-300/40 p-3 flex items-center gap-3 text-left active:scale-[0.98]">
            <span className="text-2xl">▶️</span>
            <span className="flex-1 min-w-0">
              <span className="block text-white font-black text-sm">Continue Level {saved!.level.toLocaleString('en-IN')}</span>
              <span className="block text-white/60 text-xs">Your saved game — {savedHome} {savedHome === 1 ? 'token' : 'tokens'} home</span>
            </span>
            <ChevronRight className="w-4 h-4 text-white/60" />
          </button>
        )}
        <div className="rounded-3xl bg-gradient-to-br from-red-600/30 via-yellow-400/10 to-blue-500/20 border border-white/10 p-4 mb-3 flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-white/60 text-xs font-bold uppercase tracking-widest">{progress.highestLevel >= MAX_LEVEL ? 'All levels done!' : 'Next up'}</p>
            <p className="text-white text-2xl font-black">Level {next.toLocaleString('en-IN')}</p>
            <p className="text-white/60 text-xs font-bold truncate">{gi.icon} {gi.name} · {th.icon} {th.name}</p>
            <p className="text-yellow-300 text-xs font-bold flex items-center gap-1 mt-0.5"><Star className="w-3 h-3 fill-yellow-300" /> {progress.totalStars.toLocaleString('en-IN')} {progress.totalStars === 1 ? 'star' : 'stars'} · {progress.highestLevel.toLocaleString('en-IN')} {progress.highestLevel === 1 ? 'level' : 'levels'} cleared</p>
          </div>
          <button onClick={() => onPlay(next)} className="btn-primary px-6">Play</button>
        </div>
        <button onClick={onFriends} className="w-full mb-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-white font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98]">
          <Users className="w-4 h-4" /> Play with friends — same phone or online (2–4)
        </button>
        <div className="flex items-center gap-2 mb-3">
          <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} aria-label="Previous levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center disabled:opacity-30"><ChevronLeft className="w-4 h-4 text-white" /></button>
          <p className="flex-1 text-center text-white font-black text-sm">Levels {first.toLocaleString('en-IN')}–{Math.min(first + PAGE - 1, MAX_LEVEL).toLocaleString('en-IN')}</p>
          <button onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page >= pages - 1} aria-label="Next levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center disabled:opacity-30"><ChevronRight className="w-4 h-4 text-white" /></button>
        </div>
        <div className="flex gap-2 mb-3">
          <input value={jump} onChange={(e) => setJump(e.target.value.replace(/\D/g, '').slice(0, 5))} onKeyDown={(e) => e.key === 'Enter' && go()} inputMode="numeric" placeholder="Go to level…"
            className="flex-1 min-h-11 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white outline-none" aria-label="Level number" />
          <button onClick={go} aria-label="Go to this level" className="px-4 min-h-11 min-w-11 rounded-xl bg-white/10 text-white text-sm font-bold">Go</button>
        </div>
        {jumpMsg && <p role="status" className="text-amber-200 text-xs -mt-1 mb-3">{jumpMsg}</p>}
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: Math.min(PAGE, MAX_LEVEL - first + 1) }, (_, i) => first + i).map((lvl) => {
            const locked = lvl > next, st = starsOf(progress, lvl);
            const mark = lvl % 50 === 0 ? '👑' : lvl % 10 === 0 ? '🔥' : '';
            return (
              <button key={lvl} {...currentLevelProps(lvl === next)} disabled={locked} onClick={() => onPlay(lvl)} aria-label={`Level ${lvl}${locked ? ', locked' : st ? `, ${st} of 3 stars` : lvl === next ? ', play next' : ''}`}
                className={`aspect-square rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition active:scale-95
                  ${locked ? 'bg-white/[0.02] border-white/5 text-white/20' : lvl === next ? 'bg-amber-500/15 border-amber-300 text-white' : 'bg-white/5 border-white/10 text-white'}`}>
                {locked ? <Lock className="w-3.5 h-3.5" /> : <span className="text-sm font-black leading-none">{mark}{lvl}</span>}
                {!locked && <span className="text-[10px] leading-none text-yellow-300">{st ? '★'.repeat(st) + '☆'.repeat(3 - st) : saved?.level === lvl ? 'saved' : lvl === next ? 'play' : ''}</span>}
              </button>
            );
          })}
        </div>
        <p className="text-center text-white/60 text-xs mt-4">🔥 every 10th level is tough · 👑 every 50th is extra tough · a new mission every level</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- screen

export default function LudoGameScreen() {
  const [params, setParams] = useSearchParams();
  const nav = useGameNav(); // back buttons: one step, never out of SkrimChat (lib/gameNav.ts)
  const [progress, setProgress] = useState<Progress>(cachedProgress);
  const [saved, setSaved] = useState<LevelSave<SavedState> | null>(() => ludoSave.local());
  const playing = Number(params.get('level')) || 0;
  const challengeLevel = Math.min(MAX_LEVEL, Math.max(0, Math.floor(Number(params.get('challenge')) || 0)));
  const challenge = challengeLevel ? { by: (params.get('by') || 'Your friend').slice(0, 24), rolls: Math.max(1, Math.floor(Number(params.get('rolls')) || 999)) } : null;
  useEffect(() => { loadProgress().then(setProgress); ludoSave.load().then(setSaved); }, [playing]);
  if (params.get('friends') || params.get('party')) return <LudoFriends />;
  const play = (lvl: number) => nav.openLevel({ level: String(lvl) });
  const toMap = () => nav.toMap();
  const lvl = challenge ? challengeLevel : playing;
  return (
    <div className="h-[100dvh] bg-[#100a07] flex flex-col overflow-hidden select-none">
      {lvl ? (
        <Game key={`${lvl}-${challenge ? 'c' : 'l'}`} level={lvl} challenge={challenge} progress={progress} saved={!challenge && saved?.level === lvl ? saved : null} onProgress={setProgress} onMap={toMap} onNext={() => play(Math.min(MAX_LEVEL, playing + 1))} />
      ) : (
        <>
          <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
            <button onClick={nav.exit} aria-label="Back" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <p className="text-white font-black text-lg">Ludo 🎲</p>
            <div className="w-10" />
          </div>
          <LevelMap progress={progress} saved={saved} onPlay={play} onFriends={() => nav.openView({ friends: '1' })} />
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the game

interface Hud { phase: State['phase']; cur: number; home: number[]; caps: number; turns: number; busy: boolean; rolling: boolean; dice: number }
const sameHud = (a: Hud, b: Hud) => a.phase === b.phase && a.cur === b.cur && a.turns === b.turns && a.caps === b.caps && a.busy === b.busy && a.rolling === b.rolling && a.dice === b.dice && String(a.home) === String(b.home);
interface Show { val: number; t0: number; who: number; moved: boolean }
const ROLL_TIME = 0.75;

function restore(level: number, sv: SavedState): State { return { ...(sv as unknown as State), cfg: levelConfig(level), events: [] }; }
function snapshot(s: State): SavedState { const { cfg: _c, events: _e, ...rest } = s; void _c; void _e; return JSON.parse(JSON.stringify(rest)) as SavedState; }

function Game({ level, challenge, progress, saved, onProgress, onMap, onNext }: {
  level: number; challenge: { by: string; rolls: number } | null; progress: Progress; saved: LevelSave<SavedState> | null; onProgress: (p: Progress) => void; onMap: () => void; onNext: () => void;
}) {
  const unlocked = !!challenge || level <= Math.min(MAX_LEVEL, progress.highestLevel + 1);
  const theme = useMemo(() => themeFor(level), [level]);
  const resumedRef = useRef(!!saved);
  const attemptRef = useRef(challenge ? Math.floor(Math.random() * 1e6) : attemptOf(level));
  const stateRef = useRef<State>(saved ? restore(level, saved.state) : newGame(level, attemptRef.current));
  const cfg = stateRef.current.cfg;
  const names = useMemo(() => ['You', ...Array.from({ length: cfg.bots }, (_, i) => botName(level, i))], [cfg.bots, level]);
  const animRef = useRef<Animator>(new Animator(stateRef.current));
  const clock = useRef(0);
  const evSeen = useRef(0);
  const show = useRef<Show | null>(null);
  const holdUntil = useRef(0);
  const lastBot = useRef<{ who: number; val: number } | null>(null);
  const waitUntil = useRef(0);
  const prevTurn = useRef<string>('');
  const scoreSave = useGameScoreSession('ludo');
  const scoreSaveRef = useRef(scoreSave); scoreSaveRef.current = scoreSave;
  const [mode, setMode] = useState<ViewMode>(initialMode);
  const [rebuild, setRebuild] = useState(0);
  const switchMode = useCallback((m: ViewMode) => { setMode(m); try { localStorage.setItem(VIEW_KEY, m); } catch { /* ignore */ } }, []);
  const startedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const pausedRef = useRef(false);
  const [paused, setPaused] = useState(false);
  const [fast, setFast] = useState(fastPref);
  const fastRef = useRef(fast); fastRef.current = fast;
  const [muted, setMuted] = useState(sfx.muted);
  const finishedRef = useRef(false);
  const autoRef = useRef(false);
  const autoRand = useRef(Math.random);
  const [banner, setBanner] = useState<null | { text: string; tone: string; id: number }>(null);
  const [turnMsg, setTurnMsg] = useState('');
  const [result, setResult] = useState<null | { won: boolean; stars: number; score: number }>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const newFeatures = useMemo(() => { const seen = seenFeatures(); return featuresOf(cfg).filter((f) => !seen.has(f.key)); }, [cfg]);
  const hudOf = (s: State): Hud => ({ phase: s.phase, cur: s.cur, home: s.players.map((p) => p.home), caps: s.players[0].captures, turns: s.yourTurns, busy: animRef.current.busy || clock.current < holdUntil.current, rolling: !!show.current && clock.current - show.current.t0 < ROLL_TIME, dice: s.dice });
  const [hud, setHud] = useState<Hud>(() => hudOf(stateRef.current));
  const hudRef = useRef(hud);
  const gi = GOAL_INFO[cfg.goal];
  const say = (text: string, tone = 'text-white') => setBanner({ text, tone, id: Date.now() + Math.random() });

  const setPause = useCallback((p: boolean) => {
    const s = stateRef.current;
    if (p && (!startedRef.current || s.phase === 'won' || s.phase === 'lost')) return;
    pausedRef.current = p; setPaused(p);
    if (p && startedRef.current && !finishedRef.current && !challenge && s.phase !== 'choose') ludoSave.save(level, snapshot(s), true);
  }, [level, challenge]);
  const begin = useCallback(() => {
    if (startedRef.current) return;
    startedRef.current = true; setStarted(true);
    markSeen(featuresOf(stateRef.current.cfg).map((f) => f.key));
    if (!challenge) scoreSaveRef.current.beginSession();
    sfx.play('tap');
    if (resumedRef.current) say('▶️ Continuing your saved game', 'text-emerald-300');
  }, [challenge]);
  useQuickStart(begin); // Improvements round 11 (GAM-I01)
  const restart = useCallback(() => {
    if (!challenge) ludoSave.clear();
    resumedRef.current = false;
    stateRef.current = newGame(level, attemptRef.current);
    animRef.current = new Animator(stateRef.current);
    evSeen.current = 0; show.current = null; holdUntil.current = 0; lastBot.current = null; waitUntil.current = 0; prevTurn.current = '';
    setRebuild((n) => n + 1);
    finishedRef.current = false;
    pausedRef.current = false; setPaused(false);
    startedRef.current = false; setStarted(false);
    setResult(null); setBanner(null); setTurnMsg('');
    const h = hudOf(stateRef.current); hudRef.current = h; setHud(h);
    begin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, begin, challenge]);
  const finish = useCallback((s: State) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const won = s.phase === 'won', stars = starsFor(s), score = scoreOf(s);
    if (!challenge) {
      ludoSave.clear();
      nextAttempt(level); attemptRef.current = attemptOf(level);
      if (score > 0) void scoreSaveRef.current.submitFinalScore(score, { level, won });
      if (won) void saveLevel(level, stars as 1 | 2 | 3, score).then(onProgress);
    }
    if (won) setTimeout(() => confetti({ particleCount: 160, spread: 90, origin: { y: 0.5 } }), 300);
    try { navigator.vibrate?.(won ? [20, 40, 20] : 140); } catch { /* ignore */ }
    setTimeout(() => setResult({ won, stars, score }), 1300);
  }, [level, onProgress, challenge]);
  const finishRef = useRef(finish); finishRef.current = finish;

  // ---- your moves
  const doRoll = useCallback(() => {
    const s = stateRef.current;
    if (!startedRef.current) { begin(); return; }
    if (pausedRef.current || finishedRef.current || s.phase !== 'roll' || animRef.current.busy || clock.current < holdUntil.current) return;
    roll(s);
    show.current = { val: s.lastDice, t0: clock.current, who: 0, moved: false };
    holdUntil.current = clock.current + ROLL_TIME;
    sfx.play('dice');
    try { navigator.vibrate?.(12); } catch { /* ignore */ }
  }, [begin]);
  const doMove = useCallback((t: number) => {
    const s = stateRef.current;
    if (pausedRef.current || s.phase !== 'choose' || s.cur !== 0) return;
    if (show.current && clock.current - show.current.t0 < ROLL_TIME) return;
    if (!legalMoves(s, 0, s.dice).includes(t)) return;
    move(s, t);
    if (show.current) show.current.moved = true;
    sfx.play('tap');
  }, []);
  const toggleFast = () => { setFast((f) => { setFastPref(!f); return !f; }); };
  const toggleMute = () => { const m = !sfx.muted; sfx.setMuted(m); setMuted(m); };

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    const k = e.key;
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (k === 'p' || k === 'P' || k === 'Escape') { e.preventDefault(); setPause(!pausedRef.current); return; }
    if (k === 'r' || k === 'R') { e.preventDefault(); restart(); return; }
    if (k === 'f' || k === 'F') { e.preventDefault(); toggleFast(); return; }
    if (k === 'm' || k === 'M') { e.preventDefault(); toggleMute(); return; }
    if (result) { if (k === 'Enter' || k === ' ') { e.preventDefault(); if (result.won && level < MAX_LEVEL && !challenge) onNext(); else restart(); } return; }
    if (pausedRef.current) { if (k === ' ' || k === 'Enter') { e.preventDefault(); setPause(false); } return; }
    if (k === ' ' || k === 'Enter') { e.preventDefault(); doRoll(); return; }
    if (/^[1-4]$/.test(k)) { e.preventDefault(); doMove(Number(k) - 1); }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyRef.current(e);
    const onHide = () => { if (document.hidden) setPause(true); };
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('blur', onHide);
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('blur', onHide); };
  }, [setPause]);
  useEffect(() => () => {
    const s = stateRef.current;
    if (!challenge && startedRef.current && !finishedRef.current && s.phase !== 'won' && s.phase !== 'lost' && s.phase !== 'choose') ludoSave.save(level, snapshot(s), true);
  }, [level, challenge]);

  // ---- per-frame game logic (before the animation advances)
  const before = (now: number) => {
    const s = stateRef.current, anim = animRef.current;
    if (!startedRef.current) return;
    const idle = !anim.busy && now >= holdUntil.current;
    // turn announcements (once per change of turn, when nothing is moving)
    if (idle && (s.phase === 'roll' || s.phase === 'bot')) {
      const key = `${s.cur}-${s.round}-${s.yourTurns}-${s.sixes}-${s.events.length}`;
      if (key !== prevTurn.current) {
        const firstTurn = prevTurn.current === '';
        prevTurn.current = key;
        const lb = lastBot.current; lastBot.current = null;
        if (s.phase === 'bot') {
          setTurnMsg(`🤖 ${names[s.cur]}'s turn (${TOKEN[s.players[s.cur].color].name})`);
          waitUntil.current = Math.max(waitUntil.current, now + (lb ? 0.9 : 0.7));
        } else {
          setTurnMsg(s.sixes ? '🎲 Roll again!' : '🎲 Your turn — roll!');
          if (!firstTurn) sfx.play('turn');
        }
      }
    }
    // your roll: a single choice moves by itself; autoplay picks like a person
    if (s.phase === 'choose' && s.cur === 0 && show.current && !show.current.moved && now - show.current.t0 >= ROLL_TIME + 0.05) {
      const only = onlyChoice(s, 0);
      if (only !== null) { move(s, only); show.current.moved = true; }
      else if (autoRef.current) { move(s, humanMove(s, autoRand.current)!); show.current.moved = true; }
      else setTurnMsg('👆 Tap the token you want to move');
    }
    // a bot's turn: wait, roll (its die tumbles in its corner), then move
    if (s.phase === 'bot' && idle && now >= waitUntil.current) {
      const who = s.cur;
      botTurn(s);
      show.current = { val: s.lastDice, t0: now, who, moved: true };
      holdUntil.current = now + ROLL_TIME + 0.2;
      lastBot.current = { who, val: s.lastDice };
      sfx.play('dice');
    }
    if (autoRef.current && s.phase === 'roll' && idle && now >= waitUntil.current) { roll(s); show.current = { val: s.lastDice, t0: now, who: 0, moved: false }; holdUntil.current = now + ROLL_TIME; }
    // feed new events to the animation once the dice have landed
    if (s.events.length > evSeen.current && now >= holdUntil.current) { anim.push(s.events.slice(evSeen.current), s); evSeen.current = s.events.length; }
  };
  const busyWas = useRef(false);
  const after = (now: number, fx: FxNow[]) => {
    const s = stateRef.current, anim = animRef.current;
    playFx(fx);
    for (const f of fx) {
      const nm = (p?: number) => (p === 0 ? 'You' : names[p ?? 0]);
      const t = (f.t ?? 0) + 1;
      switch (f.kind) {
        case 'capture': say(f.p === 0 ? `💥 You knocked out ${names[f.vp ?? 1]}'s token!` : f.vp === 0 ? `💥 ${nm(f.p)} knocked out your token — back to the yard` : `💥 ${nm(f.p)} knocked out ${names[f.vp ?? 1]}`, f.vp === 0 ? 'text-red-300' : 'text-orange-300'); if (f.vp === 0) try { navigator.vibrate?.([60, 40, 80]); } catch { /* ignore */ } break;
        case 'home': say(f.p === 0 ? `🏠 Token ${t} is home! (${s.players[0].home}/${cfg.tokens})` : `🏠 ${nm(f.p)} got a token home`, f.p === 0 ? 'text-lime-300' : 'text-sky-200'); break;
        case 'six': say(f.p === 0 ? '🎲 A six! Roll again' : `🎲 ${nm(f.p)} rolled a six — again!`, 'text-yellow-300'); break;
        case 'again': if (f.p === 0) say('✨ Bonus roll!', 'text-yellow-300'); break;
        case 'nomove': say(f.p === 0 ? (s.players[0].tokens.every((r) => r < 0) ? `🔒 Need a ${cfg.openOn1 ? '1 or 6' : '6'} to come out` : 'No move this time') : `${nm(f.p)} can't move`, 'text-white/80'); break;
        case 'threesix': say(`🎲🎲🎲 Three sixes — ${f.p === 0 ? 'your' : `${nm(f.p)}'s`} turn is over`, 'text-amber-300'); break;
        case 'boost': if (f.p === 0) say('⚡ Boost +3!', 'text-yellow-300'); break;
        case 'enter': if (f.p === 0) say(`🚀 Token ${t} is out!`, 'text-lime-300'); break;
      }
    }
    if (busyWas.current && !anim.busy) {
      waitUntil.current = Math.max(waitUntil.current, now + 0.2);
      if (!challenge && (s.phase === 'roll' || s.phase === 'bot')) ludoSave.save(level, snapshot(s));
    }
    busyWas.current = anim.busy;
    if ((s.phase === 'won' || s.phase === 'lost') && !anim.busy && now >= holdUntil.current && evSeen.current >= s.events.length && !finishedRef.current) finishRef.current(s);
    const h = hudOf(s);
    if (!sameHud(h, hudRef.current)) { hudRef.current = h; setHud(h); }
  };
  const speed = () => {
    const s = stateRef.current;
    const botMoving = s.phase === 'bot' || (s.cur !== 0 && s.phase !== 'choose') || (animRef.current.busy && animRef.current.focus[0] > 0);
    return fastRef.current && botMoving ? 2.4 : 1;
  };
  const diceView = (): DiceView | null => {
    const d = show.current; if (!d || clock.current - d.t0 > 5) return null;
    return { val: d.val, t0: d.t0, tint: diceTint(stateRef.current, d.who), who: d.who };
  };
  const myChoiceNow = () => {
    const s = stateRef.current;
    return s.phase === 'choose' && s.cur === 0 && !!show.current && clock.current - show.current.t0 >= ROLL_TIME && onlyChoice(s, 0) === null && !autoRef.current;
  };
  const highlight = (): Highlight => {
    const s = stateRef.current;
    if (!myChoiceNow()) return { tokens: [], targets: [] };
    const legal = legalMoves(s, 0, s.dice);
    return { tokens: legal.map((t) => ({ p: 0, t })), targets: legal.map((t) => landingOf(s, 0, t)) };
  };
  const onTap = (x: number, y: number) => {
    if (!myChoiceNow()) { if (stateRef.current.phase === 'roll' && stateRef.current.cur === 0) doRoll(); return; }
    const s = stateRef.current;
    const pick = nearestToken(animRef.current.pieces, legalMoves(s, 0, s.dice).map((t) => ({ p: 0, t })), x, y, 1.1);
    if (pick) doMove(pick.t);
  };
  const labels = useMemo(() => stateRef.current.players.map((_, p) => (p === 0 ? Array.from({ length: cfg.tokens }, (_, t) => String(t + 1)) : [])), [cfg.tokens, rebuild]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 1700); return () => clearTimeout(t); }, [banner]);

  // dev-only hook so the automated test player can play through the real screen
  useEffect(() => {
    if (!(import.meta as any).env?.DEV) return;
    (window as any).__ludo = {
      state: () => stateRef.current, busy: () => animRef.current.busy || clock.current < holdUntil.current, start: begin, roll: doRoll, move: doMove,
      autoplay: (on: boolean) => { autoRef.current = on; if (on) begin(); }, retry: restart, fast: (v: boolean) => { setFast(v); },
    };
    return () => { delete (window as any).__ludo; };
  }, [begin, restart, doRoll, doMove]);

  if (!unlocked) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <Lock className="w-10 h-10 text-white/40" />
        <p className="text-white font-black text-xl">Level {level.toLocaleString('en-IN')} is locked</p>
        <p className="text-white/50 text-sm">Finish level {(progress.highestLevel + 1).toLocaleString('en-IN')} first.</p>
        <button onClick={onMap} className="px-5 py-3 rounded-2xl bg-white/10 text-white font-bold">Back to levels</button>
      </div>
    );
  }

  const s = stateRef.current;
  const seenTurn = show.current && (hud.busy || hud.rolling) ? show.current.who : hud.cur;
  const myChoice = hud.phase === 'choose' && hud.cur === 0 && !hud.rolling && myChoiceNow();
  const rollsLeft = Math.max(0, cfg.maxTurns - hud.turns);
  const d = show.current;
  const tray = d && clock.current - d.t0 < 6 ? { vals: [d.val], tint: diceTint(s, d.who), rolling: hud.rolling, pick: hud.rolling ? null : 0 } : null;
  const trayCaption = !d ? '' : hud.rolling ? (d.who === 0 ? 'Rolling…' : `${names[d.who]} is rolling…`) : `${d.who === 0 ? 'You' : names[d.who]} rolled ${d.val}`;
  const myName = myPartyName();
  const challengeLink = `/games/ludo?challenge=${level}&rolls=${s.yourTurns}&by=${encodeURIComponent(myName)}`;
  const beat = challenge && result?.won && s.yourTurns <= challenge.rolls;
  const tags = myChoice ? moveTags(s, 0) : [];

  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col pb-4">
      <div className="flex items-center justify-between px-3 pt-3 pb-2 shrink-0 gap-1">
        <button onClick={onMap} aria-label="Back to levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center shrink-0"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <div className="text-center min-w-0 flex-1">
          <p className="text-white font-black text-lg tracking-wide truncate">{challenge ? '⚔️ ' : cfg.superTough ? '👑 ' : cfg.tough ? '🔥 ' : ''}Level {level.toLocaleString('en-IN')}</p>
          <p className="text-amber-300 text-[11px] font-bold truncate">{challenge ? `Beat ${challenge.by}: win in ${challenge.rolls} rolls or fewer` : `${gi.icon} ${gi.name} · ${theme.icon} ${theme.name}`}</p>
        </div>
        <div className="flex gap-1.5 shrink-0">
          <button onClick={toggleMute} aria-label={muted ? 'Sound on' : 'Sound off'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center">{muted ? <VolumeX className="w-4 h-4 text-white/60" /> : <Volume2 className="w-4 h-4 text-white" />}</button>
          <button onClick={toggleFast} aria-label={fast ? 'Normal speed bots' : 'Fast bots'} title="Fast bots" className={`w-11 h-11 rounded-full flex items-center justify-center text-[11px] font-black ${fast ? 'bg-sky-500/30 text-sky-200' : 'bg-white/5 text-white'}`}>⏩</button>
          <button onClick={() => setPause(!paused)} disabled={!started || !!result} aria-label={paused ? 'Resume' : 'Pause'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center disabled:opacity-30">
            {paused ? <Play className="w-4 h-4 text-white" /> : <Pause className="w-4 h-4 text-white" />}
          </button>
          <button onClick={restart} aria-label="Restart level" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><RotateCcw className="w-4 h-4 text-white" /></button>
          <button onClick={() => switchMode(mode === '3d' ? '2d' : '3d')} disabled={mode === '2d' && !hasWebGL()} aria-label={mode === '3d' ? 'Switch to 2D' : 'Switch to 3D'} title={mode === '3d' ? 'Switch to 2D' : 'Switch to 3D'}
            className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-[11px] font-black text-white disabled:opacity-30">{mode === '3d' ? '2D' : '3D'}</button>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-1.5 px-3 pb-2 text-[11px] font-bold shrink-0">
        {hud.home.map((h, i) => (
          <span key={i} className={`px-2.5 py-1 rounded-full bg-white/5 flex items-center gap-1 ${seenTurn === i && started && !result ? 'ring-1 ring-white/70 bg-white/10' : ''}`}>
            <span className="w-3.5 h-3.5 rounded-full" style={{ background: TOKEN[s.players[i].color].main }} />
            <span className="text-white/90">{i === 0 ? 'You' : `🤖 ${names[i]}`} · 🏠 {h}/{cfg.tokens}</span>
          </span>
        ))}
        {cfg.goal === 'capture' && <span className="px-2.5 py-1 rounded-full bg-white/5 text-orange-300">💥 {hud.caps} / {cfg.target}</span>}
        {cfg.goal === 'rush' && <span className={`px-2.5 py-1 rounded-full bg-white/5 ${rollsLeft <= 5 ? 'text-red-300' : 'text-sky-300'}`}>🎲 {rollsLeft} rolls left · 🏠 need {cfg.target}</span>}
        {challenge && <span className="px-2.5 py-1 rounded-full bg-white/5 text-orange-300">⚔️ {hud.turns} / {challenge.rolls} rolls</span>}
      </div>

      <div className="flex flex-col items-center px-3 shrink-0">
        <LudoBoard stateRef={stateRef} animRef={animRef} clockRef={clock} pausedRef={pausedRef} theme={theme} mode={mode} onFail3d={() => switchMode('2d')} rebuild={rebuild}
          speed={speed} dice={diceView} highlight={highlight} labels={labels} before={before} after={after} onTap={onTap}>
          <AnimatePresence>
            {banner && started && !result && (
              <motion.div key={banner.id} initial={{ opacity: 0, y: -12, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }}
                className={`absolute left-1/2 top-3 -translate-x-1/2 px-4 py-2 rounded-2xl bg-black/70 text-[14px] font-black pointer-events-none border border-white/15 max-w-[94%] text-center ${banner.tone}`}>{banner.text}</motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {!started && !result && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.08 }} transition={{ duration: 0.35 }}
                className="absolute inset-0 bg-black/65 flex flex-col items-center justify-center gap-1.5 p-3 text-center overflow-y-auto">
                <motion.p initial={{ x: -60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.1 }} className="text-white text-2xl font-black">
                  {challenge ? `⚔️ ${challenge.by}'s challenge` : cfg.superTough ? '👑 Extra tough level' : cfg.tough ? '🔥 Tough level' : `Level ${level.toLocaleString('en-IN')}`}
                </motion.p>
                <motion.p initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.2 }} className="text-amber-300 text-sm font-black">{theme.icon} {theme.name}</motion.p>
                <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.32 }}>
                  <p className="text-white text-base font-black">{gi.icon} {gi.name}</p>
                  <p className="text-white/85 text-[13px]">{challenge ? `${GOAL_TEXT[cfg.goal](cfg)} — in ${challenge.rolls} rolls or fewer.` : `${GOAL_TEXT[cfg.goal](cfg)}.`}</p>
                  <p className="text-sky-200/80 text-[11px] mt-0.5">You are 🔴 Red · Bots: {names.slice(1).map((n, i) => `🤖 ${n} (${TOKEN[s.players[i + 1].color].name})`).join(', ')}</p>
                  <p className="text-white/60 text-[11px] leading-snug mt-1">Out of the yard on a {cfg.openOn1 ? '1 or 6' : '6'} · a 6, a capture or a token home rolls again · ★ squares are safe</p>
                </motion.div>
                {newFeatures.slice(0, 2).map((f, i) => (
                  <motion.div key={f.key} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.4 + i * 0.12, type: 'spring' }}
                    className="w-full max-w-[320px] rounded-2xl bg-amber-400/15 border border-amber-300/50 px-3 py-1.5 text-left">
                    <p className="text-amber-200 text-[11px] font-black tracking-widest">NEW! {f.icon} {f.title.toUpperCase()}</p>
                    <p className="text-white/85 text-[12px] leading-snug">{f.text}</p>
                  </motion.div>
                ))}
                {newFeatures.length > 2 && <p className="text-amber-200/90 text-[11px] font-bold">Also new: {newFeatures.slice(2).map((f) => `${f.icon} ${f.title}`).join(' · ')}</p>}
                {!challenge && <LevelRewardNote level={level} />}
                <motion.button initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.45 + Math.min(2, newFeatures.length) * 0.12, type: 'spring' }}
                  onClick={begin} className="mt-1 px-7 py-3 rounded-2xl font-black text-black bg-gradient-to-r from-amber-300 to-yellow-400 active:scale-95">
                  {resumedRef.current ? '▶ CONTINUE' : "LET'S PLAY"}
                </motion.button>
                {resumedRef.current && <button onClick={restart} className="text-white/70 text-xs underline">Start the level again</button>}
              </motion.div>
            )}
          </AnimatePresence>
          {paused && !result && (
            <button onClick={() => setPause(false)} className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center gap-2">
              <Play className="w-12 h-12 text-white" />
              <span className="text-white font-black text-lg">Paused</span>
              <span className="text-white/50 text-xs">{challenge ? 'Tap to continue' : 'Saved — tap to continue'}</span>
            </button>
          )}
        </LudoBoard>

        <div className="w-full mt-2" style={{ maxWidth: 520 }}>
          {started && !result && (
            <div className={`mx-auto w-fit max-w-full px-3 py-1.5 rounded-full text-[12px] font-black text-center ${seenTurn !== 0 || hud.phase === 'bot' ? 'bg-sky-500/15 text-sky-200 border border-sky-400/30' : 'bg-lime-500/15 text-lime-200 border border-lime-400/30'}`}>{hud.phase === 'won' ? '🏁 Mission complete!' : hud.phase === 'lost' ? 'Game over' : myChoice ? '👆 Tap the glowing token you want to move' : turnMsg}</div>
          )}
          <div className="mt-1 flex items-center justify-center gap-3 flex-wrap">
            <DiceTray dice={tray} caption={trayCaption} />
            {myChoice ? (
              <div className="flex flex-wrap gap-1.5 justify-center max-w-[300px]">
                {tags.map((tg) => (
                  <button key={tg.t} onClick={() => doMove(tg.t)} className={`px-3 py-2 rounded-xl border text-left active:scale-95 ${tg.tone === 'good' ? 'bg-lime-500/15 border-lime-300/50' : 'bg-white/5 border-white/15'}`}>
                    <span className="block text-white font-black text-[12px]">🔴 Token {tg.t + 1}</span>
                    <span className={`block text-[10px] font-bold ${tg.tone === 'good' ? 'text-lime-300' : 'text-white/60'}`}>{tg.text}</span>
                  </button>
                ))}
              </div>
            ) : (
              <button onClick={doRoll} disabled={started && (!(hud.phase === 'roll' && !hud.busy) || paused)}
                className="px-8 py-4 rounded-2xl font-black text-black text-lg bg-gradient-to-r from-amber-300 to-yellow-400 active:scale-95 disabled:opacity-40 flex items-center gap-2 shadow-lg shrink-0">
                🎲 {!started ? (resumedRef.current ? 'CONTINUE' : 'START') : hud.rolling && hud.cur === 0 ? 'ROLLING…' : hud.phase === 'roll' && !hud.busy ? 'ROLL' : 'WAIT'}
              </button>
            )}
          </div>
          <p className="text-white/35 text-[10px] text-center mt-1 hidden sm:block">⌨️ <b>Space</b> roll · <b>1</b>–<b>4</b> move that token · <b>F</b> fast bots · <b>M</b> sound · <b>P</b> pause · <b>R</b> restart</p>
        </div>
      </div>

      <AnimatePresence>
        {result && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.85, y: 30 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', damping: 16 }}
              className="bg-gradient-to-b from-[#302016] to-[#130c08] border border-amber-400/30 p-6 rounded-3xl max-w-xs w-full text-center shadow-2xl">
              {challenge ? (
                <>
                  <div className="text-5xl mb-2">{beat ? '🏆' : '⚔️'}</div>
                  <h3 className="text-2xl font-black text-white mb-1">{beat ? `You beat ${challenge.by}!` : `${challenge.by} wins this time`}</h3>
                  <p className="text-white/60 text-sm mb-3">{result.won ? `You: ${s.yourTurns} rolls · ${challenge.by}: ${challenge.rolls} rolls` : 'You didn’t finish the mission this time.'}</p>
                </>
              ) : result.won ? (
                <>
                  <Trophy className="w-14 h-14 mx-auto text-yellow-400 mb-2" />
                  <p className="text-sm font-bold text-white/50 uppercase tracking-widest">Level {level.toLocaleString('en-IN')}</p>
                  <h3 className="text-3xl font-black text-white mb-1">Shabash! 🎉</h3>
                  {level < MAX_LEVEL && <p className="text-green-400 text-sm font-bold mb-1">You're now on Level {(level + 1).toLocaleString('en-IN')}</p>}
                  <motion.p initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.25, type: 'spring' }} className="text-3xl tracking-widest text-yellow-300 mb-1"><span className="sr-only">{result.stars} of 3 stars</span><span aria-hidden="true">{'★'.repeat(result.stars)}</span><span aria-hidden="true" className="text-white/20">{'☆'.repeat(3 - result.stars)}</span></motion.p>
                  <p className="text-white/50 text-xs mb-2">{s.yourTurns} rolls · ★★★ in {cfg.star3} or fewer · ★★ in {cfg.star2}</p>
                </>
              ) : (
                <>
                  <div className="text-5xl mb-2">🎲</div>
                  <p className="text-sm font-bold text-white/50 uppercase tracking-widest">Level {level.toLocaleString('en-IN')}</p>
                  <h3 className="text-2xl font-black text-red-500 mb-1">{s.winner > 0 ? `${names[s.winner]} got home first` : cfg.goal === 'rush' && s.players[0].home < cfg.target ? 'Out of rolls' : 'Mission missed'}</h3>
                  <p className="text-white/60 text-xs mb-3">Tip: move tokens off squares a bot can reach, park on ★ safe squares, and grab captures when you can.</p>
                </>
              )}
              {!challenge && (
                <div className="bg-black/30 rounded-2xl p-3 mb-4 border border-white/5 flex justify-around">
                  <div><div className="text-[10px] text-white/50 uppercase">Score</div><div className="text-lg font-black text-white">{result.score.toLocaleString('en-IN')}</div></div>
                  <div><div className="text-[10px] text-white/50 uppercase">Captures</div><div className="text-lg font-black text-orange-300">{s.players[0].captures}</div></div>
                  {result.score > 0 && (
                    <div><div className="text-[10px] text-white/50 uppercase">Coins</div><div className="text-lg font-black text-[#FFD54A]">
                      {scoreSave.saveState === 'saved' ? `+${(scoreSave.coinsAwarded ?? 0).toLocaleString('en-IN')}` : scoreSave.saveState === 'failed' ? '—' : '…'}
                      {scoreSave.saveState === 'saved' && <ViewWalletLink />}
                    </div></div>
                  )}
                </div>
              )}
              {!challenge && scoreSave.saveState === 'failed' && (
                <div className="text-red-400 text-[11px] bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2 mb-3">
                  {scoreSave.saveMessage}
                  {scoreSave.canRetry && <button onClick={() => scoreSave.retry(result.score)} className="ml-2 underline font-bold">Retry</button>}
                </div>
              )}
              <div className="flex flex-col gap-2.5">
                {!challenge && result.won && level < MAX_LEVEL && (
                  <button onClick={onNext} className="w-full py-3.5 font-black text-black bg-gradient-to-r from-amber-300 to-yellow-400 rounded-xl active:scale-95">PLAY LEVEL {(level + 1).toLocaleString('en-IN')} →</button>
                )}
                {!challenge && result.won && level >= MAX_LEVEL && <p className="text-lime-300 font-black text-sm">🎉 You've finished every level! 🎉</p>}
                {result.won && (
                  <button onClick={() => setInviteOpen(true)} className="w-full py-3 font-black text-white bg-gradient-to-r from-orange-500 to-pink-500 rounded-xl flex justify-center items-center gap-2 active:scale-95"><Swords className="w-4 h-4" /> CHALLENGE A FRIEND</button>
                )}
                {(!result.won || challenge) && (
                  <button onClick={restart} className="w-full py-3.5 font-black text-white bg-gradient-to-r from-[#FF4444] to-[#FFCC00] rounded-xl flex justify-center items-center gap-2 active:scale-95"><RefreshCw className="w-4 h-4" /> TRY AGAIN</button>
                )}
                <div className="flex gap-2">
                  {!challenge && result.won && <button onClick={restart} className="flex-1 py-2.5 font-bold bg-white/5 border border-white/10 text-white/70 rounded-xl text-xs">Replay</button>}
                  <button onClick={onMap} className="flex-1 py-2.5 font-bold bg-white/5 border border-white/10 text-white/70 rounded-xl text-xs">{challenge ? 'My levels' : 'All levels'}</button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <GameInviteModal isOpen={inviteOpen} onClose={() => setInviteOpen(false)} gameId="ludo" gameLabel="Ludo" gameEmoji="🎲"
        link={challengeLink} message={`⚔️ Can you beat me on Ludo Level ${level}? I won in ${s.yourTurns} rolls!`} />
    </div>
  );
}

