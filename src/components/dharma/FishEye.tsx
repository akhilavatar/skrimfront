/**
 * Dharmakshetra — an archery level at the turning fish target, played with
 * the archery shot's rules and pictures (lib/archery/sim.ts, render3d/render2d):
 * look at the reflection in the water bowl, lead the fish, and let go. Three
 * arrows; an eye is 3 stars. Press and hold to draw, move to aim, let go to
 * shoot (Space draws and arrow keys aim on a keyboard).
 */
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { resolveShot, scoreFor, starsFor, type LevelDef, type ShotResult } from '../../lib/archery/sim';
import type { Mark, Renderer } from '../../lib/archery/render3d';

const TOUCH_LIFT = 70;
const FULL_DRAW = 0.6;
const now = () => performance.now() / 1000;
function hasWebGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }

export interface FishResult { stars: number; score: number; won: boolean; eye: boolean }

export function FishEye({ level, running, onDone, t }: { level: LevelDef; running: boolean; onDone: (r: FishResult) => void; t: (k: string, v?: Record<string, string | number>) => string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const aim = useRef<{ x: number; y: number } | null>(null);
  const drawFrom = useRef<number | null>(null);
  const shots = useRef<{ res: ShotResult; from: number; land: number }[]>([]);
  const marks = useRef<Mark[]>([]);
  const start = useRef(now());
  const done = useRef(false);
  const [left, setLeft] = useState(level.arrows);
  const [timeLeft, setTimeLeft] = useState(level.time);
  const [last, setLast] = useState<string | null>(null);
  const runRef = useRef(running);
  runRef.current = running;

  useEffect(() => { if (running) { start.current = now(); shots.current = []; marks.current = []; done.current = false; setLeft(level.arrows); setLast(null); } }, [running, level]);

  useEffect(() => {
    const cv = canvasRef.current; if (!cv) return;
    let cancelled = false;
    const use2D = () => import('../../lib/archery/render2d').then(({ create2D }) => { if (!cancelled) rendererRef.current = create2D(cv, level) as unknown as Renderer; });
    if (hasWebGL()) import('../../lib/archery/render3d').then(({ create3D }) => { if (cancelled) return; try { rendererRef.current = create3D(cv, level, { quality: 'medium' }); } catch { void use2D(); } }).catch(() => void use2D());
    else void use2D();
    const onResize = () => rendererRef.current?.resize();
    window.addEventListener('resize', onResize);
    let raf = 0, hud = 0;
    const frame = () => {
      const tt = now() - start.current;
      for (const s of shots.current) if (s.land <= tt && !marks.current.some((m) => m.at === s.land)) {
        marks.current.push({ x: s.res.impact.x, y: s.res.impact.y, hit: s.res.hit, at: s.land });
        setLast(s.res.hit);
      }
      const draw = drawFrom.current === null ? 0 : Math.min(1, (now() - drawFrom.current) / FULL_DRAW);
      rendererRef.current?.render({ t: tt, aim: aim.current, draw, flying: shots.current.filter((s) => tt < s.land).map((s) => ({ x: s.res.impact.x, y: s.res.impact.y, from: s.from, land: s.land })), marks: marks.current, arrowColour: '#b45309' });
      if (runRef.current && !done.current) {
        const all = shots.current.map((s) => s.res);
        const landed = shots.current.every((s) => s.land <= tt);
        const out = tt >= level.time || (shots.current.length >= level.arrows && landed) || all.some((r) => r.hit === 'eye') && landed;
        if (out) {
          done.current = true;
          const stars = starsFor(all), score = Math.min(3000, scoreFor(level, all, Math.max(0, level.time - tt)) * 2);
          onDone({ stars, score, won: stars > 0, eye: all.some((r) => r.hit === 'eye') });
        }
      }
      if (tt - hud > 0.25) { hud = tt; setTimeLeft(Math.max(0, Math.ceil(level.time - tt))); }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelled = true; cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); rendererRef.current?.dispose(); rendererRef.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level]);

  const shoot = () => {
    if (!runRef.current || done.current || drawFrom.current === null) return;
    const held = now() - drawFrom.current; drawFrom.current = null;
    if (held < 0.15 || !aim.current || shots.current.length >= level.arrows) return;
    const at = now() - start.current;
    // a weak draw drops short of the wheel: the shot lands lower in the bowl
    const weak = held < FULL_DRAW ? (FULL_DRAW - held) * 0.25 : 0;
    const res = resolveShot(level, { aim: { ...aim.current }, at, shake: { x: 0, y: -weak } });
    shots.current.push({ res, from: at, land: at + level.flight });
    setLeft(level.arrows - shots.current.length);
  };
  const aimAt = (e: RPointerEvent) => { const p = rendererRef.current?.toBowl(e.clientX, e.clientY - (e.pointerType === 'touch' ? TOUCH_LIFT : 0)); if (p) aim.current = p; };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const a = aim.current ?? { x: 0, y: 0.5 }, st = 0.035;
      if (e.key === 'ArrowLeft') aim.current = { x: Math.max(-1, a.x - st), y: a.y };
      else if (e.key === 'ArrowRight') aim.current = { x: Math.min(1, a.x + st), y: a.y };
      else if (e.key === 'ArrowUp') aim.current = { x: a.x, y: Math.min(1, a.y + st) };
      else if (e.key === 'ArrowDown') aim.current = { x: a.x, y: Math.max(-1, a.y - st) };
      else if (e.key === ' ' && drawFrom.current === null) { if (!aim.current) aim.current = a; drawFrom.current = now(); }
      else return;
      e.preventDefault();
    };
    const up = (e: KeyboardEvent) => { if (e.key === ' ') shoot(); };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="absolute inset-0 touch-none"
      onPointerDown={(e) => { if (!runRef.current) return; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); aimAt(e); drawFrom.current = now(); }}
      onPointerMove={(e) => { if (drawFrom.current !== null || e.pointerType === 'mouse') aimAt(e); }}
      onPointerUp={shoot}>
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" aria-label={t('fishTitle')} />
      {running && (
        <div className="absolute left-3 top-[3.9rem] px-3 py-1.5 rounded-xl bg-black/55 text-white text-xs font-bold pointer-events-none">
          🏹 {t('arrowsLeft', { n: left })} · ⏱ {timeLeft}s
        </div>
      )}
      {last && <div key={marks.current.length} className="absolute left-1/2 top-[22%] -translate-x-1/2 px-4 py-2 rounded-2xl bg-black/60 text-amber-200 text-sm font-black pointer-events-none">{t(`fish_${last}`)}</div>}
      {running && <p className="absolute inset-x-0 bottom-6 text-center text-white/85 text-xs drop-shadow pointer-events-none">{t('fishHint')}</p>}
    </div>
  );
}

/** For the level checker: the archery checker proves the turning target can be hit. */
export { check as checkFish } from '../../lib/archery/checker';
