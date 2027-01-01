import React, { useEffect, useRef } from 'react';
import { roundPoint, type Stroke } from '../../lib/couplesGames/drawguess';

/**
 * Couples round 3: a square drawing board. Shows the strokes it's given;
 * when editable, drawing with a finger or mouse adds a stroke (sent through
 * onStroke when the finger lifts). Points are stored from 0 to 1, so both
 * phones draw the same picture whatever their screen size.
 */
export function DrawCanvas({ strokes, editable, colour, width = 4, onStroke }: {
  strokes: Stroke[];
  editable: boolean;
  colour?: string;
  width?: number;
  onStroke?: (s: Stroke) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const current = useRef<Stroke | null>(null);

  const drawAll = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scale = window.devicePixelRatio || 1;
    const size = Math.max(1, Math.round(rect.width * scale));
    if (canvas.width !== size || canvas.height !== size) { canvas.width = size; canvas.height = size; }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, size, size);
    const list = current.current ? [...strokes, current.current] : strokes;
    for (const s of list) {
      ctx.strokeStyle = s.c;
      ctx.lineWidth = s.w * scale;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      s.p.forEach(([x, y], i) => { if (i === 0) ctx.moveTo(x * size, y * size); else ctx.lineTo(x * size, y * size); });
      if (s.p.length === 1) ctx.lineTo(s.p[0][0] * size + 0.1, s.p[0][1] * size + 0.1);
      ctx.stroke();
    }
  };

  useEffect(drawAll);
  useEffect(() => {
    const onResize = () => drawAll();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  });

  const pointAt = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const rect = e.currentTarget.getBoundingClientRect();
    return roundPoint((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
  };

  return (
    <canvas
      ref={canvasRef}
      className={`w-full aspect-square rounded-2xl bg-[#1a1a26] border border-white/10 ${editable ? 'touch-none cursor-crosshair' : ''}`}
      aria-label={editable ? 'Drawing board: draw here' : 'Your partner\u2019s drawing'}
      role="img"
      onPointerDown={editable ? (e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        current.current = { c: colour ?? '#ffffff', w: width, p: [pointAt(e)] };
        drawAll();
      } : undefined}
      onPointerMove={editable ? (e) => {
        const s = current.current;
        if (!s) return;
        const pt = pointAt(e);
        const last = s.p[s.p.length - 1];
        if (Math.abs(pt[0] - last[0]) + Math.abs(pt[1] - last[1]) < 0.004) return;
        s.p.push(pt);
        drawAll();
      } : undefined}
      onPointerUp={editable ? () => {
        const s = current.current;
        current.current = null;
        if (s && onStroke) onStroke(s);
      } : undefined}
      onPointerCancel={editable ? () => { current.current = null; drawAll(); } : undefined}
    />
  );
}
