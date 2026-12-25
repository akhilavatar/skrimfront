/**
 * India Unbound — out in the city: the officer on foot in the 3D district.
 *
 * Controls on a phone: drag anywhere on the left half to move (push far to
 * run), the Run button to run, the Enter button when you stand at a place's
 * door, Ride next to a bike, auto or car. On a computer: WASD or arrows to
 * move or steer, Shift to run, E to enter, F to get on or off, M to see the
 * whole map. "Up" on the screen is always north on the map.
 *
 * It owns the picture and the controls; the case rules stay in CaseView.
 */
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { Map as MapIcon, Navigation } from 'lucide-react';
import type { CityMap } from '../../lib/unbound/city/gen';
import type { Actor, CityRenderer, Marker } from '../../lib/unbound/city/render3d';
import { arrivedAt, autoMove, distTo, getOff, getOn, riding, step, vehicleNear, type Move, type World, type WorldEvent } from '../../lib/unbound/world/sim';
import { findWay } from '../../lib/unbound/city/gen';
import { loadAutoDrive } from '../../lib/unbound/settings';
import { qualityNow, loadBlood } from '../../lib/unbound/settings';
import { hasWebGL } from './CityView';
import { frameWatch } from '../../lib/unbound/settings';

export interface CityPlayProps {
  map: CityMap;
  time: 0 | 1 | 2;
  world: React.MutableRefObject<World>;
  markers: Marker[];
  /** positions of every marker id */
  spots: Record<string, { x: number; z: number }>;
  /** the place to point the arrow at */
  dest: string | null;
  destLabel: string;
  paused: boolean;
  enterLabel: (id: string) => string;
  onEnter: (id: string) => void;
  /** tapping a pin on the big map picks it as where to go */
  onPickDest: (id: string) => void;
  /** near misses, crashes, getting on and off */
  onEvents: (ev: WorldEvent[]) => void;
  /** no driving today (too many near misses) */
  noDriving: boolean;
  t: (k: string, v?: Record<string, string | number>) => string;
}

export function CityPlay(p: CityPlayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rRef = useRef<CityRenderer | null>(null);
  const [gl] = useState(hasWebGL);
  const [near, setNear] = useState<string | null>(null);
  const [mapView, setMapView] = useState(false);
  const [arrow, setArrow] = useState<{ a: number; d: number } | null>(null);
  const [stickAt, setStickAt] = useState<{ x: number; y: number } | null>(null);
  const [vehicle, setVehicle] = useState<'near' | 'riding' | null>(null);
  // auto-drive (a setting): follow the roads to where the arrow points
  const [autoOn, setAutoOn] = useState(false);
  const autoRef = useRef(false); autoRef.current = autoOn;
  const wayRef = useRef<{ x: number; z: number }[]>([]);
  const autoAllowed = loadAutoDrive();
  const startAuto = (dest: string | null) => {
    const P = live.current, ds = dest ? P.spots[dest] : null;
    if (!ds) return;
    const o = P.world.current.officer;
    wayRef.current = findWay(P.map, o.x, o.z, ds.x, ds.z);
    setAutoOn(true);
  };
  const live = useRef(p); live.current = p;
  const mapRef = useRef(false); mapRef.current = mapView;

  // input: joystick, run button and keys all feed one Move
  const keys = useRef(new Set<string>());
  const stick = useRef<{ id: number; ox: number; oy: number; x: number; y: number } | null>(null);
  const runHeld = useRef(false);
  const readMove = (): Move => {
    let mx = 0, mz = 0;
    const k = keys.current;
    if (k.has('arrowleft') || k.has('a')) mx -= 1;
    if (k.has('arrowright') || k.has('d')) mx += 1;
    if (k.has('arrowup') || k.has('w')) mz -= 1;
    if (k.has('arrowdown') || k.has('s')) mz += 1;
    const st = stick.current;
    if (st) { const dx = st.x - st.ox, dy = st.y - st.oy, len = Math.hypot(dx, dy); if (len > 6) { const f = Math.min(1, len / 60); mx = (dx / len) * f; mz = (dy / len) * f; } }
    return { mx, mz, run: runHeld.current || k.has('shift') };
  };

  useEffect(() => {
    if (!gl || !canvasRef.current) return;
    let alive = true, raf = 0, last = performance.now(), nearId: string | null = null, arrowT = 0;
    const vehRef = { current: null as 'near' | 'riding' | null };
    void import('../../lib/unbound/city/render3d').then(({ createCity }) => {
      if (!alive || !canvasRef.current) return;
      const r = createCity(canvasRef.current, live.current.map, { quality: qualityNow(), time: live.current.time, blood: loadBlood() });
      rRef.current = r;
      const watch = frameWatch(); // cheap phones drop to low quality next time (round 22)
      const loop = (tm: number) => {
        const dt = Math.min(0.05, (tm - last) / 1000); last = tm;
        watch(dt);
        const P = live.current, w = P.world.current;
        if (!P.paused && !mapRef.current) {
          let mv = readMove();
          if (autoRef.current) {
            if (Math.hypot(mv.mx, mv.mz) > 0.1) { autoRef.current = false; setAutoOn(false); }
            else { mv = autoMove(w, wayRef.current); if (!wayRef.current.length) { autoRef.current = false; setAutoOn(false); } }
          }
          step(P.map, w, mv, dt);
        }
        const o = w.officer;
        const rv = riding(w);
        if (!mapRef.current) r.look(o.x, o.z, rv ? 58 + Math.min(30, Math.abs(rv.speed) * 1.2) : 42);
        const actors: Actor[] = rv ? [] : [{ id: 'me', kind: 'officer', x: o.x, z: o.z, rot: o.rot, anim: o.speed > 0 ? o.anim : 0 }];
        for (const q of w.people) actors.push({ id: `p${q.id}`, kind: 'person', x: q.x, z: q.z, rot: q.rot, tint: q.tint, anim: q.speed > 0 ? w.t * 4 + q.id : 0 });
        for (const v of w.vehicles) actors.push({ id: `v${v.id}${v.id === w.ride && v.kind === 'bike' ? 'r' : ''}`, kind: v.kind, x: v.x, z: v.z, rot: v.rot, tint: v.tint, label: `${v.police ? 'police ' : ''}${v.id === w.ride && v.kind === 'bike' ? 'me-rider' : ''}` });
        for (const c of w.traffic) actors.push({ id: `t${c.id}`, kind: c.kind, x: c.x, z: c.z, rot: c.rot, tint: c.tint, label: c.kind === 'bike' ? 'rider' : undefined });
        if (w.events.length) { P.onEvents(w.events); w.events = []; }
        const vs: 'near' | 'riding' | null = rv ? 'riding' : vehicleNear(w) ? 'near' : null;
        if (vs !== vehRef.current) { vehRef.current = vs; setVehicle(vs); }
        r.setActors(actors);
        r.setMarkers(P.markers);
        const n = rv && Math.abs(rv.speed) > 3 ? null : arrivedAt(w, P.spots, P.markers.map((m) => m.id));
        if (n !== nearId) { nearId = n; setNear(n); }
        arrowT += dt;
        if (arrowT > 0.2) {
          arrowT = 0;
          const ds = P.dest ? P.spots[P.dest] : null;
          setArrow(ds ? { a: Math.atan2(ds.x - o.x, -(ds.z - o.z)), d: distTo(w, ds) } : null);
        }
        r.render(dt);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    });
    const onResize = () => rRef.current?.resize();
    window.addEventListener('resize', onResize);
    return () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); rRef.current?.dispose(); rRef.current = null; };
  }, [gl, p.map, p.time]);

  // the big map: zoomed out over where you are; tap a pin to pick where to go
  useEffect(() => {
    const r = rRef.current; if (!r) return;
    const o = p.world.current.officer;
    if (mapView) r.look(o.x, o.z, 260);
  }, [mapView, p.world]);

  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'SELECT') return;
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      keys.current.add(k);
      if (k === 'e' && near && !live.current.paused) live.current.onEnter(near);
      if (k === 'm') setMapView((v) => !v);
      if (k === 'f') toggleRide();
    };
    const ku = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    const blur = () => keys.current.clear();
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', blur); };
  }, [near]);

  function toggleRide() {
    const P = live.current, w = P.world.current;
    if (w.ride !== null) { getOff(P.map, w); return; }
    if (P.noDriving) return;
    const v = vehicleNear(w); if (v) getOn(w, v.id);
  }
  const ptrs = useRef(new Map<number, { x: number; y: number; moved: number }>());
  const down = (e: RPointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    if (mapView) { ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: 0 }); return; }
    if (e.clientX - rect.left < rect.width * 0.6 && !stick.current) { stick.current = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY }; setStickAt({ x: e.clientX, y: e.clientY }); }
  };
  const move = (e: RPointerEvent) => {
    if (mapView) {
      const q = ptrs.current.get(e.pointerId); if (!q) return;
      const dx = e.clientX - q.x, dy = e.clientY - q.y;
      ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: q.moved + Math.abs(dx) + Math.abs(dy) });
      rRef.current?.panBy(dx, dy); return;
    }
    const st = stick.current; if (st && st.id === e.pointerId) { st.x = e.clientX; st.y = e.clientY; }
  };
  const up = (e: RPointerEvent) => {
    if (mapView) {
      const q = ptrs.current.get(e.pointerId); ptrs.current.delete(e.pointerId);
      if (q && q.moved < 8) { const id = rRef.current?.pick(e.clientX, e.clientY); if (id) { p.onPickDest(id); setMapView(false); if (autoAllowed) startAuto(id); } }
      return;
    }
    if (stick.current?.id === e.pointerId) { stick.current = null; setStickAt(null); }
  };

  if (!gl) return <p className="text-white/70 text-sm text-center p-6">{p.t('noWebGL')} {p.t('useCaseFile')}</p>;
  return (
    <div className="relative w-full h-full bg-black touch-none select-none overflow-hidden">
      <canvas ref={canvasRef} className="w-full h-full block" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onWheel={(e) => mapView && rRef.current?.zoomBy(e.deltaY > 0 ? 1.1 : 0.9)} aria-label={p.t('cityTab')} />
      {arrow && !mapView && (
        <div className="absolute top-2 left-1/2 -translate-x-1/2 flex items-center gap-2 rounded-full bg-black/70 px-3 py-1.5 pointer-events-none">
          <Navigation className="w-4 h-4 text-amber-300" style={{ transform: `rotate(${arrow.a}rad)` }} />
          <span className="text-white text-xs font-bold max-w-[10rem] truncate">{p.destLabel}</span>
          <span className="text-white/60 text-xs">{Math.round(arrow.d)} m</span>
        </div>
      )}
      {mapView && <p className="absolute top-2 left-1/2 -translate-x-1/2 rounded-full bg-black/70 px-3 py-1.5 text-white text-xs font-bold pointer-events-none">{p.t('pickOnMap')}</p>}
      {stickAt && <div className="fixed w-24 h-24 rounded-full border-2 border-white/30 pointer-events-none" style={{ left: stickAt.x - 48, top: stickAt.y - 48 }} />}
      <div className="absolute right-3 bottom-3 flex flex-col items-end gap-2">
        {near && !p.paused && !mapView && (
          <button onClick={() => p.onEnter(near)} className="rounded-2xl bg-amber-400 text-black font-black px-4 py-3 shadow-lg max-w-[12rem] truncate">🚪 {p.enterLabel(near)}</button>
        )}
        {vehicle && !p.paused && !mapView && (
          <button onClick={toggleRide} disabled={vehicle === 'near' && p.noDriving}
            className="rounded-2xl bg-sky-400 text-black font-black px-4 py-3 shadow-lg disabled:opacity-50">{vehicle === 'riding' ? `⏏ ${p.t('getOff')}` : `🛵 ${p.noDriving ? p.t('noDrivingShort') : p.t('ride')}`}</button>
        )}
        {autoAllowed && p.dest && !p.paused && !mapView && (
          <button onClick={() => (autoOn ? setAutoOn(false) : startAuto(p.dest))} aria-pressed={autoOn}
            className={`rounded-2xl font-black px-4 py-3 shadow-lg ${autoOn ? 'bg-white text-black' : 'bg-black/60 text-white'}`}>{autoOn ? `⏹ ${p.t('autoStop')}` : `🧭 ${p.t('autoGo')}`}</button>
        )}
        <div className="flex gap-2">
          <button onClick={() => setMapView((v) => !v)} aria-label={p.t('bigMap')} aria-pressed={mapView} className={`w-14 h-14 rounded-full flex items-center justify-center ${mapView ? 'bg-amber-400 text-black' : 'bg-black/60 text-white'}`}><MapIcon className="w-6 h-6" /></button>
          {!mapView && vehicle !== 'riding' && (
            <button onPointerDown={(e) => { e.stopPropagation(); runHeld.current = true; }} onPointerUp={() => { runHeld.current = false; }} onPointerLeave={() => { runHeld.current = false; }}
              className="w-14 h-14 rounded-full bg-black/60 text-white text-xs font-black">{p.t('run')}</button>
          )}
        </div>
      </div>
    </div>
  );
}
