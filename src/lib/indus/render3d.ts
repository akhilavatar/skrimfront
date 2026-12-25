/**
 * Indus Seal Decoder in 3D (Three.js / WebGL): a made-up baked-brick city
 * seen from above, with streets, wells, a great bath and the river, slowly
 * turning behind the puzzle board. Downloaded only when the game opens. It
 * only DRAWS: every rule is in sim.ts.
 */
import * as THREE from 'three';
import type { IndusLevel } from './sim';
import { worldOf } from './worlds';

export interface RenderOptions { quality: 'low' | 'medium' | 'high'; size?: { w: number; h: number } }
export interface Renderer { render(t: number, glow: number): void; resize(): void; dispose(): void }

export function create3D(canvas: HTMLCanvasElement, l: IndusLevel, opts: RenderOptions): Renderer {
  const low = opts.quality === 'low';
  const w0 = worldOf(l.part);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, preserveDrawingBuffer: !!opts.size });
  renderer.setPixelRatio(Math.min(opts.quality === 'high' ? 2 : low ? 1 : 1.25, window.devicePixelRatio || 1));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(w0.sky);
  scene.fog = new THREE.Fog(w0.sky, 40, 110);
  scene.add(new THREE.HemisphereLight('#fff7ed', '#7c2d12', 1));
  const sun = new THREE.DirectionalLight('#fde68a', 0.9); sun.position.set(-20, 40, 15); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 300);
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };
  const mats = new Map<string, THREE.Material>();
  const mat = (c: string) => { let m = mats.get(c); if (!m) { m = keep(new THREE.MeshLambertMaterial({ color: c })); mats.set(c, m); } return m; };
  const geo = keep(new THREE.BoxGeometry(1, 1, 1));
  const box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number) => { const m = new THREE.Mesh(geo, mat(c)); m.scale.set(w, h, d); m.position.set(x, y, z); scene.add(m); return m; };

  const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(300, 300)), mat(w0.ground)); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  // the river along one side
  const river = new THREE.Mesh(keep(new THREE.PlaneGeometry(300, 18)), mat('#0e7490')); river.rotation.x = -Math.PI / 2; river.position.set(0, 0.02, -38); scene.add(river);
  // blocks of brick houses on a grid of straight streets
  let a = l.part * 977 + 13; const rnd = () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; };
  const bricks = ['#b45309', '#c2410c', '#9a3412', '#a16207'];
  const step = low ? 9 : 6;
  for (let x = -30; x <= 30; x += step) for (let z = -26; z <= 30; z += step) {
    if (Math.abs(x) < 7 && Math.abs(z) < 7) continue;
    const h = 1.5 + rnd() * 2.5;
    box(step - 1.6, h, step - 1.6, bricks[Math.floor(rnd() * 4)], x, h / 2, z);
    if (!low && rnd() < 0.3) box(1.2, 0.15, 1.2, '#1e3a8a', x + 1, h + 0.08, z + 1);
  }
  // the great bath in the middle: a stepped pool
  box(10, 0.6, 7, '#92400e', 0, 0.3, 0); box(8, 0.62, 5, '#0891b2', 0, 0.32, 0);
  for (let i = 0; i < 3; i++) box(1.6 - i * 0.4, 0.66 + i * 0.01, 0.6, '#b45309', -4 + i * 0.4, 0.34, -2.2 + i * 0.6);
  // a round well or two
  const well = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.9, 0.9, 1, low ? 8 : 16)), mat('#78350f'));
  well.position.set(10, 0.5, 10); scene.add(well);

  // what makes each city different, around the edges of the view
  const cyl = (r: number, h: number, c: string, x: number, y: number, z: number) => { const m = new THREE.Mesh(keep(new THREE.CylinderGeometry(r, r, h, low ? 8 : 14)), mat(c)); m.position.set(x, y, z); scene.add(m); return m; };
  switch (w0.look) {
    case 'granary':
      for (let i = 0; i < 6; i++) { box(3, 1.4, 8, '#a16207', -22 + i * 4, 0.7, 20); for (let k = 0; k < 3; k++) box(2.6, 0.2, 1.4, '#fde68a', -22 + i * 4, 1.5, 17.5 + k * 2.5); }
      break;
    case 'dock':
      box(26, 1.2, 8, '#92400e', 0, 0.2, -26); box(24, 1.3, 6, '#0e7490', 0, 0.25, -26);
      for (let i = 0; i < (low ? 2 : 4); i++) { box(4, 0.6, 1.4, '#78350f', -9 + i * 6, 0.9, -26); box(0.15, 3, 0.15, '#57534e', -9 + i * 6, 2.4, -26); box(1.6, 1.8, 0.05, '#f5f5f4', -8.4 + i * 6, 2.6, -26); }
      break;
    case 'tanks':
      for (const [x, z] of [[-20, 18], [20, 18], [-20, -18], [20, -18]] as const) { box(9, 0.5, 7, '#78716c', x, 0.25, z); box(8, 0.55, 6, '#0891b2', x, 0.28, z); }
      break;
    case 'fields':
      for (let i = 0; i < 14; i++) box(30, 0.08, 0.6, i % 2 ? '#65a30d' : '#a16207', 0, 0.04, 22 + i * 1.2);
      for (const x of [-26, 26]) { const t = cyl(0.3, 3, '#78350f', x, 1.5, 20); t.userData = {}; const top = new THREE.Mesh(keep(new THREE.SphereGeometry(2, 8, 8)), mat('#15803d')); top.position.set(x, 4, 20); scene.add(top); }
      break;
    case 'homes':
      for (let i = 0; i < (low ? 6 : 14); i++) box(1.2, 0.08, 1.2, '#7c2d12', -30 + i * 4.3, 4.5, -20);
      break;
    case 'beads':
      for (let i = 0; i < (low ? 8 : 20); i++) { const b = new THREE.Mesh(keep(new THREE.SphereGeometry(0.5, 8, 8)), mat(['#dc2626', '#f97316', '#fde68a', '#0f766e'][i % 4])); b.position.set(-12 + i * 1.2, 0.5, 14); scene.add(b); }
      break;
    case 'streets':
      for (let i = -3; i <= 3; i++) { box(0.4, 0.05, 70, '#a8a29e', i * 9 + 4.5, 0.03, 0); box(70, 0.05, 0.4, '#a8a29e', 0, 0.03, i * 9 + 4.5); }
      break;
    case 'fort':
      box(70, 5, 1.5, '#78716c', 0, 2.5, -34); box(70, 5, 1.5, '#78716c', 0, 2.5, 34); box(1.5, 5, 70, '#78716c', -34, 2.5, 0); box(1.5, 5, 70, '#78716c', 34, 2.5, 0);
      for (const [x, z] of [[-34, -34], [34, -34], [-34, 34], [34, 34]] as const) box(4, 8, 4, '#57534e', x, 4, z);
      break;
    case 'festival': {
      const cols = ['#f472b6', '#facc15', '#22d3ee', '#a3e635', '#f97316'];
      for (let i = 0; i < (low ? 10 : 30); i++) { const f = box(0.6, 0.6, 0.05, cols[i % 5], -30 + i * 2, 5 + Math.sin(i) * 0.4, -30); f.rotation.z = 0.7; }
      for (let i = 0; i < (low ? 3 : 7); i++) { box(4, 0.5, 1.3, '#78350f', -18 + i * 6, 0.4, -36); box(0.12, 2.6, 0.12, '#57534e', -18 + i * 6, 2, -36); }
      break;
    }
  }

  let w = 0, h = 0;
  function resize() {
    const W = opts.size?.w ?? canvas.clientWidth, H = opts.size?.h ?? canvas.clientHeight;
    if (W === w && H === h) return;
    w = W; h = H; renderer.setSize(W, H, false); camera.aspect = W / Math.max(1, H); camera.updateProjectionMatrix();
  }
  function render(t: number, glow: number) {
    resize();
    const ang = t * 0.04;
    camera.position.set(Math.sin(ang) * 40, 46, Math.cos(ang) * 40);
    camera.lookAt(0, 0, 0);
    sun.intensity = 0.9 + glow * 0.8;
    renderer.render(scene, camera);
  }
  return { render, resize, dispose() { for (const d of disposables) d.dispose(); renderer.dispose(); } };
}
