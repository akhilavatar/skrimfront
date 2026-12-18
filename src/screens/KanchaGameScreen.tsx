/**
 * Kancha Strike (goli / gotilu / kanche — glass marbles), level-based, played
 * like real kancha from Level 1.
 *
 * Two views:
 * - Level map: continue, pages of 100, go-to, stars.
 * - The game: flick your striker goli; shoot again from wherever it stops.
 *   Three ways to play, mixed through the levels: CIRCLE (knock every goli
 *   out), PIT / gacchi (roll golis into the hole), RAJA (knock the golden
 *   Raja out without touching the others first).
 *
 * Rules: lib/kancha/engine.ts (fixed 1/60 s ticks with small sub-steps; the
 * test player used the same code to finish every level). Every level has a
 * place from India (lib/kancha/theme.ts). Views: 3D (lib/kancha/render3d.ts,
 * downloaded only when used) or 2D (lib/kancha/draw.ts); the 2D/3D button
 * is saved on the device; no WebGL / any 3D error → 2D.
 *
 * Controls — touch/mouse: pull back from ANYWHERE on the ground and let go.
 * Keyboard: ←/→ aim (Shift = fine), ↑/↓ power, Space/Enter shoot, P/Esc
 * pause, R restart, Enter on the result card = next level / try again.
 * Coins/leaderboard: one score session per level attempt.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, RotateCcw, Trophy, RefreshCw, Lock, Star, Pause, Play } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import { CIRCLE, H, levelConfig, MAX_LEVEL, newGame, PIT, pullToShot, remaining, shoot, starsFor, striker, tick, W, type State } from '../lib/kancha/engine';
import type { Kancha3D } from '../lib/kancha/render3d';
import { themeFor } from '../lib/kancha/theme';
import { addEffects, drawFrame, freshView, renderBackground, stepEffects, type View } from '../lib/kancha/draw';
import { cachedProgress, loadProgress, saveLevel, starsOf, type Progress } from '../lib/kancha/progress';
import { useGameNav } from '../lib/gameNav';
import { ViewWalletLink } from '../components/games/ViewWalletLink';
import { LevelRewardNote } from '../components/games/LevelRewardNote';
import { currentLevelProps, useScrollToCurrentLevel, useQuickStart } from '../lib/games/round11';

const PAGE = 100;
const VIEW_KEY = 'kancha_view';
type ViewMode = '3d' | '2d';
function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
function initialMode(): ViewMode {
  try { const v = localStorage.getItem(VIEW_KEY); if (v === '2d') return '2d'; if (v === '3d') return hasWebGL() ? '3d' : '2d'; } catch { /* ignore */ }
  return hasWebGL() ? '3d' : '2d';
}
const isTouch = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
const MODE_INFO = {
  circle: { icon: '⭕', name: 'Circle (Gol)', goal: (n: number) => `Knock all ${n} golis out of the circle` },
  pit: { icon: '🕳️', name: 'Pit (Gacchi)', goal: (n: number) => `Roll ${n} golis into the pit` },
  king: { icon: '👑', name: 'Hit the Raja', goal: () => 'Knock the golden Raja out of the circle' },
} as const;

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
  const th = themeFor(next), mi = MODE_INFO[levelConfig(next).mode];
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--bottom-nav-h)+3rem)] w-full">
      <div className="max-w-xl mx-auto w-full">
        <div className="rounded-3xl bg-gradient-to-br from-amber-700/30 to-orange-500/10 border border-white/10 p-4 mb-4 flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-white/60 text-xs font-bold uppercase tracking-widest">{progress.highestLevel >= MAX_LEVEL ? 'All levels done!' : 'Next up'}</p>
            <p className="text-white text-2xl font-black">Level {next.toLocaleString('en-IN')}</p>
            <p className="text-white/60 text-xs font-bold truncate">{mi.icon} {mi.name} · {th.info.icon} {th.info.name}</p>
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
                  ${locked ? 'bg-white/[0.02] border-white/5 text-white/20' : lvl === next ? 'bg-amber-500/15 border-amber-400 text-white' : 'bg-white/5 border-white/10 text-white'}`}>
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

export default function KanchaGameScreen() {
  const [params, setParams] = useSearchParams();
  const nav = useGameNav(); // back buttons: one step, never out of SkrimChat (lib/gameNav.ts)
  const [progress, setProgress] = useState<Progress>(cachedProgress);
  const playing = Number(params.get('level')) || 0;
  useEffect(() => { loadProgress().then(setProgress); }, []);
  const play = (lvl: number) => nav.openLevel({ level: String(lvl) });
  const toMap = () => nav.toMap();
  return (
    <div className="h-[100dvh] bg-[#0f0b08] flex flex-col overflow-hidden select-none">
      {playing ? (
        <Game key={playing} level={playing} progress={progress} onProgress={setProgress} onMap={toMap} onNext={() => play(Math.min(MAX_LEVEL, playing + 1))} />
      ) : (
        <>
          <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
            <button onClick={nav.exit} aria-label="Back" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <p className="text-white font-black text-lg">Kancha Strike 🔵</p>
            <div className="w-10" />
          </div>
          <LevelMap progress={progress} onPlay={play} />
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the game

interface Hud { phase: State['phase']; shotsLeft: number; left: number; score: number; fouls: number; power: number }
const hudOf = (s: State, aim: View['aim']): Hud => ({
  phase: s.phase, shotsLeft: s.cfg.shots - s.shotsUsed, left: remaining(s), score: s.score, fouls: s.fouls,
  power: aim && s.phase === 'aim' ? Math.round(aim.power * 100) : -1,
});
const sameHud = (a: Hud, b: Hud) => (Object.keys(a) as (keyof Hud)[]).every((k) => a[k] === b[k]);

/** Default aim for the keyboard: towards the nearest goli that matters. */
function aimAtNearest(s: State) {
  const st = striker(s);
  let best = { x: s.cfg.mode === 'pit' ? PIT.x : CIRCLE.x, y: s.cfg.mode === 'pit' ? PIT.y : CIRCLE.y }, bd = 1e9;
  for (const m of s.marbles) {
    if (m.gone || m.kind === 'striker' || (s.cfg.mode === 'king' && m.kind !== 'king')) continue;
    const d = Math.hypot(m.x - st.x, m.y - st.y); if (d < bd) { bd = d; best = m; }
  }
  return Math.atan2(best.y - st.y, best.x - st.x);
}

function Game({ level, progress, onProgress, onMap, onNext }: {
  level: number; progress: Progress; onProgress: (p: Progress) => void; onMap: () => void; onNext: () => void;
}) {
  const unlocked = level <= Math.min(MAX_LEVEL, progress.highestLevel + 1);
  const cfg = useMemo(() => levelConfig(level), [level]);
  const theme = useMemo(() => themeFor(level), [level]);
  const stateRef = useRef<State>(newGame(level, 0));
  const bg = useMemo(() => renderBackground(theme, stateRef.current), [theme]);
  const scoreSave = useGameScoreSession('kancha');
  const scoreSaveRef = useRef(scoreSave); scoreSaveRef.current = scoreSave;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const attemptRef = useRef(0);
  const viewRef = useRef<View>(freshView());
  const [mode, setMode] = useState<ViewMode>(initialMode);
  const r3dRef = useRef<Kancha3D | null>(null);
  const [loading3d, setLoading3d] = useState(false);
  const keyAim = useRef({ angle: -Math.PI / 2, power: 0.55, used: false });
  const switchMode = useCallback((m: ViewMode) => { setMode(m); try { localStorage.setItem(VIEW_KEY, m); } catch { /* ignore */ } }, []);
  const startedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const pausedRef = useRef(false);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState<Hud>(() => hudOf(stateRef.current, null));
  const hudRef = useRef(hud);
  const finishedRef = useRef(false);
  const autoRef = useRef<null | ((s: State) => void)>(null);
  const [result, setResult] = useState<null | { won: boolean; stars: number; score: number }>(null);
  const mi = MODE_INFO[cfg.mode];
  const goalText = mi.goal(cfg.mode === 'pit' ? cfg.need : cfg.targets);

  const setPause = useCallback((p: boolean) => {
    const s = stateRef.current;
    if (p && (!startedRef.current || s.phase === 'won' || s.phase === 'lost')) return;
    pausedRef.current = p; setPaused(p);
  }, []);
  const begin = useCallback(() => {
    if (startedRef.current) return;
    startedRef.current = true; setStarted(true);
    keyAim.current.angle = aimAtNearest(stateRef.current);
    scoreSaveRef.current.beginSession();
  }, []);
  useQuickStart(begin); // Improvements round 11 (GAM-I01)
  const restart = useCallback(() => {
    attemptRef.current += 1;
    stateRef.current = newGame(level, attemptRef.current);
    viewRef.current = freshView();
    finishedRef.current = false;
    pausedRef.current = false; setPaused(false);
    startedRef.current = false; setStarted(false);
    setResult(null);
    const h = hudOf(stateRef.current, null); hudRef.current = h; setHud(h);
    begin();
  }, [level, begin]);
  const finish = useCallback((s: State) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const won = s.phase === 'won', stars = starsFor(s);
    if (s.score > 0) void scoreSaveRef.current.submitFinalScore(s.score, { level, won });
    if (won) {
      confetti({ particleCount: 150, spread: 85, origin: { y: 0.55 } });
      void saveLevel(level, stars as 1 | 2 | 3, s.score).then(onProgress);
    }
    try { navigator.vibrate?.(won ? [20, 40, 20] : 140); } catch { /* ignore */ }
    setResult({ won, stars, score: s.score });
  }, [level, onProgress]);
  const finishRef = useRef(finish); finishRef.current = finish;

  // ---- input: pull back from anywhere on the ground, let go
  const drag = useRef<{ x: number; y: number } | null>(null);
  const toBoard = (e: React.PointerEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: (e.clientX - rect.left) * (W / rect.width), y: (e.clientY - rect.top) * (H / rect.height) };
  };
  const canAim = () => startedRef.current && !pausedRef.current && !result && stateRef.current.phase === 'aim';
  const onDown = (e: React.PointerEvent) => {
    if (!startedRef.current) { begin(); return; }
    if (!canAim()) return;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    drag.current = toBoard(e);
    viewRef.current.aim = null;
  };
  const onMove = (e: React.PointerEvent) => {
    const o = drag.current; if (!o || !canAim()) return;
    const p = toBoard(e), sh = pullToShot(p.x - o.x, p.y - o.y);
    viewRef.current.aim = sh.len > 8 ? { angle: sh.angle, power: sh.power } : null;
  };
  const onUp = () => {
    const a = viewRef.current.aim;
    if (drag.current && a && canAim()) { shoot(stateRef.current, a.angle, a.power); keyAim.current.used = false; try { navigator.vibrate?.(15); } catch { /* ignore */ } }
    drag.current = null; viewRef.current.aim = null;
  };

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    const k = e.key, s = stateRef.current;
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    const press = () => e.preventDefault();
    if (k === 'p' || k === 'P' || k === 'Escape') { press(); setPause(!pausedRef.current); return; }
    if (k === 'r' || k === 'R') { press(); restart(); return; }
    if (result) { if (k === 'Enter' || k === ' ') { press(); if (result.won && level < MAX_LEVEL) onNext(); else restart(); } return; }
    if (!startedRef.current) { if (k === 'Enter' || k === ' ') { press(); begin(); } return; }
    if (pausedRef.current) { if (k === 'Enter' || k === ' ') { press(); setPause(false); } return; }
    if (s.phase !== 'aim') return;
    const a = keyAim.current;
    if (!a.used) { a.angle = aimAtNearest(s); a.used = true; }
    const step = e.shiftKey ? 0.006 : 0.035;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') a.angle -= step;
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') a.angle += step;
    else if (k === 'ArrowUp' || k === 'w' || k === 'W') a.power = Math.min(1, a.power + 0.04);
    else if (k === 'ArrowDown' || k === 's' || k === 'S') a.power = Math.max(0.08, a.power - 0.04);
    else if (k === ' ' || k === 'Enter') { press(); shoot(s, a.angle, a.power); a.used = false; viewRef.current.aim = null; return; }
    else return;
    press();
    viewRef.current.aim = { angle: a.angle, power: a.power };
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
    import('../lib/kancha/render3d').then(({ create3D }) => {
      if (cancelled) return;
      r3dRef.current = create3D(cv, stateRef.current, theme, bg);
      setLoading3d(false);
    }).catch(() => { if (!cancelled) { setLoading3d(false); switchMode('2d'); } });
    return () => { cancelled = true; r3dRef.current?.dispose(); r3dRef.current = null; };
  }, [mode, unlocked, theme, bg, switchMode]);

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
          if (s.hits.length) {
            addEffects(s, view, theme);
            if (s.hits.some((h) => h.kind === 'out' || h.kind === 'pit')) { try { navigator.vibrate?.(25); } catch { /* ignore */ } }
            s.hits.length = 0;
          }
          if ((s.phase as string) === 'won' || (s.phase as string) === 'lost') break;
        }
      } else acc = 0;
      stepEffects(view);
      if (ctx) {
        ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
        drawFrame(ctx, s, theme, bg, view, now);
      } else if (r3dRef.current) {
        try { r3dRef.current.draw(s, view, now); } catch { r3dRef.current = null; switchMode('2d'); }
      }
      const h = hudOf(s, view.aim);
      if (!sameHud(h, hudRef.current)) { hudRef.current = h; setHud(h); }
      if ((s.phase === 'won' || s.phase === 'lost') && !finishedRef.current) finishRef.current(s);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [bg, theme, unlocked, mode, switchMode]);

  // dev-only hook so the automated test player can play through the real screen
  useEffect(() => {
    if (!(import.meta as any).env?.DEV) return;
    (window as any).__kancha = {
      state: () => stateRef.current,
      start: begin,
      shoot: (angle: number, power: number) => shoot(stateRef.current, angle, power),
      autoplay: async (on: boolean) => {
        if (!on) { autoRef.current = null; return; }
        const { bestShot } = await import('../lib/kancha/autoPlayer');
        autoRef.current = (s: State) => { if (s.phase === 'aim' && s.t % 40 === 0) { const b = bestShot(s); shoot(s, b.angle, b.power); } };
        begin();
      },
      retry: restart,
    };
    return () => { delete (window as any).__kancha; };
  }, [begin, restart]);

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
  const shotDots = cfg.shots <= 14 ? Array.from({ length: cfg.shots }, (_, i) => (i < hud.shotsLeft ? '●' : '○')).join('') : `${hud.shotsLeft} / ${cfg.shots}`;
  const leftText = cfg.mode === 'pit' ? `🕳️ ${cfg.need - hud.left} / ${cfg.need}` : cfg.mode === 'king' ? (hud.left ? '👑 Raja in' : '👑 Out!') : `⭕ ${hud.left} left`;
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col pb-6">
      <div className="flex items-center justify-between px-4 pt-3 pb-2 shrink-0">
        <button onClick={onMap} aria-label="Back to levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <div className="text-center min-w-0">
          <p className="text-white font-black text-lg tracking-wide">{cfg.superTough ? '👑 ' : cfg.tough ? '🔥 ' : ''}Level {level.toLocaleString('en-IN')}</p>
          <p className="text-amber-300 text-[11px] font-bold truncate">{mi.icon} {mi.name} · {theme.info.icon} {theme.info.name}</p>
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
        <span className="px-2.5 py-1 rounded-full bg-white/5 text-white/90">{leftText}</span>
        <span className={`px-2.5 py-1 rounded-full ${hud.shotsLeft <= 1 ? 'bg-red-500/20 text-red-300' : 'bg-white/5 text-sky-300'}`}>Shots {shotDots}</span>
        {hud.fouls > 0 && <span className="px-2.5 py-1 rounded-full bg-red-500/15 text-red-300">Fouls {hud.fouls}</span>}
        {hud.power >= 0 && <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300">💪 {hud.power}%</span>}
        <span className="px-2.5 py-1 rounded-full bg-white/5 text-white/70 max-w-[70vw] truncate">{theme.label}</span>
      </div>

      <div className="flex flex-col items-center px-3 shrink-0">
        <div className="relative w-full rounded-3xl overflow-hidden border border-white/10 shadow-2xl" style={{ maxWidth: 'min(440px, calc((100dvh - 230px) * 0.6667))', aspectRatio: '2 / 3', touchAction: 'none' }}>
          {mode === '2d'
            ? <canvas key="2d" ref={canvasRef} width={W * 2} height={H * 2} className="w-full h-full block" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
            : <canvas key="3d" ref={canvasRef} className="w-full h-full block" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />}
          {loading3d && <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-white text-sm font-bold">Loading 3D…</div>}
          {started && !result && !paused && hud.phase === 'aim' && level <= 3 && hud.power < 0 && (
            <div className="absolute left-1/2 -translate-x-1/2 bottom-3 px-3 py-1.5 rounded-full text-[12px] font-black whitespace-nowrap pointer-events-none bg-black/60 text-white border border-amber-400/50">
              {touch ? 'Pull back anywhere and let go!' : 'Drag back with the mouse, or ←→ ↑↓ + Space'}
            </div>
          )}
          {!started && !result && (
            <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center gap-2 p-5 text-center">
              <p className="text-white text-xl font-black">{cfg.superTough ? '👑 Extra tough level' : cfg.tough ? '🔥 Tough level' : `Level ${level.toLocaleString('en-IN')}`}</p>
              <p className="text-[#FFD54A] text-sm font-black">{theme.label}</p>
              <p className="text-white/60 text-xs -mt-1">{theme.info.icon} {theme.info.name}</p>
              <p className="text-white text-base font-black mt-1">{mi.icon} {mi.name}</p>
              <p className="text-white/85 text-[13px]">{goalText}, in <b>{cfg.shots}</b> shots.</p>
              <p className="text-white/60 text-[11px] leading-snug">Shoot from wherever your goli stops.{cfg.mode === 'king' ? ' Touching another goli first is a foul (−1 shot).' : ''}{cfg.mode === 'pit' ? ' Too fast and the goli rolls over the hole.' : ''}
                {[cfg.stones ? ' 🪨 Stones in the way.' : '', cfg.blocks ? ' 🪵 Wooden planks.' : '', cfg.puddles ? ' 💧 Puddles slow golis.' : '', cfg.dangers ? ' ⚠️ Something crosses the red lane!' : ''].join('')}</p>
              <LevelRewardNote level={level} />
              <button onClick={begin} className="mt-2 px-7 py-3 rounded-2xl font-black text-black bg-gradient-to-r from-amber-400 to-orange-500 active:scale-95">LET'S PLAY</button>
              {!touch && <p className="text-white/45 text-[11px]">or press Enter · {mode === '3d' ? '3D view' : '2D view'}</p>}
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
        <p className="text-white/40 text-[11px] text-center px-4 mt-3 leading-relaxed">
          {touch ? 'Pull back from anywhere on the ground and let go — the dots show where your goli goes.' : <>⌨️ <b>←→</b> aim (Shift = fine) · <b>↑↓</b> power · <b>Space</b> shoot · <b>P</b> pause · <b>R</b> restart — or drag back with the mouse</>}
        </p>
      </div>

      <AnimatePresence>
        {result && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }}
              className="bg-gradient-to-b from-[#2a1a10] to-[#120c08] border border-amber-500/30 p-6 rounded-3xl max-w-xs w-full text-center shadow-2xl">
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
                  <div className="text-5xl mb-2">🎯</div>
                  <p className="text-sm font-bold text-white/50 uppercase tracking-widest">Level {level.toLocaleString('en-IN')}</p>
                  <h3 className="text-2xl font-black text-red-500 mb-1">Out of shots!</h3>
                  <p className="text-white/60 text-xs mb-3">{cfg.mode === 'pit' ? 'Roll gently — fast golis skip over the hole.' : cfg.mode === 'king' ? 'Find a clear line to the Raja — fouls cost a shot.' : 'Hit golis near the edge of the circle first.'}{cfg.tough ? ' Tough levels usually take a few tries.' : ''}</p>
                </>
              )}
              <div className="bg-black/30 rounded-2xl p-3 mb-4 border border-white/5 flex justify-around">
                <div><div className="text-[10px] text-white/50 uppercase">Score</div><div className="text-lg font-black text-white">{result.score.toLocaleString('en-IN')}</div></div>
                <div><div className="text-[10px] text-white/50 uppercase">Shots</div><div className="text-lg font-black text-amber-300">{cfg.shots - hud.shotsLeft}/{cfg.shots}</div></div>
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
