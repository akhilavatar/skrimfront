/**
 * India Unbound — the district on screen: the 3D city with pins over the case
 * places you know about. Drag to look around, pinch or scroll to zoom, tap a
 * pin to go there. Phones without WebGL get a flat map instead.
 */
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import type { CaseDef } from '../../lib/unbound/case/types';
import type { CaseState } from '../../lib/unbound/case/engine';
import { cityOf, placeCase, timeOfDay, type CityMap, type Spot } from '../../lib/unbound/city/gen';
import type { CityRenderer, Marker } from '../../lib/unbound/city/render3d';
import { qualityNow, loadBlood } from '../../lib/unbound/settings';

export const KIND_EMOJI: Record<string, string> = {
  hq: '🏢', shop: '🏪', home: '🏠', office: '🏬', warehouse: '🏭', chawl: '🏘️', tea: '☕', garage: '🔧', station: '🚉', dock: '⚓', clinic: '🏥', chemist: '💊',
  studio: '🎬', creek: '🛶', site: '🏗️', market: '🧺', court: '⚖️', bank: '🏦', hotel: '🏨', yard: '🚧', school: '🏫', park: '🌳',
};

export function hasWebGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }

/** Where every place of this case is in its district. */
export function useCaseMap(def: CaseDef): { map: CityMap; at: Record<string, Spot> } {
  return useMemo(() => { const map = cityOf(def.district); return { map, at: placeCase(map, def.places, def.seed) }; }, [def]);
}

/** The pins: places you know, the one you're at, and the ones still to visit. */
export function markersFor(def: CaseDef, s: CaseState, at: Record<string, Spot>, here: string | null): Marker[] {
  return def.places.filter((p) => s.known.includes(p.id)).map((p) => ({
    id: p.id, x: at[p.id].x, z: at[p.id].z, emoji: KIND_EMOJI[p.kind] ?? '📍', label: p.name,
    state: p.id === here ? 'here' : s.visited.includes(p.id) ? 'known' : 'active',
  }));
}

export function CityView({ def, s, here, onGo }: { def: CaseDef; s: CaseState; here: string | null; onGo: (place: string) => void }) {
  const { map, at } = useCaseMap(def);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rRef = useRef<CityRenderer | null>(null);
  const [gl] = useState(hasWebGL);
  const markers = markersFor(def, s, at, here);
  const markersRef = useRef(markers); markersRef.current = markers;

  useEffect(() => {
    if (!gl || !canvasRef.current) return;
    let alive = true, raf = 0, last = performance.now();
    void import('../../lib/unbound/city/render3d').then(({ createCity }) => {
      if (!alive || !canvasRef.current) return;
      const r = createCity(canvasRef.current, map, { quality: qualityNow(), time: timeOfDay(def.seed), blood: loadBlood() });
      rRef.current = r;
      const focus = here ? at[here] : at[def.scene];
      r.look(focus.x, focus.z, 150);
      r.setMarkers(markersRef.current);
      const loop = (t: number) => { r.render(Math.min(0.1, (t - last) / 1000)); last = t; raf = requestAnimationFrame(loop); };
      raf = requestAnimationFrame(loop);
    });
    const onResize = () => rRef.current?.resize();
    window.addEventListener('resize', onResize);
    return () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); rRef.current?.dispose(); rRef.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, map, def.seed]);
  useEffect(() => { rRef.current?.setMarkers(markers); });

  // drag to look around, pinch to zoom, tap a pin to go
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);
  const pinch = useRef(0);
  const down = (e: RPointerEvent) => { (e.target as Element).setPointerCapture?.(e.pointerId); ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved.current = 0; if (ptrs.current.size === 2) { const [a, b] = [...ptrs.current.values()]; pinch.current = Math.hypot(a.x - b.x, a.y - b.y); } };
  const move = (e: RPointerEvent) => {
    const p = ptrs.current.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved.current += Math.abs(dx) + Math.abs(dy);
    if (ptrs.current.size === 2) { const [a, b] = [...ptrs.current.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch.current) rRef.current?.zoomBy(pinch.current / Math.max(1, d)); pinch.current = d; }
    else rRef.current?.panBy(dx, dy);
  };
  const up = (e: RPointerEvent) => {
    ptrs.current.delete(e.pointerId);
    if (moved.current < 8 && ptrs.current.size === 0) { const id = rRef.current?.pick(e.clientX, e.clientY); if (id) onGo(id); }
    if (ptrs.current.size < 2) pinch.current = 0;
  };

  if (!gl) return <FlatMap map={map} markers={markers} onGo={onGo} />;
  return (
    <div className="relative w-full h-[56vh] rounded-3xl overflow-hidden border border-white/10 bg-black touch-none">
      <canvas ref={canvasRef} className="w-full h-full block" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onWheel={(e) => rRef.current?.zoomBy(e.deltaY > 0 ? 1.1 : 0.9)} aria-label="City map" />
    </div>
  );
}

/** The flat map for phones without WebGL: roads, water and the pins. */
function FlatMap({ map, markers, onGo }: { map: CityMap; markers: Marker[]; onGo: (id: string) => void }) {
  const S = map.size;
  return (
    <svg viewBox={`-20 -10 ${S + 40} ${S + 20}`} className="w-full rounded-3xl bg-[#3a3a34] border border-white/10" role="img" aria-label="City map">
      {map.water.map((w, i) => <rect key={i} x={Math.max(-20, w.x0)} y={Math.max(-10, w.z0)} width={Math.min(S + 20, w.x1) - Math.max(-20, w.x0)} height={Math.min(S + 10, w.z1) - Math.max(-10, w.z0)} fill="#2f7fa8" />)}
      {map.roads.map((r, i) => <line key={i} x1={r.x1} y1={r.z1} x2={r.x2} y2={r.z2} stroke={r.main ? '#9ca3af' : '#6b7280'} strokeWidth={r.w * 0.7} />)}
      {markers.map((m) => (
        <g key={m.id} onClick={() => onGo(m.id)} style={{ cursor: 'pointer' }}>
          <circle cx={m.x} cy={m.z} r={14} fill={m.state === 'here' ? '#38bdf8' : m.state === 'active' ? '#facc15' : '#e5e7eb'} />
          <text x={m.x} y={m.z + 6} fontSize={18} textAnchor="middle">{m.emoji}</text>
        </g>
      ))}
    </svg>
  );
}
