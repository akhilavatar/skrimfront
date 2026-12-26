/**
 * 3D round G1 — a card that leans in 3D with the phone's tilt (or a finger or
 * mouse), with a soft shine that moves with it. Plain CSS 3D: no three.js,
 * so it is cheap enough for every phone.
 *
 * - Put `Tilt3DLayer`s inside to give parts of the card depth (cover at the
 *   back, avatar in the middle, name in front).
 * - Flat, with no listeners at all, when the phone asks for reduced motion,
 *   when `still` is set, or when the person turned 3D off for this section.
 * - Phone tilt: Android gives it straight away. iPhones need permission, so we
 *   show a small "Tilt with phone" button and only ask after that tap. Until
 *   then (and on computers) the card follows a finger or the mouse.
 * - The drawing only runs while the card is moving, and stops off screen.
 */
import React, { useEffect, useRef, useState } from 'react';
import { reducedMotion, motionNeedsPermission, askMotionPermission } from '../../lib/threeD';
import { tiltFromOrientation, tiltFromPointer, follow, shineAt, type Tilt } from '../../lib/three/tiltMath';

export interface Tilt3DProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  /** Largest lean in degrees. */
  maxDeg?: number;
  /** Turn the effect off (the card is still shown, flat). */
  still?: boolean;
  /** Show the moving shine. */
  shine?: boolean;
  /** Words for the iPhone permission button, in the reader's language. */
  tiltLabel?: string;
  /** Label for screen readers; the card itself is decoration around real content. */
  ariaLabel?: string;
  /** Round corners of the shine (match the card). */
  radius?: number | string;
  /** Show the iPhone "Tilt with phone" button under the card (off for small pieces like an avatar). */
  askButton?: boolean;
  /** 3D round S2: fill the parent (absolute, full size) instead of sizing to the content. */
  fill?: boolean;
}

export function Tilt3D({ children, className = '', style, maxDeg = 10, still = false, shine = true, tiltLabel = 'Tilt with phone', ariaLabel, radius = 24, askButton = true, fill = false }: Tilt3DProps) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const shineEl = useRef<HTMLDivElement>(null);
  const [flat] = useState(() => reducedMotion());
  const [needAsk, setNeedAsk] = useState(() => !flat && askButton && motionNeedsPermission());
  const [motionOn, setMotionOn] = useState(() => !flat && !motionNeedsPermission());

  useEffect(() => {
    if (flat || still) return;
    const el = box.current;
    if (!el) return;
    let cur: Tilt = { rx: 0, ry: 0 };
    let target: Tilt = { rx: 0, ry: 0 };
    let raf = 0;
    let onScreen = true;
    let neutral: { beta: number; gamma: number } | null = null;
    let pointerActive = false;

    const paint = () => {
      raf = 0;
      cur = follow(cur, target, 0.18);
      if (inner.current) inner.current.style.transform = `rotateX(${cur.rx.toFixed(2)}deg) rotateY(${cur.ry.toFixed(2)}deg)`;
      if (shineEl.current) {
        const s = shineAt(cur, maxDeg);
        shineEl.current.style.background = `radial-gradient(circle at ${s.x}% ${s.y}%, rgba(255,255,255,0.28), rgba(255,255,255,0) 55%)`;
      }
      const settled = Math.abs(cur.rx - target.rx) < 0.05 && Math.abs(cur.ry - target.ry) < 0.05;
      if (!settled && onScreen) raf = requestAnimationFrame(paint);
    };
    const kick = () => { if (!raf && onScreen) raf = requestAnimationFrame(paint); };

    const onOrient = (e: DeviceOrientationEvent) => {
      if (pointerActive || e.beta == null || e.gamma == null) return;
      if (!neutral) neutral = { beta: e.beta, gamma: e.gamma };
      target = tiltFromOrientation(e.beta, e.gamma, neutral, maxDeg);
      kick();
    };
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      pointerActive = true;
      target = tiltFromPointer((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, maxDeg);
      kick();
    };
    const onLeave = () => { pointerActive = false; target = { rx: 0, ry: 0 }; kick(); };

    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    el.addEventListener('pointerup', onLeave);
    el.addEventListener('pointercancel', onLeave);
    if (motionOn) window.addEventListener('deviceorientation', onOrient);

    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((en) => { onScreen = en.some((x) => x.isIntersecting); if (onScreen) kick(); else if (raf) { cancelAnimationFrame(raf); raf = 0; } })
      : null;
    io?.observe(el);
    const onVis = () => { if (document.visibilityState === 'hidden') { neutral = null; } };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('pointerup', onLeave);
      el.removeEventListener('pointercancel', onLeave);
      window.removeEventListener('deviceorientation', onOrient);
      document.removeEventListener('visibilitychange', onVis);
      io?.disconnect();
    };
  }, [flat, still, motionOn, maxDeg]);

  const ask = async () => {
    const ok = await askMotionPermission();
    setNeedAsk(false);
    if (ok) setMotionOn(true);
  };

  if (flat || still) {
    return <div className={`${fill ? 'absolute inset-0 ' : ''}${className}`} style={style} aria-label={ariaLabel}>{children}</div>;
  }

  return (
    <div className={fill ? 'absolute inset-0' : 'relative'}>
      <div ref={box} className={`${fill ? 'w-full h-full ' : ''}${className}`} style={{ ...style, perspective: 900 }} aria-label={ariaLabel}>
        <div ref={inner} className={fill ? 'w-full h-full' : undefined} style={{ transformStyle: 'preserve-3d', transition: 'none', position: 'relative', willChange: 'transform' }}>
          {children}
          {shine && (
            <div
              ref={shineEl}
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{ borderRadius: radius, transform: 'translateZ(40px)', mixBlendMode: 'screen' }}
            />
          )}
        </div>
      </div>
      {needAsk && !fill && (
        <div className="flex justify-end mt-1.5">
          <button type="button" onClick={ask} className="min-h-9 px-3 rounded-full bg-white/10 text-[11px] font-bold text-white/75">
            {tiltLabel}
          </button>
        </div>
      )}
    </div>
  );
}

/** A part of a Tilt3D card lifted `depth` pixels towards the viewer. */
export function Tilt3DLayer({ depth, children, className = '', style }: { depth: number; children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={className} style={{ ...style, transform: `translateZ(${depth}px)`, transformStyle: 'preserve-3d' }}>
      {children}
    </div>
  );
}

export default Tilt3D;
