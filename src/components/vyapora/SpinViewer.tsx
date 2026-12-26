/**
 * 3D round V2 — "Spin 360°" on a listing: drag to turn the item, pinch (or
 * the + and − buttons) to zoom, and "Turn left" / "Turn right" buttons for
 * screen readers and one-handed use. It swaps pictures rather than drawing
 * 3D, so it works on every phone, even without WebGL. The frames download
 * only after the buyer taps "Spin 360°".
 */
import React, { useEffect, useRef, useState } from 'react';
import { RotateCw, ChevronLeft, ChevronRight, X, Loader2, Plus, Minus } from 'lucide-react';
import { frameAfterDrag, wrapIndex, pinchScale } from '../../lib/vyapora/spinMath';

export function SpinViewer({ frames, title, onClose }: { frames: string[]; title: string; onClose: () => void }) {
  const n = frames.length;
  const [loaded, setLoaded] = useState(0);
  const [idx, setIdx] = useState(0);
  const [scale, setScale] = useState(1);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; start: number } | null>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; scale: number } | null>(null);

  // Download every frame once, so turning is smooth.
  useEffect(() => {
    let alive = true;
    frames.forEach((src) => {
      const img = new Image();
      img.onload = img.onerror = () => { if (alive) setLoaded((c) => c + 1); };
      img.src = src;
    });
    return () => { alive = false; };
  }, [frames]);
  const ready = loaded >= n;

  const dist = () => {
    const [a, b] = [...pts.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const onDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2) { pinch.current = { dist: dist(), scale }; drag.current = null; }
    else drag.current = { x: e.clientX, start: idx };
  };
  const onMove = (e: React.PointerEvent) => {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pts.current.size === 2) { setScale(pinchScale(pinch.current.scale, pinch.current.dist, dist())); return; }
    if (drag.current && box.current) setIdx(frameAfterDrag(drag.current.start, e.clientX - drag.current.x, box.current.clientWidth, n));
  };
  const onUp = (e: React.PointerEvent) => {
    pts.current.delete(e.pointerId);
    if (pts.current.size < 2) pinch.current = null;
    if (pts.current.size === 0) drag.current = null;
  };
  const turn = (d: number) => setIdx((i) => wrapIndex(i + d, n));
  const btn = 'min-h-11 min-w-11 px-3 rounded-full bg-white/10 text-xs font-bold inline-flex items-center justify-center gap-1';

  return (
    <div className="space-y-2" role="group" aria-label={`360° view of ${title}`}>
      <div
        ref={box}
        className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-white/5 touch-none select-none"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <img
          src={frames[idx]}
          alt={`${title}, turned to view ${idx + 1} of ${n}`}
          draggable={false}
          className="w-full h-full object-contain pointer-events-none"
          style={{ transform: `scale(${scale})`, transition: pinch.current ? 'none' : 'transform 0.15s' }}
        />
        {!ready && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/40 text-xs text-white/80 gap-2" role="status">
            <Loader2 className="w-5 h-5 animate-spin" /> Loading the spin… {Math.round((loaded / Math.max(1, n)) * 100)}%
          </div>
        )}
        <span className="absolute top-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/60 inline-flex items-center gap-1"><RotateCw className="w-3 h-3" /> Drag to turn</span>
        <button type="button" onClick={onClose} className="absolute top-2 right-2 min-h-11 min-w-11 rounded-full bg-black/60 inline-flex items-center justify-center" aria-label="Close the 360° view"><X className="w-4 h-4" /></button>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={() => turn(-1)} className={btn}><ChevronLeft className="w-4 h-4" /> Turn left</button>
        <button type="button" onClick={() => turn(1)} className={btn}>Turn right <ChevronRight className="w-4 h-4" /></button>
        <button type="button" onClick={() => setScale((s) => Math.max(1, s - 0.5))} className={btn} aria-label="Zoom out" disabled={scale <= 1}><Minus className="w-4 h-4" /></button>
        <button type="button" onClick={() => setScale((s) => Math.min(3, s + 0.5))} className={btn} aria-label="Zoom in" disabled={scale >= 3}><Plus className="w-4 h-4" /></button>
      </div>
    </div>
  );
}

export default SpinViewer;
