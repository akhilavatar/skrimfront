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
