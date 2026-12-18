/**
 * Snakes & Ladders, level-based (10,000 levels, each with its own board).
 *
 * - Level map: continue, a saved half-played level, pages of 100, go-to,
 *   stars, and "Play with friends" (SnakesLaddersFriends.tsx: same phone or
 *   an online party room for 2–4; random online 1v1 and chat-challenge links
 *   still open SnakesLaddersClassicScreen).
 * - The game: roll two dice and choose one (Levels 1–3: one die); the board
 *   and the dice show where each die takes you. Bots have names, roll in
 *   their own colour after a short pause, and every roll is shown ("Raju
 *   rolled 4 → square 23"); the used die glows. Goals: race the bots, reach
 *   100 in N rolls, or collect stars. Rules/boards/bots: lib/snl/engine.ts.
 * - Sounds (lib/sfx.ts, 🔊 button), ⏩ fast bots, one-time "New!" cards
 *   for each new thing (two dice, boost, shield, portal, mud, moving snakes),
 *   numbered pawns.
 * - Restart replays the same dice (no re-rolling your luck); a new attempt
 *   gets new dice only after the level ends.
 * - A half-played level is saved on the server + this phone (levelSave.ts).
 * - "Challenge a friend" after a win sends a chat link: they play the same
 *   board (even if locked for them) to beat your rolls; nothing is saved.
 * - Board: components/snl/SnlBoard.tsx (3D or 2D, same animation).
 * - Controls: Space/Enter roll, 1/2 or ←/→ pick a die, P/Esc pause,
 *   R restart, F fast bots, M sound. One score session per attempt.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, RotateCcw, Trophy, RefreshCw, Lock, Star, Pause, Play, Users, Volume2, VolumeX, Swords } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import { readChallengeContext } from '../lib/challengeFlow';
import SnakesLaddersClassicScreen from './SnakesLaddersClassicScreen';
import SnakesLaddersFriends from './SnakesLaddersFriends';
import { botTurn, choose, GOAL_TEXT, levelConfig, MAX_LEVEL, newGame, roll, scoreOf, starsFor, type LevelConfig, type State } from '../lib/snl/engine';
import { Animator, type FxNow } from '../lib/snl/anim';
import { humanPick } from '../lib/snl/autoPlayer';
import type { DiceView } from '../lib/snl/render3d';
import { botName, featuresOf, PIECE_COLORS, themeFor } from '../lib/snl/theme';
import { attemptOf, diceTags, diceTint, fastPref, markSeen, nextAttempt, playFx, rollText, seenFeatures, setFastPref, sfx } from '../lib/snl/ui';
import { cachedProgress, loadProgress, saveLevel, snlSave, starsOf, type Progress, type SavedState } from '../lib/snl/progress';
import { myPartyName } from '../lib/snl/partyApi';
import type { LevelSave } from '../lib/levelSave';
import { SnlBoard, hasWebGL, type ViewMode } from '../components/snl/SnlBoard';
import { DiceTray } from '../components/snl/DiceTray';
import { GameInviteModal } from '../components/GameInviteModal';
import { useGameNav } from '../lib/gameNav';
import { ViewWalletLink } from '../components/games/ViewWalletLink';
import { LevelRewardNote } from '../components/games/LevelRewardNote';
import { currentLevelProps, useScrollToCurrentLevel, useQuickStart } from '../lib/games/round11';

const PAGE = 100;
const VIEW_KEY = 'snl_view';
function initialMode(): ViewMode {
  try { const v = localStorage.getItem(VIEW_KEY); if (v === '2d') return '2d'; if (v === '3d') return hasWebGL() ? '3d' : '2d'; } catch { /* ignore */ }
  return hasWebGL() ? '3d' : '2d';
}
const GOAL_INFO: Record<LevelConfig['goal'], { icon: string; name: string }> = {
  race: { icon: '🏁', name: 'Race' },
  rolls: { icon: '🎲', name: 'Roll challenge' },
  collect: { icon: '⭐', name: 'Collect stars' },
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
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--bottom-nav-h)+3rem)] w-full">
      <div className="max-w-xl mx-auto w-full">
        {canResume && (
          <button onClick={() => onPlay(saved!.level)} className="w-full mb-3 rounded-2xl bg-gradient-to-r from-emerald-500/25 to-lime-400/10 border border-emerald-300/40 p-3 flex items-center gap-3 text-left active:scale-[0.98]">
            <span className="text-2xl">▶️</span>
            <span className="flex-1 min-w-0">
              <span className="block text-white font-black text-sm">Continue Level {saved!.level.toLocaleString('en-IN')}</span>
              <span className="block text-white/60 text-xs">Your saved game — you're on square {saved!.state.players?.[0]?.pos ?? 0}</span>
            </span>
            <ChevronRight className="w-4 h-4 text-white/60" />
          </button>
        )}
        <div className="rounded-3xl bg-gradient-to-br from-green-600/30 to-yellow-400/10 border border-white/10 p-4 mb-3 flex items-center gap-3">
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
                  ${locked ? 'bg-white/[0.02] border-white/5 text-white/20' : lvl === next ? 'bg-lime-500/15 border-lime-300 text-white' : 'bg-white/5 border-white/10 text-white'}`}>
                {locked ? <Lock className="w-3.5 h-3.5" /> : <span className="text-sm font-black leading-none">{mark}{lvl}</span>}
                {!locked && <span className="text-[10px] leading-none text-yellow-300">{st ? '★'.repeat(st) + '☆'.repeat(3 - st) : saved?.level === lvl ? 'saved' : lvl === next ? 'play' : ''}</span>}
              </button>
            );
          })}
        </div>
        <p className="text-center text-white/60 text-xs mt-4">🔥 every 10th level is tough · 👑 every 50th is extra tough · a new board every level</p>
      </div>
    </div>
  );
}


// ---------------------------------------------------------------- screen

export default function SnakesLaddersScreen() {
  const [params, setParams] = useSearchParams();
  const nav = useGameNav(); // back buttons: one step, never out of SkrimChat (lib/gameNav.ts)
  const chatChallenge = readChallengeContext(params);
  const [progress, setProgress] = useState<Progress>(cachedProgress);
  const [saved, setSaved] = useState<LevelSave<SavedState> | null>(() => snlSave.local());
  const playing = Number(params.get('level')) || 0;
  const challengeLevel = Math.min(MAX_LEVEL, Math.max(0, Math.floor(Number(params.get('challenge')) || 0)));
  const challenge = challengeLevel ? { by: (params.get('by') || 'Your friend').slice(0, 24), rolls: Math.max(1, Math.floor(Number(params.get('rolls')) || 99)) } : null;
  // Low round 9 (GAM-B19): opening a level straight from a link (or after
  // signing in again) waits briefly for the saved game on the server, so a
  // half-played level is offered as Continue instead of starting at 0.
  const [saveChecked, setSaveChecked] = useState(() => !!snlSave.local());
  useEffect(() => {
    let alive = true;
    loadProgress().then(setProgress);
    const giveUp = setTimeout(() => { if (alive) setSaveChecked(true); }, 2500);
    snlSave.load().then((s) => { if (alive) setSaved(s); }).finally(() => { if (alive) { clearTimeout(giveUp); setSaveChecked(true); } });
    return () => { alive = false; clearTimeout(giveUp); };
  }, [playing]);
  if (chatChallenge || params.get('friends') === 'classic') return <SnakesLaddersClassicScreen />;
  if (params.get('friends') === '1' || params.get('party')) return <SnakesLaddersFriends />;
  const play = (lvl: number) => nav.openLevel({ level: String(lvl) });
  const toMap = () => nav.toMap();
  const lvl = challenge ? challengeLevel : playing;
  return (
    <div className="h-[100dvh] bg-[#07110a] flex flex-col overflow-hidden select-none">
      {lvl && !challenge && !saveChecked ? (
        <div className="flex-1 flex items-center justify-center" role="status" aria-live="polite">
          <div className="w-8 h-8 rounded-full border-4 border-t-transparent border-emerald-400 animate-spin" aria-hidden="true" />
          <span className="sr-only">Loading your game…</span>
        </div>
      ) : lvl ? (
        <Game key={`${lvl}-${challenge ? 'c' : 'l'}`} level={lvl} challenge={challenge} progress={progress} saved={!challenge && saved?.level === lvl ? saved : null} onProgress={setProgress} onMap={toMap} onNext={() => play(Math.min(MAX_LEVEL, playing + 1))} />
      ) : (
        <>
          <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
            <button onClick={nav.exit} aria-label="Back" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <p className="text-white font-black text-lg">Snakes &amp; Ladders 🐍</p>
            <div className="w-10" />
          </div>
          <LevelMap progress={progress} saved={saved} onPlay={play} onFriends={() => nav.openView({ friends: '1' })} />
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the game

interface Hud { phase: State['phase']; cur: number; pos: number[]; turns: number; collected: number; shield: boolean; busy: boolean; rolling: boolean; dice: number[] | null }
const sameHud = (a: Hud, b: Hud) => a.phase === b.phase && a.cur === b.cur && a.turns === b.turns && a.collected === b.collected && a.shield === b.shield && a.busy === b.busy && a.rolling === b.rolling && String(a.pos) === String(b.pos) && String(a.dice) === String(b.dice);
interface Show { vals: number[]; t0: number; who: number; pick: number | null }
const ROLL_TIME = 0.75;

function restore(level: number, sv: SavedState): State { return { ...(sv as unknown as State), cfg: levelConfig(level), events: [] }; }
function snapshot(s: State): SavedState { const { cfg: _c, events: _e, ...rest } = s; void _c; void _e; return { ...rest, evCount: 0 } as SavedState; }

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
  const pendingBot = useRef<{ at: number; who: number; vals: number[]; pick: number } | null>(null);
  const lastBotMove = useRef<{ who: number; vals: number[]; pick: number } | null>(null);
  const waitUntil = useRef(0);
  const prevTurn = useRef<string>('');
  const scoreSave = useGameScoreSession('snakesladders');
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
  const hudOf = (s: State): Hud => ({ phase: s.phase, cur: s.cur, pos: s.players.map((p) => p.pos), turns: s.yourTurns, collected: s.collected, shield: s.players[0].shield, busy: animRef.current.busy || !!pendingBot.current, rolling: !!show.current && clock.current - show.current.t0 < ROLL_TIME, dice: s.dice });
  const [hud, setHud] = useState<Hud>(() => hudOf(stateRef.current));
  const hudRef = useRef(hud);
  const gi = GOAL_INFO[cfg.goal];
  const say = (text: string, tone = 'text-white') => setBanner({ text, tone, id: Date.now() + Math.random() });

  const setPause = useCallback((p: boolean) => {
    const s = stateRef.current;
    if (p && (!startedRef.current || s.phase === 'won' || s.phase === 'lost')) return;
    pausedRef.current = p; setPaused(p);
    if (p && startedRef.current && !finishedRef.current && !challenge) snlSave.save(level, snapshot(stateRef.current), true);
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
    if (!challenge) snlSave.clear();
    resumedRef.current = false;
    // same attempt → same dice (a new attempt only after the level ends)
    stateRef.current = newGame(level, attemptRef.current);
    animRef.current = new Animator(stateRef.current);
    evSeen.current = 0; show.current = null; pendingBot.current = null; lastBotMove.current = null; waitUntil.current = 0; prevTurn.current = '';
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
      snlSave.clear();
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
    if (pausedRef.current || finishedRef.current || s.phase !== 'roll' || animRef.current.busy) return;
    roll(s);
    show.current = { vals: [...s.dice!], t0: clock.current, who: 0, pick: null };
    sfx.play('dice');
    try { navigator.vibrate?.(12); } catch { /* ignore */ }
  }, [begin]);
  const doChoose = useCallback((i: number) => {
    const s = stateRef.current;
    if (pausedRef.current || s.phase !== 'choose' || s.players[s.cur].bot) return;
    if (show.current && clock.current - show.current.t0 < ROLL_TIME) return;
    choose(s, i);
    show.current = { vals: s.lastDice, t0: clock.current - 1, who: 0, pick: s.lastPick };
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
    if (k === '1' || k === 'ArrowLeft') { e.preventDefault(); doChoose(0); return; }
    if (k === '2' || k === 'ArrowRight') { e.preventDefault(); doChoose(1); }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyRef.current(e);
    const onHide = () => { if (document.hidden) setPause(true); };
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('blur', onHide);
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('blur', onHide); };
  }, [setPause]);
  useEffect(() => () => { if (!challenge && startedRef.current && !finishedRef.current && stateRef.current.phase !== 'won' && stateRef.current.phase !== 'lost') snlSave.save(level, snapshot(stateRef.current), true); }, [level, challenge]);

  // ---- per-frame game logic (before the animation advances)
  const before = (now: number) => {
    const s = stateRef.current, anim = animRef.current;
    if (!startedRef.current) return;
    // turn announcements (once per change of turn, when nothing is moving)
    if (!anim.busy && !pendingBot.current && (s.phase === 'roll' || s.phase === 'bot')) {
      const key = `${s.cur}-${s.round}-${s.yourTurns}-${s.sixes}`;
      if (key !== prevTurn.current) {
        const firstTurn = prevTurn.current === '';
        prevTurn.current = key;
        const lb = lastBotMove.current;
        if (lb) { say(`🤖 ${names[lb.who]} ${rollText(lb.vals, lb.pick, s.players[lb.who].pos)}`, 'text-sky-200'); lastBotMove.current = null; }
        if (s.phase === 'bot') {
          setTurnMsg(`🤖 ${names[s.cur]}'s turn · rolls ${cfg.twoDice && cfg.botDice === 2 ? '2 dice' : '1 die'}`);
          waitUntil.current = Math.max(waitUntil.current, now + (lb ? 1.6 : 1.0));
        } else {
          setTurnMsg(cfg.twoDice ? '🎲 Your turn — roll two dice, use one' : '🎲 Your turn — roll!');
          if (!firstTurn) sfx.play('turn');
        }
      }
    }
    // one die: move by itself after the roll; autoplay picks like a person
    if (s.phase === 'choose' && !s.players[s.cur].bot && show.current && now - show.current.t0 >= ROLL_TIME + 0.05) {
      if (s.dice!.length === 1) { choose(s, 0); show.current = { vals: s.lastDice, t0: now - 1, who: 0, pick: 0 }; }
      else if (autoRef.current) { choose(s, humanPick(s, autoRand.current)); show.current = { vals: s.lastDice, t0: now - 1, who: 0, pick: s.lastPick }; }
    }
    // a bot's turn: wait, roll (its dice tumble in its colour), then move
    if (s.phase === 'bot' && !anim.busy && !pendingBot.current && now >= waitUntil.current) {
      const who = s.cur;
      botTurn(s);
      show.current = { vals: s.lastDice, t0: now, who, pick: s.lastPick };
      pendingBot.current = { at: now + ROLL_TIME + 0.25, who, vals: s.lastDice, pick: s.lastPick };
      sfx.play('dice');
    }
    if (autoRef.current && s.phase === 'roll' && !anim.busy && now >= waitUntil.current) { roll(s); show.current = { vals: [...s.dice!], t0: now, who: 0, pick: null }; }
    // feed new events to the animation (a bot's move waits for its dice)
    if (s.events.length > evSeen.current && (!pendingBot.current || now >= pendingBot.current.at)) {
      anim.push(s.events.slice(evSeen.current), s); evSeen.current = s.events.length;
      if (pendingBot.current) { lastBotMove.current = pendingBot.current; pendingBot.current = null; }
    }
  };
  const busyWas = useRef(false);
  const after = (now: number, fx: FxNow[]) => {
    const s = stateRef.current, anim = animRef.current;
    playFx(fx);
    for (const f of fx) {
      const name = f.p === 0 ? 'You' : names[f.p ?? 0];
      const m: Partial<Record<FxNow['kind'], [string, string]>> = {
        snake: [f.p === 0 ? `🐍 Snake bite! Down to ${f.to}` : `🐍 ${name} got bitten!`, 'text-red-300'],
        ladder: [f.p === 0 ? `🪜 Climb! Up to ${f.to}` : `🪜 ${name} climbs to ${f.to}`, 'text-lime-300'],
        shield: [f.p === 0 ? '🛡️ Your shield blocked the snake!' : `🛡️ ${name}'s shield saved them`, 'text-sky-300'],
        mud: [f.p === 0 ? '🟫 Stuck in mud — miss a turn' : `🟫 ${name} is stuck in mud`, 'text-amber-300'],
        six: [f.p === 0 ? '🎲 A six! Roll again' : `🎲 ${name} rolled a six — again!`, 'text-yellow-300'],
        finish: [f.p === 0 ? '🏁 You reached 100!' : `🏁 ${name} reached 100`, f.p === 0 ? 'text-lime-300' : 'text-red-300'],
        ...(f.p === 0 ? { getshield: ['🛡️ Got a shield!', 'text-sky-300'], boost: ['⚡ Boost +3!', 'text-yellow-300'], portal: ['🌀 Portal!', 'text-violet-300'], star: [`⭐ Star collected! (${s.collected}/${cfg.starsNeeded})`, 'text-yellow-300'] } as Partial<Record<FxNow['kind'], [string, string]>> : {}),
      };
      const msg = m[f.kind];
      if (msg) say(msg[0], msg[1]);
      if (f.kind === 'snake' && f.p === 0) try { navigator.vibrate?.([60, 40, 80]); } catch { /* ignore */ }
    }
    if (busyWas.current && !anim.busy) {
      waitUntil.current = Math.max(waitUntil.current, now + 0.25);
      if (!challenge && (s.phase === 'roll' || s.phase === 'bot')) snlSave.save(level, snapshot(s));
    }
    busyWas.current = anim.busy;
    if ((s.phase === 'won' || s.phase === 'lost') && !anim.busy && !pendingBot.current && !finishedRef.current) finishRef.current(s);
    const h = hudOf(s);
    if (!sameHud(h, hudRef.current)) { hudRef.current = h; setHud(h); }
  };
  const speed = () => {
    const s = stateRef.current;
    const botMoving = s.phase === 'bot' || !!pendingBot.current || (animRef.current.busy && animRef.current.focus > 0);
    return fastRef.current && botMoving ? 2.6 : 1;
  };
  const diceView = (): DiceView | null => {
    const d = show.current; if (!d || clock.current - d.t0 > 4) return null;
    return { vals: d.vals, t0: d.t0, tint: diceTint(d.who), pick: clock.current - d.t0 >= ROLL_TIME ? d.pick : null };
  };
  const highlight = () => {
    const s = stateRef.current;
    if (s.phase !== 'choose' || !s.dice || s.players[s.cur].bot || !show.current || clock.current - show.current.t0 < ROLL_TIME) return [];
    return diceTags(s, s.cur).map((t) => ({ cell: t.cell, good: t.good }));
  };
  const labels = useMemo(() => names.map((_, i) => String(i + 1)), [names]);
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 1700); return () => clearTimeout(t); }, [banner]);

  // dev-only hook so the automated test player can play through the real screen
  useEffect(() => {
    if (!(import.meta as any).env?.DEV) return;
    (window as any).__snl = {
      state: () => stateRef.current, busy: () => animRef.current.busy || !!pendingBot.current, start: begin, roll: doRoll, choose: doChoose,
      autoplay: (on: boolean) => { autoRef.current = on; if (on) begin(); }, retry: restart, fast: (v: boolean) => { setFast(v); },
    };
    return () => { delete (window as any).__snl; };
  }, [begin, restart, doRoll, doChoose]);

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
  // whose turn the player SEES (a bot's dice may still be rolling after the engine moved on)
  const seenTurn = show.current && (hud.busy || hud.rolling) ? show.current.who : hud.cur;
  const myChoice = hud.phase === 'choose' && hud.cur === 0 && !hud.rolling && (hud.dice?.length ?? 0) > 1;
  const turnsLeft = Math.max(0, cfg.maxTurns - hud.turns);
  const d = show.current;
  const tray = d && clock.current - d.t0 < 6 ? { vals: d.vals, tint: diceTint(d.who), rolling: hud.rolling, pick: hud.rolling ? null : d.pick } : null;
  const trayCaption = !d ? '' : hud.rolling ? (d.who === 0 ? 'Rolling…' : `${names[d.who]} is rolling…`) : myChoice ? 'Tap the dice you want to use' : d.pick !== null ? `${d.who === 0 ? 'You' : names[d.who]} used ${d.vals[d.pick]}` : '';
  const myName = myPartyName();
  const challengeLink = `/games/snakesladders?challenge=${level}&rolls=${s.yourTurns}&by=${encodeURIComponent(myName)}`;
  const beat = challenge && result?.won && s.yourTurns <= challenge.rolls;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col pb-4">
      <div className="flex items-center justify-between px-3 pt-3 pb-2 shrink-0 gap-1">
        <button onClick={onMap} aria-label="Back to levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center shrink-0"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <div className="text-center min-w-0 flex-1">
          <p className="text-white font-black text-lg tracking-wide truncate">{challenge ? '⚔️ ' : cfg.superTough ? '👑 ' : cfg.tough ? '🔥 ' : ''}Level {level.toLocaleString('en-IN')}</p>
          <p className="text-lime-300 text-[11px] font-bold truncate">{challenge ? `Beat ${challenge.by}: 100 in ${challenge.rolls} rolls or fewer` : `${gi.icon} ${gi.name} · ${theme.icon} ${theme.name}`}</p>
        </div>
        <div className="flex gap-1.5 shrink-0">
          <button onClick={toggleMute} aria-label={muted ? 'Sound on' : 'Sound off'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center">{muted ? <VolumeX className="w-4 h-4 text-white/60" /> : <Volume2 className="w-4 h-4 text-white" />}</button>
          {cfg.bots > 0 && <button onClick={toggleFast} aria-label={fast ? 'Normal speed bots' : 'Fast bots'} title="Fast bots" className={`w-11 h-11 rounded-full flex items-center justify-center text-[11px] font-black ${fast ? 'bg-sky-500/30 text-sky-200' : 'bg-white/5 text-white'}`}>⏩</button>}
          <button onClick={() => setPause(!paused)} disabled={!started || !!result} aria-label={paused ? 'Resume' : 'Pause'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center disabled:opacity-30">
            {paused ? <Play className="w-4 h-4 text-white" /> : <Pause className="w-4 h-4 text-white" />}
          </button>
          <button onClick={restart} aria-label="Restart level" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><RotateCcw className="w-4 h-4 text-white" /></button>
          <button onClick={() => switchMode(mode === '3d' ? '2d' : '3d')} disabled={mode === '2d' && !hasWebGL()} aria-label={mode === '3d' ? 'Switch to 2D' : 'Switch to 3D'} title={mode === '3d' ? 'Switch to 2D' : 'Switch to 3D'}
            className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-[11px] font-black text-white disabled:opacity-30">{mode === '3d' ? '2D' : '3D'}</button>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-1.5 px-3 pb-2 text-[11px] font-bold shrink-0">
        {hud.pos.map((p, i) => (
          <span key={i} className={`px-2.5 py-1 rounded-full bg-white/5 flex items-center gap-1 ${seenTurn === i && started && !result ? 'ring-1 ring-white/70 bg-white/10' : ''}`}>
            <span className="w-4 h-4 rounded-full text-[9px] font-black flex items-center justify-center" style={{ background: PIECE_COLORS[i], color: i === 3 ? '#111' : '#fff' }}>{i + 1}</span>
            <span className="text-white/90">{i === 0 ? 'You' : `🤖 ${names[i]}`} · {p}</span>
          </span>
        ))}
        {cfg.goal !== 'race' && <span className={`px-2.5 py-1 rounded-full bg-white/5 ${turnsLeft <= 3 ? 'text-red-300' : 'text-sky-300'}`}>🎲 {turnsLeft} rolls left</span>}
        {challenge && <span className="px-2.5 py-1 rounded-full bg-white/5 text-orange-300">⚔️ {hud.turns} / {challenge.rolls} rolls</span>}
        {cfg.goal === 'collect' && <span className="px-2.5 py-1 rounded-full bg-white/5 text-yellow-300">⭐ {hud.collected} / {cfg.starsNeeded}</span>}
        {hud.shield && <span className="px-2.5 py-1 rounded-full bg-sky-500/20 text-sky-200">🛡️ Shield</span>}
      </div>

      <div className="flex flex-col items-center px-3 shrink-0">
        <SnlBoard stateRef={stateRef} animRef={animRef} clockRef={clock} pausedRef={pausedRef} theme={theme} mode={mode} onFail3d={() => switchMode('2d')} rebuild={rebuild}
          speed={speed} dice={diceView} highlight={highlight} labels={labels} before={before} after={after}>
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
                <motion.p initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.2 }} className="text-lime-300 text-sm font-black">{theme.icon} {theme.name}</motion.p>
                <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.32 }}>
                  <p className="text-white text-base font-black">{gi.icon} {gi.name}</p>
                  <p className="text-white/85 text-[13px]">{challenge ? `${GOAL_TEXT[cfg.goal](cfg)} — and beat ${challenge.by}'s ${challenge.rolls} rolls.` : `${GOAL_TEXT[cfg.goal](cfg)}.`}</p>
                  {cfg.bots > 0 && <p className="text-sky-200/80 text-[11px] mt-0.5">Bots: {names.slice(1).map((n) => `🤖 ${n}`).join(', ')} · they roll {cfg.twoDice && cfg.botDice === 2 ? '2 dice' : '1 die'}</p>}
                  <p className="text-white/60 text-[11px] leading-snug mt-1">A 6 rolls again. Land exactly on 100.</p>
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
                  onClick={begin} className="mt-1 px-7 py-3 rounded-2xl font-black text-black bg-gradient-to-r from-lime-300 to-yellow-400 active:scale-95">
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
        </SnlBoard>

        <div className="w-full mt-2" style={{ maxWidth: 520 }}>
          {started && !result && (
            <div className={`mx-auto w-fit max-w-full px-3 py-1.5 rounded-full text-[12px] font-black text-center ${seenTurn !== 0 || hud.phase === 'bot' ? 'bg-sky-500/15 text-sky-200 border border-sky-400/30' : 'bg-lime-500/15 text-lime-200 border border-lime-400/30'}`}>{turnMsg}</div>
          )}
          <div className="mt-1 flex items-center justify-center gap-4">
            <DiceTray dice={tray} caption={trayCaption} tags={myChoice ? diceTags(s, 0) : undefined} onPick={myChoice ? doChoose : undefined} />
            {!myChoice && (
              <button onClick={doRoll} disabled={started && (!(hud.phase === 'roll' && !hud.busy) || paused)}
                className="px-8 py-4 rounded-2xl font-black text-black text-lg bg-gradient-to-r from-lime-300 to-yellow-400 active:scale-95 disabled:opacity-40 flex items-center gap-2 shadow-lg shrink-0">
                🎲 {!started ? (resumedRef.current ? 'CONTINUE' : 'START') : hud.rolling && hud.cur === 0 ? 'ROLLING…' : hud.phase === 'roll' && !hud.busy ? 'ROLL' : 'WAIT'}
              </button>
            )}
          </div>
          <p className="text-white/35 text-[10px] text-center mt-1 hidden sm:block">⌨️ <b>Space</b> roll · <b>1</b>/<b>2</b> or <b>←</b>/<b>→</b> choose a dice · <b>F</b> fast bots · <b>M</b> sound · <b>P</b> pause · <b>R</b> restart</p>
        </div>
      </div>

      <AnimatePresence>
        {result && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.85, y: 30 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', damping: 16 }}
              className="bg-gradient-to-b from-[#16301a] to-[#08130a] border border-lime-400/30 p-6 rounded-3xl max-w-xs w-full text-center shadow-2xl">
              {challenge ? (
                <>
                  <div className="text-5xl mb-2">{beat ? '🏆' : '⚔️'}</div>
                  <h3 className="text-2xl font-black text-white mb-1">{beat ? `You beat ${challenge.by}!` : `${challenge.by} wins this time`}</h3>
                  <p className="text-white/60 text-sm mb-3">{result.won ? `You: ${s.yourTurns} rolls · ${challenge.by}: ${challenge.rolls} rolls` : 'You didn’t reach 100 this time.'}</p>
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
                  <div className="text-5xl mb-2">🐍</div>
                  <p className="text-sm font-bold text-white/50 uppercase tracking-widest">Level {level.toLocaleString('en-IN')}</p>
                  <h3 className="text-2xl font-black text-red-500 mb-1">{s.winner > 0 ? `${names[s.winner]} won the race` : cfg.goal === 'collect' && s.players[0].pos === 100 ? 'Missed some stars' : 'Out of rolls'}</h3>
                  <p className="text-white/60 text-xs mb-3">Tip: look where each dice lands before choosing — avoid the red squares, go for ladders.</p>
                </>
              )}
              {!challenge && (
                <div className="bg-black/30 rounded-2xl p-3 mb-4 border border-white/5 flex justify-around">
                  <div><div className="text-[10px] text-white/50 uppercase">Score</div><div className="text-lg font-black text-white">{result.score.toLocaleString('en-IN')}</div></div>
                  <div><div className="text-[10px] text-white/50 uppercase">Ladders</div><div className="text-lg font-black text-lime-300">{s.players[0].climbs}</div></div>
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
                  <button onClick={onNext} className="w-full py-3.5 font-black text-black bg-gradient-to-r from-lime-300 to-yellow-400 rounded-xl active:scale-95">PLAY LEVEL {(level + 1).toLocaleString('en-IN')} →</button>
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
      <GameInviteModal isOpen={inviteOpen} onClose={() => setInviteOpen(false)} gameId="snakesladders" gameLabel="Snakes & Ladders" gameEmoji="🐍"
        link={challengeLink} message={`⚔️ Can you beat me on Snakes & Ladders Level ${level}? I reached 100 in ${s.yourTurns} rolls!`} />
    </div>
  );
}
