/**
 * Gaadi Park Karo in 3D (Three.js / WebGL): the place (a street, a market
 * lane, a basement with pillars, a hill lane, a wedding lawn …), the spot
 * marked on the ground, the cars and everything else around it, and your
 * car seen from behind and above, or straight down like a parking camera.
 * While reversing, a small rear-view picture shows what is behind; after a
 * park the camera circles the car. Downloaded only when the game opens. It
 * only DRAWS: every rule is in sim.ts.
 */
import * as THREE from 'three';
import { centreOf, CAR_HL, CAR_HW } from '../road/car';
import type { ObKind, ParkLevel, ParkState } from './sim';
import { placeOf } from './places';

export interface RenderOptions { quality: 'low' | 'medium' | 'high'; size?: { w: number; h: number }; paint?: string; view?: 'chase' | 'top' }
export interface Renderer { render(st: ParkState, t: number): void; setView(v: 'chase' | 'top'): void; resize(): void; dispose(): void }

const CAR_COLS = ['#dc2626', '#f8fafc', '#1f2937', '#2563eb', '#9ca3af', '#ca8a04', '#065f46', '#7c2d12'];

export function create3D(canvas: HTMLCanvasElement, l: ParkLevel, opts: RenderOptions): Renderer {
  const low = opts.quality === 'low';
  const pl = placeOf(l.part);
  const indoor = l.look === 'basement' || l.look === 'mall';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, preserveDrawingBuffer: !!opts.size });
  renderer.setPixelRatio(Math.min(opts.quality === 'high' ? 2 : low ? 1 : 1.25, window.devicePixelRatio || 1));
  const scene = new THREE.Scene();
  const sky = l.night && !indoor ? '#0b1026' : l.wet ? '#94a3b8' : pl.sky;
  scene.background = new THREE.Color(sky);
  scene.fog = new THREE.Fog(sky, 30, indoor ? 70 : 140);
  scene.add(new THREE.HemisphereLight('#ffffff', pl.ground, l.night || indoor ? 0.55 : 1.05));
  const sun = new THREE.DirectionalLight('#fff7ed', l.night || indoor ? 0.35 : 0.8); sun.position.set(-20, 40, 10); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.2, 400);
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };
  const mats = new Map<string, THREE.Material>();
  const mat = (c: string) => { let m = mats.get(c); if (!m) { m = keep(new THREE.MeshLambertMaterial({ color: c })); mats.set(c, m); } return m; };
  const box = (w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(keep(new THREE.BoxGeometry(w, h, d)), mat(c)); m.position.set(x, y, z); return m; };

  const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(400, 400)), mat(l.wet ? '#57534e' : pl.ground));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  if (indoor) { const roof = new THREE.Mesh(keep(new THREE.PlaneGeometry(400, 400)), mat('#3f3f46')); roof.rotation.x = Math.PI / 2; roof.position.y = 3.2; scene.add(roof); }

  // the spot: a green patch with white lines
  const s = l.spot, ang = Math.atan2(s.hx, -s.hz);
  const spot = new THREE.Group(); spot.position.set(s.x, 0.01, s.z); spot.rotation.y = -ang; scene.add(spot);
  const patch = new THREE.Mesh(keep(new THREE.PlaneGeometry(s.hw * 2, s.hl * 2)), keep(new THREE.MeshBasicMaterial({ color: '#22c55e', transparent: true, opacity: 0.28 })));
  patch.rotation.x = -Math.PI / 2; spot.add(patch);
  for (const [w, d, x, z] of [[s.hw * 2, 0.1, 0, -s.hl], [s.hw * 2, 0.1, 0, s.hl], [0.1, s.hl * 2, -s.hw, 0], [0.1, s.hl * 2, s.hw, 0]] as const) { const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, d)), mat('#f8fafc')); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.005, z); spot.add(m); }
  // an arrow on the ground shows which way the car should face (when it matters)
  if (s.face !== 0) { const ar = new THREE.Mesh(keep(new THREE.ConeGeometry(0.45, 1.1, 3)), mat('#f8fafc')); ar.rotation.x = -Math.PI / 2 * s.face; ar.scale.set(1, 1, 0.05); ar.position.set(0, 0.02, -0.8 * s.face); spot.add(ar); }

  function car(color: string): THREE.Group {
    const g = new THREE.Group();
    g.add(box(CAR_HW * 2, 0.6, CAR_HL * 2, color, 0, 0.6, 0), box(CAR_HW * 2 - 0.15, 0.55, 2.0, color, 0, 1.15, 0.2));
    g.add(box(CAR_HW * 2 - 0.1, 0.42, 1.75, '#1f2937', 0, 1.16, 0.2));
    g.add(box(0.3, 0.12, 0.04, '#fde68a', -0.55, 0.7, -CAR_HL - 0.01), box(0.3, 0.12, 0.04, '#fde68a', 0.55, 0.7, -CAR_HL - 0.01));
    g.add(box(0.3, 0.12, 0.04, '#ef4444', -0.55, 0.75, CAR_HL + 0.01), box(0.3, 0.12, 0.04, '#ef4444', 0.55, 0.75, CAR_HL + 0.01));
    for (const x of [-0.8, 0.8]) for (const z of [-1.25, 1.25]) { const w = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.32, 0.32, 0.22, low ? 8 : 12)), mat('#111827')); w.rotation.z = Math.PI / 2; w.position.set(x, 0.32, z); g.add(w); }
    return g;
  }
  const shape = (kind: ObKind, hl: number, hw: number, tint: number): THREE.Object3D => {
    switch (kind) {
      case 'car': return car(CAR_COLS[tint % CAR_COLS.length]);
      case 'scooter': { const g = new THREE.Group(); g.add(box(0.3, 0.5, 1.6, ['#ef4444', '#3b82f6', '#f8fafc', '#facc15'][tint % 4], 0, 0.55, 0), box(0.5, 0.06, 0.06, '#6b7280', 0, 1.05, -0.65)); return g; }
      case 'kerb': return box(hw * 2, 0.18, hl * 2, '#d6d3d1', 0, 0.09, 0);
      case 'wall': return box(hw * 2, indoor ? 3.2 : 1.4, hl * 2, indoor ? '#a1a1aa' : '#e7e5e4', 0, indoor ? 1.6 : 0.7, 0);
      case 'pillar': { const g = new THREE.Group(); g.add(box(hw * 2, 3.2, hl * 2, '#d4d4d8', 0, 1.6, 0), box(hw * 2 + 0.02, 0.4, hl * 2 + 0.02, '#facc15', 0, 0.5, 0)); return g; }
      case 'cow': { const g = new THREE.Group(); g.add(box(0.7, 0.7, 1.6, '#f5f5f4', 0, 1, 0), box(0.4, 0.45, 0.5, '#f5f5f4', 0, 1.3, -1), box(0.7, 0.08, 0.08, '#e7e5e4', 0, 1.6, -1.05)); for (const x of [-0.25, 0.25]) for (const z of [-0.6, 0.6]) g.add(box(0.14, 0.7, 0.14, '#f5f5f4', x, 0.35, z)); return g; }
      case 'person': { const g = new THREE.Group(); g.add(box(0.4, 0.65, 0.25, ['#ef4444', '#3b82f6', '#eab308', '#a855f7'][tint % 4], 0, 1.1, 0), box(0.14, 0.75, 0.14, '#1f2937', -0.1, 0.38, 0), box(0.14, 0.75, 0.14, '#1f2937', 0.1, 0.38, 0)); const h = new THREE.Mesh(keep(new THREE.SphereGeometry(0.15, 8, 6)), mat('#a16207')); h.position.y = 1.62; g.add(h); return g; }
      case 'cart': { const g = new THREE.Group(); g.add(box(1.2, 0.5, 2, '#a16207', 0, 0.9, 0), box(1.1, 0.3, 1.8, '#16a34a', 0, 1.25, 0)); return g; }
      case 'plant': { const g = new THREE.Group(); g.add(box(0.6, 0.5, 0.6, '#b45309', 0, 0.25, 0)); const b = new THREE.Mesh(keep(new THREE.SphereGeometry(0.5, 8, 6)), mat('#15803d')); b.position.y = 0.85; g.add(b); return g; }
      case 'puddle': { const m = new THREE.Mesh(keep(new THREE.CircleGeometry(1, 16)), keep(new THREE.MeshLambertMaterial({ color: '#1e3a8a', transparent: true, opacity: 0.6 }))); m.rotation.x = -Math.PI / 2; m.scale.set(hw, hl, 1); m.position.y = 0.01; return m; }
    }
  };
  for (const o of l.obstacles) {
    const g = shape(o.kind, o.hl, o.hw, o.tint);
    g.position.x += o.x; g.position.z += o.z; g.rotation.y = -Math.atan2(o.hx, -o.hz);
    scene.add(g);
  }
  // a few lights or trees around, for the feel of the place
  if (indoor) for (let x = -24; x <= 24; x += 8) for (let z = -24; z <= 24; z += 8) { const lamp = box(1.2, 0.05, 0.3, '#fef9c3', x, 3.15, z); scene.add(lamp); }

  const me = car(opts.paint ?? '#f97316'); scene.add(me);
  let view: 'chase' | 'top' = opts.view ?? 'chase';
  const rear = new THREE.PerspectiveCamera(70, 1.6, 0.1, 60);
  let doneAt = 0;
  let w = 0, h = 0;
  function resize() {
    const W = opts.size?.w ?? canvas.clientWidth, H = opts.size?.h ?? canvas.clientHeight;
    if (W === w && H === h) return;
    w = W; h = H; renderer.setSize(W, H, false); camera.aspect = W / Math.max(1, H); camera.updateProjectionMatrix();
  }
  function render(st: ParkState, t: number) {
    resize();
    const [cx, cz] = centreOf(st.pose);
    me.position.set(cx, 0, cz); me.rotation.y = -Math.atan2(st.pose.hx, -st.pose.hz);
    if (view === 'top') {
      camera.position.set((cx + s.x) / 2, indoor ? 3 : 18, (cz + s.z) / 2 + 0.01); camera.lookAt((cx + s.x) / 2, 0, (cz + s.z) / 2);
      if (indoor) { camera.position.y = 2.9; camera.fov = 100; } else camera.fov = 55;
      camera.updateProjectionMatrix();
    } else {
      // behind the car, on the side it is moving away from
      const back = st.v < -0.05 || (st.gear === -1 && st.v <= 0) ? -1 : 1;
      camera.fov = 55; camera.updateProjectionMatrix();
      camera.position.set(cx - st.pose.hx * 6.5 * back, indoor ? 2.8 : 5, cz - st.pose.hz * 6.5 * back);
      camera.lookAt(cx + st.pose.hx * 2 * back, 0.5, cz + st.pose.hz * 2 * back);
    }
    // after a park, the camera slowly circles the car
    if (st.done && st.outcome === 'won') {
      if (!doneAt) doneAt = t;
      const a = Math.atan2(st.pose.hx, -st.pose.hz) + (t - doneAt) * 0.9 + Math.PI;
      camera.position.set(cx + Math.sin(a) * 7, 4, cz - Math.cos(a) * 7); camera.lookAt(cx, 0.6, cz);
    }
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, w, h);
    renderer.render(scene, camera);
    // the rear-view picture while reversing
    if (st.gear === -1 && !st.done && !low && view === 'chase') {
      const iw = Math.round(w * 0.34), ih = Math.round(iw / 1.6), x0 = w - iw - 10, y0 = h - ih - Math.round(h * 0.2);
      rear.position.set(cx - st.pose.hx * 2.1, 1.1, cz - st.pose.hz * 2.1);
      rear.lookAt(cx - st.pose.hx * 8, 0, cz - st.pose.hz * 8);
      renderer.setScissorTest(true); renderer.setScissor(x0, y0, iw, ih); renderer.setViewport(x0, y0, iw, ih);
      renderer.render(scene, rear);
      renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h);
    }
  }
  return { render, resize, setView(v) { view = v; }, dispose() { for (const d of disposables) d.dispose(); renderer.dispose(); } };
}
