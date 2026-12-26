/**
 * 2.5D round 8 — a Skrim coin made of CSS layers (two faces and a rim) that
 * turns once when it appears, then rests; drag sideways to turn it. No
 * three.js, so it shows on every phone and laptop. Still (no first turn)
 * when the device asks for less motion; dragging still works.
 */
import React, { useEffect, useRef, useState } from 'react';
import { reducedMotion } from '../../lib/threeD';

export function SpinCoin({ size = 72, icon = '⚡', label = 'A Skrim coin', spinOnShow = true }: { size?: number; icon?: string; label?: string; spinOnShow?: boolean }) {
  const [angle, setAngle] = useState(0);
  const [animate, setAnimate] = useState(false);
  const drag = useRef<{ x: number; a: number } | null>(null);

  useEffect(() => {
    if (!spinOnShow || reducedMotion()) return;
    const t = window.setTimeout(() => { setAnimate(true); setAngle(720); }, 120);
    return () => window.clearTimeout(t);
  }, [spinOnShow]);

  const face = (back: boolean): React.CSSProperties => ({
    position: 'absolute',
    inset: 0,
    borderRadius: '9999px',
    backfaceVisibility: 'hidden',
    transform: `${back ? 'rotateY(180deg) ' : ''}translateZ(${size * 0.05}px)`,
    background: 'radial-gradient(circle at 32% 28%, #fff4b8 0%, #ffd34d 35%, #e0a10a 75%, #a86c00 100%)',
    boxShadow: 'inset 0 0 0 4px rgba(255,255,255,0.35), inset 0 -6px 10px rgba(120,70,0,0.55)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: size * 0.42,
  });

  return (
    <div
      role="img"
      aria-label={label}
      style={{ width: size, height: size, perspective: size * 6, touchAction: 'pan-y', cursor: 'grab', filter: 'drop-shadow(0 10px 10px rgba(0,0,0,0.5))' }}
      onPointerDown={(e) => { drag.current = { x: e.clientX, a: angle }; setAnimate(false); (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); }}
      onPointerMove={(e) => { if (drag.current) setAngle(drag.current.a + (e.clientX - drag.current.x) * 1.4); }}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
    >
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          transformStyle: 'preserve-3d',
          transform: `rotateY(${angle}deg)`,
          transition: animate ? 'transform 1600ms cubic-bezier(.2,.8,.25,1)' : 'none',
        }}
        onTransitionEnd={() => setAnimate(false)}
      >
        {/* Rim: a few stacked discs give the coin its thickness. */}
        {[-0.04, -0.02, 0, 0.02, 0.04].map((z) => (
          <div key={z} aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: '9999px', background: '#b77a06', transform: `translateZ(${z * size}px)` }} />
        ))}
        <div aria-hidden style={face(false)}>{icon}</div>
        <div aria-hidden style={face(true)}>{icon}</div>
      </div>
    </div>
  );
}

export default SpinCoin;
