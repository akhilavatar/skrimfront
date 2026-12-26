/**
 * 2.5D round 9 — a badge as a medal made of CSS layers: a metal rim in the
 * badge's colour, a dark face with the badge's icon on both sides, a moving
 * shine and a soft shadow. It turns once when it appears (with `drop`, it
 * falls in with a bounce first, for the "you earned a badge" moment), then
 * rests; drag sideways to turn it. No three.js, so it shows on every phone
 * and laptop. On reduced motion it shows still; dragging still works.
 * Use one per sheet or pop-up, never in long lists.
 */
import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { reducedMotion } from '../../lib/threeD';

export function DepthMedal({ icon, color, name, size = 120, drop = false, label }: { icon: string; color: string; name: string; size?: number; drop?: boolean; label?: string }) {
  const [still] = useState(() => reducedMotion());
  const [angle, setAngle] = useState(0);
  const [animate, setAnimate] = useState(false);
  const drag = useRef<{ x: number; a: number } | null>(null);
  const col = color || '#B026FF';

  useEffect(() => {
    if (still) return;
    const t = window.setTimeout(() => { setAnimate(true); setAngle(360); }, drop ? 450 : 150);
    return () => window.clearTimeout(t);
  }, [still, drop]);

  const face = (back: boolean): React.CSSProperties => ({
    position: 'absolute',
    inset: size * 0.1,
    borderRadius: '9999px',
    backfaceVisibility: 'hidden',
    transform: `${back ? 'rotateY(180deg) ' : ''}translateZ(${size * 0.06}px)`,
    background: 'radial-gradient(circle at 50% 40%, #2a2440, #100c1e 75%)',
    boxShadow: `inset 0 0 0 2px ${col}aa, inset 0 6px 14px rgba(255,255,255,0.08)`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: size * 0.4,
  });
  const rim = (back: boolean): React.CSSProperties => ({
    position: 'absolute',
    inset: 0,
    borderRadius: '9999px',
    backfaceVisibility: 'hidden',
    transform: `${back ? 'rotateY(180deg) ' : ''}translateZ(${size * 0.05}px)`,
    background: `conic-gradient(from 210deg, ${col}, #ffffff 12%, ${col} 28%, #00000066 50%, ${col} 72%, #ffffffcc 86%, ${col})`,
  });

  return (
    <motion.div
      role="img"
      aria-label={label ?? `${name} badge`}
      initial={drop && !still ? { y: -120, scale: 0.6, opacity: 0 } : false}
      animate={{ y: 0, scale: 1, opacity: 1 }}
      transition={{ type: 'spring', bounce: 0.5, duration: 0.7 }}
      style={{ width: size, height: size, perspective: size * 6, touchAction: 'pan-y', cursor: 'grab', filter: `drop-shadow(0 12px 14px rgba(0,0,0,0.55)) drop-shadow(0 0 18px ${col}55)` }}
      onPointerDown={(e) => { drag.current = { x: e.clientX, a: angle }; setAnimate(false); (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); }}
      onPointerMove={(e) => { if (drag.current) setAngle(drag.current.a + (e.clientX - drag.current.x) * 1.2); }}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
    >
      <div
        style={{ position: 'relative', width: '100%', height: '100%', transformStyle: 'preserve-3d', transform: `rotateY(${angle}deg)`, transition: animate ? 'transform 1800ms cubic-bezier(.2,.8,.25,1)' : 'none' }}
        onTransitionEnd={() => setAnimate(false)}
      >
        {[-0.05, -0.025, 0, 0.025].map((z) => (
          <div key={z} aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: '9999px', background: col, filter: 'brightness(0.55)', transform: `translateZ(${z * size}px)` }} />
        ))}
        <div aria-hidden style={rim(false)} />
        <div aria-hidden style={rim(true)} />
        <div aria-hidden style={face(false)}>{icon}</div>
        <div aria-hidden style={face(true)}>{icon}</div>
      </div>
    </motion.div>
  );
}

export default DepthMedal;
