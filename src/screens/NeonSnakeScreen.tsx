/**
 * Snake: level-based, with real Indian snakes.
 *
 * Two views:
 * - Level map: continue, pages of 100 levels, stars, jump to a level, and
 *   pick your snake (more Indian snakes unlock as you level up).
 * - The game itself.
 *
 * All game rules live in lib/snake/engine.ts. The automated test player used
 * that same code to finish every level. Every level has a scene from India
 * (lib/snake/scenes.ts: village, city, Thar desert, Ladakh … with a real
 * district/state). Views: 3D (lib/snake/render3d.ts, Three.js, downloaded
 * only when used) or 2D (lib/snake/draw.ts); the 2D/3D button is saved.
 * The game only re-renders React when the numbers on screen change, not on
 * every tick.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, RotateCcw, Trophy, RefreshCw, Lock, Star, Pause, Play, MoveUp, MoveDown, MoveLeft, MoveRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { readChallengeContext, reportChallengeResult } from '../lib/challengeFlow';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import {
  levelConfig, MAX_LEVEL, newGame, POWER_ICON, SKINS, starsFor, tick, tickMs, timeLeft, turn, type Dir, type State,
} from '../lib/snake/engine';
import { C, drawFrame, drawSkinPreview, renderBoard } from '../lib/snake/draw';
import { cachedProgress, loadProgress, saveLevel, starsOf, type Progress } from '../lib/snake/progress';
import { sceneFor } from '../lib/snake/scenes';
import type { Snake3D } from '../lib/snake/render3d';
import { useGameNav } from '../lib/gameNav';
import { ViewWalletLink } from '../components/games/ViewWalletLink';
import { LevelRewardNote } from '../components/games/LevelRewardNote';
import { currentLevelProps, useScrollToCurrentLevel } from '../lib/games/round11';

const PAGE = 100;
const SKIN_KEY = 'snake_skin';
const VIEW_KEY = 'snake_view';
type ViewMode = '2d' | '3d';
function hasWebGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }
function initialMode(): ViewMode {
  try { const v = localStorage.getItem(VIEW_KEY); if (v === '2d') return '2d'; if (v === '3d') return hasWebGL() ? '3d' : '2d'; } catch { /* ignore */ }
  return hasWebGL() ? '3d' : '2d';
}

const unlockedSkins = (p: Progress) => SKINS.filter((s) => p.highestLevel >= s.unlockAt);
function savedSkin(p: Progress) {
  let id = 'cobra';
  try { id = localStorage.getItem(SKIN_KEY) || 'cobra'; } catch { /* ignore */ }
  return unlockedSkins(p).some((s) => s.id === id) ? id : 'cobra';
}

// ---------------------------------------------------------------- snake picker

function SkinCard({ id, name, note, locked, unlockAt, selected, onPick }: { id: string; name: string; note: string; locked: boolean; unlockAt: number; selected: boolean; onPick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext('2d')!;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    drawSkinPreview(ctx, id, 150, 54);
  }, [id]);
  return (
    <button onClick={onPick} disabled={locked}
      className={`shrink-0 w-[150px] rounded-2xl border p-2 text-left transition active:scale-95 ${selected ? 'border-[#00FF66] bg-[#00FF66]/10' : 'border-white/10 bg-white/5'} ${locked ? 'opacity-60' : ''}`}>
      <div className="relative">
        <canvas ref={ref} width={300} height={108} style={{ width: 150 - 16, height: 50, filter: locked ? 'grayscale(1) brightness(0.5)' : undefined }} />
        {locked && <div className="absolute inset-0 flex items-center justify-center"><Lock className="w-5 h-5 text-white/80" /></div>}
      </div>
      <p className="text-white text-[12px] font-black leading-tight mt-1">{name}</p>
      <p className="text-white/70 text-xs leading-tight">{locked ? 'Keep clearing levels to unlock' : selected ? '✓ Playing as this snake' : note}</p>
    </button>
  );
}

// ---------------------------------------------------------------- level map

function LevelMap({ progress, skin, onSkin, onPlay }: { progress: Progress; skin: string; onSkin: (id: string) => void; onPlay: (level: number) => void }) {
  useScrollToCurrentLevel(); // Improvements round 11 (GAM-I02)
  const next = Math.min(MAX_LEVEL, progress.highestLevel + 1);
  const [page, setPage] = useState(Math.floor((next - 1) / PAGE));
  // progress arrives from the server after the map opens: jump to the page with the next level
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
    setPage(Math.floor((lvl - 1) / PAGE));
    setJump('');
    onPlay(lvl);
  };
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--bottom-nav-h)+3rem)] w-full">
      <div className="max-w-xl mx-auto w-full">
        <div className="rounded-3xl bg-gradient-to-br from-[#00FF66]/15 to-[#00F0FF]/10 border border-white/10 p-4 mb-4 flex items-center gap-3">
          <div className="flex-1">
            <p className="text-white/60 text-xs font-bold uppercase tracking-widest">{progress.highestLevel >= MAX_LEVEL ? 'All levels done!' : 'Next up'}</p>
            <p className="text-white text-2xl font-black">Level {next.toLocaleString('en-IN')}</p>
            <p className="text-yellow-300 text-xs font-bold flex items-center gap-1 mt-0.5"><Star className="w-3 h-3 fill-yellow-300" /> {progress.totalStars.toLocaleString('en-IN')} {progress.totalStars === 1 ? 'star' : 'stars'} · {progress.highestLevel.toLocaleString('en-IN')} {progress.highestLevel === 1 ? 'level' : 'levels'} cleared</p>
          </div>
          <button onClick={() => onPlay(next)} className="btn-primary px-6">Play</button>
        </div>

        <p className="text-white/60 text-xs font-bold uppercase tracking-widest mb-2">Your snake</p>
        <div className="flex gap-2 overflow-x-auto pb-2 mb-3 -mx-1 px-1">
          {SKINS.map((s) => (
            <SkinCard key={s.id} id={s.id} name={s.name} note={s.note} unlockAt={s.unlockAt} locked={progress.highestLevel < s.unlockAt} selected={skin === s.id} onPick={() => onSkin(s.id)} />
          ))}
        </div>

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
            const locked = lvl > next;
            const st = starsOf(progress, lvl);
            const mark = lvl % 50 === 0 ? '👑' : lvl % 10 === 0 ? '🔥' : '';
            return (
              <button key={lvl} {...currentLevelProps(lvl === next)} disabled={locked} onClick={() => onPlay(lvl)} aria-label={`Level ${lvl}${locked ? ', locked' : lvl === next ? ', play next' : ''}`}
                className={`aspect-square rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition active:scale-95
                  ${locked ? 'bg-white/[0.02] border-white/5 text-white/20' : lvl === next ? 'bg-[#00FF66]/15 border-[#00FF66] text-white' : 'bg-white/5 border-white/10 text-white'}`}>
                {locked ? <Lock className="w-3.5 h-3.5" /> : <span className="text-sm font-black leading-none">{mark}{lvl}</span>}
                {!locked && <span className="text-[10px] leading-none text-yellow-300">{st ? '★'.repeat(st) + '☆'.repeat(3 - st) : lvl === next ? 'play' : ''}</span>}
              </button>
            );
          })}
        </div>
        <p className="text-center text-white/60 text-xs mt-4">🔥 every 10th level is tough (beat the clock) · 👑 every 50th is extra tough</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- screen

export default function NeonSnakeScreen() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const nav = useGameNav(); // back buttons: one step, never out of SkrimChat (lib/gameNav.ts)
  const challengeCtx = readChallengeContext(params);
  const [progress, setProgress] = useState<Progress>(cachedProgress);
  const [skin, setSkin] = useState(() => savedSkin(cachedProgress()));
  const playing = Number(params.get('level')) || 0;
  useEffect(() => { loadProgress().then(setProgress); }, []);

  const withLevel = (lvl: number | null) => {
    const p = new URLSearchParams(params);
    if (lvl) p.set('level', String(lvl)); else p.delete('level');
    return p;
  };
  const play = (lvl: number) => nav.openLevel(withLevel(lvl));
  const toMap = () => nav.toMap(withLevel(null));
  const pickSkin = (id: string) => { setSkin(id); try { localStorage.setItem(SKIN_KEY, id); } catch { /* ignore */ } };

  return (
    <div className="h-[100dvh] bg-[#080810] flex flex-col overflow-hidden select-none">
      {playing ? (
        <Game key={playing} level={playing} progress={progress} skin={skin} onProgress={setProgress} onMap={toMap}
          onNext={() => play(Math.min(MAX_LEVEL, playing + 1))}
          challenge={challengeCtx ? {
            name: challengeCtx.opponentName, toBeat: challengeCtx.scoreToBeat,
            send: (score: number) => { reportChallengeResult(challengeCtx, score); navigate(`/chat/${challengeCtx.chatId}`); },
          } : null} />
      ) : (
        <>
          <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
            <button onClick={nav.exit} aria-label="Back" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <p className="text-white font-black text-lg">Snake 🐍</p>
            <div className="w-10" />
          </div>
          {challengeCtx && (
            <div className="mx-4 mb-3 rounded-2xl border border-[#B026FF]/40 bg-[#B026FF]/10 px-3 py-2 text-xs text-white">
              ⚔️ {challengeCtx.opponentName} challenged you: beat <b>{challengeCtx.scoreToBeat}</b> points in a level!
            </div>
          )}
          <LevelMap progress={progress} skin={skin} onSkin={pickSkin} onPlay={play} />
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the game

interface Hud { status: State['status']; eaten: number; score: number; secs: number; shield: boolean; slow: boolean; double: boolean }
const hudOf = (s: State): Hud => ({
  status: s.status, eaten: s.eaten, score: s.score, secs: s.cfg.timeLimit ? Math.ceil((timeLeft(s) * s.cfg.speed) / 1000) : 0,
  shield: s.shield, slow: s.slow > 0, double: s.double > 0,
});
const sameHud = (a: Hud, b: Hud) => a.status === b.status && a.eaten === b.eaten && a.score === b.score && a.secs === b.secs && a.shield === b.shield && a.slow === b.slow && a.double === b.double;

const CAUSE_TEXT: Record<string, string> = {
  wall: 'You crashed into an obstacle.',
  edge: 'You hit the fence at the edge.',
  self: 'You bit your own body!',
  time: "Time's up! This is a tough level — eat faster. Every retry puts the food in new places.",
};

function Game({ level, progress, skin, onProgress, onMap, onNext, challenge }: {
  level: number; progress: Progress; skin: string; onProgress: (p: Progress) => void; onMap: () => void; onNext: () => void;
  challenge: { name: string; toBeat: number; send: (score: number) => void } | null;
}) {
  const unlocked = level <= Math.min(MAX_LEVEL, progress.highestLevel + 1);
  const cfg = useMemo(() => levelConfig(level), [level]);
  const scoreSave = useGameScoreSession('snake');
  const scoreSaveRef = useRef(scoreSave);
  scoreSaveRef.current = scoreSave;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const attemptRef = useRef(0);
  const stateRef = useRef<State>(newGame(level, 0));
  const ls = useMemo(() => sceneFor(level), [level]);
  const boardImg = useMemo(() => renderBoard(stateRef.current.board, level, cfg.edgesKill, ls), [level, cfg.edgesKill, ls]);
  // 2D / 3D view (3D is downloaded only when used; falls back to 2D if it fails)
  const [mode, setMode] = useState<ViewMode>(initialMode);
  const [loading3d, setLoading3d] = useState(false);
  const r3dRef = useRef<Snake3D | null>(null);
  const switchMode = useCallback((m: ViewMode) => { setMode(m); try { localStorage.setItem(VIEW_KEY, m); } catch { /* ignore */ } }, []);
  const pausedRef = useRef(false);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState<Hud>(() => hudOf(stateRef.current));
  const hudRef = useRef(hud);
  const autoRef = useRef<null | ((s: State) => Dir)>(null);
  const finishedRef = useRef(false);
  const [result, setResult] = useState<null | { won: boolean; stars: number; score: number; cause?: string; unlockedSkin?: string }>(null);

  const setPause = useCallback((p: boolean) => {
    const s = stateRef.current;
    if (p && s.status !== 'playing') return;
    pausedRef.current = p; setPaused(p);
  }, []);

  const restart = useCallback(() => {
    attemptRef.current += 1;
    stateRef.current = newGame(level, attemptRef.current);
    finishedRef.current = false;
    pausedRef.current = false; setPaused(false);
    setResult(null);
    const h = hudOf(stateRef.current); hudRef.current = h; setHud(h);
  }, [level]);

  const finish = useCallback((s: State) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const won = s.status === 'won';
    const stars = starsFor(s);
    if (s.score > 0) void scoreSaveRef.current.submitFinalScore(s.score, { level, won });
    let unlockedSkin: string | undefined;
    if (won) {
      confetti({ particleCount: 140, spread: 85, origin: { y: 0.6 } });
      const before = progress.highestLevel;
      unlockedSkin = SKINS.find((k) => k.unlockAt > before && k.unlockAt <= Math.max(before, level))?.name;
      void saveLevel(level, stars as 1 | 2 | 3, s.score).then(onProgress);
    }
    try { navigator.vibrate?.(won ? [20, 40, 20] : 120); } catch { /* ignore */ }
    setResult({ won, stars, score: s.score, cause: s.cause, unlockedSkin });
  }, [level, onProgress, progress.highestLevel]);
  const finishRef = useRef(finish);
  finishRef.current = finish;

  // ---- input
  const press = useCallback((d: Dir) => {
    const s = stateRef.current;
    if (pausedRef.current) return;
    const wasReady = s.status === 'ready';
    turn(s, d);
    if (wasReady && s.status === 'playing') scoreSaveRef.current.beginSession();
  }, []);

  useEffect(() => {
    const keys: Record<string, Dir> = { ArrowUp: 0, w: 0, W: 0, ArrowRight: 1, d: 1, D: 1, ArrowDown: 2, s: 2, S: 2, ArrowLeft: 3, a: 3, A: 3 };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'p' || e.key === 'P' || e.key === 'Escape') { e.preventDefault(); setPause(!pausedRef.current); return; }
      const d = keys[e.key];
      if (d !== undefined) { e.preventDefault(); press(d); }
    };
    const onHide = () => { if (document.hidden) setPause(true); };
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('blur', onHide);
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('blur', onHide); };
  }, [press, setPause]);

  // swipe anywhere on the board; several swipes in one touch all count
  const swipeRef = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => { swipeRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const onTouchMove = (e: React.TouchEvent) => {
    const o = swipeRef.current; if (!o) return;
    const dx = e.touches[0].clientX - o.x, dy = e.touches[0].clientY - o.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    press(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
    swipeRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  // ---- game loop: ticks at the level's speed, draws every frame
  useEffect(() => {
    const cv = canvasRef.current; if (!cv || !unlocked) return;
    const ctx = mode === '2d' ? cv.getContext('2d') : null;
    let raf = 0, last = performance.now(), hoodUntil = 0;
    const loop = (now: number) => {
      const s = stateRef.current;
      const ms = tickMs(s);
      if (s.status !== 'playing' || pausedRef.current) last = now;
      else {
        let n = 0;
        while (now - last >= ms && n < 3 && s.status === 'playing') {
          if (autoRef.current) turn(s, autoRef.current(s));
          tick(s);
          last += ms; n++;
          if (s.event === 'eat' || s.event === 'won') { hoodUntil = now + 450; try { navigator.vibrate?.(12); } catch { /* ignore */ } }
        }
        if (now - last > ms * 3) last = now;
      }
      const f = s.status === 'playing' && !pausedRef.current ? Math.min(1, (now - last) / ms) : 1;
      const hood = now < hoodUntil ? 1 : 0.15;
      if (ctx) {
        ctx.setTransform(cv.width / (s.N * C), 0, 0, cv.height / (s.N * C), 0, 0);
        drawFrame(ctx, s, boardImg, f, skin, now, hood, ls);
      } else if (r3dRef.current) {
        try { r3dRef.current.draw(s, f, now, hood); } catch { switchMode('2d'); }
      }
      const h = hudOf(s);
      if (!sameHud(h, hudRef.current)) { hudRef.current = h; setHud(h); }
      if ((s.status === 'won' || s.status === 'lost') && !finishedRef.current) finishRef.current(s);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [boardImg, skin, unlocked, mode, ls, switchMode]);

  // the 3D view: built for this level + snake; rebuilt when either changes
  useEffect(() => {
    if (mode !== '3d' || !unlocked) return;
    const cv = canvasRef.current; if (!cv) return;
    let cancelled = false;
    setLoading3d(true);
    import('../lib/snake/render3d').then(({ create3D }) => {
      if (cancelled) return;
      r3dRef.current = create3D(cv, { board: stateRef.current.board, level, edgesKill: cfg.edgesKill, ls, skin });
      setLoading3d(false);
    }).catch(() => { if (!cancelled) { setLoading3d(false); switchMode('2d'); } });
    return () => { cancelled = true; r3dRef.current?.dispose(); r3dRef.current = null; };
  }, [mode, unlocked, level, cfg.edgesKill, ls, skin, switchMode]);

  // dev-only hook so the automated test player can play through the real screen
  useEffect(() => {
    if (!(import.meta as any).env?.DEV) return;
    (window as any).__snake = {
      state: () => stateRef.current,
      press,
      autoplay: async (on: boolean) => {
        if (!on) { autoRef.current = null; return; }
        const { chooseDir } = await import('../lib/snake/autoPlayer');
        autoRef.current = (s: State) => chooseDir(s);
        if (stateRef.current.status === 'ready') press(stateRef.current.dir);
      },
      retry: restart,
    };
    return () => { delete (window as any).__snake; };
  }, [press, restart]);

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
  const dpad = (d: Dir, icon: React.ReactNode, label: string) => (
    <button aria-label={label} onPointerDown={(e) => { e.preventDefault(); press(d); }}
      className="w-16 h-16 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center text-white/60 active:bg-white/20 active:text-white">{icon}</button>
  );
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col pb-6">
      <div className="flex items-center justify-between px-4 pt-4 pb-2 shrink-0">
        <button onClick={onMap} aria-label="Back to levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <div className="text-center">
          <p className="text-white font-black text-lg tracking-wide">{cfg.superTough ? '👑 ' : cfg.tough ? '🔥 ' : ''}Level {level.toLocaleString('en-IN')}</p>
          <p className="text-[#00FF66] text-xs font-bold uppercase tracking-widest">Score {hud.score.toLocaleString('en-IN')}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setPause(!paused)} disabled={hud.status !== 'playing'} aria-label={paused ? 'Resume' : 'Pause'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center disabled:opacity-30">
            {paused ? <Play className="w-4 h-4 text-white" /> : <Pause className="w-4 h-4 text-white" />}
          </button>
          <button onClick={restart} aria-label="Restart level" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><RotateCcw className="w-4 h-4 text-white" /></button>
          <button onClick={() => switchMode(mode === '3d' ? '2d' : '3d')} disabled={mode === '2d' && !hasWebGL()} aria-label={mode === '3d' ? 'Switch to 2D' : 'Switch to 3D'} title={mode === '3d' ? 'Switch to 2D' : 'Switch to 3D'}
            className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-[11px] font-black text-white disabled:opacity-30">{mode === '3d' ? '2D' : '3D'}</button>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-2 px-4 pb-2 text-[11px] font-bold shrink-0">
        <span className="px-2.5 py-1 rounded-full bg-white/5 text-white/80">{ls.scene.food.emoji} {hud.eaten} / {cfg.goal}</span>
        <span className="px-2.5 py-1 rounded-full bg-white/5 text-white/80 max-w-[60vw] truncate">{ls.label} · {ls.scene.emoji} {ls.scene.name}</span>
        {cfg.timeLimit > 0 && (
          <span className={`px-2.5 py-1 rounded-full ${hud.secs <= 5 ? 'bg-red-500/20 text-red-300' : 'bg-yellow-500/15 text-yellow-300'}`}>
            {cfg.superTough ? '👑' : '🔥'} ⏱ {hud.secs}s
          </span>
        )}
        {hud.shield && <span className="px-2.5 py-1 rounded-full bg-purple-500/20 text-purple-300">{POWER_ICON.shield} Shield</span>}
        {hud.slow && <span className="px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-300">{POWER_ICON.slow} Slow-mo</span>}
        {hud.double && <span className="px-2.5 py-1 rounded-full bg-yellow-500/20 text-yellow-300">{POWER_ICON.double} Double points</span>}
      </div>

      <div className="flex flex-col items-center px-3 shrink-0">
        <div className="relative w-full aspect-square rounded-3xl overflow-hidden border border-white/10 shadow-2xl shadow-green-500/5"
          style={{ maxWidth: 'min(520px, calc(100dvh - 300px))', minWidth: 240, touchAction: 'none' }}
          onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={() => { swipeRef.current = null; }}>
          {mode === '2d'
            ? <canvas key="2d" ref={canvasRef} width={s.N * C * 2} height={s.N * C * 2} className="w-full h-full block" />
            : <canvas key="3d" ref={canvasRef} className="w-full h-full block" />}
          {loading3d && <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-white/80 text-sm font-bold">Loading 3D…</div>}

          {hud.status === 'ready' && !result && (
            <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center gap-2 p-4 text-center">
              <p className="text-white text-xl font-black">{cfg.superTough ? '👑 Extra tough level' : cfg.tough ? '🔥 Tough level' : `Level ${level.toLocaleString('en-IN')}`}</p>
              <p className="text-[#FFD54A] text-sm font-black">{ls.label}</p>
              <p className="text-white/60 text-xs -mt-1">{ls.scene.emoji} {ls.scene.name}</p>
              <p className="text-white/80 text-sm">Eat <b>{cfg.goal}</b> {ls.scene.food.emoji} {ls.scene.food.name}{cfg.timeLimit ? <> in <b>{Math.ceil((cfg.timeLimit * cfg.speed) / 1000)} seconds</b></> : ''}.</p>
              <p className="text-white/60 text-xs">{cfg.edgesKill ? '🚧 The edges are deadly.' : '🌀 Go off one edge to come out the other side.'}{cfg.mongooses ? ` ${ls.scene.danger.emoji} Watch out for the ${ls.scene.danger.name} on the red lane!` : ''}{cfg.foodLife ? ' ⏳ Food moves away if you are slow.' : ''}</p>
              {!challenge && <LevelRewardNote level={level} />}
              <button onClick={() => press(s.dir)} className="mt-2 px-6 py-3 rounded-2xl font-black text-black bg-gradient-to-r from-[#00FF66] to-[#00F0FF] active:scale-95">START</button>
              <p className="text-white/40 text-[11px]">or swipe / press an arrow</p>
            </div>
          )}
          {paused && !result && (
            <button onClick={() => setPause(false)} className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center gap-2">
              <Play className="w-12 h-12 text-white" />
              <span className="text-white font-black text-lg">Paused</span>
              <span className="text-white/50 text-xs">Tap to continue</span>
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <div />{dpad(0, <MoveUp />, 'Up')}<div />
          {dpad(3, <MoveLeft />, 'Left')}
          <div className="w-16 h-16 flex items-center justify-center"><div className="w-3 h-3 rounded-full bg-white/10" /></div>
          {dpad(1, <MoveRight />, 'Right')}
          <div />{dpad(2, <MoveDown />, 'Down')}<div />
        </div>
        <p className="text-white/30 text-[11px] mt-2 text-center px-4">Swipe on the board, tap the arrows, or use the arrow keys. Space pauses.</p>
      </div>

      <AnimatePresence>
        {result && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }}
              className="bg-gradient-to-b from-[#151525] to-[#0A0A15] border border-white/10 p-6 rounded-3xl max-w-xs w-full text-center shadow-2xl">
              {result.won ? (
                <>
                  <Trophy className="w-14 h-14 mx-auto text-yellow-400 mb-2" />
                  <p className="text-sm font-bold text-white/50 uppercase tracking-widest">Level {level.toLocaleString('en-IN')}</p>
                  <h3 className="text-2xl font-black text-white mb-1">LEVEL UP! 🎉</h3>
                  {level < MAX_LEVEL && <p className="text-[#00FF66] text-sm font-bold mb-1">You're now on Level {(level + 1).toLocaleString('en-IN')}</p>}
                  <p className="text-3xl tracking-widest text-yellow-300 mb-2"><span className="sr-only">{result.stars} of 3 stars</span><span aria-hidden="true">{'★'.repeat(result.stars)}</span><span aria-hidden="true" className="text-white/20">{'☆'.repeat(3 - result.stars)}</span></p>
                  {result.unlockedSkin && <p className="text-xs font-bold text-[#00FF66] bg-[#00FF66]/10 rounded-xl px-3 py-2 mb-2">🐍 New snake unlocked: {result.unlockedSkin}!</p>}
                </>
              ) : (
                <>
                  <div className="text-5xl mb-2">{result.cause === 'mongoose' ? ls.scene.danger.emoji : result.cause === 'time' ? '⏱' : '💥'}</div>
                  <p className="text-sm font-bold text-white/50 uppercase tracking-widest">Level {level.toLocaleString('en-IN')}</p>
                  <h3 className="text-2xl font-black text-red-500 mb-1">GAME OVER</h3>
                  <p className="text-white/60 text-xs mb-3">{result.cause === 'mongoose' ? `The ${ls.scene.danger.name} got you! Stay off the red lane when it comes.` : CAUSE_TEXT[result.cause || ''] || ''}</p>
                </>
              )}
              <div className="bg-black/30 rounded-2xl p-3 mb-4 border border-white/5 flex justify-around">
                <div><div className="text-[10px] text-white/50 uppercase">Score</div><div className="text-lg font-black text-white">{result.score.toLocaleString('en-IN')}</div></div>
                <div><div className="text-[10px] text-white/50 uppercase">Food</div><div className="text-lg font-black text-[#00FF66]">{hud.eaten}/{cfg.goal}</div></div>
                {result.score > 0 && (
                  <div><div className="text-[10px] text-white/50 uppercase">Coins</div><div className="text-lg font-black text-[#FFD54A]">
                    {scoreSave.saveState === 'saved' ? `+${(scoreSave.coinsAwarded ?? 0).toLocaleString('en-IN')}` : scoreSave.saveState === 'failed' ? '—' : '…'}
                    {scoreSave.saveState === 'saved' && <ViewWalletLink />}
                  </div></div>
                )}
              </div>
              {scoreSave.saveState === 'failed' && (
                <div className="text-red-400 text-[11px] bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2 mb-3">
                  {scoreSave.saveMessage}
                  {scoreSave.canRetry && <button onClick={() => scoreSave.retry(result.score)} className="ml-2 underline font-bold">Retry</button>}
                </div>
              )}
              <div className="flex flex-col gap-2.5">
                {challenge && (
                  <button onClick={() => challenge.send(result.score)} className="w-full py-3 font-black text-white bg-gradient-to-r from-[#B026FF] to-[#D869FF] rounded-xl active:scale-95">
                    Send result to {challenge.name} ({result.score} vs {challenge.toBeat})
                  </button>
                )}
                {result.won && level < MAX_LEVEL && (
                  <button onClick={onNext} className="w-full py-3.5 font-black text-black bg-gradient-to-r from-[#00FF66] to-[#00F0FF] rounded-xl active:scale-95">PLAY LEVEL {(level + 1).toLocaleString('en-IN')} →</button>
                )}
                {result.won && level >= MAX_LEVEL && <p className="text-[#00FF66] font-black text-sm">🎉 You've finished every level! 🎉</p>}
                {!result.won && (
                  <button onClick={restart} className="w-full py-3.5 font-black text-white bg-gradient-to-r from-[#FF4444] to-[#FFCC00] rounded-xl flex justify-center items-center gap-2 active:scale-95"><RefreshCw className="w-4 h-4" /> TRY AGAIN</button>
                )}
                <div className="flex gap-2">
                  {result.won && <button onClick={restart} className="flex-1 py-2.5 font-bold bg-white/5 border border-white/10 text-white/70 rounded-xl text-xs">Replay</button>}
                  <button onClick={onMap} className="flex-1 py-2.5 font-bold bg-white/5 border border-white/10 text-white/70 rounded-xl text-xs">All levels</button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
