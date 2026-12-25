/**
 * Gaganyaan Docking in 3D (Three.js / WebGL): the Earth far below, the
 * stars, a made-up white space station with its docking port facing you,
 * solar panels and supply ships, and your crew capsule. Two cameras: an
 * outside view from behind the capsule, and the docking camera from the
 * capsule's nose. Downloaded only when the game opens. It only DRAWS: every
 * rule is in sim.ts.
 */
import * as THREE from 'three';
import { portAt, type DockLevel, type DockState } from './sim';
import { missionOf } from './missions';

export interface RenderOptions { quality: 'low' | 'medium' | 'high'; size?: { w: number; h: number }; view?: 'chase' | 'nose' | 'side' | 'top'; paint?: string; band?: string; suit?: string; patch?: string }
export interface Renderer { render(st: DockState, t: number): void; setView(v: 'chase' | 'nose' | 'side' | 'top'): void; resize(): void; dispose(): void }

export function create3D(canvas: HTMLCanvasElement, l: DockLevel, opts: RenderOptions): Renderer {
  const low = opts.quality === 'low';
  const m0 = missionOf(l.part);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, preserveDrawingBuffer: !!opts.size });
  renderer.setPixelRatio(Math.min(opts.quality === 'high' ? 2 : low ? 1 : 1.25, window.devicePixelRatio || 1));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(m0.sky);
  const dark = l.night || m0.look === 'night';
  scene.add(new THREE.AmbientLight('#ffffff', dark ? 0.18 : 0.35));
  const sun = new THREE.DirectionalLight('#fff7ed', dark ? 0.25 : 1.2); sun.position.set(30, 40, 50); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.05, 3000);
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };
  const mats = new Map<string, THREE.Material>();
  const mat = (c: string, e = false) => { const k = c + e; let m = mats.get(k); if (!m) { m = keep(e ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshLambertMaterial({ color: c })); mats.set(k, m); } return m; };
  const box = (w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0, e = false) => { const m = new THREE.Mesh(keep(new THREE.BoxGeometry(w, h, d)), mat(c, e)); m.position.set(x, y, z); return m; };
  const cyl = (rt: number, rb: number, h: number, c: string, seg = low ? 10 : 20) => new THREE.Mesh(keep(new THREE.CylinderGeometry(rt, rb, h, seg)), mat(c));

  // stars
  const n = low ? 300 : 900, sp = new Float32Array(n * 3);
  let a = l.seed + 11; const rnd = () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; };
  for (let i = 0; i < n; i++) { const u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, r = 1500; sp.set([Math.sqrt(1 - u * u) * Math.cos(th) * r, u * r, Math.sqrt(1 - u * u) * Math.sin(th) * r], i * 3); }
  const sg = keep(new THREE.BufferGeometry()); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  scene.add(new THREE.Points(sg, keep(new THREE.PointsMaterial({ color: '#e2e8f0', size: low ? 2 : 1.6, sizeAttenuation: false }))));
  // the Earth far below
  const earth = new THREE.Mesh(keep(new THREE.SphereGeometry(400, low ? 24 : 48, low ? 16 : 32)), mat(m0.earth));
  earth.position.set(0, -460, -120); scene.add(earth);
  if (!dark && !low) { const atm = new THREE.Mesh(keep(new THREE.SphereGeometry(408, low ? 24 : 48, low ? 16 : 32)), keep(new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.12 }))); atm.position.copy(earth.position); scene.add(atm); }

  // the station: modules behind the port, solar wings, and the port ring facing you (+z)
  const station = new THREE.Group(); scene.add(station);
  const mod = (len: number, r: number, z: number) => { const c = cyl(r, r, len, m0.station); c.rotation.x = Math.PI / 2; c.position.z = z; station.add(c); };
  mod(4, 1.4, -2.5); mod(6, 1.8, -7.5); mod(3, 1.2, -12);
  for (const sx of [-1, 1]) { station.add(box(0.2, 0.2, 2, '#94a3b8', sx * 3, 0, -7.5)); station.add(box(9, 0.08, 3.2, '#1e3a8a', sx * 8, 0, -7.5)); }
  const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(0.75, 0.12, 8, low ? 16 : 32)), mat('#facc15')); ring.position.z = -0.05; station.add(ring);
  const cross = new THREE.Group(); cross.add(box(0.9, 0.04, 0.02, '#ef4444', 0, 0, 0, true), box(0.04, 0.9, 0.02, '#ef4444', 0, 0, 0, true)); cross.position.z = -0.4; station.add(cross);
  const portLight = box(0.12, 0.12, 0.05, '#22c55e', 0.95, 0.95, 0, true); station.add(portLight);
  // each mission's station has its own shape: a bigger station, a turning one, one with many ports, one far from home
  if (m0.look === 'first' || m0.look === 'big') { mod(5, 2.2, -16); for (const sx of [-1, 1]) station.add(box(14, 0.08, 4, '#1e3a8a', sx * 14, 0, -16)); }
  if (m0.look === 'big') for (const [x, y] of [[0, 4], [0, -4], [4.5, 0]] as const) { const r2 = new THREE.Mesh(keep(new THREE.TorusGeometry(0.75, 0.12, 8, low ? 12 : 24)), mat('#94a3b8')); r2.position.set(x, y, -1.5); station.add(r2); station.add(box(0.5, 0.5, 2, m0.station, x, y, -2.5)); }
  if (m0.look === 'crowded') for (let i = 0; i < 2; i++) { const sh = cyl(0.9, 0.9, 5, '#d4d4d8'); sh.rotation.x = Math.PI / 2; sh.position.set(-7 + i * 14, 3 + i, -6); station.add(sh); }
  if (m0.look === 'deep') { earth.scale.setScalar(0.12); earth.position.set(-200, -60, -900); }
  // panels and supply ships to keep clear of
  for (const p of l.panels) {
    const g = p.kind === 'ship' ? cyl(Math.min(p.hx, p.hy), Math.min(p.hx, p.hy), p.hz * 2, '#d4d4d8') : box(p.hx * 2, p.hy * 2, p.hz * 2, '#1d4ed8');
    if (p.kind === 'ship') g.rotation.x = Math.PI / 2;
    g.position.set(p.x, p.y, p.z); scene.add(g);
    if (p.kind === 'panel') { const edge = box(p.hx * 2 + 0.05, 0.03, p.hz * 2 + 0.05, '#facc15', p.x, p.y + p.hy + 0.02, p.z); scene.add(edge); }
  }
  // your capsule: a cone-shaped crew module with its service module behind; the nose (docking hatch) points to −z
  const cap = new THREE.Group();
  const crew = cyl(0.45, 1.1, 1.3, opts.paint ?? '#f8fafc'); crew.rotation.x = -Math.PI / 2; crew.position.z = 0.65; cap.add(crew);
  const svc = cyl(1.1, 1.1, 1.8, '#9ca3af'); svc.rotation.x = Math.PI / 2; svc.position.z = 2.2; cap.add(svc);
  cap.add(box(0.6, 0.6, 0.15, opts.band ?? '#f97316', 0, 0, 0.05));
  // a band round the crew module, two small windows with the crew in their suits, and the mission patch
  const band = cyl(0.9, 0.95, 0.12, opts.band ?? '#f97316'); band.rotation.x = -Math.PI / 2; band.position.z = 0.95; cap.add(band);
  for (const sx of [-0.32, 0.32]) {
    cap.add(box(0.28, 0.22, 0.04, '#0f172a', sx, 0.62, 0.55));
    const head = new THREE.Mesh(keep(new THREE.SphereGeometry(0.07, 8, 8)), mat(opts.suit ?? '#f97316')); head.position.set(sx, 0.6, 0.6); cap.add(head);
  }
  const patch = new THREE.Mesh(keep(new THREE.CircleGeometry(0.16, 12)), mat(opts.patch ?? '#facc15', true)); patch.position.set(0, 1.05, 1.6); patch.rotation.x = -Math.PI / 2 + 0.6; cap.add(patch);
  const plumes: THREE.Mesh[] = [];
  const plumeMat = keep(new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.7 }));
  for (const [x, y, z] of [[1.15, 0, 2], [-1.15, 0, 2], [0, 1.15, 2], [0, -1.15, 2], [0, 0.6, 3.2], [0, 0.6, -0.1]]) { const p = new THREE.Mesh(keep(new THREE.ConeGeometry(0.12, 0.5, 6)), plumeMat); p.position.set(x, y, z); p.visible = false; cap.add(p); plumes.push(p); }
  plumes[0].rotation.z = -Math.PI / 2; plumes[1].rotation.z = Math.PI / 2; plumes[3].rotation.z = Math.PI; plumes[4].rotation.x = Math.PI / 2; plumes[5].rotation.x = -Math.PI / 2;
  scene.add(cap);

  let view: 'chase' | 'nose' | 'side' | 'top' = opts.view ?? 'chase';
  // the port's latches close around the capsule at soft capture
  const latches: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) { const m = box(0.18, 0.18, 0.5, '#94a3b8'); const ang = (i * Math.PI) / 2; m.position.set(Math.cos(ang) * 1.05, Math.sin(ang) * 1.05, 0.1); m.userData = { ang }; station.add(m); latches.push(m); }
  let w = 0, h = 0;
  function resize() {
    const W = opts.size?.w ?? canvas.clientWidth, H = opts.size?.h ?? canvas.clientHeight;
    if (W === w && H === h) return;
    w = W; h = H; renderer.setSize(W, H, false); camera.aspect = W / Math.max(1, H); camera.updateProjectionMatrix();
  }
  let capturedAt = 0;
  function render(st: DockState, t: number) {
    resize();
    const [px] = portAt(l, st.f);
    station.position.x = px;
    cap.position.set(st.x, st.y, Math.max(0, st.z));
    // thruster puffs push the other way from where the capsule moves
    plumes[0].visible = st.hx === -1; plumes[1].visible = st.hx === 1; plumes[2].visible = st.hy === -1; plumes[3].visible = st.hy === 1; plumes[4].visible = st.hz === -1; plumes[5].visible = st.hz === 1;
    (portLight.material as THREE.MeshBasicMaterial).color.set(st.done ? (st.outcome === 'docked' ? '#22c55e' : '#ef4444') : Math.abs(st.x - px) < 0.15 && Math.abs(st.y) < 0.15 ? '#22c55e' : '#f59e0b');
    if (st.done && st.outcome === 'docked' && !capturedAt) capturedAt = t;
    const k = capturedAt ? Math.min(1, (t - capturedAt) / 0.6) : 0;
    for (const m of latches) { const ang = (m.userData as { ang: number }).ang, r = 1.05 - 0.4 * k; m.position.set(Math.cos(ang) * r, Math.sin(ang) * r, 0.1 + 0.3 * k); }
    if (view === 'side' && !st.done) {
      camera.fov = 50; camera.updateProjectionMatrix();
      camera.position.set(st.x + 14, st.y + 1, Math.max(st.z, 0) * 0.5 + 1); camera.lookAt(st.x * 0.5, st.y * 0.5, Math.max(st.z, 0) * 0.5);
    } else if (view === 'top') {
      camera.fov = 50; camera.updateProjectionMatrix();
      camera.position.set(px * 0.5 + st.x * 0.5, 22, Math.max(st.z, 0) * 0.5 + 0.01); camera.lookAt(px * 0.5 + st.x * 0.5, 0, Math.max(st.z, 0) * 0.5);
    } else if (view === 'nose' && !st.done) {
      camera.fov = 60; camera.updateProjectionMatrix();
      camera.position.set(st.x, st.y, Math.max(0.05, st.z) - 0.05);
      camera.lookAt(st.x, st.y, -10);
    } else {
      camera.fov = 55; camera.updateProjectionMatrix();
      const orbit = capturedAt ? (t - capturedAt) * 0.4 : 0;
      camera.position.set(st.x + 3 + Math.sin(orbit) * 4, st.y + 2.2, st.z + 8 + Math.cos(orbit) * 2);
      camera.lookAt(px * 0.5 + st.x * 0.5, st.y * 0.5, Math.min(st.z, 6) * 0.5 - 2);
    }
    earth.rotation.y = t * 0.01;
    // a turning station rolls slowly as its port swings
    if (l.swingA) station.rotation.z = Math.sin((st.f / 60 / Math.max(1, l.swingT)) * Math.PI * 2) * 0.05;
    renderer.render(scene, camera);
  }
  return { render, resize, setView(v) { view = v; }, dispose() { for (const d of disposables) d.dispose(); renderer.dispose(); } };
}
