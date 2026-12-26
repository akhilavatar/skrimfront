/**
 * 2.5D round 1 — turn a flat (SVG or CSS) wheel by dragging round its centre,
 * or with the arrow keys. A quick flick keeps it turning for a moment and
 * slows to a stop, unless the device asks for less motion (then it stops
 * where the finger lets go). Movement only runs while something moves.
 *
 * `wasDrag()` tells a tap handler whether the pointer just turned the wheel,
 * so a turn never opens a planet's sheet by accident.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { screenAngle, shortestTurn, slowDown } from '../../lib/depth/svgMath';
import { reducedMotion } from '../../lib/threeD';

export interface DragTurn {
  /** Turn in degrees, clockwise on screen. */
  angle: number;
  setAngle: (a: number) => void;
  reset: () => void;
  wasDrag: () => boolean;
  /** Spread on the element that is dragged (the wheel's box). */
  bind: {
    ref: (el: Element | null) => void;
    onPointerDown: (e: React.PointerEvent) => void;
    onKeyDown: (e: React.KeyboardEvent) => void;
    style: React.CSSProperties;
  };
}

export function useDragTurn(initial = 0, opts: { keyStep?: number; disabled?: boolean } = {}): DragTurn {
  const { keyStep = 15, disabled = false } = opts;
  const [angle, setAngleState] = useState(initial);
  const el = useRef<Element | null>(null);
  const drag = useRef({ on: false, last: 0, t: 0, speed: 0, moved: 0, x: 0, y: 0 });
  const spin = useRef(0);
  const dragged = useRef(false);

  const stopSpin = () => { if (spin.current) { cancelAnimationFrame(spin.current); spin.current = 0; } };
  useEffect(() => stopSpin, []);

  const setAngle = useCallback((a: number) => { stopSpin(); setAngleState(a); }, []);
  const reset = useCallback(() => { stopSpin(); setAngleState(initial); }, [initial]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (disabled || !el.current) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    stopSpin();
    const r = el.current.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const d = drag.current;
    d.on = true;
    d.last = screenAngle(cx, cy, e.clientX, e.clientY);
    d.t = performance.now();
    d.speed = 0;
    d.moved = 0;
    d.x = e.clientX;
    d.y = e.clientY;
    dragged.current = false;

    const move = (ev: PointerEvent) => {
      if (!d.on) return;
      const a = screenAngle(cx, cy, ev.clientX, ev.clientY);
      const turn = shortestTurn(d.last, a);
      const now = performance.now();
      const dt = Math.max(1, now - d.t);
      d.moved = Math.max(d.moved, Math.hypot(ev.clientX - d.x, ev.clientY - d.y));
      if (d.moved > 6) {
        dragged.current = true;
        // Very near the centre the angle jumps about; ignore it there.
        if (Math.hypot(ev.clientX - cx, ev.clientY - cy) > r.width * 0.08) {
          setAngleState((cur) => cur + turn);
          d.speed = d.speed * 0.6 + (turn / dt) * 0.4;
        }
      }
      d.last = a;
      d.t = now;
    };
    const up = () => {
      d.on = false;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (!dragged.current || reducedMotion() || Math.abs(d.speed) < 0.03) return;
      let speed = Math.max(-1.2, Math.min(1.2, d.speed));
      let last = performance.now();
      const step = () => {
        const now = performance.now();
        const dt = now - last;
        last = now;
        speed = slowDown(speed, dt);
        if (!speed) { spin.current = 0; return; }
        setAngleState((cur) => cur + speed * dt);
        spin.current = requestAnimationFrame(step);
      };
      spin.current = requestAnimationFrame(step);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); setAngle(angle + keyStep); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); setAngle(angle - keyStep); }
    else if (e.key === 'Home') { e.preventDefault(); reset(); }
  };

  return {
    angle,
    setAngle,
    reset,
    wasDrag: () => dragged.current,
    bind: {
      ref: (node: Element | null) => { el.current = node; },
      onPointerDown,
      onKeyDown,
      style: { touchAction: disabled ? undefined : 'none', cursor: disabled ? undefined : 'grab' },
    },
  };
}

export default useDragTurn;
