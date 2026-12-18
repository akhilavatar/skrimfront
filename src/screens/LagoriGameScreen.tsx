/**
 * Lagori (Seven Stones), level-based, played like real Lagori from Level 1.
 *
 * Two views:
 * - Level map: continue, pages of 100, go-to, stars.
 * - The game: throw at the stack, rebuild the tower biggest-first while the
 *   other team throws the ball at you (dodge!), shout "LAGORI!".
 *
 * Rules: lib/lagori/engine.ts (the test player used the same code to finish
 * every level). Every level has its own look: lib/lagori/theme.ts and draw.ts.
 * Physics runs in fixed 1/60 s steps; React only re-renders when a number
 * on screen changes.
 *
 * Views: 3D (Three.js, lib/lagori/render3d.ts — downloaded only when used)
 * or 2D (canvas, draw.ts). 3D is the default where WebGL works; phones
 * without WebGL get 2D. The player can switch (saved on the device).
 *
 * Controls — touch: drag to throw (2D: drag back; 3D: pull down for power,
 * slide left/right for a lower/higher throw), tap stones, swipe up or DODGE.
 * Keyboard: ↑/↓ angle, ←/→ power, Space/Enter throw; while rebuilding
 * ←/→ choose a stone, Enter places it, Space/↑ dodges; P/Esc pause,
 * R restart, Enter on the result card = next level / try again.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, RotateCcw, Trophy, RefreshCw, Lock, Star, Pause, Play } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import {
  aimToDrag, AIM_MAX, AIM_MIN, dodge, dragToAim, FLOOR, H, levelConfig, MAX_LEVEL, newGame, nextStone, release, stackXAt, starsFor, tapStone, tick, W, type State,
} from '../lib/lagori/engine';
import type { Lagori3D } from '../lib/lagori/render3d';
import { FESTIVAL_NAME, PLACE_NAME, placeFor, themeFor } from '../lib/lagori/theme';
import { drawFrame, renderBackground, type View } from '../lib/lagori/draw';
import { cachedProgress, loadProgress, saveLevel, starsOf, type Progress } from '../lib/lagori/progress';
import { useGameNav } from '../lib/gameNav';
import { ViewWalletLink } from '../components/games/ViewWalletLink';
import { LevelRewardNote } from '../components/games/LevelRewardNote';
import { currentLevelProps, useScrollToCurrentLevel, useQuickStart } from '../lib/games/round11';

const PAGE = 100;
const VIEW_KEY = 'lagori_view';
type ViewMode = '3d' | '2d';
function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
function initialMode(): ViewMode {
  try { const v = localStorage.getItem(VIEW_KEY); if (v === '2d') return '2d'; if (v === '3d') return hasWebGL() ? '3d' : '2d'; } catch { /* ignore */ }
  return hasWebGL() ? '3d' : '2d';
}
const isTouch = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
const PLACE_ICON: Record<string, string> = {
  village: '🛖', temple: '🛕', beach: '🏖️', paddy: '🌾', desert: '🐪', tea: '🍃', himalaya: '🏔️', rooftop: '🏙️', school: '🏫', ghat: '🛶', forest: '🌳', fort: '🏰',
};

// ---------------------------------------------------------------- level map

function LevelMap({ progress, onPlay }: { progress: Progress; onPlay: (level: number) => void }) {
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
  const place = placeFor(next);
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--bottom-nav-h)+3rem)] w-full">
      <div className="max-w-xl mx-auto w-full">
        <div className="rounded-3xl bg-gradient-to-br from-orange-500/20 to-amber-400/10 border border-white/10 p-4 mb-4 flex items-center gap-3">
          <div className="flex-1">
            <p className="text-white/60 text-xs font-bold uppercase tracking-widest">{progress.highestLevel >= MAX_LEVEL ? 'All levels done!' : 'Next up'}</p>
            <p className="text-white text-2xl font-black">Level {next.toLocaleString('en-IN')}</p>
            <p className="text-white/60 text-xs font-bold">{PLACE_ICON[place]} {PLACE_NAME[place]}</p>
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
            const locked = lvl > next;
            const st = starsOf(progress, lvl);
            const mark = lvl % 50 === 0 ? '👑' : lvl % 10 === 0 ? '🔥' : '';
            return (
              <button key={lvl} {...currentLevelProps(lvl === next)} disabled={locked} onClick={() => onPlay(lvl)} aria-label={`Level ${lvl}${locked ? ', locked' : lvl === next ? ', play next' : ''}`}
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

export default function LagoriGameScreen() {
  const [params, setParams] = useSearchParams();
  const nav = useGameNav(); // back buttons: one step, never out of SkrimChat (lib/gameNav.ts)
  const [progress, setProgress] = useState<Progress>(cachedProgress);
  const playing = Number(params.get('level')) || 0;
  useEffect(() => { loadProgress().then(setProgress); }, []);
  const play = (lvl: number) => nav.openLevel({ level: String(lvl) });
  const toMap = () => nav.toMap();

  return (
    <div className="h-[100dvh] bg-[#0c0a09] flex flex-col overflow-hidden select-none">
      {playing ? (
        <Game key={playing} level={playing} progress={progress} onProgress={setProgress} onMap={toMap} onNext={() => play(Math.min(MAX_LEVEL, playing + 1))} />
      ) : (
        <>
          <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
            <button onClick={nav.exit} aria-label="Back" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <p className="text-white font-black text-lg">Lagori 🪨</p>
            <div className="w-10" />
          </div>
          <LevelMap progress={progress} onPlay={play} />
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the game

interface Hud { phase: State['phase']; ballsLeft: number; placed: number; secs: number; lives: number; score: number; incoming: boolean; aimAngle: number; aimPower: number }
const hudOf = (s: State, drag: { dx: number; dy: number } | null = null): Hud => {
  const aim = drag && s.phase === 'aim' ? dragToAim(drag.dx, drag.dy) : null;
  return {
    phase: s.phase, ballsLeft: s.cfg.balls - s.ballsUsed, placed: s.placed, secs: Math.ceil(s.timeLeft / 60), lives: s.lives, score: s.score,
    incoming: s.phase === 'rebuild' && s.throws.some((t) => !t.done && s.t >= t.start),
    aimAngle: aim ? Math.round(aim.angle) : -1, aimPower: aim ? Math.round(aim.power * 100) : -1,
  };
};
type GameView = View & { cursor: number };
const freshView = (): GameView => ({ drag: null, thrownAt: -99, dust: [], cursor: -1 });
const sameHud = (a: Hud, b: Hud) => (Object.keys(a) as (keyof Hud)[]).every((k) => a[k] === b[k]);

const CAUSE: Record<string, { icon: string; title: string; text: string }> = {
  balls: { icon: '🎯', title: 'Out of balls!', text: "The stack didn't fall. Watch the dotted line — and the wind." },
  time: { icon: '⌛', title: "Time's up!", text: 'Rebuild faster — always the BIGGEST stone next.' },
  out: { icon: '💥', title: 'OUT!', text: 'The ball hit you. Tap DODGE (or swipe up) just before the ball arrives.' },
};

function Game({ level, progress, onProgress, onMap, onNext }: {
  level: number; progress: Progress; onProgress: (p: Progress) => void; onMap: () => void; onNext: () => void;
}) {
  const unlocked = level <= Math.min(MAX_LEVEL, progress.highestLevel + 1);
  const cfg = useMemo(() => levelConfig(level), [level]);
  const theme = useMemo(() => themeFor(level), [level]);
  const bg = useMemo(() => renderBackground(theme, level), [theme, level]);
  const scoreSave = useGameScoreSession('lagori');
  const scoreSaveRef = useRef(scoreSave); scoreSaveRef.current = scoreSave;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const attemptRef = useRef(0);
  const stateRef = useRef<State>(newGame(level, 0));
  const viewRef = useRef<GameView>(freshView());
  const [mode, setMode] = useState<ViewMode>(initialMode);
  const modeRef = useRef(mode); modeRef.current = mode;
  const r3dRef = useRef<Lagori3D | null>(null);
  const [loading3d, setLoading3d] = useState(false);
  const aimRef = useRef({ angle: 40, power: 0.6 });
  const switchMode = useCallback((m: ViewMode) => { setMode(m); try { localStorage.setItem(VIEW_KEY, m); } catch { /* ignore */ } }, []);
  const startedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const pausedRef = useRef(false);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState<Hud>(() => hudOf(stateRef.current));
  const hudRef = useRef(hud);
  const finishedRef = useRef(false);
  const autoRef = useRef<null | ((s: State) => void)>(null);
  const [result, setResult] = useState<null | { won: boolean; stars: number; score: number; cause?: string }>(null);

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

  useQuickStart(begin); // Improvements round 11 (GAM-I01)
  const restart = useCallback(() => {
    attemptRef.current += 1;
    stateRef.current = newGame(level, attemptRef.current);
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
    setResult({ won, stars, score: s.score, cause: s.cause });
  }, [level, onProgress]);
  const finishRef = useRef(finish); finishRef.current = finish;

  // ---- input: drag to throw, tap stones, swipe up / button to dodge, keyboard
  const toBoard = (e: React.PointerEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: (e.clientX - rect.left) * (W / rect.width), y: (e.clientY - rect.top) * (H / rect.height) };
  };
  const dragStart = useRef<{ x: number; y: number; cx: number; cy: number; t: number; angle: number } | null>(null);
  const doDodge = useCallback(() => { if (!pausedRef.current) dodge(stateRef.current); }, []);
  const throwNow = useCallback(() => {
    const s = stateRef.current, d = viewRef.current.drag;
    if (s.phase === 'aim' && d && release(s, d.dx, d.dy)) viewRef.current.thrownAt = s.t;
    viewRef.current.drag = null;
  }, []);
  /** Stones left on the field, left → right on screen (keyboard selection). */
  const stoneOrder = useCallback((s: State) => {
    if (modeRef.current === '3d' && r3dRef.current) return r3dRef.current.order(s);
    return s.stones.filter((st) => !st.placed).sort((a, b) => a.x - b.x).map((st) => st.id);
  }, []);

  const onDown = (e: React.PointerEvent) => {
    if (!startedRef.current || pausedRef.current || result) return;
    const s = stateRef.current, p = toBoard(e);
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    dragStart.current = { ...p, cx: e.clientX, cy: e.clientY, t: performance.now(), angle: aimRef.current.angle };
    if (s.phase === 'aim') viewRef.current.drag = modeRef.current === '3d' ? aimToDrag(aimRef.current.angle, 0) : { dx: 0, dy: 0 };
    if (s.phase === 'rebuild') {
      let best = -1;
      if (modeRef.current === '3d' && r3dRef.current) best = r3dRef.current.pick(s, e.clientX, e.clientY);
      else {
        // tap the stone under the finger (closest one if several)
        let bestD = Infinity;
        for (const st of s.stones) {
          if (st.placed || s.t < st.t1) continue;
          const inX = Math.abs(p.x - st.x) < st.w / 2 + 12, inY = Math.abs(p.y - st.y) < st.h / 2 + 16;
          const d = Math.hypot(p.x - st.x, (p.y - st.y) * 2);
          if (inX && inY && d < bestD) { best = st.id; bestD = d; }
        }
      }
      if (best >= 0) tapStone(s, best);
    }
  };
  const onMove = (e: React.PointerEvent) => {
    const o = dragStart.current; if (!o) return;
    const s = stateRef.current;
    if (s.phase === 'aim' && viewRef.current.drag) {
      if (modeRef.current === '3d') {
        // pull down = power, slide left/right = lower/higher throw
        const rect = canvasRef.current!.getBoundingClientRect();
        const power = Math.max(0, Math.min(1, (e.clientY - o.cy) / (rect.height * 0.3)));
        const angle = Math.max(AIM_MIN, Math.min(AIM_MAX, o.angle + (e.clientX - o.cx) * 0.25));
        aimRef.current = { angle, power };
        viewRef.current.drag = aimToDrag(angle, power);
      } else {
        const p = toBoard(e);
        viewRef.current.drag = { dx: p.x - o.x, dy: p.y - o.y };
      }
    }
    if (s.phase === 'rebuild' && o.cy - e.clientY > 40 && performance.now() - o.t < 400) { doDodge(); dragStart.current = null; }
  };
  const onUp = () => { throwNow(); dragStart.current = null; };

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    const k = e.key, s = stateRef.current, view = viewRef.current;
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    const press = () => e.preventDefault();
    if (k === 'p' || k === 'P' || k === 'Escape') { press(); setPause(!pausedRef.current); return; }
    if (k === 'r' || k === 'R') { press(); restart(); return; }
    if (result) {
      if (k === 'Enter' || k === ' ') { press(); if (result.won && level < MAX_LEVEL) onNext(); else restart(); }
      return;
    }
    if (!startedRef.current) { if (k === 'Enter' || k === ' ') { press(); begin(); } return; }
    if (pausedRef.current) { if (k === 'Enter' || k === ' ') { press(); setPause(false); } return; }
    if (s.phase === 'aim') {
      const a = aimRef.current;
      if (k === 'ArrowUp' || k === 'w' || k === 'W') a.angle = Math.min(AIM_MAX, a.angle + 2);
      else if (k === 'ArrowDown' || k === 's' || k === 'S') a.angle = Math.max(AIM_MIN, a.angle - 2);
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') a.power = Math.min(1, a.power + 0.03);
      else if (k === 'ArrowLeft' || k === 'a' || k === 'A') a.power = Math.max(0.15, a.power - 0.03);
      else if (k === ' ' || k === 'Enter') { press(); if (!view.drag) view.drag = aimToDrag(a.angle, a.power); throwNow(); return; }
      else return;
      press();
      view.drag = aimToDrag(a.angle, a.power);
      return;
    }
    if (s.phase === 'rebuild') {
      if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') { press(); doDodge(); return; }
      if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'a' || k === 'A' || k === 'd' || k === 'D') {
        press();
        const order = stoneOrder(s);
        if (!order.length) return;
        const i = order.indexOf(view.cursor);
        const dir = k === 'ArrowLeft' || k === 'a' || k === 'A' ? -1 : 1;
        view.cursor = i < 0 ? order[dir > 0 ? 0 : order.length - 1] : order[(i + dir + order.length) % order.length];
        return;
      }
      if (k === 'Enter' || k === 'e' || k === 'E' || k === 'ArrowDown' || k === 's' || k === 'S') {
        press();
        if (view.cursor < 0 || s.stones[view.cursor]?.placed) { const o = stoneOrder(s); view.cursor = o[0] ?? -1; return; }
        const r = tapStone(s, view.cursor);
        if (r === 'placed') { const o = stoneOrder(s); view.cursor = o.length ? o[0] : -1; }
      }
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyRef.current(e);
    const onHide = () => { if (document.hidden) setPause(true); };
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('blur', onHide);
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('blur', onHide); };
  }, [setPause]);

  // ---- the 3D view: downloaded and built only when used; falls back to 2D if it fails
  useEffect(() => {
    if (mode !== '3d' || !unlocked) return;
    const cv = canvasRef.current; if (!cv) return;
    let cancelled = false;
    setLoading3d(true);
    import('../lib/lagori/render3d').then(({ create3D }) => {
      if (cancelled) return;
      r3dRef.current = create3D(cv, level, theme, stateRef.current);
      setLoading3d(false);
    }).catch(() => { if (!cancelled) { setLoading3d(false); switchMode('2d'); } });
    return () => { cancelled = true; r3dRef.current?.dispose(); r3dRef.current = null; };
  }, [mode, unlocked, level, theme, switchMode]);

  // ---- game loop: fixed 1/60 s steps, drawn every frame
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
          if (s.event === 'smash') {
            const x = stackXAt(s.cfg, s.t);
            for (let i = 0; i < 26; i++) view.dust.push({ x, y: FLOOR - 30 - Math.random() * 60, vx: (Math.random() - 0.5) * 5, vy: -Math.random() * 3, life: 1, c: 'rgba(214,180,140,0.8)' });
            try { navigator.vibrate?.(30); } catch { /* ignore */ }
          }
          if (s.event === 'hit') { try { navigator.vibrate?.(90); } catch { /* ignore */ } }
          if ((s.phase as string) === 'won' || (s.phase as string) === 'lost') break;
        }
      } else acc = 0;
      for (const p of view.dust) { p.x += p.vx; p.y += p.vy; p.vy += 0.08; p.life -= 0.025; }
      view.dust = view.dust.filter((p) => p.life > 0);
      if (ctx) {
        ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
        drawFrame(ctx, s, theme, bg, view, now);
      } else if (r3dRef.current) {
        try { r3dRef.current.draw(s, { aim: view.drag, thrownAt: view.thrownAt, cursor: view.cursor }, now); }
        catch { r3dRef.current = null; switchMode('2d'); }
      }
      if (ctx && view.cursor >= 0 && s.phase === 'rebuild' && !s.stones[view.cursor]?.placed) {
        // keyboard-selected stone (2D)
        const st = s.stones[view.cursor];
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(st.x, st.y, st.w / 2 + 10, st.h / 2 + 10, 0, 0, 7); ctx.stroke();
      }
      const h = hudOf(s, view.drag);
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
    (window as any).__lagori = {
      state: () => stateRef.current,
      start: begin,
      dodge: doDodge,
      tap: (id: number) => tapStone(stateRef.current, id),
      autoplay: async (on: boolean) => {
        if (!on) { autoRef.current = null; return; }
        const { bestShot } = await import('../lib/lagori/autoPlayer');
        let nextTap = 0;
        autoRef.current = (s: State) => {
          if (s.phase === 'aim' && s.t % 30 === 0) { const b = bestShot(s.cfg, s.t); if (b && release(s, b.dx, b.dy)) viewRef.current.thrownAt = s.t; }
          if (s.phase === 'rebuild') {
            if (s.t >= nextTap) { tapStone(s, nextStone(s)); nextTap = s.t + 36; }
            for (const th of s.throws) if (!th.done && s.t === th.arrive - Math.round(s.cfg.dodgeTicks / 2)) dodge(s);
          }
        };
        begin();
      },
      retry: restart,
    };
    return () => { delete (window as any).__lagori; };
  }, [begin, doDodge, restart]);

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

  const ballDots = Array.from({ length: cfg.balls }, (_, i) => (i < hud.ballsLeft ? '●' : '○')).join('');
  const hearts = '❤️'.repeat(Math.max(0, hud.lives)) + '🤍'.repeat(Math.max(0, cfg.lives - hud.lives));
  const touch = isTouch();
  const aimHelp = touch ? (mode === '3d' ? 'Pull down for power, slide sideways to aim, let go!' : 'Drag back anywhere, aim with the dotted line, let go!') : '↑↓ aim · ←→ power · Space to throw (or drag with the mouse)';
  const banner = !started ? '' : hud.phase === 'aim' ? (level <= 3 ? aimHelp : `Knock down the ${cfg.stones} stones!`)
    : hud.phase === 'rebuild' ? (cfg.hint ? 'Tap the glowing stone — biggest first!' : 'Tap the BIGGEST stone next!') : '';
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col pb-6">
      <div className="flex items-center justify-between px-4 pt-3 pb-2 shrink-0">
        <button onClick={onMap} aria-label="Back to levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <div className="text-center">
          <p className="text-white font-black text-lg tracking-wide">{cfg.superTough ? '👑 ' : cfg.tough ? '🔥 ' : ''}Level {level.toLocaleString('en-IN')}</p>
          <p className="text-amber-300 text-[11px] font-bold">{PLACE_ICON[theme.place]} {PLACE_NAME[theme.place]}{theme.festival ? ` · ${FESTIVAL_NAME[theme.festival]}` : ''}</p>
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
        {hud.phase === 'aim' || hud.phase === 'throw' ? (
          <span className="px-2.5 py-1 rounded-full bg-white/5 text-lime-300">Balls {ballDots}</span>
        ) : (
          <>
            <span className="px-2.5 py-1 rounded-full bg-white/5 text-white/80">🪨 {hud.placed} / {cfg.stones}</span>
            <span className={`px-2.5 py-1 rounded-full ${hud.secs <= 5 ? 'bg-red-500/20 text-red-300' : 'bg-yellow-500/15 text-yellow-300'}`}>⏱ {hud.secs}s</span>
          </>
        )}
        <span className="px-2.5 py-1 rounded-full bg-white/5">{hearts}</span>
        {cfg.wind !== 0 && <span className="px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-300">💨 wind {mode === '3d' ? (cfg.wind > 0 ? 'behind you' : 'against you') : cfg.wind > 0 ? '→' : '←'}</span>}
        {hud.aimAngle >= 0 && <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300">🎯 {hud.aimAngle}° · 💪 {hud.aimPower}%</span>}
      </div>

      <div className="flex flex-col items-center px-3 shrink-0">
        <div className="relative w-full rounded-3xl overflow-hidden border border-white/10 shadow-2xl" style={{ maxWidth: 'min(440px, calc((100dvh - 230px) * 0.6667))', aspectRatio: '2 / 3', touchAction: 'none' }}>
          <canvas key={mode} ref={canvasRef} width={W * 2} height={H * 2} className="w-full h-full block"
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
          {loading3d && <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-white text-sm font-bold">Loading 3D…</div>}
          {banner && !result && !paused && (
            <div className={`absolute left-1/2 -translate-x-1/2 top-3 px-3 py-1.5 rounded-full text-[12px] font-black whitespace-nowrap pointer-events-none ${hud.incoming ? 'hidden' : 'bg-black/60 text-white border border-amber-400/50'}`}>{banner}</div>
          )}
          {hud.incoming && !result && !paused && (
            <div className="absolute left-1/2 -translate-x-1/2 top-3 px-3 py-1.5 rounded-full text-[12px] font-black whitespace-nowrap pointer-events-none bg-red-700/90 text-white animate-pulse">⚠ Ball coming — DODGE!</div>
          )}
          {!started && !result && (
            <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center gap-2 p-5 text-center">
              <p className="text-white text-xl font-black">{cfg.superTough ? '👑 Extra tough level' : cfg.tough ? '🔥 Tough level' : `Level ${level.toLocaleString('en-IN')}`}</p>
              <p className="text-amber-200 text-sm font-bold">{PLACE_ICON[theme.place]} {PLACE_NAME[theme.place]}{theme.festival ? ` · ${FESTIVAL_NAME[theme.festival]} 🎉` : ''}</p>
              <div className="text-white/85 text-[13px] leading-snug space-y-1 mt-1">
                <p>1. Knock down the <b>{cfg.stones}</b> stones — you have <b>{cfg.balls}</b> balls.</p>
                <p>2. Rebuild the tower, <b>biggest stone first</b>, in <b>{Math.ceil(cfg.rebuildTicks / 60)}s</b>.</p>
                <p>3. The {theme.them.name} team throws at you — <b>DODGE</b>! ({cfg.lives} {cfg.lives === 1 ? 'life' : 'lives'})</p>
              </div>
              <p className="text-white/55 text-[11px]">{[cfg.slideAmp ? '↔ The stack slides.' : '', cfg.wind ? '💨 Wind pushes the ball.' : '', cfg.obstacle ? `🚧 A ${cfg.obstacle.kind === 'hay' ? 'haystack' : cfg.obstacle.kind === 'cart' ? 'bullock cart' : 'wall'} is in the way.` : '', cfg.fielders === 2 ? '🧍🧍 Two fielders.' : ''].filter(Boolean).join(' ')}</p>
              <LevelRewardNote level={level} />
              <button onClick={begin} className="mt-2 px-7 py-3 rounded-2xl font-black text-black bg-gradient-to-r from-orange-500 to-amber-400 active:scale-95">LET'S PLAY</button>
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

        <div className="h-[76px] mt-3 flex items-center justify-center">
          {hud.phase === 'rebuild' && !result ? (
            <button onPointerDown={(e) => { e.preventDefault(); doDodge(); }} aria-label="Dodge"
              className={`px-10 py-4 rounded-2xl font-black text-lg active:scale-95 transition ${hud.incoming ? 'bg-red-600 text-white shadow-[0_0_25px_rgba(239,68,68,0.6)]' : 'bg-white/10 text-white/80'}`}>
              🤸 DODGE
            </button>
          ) : (
            touch
              ? <p className="text-white/35 text-[11px] text-center px-6">{mode === '3d' ? 'Pull down and let go to throw (slide sideways for a lower/higher throw).' : 'Drag back from anywhere and let go to throw.'} While rebuilding: tap stones, and DODGE (button or swipe up).</p>
              : <p className="text-white/40 text-[11px] text-center px-4 leading-relaxed">⌨️ Throw: <b>↑↓</b> aim · <b>←→</b> power · <b>Space</b> throw — Rebuild: <b>←→</b> pick a stone · <b>Enter</b> place · <b>Space</b> dodge — <b>P</b> pause · <b>R</b> restart</p>
          )}
        </div>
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
                  <h3 className="text-3xl font-black text-white mb-1">LAGORI! 🎉</h3>
                  {level < MAX_LEVEL && <p className="text-green-400 text-sm font-bold mb-1">You're now on Level {(level + 1).toLocaleString('en-IN')}</p>}
                  <p className="text-3xl tracking-widest text-yellow-300 mb-2"><span className="sr-only">{result.stars} of 3 stars</span><span aria-hidden="true">{'★'.repeat(result.stars)}</span><span aria-hidden="true" className="text-white/20">{'☆'.repeat(3 - result.stars)}</span></p>
                </>
              ) : (
                <>
                  <div className="text-5xl mb-2">{CAUSE[result.cause || 'time'].icon}</div>
                  <p className="text-sm font-bold text-white/50 uppercase tracking-widest">Level {level.toLocaleString('en-IN')}</p>
                  <h3 className="text-2xl font-black text-red-500 mb-1">{CAUSE[result.cause || 'time'].title}</h3>
                  <p className="text-white/60 text-xs mb-3">{CAUSE[result.cause || 'time'].text}{cfg.tough ? ' Tough levels usually take a few tries.' : ''}</p>
                </>
              )}
              <div className="bg-black/30 rounded-2xl p-3 mb-4 border border-white/5 flex justify-around">
                <div><div className="text-[10px] text-white/50 uppercase">Score</div><div className="text-lg font-black text-white">{result.score.toLocaleString('en-IN')}</div></div>
                <div><div className="text-[10px] text-white/50 uppercase">Stones</div><div className="text-lg font-black text-amber-300">{hud.placed}/{cfg.stones}</div></div>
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
                  <button onClick={onNext} className="w-full py-3.5 font-black text-black bg-gradient-to-r from-orange-500 to-amber-400 rounded-xl active:scale-95">PLAY LEVEL {(level + 1).toLocaleString('en-IN')} →</button>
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
