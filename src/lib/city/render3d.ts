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
import { faithAt, HOME_STYLES, type Faith } from './looks';

export interface RenderOptions { quality: 'low' | 'medium' | 'high'; size?: { w: number; h: number }; home?: (typeof HOME_STYLES)[string]; faith?: Faith }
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
  // each region's surroundings beyond the map: open fields, a river running off, the sea with waves, sand dunes and cactus, far blue hills
  const ring = n / 2 + 1.5;
  const around = (k: number) => { const a = (k / 24) * Math.PI * 2; return [Math.cos(a) * (ring + 1 + (k % 3)), Math.sin(a) * (ring + 1 + (k % 3))]; };
  scene.add(box(n + 30, 0.1, n + 30, reg.look === 'desert' ? '#e9c98a' : reg.look === 'coast' || reg.look === 'island' ? reg.water : '#8fb96b', 0, -0.06, 0));
  if (reg.look === 'coast' || reg.look === 'island') { const sea = box(n + 30, 0.04, 14, reg.water, 0, 0.0, -off - 8); scene.add(sea); }
  const waves: THREE.Mesh[] = [];
  if (!low && (reg.look === 'coast' || reg.look === 'island')) for (let k = 0; k < 8; k++) { const wv = box(1.2, 0.03, 0.06, '#e0f2fe', -6 + k * 1.7, 0.05, -off - 2 - (k % 3)); scene.add(wv); waves.push(wv); }
  if (reg.look === 'desert') for (let k = 0; k < (low ? 6 : 14); k++) {
    const [x, z] = around(k * 2);
    if (k % 2) { const dune = new THREE.Mesh(keep(new THREE.SphereGeometry(1.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)), mat('#dcb877')); dune.scale.y = 0.35; dune.position.set(x, 0, z); scene.add(dune); }
    else { const c = box(0.12, 0.6, 0.12, '#3f7d3a', x, 0.3, z); scene.add(c); scene.add(box(0.3, 0.08, 0.08, '#3f7d3a', x, 0.35, z)); }
  }
  if (reg.look === 'hills' || reg.look === 'capital') for (let k = 0; k < (low ? 4 : 8); k++) { const m = new THREE.Mesh(keep(new THREE.ConeGeometry(2.4, 2.5 + (k % 3), 6)), mat(k % 2 ? '#64748b' : '#4d7c0f')); m.position.set(-8 + k * 2.4, 1.2, -off - 6 - (k % 2) * 2); scene.add(m); }
  if (reg.look === 'town' || reg.look === 'river') for (let k = 0; k < (low ? 8 : 18); k++) { const [x, z] = around(k); const tr = new THREE.Mesh(keep(new THREE.ConeGeometry(0.3, 0.8, 6)), mat('#166534')); tr.position.set(x, 0.4, z); scene.add(tr); }
  // the old city's sandstone gateways, the metro city's and the capital's tall towers on the skyline
  if (reg.look === 'old') for (let k = 0; k < 4; k++) { const [x, z] = around(k * 6); const gate = new THREE.Group(); gate.add(box(0.3, 1.2, 0.3, '#d6a35c', -0.5, 0.6, 0), box(0.3, 1.2, 0.3, '#d6a35c', 0.5, 0.6, 0), box(1.4, 0.3, 0.35, '#c08443', 0, 1.3, 0)); gate.position.set(x, 0, z); gate.lookAt(0, 0, 0); scene.add(gate); }
  if (reg.look === 'metro' || reg.look === 'capital') for (let k = 0; k < (low ? 6 : 14); k++) { const hgt = 1.5 + ((k * 37) % 5) * 0.7; scene.add(box(0.9, hgt, 0.9, k % 3 ? '#cbd5e1' : '#93c5fd', -9 + k * 1.4, hgt / 2, -off - 4.5 - (k % 2) * 1.5)); }
  // smoke from the factory chimneys, drifting up and thinning
  const smoke: { m: THREE.Mesh; x: number; z: number; k: number }[] = [];
  if (!low) l.ground.forEach((g, i) => { if (g === FACTORY) for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(keep(new THREE.SphereGeometry(0.12, 6, 5)), keep(new THREE.MeshLambertMaterial({ color: '#9ca3af', transparent: true, opacity: 0.6 }))); scene.add(m); smoke.push({ m, x: cx(i) + 0.25, z: cz(i) - 0.2, k: k / 5 }); } });
  const boats: THREE.Group[] = [];
  if (!low && (reg.look === 'river' || reg.look === 'coast')) for (let k = 0; k < 2; k++) { const b = new THREE.Group(); b.add(box(0.4, 0.08, 0.16, '#92400e', 0, 0.05, 0)); b.add(box(0.02, 0.3, 0.02, '#f8fafc', 0, 0.2, 0)); scene.add(b); boats.push(b); }
  // a selection outline that follows the tile under the finger
  const hover = new THREE.Mesh(keep(new THREE.RingGeometry(0.42, 0.5, 4)), keep(new THREE.MeshBasicMaterial({ color: '#f97316' }))); hover.rotation.x = -Math.PI / 2; hover.rotation.z = Math.PI / 4; hover.visible = false; scene.add(hover);

  // the blocks you place
  const hs = opts.home ?? HOME_STYLES.kerala, faith: Faith = opts.faith ?? 'mix';
  const cone = (r: number, h: number, c: string, seg = 8) => new THREE.Mesh(keep(new THREE.ConeGeometry(r, h, low ? Math.min(seg, 6) : seg)), mat(c));
  const sph = (r: number, c: string, half = true) => new THREE.Mesh(keep(new THREE.SphereGeometry(r, low ? 8 : 14, 8, 0, Math.PI * 2, 0, half ? Math.PI / 2 : Math.PI)), mat(c));
  // a home from one part of India (looks only)
  const home = (): THREE.Group => {
    const g = new THREE.Group();
    if (hs.shape === 'stilt') { for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) g.add(box(0.05, 0.2, 0.05, '#78350f', x, 0.1, z)); g.add(box(0.55, 0.32, 0.5, hs.wall, 0, 0.36, 0)); const r = cone(0.45, 0.32, hs.roof, 4); r.rotation.y = Math.PI / 4; r.position.y = 0.68; g.add(r); return g; }
    g.add(box(0.55, 0.45, 0.55, hs.wall, 0, 0.22, 0));
    if (hs.shape === 'flat') { g.add(box(0.6, 0.06, 0.6, hs.roof, 0, 0.47, 0)); g.add(box(0.2, 0.18, 0.2, hs.roof, 0.15, 0.58, -0.15)); }
    else if (hs.shape === 'curve') { const r = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.34, 0.34, 0.6, 12, 1, false, 0, Math.PI)), mat(hs.roof)); r.rotation.z = Math.PI / 2; r.rotation.y = Math.PI / 2; r.scale.y = 1; r.position.y = 0.45; g.add(r); }
    else { const r = cone(hs.shape === 'slate' ? 0.48 : 0.45, hs.shape === 'slate' ? 0.4 : 0.3, hs.roof, 4); r.rotation.y = Math.PI / 4; r.position.y = 0.6; g.add(r); }
    if (hs.shape === 'bright') g.add(box(0.56, 0.06, 0.56, '#fde047', 0, 0.12, 0));
    g.add(box(0.12, 0.2, 0.02, '#78350f', 0, 0.1, 0.28));
    return g;
  };
  // a place of worship: one block with one score; only how it looks changes, from every faith
  const worshipAt = (cell: number): THREE.Group => {
    const g = new THREE.Group(), f = faithAt(faith, cell);
    if (f === 'temple') { g.add(box(0.6, 0.25, 0.6, '#fed7aa', 0, 0.12, 0)); const s = cone(0.26, 0.65, '#f97316', 4); s.rotation.y = Math.PI / 4; s.position.y = 0.57; g.add(s); g.add(box(0.03, 0.12, 0.03, '#facc15', 0, 0.95, 0)); }
    if (f === 'mosque') { g.add(box(0.6, 0.32, 0.5, '#f8fafc', 0, 0.16, 0)); const d = sph(0.22, '#16a34a'); d.position.y = 0.32; g.add(d); for (const x of [-0.27, 0.27]) { g.add(box(0.06, 0.7, 0.06, '#f8fafc', x, 0.35, -0.2)); const c = cone(0.05, 0.1, '#16a34a'); c.position.set(x, 0.75, -0.2); g.add(c); } }
    if (f === 'church') { g.add(box(0.4, 0.35, 0.7, '#e5e7eb', 0, 0.17, 0)); const r = cone(0.32, 0.2, '#64748b', 4); r.rotation.y = Math.PI / 4; r.position.y = 0.45; r.scale.z = 1.6; g.add(r); g.add(box(0.18, 0.55, 0.18, '#e5e7eb', 0, 0.27, 0.35)); const sp = cone(0.12, 0.3, '#64748b', 4); sp.position.set(0, 0.7, 0.35); g.add(sp); }
    if (f === 'gurdwara') { g.add(box(0.62, 0.35, 0.62, '#f8fafc', 0, 0.17, 0)); const d = sph(0.2, '#facc15'); d.position.y = 0.35; g.add(d); for (const [x, z] of [[-0.27, -0.27], [0.27, -0.27], [-0.27, 0.27], [0.27, 0.27]]) { const k = sph(0.07, '#facc15'); k.position.set(x, 0.35, z); g.add(k); } }
    if (f === 'stupa') { const base = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.36, 0.4, 0.12, low ? 10 : 18)), mat('#e7e5e4')); base.position.y = 0.06; g.add(base); const d = sph(0.3, '#f8fafc'); d.position.y = 0.12; g.add(d); g.add(box(0.12, 0.08, 0.12, '#d6d3d1', 0, 0.46, 0)); g.add(box(0.03, 0.2, 0.03, '#facc15', 0, 0.6, 0)); }
    if (f === 'jain') { g.add(box(0.62, 0.3, 0.62, '#fef9c3', 0, 0.15, 0)); for (const [x, z, hh] of [[0, 0, 0.5], [-0.2, -0.2, 0.3], [0.2, -0.2, 0.3]] as const) { const s = cone(0.12, hh, '#fde68a', 6); s.position.set(x, 0.3 + hh / 2, z); g.add(s); } }
    if (f === 'agiary') { g.add(box(0.6, 0.35, 0.55, '#e7e5e4', 0, 0.17, 0)); for (const x of [-0.2, 0, 0.2]) g.add(box(0.06, 0.3, 0.06, '#a8a29e', x, 0.17, 0.28)); g.add(box(0.66, 0.06, 0.6, '#d6d3d1', 0, 0.37, 0)); }
    return g;
  };
  const make = (b: string, cell: number): THREE.Group => {
    if (b === 'h') return home();
    if (b === 't') return worshipAt(cell);
    const g = new THREE.Group();
    if (b === 's') { g.add(box(0.85, 0.4, 0.5, '#facc15', 0, 0.2, 0)); g.add(box(0.03, 0.6, 0.03, '#e5e7eb', 0.35, 0.6, 0)); g.add(box(0.2, 0.12, 0.02, '#f97316', 0.45, 0.82, 0)); }
    if (b === 'c') { g.add(box(0.7, 0.5, 0.6, '#f8fafc', 0, 0.25, 0)); g.add(box(0.3, 0.08, 0.02, '#dc2626', 0, 0.35, 0.31)); g.add(box(0.08, 0.3, 0.02, '#dc2626', 0, 0.35, 0.31)); }
    if (b === 'p') { g.add(box(0.9, 0.04, 0.9, '#22c55e', 0, 0.02, 0)); for (const [dx, dz] of [[-0.25, -0.25], [0.25, 0.2], [-0.2, 0.25]]) { const tr = new THREE.Mesh(keep(new THREE.SphereGeometry(0.17, 8, 6)), mat('#15803d')); tr.position.set(dx, 0.3, dz); g.add(tr); g.add(box(0.04, 0.15, 0.04, '#78350f', dx, 0.1, dz)); } }
    if (b === 'e') { const p = box(0.8, 0.04, 0.6, '#1e3a8a', 0, 0.3, 0); p.rotation.x = -0.4; g.add(p); g.add(box(0.05, 0.3, 0.05, '#94a3b8', 0, 0.15, 0)); }
    if (b === 'm') { g.add(box(0.9, 0.1, 0.5, '#94a3b8', 0, 0.55, 0)); g.add(box(0.1, 0.5, 0.1, '#64748b', -0.3, 0.25, 0)); g.add(box(0.1, 0.5, 0.1, '#64748b', 0.3, 0.25, 0)); g.add(box(0.8, 0.25, 0.3, '#2563eb', 0, 0.73, 0)); }
    if (b === 'w') { const tank = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.3, 0.3, 0.5, low ? 10 : 18)), mat('#7dd3fc')); tank.position.y = 0.25; g.add(tank); g.add(box(0.7, 0.08, 0.7, '#0369a1', 0, 0.04, 0)); }
    return g;
  };
  const shown: (THREE.Group | null)[] = l.ground.map(() => null);
  const kindOf: string[] = l.ground.map(() => '');
  const bornAt: number[] = l.ground.map(() => -1);
  // a coloured dot over each home: green doing well, amber so-so, red struggling
  const dots = new Map<number, THREE.Mesh>();
  const dotGeo = keep(new THREE.SphereGeometry(0.08, 8, 6));
  const dotMat = { good: mat('#22c55e', true), mid: mat('#f59e0b', true), bad: mat('#ef4444', true) };

  // people walking from homes to the school, clinic and park, a metro train sliding through its station, and day turning to evening
  const PEOPLE = low ? 0 : 24;
  const people: { m: THREE.Mesh; a: number; b: number; k: number; sp: number }[] = [];
  const personGeo = keep(new THREE.CapsuleGeometry(0.035, 0.08, 2, 6));
  const shirt = ['#ef4444', '#f59e0b', '#3b82f6', '#10b981', '#a855f7', '#ec4899'];
  for (let i = 0; i < PEOPLE; i++) { const m = new THREE.Mesh(personGeo, mat(shirt[i % shirt.length])); m.visible = false; scene.add(m); people.push({ m, a: -1, b: -1, k: 0, sp: 0.25 + (i % 5) * 0.06 }); }
  const train = new THREE.Group(); for (let k = 0; k < 3; k++) train.add(box(0.5, 0.2, 0.26, k ? '#3b82f6' : '#1d4ed8', k * 0.55, 0, 0)); train.visible = false; scene.add(train);
  const track = box(n + 2, 0.03, 0.08, '#64748b', 0, 0, 0); track.visible = false; scene.add(track);
  const glows: THREE.Mesh[] = [];
  const winMat = keep(new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0 }));
  const winGeo = keep(new THREE.PlaneGeometry(0.16, 0.12));
  const day = new THREE.Color(reg.sky), dusk = new THREE.Color('#1e1b4b'), skyNow = new THREE.Color();
  let rnd = l.seed * 9301 + 49297;
  const rand = () => { rnd = (rnd * 9301 + 49297) % 233280; return rnd / 233280; };
  let w = 0, h = 0;
  function resize() {
    const Wd = opts.size?.w ?? canvas.clientWidth, Ht = opts.size?.h ?? canvas.clientHeight;
    if (Wd === w && Ht === h) return;
    w = Wd; h = Ht; renderer.setSize(Wd, Ht, false); camera.aspect = Wd / Math.max(1, Ht); camera.updateProjectionMatrix();
    // fit the whole map: a little further back on tall phones
    const dist = n * (camera.aspect < 0.8 ? 2.1 : 1.5) + 2;
    camera.position.set(0, dist * 0.95, dist * 0.75); camera.lookAt(0, 0, 0.6);
  }
  let lastGrid = '', doneAt = 0;
  function render(st: CityState, t: number) {
    resize();
    for (let i = 0; i < st.grid.length; i++) {
      const b = st.grid[i];
      if (b !== kindOf[i]) {
        if (shown[i]) { scene.remove(shown[i]!); shown[i] = null; }
        kindOf[i] = b;
        if (b) {
          const g = make(b, i); g.position.set(cx(i), 0.25, cz(i)); scene.add(g); shown[i] = g; bornAt[i] = t;
          if (b === 'h' || b === 's' || b === 'c') { const wd = new THREE.Mesh(winGeo, winMat); wd.position.set(0.12, 0.25, 0.3); g.add(wd); glows.push(wd); }
        }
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
    // day turns to evening and back every two minutes; windows light up after dark
    const night = Math.max(0, Math.sin((t / 120) * Math.PI * 2 - 1)) * 0.65;
    skyNow.copy(day).lerp(dusk, night); (scene.background as THREE.Color).copy(skyNow);
    sun.intensity = 1.1 * (1 - night * 0.7); winMat.opacity = night > 0.25 ? Math.min(1, (night - 0.25) * 3) : 0;
    // people walk between homes and the places they use
    const homes: number[] = [], spots: number[] = [];
    st.grid.forEach((b, i) => { if (b === 'h') homes.push(i); else if (b === 's' || b === 'c' || b === 'p' || b === 'm' || b === 't') spots.push(i); });
    l.ground.forEach((g, i) => { if (g === OLD) homes.push(i); });
    for (const p of people) {
      if (!homes.length || !spots.length) { p.m.visible = false; continue; }
      if (p.a < 0 || p.k >= 1) { p.a = homes[Math.floor(rand() * homes.length)]; p.b = spots[Math.floor(rand() * spots.length)]; p.k = 0; if (rand() < 0.5) { const x = p.a; p.a = p.b; p.b = x; } }
      p.k += p.sp * 0.016 * 3;
      // walk along the street: across first, then down
      const ax = cx(p.a), az = cz(p.a), bxx = cx(p.b), bz = cz(p.b);
      const half = Math.abs(bxx - ax) / (Math.abs(bxx - ax) + Math.abs(bz - az) || 1);
      const x = p.k < half ? ax + (bxx - ax) * (p.k / (half || 1)) : bxx, z = p.k < half ? az : az + (bz - az) * ((p.k - half) / (1 - half || 1));
      p.m.visible = true; p.m.position.set(x + 0.42, 0.33 + Math.abs(Math.sin(p.k * 40)) * 0.02, z + 0.42);
    }
    // the metro: a track across the map through the station, and a train that slows at the station
    const st0 = st.grid.indexOf('m');
    track.visible = train.visible = st0 >= 0;
    if (st0 >= 0) {
      track.position.set(0, 1.0, cz(st0)); 
      const span = n + 2, u = ((t * 0.5) % 2) / 2;
      const ease = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u);
      train.position.set(-span / 2 + ease * span, 1.12, cz(st0));
    }
    for (const s of smoke) { const u = (t * 0.25 + s.k) % 1; s.m.position.set(s.x + u * 0.5, 1.4 + u * 1.6, s.z); s.m.scale.setScalar(0.8 + u * 2); (s.m.material as THREE.MeshLambertMaterial).opacity = 0.6 * (1 - u); }
    for (let k = 0; k < waves.length; k++) waves[k].position.z = -off - 2 - (k % 3) + Math.sin(t * 1.5 + k) * 0.25;
    const waterCells = l.ground.map((g, i) => (g === WATER ? i : -1)).filter((i) => i >= 0);
    boats.forEach((b, k) => { if (!waterCells.length) { b.visible = false; return; } const u = ((t * 0.05 + k * 0.5) % 1), i = waterCells[Math.floor(u * waterCells.length)]; b.position.set(cx(i), 0.08, cz(i)); });
    // the finished city: the camera circles slowly and every window lights up
    if (st.finished) {
      if (!doneAt) doneAt = t;
      const a = (t - doneAt) * 0.35, dist = n * (camera.aspect < 0.8 ? 2.1 : 1.5) + 2;
      camera.position.set(Math.sin(a) * dist * 0.75, dist * 0.95, Math.cos(a) * dist * 0.75); camera.lookAt(0, 0, 0);
      winMat.opacity = 1;
    }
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
