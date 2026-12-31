/**
 * Skrim Rail live-map round 3 — a look round one 3D station, with our train
 * standing at platform 1. Drag to turn, pinch or scroll to move closer, arrow
 * keys and +/- from a keyboard. Loaded only when opened (React.lazy).
 */
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { setupRenderer, type Tier } from '../../lib/look3d/base';
import { addLights } from '../../lib/look3d/light';
import { createStation } from '../../lib/rail3d/stationModel';
import { createTrain, CAR_M } from '../../lib/rail3d/trainModel';
import { createSky, SKY } from '../../lib/rail3d/sky';
import { stationPlan } from '../../lib/rail3d/stationPlan';
import { reducedMotion } from '../../lib/threeD';

export default function RailStation3D({ station, kind, night, label, onFail }: {
  station: { code: string; name: string; altNames?: string[] };
  /** The kind of train to show (its colours). */
  kind: string | null;
  night: boolean;
  label: string;
  onFail: () => void;
}) {
  const box = useRef<HTMLDivElement | null>(null);
  const fail = useRef(onFail);
  fail.current = onFail;
  const names = (station.altNames ?? []).join('|');

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const tier: Tier = window.innerWidth < 700 ? 'medium' : 'high';
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch { fail.current(); return; }
    setupRenderer(renderer, { tier, shadows: false, exposure: night ? 1.25 : 1.05 });
    el.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;touch-action:none';
    const scene = new THREE.Scene();
    const light = night ? 'night' : 'day';
    const sky = createSky(1500);
    sky.set(light);
    scene.add(sky.group);
    addLights(scene, night ? 'night' : 'afternoon', 'low', 60, night ? 1.6 : 1.2);
    scene.fog = new THREE.Fog(SKY[light].horizon, 260, 1250);
    const plan = stationPlan(station);
    const model = createStation(plan);
    scene.add(model.group);
    const groundGeo = new THREE.CircleGeometry(1400, 48).rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({ color: SKY[light].ground, roughness: 1 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.y = -1.95;
    scene.add(ground);
    // the two through lines, past both ends of the platforms
    const bedMat = new THREE.MeshStandardMaterial({ color: '#6B645C', roughness: 1 });
    const railMat = new THREE.MeshStandardMaterial({ color: '#9AA3B2', metalness: 0.7, roughness: 0.35 });
    const bed = new THREE.BoxGeometry(3.4, 1.7, 1800);
    const rail = new THREE.BoxGeometry(0.09, 0.16, 1800);
    for (const x of plan.tracks.slice(0, 2)) {
      const b = new THREE.Mesh(bed, bedMat); b.position.set(x, -1.03, 0); scene.add(b);
      for (const r of [-0.84, 0.84]) { const m = new THREE.Mesh(rail, railMat); m.position.set(x + r, -0.1, 0); scene.add(m); }
    }
    const train = createTrain(kind, 8);
    train.cars.forEach((c, i) => { c.position.set(0, 0, -(train.cars.length / 2 - 0.5 - i) * CAR_M); scene.add(c); });
    model.setNight(night ? 1 : 0);
    train.setNight(night ? 1 : 0);

    const cam = new THREE.PerspectiveCamera(50, 1, 0.5, 2200);
    const look = new THREE.Vector3(5, 5, -62);
    let yaw = -0.3;
    let pitch = 0.13;
    let dist = 92;
    const calm = reducedMotion();
    let touched = calm;
    const size = () => {
      const w = Math.max(1, el.clientWidth);
      const h = Math.max(1, el.clientHeight);
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.fov = w < h ? 62 : 48;
      cam.updateProjectionMatrix();
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);

    const fingers = new Map<number, { x: number; y: number }>();
    let gap = 0;
    const near = (d: number) => { dist = Math.max(24, Math.min(260, d)); };
    const turn = (dx: number, dy: number) => { yaw -= dx * 0.006; pitch = Math.max(0.05, Math.min(1.35, pitch + dy * 0.005)); touched = true; };
    const down = (e: PointerEvent) => { fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); gap = 0; el.setPointerCapture?.(e.pointerId); };
    const move = (e: PointerEvent) => {
      const f = fingers.get(e.pointerId);
      if (!f) return;
      if (fingers.size === 1) turn(e.clientX - f.x, e.clientY - f.y);
      f.x = e.clientX;
      f.y = e.clientY;
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()];
        const g = Math.hypot(a.x - b.x, a.y - b.y);
        if (gap > 0 && g > 0) near(dist * (gap / g));
        gap = g;
        touched = true;
      }
    };
    const up = (e: PointerEvent) => { fingers.delete(e.pointerId); gap = 0; };
    const wheel = (e: WheelEvent) => { e.preventDefault(); near(dist * (e.deltaY > 0 ? 1.1 : 0.9)); touched = true; };
    const key = (e: KeyboardEvent) => {
      const by: Record<string, () => void> = { ArrowLeft: () => turn(-24, 0), ArrowRight: () => turn(24, 0), ArrowUp: () => turn(0, 20), ArrowDown: () => turn(0, -20), '+': () => near(dist * 0.88), '=': () => near(dist * 0.88), '-': () => near(dist * 1.12) };
      if (by[e.key]) { e.preventDefault(); by[e.key](); touched = true; }
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('keydown', key);

    let frame = 0;
    let last = 0;
    const loop = (t: number) => {
      frame = requestAnimationFrame(loop);
      if (document.visibilityState !== 'visible') { last = 0; return; }
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
      last = t;
      if (!touched) yaw += dt * 0.06; // a slow turn until the first touch
      cam.position.set(look.x + Math.sin(yaw) * Math.cos(pitch) * dist, look.y + Math.sin(pitch) * dist, look.z - Math.cos(yaw) * Math.cos(pitch) * dist);
      cam.lookAt(look);
      renderer.render(scene, cam);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('keydown', key);
      sky.dispose();
      model.dispose();
      train.dispose();
      for (const g of [groundGeo, bed, rail]) g.dispose();
      for (const m of [groundMat, bedMat, railMat]) m.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- built again only for another station, train or light
  }, [station.code, station.name, names, kind, night]);

  return <div ref={box} tabIndex={0} role="application" aria-label={label} className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-neon-blue" />;
}
