/**
 * Gilli Danda, level-based, played like real gilli danda from Level 1.
 *
 * Two views:
 * - Level map: continue, pages of 100, go-to, stars.
 * - The game: TAP 1 picks your power (the meter swings) and pops the gilli
 *   out of its pit; TAP 2 strikes it in the air — the timing needle follows
 *   the gilli (orange = PERFECT). It really flies (wind, trees, walls,
 *   carts, buffaloes, puddles, fielders who catch) and the distance is where
 *   it stops, in danda lengths (1 danda = 2 m). Goals: TOTAL distance,
 *   LONGEST hit, or stop in the GOLD ZONE.
 *
 * Rules: lib/gilli/engine.ts (fixed 1/60 s ticks; the test player — which
 * plays like a careful human, a little off on every tap — used the same code
 * to finish every level). Every level has a place from India
 * (lib/gilli/theme.ts). Views: 3D (lib/gilli/render3d.ts, downloaded only
 * when used) or 2D (lib/gilli/draw.ts); the 2D/3D button is saved on the
 * device; no WebGL / any 3D error → 2D.
 *
 * Controls: tap anywhere on the ground, or Space/Enter. P/Esc pause,
 * R restart, Enter on the result card = next level / try again.
 * Coins/leaderboard: one score session per level attempt.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, RotateCcw, Trophy, RefreshCw, Lock, Star, Pause, Play } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import { DANDA, goalProgress, levelConfig, MAX_LEVEL, meterAt, needleAt, newGame, starsFor, tap, tick, type State } from '../lib/gilli/engine';
import type { Gilli3D } from '../lib/gilli/render3d';
import { themeFor } from '../lib/gilli/theme';
import { addEffects, drawFrame, freshView, H, stepEffects, W, type View } from '../lib/gilli/draw';
import { cachedProgress, loadProgress, saveLevel, starsOf, type Progress } from '../lib/gilli/progress';
import { useGameNav } from '../lib/gameNav';
import { ViewWalletLink } from '../components/games/ViewWalletLink';
import { LevelRewardNote } from '../components/games/LevelRewardNote';
import { currentLevelProps, useScrollToCurrentLevel } from '../lib/games/round11';

const PAGE = 100;
const VIEW_KEY = 'gilli_view';
type ViewMode = '3d' | '2d';
function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
function initialMode(): ViewMode {
  try { const v = localStorage.getItem(VIEW_KEY); if (v === '2d') return '2d'; if (v === '3d') return hasWebGL() ? '3d' : '2d'; } catch { /* ignore */ }
  return hasWebGL() ? '3d' : '2d';
}
const isTouch = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
const danda = (m: number) => Math.round(m / DANDA);
const GOAL_INFO = {
  total: { icon: '➕', name: 'Total distance', text: (c: ReturnType<typeof levelConfig>) => `Add up ${danda(c.target)} danda in ${c.hits} hits` },
  longest: { icon: '🎯', name: 'Longest hit', text: (c: ReturnType<typeof levelConfig>) => `One hit past ${danda(c.target)} danda (${c.hits} tries)` },
  zone: { icon: '🟨', name: 'Gold zone', text: (c: ReturnType<typeof levelConfig>) => `Stop the gilli in the gold zone (${danda(c.zoneFrom)}–${danda(c.zoneTo)} danda), ${c.hits} tries` },
} as const;
const windText = (w: number) => (Math.abs(w) < 0.15 ? '😌 No wind' : `${w > 0 ? '🍃 Tailwind' : '🌬️ Headwind'} ${Math.abs(w) > 1.8 ? '(strong)' : ''}`.trim());

// ---------------------------------------------------------------- level map

function LevelMap({ progress, onPlay }: { progress: Progress; onPlay: (level: number) => void }) {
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
  const th = themeFor(next), gi = GOAL_INFO[levelConfig(next).goal];
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--bottom-nav-h)+3rem)] w-full">
      <div className="max-w-xl mx-auto w-full">
        <div className="rounded-3xl bg-gradient-to-br from-orange-600/30 to-amber-400/10 border border-white/10 p-4 mb-4 flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-white/60 text-xs font-bold uppercase tracking-widest">{progress.highestLevel >= MAX_LEVEL ? 'All levels done!' : 'Next up'}</p>
            <p className="text-white text-2xl font-black">Level {next.toLocaleString('en-IN')}</p>
            <p className="text-white/60 text-xs font-bold truncate">{gi.icon} {gi.name} · {th.info.icon} {th.info.name}</p>
            <p className="text-yellow-300 text-xs font-bold flex items-center gap-1 mt-0.5"><Star className="w-3 h-3 fill-yellow-300" /> {progress.totalStars.toLocaleString('en-IN')} {progress.totalStars === 1 ? 'star' : 'stars'} · {progress.highestLevel.toLocaleString('en-IN')} {progress.highestLevel === 1 ? 'level' : 'levels'} cleared</p>
          </div>
          <button onClick={() => onPlay(next)} className="btn-primary px-6">Play</button>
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
            const locked = lvl > next, st = starsOf(progress, lvl);
            const mark = lvl % 50 === 0 ? '👑' : lvl % 10 === 0 ? '🔥' : '';
            return (
              <button key={lvl} {...currentLevelProps(lvl === next)} disabled={locked} onClick={() => onPlay(lvl)} aria-label={`Level ${lvl}${locked ? ', locked' : st ? `, ${st} of 3 stars` : lvl === next ? ', play next' : ''}`}
                className={`aspect-square rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition active:scale-95
                  ${locked ? 'bg-white/[0.02] border-white/5 text-white/20' : lvl === next ? 'bg-orange-500/15 border-orange-400 text-white' : 'bg-white/5 border-white/10 text-white'}`}>
                {locked ? <Lock className="w-3.5 h-3.5" /> : <span className="text-sm font-black leading-none">{mark}{lvl}</span>}
                {!locked && <span className="text-[10px] leading-none text-yellow-300">{st ? '★'.repeat(st) + '☆'.repeat(3 - st) : lvl === next ? 'play' : ''}</span>}
              </button>
            );
          })}
        </div>
        <p className="text-center text-white/60 text-xs mt-4">🔥 every 10th level is tough · 👑 every 50th is extra tough · a new place every 10 levels</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- screen

export default function GilliDandaGameScreen() {
  const [params, setParams] = useSearchParams();
  const nav = useGameNav(); // back buttons: one step, never out of SkrimChat (lib/gameNav.ts)
  const [progress, setProgress] = useState<Progress>(cachedProgress);
  const playing = Number(params.get('level')) || 0;
  useEffect(() => { loadProgress().then(setProgress); }, []);
  const play = (lvl: number) => nav.openLevel({ level: String(lvl) });
  const toMap = () => nav.toMap();
  return (
    <div className="h-[100dvh] bg-[#100b07] flex flex-col overflow-hidden select-none">
      {playing ? (
        <Game key={playing} level={playing} progress={progress} onProgress={setProgress} onMap={toMap} onNext={() => play(Math.min(MAX_LEVEL, playing + 1))} />
      ) : (
        <>
          <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
            <button onClick={nav.exit} aria-label="Back" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <p className="text-white font-black text-lg">Gilli Danda 🪵</p>
            <div className="w-10" />
          </div>
          <LevelMap progress={progress} onPlay={play} />
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the game

interface Hud { phase: State['phase']; hit: number; done: number; progress: number; score: number; banner: string }
function bannerOf(s: State): string {
  const r = s.results[s.hit];
  if (s.phase === 'fly' && s.rating) return s.rating === 'PERFECT' ? 'PERFECT! 🔥' : s.rating === 'GOOD' ? 'Good hit!' : 'Edge…';
  if (s.phase !== 'done' || !r) return '';
  if (r.rating === 'MISS') return 'Missed! ❌';
  if (r.caught) return 'Caught! 🙌 0 danda';
  return `${r.inZone ? '🟨 In the zone! ' : ''}${danda(r.distance)} danda · ${Math.round(r.distance)} m${r.blocked ? ' (blocked)' : ''}`;
}
const hudOf = (s: State): Hud => ({ phase: s.phase, hit: s.hit, done: s.results.length, progress: goalProgress(s), score: s.score, banner: bannerOf(s) });
const sameHud = (a: Hud, b: Hud) => (Object.keys(a) as (keyof Hud)[]).every((k) => a[k] === b[k]);

function Game({ level, progress, onProgress, onMap, onNext }: {
  level: number; progress: Progress; onProgress: (p: Progress) => void; onMap: () => void; onNext: () => void;
}) {
  const unlocked = level <= Math.min(MAX_LEVEL, progress.highestLevel + 1);
  const cfg = useMemo(() => levelConfig(level), [level]);
  const theme = useMemo(() => themeFor(level), [level]);
  const stateRef = useRef<State>(newGame(level));
  const scoreSave = useGameScoreSession('gilli');
  const scoreSaveRef = useRef(scoreSave); scoreSaveRef.current = scoreSave;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<View>(freshView());
  const meterRef = useRef<HTMLDivElement>(null);
  const needleRef = useRef<HTMLDivElement>(null);
  const barsRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<ViewMode>(initialMode);
  const r3dRef = useRef<Gilli3D | null>(null);
  const [loading3d, setLoading3d] = useState(false);
  const switchMode = useCallback((m: ViewMode) => { setMode(m); try { localStorage.setItem(VIEW_KEY, m); } catch { /* ignore */ } }, []);
  const startedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const pausedRef = useRef(false);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState<Hud>(() => hudOf(stateRef.current));
  const hudRef = useRef(hud);
  const finishedRef = useRef(false);
  const autoRef = useRef<null | ((s: State) => void)>(null);
  const [result, setResult] = useState<null | { won: boolean; stars: number; score: number }>(null);
  const gi = GOAL_INFO[cfg.goal];

  const setPause = useCallback((p: boolean) => {
    const s = stateRef.current;
    if (p && (!startedRef.current || s.phase === 'won' || s.phase === 'lost')) return;
    pausedRef.current = p; setPaused(p);
  }, []);
  const begin = useCallback(() => {
    if (startedRef.current) return;
    startedRef.current = true; setStarted(true);
    scoreSaveRef.current.beginSession();
  }, []);
  const restart = useCallback(() => {
    stateRef.current = newGame(level);
    viewRef.current = freshView();
    finishedRef.current = false;
    pausedRef.current = false; setPaused(false);
    startedRef.current = false; setStarted(false);
    setResult(null);
    const h = hudOf(stateRef.current); hudRef.current = h; setHud(h);
    begin();
  }, [level, begin]);
  const finish = useCallback((s: State) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const won = s.phase === 'won';
    const stars = starsFor(s);
    if (s.score > 0) void scoreSaveRef.current.submitFinalScore(s.score, { level, won });
    if (won) {
      confetti({ particleCount: 150, spread: 85, origin: { y: 0.55 } });
      void saveLevel(level, stars as 1 | 2 | 3, s.score).then(onProgress);
    }
    try { navigator.vibrate?.(won ? [20, 40, 20] : 140); } catch { /* ignore */ }
    setResult({ won, stars, score: s.score });
  }, [level, onProgress]);
  const finishRef = useRef(finish); finishRef.current = finish;

  const doTap = useCallback(() => {
    if (!startedRef.current) { begin(); return; }
    if (pausedRef.current || finishedRef.current) return;
    const s = stateRef.current;
    if (s.phase === 'aim' || s.phase === 'pop') { tap(s); try { navigator.vibrate?.((s.phase as State['phase']) === 'fly' ? 25 : 10); } catch { /* ignore */ } }
  }, [begin]);

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    const k = e.key;
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    const press = () => e.preventDefault();
    if (k === 'p' || k === 'P' || k === 'Escape') { press(); setPause(!pausedRef.current); return; }
    if (k === 'r' || k === 'R') { press(); restart(); return; }
    if (result) { if (k === 'Enter' || k === ' ') { press(); if (result.won && level < MAX_LEVEL) onNext(); else restart(); } return; }
    if (pausedRef.current) { if (k === 'Enter' || k === ' ') { press(); setPause(false); } return; }
    if (k === ' ' || k === 'Enter' || k === 'ArrowUp') { press(); if (!e.repeat) doTap(); }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyRef.current(e);
    const onHide = () => { if (document.hidden) setPause(true); };
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('blur', onHide);
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('blur', onHide); };
  }, [setPause]);

  // ---- the 3D view (downloaded when used; falls back to 2D)
  useEffect(() => {
    if (mode !== '3d' || !unlocked) return;
    const cv = canvasRef.current; if (!cv) return;
    let cancelled = false;
    setLoading3d(true);
    import('../lib/gilli/render3d').then(({ create3D }) => {
      if (cancelled) return;
      r3dRef.current = create3D(cv, stateRef.current, theme);
      setLoading3d(false);
    }).catch(() => { if (!cancelled) { setLoading3d(false); switchMode('2d'); } });
    return () => { cancelled = true; r3dRef.current?.dispose(); r3dRef.current = null; };
  }, [mode, unlocked, theme, switchMode]);

  // ---- game loop: fixed 1/60 s ticks (paused when the app is hidden), drawn every frame
  useEffect(() => {
    const cv = canvasRef.current; if (!cv || !unlocked) return;
    const ctx = mode === '2d' ? cv.getContext('2d') : null;
    let raf = 0, last = performance.now(), acc = 0;
    const loop = (now: number) => {
      const s = stateRef.current, view = viewRef.current;
      const dt = Math.min(100, now - last); last = now;
      if (startedRef.current && !pausedRef.current && s.phase !== 'won' && s.phase !== 'lost') {
        acc += dt;
        while (acc >= 1000 / 60) {
          acc -= 1000 / 60;
          autoRef.current?.(s);
          tick(s);
          if (s.effects.length) { addEffects(s, view); s.effects.length = 0; }
          if ((s.phase as string) === 'won' || (s.phase as string) === 'lost') break;
        }
      } else acc = 0;
      stepEffects(view);
      if (ctx) { ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); drawFrame(ctx, s, theme, view, now); }
      else if (r3dRef.current) { try { r3dRef.current.draw(s, now); } catch { r3dRef.current = null; switchMode('2d'); } }
      // meters (direct DOM, no re-render)
      const showBars = startedRef.current && (s.phase === 'aim' || s.phase === 'pop');
      if (barsRef.current) barsRef.current.style.opacity = showBars ? '1' : '0';
      if (meterRef.current) meterRef.current.style.width = `${(s.phase === 'aim' ? meterAt(s) : s.power) * 100}%`;
      if (needleRef.current) needleRef.current.style.left = `${(s.phase === 'pop' ? needleAt(s) : 0) * 100}%`;
      const h = hudOf(s);
      if (!sameHud(h, hudRef.current)) { hudRef.current = h; setHud(h); }
      if ((s.phase === 'won' || s.phase === 'lost') && !finishedRef.current) finishRef.current(s);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [theme, unlocked, mode, switchMode]);

  // dev-only hook so the automated test player can play through the real screen
  useEffect(() => {
    if (!(import.meta as any).env?.DEV) return;
    (window as any).__gilli = {
      state: () => stateRef.current,
      start: begin,
      tap: doTap,
      autoplay: async (on: boolean) => {
        if (!on) { autoRef.current = null; return; }
        const { bestHit } = await import('../lib/gilli/autoPlayer');
        let plan: { power: number; needle: number } | null = null;
        autoRef.current = (s: State) => {
          if (s.phase === 'aim') { if (!plan) plan = bestHit(s); if (Math.abs(meterAt(s) - plan.power) < 0.03) tap(s); }
          else if (s.phase === 'pop' && plan) { if (needleAt(s) >= plan.needle) { tap(s); plan = null; } }
        };
        begin();
      },
      retry: restart,
    };
    return () => { delete (window as any).__gilli; };
  }, [begin, restart, doTap]);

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

  const touch = isTouch();
  const s = stateRef.current;
  const hitsDots = Array.from({ length: cfg.hits }, (_, i) => (i < hud.done ? '●' : '○')).join('');
  const goalText = cfg.goal === 'zone' ? (hud.progress >= 1 ? '🟨 In the zone!' : `🟨 ${danda(cfg.zoneFrom)}–${danda(cfg.zoneTo)} danda`) : `${gi.icon} ${danda(hud.progress)} / ${danda(cfg.target)} danda`;
  const wind = cfg.winds[Math.min(hud.hit, cfg.hits - 1)] ?? 0;
  const hint = hud.phase === 'aim' ? (touch ? 'Tap to pop the gilli — the power bar picks how hard' : 'Space: pop the gilli (the power bar picks how hard)') : hud.phase === 'pop' ? 'Tap again to strike — orange is PERFECT!' : '';
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col pb-6">
      <div className="flex items-center justify-between px-4 pt-3 pb-2 shrink-0">
        <button onClick={onMap} aria-label="Back to levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <div className="text-center min-w-0">
          <p className="text-white font-black text-lg tracking-wide">{cfg.superTough ? '👑 ' : cfg.tough ? '🔥 ' : ''}Level {level.toLocaleString('en-IN')}</p>
          <p className="text-amber-300 text-[11px] font-bold truncate">{gi.icon} {gi.name} · {theme.info.icon} {theme.info.name}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setPause(!paused)} disabled={!started || !!result} aria-label={paused ? 'Resume' : 'Pause'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center disabled:opacity-30">
            {paused ? <Play className="w-4 h-4 text-white" /> : <Pause className="w-4 h-4 text-white" />}
          </button>
          <button onClick={restart} aria-label="Restart level" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><RotateCcw className="w-4 h-4 text-white" /></button>
          <button onClick={() => switchMode(mode === '3d' ? '2d' : '3d')} disabled={mode === '2d' && !hasWebGL()} aria-label={mode === '3d' ? 'Switch to 2D' : 'Switch to 3D'} title={mode === '3d' ? 'Switch to 2D' : 'Switch to 3D'}
            className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-[11px] font-black text-white disabled:opacity-30">{mode === '3d' ? '2D' : '3D'}</button>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-2 px-4 pb-2 text-[11px] font-bold shrink-0">
        <span className="px-2.5 py-1 rounded-full bg-white/5 text-white/80">Score {hud.score}</span>
        <span className="px-2.5 py-1 rounded-full bg-white/5 text-white/90">{goalText}</span>
        <span className="px-2.5 py-1 rounded-full bg-white/5 text-sky-300">Hits {hitsDots}</span>
        <span className="px-2.5 py-1 rounded-full bg-white/5 text-cyan-300">{windText(wind)}</span>
        <span className="px-2.5 py-1 rounded-full bg-white/5 text-white/70 max-w-[70vw] truncate">{theme.label}</span>
      </div>

      <div className="flex flex-col items-center px-3 shrink-0">
        <div className="relative w-full rounded-3xl overflow-hidden border border-white/10 shadow-2xl" style={{ maxWidth: 'min(440px, calc((100dvh - 230px) * 0.6667))', aspectRatio: '2 / 3', touchAction: 'none' }}
          onPointerDown={(e) => { e.preventDefault(); doTap(); }}>
          {mode === '2d'
            ? <canvas key="2d" ref={canvasRef} width={W * 2} height={H * 2} className="w-full h-full block" />
            : <canvas key="3d" ref={canvasRef} className="w-full h-full block" />}
          {loading3d && <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-white text-sm font-bold">Loading 3D…</div>}
          {/* power meter + timing bar */}
          <div ref={barsRef} className="absolute left-4 right-4 bottom-4 flex flex-col gap-2 pointer-events-none transition-opacity" style={{ opacity: 0 }}>
            <div>
              <p className="text-center text-white text-[11px] font-black mb-1" style={{ textShadow: '0 1px 3px #000' }}>💪 Power</p>
              <div className="relative h-3.5 rounded-full bg-black/50 border border-white/30 overflow-hidden">
                <div ref={meterRef} className="absolute left-0 top-0 bottom-0 bg-gradient-to-r from-green-400 via-yellow-400 to-red-500" style={{ width: '0%' }} />
              </div>
            </div>
            <div>
              <p className="text-center text-white text-[11px] font-black mb-1" style={{ textShadow: '0 1px 3px #000' }}>⚡ Timing — strike in the orange!</p>
              <div className="relative h-4 rounded-full bg-black/50 border border-white/30 overflow-hidden">
                <div className="absolute top-0 bottom-0 bg-sky-400/50" style={{ left: '33%', right: '33%' }} />
                <div className="absolute top-0 bottom-0 bg-amber-500" style={{ left: '44%', right: '44%' }} />
                <div ref={needleRef} className="absolute -top-0.5 -bottom-0.5 w-1.5 -ml-[3px] bg-white rounded" style={{ left: '0%', boxShadow: '0 0 8px #fff' }} />
              </div>
            </div>
            {hint && <p className="text-center text-white/90 text-[11px] font-bold" style={{ textShadow: '0 1px 3px #000' }}>{hint}</p>}
          </div>
          {hud.banner && started && !result && (
            <div className="absolute left-1/2 top-[18%] -translate-x-1/2 px-4 py-2 rounded-2xl bg-black/55 text-amber-300 text-lg font-black whitespace-nowrap pointer-events-none border border-amber-400/40">{hud.banner}</div>
          )}
          {!started && !result && (
            <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center gap-2 p-5 text-center">
              <p className="text-white text-xl font-black">{cfg.superTough ? '👑 Extra tough level' : cfg.tough ? '🔥 Tough level' : `Level ${level.toLocaleString('en-IN')}`}</p>
              <p className="text-[#FFD54A] text-sm font-black">{theme.label}</p>
              <p className="text-white/60 text-xs -mt-1">{theme.info.icon} {theme.info.name}</p>
              <p className="text-white text-base font-black mt-1">{gi.icon} {gi.name}</p>
              <p className="text-white/85 text-[13px]">{gi.text(cfg)}.</p>
              <p className="text-white/60 text-[11px] leading-snug">Tap 1 pops the gilli (power bar), tap 2 strikes it — early = low & flat, late = high.
                {[cfg.winds.some((w) => Math.abs(w) > 0.15) ? ' 🍃 Wind.' : '', cfg.obstacles.length ? ' 🌳 Things in the way.' : '', cfg.fielders.length ? ' 🙌 Fielders catch the gilli!' : '', cfg.puddles.length ? ' 💧 Puddles stop it rolling.' : ''].join('')}</p>
              <LevelRewardNote level={level} />
              <button onClick={(e) => { e.stopPropagation(); begin(); }} className="mt-2 px-7 py-3 rounded-2xl font-black text-black bg-gradient-to-r from-amber-400 to-orange-500 active:scale-95">LET'S PLAY</button>
              {!touch && <p className="text-white/45 text-[11px]">or press Enter · {mode === '3d' ? '3D view' : '2D view'}</p>}
            </div>
          )}
          {paused && !result && (
            <button onClick={(e) => { e.stopPropagation(); setPause(false); }} className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center gap-2">
              <Play className="w-12 h-12 text-white" />
              <span className="text-white font-black text-lg">Paused</span>
              <span className="text-white/50 text-xs">Tap to continue</span>
            </button>
          )}
        </div>
        <p className="text-white/40 text-[11px] text-center px-4 mt-3 leading-relaxed">
          {touch ? 'Tap once to pop the gilli, tap again to strike it in the air.' : <>⌨️ <b>Space</b> pop, then <b>Space</b> strike · <b>P</b> pause · <b>R</b> restart — or click the ground</>}
        </p>
      </div>

      <AnimatePresence>
        {result && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }}
              className="bg-gradient-to-b from-[#2a1a10] to-[#120c08] border border-orange-500/30 p-6 rounded-3xl max-w-xs w-full text-center shadow-2xl">
              {result.won ? (
                <>
                  <Trophy className="w-14 h-14 mx-auto text-yellow-400 mb-2" />
                  <p className="text-sm font-bold text-white/50 uppercase tracking-widest">Level {level.toLocaleString('en-IN')}</p>
                  <h3 className="text-3xl font-black text-white mb-1">Shabash! 🎉</h3>
                  {level < MAX_LEVEL && <p className="text-green-400 text-sm font-bold mb-1">You're now on Level {(level + 1).toLocaleString('en-IN')}</p>}
                  <p className="text-3xl tracking-widest text-yellow-300 mb-2"><span className="sr-only">{result.stars} of 3 stars</span><span aria-hidden="true">{'★'.repeat(result.stars)}</span><span aria-hidden="true" className="text-white/20">{'☆'.repeat(3 - result.stars)}</span></p>
                </>
              ) : (
                <>
                  <div className="text-5xl mb-2">🪵</div>
                  <p className="text-sm font-bold text-white/50 uppercase tracking-widest">Level {level.toLocaleString('en-IN')}</p>
                  <h3 className="text-2xl font-black text-red-500 mb-1">Not this time!</h3>
                  <p className="text-white/60 text-xs mb-3">{cfg.goal === 'zone' ? 'Use less power — the gilli rolls a little after landing.' : 'Strike near the top of the jump (orange) and use full power.'}{cfg.fielders.length ? ' Fielders only run a few steps — land it in the gaps.' : ''}</p>
                </>
              )}
              <div className="bg-black/30 rounded-2xl p-3 mb-4 border border-white/5 flex justify-around">
                <div><div className="text-[10px] text-white/50 uppercase">Score</div><div className="text-lg font-black text-white">{result.score.toLocaleString('en-IN')}</div></div>
                <div><div className="text-[10px] text-white/50 uppercase">{cfg.goal === 'zone' ? 'Hits' : 'Danda'}</div><div className="text-lg font-black text-amber-300">{cfg.goal === 'zone' ? `${s.results.length}/${cfg.hits}` : danda(goalProgress(s))}</div></div>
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
                {result.won && level < MAX_LEVEL && (
                  <button onClick={onNext} className="w-full py-3.5 font-black text-black bg-gradient-to-r from-amber-400 to-orange-500 rounded-xl active:scale-95">PLAY LEVEL {(level + 1).toLocaleString('en-IN')} →</button>
                )}
                {result.won && level >= MAX_LEVEL && <p className="text-amber-300 font-black text-sm">🎉 You've finished every level! 🎉</p>}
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

