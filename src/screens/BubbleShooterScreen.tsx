/**
 * Bubble Shooter — 10,000 levels.
 *
 * Two views: the level map (continue, pages of 100 levels, stars, jump to a
 * level) and the game. All game rules live in lib/bubbleShooter/engine.ts —
 * the same code the automated test player used to finish every level.
 *
 * Looks: a design pack every 10 levels (lib/bubbleShooter/theme.ts) printed
 * on the bubbles. Views: 3D (Three.js, render3d.ts — downloaded only when
 * used; default where WebGL works) or 2D canvas; a 2D/3D button switches.
 * Keyboard: ←/→ aim, Space/↑/Enter shoot, S swap, R restart, Enter on the
 * result card = next level / try again.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Trophy, RefreshCw, Lock, ArrowLeftRight, Star, Pause } from 'lucide-react';
import { GamePauseSheet } from '../components/games/GamePauseSheet';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { saveGameScoreDetailed } from '../lib/gamesStorage';
import {
  applyShot, BOMB, cellX, cellY, colourOf, COLS, EMPTY, H, ICE, levelConfig, LOSE_ROW, MAX_ANGLE, MAX_LEVEL, MAX_ROWS, MIN_ANGLE, newGame, PALETTE, R, RAINBOW,
  rowWidth, SHOOTER, starsFor, STONE, swap, traceShot, W, type State, type Trace,
} from '../lib/bubbleShooter/engine';
import { labelFor, themeFor } from '../lib/bubbleShooter/theme';
import type { Bubble3D } from '../lib/bubbleShooter/render3d';
import { cachedProgress, loadProgress, saveLevel, starsOf, type Progress } from '../lib/bubbleShooter/progress';
import { useGameNav } from '../lib/gameNav';
import { currentLevelProps, useScrollToCurrentLevel } from '../lib/games/round11';

const PAGE = 100;
const SPEED = 15; // px per frame

interface Particle { x: number; y: number; vx: number; vy: number; color: string; life: number; fall: boolean; v: number; label: string }
const VIEW_KEY = 'bubble_view';
type ViewMode = '3d' | '2d';
function hasWebGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }
function initialMode(): ViewMode {
  try { const v = localStorage.getItem(VIEW_KEY); if (v === '2d') return '2d'; if (v === '3d') return hasWebGL() ? '3d' : '2d'; } catch { /* ignore */ }
  return hasWebGL() ? '3d' : '2d';
}
const ROW_KEY = (r: number, c: number, pushes: number) => (r - pushes) * 31 + c * 7;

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
    if (lvl <= next) onPlay(lvl);
  };
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--bottom-nav-h)+3rem)] w-full">
      <div className="max-w-xl mx-auto w-full">
      <div className="rounded-3xl bg-gradient-to-br from-[#00F0FF]/15 to-[#B026FF]/15 border border-white/10 p-4 mb-4 flex items-center gap-3">
        <div className="flex-1">
          <p className="text-white/60 text-xs font-bold uppercase tracking-widest">{progress.highestLevel >= MAX_LEVEL ? 'All levels done!' : 'Next up'}</p>
          <p className="text-white text-2xl font-black">Level {next.toLocaleString('en-IN')}</p>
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
          const tough = lvl % 10 === 0;
          const mark = lvl % 50 === 0 ? '👑' : tough ? '🔥' : '';
          return (
            <button key={lvl} {...currentLevelProps(lvl === next)} disabled={locked} onClick={() => onPlay(lvl)} aria-label={`Level ${lvl}${locked ? ', locked' : lvl === next ? ', play next' : ''}`}
              className={`aspect-square rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition active:scale-95
                ${locked ? 'bg-white/[0.02] border-white/5 text-white/20' : lvl === next ? 'bg-[#00F0FF]/15 border-[#00F0FF] text-white' : 'bg-white/5 border-white/10 text-white'}`}>
              {locked ? <Lock className="w-3.5 h-3.5" /> : <span className="text-sm font-black leading-none">{mark}{lvl}</span>}
              {!locked && <span className="text-[10px] leading-none text-yellow-300">{st ? '★'.repeat(st) + '☆'.repeat(3 - st) : lvl === next ? 'play' : ''}</span>}
            </button>
          );
        })}
      </div>
      <p className="text-center text-white/60 text-xs mt-4">🔥 every 10th level is tough (limited shots) · 👑 every 50th is extra tough</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the game

export default function BubbleShooterScreen() {
  const currentUser = useCurrentUser();
  const [params, setParams] = useSearchParams();
  const nav = useGameNav(); // back buttons: one step, never out of SkrimChat (lib/gameNav.ts)
  const [progress, setProgress] = useState<Progress>(cachedProgress);
  const playing = Number(params.get('level')) || 0;
  useEffect(() => { loadProgress().then(setProgress); }, []);


  const play = (lvl: number) => nav.openLevel({ level: String(lvl) });
  const toMap = () => nav.toMap();

  return (
    <div className="h-[100dvh] bg-[#080810] flex flex-col overflow-hidden">
      {playing ? (
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col pb-[calc(var(--bottom-nav-h)+3rem)]">
        <Game key={playing} level={playing} progress={progress} onProgress={setProgress} onMap={toMap} onNext={() => play(Math.min(MAX_LEVEL, playing + 1))}
          userName={currentUser?.name || currentUser?.username || 'You'} avatar={currentUser?.avatar} />
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
            <button onClick={nav.exit} aria-label="Back" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <p className="text-white font-black text-lg">Bubble Shooter 🫧</p>
            <div className="w-10" />
          </div>
          <LevelMap progress={progress} onPlay={play} />
        </>
      )}
    </div>
  );
}

function Game({ level, progress, onProgress, onMap, onNext, userName, avatar }: {
  level: number; progress: Progress; onProgress: (p: Progress) => void; onMap: () => void; onNext: () => void; userName: string; avatar?: string;
}) {
  const unlocked = level <= Math.min(MAX_LEVEL, progress.highestLevel + 1);
  const cfg = useMemo(() => levelConfig(level), [level]);
  const theme = useMemo(() => themeFor(level), [level]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<ViewMode>(initialMode);
  const r3dRef = useRef<Bubble3D | null>(null);
  const [loading3d, setLoading3d] = useState(false);
  const lastAngleRef = useRef(0);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = (t: string) => { setToast(t); if (toastTimer.current) clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(null), 1800); };
  const switchMode = useCallback((m: ViewMode) => { setMode(m); try { localStorage.setItem(VIEW_KEY, m); } catch { /* ignore */ } }, []);
  const attemptRef = useRef(0);
  const stateRef = useRef<State>(newGame(level, 0));
  const shotRef = useRef<{ trace: Trace; seg: number; x: number; y: number; colour: number } | null>(null);
  const aimRef = useRef<number | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const [, force] = useState(0);
  const rerender = () => force((n) => n + 1);
  const [result, setResult] = useState<null | { won: boolean; stars: number; score: number; shots: number; coins: number | null; coinsSaved: boolean | null }>(null);
  // Improvement round 3 (GAM-I04): Pause menu (Resume / Restart / Quit to levels).
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  pausedRef.current = paused;

  const restart = useCallback(() => {
    attemptRef.current += 1;
    stateRef.current = newGame(level, attemptRef.current);
    shotRef.current = null;
    particlesRef.current = [];
    setResult(null);
    rerender();
  }, [level]);

  // ---- finishing a level
  const finish = useCallback((s: State) => {
    const won = s.status === 'won';
    const stars = starsFor(s);
    // Coins shown are the ones the server actually added (null while saving).
    setResult({ won, stars, score: s.score, shots: s.shots, coins: null, coinsSaved: null });
    void saveGameScoreDetailed('bubble', s.score, userName, avatar).then((r) => {
      setResult((prev) => (prev ? { ...prev, coins: r.coinsAwarded, coinsSaved: r.savedOnline } : prev));
    });
    if (won) {
      confetti({ particleCount: 140, spread: 85, origin: { y: 0.6 } });
      void saveLevel(level, stars as 1 | 2 | 3, s.score).then(onProgress);
    }
  }, [level, onProgress, userName, avatar]);

  // ---- firing
  const fire = useCallback((angle: number) => {
    const s = stateRef.current;
    if (shotRef.current || s.status !== 'playing' || result || pausedRef.current) return;
    const trace = traceShot(s, angle);
    lastAngleRef.current = angle;
    shotRef.current = { trace, seg: 1, x: SHOOTER.x, y: SHOOTER.y, colour: s.current };
    aimRef.current = null;
  }, [result]);

  const land = useCallback(() => {
    const shot = shotRef.current!;
    const s = stateRef.current;
    const before = s.grid.slice();
    const beforeParity = s.parity, beforePushes = s.pushes;
    const [lc, lr] = shot.trace.cell;
    const res = applyShot(s, shot.trace.cell, shot.colour);
    // burst / fall effects for everything that disappeared
    for (let r = 0; r < MAX_ROWS; r++) for (let c = 0; c < COLS; c++) {
      const v = before[r * COLS + c];
      if (v === EMPTY || s.status === 'won') continue;
      const nowIdx = s.grid[r * COLS + c];
      if (nowIdx === EMPTY && !(beforeParity !== s.parity)) {
        const nearBlast = res.bombed > 0 && Math.abs(r - lr) <= 2 && Math.abs(c - lc) <= 2;
        const fall = !(nearBlast || v === RAINBOW || (colourOf(v) === shot.colour && v !== STONE));
        const col = colourOf(v);
        particlesRef.current.push({
          x: cellX(c, r, beforeParity), y: cellY(r), vx: (Math.random() - 0.5) * 3, vy: fall ? 0 : -2,
          color: v === STONE ? '#6b7280' : v === BOMB ? '#f97316' : v === RAINBOW ? '#fde047' : PALETTE[Math.max(0, col)].color, life: 1, fall,
          v, label: col >= 0 ? labelFor(theme, col, ROW_KEY(r, c, beforePushes)) : '',
        });
      }
    }
    // district pincodes / monument facts when you pop them
    if (theme.info && res.popped >= 3 && (theme.pack.id === 'districts' || res.popped + res.dropped >= 8)) showToast(theme.info[shot.colour]);
    if (res.bombed) showToast('💣 Boom!');
    else if (res.rainbow && !theme.info) showToast('🌈 Rainbow!');
    shotRef.current = null;
    if (s.status !== 'playing') finish(s);
    rerender();
  }, [finish, theme]);

  const doSwap = () => { if (!shotRef.current) { swap(stateRef.current); rerender(); } };

  // ---- aiming with finger or mouse
  const angleFrom = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (W / rect.width);
    const y = (e.clientY - rect.top) * (H / rect.height);
    if (y >= SHOOTER.y - 10) return null;
    return Math.max(MIN_ANGLE, Math.min(MAX_ANGLE, Math.atan2(x - SHOOTER.x, SHOOTER.y - y)));
  };
  const downRef = useRef(false);

  // ---- drawing loop
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || !unlocked) return;
    const ctx2d = mode === '2d' ? cv.getContext('2d') : null;
    const ctx = ctx2d as CanvasRenderingContext2D; // only drawn on in 2D
    let raf = 0;
    const bubble = (x: number, y: number, v: number, alpha = 1, label = '') => {
      ctx.globalAlpha = alpha;
      ctx.beginPath(); ctx.arc(x, y, R - 2, 0, Math.PI * 2);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (v === STONE) {
        ctx.fillStyle = '#4b5563'; ctx.fill(); ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.font = 'bold 14px sans-serif'; ctx.fillText('✖', x, y + 1);
      } else if (v === BOMB) {
        ctx.fillStyle = '#111827'; ctx.fill(); ctx.strokeStyle = '#f97316'; ctx.lineWidth = 2; ctx.stroke();
        ctx.font = '22px sans-serif'; ctx.fillText('💣', x, y + 1);
      } else if (v === RAINBOW) {
        const g = ctx.createLinearGradient(x - R, y, x + R, y);
        ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7'].forEach((c, i) => g.addColorStop(i / 5, c));
        ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 20px sans-serif'; ctx.fillText('★', x, y + 1);
      } else {
        const p = PALETTE[colourOf(v)];
        const grad = ctx.createRadialGradient(x - 6, y - 6, 3, x, y, R);
        grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.25, p.color); grad.addColorStop(1, p.color);
        ctx.fillStyle = grad; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
        if (label) {
          if (theme.pack.emoji) { ctx.font = '22px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif'; ctx.fillText(label, x, y + 2); }
          else {
            const n = label.length; ctx.font = `900 ${n <= 1 ? 20 : n <= 2 ? 16 : n <= 3 ? 13 : n <= 4 ? 11 : 9}px system-ui,sans-serif`;
            ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.strokeText(label, x, y + 1); ctx.fillStyle = '#ffffff'; ctx.fillText(label, x, y + 1);
          }
        } else { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.font = 'bold 13px sans-serif'; ctx.fillText(p.symbol, x, y + 1); }
        if (v >= ICE) {
          // 🧊 ice shell: needs one more pop
          ctx.beginPath(); ctx.arc(x, y, R - 1, 0, Math.PI * 2); ctx.fillStyle = 'rgba(224,242,254,0.45)'; ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x - 9, y - 6); ctx.lineTo(x - 2, y); ctx.lineTo(x - 5, y + 8); ctx.moveTo(x - 2, y); ctx.lineTo(x + 8, y - 3); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    };
    const labelAt = (c: number, r: number, v: number, s: State) => { const col = colourOf(v); return col >= 0 ? labelFor(theme, col, ROW_KEY(r, c, s.pushes)) : ''; };
    const shooterLabel = (col: number) => labelFor(theme, col, 0);
    // 2D background: the level's design-pack colours, darkened so bubbles stay easy to see
    let bg2d: CanvasGradient | null = null;
    if (ctx2d) {
      bg2d = ctx.createLinearGradient(0, 0, 0, H);
      theme.pack.bg.forEach((c, i) => bg2d!.addColorStop(i / 2, c));
    }
    let lastNow = 0;
    const loop = (now: number) => {
      const s = stateRef.current;
      // time-based movement: slow phones (low frame rate) still see the shot fly at normal speed
      const f = lastNow ? Math.max(0.5, Math.min(4, (now - lastNow) / 16.7)) : 1;
      lastNow = now;
      const aimTrace = aimRef.current !== null && !shotRef.current && s.status === 'playing' ? traceShot(s, aimRef.current) : null;
      if (aimRef.current !== null) lastAngleRef.current = aimRef.current;
      if (ctx2d) {
        ctx.fillStyle = bg2d!; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgba(8,8,16,0.55)'; ctx.fillRect(0, 0, W, H);
        // danger line
        const dy = cellY(LOSE_ROW) - R;
        ctx.strokeStyle = 'rgba(255,68,68,0.35)'; ctx.setLineDash([6, 6]); ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(0, dy); ctx.lineTo(W, dy); ctx.stroke(); ctx.setLineDash([]);
        // board
        for (let r = 0; r < MAX_ROWS; r++) {
          const w = rowWidth(r, s.parity);
          for (let c = 0; c < w; c++) { const v = s.grid[r * COLS + c]; if (v !== EMPTY) bubble(cellX(c, r, s.parity), cellY(r), v, 1, labelAt(c, r, v, s)); }
        }
        // aim guide
        if (aimTrace) {
          ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.setLineDash([4, 8]); ctx.lineWidth = 2;
          ctx.beginPath(); aimTrace.path.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke(); ctx.setLineDash([]);
          bubble(cellX(aimTrace.cell[0], aimTrace.cell[1], s.parity), cellY(aimTrace.cell[1]), s.current, 0.3);
        }
      }
      // flying shot
      const shot = shotRef.current;
      if (shot) {
        let left = SPEED * f;
        while (left > 0 && shot.seg < shot.trace.path.length) {
          const target = shot.trace.path[shot.seg];
          const dx = target.x - shot.x, dy2 = target.y - shot.y, d = Math.hypot(dx, dy2);
          if (d <= left) { shot.x = target.x; shot.y = target.y; shot.seg++; left -= d; }
          else { shot.x += (dx / d) * left; shot.y += (dy2 / d) * left; left = 0; }
        }
        if (ctx2d) bubble(shot.x, shot.y, shot.colour, 1, shooterLabel(shot.colour));
        if (shot.seg >= shot.trace.path.length) land();
      }
      // pops and falling bubbles
      particlesRef.current = particlesRef.current.filter((p) => p.life > 0 && p.y < H + 30);
      for (const p of particlesRef.current) {
        if (p.fall) { p.vy += 0.6 * f; p.x += p.vx * f; p.y += p.vy * f; p.life -= 0.01 * f; }
        else { p.life -= 0.08 * f; }
        if (!ctx2d) continue;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.beginPath(); ctx.arc(p.x, p.y, (R - 2) * (p.fall ? 1 : 1 + (1 - p.life) * 0.6), 0, Math.PI * 2);
        ctx.fillStyle = p.color; ctx.fill(); ctx.globalAlpha = 1;
      }
      // shooter + next
      if (ctx2d && s.status === 'playing') {
        if (!shot) bubble(SHOOTER.x, SHOOTER.y, s.current, 1, shooterLabel(s.current));
        bubble(SHOOTER.x + R * 3.2, SHOOTER.y + 4, s.next, 0.85, shooterLabel(s.next));
        ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.font = '10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('next · tap to swap', SHOOTER.x + R * 3.2, SHOOTER.y + R + 12);
      }
      if (!ctx2d && r3dRef.current) {
        try {
          const cur = shotRef.current;
          r3dRef.current.draw({ s, shot: cur ? { x: cur.x, y: cur.y, colour: cur.colour } : null, aim: aimTrace, angle: lastAngleRef.current, particles: particlesRef.current, now });
        } catch { r3dRef.current = null; switchMode('2d'); }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [land, mode, unlocked, theme, switchMode]);

  // ---- the 3D view: downloaded and built only when used; falls back to 2D if it fails
  useEffect(() => {
    if (mode !== '3d' || !unlocked) return;
    const cv = canvasRef.current; if (!cv) return;
    let cancelled = false;
    setLoading3d(true);
    import('../lib/bubbleShooter/render3d').then(({ create3D }) => {
      if (cancelled) return;
      r3dRef.current = create3D(cv, theme);
      setLoading3d(false);
    }).catch(() => { if (!cancelled) { setLoading3d(false); switchMode('2d'); } });
    return () => { cancelled = true; r3dRef.current?.dispose(); r3dRef.current = null; };
  }, [mode, unlocked, theme, switchMode]);

  // ---- keyboard: ←/→ aim, Space/↑/Enter shoot, S swap, R restart
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    const k = e.key, s = stateRef.current;
    if (k === 'r' || k === 'R') { e.preventDefault(); restart(); return; }
    if (result) { if (k === 'Enter' || k === ' ') { e.preventDefault(); if (result.won && level < MAX_LEVEL) onNext(); else restart(); } return; }
    if (s.status !== 'playing') return;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A' || k === 'ArrowRight' || k === 'd' || k === 'D') {
      e.preventDefault();
      const base = aimRef.current ?? lastAngleRef.current;
      const step = e.shiftKey ? 0.01 : 0.035;
      aimRef.current = Math.max(MIN_ANGLE, Math.min(MAX_ANGLE, base + (k === 'ArrowLeft' || k === 'a' || k === 'A' ? -step : step)));
      return;
    }
    if (k === ' ' || k === 'Enter' || k === 'ArrowUp' || k === 'w' || k === 'W') { e.preventDefault(); fire(aimRef.current ?? lastAngleRef.current); return; }
    if (k === 's' || k === 'S' || k === 'ArrowDown') { e.preventDefault(); doSwap(); }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // dev-only hook so the automated test player can play through the real screen
  useEffect(() => {
    if (!(import.meta as any).env?.DEV) return;
    (window as any).__bubble = {
      state: () => stateRef.current,
      busy: () => !!shotRef.current,
      fire: (angle: number, useNext: boolean) => { if (useNext) swap(stateRef.current); fire(angle); },
      auto: async () => {
        const { chooseMove } = await import('../lib/bubbleShooter/autoPlayer');
        const m = chooseMove(stateRef.current);
        if (m.useNext) swap(stateRef.current);
        fire(m.angle);
      },
      retry: restart,
    };
    return () => { delete (window as any).__bubble; };
  }, [fire, restart]);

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
  const dropIn = s.cfg.dropEvery - s.misses;
  return (
    <>
      <GamePauseSheet open={paused} onResume={() => setPaused(false)} onRestart={() => { setPaused(false); restart(); }} onQuit={() => { setPaused(false); onMap(); }} quitLabel="Quit to levels" />
      <div className="flex items-center justify-between px-4 pt-4 pb-2 z-10">
        <button onClick={onMap} aria-label="Back to levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <div className="text-center">
          <p className="text-white font-black text-lg tracking-wide">{cfg.superBoss ? '👑 ' : cfg.boss ? '🔥 ' : ''}Level {level.toLocaleString('en-IN')}</p>
          <p className="text-[#00F0FF] text-xs font-bold uppercase tracking-widest">Score {s.score.toLocaleString('en-IN')} · Shots {s.shots}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setPaused(true)} aria-label="Pause" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Pause className="w-4 h-4 text-white" /></button>
          <button onClick={() => switchMode(mode === '3d' ? '2d' : '3d')} disabled={mode === '2d' && !hasWebGL()} aria-label={mode === '3d' ? 'Switch to 2D' : 'Switch to 3D'} title={mode === '3d' ? 'Switch to 2D' : 'Switch to 3D'}
            className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-[11px] font-black text-white disabled:opacity-30">{mode === '3d' ? '2D' : '3D'}</button>
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-2 px-4 pb-2 text-[11px] font-bold">
        <span className="px-2.5 py-1 rounded-full bg-white/5 text-white/70">{theme.pack.icon} {theme.pack.name}</span>
        <span className={`px-2.5 py-1 rounded-full ${dropIn <= 1 ? 'bg-red-500/20 text-red-300' : 'bg-white/5 text-white/60'}`}>⬇ Board drops in {dropIn} {dropIn === 1 ? 'miss' : 'misses'}</span>
        {s.shotLimit > 0 && (
          <span className={`px-2.5 py-1 rounded-full ${s.shotLimit - s.shots <= 3 ? 'bg-red-500/20 text-red-300' : 'bg-yellow-500/15 text-yellow-300'}`}>
            {cfg.superBoss ? '👑 Extra tough' : '🔥 Tough'} · {s.shotLimit - s.shots} shots left
          </span>
        )}
      </div>

      <div className="flex-1 flex flex-col items-center justify-start relative px-3">
        <div className="relative border border-white/10 rounded-3xl overflow-hidden shadow-2xl shadow-cyan-500/5 bg-[#05050a] w-full" style={{ maxWidth: `min(${W}px, calc((100dvh - 230px) * ${(W / H).toFixed(4)}))` }}>
          <canvas
            key={mode}
            ref={canvasRef}
            width={W}
            height={H}
            onPointerDown={(e) => { downRef.current = true; aimRef.current = angleFrom(e); (e.target as HTMLElement).setPointerCapture?.(e.pointerId); }}
            onPointerMove={(e) => { if (downRef.current || e.pointerType === 'mouse') aimRef.current = angleFrom(e); }}
            onPointerUp={(e) => {
              if (!downRef.current) return;
              downRef.current = false;
              const rect = canvasRef.current!.getBoundingClientRect();
              const x = (e.clientX - rect.left) * (W / rect.width), y = (e.clientY - rect.top) * (H / rect.height);
              // tapping the "next" bubble swaps instead of shooting
              if (Math.hypot(x - (SHOOTER.x + R * 3.2), y - SHOOTER.y) < R * 1.4) { aimRef.current = null; doSwap(); return; }
              const a = angleFrom(e);
              if (a !== null) fire(a);
              else aimRef.current = null;
            }}
            onPointerLeave={() => { if (!downRef.current) aimRef.current = null; }}
            style={{ width: '100%', aspectRatio: `${W} / ${H}`, touchAction: 'none', cursor: 'crosshair', display: 'block' }}
          />
          {loading3d && <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-white text-sm font-bold">Loading 3D…</div>}
          <AnimatePresence>
            {toast && (
              <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className="absolute left-1/2 -translate-x-1/2 top-3 px-3 py-1.5 rounded-full bg-black/75 border border-yellow-400/50 text-yellow-200 text-[12px] font-black whitespace-nowrap pointer-events-none">{toast}</motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="flex gap-2 mt-3">
          <button onClick={doSwap} className="px-4 py-2 rounded-full bg-white/5 border border-white/10 text-white text-xs font-bold flex items-center gap-1.5"><ArrowLeftRight className="w-3.5 h-3.5" /> Swap</button>
        </div>
        <p className="text-white/30 text-[11px] mt-2 text-center px-4">Drag to aim, let go to shoot. Bounce off the walls. ✖ stones never pop · 💣 bomb blasts around it · 🌈★ matches any colour · 🧊 ice needs 2 pops.</p>
        <p className="hidden md:block text-white/30 text-[11px] mt-1 text-center">⌨️ <b>←→</b> aim (Shift = fine) · <b>Space</b> shoot · <b>S</b> swap · <b>R</b> restart</p>

        <AnimatePresence>
          {result && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
              <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }}
                className="bg-gradient-to-b from-[#151525] to-[#0A0A15] border border-white/10 p-6 rounded-3xl max-w-xs w-full text-center shadow-2xl">
                {result.won ? (
                  <>
                    <Trophy className="w-14 h-14 mx-auto text-yellow-400 mb-2" />
                    <p className="text-sm font-bold text-white/50 uppercase tracking-widest">Level {level.toLocaleString('en-IN')}</p>
                    <h3 className="text-2xl font-black text-white mb-1">LEVEL UP! 🎉</h3>
                    {level < MAX_LEVEL && <p className="text-[#00F0FF] text-sm font-bold mb-1">You're now on Level {(level + 1).toLocaleString('en-IN')}</p>}
                    <p className="text-3xl tracking-widest text-yellow-300 mb-2"><span className="sr-only">{result.stars} of 3 stars</span><span aria-hidden="true">{'★'.repeat(result.stars)}</span><span aria-hidden="true" className="text-white/20">{'☆'.repeat(3 - result.stars)}</span></p>
                  </>
                ) : (
                  <>
                    <div className="text-5xl mb-2">💥</div>
                    <p className="text-sm font-bold text-white/50 uppercase tracking-widest">Level {level.toLocaleString('en-IN')}</p>
                    <h3 className="text-2xl font-black text-red-500 mb-1">GAME OVER</h3>
                    <p className="text-white/60 text-xs mb-3">{s.shotLimit && s.shots >= s.shotLimit ? `Out of shots! This is a tough level — clear it in ${s.shotLimit} shots. Every retry deals the bubbles in a new order.` : 'The bubbles reached the red line.'}</p>
                  </>
                )}
                <div className="bg-black/30 rounded-2xl p-3 mb-5 border border-white/5 flex justify-around">
                  <div><div className="text-[10px] text-white/50 uppercase">Score</div><div className="text-lg font-black text-white">{result.score.toLocaleString('en-IN')}</div></div>
                  <div><div className="text-[10px] text-white/50 uppercase">Shots</div><div className="text-lg font-black text-[#00F0FF]">{result.shots}</div></div>
                  <div><div className="text-[10px] text-white/50 uppercase">Coins</div><div className="text-lg font-black text-[#FFD54A]">{result.coinsSaved === null ? '…' : result.coinsSaved ? `+${(result.coins ?? 0).toLocaleString('en-IN')}` : '—'}</div></div>
                </div>
                <div className="flex flex-col gap-2.5">
                  {result.won && level < MAX_LEVEL && (
                    <button onClick={onNext} className="w-full py-3.5 font-black text-white bg-gradient-to-r from-[#00F0FF] to-[#B026FF] rounded-xl active:scale-95">PLAY LEVEL {(level + 1).toLocaleString('en-IN')} →</button>
                  )}
                  {result.won && level >= MAX_LEVEL && <p className="text-[#00F0FF] font-black text-sm">🎉 You've finished every level! 🎉</p>}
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
    </>
  );
}
