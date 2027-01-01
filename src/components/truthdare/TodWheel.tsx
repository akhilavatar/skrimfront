/**
 * Truth or Dare wheel for playing together (one phone, or a couple online).
 * A 3D wheel (lib/truthdare/wheel3d.ts, downloaded only when used) or a 2D
 * one when the phone can't show 3D. Flick it (or tap Spin): the parent picks
 * where it lands (so two phones can land on the same name) and passes the
 * spin in; the wheel eases out, ticks on every peg (sound, a small buzz, the
 * flapper kicks), then reports the slice under the pointer.
 */
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent, type RefObject } from 'react';
import { hasWebGL } from '../snl/SnlBoard';
import { sfx } from '../../lib/truthdare/ui';
import type { Wheel3D } from '../../lib/truthdare/wheel3d';
import { pegAt, pegCount, rotationAt, sliceAt } from '../../lib/truthdare/wheelSpin';

export interface WheelSpin { id: number; to: number; ms: number }

interface Props {
  names: string[];
  colors: string[];
  /** A new `id` starts a spin from where the wheel is now to `to` degrees over `ms`. */
  spin: WheelSpin | null;
  /** The wheel stopped on this slice. */
  onLanded: (index: number) => void;
  /** The player flicked or tapped the wheel: speed in pixels per millisecond (0 for a tap). */
  onFlick?: (pxPerMs: number) => void;
  canFlick: boolean;
  /** Light up this slice (after it landed). */
  winner: number | null;
  /** The wheel's resting angle when it first shows (e.g. the last spin's). */
  startAt?: number;
}

const SIZE = 300;

export function TodWheel({ names, colors, spin, onLanded, onFlick, canFlick, winner, startAt = 0 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const flatRef = useRef<HTMLDivElement>(null);
  const flapRef = useRef<HTMLDivElement>(null);
  const w3d = useRef<Wheel3D | null>(null);
  const [use3d, setUse3d] = useState(() => hasWebGL());
  const rot = useRef(startAt);
  const anim = useRef<{ from: number; to: number; ms: number; start: number; id: number } | null>(null);
  const lastPeg = useRef(0);
  const lastBuzz = useRef(0);
  const cb = useRef({ onLanded, winner });
  cb.current = { onLanded, winner };
  const n = names.length;
  const pegs = pegCount(n);
  const key = names.join('|') + colors.join('|');

  // 3D wheel (falls back to 2D if it can't start)
  useEffect(() => {
    if (!use3d) return;
    const cv = canvasRef.current; if (!cv) return;
    let cancelled = false;
    import('../../lib/truthdare/wheel3d').then(({ createWheel3D }) => {
      if (cancelled) return;
      try { w3d.current = createWheel3D(cv, names, colors); } catch { setUse3d(false); }
    }).catch(() => { if (!cancelled) setUse3d(false); });
    return () => { cancelled = true; w3d.current?.dispose(); w3d.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [use3d, key]);

  // a new spin
  useEffect(() => {
    if (!spin || anim.current?.id === spin.id) return;
    anim.current = { from: rot.current, to: spin.to, ms: spin.ms, start: performance.now(), id: spin.id };
    lastPeg.current = pegAt(rot.current, pegs);
  }, [spin, pegs]);

  // frame loop
  useEffect(() => {
    let raf = 0;
    const loop = (t: number) => {
      const a = anim.current;
      let speed = 0;
      if (a) {
        const el = t - a.start;
        const prev = rot.current;
        rot.current = rotationAt(a.from, a.to, a.ms, el);
        speed = Math.min(1, Math.abs(rot.current - prev) / 25);
        const peg = pegAt(rot.current, pegs);
        if (peg !== lastPeg.current) {
          lastPeg.current = peg;
          sfx.play('tap');
          w3d.current?.kick();
          if (flapRef.current) { flapRef.current.style.transform = 'rotate(-28deg)'; window.setTimeout(() => { if (flapRef.current) flapRef.current.style.transform = 'rotate(0deg)'; }, 70); }
          if (t - lastBuzz.current > 45) { lastBuzz.current = t; try { navigator.vibrate?.(5); } catch { /* no vibration */ } }
        }
        if (el >= a.ms) {
          anim.current = null;
          rot.current = a.to;
          try { navigator.vibrate?.([60, 40, 120]); } catch { /* no vibration */ }
          cb.current.onLanded(sliceAt(a.to, n));
        }
      }
      if (flatRef.current) flatRef.current.style.transform = `rotate(${rot.current}deg)`;
      w3d.current?.draw(rot.current, speed, anim.current ? null : cb.current.winner, t / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [n, pegs]);

  // flick: speed of the swipe across the wheel
  const down = useRef<{ x: number; y: number; t: number } | null>(null);
  const onDown = (e: RPointerEvent) => { if (canFlick) down.current = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onUp = (e: RPointerEvent) => {
    const d = down.current; down.current = null;
    if (!d || !canFlick || !onFlick) return;
    const dt = Math.max(16, performance.now() - d.t);
    const dist = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    onFlick(dist < 12 ? 0 : dist / dt);
  };

  return (
    <div
      className={`relative select-none touch-none ${canFlick ? 'cursor-grab active:cursor-grabbing' : ''}`}
      style={{ width: use3d ? 340 : SIZE, height: use3d ? 340 : SIZE, maxWidth: '88vw', maxHeight: '88vw' }}
      onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => { down.current = null; }}
      role={canFlick ? 'button' : undefined} aria-label={canFlick ? 'Flick the wheel to spin it' : 'The wheel'} data-testid="tod-wheel"
    >
      {use3d ? (
        <canvas ref={canvasRef} className="w-full h-full block" />
      ) : (
        <FlatWheel names={names} colors={colors} spinRef={flatRef} flapRef={flapRef} />
      )}
    </div>
  );
}

/** The 2D wheel: an SVG face turned by the frame loop, with a flapper on top. */
function FlatWheel({ names, colors, spinRef, flapRef }: { names: string[]; colors: string[]; spinRef: RefObject<HTMLDivElement | null>; flapRef: RefObject<HTMLDivElement | null> }) {
  const size = SIZE, c = size / 2, r = size / 2, n = Math.max(1, names.length), s = 360 / n;
  return (
    <>
      <div ref={flapRef} className="absolute top-0 left-1/2 -ml-4 -mt-7 z-20 drop-shadow-xl flex flex-col items-center transition-transform duration-75" style={{ transformOrigin: '50% 20%' }}>
        <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-md border-4 border-amber-300"><div className="w-3 h-3 bg-red-500 rounded-full" /></div>
        <div className="w-0 h-0 border-l-[10px] border-r-[10px] border-t-[20px] border-l-transparent border-r-transparent border-t-white -mt-1" />
      </div>
      <div ref={spinRef} className="w-full h-full rounded-full border-4 border-amber-300/70 shadow-[0_0_40px_rgba(251,191,36,0.25)] overflow-hidden" style={{ transformOrigin: 'center center' }}>
        <svg width="100%" height="100%" viewBox={`0 0 ${size} ${size}`}>
          {names.map((name, i) => {
            const a0 = (i * s * Math.PI) / 180, a1 = ((i + 1) * s * Math.PI) / 180, mid = (a0 + a1) / 2;
            const x1 = c + r * Math.cos(a0), y1 = c + r * Math.sin(a0), x2 = c + r * Math.cos(a1), y2 = c + r * Math.sin(a1);
            const tx = c + r * 0.62 * Math.cos(mid), ty = c + r * 0.62 * Math.sin(mid);
            return (
              <g key={i}>
                <path d={`M ${c} ${c} L ${x1} ${y1} A ${r} ${r} 0 ${s > 180 ? 1 : 0} 1 ${x2} ${y2} Z`} fill={colors[i % colors.length]} stroke="rgba(0,0,0,0.15)" strokeWidth="2" />
                <text x={tx} y={ty} fill="white" fontSize="17" fontWeight="bold" textAnchor="middle" dominantBaseline="middle" transform={`rotate(${(mid * 180) / Math.PI}, ${tx}, ${ty})`}>{name.slice(0, 12)}</text>
              </g>
            );
          })}
          {Array.from({ length: pegCount(n) }, (_, k) => { const a = (k * 2 * Math.PI) / pegCount(n); return <circle key={k} cx={c + (r - 8) * Math.cos(a)} cy={c + (r - 8) * Math.sin(a)} r="4" fill="#fde68a" />; })}
          <circle cx={c} cy={c} r={r * 0.14} fill="#1f2937" stroke="white" strokeWidth="3" />
        </svg>
      </div>
    </>
  );
}
