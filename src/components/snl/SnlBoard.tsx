/**
 * The Snakes & Ladders board, shared by the level game and the friends games
 * (same phone / online party). Owns the canvas, the 3D view (downloaded only
 * when used; falls back to 2D) or the 2D view, and the animation loop. The
 * game logic stays in the screen: `before(now)` runs first each frame (feed
 * new events, bot turns…), then the animation advances, then `after(now, fx)`
 * gets the effects that just started (banners, sounds).
 */
import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import type { State } from '../../lib/snl/engine';
import type { Animator, FxNow } from '../../lib/snl/anim';
import type { Board3D, DiceView } from '../../lib/snl/render3d';
import type { Theme } from '../../lib/snl/theme';
import { drawFrame, freshView, H, W, type View2D } from '../../lib/snl/draw';

export type ViewMode = '3d' | '2d';
export function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

interface Props {
  stateRef: MutableRefObject<State>;
  animRef: MutableRefObject<Animator>;
  clockRef: MutableRefObject<number>;
  pausedRef: MutableRefObject<boolean>;
  theme: Theme;
  mode: ViewMode;
  onFail3d: () => void;
  rebuild: number;
  speed: () => number;
  dice: () => DiceView | null;
  highlight: () => { cell: number; good: boolean }[];
  labels: string[];
  before: (now: number) => void;
  after: (now: number, fx: FxNow[]) => void;
  children?: ReactNode;
}

export function SnlBoard({ stateRef, animRef, clockRef, pausedRef, theme, mode, onFail3d, rebuild, speed, dice, highlight, labels, before, after, children }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const view2d = useRef<View2D>(freshView());
  const r3dRef = useRef<Board3D | null>(null);
  const [loading3d, setLoading3d] = useState(false);
  const cb = useRef({ speed, dice, highlight, labels, before, after, onFail3d });
  cb.current = { speed, dice, highlight, labels, before, after, onFail3d };

  useEffect(() => { view2d.current = freshView(); }, [rebuild]);

  useEffect(() => {
    if (mode !== '3d') return;
    const cv = canvasRef.current; if (!cv) return;
    let cancelled = false;
    setLoading3d(true);
    import('../../lib/snl/render3d').then(({ create3D }) => {
      if (cancelled) return;
      r3dRef.current = create3D(cv, theme, stateRef.current);
      setLoading3d(false);
    }).catch(() => { if (!cancelled) { setLoading3d(false); cb.current.onFail3d(); } });
    return () => { cancelled = true; r3dRef.current?.dispose(); r3dRef.current = null; };
  }, [mode, theme, rebuild, stateRef]);

  useEffect(() => {
    const cv = canvasRef.current; if (!cv) return;
    const ctx = mode === '2d' ? cv.getContext('2d') : null;
    let raf = 0, last = performance.now();
    const loop = (t: number) => {
      const dt = Math.min(0.1, (t - last) / 1000); last = t;
      const c = cb.current;
      if (!pausedRef.current) clockRef.current += dt * c.speed();
      const now = clockRef.current;
      if (!pausedRef.current) c.before(now);
      const anim = animRef.current, s = stateRef.current;
      const fx = pausedRef.current ? [] : anim.update(now);
      if (!pausedRef.current) c.after(now, fx);
      const hl = c.highlight();
      if (ctx) { ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); drawFrame(ctx, s, theme, view2d.current, anim.pieces, fx, now, hl, c.labels); }
      else if (r3dRef.current) { try { r3dRef.current.draw({ s, pieces: anim.pieces, fx, dice: c.dice(), now, focus: anim.busy ? anim.focus : -1, highlight: hl, labels: c.labels }); } catch { r3dRef.current = null; c.onFail3d(); } }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [mode, theme, rebuild, animRef, clockRef, pausedRef, stateRef]);

  return (
    <div className="relative w-full rounded-3xl overflow-hidden border border-white/10 shadow-2xl"
      style={{ maxWidth: 'min(520px, max(260px, calc(100dvh - 330px)))', aspectRatio: '1 / 1' }}>
      {mode === '2d'
        ? <canvas key={`2d${rebuild}`} ref={canvasRef} width={W * 2} height={H * 2} className="w-full h-full block" />
        : <canvas key={`3d${rebuild}`} ref={canvasRef} className="w-full h-full block" />}
      {loading3d && <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-white text-sm font-bold">Loading 3D…</div>}
      {children}
    </div>
  );
}
