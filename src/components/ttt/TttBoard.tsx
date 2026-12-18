/**
 * The Tic Tac Toe board, shared by the level game and the friends games.
 * Owns the canvas, the 3D view (downloaded only when used; falls back to 2D)
 * or the 2D view, the frame loop and taps (`onTap(cell)`). Each frame:
 * `before(now)` (bot moves etc.), then the new game events go to the view
 * and to `after(now, events)` (sounds, banners).
 */
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MutableRefObject, type ReactNode } from 'react';
import type { Ev, State } from '../../lib/ttt/engine';
import type { Board3D } from '../../lib/ttt/render3d';
import type { Theme } from '../../lib/ttt/theme';
import { drawFrame, freshView, H, W, type Highlight, type View2D } from '../../lib/ttt/draw';
import { cellAt, HALF } from '../../lib/ttt/view';
import { hasWebGL, type ViewMode } from '../snl/SnlBoard';
export { hasWebGL, type ViewMode };

interface Props {
  stateRef: MutableRefObject<State>;
  clockRef: MutableRefObject<number>;
  pausedRef: MutableRefObject<boolean>;
  theme: Theme;
  mode: ViewMode;
  onFail3d: () => void;
  rebuild: number;
  highlight: () => Highlight;
  before: (now: number) => void;
  after: (now: number, evs: Ev[]) => void;
  onTap: (cell: number) => void;
  children?: ReactNode;
}

export function TttBoard({ stateRef, clockRef, pausedRef, theme, mode, onFail3d, rebuild, highlight, before, after, onTap, children }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const view2d = useRef<View2D>(freshView());
  const r3dRef = useRef<Board3D | null>(null);
  const evSeen = useRef(0);
  const [loading3d, setLoading3d] = useState(false);
  const cb = useRef({ highlight, before, after, onFail3d, onTap });
  cb.current = { highlight, before, after, onFail3d, onTap };

  useEffect(() => { view2d.current = freshView(); evSeen.current = stateRef.current.events.length; }, [rebuild, stateRef]);

  useEffect(() => {
    if (mode !== '3d') return;
    const cv = canvasRef.current; if (!cv) return;
    let cancelled = false;
    setLoading3d(true);
    import('../../lib/ttt/render3d').then(({ create3D }) => {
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
      if (!pausedRef.current) { clockRef.current += dt; c.before(clockRef.current); }
      const now = clockRef.current, s = stateRef.current;
      if (s.events.length < evSeen.current) evSeen.current = 0;
      const evs = pausedRef.current ? [] : s.events.slice(evSeen.current);
      evSeen.current += evs.length;
      if (evs.length) c.after(now, evs);
      const hl = c.highlight();
      if (ctx) { ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); drawFrame(ctx, s, view2d.current, evs, now, hl, theme); }
      else if (r3dRef.current) { try { r3dRef.current.draw({ s, evs, now, highlight: hl }); } catch { r3dRef.current = null; c.onFail3d(); } }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [mode, theme, rebuild, clockRef, pausedRef, stateRef]);

  const tap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cv = canvasRef.current; if (!cv) return;
    let p: { x: number; y: number } | null;
    if (mode === '3d') p = r3dRef.current?.pick(e.clientX, e.clientY) ?? null;
    else { const r = cv.getBoundingClientRect(); const u = (W - 36) / (2 * HALF); p = { x: (((e.clientX - r.left) / r.width) * W - W / 2) / u, y: (((e.clientY - r.top) / r.height) * H - H / 2) / u }; }
    if (!p) return;
    const c = cellAt(stateRef.current, p.x, p.y);
    if (c >= 0) cb.current.onTap(c);
  };

  return (
    <div className="relative w-full rounded-3xl overflow-hidden border border-white/10 shadow-2xl"
      style={{ maxWidth: 'min(520px, max(260px, calc(100dvh - 330px)))', aspectRatio: '1 / 1' }}>
      {mode === '2d'
        ? <canvas key={`2d${rebuild}`} ref={canvasRef} width={W * 2} height={H * 2} onPointerDown={tap} className="w-full h-full block touch-manipulation" />
        : <canvas key={`3d${rebuild}`} ref={canvasRef} onPointerDown={tap} className="w-full h-full block touch-manipulation" />}
      {loading3d && <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-white text-sm font-bold">Loading 3D…</div>}
      {children}
      <CellButtons s={stateRef.current} onTap={(c) => cb.current.onTap(c)} />
    </div>
  );
}

/**
 * Medium round 15 (GAM-B16): the board is drawn on a canvas, so screen-reader
 * and keyboard players get a grid of real buttons too, one per square. It is
 * hidden until it has keyboard focus, then shows over the board.
 */
const MARK = ['empty', 'yours', 'other player'];

/** Round 11 (GAM-I11): arrow keys move between squares; every square is at least 44 px. */
export function nextCell(i: number, n: number, key: string): number {
  const r = Math.floor(i / n), c = i % n;
  if (key === 'ArrowRight') return r * n + Math.min(n - 1, c + 1);
  if (key === 'ArrowLeft') return r * n + Math.max(0, c - 1);
  if (key === 'ArrowDown') return Math.min(n - 1, r + 1) * n + c;
  if (key === 'ArrowUp') return Math.max(0, r - 1) * n + c;
  return i;
}
function moveFocus(e: ReactKeyboardEvent<HTMLButtonElement>, i: number, n: number) {
  const j = nextCell(i, n, e.key);
  if (j === i) return;
  e.preventDefault();
  const btn = e.currentTarget.parentElement?.children[j] as HTMLElement | undefined;
  btn?.focus();
}
function CellButtons({ s, onTap }: { s: { cfg: { n: number; ultimate?: boolean }; board: number[] }; onTap: (cell: number) => void }) {
  const n = s.cfg.ultimate ? 9 : s.cfg.n;
  if (!n || s.board.length !== n * n) return null;
  return (
    <div role="grid" aria-label="Board squares"
      className="sr-only focus-within:not-sr-only focus-within:absolute focus-within:inset-2 focus-within:grid focus-within:gap-1 focus-within:p-1 focus-within:bg-black/80 focus-within:rounded-2xl focus-within:overflow-auto"
      style={{ gridTemplateColumns: `repeat(${n}, minmax(44px, 1fr))` }}>
      {s.board.map((v, i) => (
        <button key={i} type="button" role="gridcell" onClick={() => onTap(i)}
          aria-label={`Row ${Math.floor(i / n) + 1}, column ${(i % n) + 1}, ${MARK[v] ?? 'taken'}`}
          aria-disabled={v !== 0}
          onKeyDown={(e) => moveFocus(e, i, n)}
          className="min-h-11 min-w-11 rounded-md bg-white/10 text-white text-sm font-bold focus:outline focus:outline-2 focus:outline-cyan-300">
          {v === 1 ? '⚡' : v === 2 ? '💜' : ''}
        </button>
      ))}
    </div>
  );
}
