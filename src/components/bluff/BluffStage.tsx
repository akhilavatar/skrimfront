/**
 * The Bluff Quiz stage, shared by the level game and friends rooms.
 * Owns the frame loop (`before(now)` moves time on, new game events go to
 * the view and to `after(now, events)`), and shows either the 3D card table
 * (downloaded only when used; falls back to 2D) or a 2D stage with player
 * chips. The question is drawn on top either way.
 */
import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import type { Ev, State } from '../../lib/bluff/engine';
import type { Stage3D } from '../../lib/bluff/render3d';
import { hasWebGL, type ViewMode } from '../snl/SnlBoard';
export { hasWebGL, type ViewMode };

interface Props {
  stateRef: MutableRefObject<State>;
  clockRef: MutableRefObject<number>;
  pausedRef: MutableRefObject<boolean>;
  mode: ViewMode;
  onFail3d: () => void;
  rebuild: number;
  avatars: string[];
  hue: number;
  me: number;
  before: (now: number) => void;
  after: (now: number, evs: Ev[]) => void;
  children?: ReactNode;
}

export function BluffStage({ stateRef, clockRef, pausedRef, mode, onFail3d, rebuild, avatars, hue, me, before, after, children }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const r3dRef = useRef<Stage3D | null>(null);
  const evSeen = useRef(0);
  const [loading3d, setLoading3d] = useState(false);
  const [, force] = useState(0);
  const pop = useRef(0);
  const cb = useRef({ before, after, onFail3d });
  cb.current = { before, after, onFail3d };
  const players = stateRef.current.players.length;

  useEffect(() => { evSeen.current = stateRef.current.events.length; }, [rebuild, stateRef]);

  useEffect(() => {
    if (mode !== '3d') return;
    const cv = canvasRef.current; if (!cv) return;
    let cancelled = false;
    setLoading3d(true);
    import('../../lib/bluff/render3d').then(({ create3D }) => {
      if (cancelled) return;
      try { r3dRef.current = create3D(cv, stateRef.current, avatars, hue); } catch { cb.current.onFail3d(); }
      setLoading3d(false);
    }).catch(() => { if (!cancelled) { setLoading3d(false); cb.current.onFail3d(); } });
    return () => { cancelled = true; r3dRef.current?.dispose(); r3dRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, rebuild, stateRef, hue, players]);

  useEffect(() => {
    let raf = 0, last = performance.now();
    const loop = (t: number) => {
      const dt = Math.min(0.1, (t - last) / 1000); last = t;
      const c = cb.current;
      if (!pausedRef.current) { clockRef.current += dt; c.before(clockRef.current); }
      const now = clockRef.current, s = stateRef.current;
      if (s.events.length < evSeen.current) evSeen.current = 0;
      const evs = pausedRef.current ? [] : s.events.slice(evSeen.current);
      evSeen.current += evs.length;
      if (evs.length) {
        if (evs.some((e) => e.k === 'reveal' || e.k === 'ask')) pop.current++;
        c.after(now, evs);
        if (mode === '2d') force((n) => (n + 1) % 1e6);
      }
      if (mode === '3d' && r3dRef.current) { try { r3dRef.current.draw({ s, evs, now }); } catch { r3dRef.current = null; c.onFail3d(); } }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [mode, rebuild, clockRef, pausedRef, stateRef]);

  const s = stateRef.current;
  const q = s.qs[s.qi];
  const live = s.phase === 'write' || s.phase === 'vote' || s.phase === 'reveal';
  const status = (i: number) => { const pl = s.players[i]; if (pl.left) return '🚪'; if (s.phase === 'write') return pl.bluff !== null && (!pl.bot || pl.wroteAt === 0) ? '✍️' : '…'; if (s.phase === 'vote') return pl.vote >= 0 ? '🗳️' : '🤔'; if (s.phase === 'reveal') return pl.gained > 0 ? `+${pl.gained}` : ''; return ''; };
  const question = q && live && (
    <AnimatePresence mode="wait">
      <motion.div key={s.qi} initial={{ y: -16, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ opacity: 0, y: 10 }} transition={{ type: 'spring', damping: 15 }}
        className="absolute left-2 right-2 top-2 pointer-events-none text-center px-3 py-2 rounded-2xl bg-black/65 backdrop-blur-[2px] border border-white/15">
        <p className="text-white font-black text-[15px] sm:text-lg leading-snug">{q.q}</p>
        {s.phase === 'reveal' && <p className="text-emerald-300 font-black text-sm mt-0.5">✅ {q.t}</p>}
      </motion.div>
    </AnimatePresence>
  );
  return (
    <div className="relative w-full rounded-3xl overflow-hidden border border-white/10 shadow-2xl"
      style={{ maxWidth: 640, aspectRatio: mode === '3d' ? '16 / 10' : undefined, background: `radial-gradient(ellipse at 50% 30%, hsl(${hue} 55% 22%), hsl(${hue} 50% 6%) 75%)` }}>
      {mode === '3d'
        ? <canvas key={`3d${rebuild}`} ref={canvasRef} className="w-full h-full block" />
        : (
          <div className="px-2 pt-24 pb-3 flex flex-col items-center gap-2 min-h-[190px]">
            <div className="flex flex-wrap justify-center gap-1.5 mt-1">
              {s.players.map((pl, i) => (
                <motion.div key={i} animate={pl.gained > 0 && s.phase === 'reveal' ? { scale: [1, 1.15, 1] } : { scale: 1 }} transition={{ duration: 0.4 }}
                  className={`flex items-center gap-1 rounded-full px-2 py-0.5 border text-[11px] font-black ${pl.gained > 0 && s.phase === 'reveal' ? 'bg-amber-500/30 border-amber-300 text-white' : 'bg-black/40 border-white/15 text-white/85'}`}>
                  <span className="text-base leading-none">{avatars[i] ?? '🙂'}</span>
                  <span className="max-w-[80px] truncate">{i === me && !s.cfg.friends ? 'You' : pl.name}</span>
                  <span className="text-amber-200">{pl.left ? '—' : pl.score.toLocaleString('en-IN')}</span>
                  <span className="text-white/80">{status(i)}</span>
                </motion.div>
              ))}
            </div>
          </div>
        )}
      {question}
      {loading3d && <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-white text-sm font-bold">Setting the table…</div>}
      {children}
    </div>
  );
}
