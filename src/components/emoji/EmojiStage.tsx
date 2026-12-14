/**
 * The Emoji Guess stage, shared by the level game and friends rooms.
 * Owns the frame loop (`before(now)` moves time on, new game events go to
 * the view and to `after(now, events)`), and shows either the 3D puzzle
 * studio (downloaded only when used; falls back to 2D) or a 2D stage with
 * the emoji clue big and a strip of player chips.
 */
import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import type { Ev, State } from '../../lib/emoji/engine';
import type { Stage3D } from '../../lib/emoji/render3d';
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

export function EmojiStage({ stateRef, clockRef, pausedRef, mode, onFail3d, rebuild, avatars, hue, me, before, after, children }: Props) {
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
    import('../../lib/emoji/render3d').then(({ create3D }) => {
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
        if (evs.some((e) => e.k === 'solved' || e.k === 'ask')) pop.current++;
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
  const p = s.ps[s.pi];
  const showAns = s.phase !== 'ask';
  return (
    <div className="relative w-full rounded-3xl overflow-hidden border border-white/10 shadow-2xl"
      style={{ maxWidth: 640, aspectRatio: mode === '3d' ? '16 / 9' : undefined, background: `radial-gradient(ellipse at 50% 0%, hsl(${hue} 70% 22%), hsl(${hue} 60% 6%) 70%)` }}>
      {mode === '3d'
        ? (
          <>
            <canvas key={`3d${rebuild}`} ref={canvasRef} className="w-full h-full block" />
            {/* the clue, big and sharp on top of the studio's LED wall */}
            <AnimatePresence mode="wait">
              {p && (s.phase === 'ask' || s.phase === 'reveal') && (
                <motion.div key={`${s.pi}-${showAns}`} initial={{ y: -20, opacity: 0, scale: 0.7 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.15 }}
                  transition={{ type: 'spring', damping: 13 }}
                  className="absolute left-1/2 top-[19%] -translate-x-1/2 pointer-events-none text-center px-4 py-1.5 rounded-2xl bg-black/35 backdrop-blur-[2px] border border-white/10 shadow-[0_0_30px_rgba(251,191,36,0.25)]">
                  <p className="text-4xl sm:text-5xl leading-tight tracking-wide whitespace-nowrap drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)]">{p.e}</p>
                  {showAns && <p className="text-amber-200 font-black text-base sm:text-lg tracking-widest">{p.a}</p>}
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )
        : (
          <div className="px-2 pt-4 pb-2 flex flex-col items-center gap-2 min-h-[170px]">
            <AnimatePresence mode="wait">
              {p && (
                <motion.div key={`${s.pi}-${showAns}`} initial={{ scale: 0.6, opacity: 0, rotate: -6 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} exit={{ scale: 1.2, opacity: 0 }}
                  transition={{ type: 'spring', damping: 12 }} className="text-center">
                  <p className="text-5xl sm:text-6xl leading-tight tracking-wide drop-shadow-[0_6px_18px_rgba(0,0,0,0.5)]">{p.e}</p>
                  {showAns && <p className="mt-1 text-amber-200 font-black text-xl tracking-widest">{p.a}</p>}
                </motion.div>
              )}
            </AnimatePresence>
            <div className="flex flex-wrap justify-center gap-1.5 mt-1">
              {s.players.map((pl, i) => {
                const done = pl.at >= 0;
                return (
                  <motion.div key={i} animate={done ? { scale: [1, 1.15, 1] } : { scale: 1 }} transition={{ duration: 0.4 }}
                    className={`flex items-center gap-1 rounded-full px-2 py-0.5 border text-[11px] font-black ${done ? 'bg-emerald-500/30 border-emerald-300 text-white' : 'bg-black/40 border-white/15 text-white/85'}`}>
                    <span className="text-base leading-none">{avatars[i] ?? '🙂'}</span>
                    <span className="max-w-[80px] truncate">{i === me && !s.cfg.friends ? 'You' : pl.name}</span>
                    <span className="text-amber-200">{pl.left ? '—' : pl.score.toLocaleString('en-IN')}</span>
                    {done && s.phase === 'ask' && <span>✅</span>}
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}
      {loading3d && <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-white text-sm font-bold">Loading studio…</div>}
      {children}
    </div>
  );
}
