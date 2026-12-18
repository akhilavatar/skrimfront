/**
 * Tic Tac Toe, level-based (10,000 missions against bots).
 *
 * - Level map: continue, a saved half-played level, pages of 100, go-to,
 *   stars, and "Play with friends" (TicTacToeFriends.tsx: same phone or an
 *   online room by code; random online 1v1 and chat challenges still open
 *   TicTacToeClassicScreen).
 * - The game (lib/ttt/engine.ts): boards 3×3 → 7×7 (5 in a row) and
 *   Ultimate; special squares 🧱 💣 🔒 🌀 ⭐; goals win / win in N moves /
 *   survive / best of 3 / star line. Tap a square (board, 3D or 2D). The bot
 *   has a name and "thinks" for a moment; its last move is outlined. One 💡
 *   hint per level. Cinematic intro + one-time "New!" cards.
 * - Restart replays the same bot; a new attempt after the level ends.
 *   A half-played level is saved on the server + this phone (levelSave.ts).
 * - "Challenge a friend" after a win: they play the same level to win in
 *   fewer moves (nothing saved).
 * - Keys: P/Esc pause, R restart, H hint, M sound. One score session per attempt.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, RotateCcw, Trophy, RefreshCw, Lock, Star, Pause, Play, Users, Volume2, VolumeX, Swords, Lightbulb } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import { readChallengeContext } from '../lib/challengeFlow';
import TicTacToeClassicScreen from './TicTacToeClassicScreen';
import TicTacToeFriends from './TicTacToeFriends';
import { botMove, GOAL_TEXT, legalMoves, levelConfig, MAX_LEVEL, move, movesLeft, newGame, scoreOf, starsFor, takeHint, type Ev, type LevelConfig, type State } from '../lib/ttt/engine';
import { humanMove } from '../lib/ttt/autoPlayer';
import type { Highlight } from '../lib/ttt/draw';
import { BOARD_NAME, botName, featuresOf, themeFor } from '../lib/ttt/theme';
import { attemptOf, markSeen, nextAttempt, playEvents, seenFeatures, sfx } from '../lib/ttt/ui';
import { cachedProgress, loadProgress, saveLevel, tttSave, starsOf, type Progress, type SavedState } from '../lib/ttt/progress';
import { myPartyName } from '../lib/ttt/partyApi';
import type { LevelSave } from '../lib/levelSave';
import { TttBoard, hasWebGL, type ViewMode } from '../components/ttt/TttBoard';
import { GameInviteModal } from '../components/GameInviteModal';
import { useGameNav } from '../lib/gameNav';
import { ViewWalletLink } from '../components/games/ViewWalletLink';
import { LevelRewardNote } from '../components/games/LevelRewardNote';
import { currentLevelProps, useScrollToCurrentLevel, useQuickStart } from '../lib/games/round11';

const PAGE = 100;
const VIEW_KEY = 'ttt_view';
function initialMode(): ViewMode {
  try { const v = localStorage.getItem(VIEW_KEY); if (v === '2d') return '2d'; if (v === '3d') return hasWebGL() ? '3d' : '2d'; } catch { /* ignore */ }
  return hasWebGL() ? '3d' : '2d';
}
const GOAL_INFO: Record<LevelConfig['goal'], { icon: string; name: string }> = {
  win: { icon: '⚡', name: 'Win' }, moves: { icon: '⏱️', name: 'Quick win' }, survive: { icon: '🛡️', name: 'Survive' },
  match: { icon: '🏆', name: 'Best of 3' }, star: { icon: '⭐', name: 'Star line' },
};
const BOT_THINK = 0.65;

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
              <span className="block text-white/60 text-xs">Your saved game — {saved!.state.yourMoves ?? 0} moves played</span>
            </span>
            <ChevronRight className="w-4 h-4 text-white/60" />
          </button>
        )}
        <div className="rounded-3xl bg-gradient-to-br from-cyan-500/25 via-sky-500/10 to-purple-500/25 border border-white/10 p-4 mb-3 flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-white/60 text-xs font-bold uppercase tracking-widest">{progress.highestLevel >= MAX_LEVEL ? 'All levels done!' : 'Next up'}</p>
            <p className="text-white text-2xl font-black">Level {next.toLocaleString('en-IN')}</p>
            <p className="text-white/60 text-xs font-bold truncate">{gi.icon} {gi.name} · {BOARD_NAME[c.variant]} · {th.icon} {th.name}</p>
            <p className="text-yellow-300 text-xs font-bold flex items-center gap-1 mt-0.5"><Star className="w-3 h-3 fill-yellow-300" /> {progress.totalStars.toLocaleString('en-IN')} {progress.totalStars === 1 ? 'star' : 'stars'} · {progress.highestLevel.toLocaleString('en-IN')} {progress.highestLevel === 1 ? 'level' : 'levels'} cleared</p>
          </div>
          <button onClick={() => onPlay(next)} className="btn-primary px-6">Play</button>
        </div>
        <button onClick={onFriends} className="w-full mb-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-white font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98]">
          <Users className="w-4 h-4" /> Play with friends — same phone or online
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
                  ${locked ? 'bg-white/[0.02] border-white/5 text-white/20' : lvl === next ? 'bg-cyan-500/15 border-cyan-300 text-white' : 'bg-white/5 border-white/10 text-white'}`}>
                {locked ? <Lock className="w-3.5 h-3.5" /> : <span className="text-sm font-black leading-none">{mark}{lvl}</span>}
                {!locked && <span className="text-[10px] leading-none text-yellow-300">{st ? '★'.repeat(st) + '☆'.repeat(3 - st) : saved?.level === lvl ? 'saved' : lvl === next ? 'play' : ''}</span>}
              </button>
            );
          })}
        </div>
        <p className="text-center text-white/60 text-xs mt-4">🔥 every 10th level is tough · 👑 every 50th is extra tough · new boards and squares as you go</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- screen

export default function TicTacToeScreen() {
  const [params, setParams] = useSearchParams();
  const nav = useGameNav(); // back buttons: one step, never out of SkrimChat (lib/gameNav.ts)
  const chatChallenge = readChallengeContext(params);
  const [progress, setProgress] = useState<Progress>(cachedProgress);
  const [saved, setSaved] = useState<LevelSave<SavedState> | null>(() => tttSave.local());
  const playing = Number(params.get('level')) || 0;
  const challengeLevel = Math.min(MAX_LEVEL, Math.max(0, Math.floor(Number(params.get('challenge')) || 0)));
  const challenge = challengeLevel ? { by: (params.get('by') || 'Your friend').slice(0, 24), moves: Math.max(1, Math.floor(Number(params.get('moves')) || 999)) } : null;
  useEffect(() => { loadProgress().then(setProgress); tttSave.load().then(setSaved); }, [playing]);
  if (chatChallenge || params.get('friends') === 'classic') return <TicTacToeClassicScreen />;
  if (params.get('friends') === '1' || params.get('party')) return <TicTacToeFriends />;
  const play = (lvl: number) => nav.openLevel({ level: String(lvl) });
  const toMap = () => nav.toMap();
  const lvl = challenge ? challengeLevel : playing;
  return (
    <div className="h-[100dvh] bg-[#070b14] flex flex-col overflow-hidden select-none">
      {lvl ? (
        <Game key={`${lvl}-${challenge ? 'c' : 'l'}`} level={lvl} challenge={challenge} progress={progress} saved={!challenge && saved?.level === lvl ? saved : null} onProgress={setProgress} onMap={toMap} onNext={() => play(Math.min(MAX_LEVEL, playing + 1))} />
      ) : (
        <>
          <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
            <button onClick={nav.exit} aria-label="Back" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <p className="text-white font-black text-lg">Tic Tac Toe ⚡</p>
            <div className="w-10" />
          </div>
          <LevelMap progress={progress} saved={saved} onPlay={play} onFriends={() => nav.openView({ friends: '1' })} />
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the game

function restore(level: number, sv: SavedState): State { return { ...(sv as unknown as State), cfg: levelConfig(level), events: [] }; }
function snapshot(s: State): SavedState { const { cfg: _c, events: _e, ...rest } = s; void _c; void _e; return JSON.parse(JSON.stringify(rest)) as SavedState; }

function Game({ level, challenge, progress, saved, onProgress, onMap, onNext }: {
  level: number; challenge: { by: string; moves: number } | null; progress: Progress; saved: LevelSave<SavedState> | null; onProgress: (p: Progress) => void; onMap: () => void; onNext: () => void;
}) {
  const unlocked = !!challenge || level <= Math.min(MAX_LEVEL, progress.highestLevel + 1);
  const theme = useMemo(() => themeFor(level), [level]);
  const resumedRef = useRef(!!saved);
  const attemptRef = useRef(challenge ? Math.floor(Math.random() * 1e6) : attemptOf(level));
  const stateRef = useRef<State>(saved ? restore(level, saved.state) : newGame(level, attemptRef.current));
  const cfg = stateRef.current.cfg;
  const bot = useMemo(() => botName(level), [level]);
  const clock = useRef(0);
  const botAt = useRef(-1);
  const holdUntil = useRef(0);
  const [hint, setHint] = useState(-1);
  const scoreSave = useGameScoreSession('tictactoe');
  const scoreSaveRef = useRef(scoreSave); scoreSaveRef.current = scoreSave;
  const [mode, setMode] = useState<ViewMode>(initialMode);
  const [rebuild, setRebuild] = useState(0);
  const switchMode = useCallback((m: ViewMode) => { setMode(m); try { localStorage.setItem(VIEW_KEY, m); } catch { /* ignore */ } }, []);
  const startedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const pausedRef = useRef(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(sfx.muted);
  const finishedRef = useRef(false);
  const autoRef = useRef(false);
  const autoRand = useRef(Math.random);
  const [banner, setBanner] = useState<null | { text: string; tone: string; id: number }>(null);
  const [result, setResult] = useState<null | { won: boolean; stars: number; score: number }>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [, force] = useState(0);
  const newFeatures = useMemo(() => { const seen = seenFeatures(); return featuresOf(cfg).filter((f) => !seen.has(f.key)); }, [cfg]);
  const gi = GOAL_INFO[cfg.goal];
  const say = (text: string, tone = 'text-white') => setBanner({ text, tone, id: Date.now() + Math.random() });

  const setPause = useCallback((p: boolean) => {
    const s = stateRef.current;
    if (p && (!startedRef.current || s.phase !== 'play')) return;
    pausedRef.current = p; setPaused(p);
    if (p && !finishedRef.current && !challenge && s.turn === 1) tttSave.save(level, snapshot(s), true);
  }, [level, challenge]);
  const begin = useCallback(() => {
    if (startedRef.current) return;
    startedRef.current = true; setStarted(true);
    markSeen(featuresOf(stateRef.current.cfg).map((f) => f.key));
    if (!challenge) scoreSaveRef.current.beginSession();
    sfx.play('tap');
    if (resumedRef.current) say('▶️ Continuing your saved game', 'text-emerald-300');
    else if (stateRef.current.turn === 2) say(`💜 ${bot} goes first`, 'text-purple-200');
    else say('⚡ You go first', 'text-cyan-200');
  }, [challenge, bot]);
  useQuickStart(begin); // Improvements round 11 (GAM-I01)
  const restart = useCallback(() => {
    if (!challenge) tttSave.clear();
    resumedRef.current = false;
    stateRef.current = newGame(level, attemptRef.current);
    botAt.current = -1; holdUntil.current = 0; setHint(-1);
    setRebuild((n) => n + 1);
    finishedRef.current = false;
    pausedRef.current = false; setPaused(false);
    startedRef.current = false; setStarted(false);
    setResult(null); setBanner(null);
    begin();
  }, [level, begin, challenge]);
  const finish = useCallback((s: State) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const won = s.phase === 'won', stars = starsFor(s), score = scoreOf(s);
    if (!challenge) {
      tttSave.clear();
      nextAttempt(level); attemptRef.current = attemptOf(level);
      if (score > 0) void scoreSaveRef.current.submitFinalScore(score, { level, won });
      if (won) void saveLevel(level, stars as 1 | 2 | 3, score).then(onProgress);
    }
    if (won) setTimeout(() => confetti({ particleCount: 160, spread: 90, origin: { y: 0.5 } }), 400);
    try { navigator.vibrate?.(won ? [20, 40, 20] : 140); } catch { /* ignore */ }
    setTimeout(() => setResult({ won, stars, score }), 1700);
  }, [level, onProgress, challenge]);

  // ---- your move
  const play = useCallback((c: number) => {
    const s = stateRef.current;
    if (!startedRef.current) { begin(); return; }
    if (pausedRef.current || s.phase !== 'play' || s.turn !== 1 || clock.current < holdUntil.current) return;
    if (!legalMoves(s).includes(c)) { sfx.play('mud'); return; }
    move(s, c); setHint(-1);
    try { navigator.vibrate?.(10); } catch { /* ignore */ }
    force((n) => n + 1);
  }, [begin]);
  const useHint = () => {
    const s = stateRef.current;
    if (!startedRef.current || s.turn !== 1 || s.phase !== 'play') return;
    const c = takeHint(s);
    if (c === null) { say('No hints left on this level', 'text-white/80'); return; }
    setHint(c); sfx.play('star'); force((n) => n + 1);
  };
  const toggleMute = () => { const m = !sfx.muted; sfx.setMuted(m); setMuted(m); };

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    const k = e.key;
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (k === 'p' || k === 'P' || k === 'Escape') { e.preventDefault(); setPause(!pausedRef.current); return; }
    if (k === 'r' || k === 'R') { e.preventDefault(); restart(); return; }
    if (k === 'm' || k === 'M') { e.preventDefault(); toggleMute(); return; }
    if (k === 'h' || k === 'H') { e.preventDefault(); useHint(); return; }
    if (result) { if (k === 'Enter' || k === ' ') { e.preventDefault(); if (result.won && level < MAX_LEVEL && !challenge) onNext(); else restart(); } return; }
    if (pausedRef.current) { if (k === ' ' || k === 'Enter') { e.preventDefault(); setPause(false); } return; }
    if ((k === ' ' || k === 'Enter') && !startedRef.current) { e.preventDefault(); begin(); }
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
    if (!challenge && startedRef.current && !finishedRef.current && s.phase === 'play' && s.turn === 1) tttSave.save(level, snapshot(s), true);
  }, [level, challenge]);

  // ---- per frame: the bot thinks, then plays; autoplay plays like a person
  const before = (now: number) => {
    const s = stateRef.current;
    if (!startedRef.current || s.phase !== 'play' || now < holdUntil.current) { botAt.current = -1; return; }
    if (s.turn === 2) {
      if (botAt.current < 0) { botAt.current = now + BOT_THINK + (s.cfg.n >= 6 || s.cfg.ultimate ? 0.2 : 0); force((n) => n + 1); }
      else if (now >= botAt.current) { botAt.current = -1; botMove(s); force((n) => n + 1); }
    } else if (autoRef.current && now >= holdUntil.current) {
      if (botAt.current < 0) botAt.current = now + 0.3;
      else if (now >= botAt.current) { botAt.current = -1; const c = humanMove(s, autoRand.current); if (c !== null) move(s, c); }
    }
  };
  const after = (now: number, evs: Ev[]) => {
    const s = stateRef.current;
    playEvents(evs, (p) => p === 1);
    for (const e of evs) {
      if (e.k === 'bomb') { say(`💣 Boom! ${e.cleared.length} mark${e.cleared.length === 1 ? '' : 's'} blown away`, 'text-orange-300'); try { navigator.vibrate?.([50, 30, 80]); } catch { /* ignore */ } }
      else if (e.k === 'swap') say(s.board[e.flipped] === 1 ? '🌀 Swap! A bot mark is now yours' : `🌀 ${bot} swapped one of your marks!`, 'text-violet-300');
      else if (e.k === 'unlock') say('🔓 A locked square opened', 'text-yellow-200');
      else if (e.k === 'sub' && e.p !== 3) say(e.p === 1 ? '🧩 You won a small board!' : `🧩 ${bot} won a small board`, e.p === 1 ? 'text-cyan-200' : 'text-purple-200');
      else if (e.k === 'line') say(e.p === 1 ? '⚡ Line complete!' : `💜 ${bot} got a line`, e.p === 1 ? 'text-cyan-200' : 'text-purple-200');
      else if (e.k === 'draw' && s.cfg.goal !== 'survive') say('🤝 Draw', 'text-white/80');
      else if (e.k === 'round') { holdUntil.current = now + 1.6; say(`${e.winner === 1 ? 'You won that game' : e.winner === 2 ? `${bot} won that game` : 'A draw'} · ${e.you}–${e.bot} · next game!`, 'text-yellow-200'); }
    }
    if (s.phase === 'play' && s.turn === 1 && !challenge && evs.some((e) => e.k === 'place')) tttSave.save(level, snapshot(s));
    if ((s.phase === 'won' || s.phase === 'lost') && !finishedRef.current) finish(s);
    force((n) => (n + 1) % 1e6);
  };
  const highlight = (): Highlight => {
    const s = stateRef.current;
    const allowed = s.cfg.ultimate && s.phase === 'play' && s.turn === 1 ? (s.next >= 0 && s.macro[s.next] === 0 ? [s.next] : [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((b) => s.macro[b] === 0)) : [];
    return { hint: s.turn === 1 ? hint : -1, allowed, legal: s.turn === 1 };
  };
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 1700); return () => clearTimeout(t); }, [banner]);

  // dev-only hook so the automated test player can play through the real screen
  useEffect(() => {
    if (!(import.meta as any).env?.DEV) return;
    (window as any).__ttt = {
      state: () => stateRef.current, start: begin, play, autoplay: (on: boolean) => { autoRef.current = on; if (on) begin(); }, retry: restart,
    };
    return () => { delete (window as any).__ttt; };
  }, [begin, restart, play]);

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
  const myTurn = s.phase === 'play' && s.turn === 1 && clock.current >= holdUntil.current;
  const left = movesLeft(s);
  const status = s.phase === 'won' ? '🏁 Mission complete!' : s.phase === 'lost' ? 'Game over' : !started ? '' : s.turn === 2 ? `💜 ${bot} is thinking…` : cfg.ultimate ? (s.next >= 0 && s.macro[s.next] === 0 ? '⚡ Your turn — play in the glowing small board' : '⚡ Your turn — any open small board') : '⚡ Your turn — tap a square';
  const myName = myPartyName();
  const challengeLink = `/games/tictactoe?challenge=${level}&moves=${s.yourMoves}&by=${encodeURIComponent(myName)}`;
  const beat = challenge && result?.won && s.yourMoves <= challenge.moves;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col pb-4">
      <div className="flex items-center justify-between px-3 pt-3 pb-2 shrink-0 gap-1">
        <button onClick={onMap} aria-label="Back to levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center shrink-0"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <div className="text-center min-w-0 flex-1">
          <p className="text-white font-black text-lg tracking-wide truncate">{challenge ? '⚔️ ' : cfg.superTough ? '👑 ' : cfg.tough ? '🔥 ' : ''}Level {level.toLocaleString('en-IN')}</p>
          <p className="text-cyan-300 text-[11px] font-bold truncate">{challenge ? `Beat ${challenge.by}: win in ${challenge.moves} moves or fewer` : `${gi.icon} ${gi.name} · ${BOARD_NAME[cfg.variant]} · ${theme.icon} ${theme.name}`}</p>
        </div>
        <div className="flex gap-1.5 shrink-0">
          <button onClick={toggleMute} aria-label={muted ? 'Sound on' : 'Sound off'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center">{muted ? <VolumeX className="w-4 h-4 text-white/60" /> : <Volume2 className="w-4 h-4 text-white" />}</button>
          <button onClick={() => setPause(!paused)} disabled={!started || !!result} aria-label={paused ? 'Resume' : 'Pause'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center disabled:opacity-30">
            {paused ? <Play className="w-4 h-4 text-white" /> : <Pause className="w-4 h-4 text-white" />}
          </button>
          <button onClick={restart} aria-label="Restart level" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><RotateCcw className="w-4 h-4 text-white" /></button>
          <button onClick={() => switchMode(mode === '3d' ? '2d' : '3d')} disabled={mode === '2d' && !hasWebGL()} aria-label={mode === '3d' ? 'Switch to 2D' : 'Switch to 3D'} title={mode === '3d' ? 'Switch to 2D' : 'Switch to 3D'}
            className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-[11px] font-black text-white disabled:opacity-30">{mode === '3d' ? '2D' : '3D'}</button>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-1.5 px-3 pb-2 text-[11px] font-bold shrink-0">
        <span className={`px-2.5 py-1 rounded-full bg-white/5 text-cyan-200 ${started && s.turn === 1 && s.phase === 'play' ? 'ring-1 ring-cyan-300/80 bg-cyan-500/10' : ''}`}>⚡ You{cfg.goal === 'match' ? ` · ${s.score.you}` : ''}</span>
        <span className={`px-2.5 py-1 rounded-full bg-white/5 text-purple-200 ${started && s.turn === 2 && s.phase === 'play' ? 'ring-1 ring-purple-300/80 bg-purple-500/10' : ''}`}>💜 🤖 {bot}{cfg.goal === 'match' ? ` · ${s.score.bot}` : ''}</span>
        <span className="px-2.5 py-1 rounded-full bg-white/5 text-white/70">{cfg.k} in a row</span>
        {cfg.goal === 'moves' && <span className={`px-2.5 py-1 rounded-full bg-white/5 ${left <= 2 ? 'text-red-300' : 'text-sky-300'}`}>⏱️ {left} moves left</span>}
        {challenge && <span className="px-2.5 py-1 rounded-full bg-white/5 text-orange-300">⚔️ {s.yourMoves} / {challenge.moves} moves</span>}
      </div>

      <div className="flex flex-col items-center px-3 shrink-0">
        <TttBoard stateRef={stateRef} clockRef={clock} pausedRef={pausedRef} theme={theme} mode={mode} onFail3d={() => switchMode('2d')} rebuild={rebuild}
          highlight={highlight} before={before} after={after} onTap={play}>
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
                <motion.p initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.2 }} className="text-cyan-300 text-sm font-black">{theme.icon} {theme.name} · {BOARD_NAME[cfg.variant]}</motion.p>
                <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.32 }}>
                  <p className="text-white text-base font-black">{gi.icon} {gi.name}</p>
                  <p className="text-white/85 text-[13px]">{challenge ? `${GOAL_TEXT[cfg.goal](cfg)} — in ${challenge.moves} moves or fewer.` : `${GOAL_TEXT[cfg.goal](cfg)}.`}</p>
                  <p className="text-sky-200/80 text-[11px] mt-0.5">You are ⚡ · 🤖 {bot} is 💜 · {cfg.youStart ? 'you go first' : `${bot} goes first`}</p>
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
                  onClick={begin} className="mt-1 px-7 py-3 rounded-2xl font-black text-black bg-gradient-to-r from-cyan-300 to-sky-400 active:scale-95">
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
        </TttBoard>

        <div className="w-full mt-2 flex flex-col items-center gap-2" style={{ maxWidth: 520 }}>
          {started && !result && (
            <div className={`w-fit max-w-full px-3 py-1.5 rounded-full text-[12px] font-black text-center ${myTurn ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-400/30' : 'bg-purple-500/15 text-purple-200 border border-purple-400/30'}`}>{status}</div>
          )}
          {started && !result && (
            <button onClick={useHint} disabled={!myTurn || s.hints <= 0} className="px-4 py-2 rounded-xl bg-amber-400/15 border border-amber-300/40 text-amber-200 text-xs font-black flex items-center gap-1.5 disabled:opacity-40">
              <Lightbulb className="w-4 h-4" /> Hint ({s.hints} left)
            </button>
          )}
          {!started && <button onClick={begin} className="px-8 py-4 rounded-2xl font-black text-black text-lg bg-gradient-to-r from-cyan-300 to-sky-400 active:scale-95">{resumedRef.current ? '▶ CONTINUE' : '⚡ START'}</button>}
          <p className="text-white/35 text-[10px] text-center hidden sm:block">⌨️ <b>H</b> hint · <b>M</b> sound · <b>P</b> pause · <b>R</b> restart</p>
        </div>
      </div>

      <AnimatePresence>
        {result && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.85, y: 30 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', damping: 16 }}
              className="bg-gradient-to-b from-[#10233a] to-[#070b14] border border-cyan-400/30 p-6 rounded-3xl max-w-xs w-full text-center shadow-2xl">
              {challenge ? (
                <>
                  <div className="text-5xl mb-2">{beat ? '🏆' : '⚔️'}</div>
                  <h3 className="text-2xl font-black text-white mb-1">{beat ? `You beat ${challenge.by}!` : `${challenge.by} wins this time`}</h3>
                  <p className="text-white/60 text-sm mb-3">{result.won ? `You: ${s.yourMoves} moves · ${challenge.by}: ${challenge.moves} moves` : 'You didn’t finish the mission this time.'}</p>
                </>
              ) : result.won ? (
                <>
                  <Trophy className="w-14 h-14 mx-auto text-yellow-400 mb-2" />
                  <p className="text-sm font-bold text-white/50 uppercase tracking-widest">Level {level.toLocaleString('en-IN')}</p>
                  <h3 className="text-3xl font-black text-white mb-1">Shabash! 🎉</h3>
                  {level < MAX_LEVEL && <p className="text-green-400 text-sm font-bold mb-1">You're now on Level {(level + 1).toLocaleString('en-IN')}</p>}
                  <motion.p initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.25, type: 'spring' }} className="text-3xl tracking-widest text-yellow-300 mb-1"><span className="sr-only">{result.stars} of 3 stars</span><span aria-hidden="true">{'★'.repeat(result.stars)}</span><span aria-hidden="true" className="text-white/20">{'☆'.repeat(3 - result.stars)}</span></motion.p>
                  <p className="text-white/50 text-xs mb-2">{s.yourMoves} moves · ★★★ in {cfg.star3} or fewer · ★★ in {cfg.star2}</p>
                </>
              ) : (
                <>
                  <div className="text-5xl mb-2">💜</div>
                  <p className="text-sm font-bold text-white/50 uppercase tracking-widest">Level {level.toLocaleString('en-IN')}</p>
                  <h3 className="text-2xl font-black text-red-400 mb-1">{cfg.goal === 'match' ? `${bot} won the match ${s.score.bot}–${s.score.you}` : cfg.goal === 'moves' && movesLeft(s) === 0 && !s.winLine ? 'Out of moves' : s.winLine ? `${bot} got ${cfg.ultimate ? 'three boards' : `${cfg.k} in a row`}` : 'A draw — you needed a win'}</h3>
                  <p className="text-white/60 text-xs mb-3">Tip: block the bot as soon as it has {Math.max(2, cfg.k - 2)} in a row with space on both sides, and try to make two threats at once.</p>
                </>
              )}
              {!challenge && (
                <div className="bg-black/30 rounded-2xl p-3 mb-4 border border-white/5 flex justify-around">
                  <div><div className="text-[10px] text-white/50 uppercase">Score</div><div className="text-lg font-black text-white">{result.score.toLocaleString('en-IN')}</div></div>
                  <div><div className="text-[10px] text-white/50 uppercase">Moves</div><div className="text-lg font-black text-cyan-300">{s.yourMoves}</div></div>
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
                  <button onClick={onNext} className="w-full py-3.5 font-black text-black bg-gradient-to-r from-cyan-300 to-sky-400 rounded-xl active:scale-95">PLAY LEVEL {(level + 1).toLocaleString('en-IN')} →</button>
                )}
                {!challenge && result.won && level >= MAX_LEVEL && <p className="text-lime-300 font-black text-sm">🎉 You've finished every level! 🎉</p>}
                {result.won && (
                  <button onClick={() => setInviteOpen(true)} className="w-full py-3 font-black text-white bg-gradient-to-r from-orange-500 to-pink-500 rounded-xl flex justify-center items-center gap-2 active:scale-95"><Swords className="w-4 h-4" /> CHALLENGE A FRIEND</button>
                )}
                {(!result.won || challenge) && (
                  <button onClick={restart} className="w-full py-3.5 font-black text-white bg-gradient-to-r from-[#7c3aed] to-[#06b6d4] rounded-xl flex justify-center items-center gap-2 active:scale-95"><RefreshCw className="w-4 h-4" /> TRY AGAIN</button>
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
      <GameInviteModal isOpen={inviteOpen} onClose={() => setInviteOpen(false)} gameId="tictactoe" gameLabel="Tic Tac Toe" gameEmoji="⚡"
        link={challengeLink} message={`⚔️ Can you beat me on Tic Tac Toe Level ${level}? I won in ${s.yourMoves} moves!`} />
    </div>
  );
}
