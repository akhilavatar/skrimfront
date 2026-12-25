/**
 * Chai Tapri Tycoon in 3D (Three.js / WebGL): your tapri seen from behind
 * the counter, with the stoves and kettles in front of you, steam rising,
 * glass cups, the snack tray, and the customers at the counter with the line
 * behind them and the street beyond. Downloaded only when the game opens. It
 * only DRAWS: every rule is in sim.ts.
 */
import * as THREE from 'three';
import { brewOf, COUNTER, PERFECT, type ChaiLevel, type ChaiState } from './sim';
import { placeOf } from './places';

export interface RenderOptions { quality: 'low' | 'medium' | 'high'; size?: { w: number; h: number }; stall?: string; cloth?: [string, string]; cup?: string; outfit?: [string, string]; helper?: boolean }
export interface Renderer { render(st: ChaiState, t: number): void; pour(n: number, perfect: boolean): void; resize(): void; dispose(): void }

const SKIN = ['#8d5524', '#c68642', '#e0ac69', '#a0522d', '#7b4a2d', '#f1c27d'];
const CLOTH = ['#dc2626', '#2563eb', '#16a34a', '#f59e0b', '#7c3aed', '#db2777', '#0891b2', '#f8fafc', '#78350f', '#facc15', '#4b5563', '#ea580c'];
const SNACK_COL = ['', '#fcd34d', '#d97706', '#b45309', '#fde68a', '#ca8a04', '#fef3c7'];

export function create3D(canvas: HTMLCanvasElement, l: ChaiLevel, opts: RenderOptions, stoveCount = l.stoves): Renderer {
  const low = opts.quality === 'low';
  const pl = placeOf(l.part);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, preserveDrawingBuffer: !!opts.size });
  renderer.setPixelRatio(Math.min(opts.quality === 'high' ? 2 : low ? 1 : 1.25, window.devicePixelRatio || 1));
  const scene = new THREE.Scene();
  const sky = l.night ? '#0b1026' : l.rain ? '#94a3b8' : pl.sky;
  scene.background = new THREE.Color(sky);
  scene.fog = new THREE.Fog(sky, 14, low ? 40 : 60);
  scene.add(new THREE.HemisphereLight('#ffffff', pl.ground, l.night ? 0.6 : 1.05));
  const sun = new THREE.DirectionalLight('#fff7ed', l.night ? 0.3 : 0.8); sun.position.set(-6, 12, 4); scene.add(sun);
  const bulb = new THREE.PointLight('#fde68a', l.night ? 2.2 : 0.6, 9); bulb.position.set(0, 2.6, 0.3); if (!low || l.night) scene.add(bulb);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 200);
  camera.position.set(0, 2.25, 2.6); camera.lookAt(0, 0.9, -1.6);
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };
  const mats = new Map<string, THREE.Material>();
  const mat = (c: string) => { let m = mats.get(c); if (!m) { m = keep(new THREE.MeshLambertMaterial({ color: c })); mats.set(c, m); } return m; };
  const box = (w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(keep(new THREE.BoxGeometry(w, h, d)), mat(c)); m.position.set(x, y, z); return m; };
  const cyl = (rt: number, rb: number, h: number, c: string, x = 0, y = 0, z = 0, seg = low ? 8 : 14) => { const m = new THREE.Mesh(keep(new THREE.CylinderGeometry(rt, rb, h, seg)), mat(c)); m.position.set(x, y, z); return m; };

  // the street
  const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(200, 200)), mat(l.rain ? '#57534e' : pl.ground)); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  // on the Light setting, fewer buildings across the street
  for (let i = low ? -3 : -5; i <= (low ? 3 : 5); i++) {
    const h = 3 + ((i * 7 + l.seed) % 5);
    scene.add(box(3.6, h, 3, i % 2 ? pl.wall : '#e7e5e4', i * 4, h / 2, -14 - (i & 1)));
    if (!low && l.night) scene.add(box(0.8, 0.6, 0.05, '#fde68a', i * 4 - 0.8, h * 0.6, -12.45 - (i & 1)));
  }
  // what is across the street at each place, kept behind the customers
  const across = new THREE.Group(); across.position.z = -9; scene.add(across);
  const add = (...o: THREE.Object3D[]) => across.add(...o);
  switch (pl.look) {
    case 'college': {
      add(box(0.6, 4, 0.6, '#b91c1c', -3, 2, 0), box(0.6, 4, 0.6, '#b91c1c', 3, 2, 0), box(7, 0.9, 0.7, '#7f1d1d', 0, 4.3, 0));
      for (const x of [-7, -5.5, 5.5, 7]) add(cyl(0.15, 0.2, 2, '#78350f', x, 1, 0.5), new THREE.Mesh(keep(new THREE.SphereGeometry(1.1, 8, 8)), mat('#15803d')).translateX(x).translateY(2.6).translateZ(0.5));
      break;
    }
    case 'busstand': {
      add(box(8, 0.12, 2.2, '#0f766e', 0, 2.6, 0.3), box(8, 0.3, 0.2, '#e5e7eb', 0, 0.5, 1.2));
      for (const x of [-3.8, 0, 3.8]) add(box(0.12, 2.6, 0.12, '#57534e', x, 1.3, -0.6));
      add(box(9, 2.6, 2.4, '#dc2626', 9, 1.6, 0), box(8.6, 0.8, 2.42, '#fde68a', 9, 2.1, 0));
      break;
    }
    case 'station': {
      add(box(30, 0.9, 4, '#a8a29e', 0, 0.45, 0), box(30, 0.15, 4.5, '#b91c1c', 0, 4, 0));
      for (let x = -13; x <= 13; x += 4.5) add(box(0.2, 3.1, 0.2, '#57534e', x, 2.45, -1.8));
      add(box(24, 2.8, 2.8, '#1d4ed8', 2, 2.3, -3.6), box(24, 0.5, 2.82, '#facc15', 2, 2.9, -3.6));
      break;
    }
    case 'office': {
      for (const [x, h] of [[-8, 14], [-3, 18], [3, 12], [8, 16]] as const) {
        add(box(4, h, 4, '#93c5fd', x, h / 2, -2));
        if (!low) for (let y = 1; y < h; y += 1.6) add(box(4.02, 0.1, 4.02, '#e0f2fe', x, y, -2));
      }
      break;
    }
    case 'hill': {
      for (const [x, h, c] of [[-14, 10, '#64748b'], [-4, 14, '#475569'], [8, 12, '#64748b'], [18, 9, '#94a3b8']] as const) {
        const m = new THREE.Mesh(keep(new THREE.ConeGeometry(7, h, low ? 5 : 8)), mat(c)); m.position.set(x, h / 2, -14); add(m);
        const snow = new THREE.Mesh(keep(new THREE.ConeGeometry(2.2, h * 0.3, low ? 5 : 8)), mat('#f8fafc')); snow.position.set(x, h * 0.86, -14); add(snow);
      }
      add(box(8, 0.12, 0.12, '#57534e', 0, 1, 1), box(8, 0.12, 0.12, '#57534e', 0, 0.6, 1));
      break;
    }
    case 'dhaba': {
      add(box(2.2, 0.4, 1.2, '#a16207', -3, 0.5, 1), box(2.2, 0.4, 1.2, '#a16207', 0, 0.5, 1.4));
      add(box(7, 2.8, 2.6, '#ea580c', 6, 1.9, -1), box(2.2, 2.4, 2.4, '#16a34a', 1.6, 1.7, -1));
      for (const x of [1.2, 4, 8]) add(cyl(0.45, 0.45, 0.35, '#111827', x, 0.45, 0.25, 10).rotateX(Math.PI / 2));
      break;
    }
    case 'beach': {
      const sea = new THREE.Mesh(keep(new THREE.PlaneGeometry(120, 30)), mat('#0ea5e9')); sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.02, -12); add(sea);
      for (const x of [-7, -2, 4, 9]) { add(cyl(0.12, 0.18, 4, '#92400e', x, 2, 1)); const top = new THREE.Mesh(keep(new THREE.ConeGeometry(1.4, 0.8, 6)), mat('#15803d')); top.position.set(x, 4.1, 1); add(top); }
      break;
    }
    case 'nightmarket': {
      const cols = ['#f472b6', '#facc15', '#22d3ee', '#a3e635'];
      for (let i = 0; i < (low ? 14 : 34); i++) add(new THREE.Mesh(keep(new THREE.SphereGeometry(0.08, 6, 6)), keep(new THREE.MeshBasicMaterial({ color: cols[i % 4] }))).translateX(-10 + i * (20 / (low ? 14 : 34))).translateY(3.4 + Math.sin(i * 0.6) * 0.3).translateZ(2));
      for (const x of [-7, -2.5, 2.5, 7]) add(box(3.6, 0.15, 2.2, cols[(x + 7) % 4 | 0] ?? '#f472b6', x, 2.5, 0), box(3, 0.9, 1.4, '#57534e', x, 0.45, 0));
      break;
    }
    case 'mall': {
      add(box(40, 10, 0.4, '#e7e5e4', 0, 5, -3));
      for (const x of [-12, -6, 0, 6, 12]) add(box(4.5, 3, 0.1, '#bae6fd', x, 1.6, -2.75), box(4.5, 0.6, 0.12, ['#7c3aed', '#db2777', '#0ea5e9', '#16a34a', '#f59e0b'][(x + 12) / 6], x, 3.4, -2.7));
      add(box(40, 0.3, 14, '#f5f5f4', 0, 6, 4));
      break;
    }
  }
  // the tapri: a wooden counter in front of you, a tin roof edge above, a shelf with stoves
  const stall = opts.stall ?? '#b45309';
  scene.add(box(5.2, 1.0, 0.7, stall, 0, 0.5, -0.9), box(5.4, 0.08, 0.8, '#78350f', 0, 1.04, -0.9));
  // the awning, in stripes when its two colours differ
  const [ca, cb] = opts.cloth ?? ['#1d4ed8', '#1d4ed8'];
  for (let i = 0; i < 8; i++) scene.add(box(0.7, 0.1, 2.4, i % 2 ? cb : ca, -2.45 + i * 0.7, 2.9, -0.4));
  for (let i = 0; i < 8; i++) scene.add(box(0.7, 0.3, 0.05, i % 2 ? cb : ca, -2.45 + i * 0.7, 2.72, -1.6));
  // your helper stands at the side of the stall, in your outfit
  if (opts.helper) {
    const [top, apron] = opts.outfit ?? ['#f8fafc', '#e5e7eb'];
    const g = new THREE.Group();
    g.add(cyl(0.22, 0.26, 0.9, top, 0, 0.75, 0), box(0.36, 0.55, 0.05, apron, 0, 0.7, -0.25), new THREE.Mesh(keep(new THREE.SphereGeometry(0.17, low ? 8 : 12, low ? 8 : 12)), mat('#c68642')).translateY(1.38));
    g.position.set(2.35, 0, -0.2); g.rotation.y = -0.6; scene.add(g);
  }
  for (const x of [-2.7, 2.7]) scene.add(box(0.12, 2.9, 0.12, '#57534e', x, 1.45, -1.2));
  // the stoves and kettles, on the counter's near edge
  const stoveX = (j: number) => (j - (stoveCount - 1) / 2) * 1.05;
  const kettles: THREE.Group[] = [], glows: THREE.Mesh[] = [], flames: THREE.Mesh[] = [];
  for (let j = 0; j < stoveCount; j++) {
    const g = new THREE.Group(); g.position.set(stoveX(j), 1.08, -0.65);
    g.add(cyl(0.3, 0.32, 0.12, '#374151', 0, 0.06, 0));
    const fl = cyl(0.18, 0.2, 0.03, '#f97316', 0, 0.13, 0); g.add(fl); flames.push(fl);
    const k = new THREE.Group(); k.add(cyl(0.2, 0.24, 0.32, '#9ca3af', 0, 0.3, 0), cyl(0.05, 0.05, 0.12, '#6b7280', 0.24, 0.36, 0));
    g.add(k); kettles.push(k);
    const glow = new THREE.Mesh(keep(new THREE.RingGeometry(0.33, 0.4, low ? 12 : 24)), keep(new THREE.MeshBasicMaterial({ color: '#22c55e', transparent: true, opacity: 0 })));
    glow.rotation.x = -Math.PI / 2; glow.position.y = 0.14; g.add(glow); glows.push(glow);
    scene.add(g);
  }
  // glass cups waiting on the counter, and the snack tray
  for (let i = 0; i < 6; i++) scene.add(cyl(0.05, 0.04, 0.12, opts.cup ?? '#e5e7eb', -2.3 + i * 0.12, 1.14, -1.05));
  scene.add(box(0.8, 0.04, 0.5, '#d6d3d1', 2.15, 1.1, -0.65));
  const traySnacks = [0, 1].map((i) => { const m = box(0.2, 0.1, 0.2, '#fcd34d', 2.0 + i * 0.3, 1.18, -0.65); m.visible = false; scene.add(m); return m; });
  // steam: a few puffs per stove
  const steam: THREE.Mesh[] = [];
  const steamMat = keep(new THREE.MeshBasicMaterial({ color: '#f8fafc', transparent: true, opacity: 0.35 }));
  if (!low) for (let j = 0; j < stoveCount; j++) for (let p = 0; p < 4; p++) { const m = new THREE.Mesh(keep(new THREE.SphereGeometry(0.07, 6, 6)), steamMat); m.userData = { j, p }; scene.add(m); steam.push(m); }
  // customers: built once each, shown at the counter or in the line
  const people = l.customers.map((c, i) => {
    const g = new THREE.Group();
    g.add(cyl(0.22, 0.26, 0.9, CLOTH[(c.look + i) % CLOTH.length], 0, 0.75, 0), new THREE.Mesh(keep(new THREE.SphereGeometry(0.17, low ? 8 : 12, low ? 8 : 12)), mat(SKIN[c.look % SKIN.length])));
    g.children[1].position.y = 1.38;
    g.visible = false; scene.add(g); return g;
  });
  // rain
  let rain: THREE.LineSegments | null = null;
  if (l.rain && !low) {
    const n = 500, p = new Float32Array(n * 6);
    let a = l.seed + 3; const rnd = () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; };
    for (let i = 0; i < n; i++) { const x = (rnd() - 0.5) * 20, y = rnd() * 8, z = -2 - rnd() * 12; p.set([x, y, z, x, y + 0.35, z], i * 6); }
    const geo = keep(new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    rain = new THREE.LineSegments(geo, keep(new THREE.LineBasicMaterial({ color: '#cbd5e1', transparent: true, opacity: 0.4 }))); scene.add(rain);
  }

  // a pour: a glass at the counter place fills from a thin stream of tea poured from a height
  const pours: { n: number; t0: number; perfect: boolean; g: THREE.Group }[] = [];
  let now = 0;
  const streamMat = keep(new THREE.MeshBasicMaterial({ color: '#b45309', transparent: true, opacity: 0.85 }));
  function pour(n: number, perfect: boolean) {
    const g = new THREE.Group();
    const glass = cyl(0.07, 0.055, 0.16, opts.cup ?? '#e5e7eb'); glass.position.y = 0.08; g.add(glass);
    const tea = cyl(0.062, 0.05, 0.14, '#b45309'); tea.position.y = 0.075; tea.scale.y = 0.01; g.add(tea);
    const stream = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 5)), streamMat); stream.position.y = 0.45; g.add(stream);
    const star = cyl(0.12, 0.12, 0.01, '#facc15', 0, 0.5, 0, 5); star.visible = false; g.add(star);
    g.position.set((n - 1) * 1.6, 1.08, -1.2); scene.add(g);
    pours.push({ n, t0: now, perfect, g });
  }
  function drawPours(t: number) {
    for (let i = pours.length - 1; i >= 0; i--) {
      const p = pours[i], k = t - p.t0;
      const [, tea, stream, star] = p.g.children as THREE.Mesh[];
      tea.scale.y = Math.min(1, k / 0.45); tea.position.y = 0.075 * tea.scale.y;
      stream.visible = k < 0.45;
      // the glass slides across to the customer, and a perfect cup gets a little star
      if (k > 0.5) p.g.position.z = -1.2 - Math.min(0.5, (k - 0.5) * 1.5);
      star.visible = p.perfect && k > 0.45; star.rotation.y = t * 4; star.position.y = 0.4 + (k - 0.45) * 0.4;
      if (k > 1.4) { scene.remove(p.g); pours.splice(i, 1); }
    }
  }

  let w = 0, h = 0;
  function resize() {
    const W = opts.size?.w ?? canvas.clientWidth, H = opts.size?.h ?? canvas.clientHeight;
    if (W === w && H === h) return;
    w = W; h = H; renderer.setSize(W, H, false); camera.aspect = W / Math.max(1, H);
    // a tall phone screen sees the counter from a little further back
    camera.position.z = camera.aspect < 0.7 ? 3.6 : 2.6;
    camera.updateProjectionMatrix();
  }
  function render(st: ChaiState, t: number) {
    resize();
    now = t;
    drawPours(t);
    for (const p of people) p.visible = false;
    st.line.forEach((g, n) => {
      const p = people[g.i]; p.visible = true;
      if (n < COUNTER) p.position.set((n - 1) * 1.6, 0, -1.9 + Math.sin(t * 2 + n) * 0.02);
      else p.position.set(-2.4 + (n - COUNTER) * 0.75, 0, -3.6 - (n - COUNTER) * 0.35);
    });
    for (let j = 0; j < kettles.length; j++) {
      const s = st.stoves[j];
      kettles[j].visible = !!s;
      flames[j].visible = !!s;
      const ready = s && s.t >= brewOf(l, s.drink), perfect = ready && s!.t < brewOf(l, s!.drink) + PERFECT;
      (glows[j].material as THREE.MeshBasicMaterial).opacity = perfect ? 0.55 + 0.35 * Math.sin(t * 10) : ready ? 0.25 : 0;
      (glows[j].material as THREE.MeshBasicMaterial).color.set(perfect ? '#22c55e' : '#f59e0b');
      if (s) kettles[j].position.y = ready ? 0 : Math.abs(Math.sin(t * 18)) * 0.01;
    }
    for (const m of steam) {
      const { j, p } = m.userData as { j: number; p: number };
      const s = st.stoves[j];
      m.visible = !!s;
      if (!s) continue;
      const k = ((t * 0.6 + p / 4) % 1);
      m.position.set(stoveX(j) + Math.sin(t * 2 + p) * 0.08, 1.55 + k * 0.9, -0.65);
      m.scale.setScalar(0.6 + k * 1.6);
    }
    traySnacks.forEach((m, i) => { const k = st.tray[i]; m.visible = !!k; if (k) m.material = mat(SNACK_COL[k]); });
    if (rain) rain.position.y = -((t * 10) % 8);
    renderer.render(scene, camera);
  }
  return { render, pour, resize, dispose() { for (const d of disposables) d.dispose(); renderer.dispose(); } };
}
