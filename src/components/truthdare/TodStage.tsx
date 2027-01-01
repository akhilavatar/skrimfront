/**
 * The Truth or Dare stage, shared by the level game and friends rooms.
 * Owns the frame loop (`before(now)` moves time on, new game events go to
 * the view and to `after(now, events)`), and shows either the 3D room with
 * the spinning bottle (downloaded only when used; falls back to 2D) or a 2D
 * stage with a spinning bottle and player chips. The current truth/dare is
 * drawn on top either way.
 */
import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import type { Ev, State } from '../../lib/truthdare/engine';
import type { Stage3D } from '../../lib/truthdare/render3d';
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

export function TodStage({ stateRef, clockRef, pausedRef, mode, onFail3d, rebuild, avatars, hue, me, before, after, children }: Props) {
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
    import('../../lib/truthdare/render3d').then(({ create3D }) => {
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
        if (evs.some((e) => e.k === 'spin' || e.k === 'result')) pop.current++;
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
  const who = s.players[s.who];
  const name = (i: number) => (i === me && !s.cfg.friends ? 'You' : s.players[i]?.name ?? '');
  const banner = s.phase === 'spin' ? null
    : s.phase === 'choose' ? { top: `${name(s.who)} ${s.who === me && !s.cfg.friends ? 'are' : 'is'} up!`, body: 'Truth or dare?' }
    : (s.phase === 'truth' || s.phase === 'do' || s.phase === 'vote') && s.prompt ? { top: `${s.kind === 'D' ? '🔥 DARE' : '💬 TRUTH'} · ${name(s.who)}`, body: s.prompt.text }
    : s.phase === 'dare' && s.ch ? { top: `🔥 DARE · ${name(s.who)}`, body: CH_TITLE[s.ch.type] } : null;
  const overlay = banner && who && (
    <AnimatePresence mode="wait">
      <motion.div key={`${s.turn}-${s.phase === 'choose' ? 'c' : 'p'}`} initial={{ y: -16, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ opacity: 0, y: 10 }} transition={{ type: 'spring', damping: 15 }}
        className={`absolute left-2 right-2 top-2 pointer-events-none text-center px-3 py-2 rounded-2xl backdrop-blur-[2px] border ${s.kind === 'D' ? 'bg-orange-950/75 border-orange-300/40' : 'bg-black/65 border-white/15'}`}>
        <p className={`text-[11px] font-black tracking-widest ${s.kind === 'D' ? 'text-orange-300' : 'text-sky-300'}`}>{banner.top}</p>
        <p className="text-white font-black text-[15px] sm:text-lg leading-snug">{banner.body}</p>
      </motion.div>
    </AnimatePresence>
  );
  const spinning = s.phase === 'spin';
  return (
    <div className="relative w-full rounded-3xl overflow-hidden border border-white/10 shadow-2xl"
      style={{ maxWidth: 640, aspectRatio: mode === '3d' ? '16 / 10' : undefined, background: `radial-gradient(ellipse at 50% 40%, hsl(${hue} 50% 22%), hsl(${hue} 45% 6%) 75%)` }}>
      {mode === '3d'
        ? <canvas key={`3d${rebuild}`} ref={canvasRef} className="w-full h-full block" />
        : (
          <div className="px-2 pt-24 pb-3 flex flex-col items-center gap-2 min-h-[220px]">
            <motion.div key={s.turn} initial={{ rotate: 0 }} animate={{ rotate: spinning ? 1440 + s.who * (360 / Math.max(1, s.players.length)) : 1440 + s.who * (360 / Math.max(1, s.players.length)) }} transition={{ duration: 2.4, ease: [0.15, 0.6, 0.2, 1] }}
              className="text-5xl select-none">🍾</motion.div>
            <div className="flex flex-wrap justify-center gap-1.5 mt-1">
              {s.players.map((pl, i) => (
                <motion.div key={i} animate={i === s.who && !spinning ? { scale: [1, 1.12, 1] } : { scale: 1 }} transition={{ duration: 0.5 }}
                  className={`flex items-center gap-1 rounded-full px-2 py-0.5 border text-[11px] font-black ${i === s.who && !spinning ? (s.kind === 'D' ? 'bg-orange-500/30 border-orange-300 text-white' : 'bg-sky-500/30 border-sky-300 text-white') : 'bg-black/40 border-white/15 text-white/85'}`}>
                  <span className="text-base leading-none">{avatars[i] ?? '🙂'}</span>
                  <span className="max-w-[80px] truncate">{name(i)}</span>
                  <span className="text-amber-200">{pl.left ? '—' : pl.score.toLocaleString('en-IN')}</span>
                  {s.phase === 'vote' && i !== s.who && s.votes[i] >= 0 && <span>🗳️</span>}
                </motion.div>
              ))}
            </div>
          </div>
        )}
      {overlay}
      {loading3d && <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-white text-sm font-bold">Setting up the room…</div>}
      {children}
    </div>
  );
}
const CH_TITLE: Record<string, string> = { spot: '🔍 Spot the odd one', memory: '🧠 Memory challenge', quick: '⚡ Quick-fire challenge', reaction: '🚦 Reaction challenge', scramble: '🔤 Word scramble' };
