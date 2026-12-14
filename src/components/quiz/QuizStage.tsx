/**
 * The Quiz Battle stage, shared by the level game and friends rooms.
 * Owns the frame loop (`before(now)` moves time on, new game events go to
 * the view and to `after(now, events)`), and shows either the 3D game-show
 * studio (downloaded only when used; falls back to 2D) or a 2D stage of
 * podium cards.
 */
import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { motion } from 'motion/react';
import type { Ev, State } from '../../lib/quiz/engine';
import { places } from '../../lib/quiz/engine';
import type { Stage3D } from '../../lib/quiz/render3d';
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

export function QuizStage({ stateRef, clockRef, pausedRef, mode, onFail3d, rebuild, avatars, hue, me, before, after, children }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const r3dRef = useRef<Stage3D | null>(null);
  const evSeen = useRef(0);
  const [loading3d, setLoading3d] = useState(false);
  const [, force] = useState(0);
  const flashRef = useRef<{ right: boolean[]; at: number } | null>(null);
  const cb = useRef({ before, after, onFail3d });
  cb.current = { before, after, onFail3d };
  const players = stateRef.current.players.length;

  useEffect(() => { evSeen.current = stateRef.current.events.length; }, [rebuild, stateRef]);

  useEffect(() => {
    if (mode !== '3d') return;
    const cv = canvasRef.current; if (!cv) return;
    let cancelled = false;
    setLoading3d(true);
    import('../../lib/quiz/render3d').then(({ create3D }) => {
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
        for (const e of evs) if (e.k === 'reveal') flashRef.current = { right: e.right, at: now };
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
  const pl = places(s);
  const flash = flashRef.current && s.phase !== 'ask' ? flashRef.current : null;
  return (
    <div className="relative w-full rounded-3xl overflow-hidden border border-white/10 shadow-2xl"
      style={{ maxWidth: 640, aspectRatio: mode === '3d' ? '16 / 9' : undefined, background: `radial-gradient(ellipse at 50% 0%, hsl(${hue} 70% 22%), hsl(${hue} 60% 6%) 70%)` }}>
      {mode === '3d'
        ? <canvas key={`3d${rebuild}`} ref={canvasRef} className="w-full h-full block" />
        : (
          <div className="px-2 pt-3 pb-2 flex items-end justify-center gap-2 min-h-[150px]">
            {s.players.map((p, i) => {
              const locked = p.pick !== -1 && s.phase === 'ask';
              const ok = flash?.right[i];
              const top = (s.phase === 'won' || s.phase === 'lost' || s.phase === 'over') && pl[i] === 1;
              return (
                <motion.div key={i} animate={ok === false ? { x: [0, -6, 6, -4, 4, 0] } : top ? { y: [0, -10, 0] } : { y: 0 }}
                  transition={top ? { repeat: Infinity, duration: 0.9 } : { duration: 0.45 }}
                  className="flex flex-col items-center min-w-0 flex-1 max-w-[120px]">
                  <motion.div animate={{ scale: locked ? 1.12 : 1 }} className="text-4xl leading-none mb-1 drop-shadow-lg">{avatars[i] ?? '🙂'}</motion.div>
                  <div className={`w-full rounded-2xl border px-1.5 py-1.5 text-center transition-colors duration-300
                    ${ok === true ? 'bg-emerald-500/30 border-emerald-300' : ok === false ? 'bg-red-500/25 border-red-400' : locked ? 'bg-white/20 border-white' : 'bg-black/40 border-white/15'}`}
                    style={{ height: top ? 78 : 64 }}>
                    <p className="text-[10px] font-black text-white/80 truncate uppercase">{i === me && !s.cfg.friends ? 'You' : p.name}</p>
                    <p className="text-lg font-black text-white leading-tight">{p.left ? '—' : p.score.toLocaleString('en-IN')}</p>
                    <p className="text-[10px] font-bold text-orange-300 leading-none h-3">{p.streak >= 3 ? `🔥 ${p.streak}` : locked ? '🔒 locked' : ''}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      {loading3d && <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-white text-sm font-bold">Loading studio…</div>}
      {children}
    </div>
  );
}
