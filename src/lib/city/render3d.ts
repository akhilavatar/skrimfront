/**
 * Bharat 2047 City Builder in 3D (Three.js / WebGL): the map as raised
 * tiles (open land, river or sea, green hills, flood-prone banks, old homes,
 * a factory) and the blocks you place as small bright buildings, with a
 * coloured dot over every home that shows how well it is doing. Tapping the
 * map asks which tile is under your finger. Downloaded only when the game
 * opens. It only DRAWS: every rule is in sim.ts.
 */
import * as THREE from 'three';
import { homeScores, WATER, GREEN, FLOOD, OLD, FACTORY, type CityLevel, type CityState } from './sim';
import { regionOf } from './regions';

export interface RenderOptions { quality: 'low' | 'medium' | 'high'; size?: { w: number; h: number }; roof?: string; worship?: string; trim?: string }
export interface Renderer { render(st: CityState, t: number): void; pick(x: number, y: number): number; resize(): void; dispose(): void }

export function create3D(canvas: HTMLCanvasElement, l: CityLevel, opts: RenderOptions): Renderer {
  const low = opts.quality === 'low';
  const reg = regionOf(l.part);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, preserveDrawingBuffer: !!opts.size });
  renderer.setPixelRatio(Math.min(opts.quality === 'high' ? 2 : low ? 1 : 1.25, window.devicePixelRatio || 1));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(reg.sky);
  scene.add(new THREE.HemisphereLight('#ffffff', '#64748b', 0.9));
  const sun = new THREE.DirectionalLight('#fff7ed', 1.1); sun.position.set(-6, 12, 8); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 500);
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };
  const mats = new Map<string, THREE.Material>();
  const mat = (c: string, e = false) => { const k = c + e; let m = mats.get(k); if (!m) { m = keep(e ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshLambertMaterial({ color: c })); mats.set(k, m); } return m; };
  const geos = new Map<string, THREE.BufferGeometry>();
  const bx = (w: number, h: number, d: number) => { const k = `b${w},${h},${d}`; let g = geos.get(k); if (!g) { g = keep(new THREE.BoxGeometry(w, h, d)); geos.set(k, g); } return g; };
  const box = (w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(bx(w, h, d), mat(c)); m.position.set(x, y, z); return m; };
  const n = l.n, off = (n - 1) / 2;
  const cx = (i: number) => (i % n) - off, cz = (i: number) => Math.floor(i / n) - off;

  // the tiles
  const tiles: THREE.Mesh[] = [];
  for (let i = 0; i < n * n; i++) {
    const g = l.ground[i];
    const h = g === WATER ? 0.05 : 0.25;
    const col = g === WATER ? reg.water : g === FLOOD ? '#b6c98a' : g === GREEN ? '#4d7c0f' : g === FACTORY ? '#78716c' : reg.ground;
    const t = box(0.96, h, 0.96, col, cx(i), h / 2, cz(i)); t.userData = { cell: i }; scene.add(t); tiles.push(t);
    if (g === FLOOD) for (let k = -1; k <= 1; k++) scene.add(box(0.8, 0.02, 0.05, '#38bdf8', cx(i), 0.26, cz(i) + k * 0.25));
    if (g === GREEN) for (const [dx, dz] of [[-0.2, -0.15], [0.2, 0.1], [-0.05, 0.25]]) { const tr = new THREE.Mesh(keep(new THREE.ConeGeometry(0.18, 0.5, low ? 5 : 8)), mat('#166534')); tr.position.set(cx(i) + dx, 0.5, cz(i) + dz); scene.add(tr); }
    if (g === OLD) { scene.add(box(0.6, 0.35, 0.6, '#b45309', cx(i), 0.42, cz(i))); const r = new THREE.Mesh(keep(new THREE.ConeGeometry(0.48, 0.3, 4)), mat('#7c2d12')); r.rotation.y = Math.PI / 4; r.position.set(cx(i), 0.75, cz(i)); scene.add(r); }
    if (g === FACTORY) { scene.add(box(0.8, 0.5, 0.7, '#57534e', cx(i), 0.5, cz(i))); const ch = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.08, 0.1, 0.9, 8)), mat('#44403c')); ch.position.set(cx(i) + 0.25, 0.9, cz(i) - 0.2); scene.add(ch); }
  }
  // a selection outline that follows the tile under the finger
  const hover = new THREE.Mesh(keep(new THREE.RingGeometry(0.42, 0.5, 4)), keep(new THREE.MeshBasicMaterial({ color: '#f97316' }))); hover.rotation.x = -Math.PI / 2; hover.rotation.z = Math.PI / 4; hover.visible = false; scene.add(hover);

  // the blocks you place
  const roof = opts.roof ?? '#ef4444', trim = opts.trim ?? '#f8fafc', worship = opts.worship ?? '#f59e0b';
  const make = (b: string): THREE.Group => {
    const g = new THREE.Group();
    if (b === 'h') { g.add(box(0.55, 0.45, 0.55, trim, 0, 0.22, 0)); const r = new THREE.Mesh(keep(new THREE.ConeGeometry(0.45, 0.3, 4)), mat(roof)); r.rotation.y = Math.PI / 4; r.position.y = 0.6; g.add(r); g.add(box(0.12, 0.2, 0.02, '#78350f', 0, 0.1, 0.28)); }
    if (b === 's') { g.add(box(0.85, 0.4, 0.5, '#facc15', 0, 0.2, 0)); g.add(box(0.03, 0.6, 0.03, '#e5e7eb', 0.35, 0.6, 0)); g.add(box(0.2, 0.12, 0.02, '#f97316', 0.45, 0.82, 0)); }
    if (b === 'c') { g.add(box(0.7, 0.5, 0.6, '#f8fafc', 0, 0.25, 0)); g.add(box(0.3, 0.08, 0.02, '#dc2626', 0, 0.35, 0.31)); g.add(box(0.08, 0.3, 0.02, '#dc2626', 0, 0.35, 0.31)); }
    if (b === 'p') { g.add(box(0.9, 0.04, 0.9, '#22c55e', 0, 0.02, 0)); for (const [dx, dz] of [[-0.25, -0.25], [0.25, 0.2], [-0.2, 0.25]]) { const tr = new THREE.Mesh(keep(new THREE.SphereGeometry(0.17, 8, 6)), mat('#15803d')); tr.position.set(dx, 0.3, dz); g.add(tr); g.add(box(0.04, 0.15, 0.04, '#78350f', dx, 0.1, dz)); } }
    if (b === 'e') { const p = box(0.8, 0.04, 0.6, '#1e3a8a', 0, 0.3, 0); p.rotation.x = -0.4; g.add(p); g.add(box(0.05, 0.3, 0.05, '#94a3b8', 0, 0.15, 0)); }
    if (b === 'm') { g.add(box(0.9, 0.1, 0.5, '#94a3b8', 0, 0.55, 0)); g.add(box(0.1, 0.5, 0.1, '#64748b', -0.3, 0.25, 0)); g.add(box(0.1, 0.5, 0.1, '#64748b', 0.3, 0.25, 0)); g.add(box(0.8, 0.25, 0.3, '#2563eb', 0, 0.73, 0)); }
    if (b === 'w') { const tank = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.3, 0.3, 0.5, low ? 10 : 18)), mat('#7dd3fc')); tank.position.y = 0.25; g.add(tank); g.add(box(0.7, 0.08, 0.7, '#0369a1', 0, 0.04, 0)); }
    if (b === 't') { g.add(box(0.6, 0.4, 0.6, trim, 0, 0.2, 0)); const dome = new THREE.Mesh(keep(new THREE.SphereGeometry(0.25, low ? 8 : 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)), mat(worship)); dome.position.y = 0.4; g.add(dome); g.add(box(0.04, 0.2, 0.04, worship, 0, 0.75, 0)); }
    return g;
  };
  const shown: (THREE.Group | null)[] = l.ground.map(() => null);
  const kindOf: string[] = l.ground.map(() => '');
  const bornAt: number[] = l.ground.map(() => -1);
  // a coloured dot over each home: green doing well, amber so-so, red struggling
  const dots = new Map<number, THREE.Mesh>();
  const dotGeo = keep(new THREE.SphereGeometry(0.08, 8, 6));
  const dotMat = { good: mat('#22c55e', true), mid: mat('#f59e0b', true), bad: mat('#ef4444', true) };

  let w = 0, h = 0;
  function resize() {
    const Wd = opts.size?.w ?? canvas.clientWidth, Ht = opts.size?.h ?? canvas.clientHeight;
    if (Wd === w && Ht === h) return;
    w = Wd; h = Ht; renderer.setSize(Wd, Ht, false); camera.aspect = Wd / Math.max(1, Ht); camera.updateProjectionMatrix();
    // fit the whole map: a little further back on tall phones
    const dist = n * (camera.aspect < 0.8 ? 2.1 : 1.5) + 2;
    camera.position.set(0, dist * 0.95, dist * 0.75); camera.lookAt(0, 0, 0.6);
  }
  let lastGrid = '';
  function render(st: CityState, t: number) {
    resize();
    for (let i = 0; i < st.grid.length; i++) {
      const b = st.grid[i];
      if (b !== kindOf[i]) {
        if (shown[i]) { scene.remove(shown[i]!); shown[i] = null; }
        kindOf[i] = b;
        if (b) { const g = make(b); g.position.set(cx(i), 0.25, cz(i)); scene.add(g); shown[i] = g; bornAt[i] = t; }
      }
      // a new building rises out of the ground
      const g = shown[i];
      if (g) { const k = Math.min(1, (t - bornAt[i]) / 0.35); g.scale.set(1, 0.05 + 0.95 * k * (2 - k), 1); }
    }
    const key = st.grid.join(',');
    if (key !== lastGrid) {
      lastGrid = key;
      for (const d of dots.values()) scene.remove(d);
      dots.clear();
      for (const hs of homeScores(l, st.grid)) {
        const v = hs.travel + hs.air + hs.water + hs.happy;
        const d = new THREE.Mesh(dotGeo, v >= 8 ? dotMat.good : v >= 3 ? dotMat.mid : dotMat.bad);
        d.position.set(cx(hs.cell), 1.15, cz(hs.cell)); scene.add(d); dots.set(hs.cell, d);
      }
    }
    for (const d of dots.values()) d.position.y = 1.15 + Math.sin(t * 3 + d.position.x) * 0.04;
    renderer.render(scene, camera);
  }
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
  function pick(x: number, y: number): number {
    const r = canvas.getBoundingClientRect();
    v2.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v2, camera);
    const hit = ray.intersectObjects(tiles, false)[0];
    const cell = hit ? (hit.object.userData as { cell: number }).cell : -1;
    if (cell >= 0) { hover.visible = true; hover.position.set(cx(cell), 0.27, cz(cell)); } else hover.visible = false;
    return cell;
  }
  return { render, pick, resize, dispose() { for (const d of disposables) d.dispose(); renderer.dispose(); } };
}
