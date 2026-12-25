/**
 * India Unbound — the chase drawn in 3D, from behind the officer: a lane of
 * street (or road, or creek) running away into the distance, carts to jump,
 * banners to duck, parked autos and boats to go round, and people who step
 * aside. The suspect is ahead.
 */
import * as THREE from 'three';
import { DISTRICTS } from '../districts';
import { figure, vehicle, type Figure } from '../city/render3d';
import { LANES, type Chase, type ChaseEvent, type Obstacle } from './sim';

export interface ChaseRenderer { update(c: Chase, ev: ChaseEvent[]): void; render(dt: number): void; resize(): void; dispose(): void }
const LANE_W = 2.4;

export function createChase(canvas: HTMLCanvasElement, district: number, kind: Chase['kind'], o: { quality: 'low' | 'medium' | 'high' }): ChaseRenderer {
  const D = DISTRICTS[district - 1] ?? DISTRICTS[0];
  const low = o.quality === 'low';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const sky = kind === 'boat' ? '#a5d8f0' : '#f0c98a';
  scene.background = new THREE.Color(sky); scene.fog = new THREE.Fog(sky, 30, 110);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight('#fff6e5', D.ground, 1.1));
  const sun = new THREE.DirectionalLight('#fff1d6', 1.2); sun.position.set(-10, 20, -10); scene.add(sun);
  const disposables: { dispose(): void }[] = [];
  const mat = (c: string, extra: THREE.MeshLambertMaterialParameters = {}) => { const x = new THREE.MeshLambertMaterial({ color: c, ...extra }); disposables.push(x); return x; };
  const geo = <G extends THREE.BufferGeometry>(g: G) => { disposables.push(g); return g; };

  const floor = new THREE.Mesh(geo(new THREE.PlaneGeometry(LANE_W * 3 + 1, 2000)), mat(kind === 'boat' ? '#2f7fa8' : D.road)); floor.rotation.x = -Math.PI / 2; floor.position.z = 1000; scene.add(floor);
  const side = mat(kind === 'boat' ? '#8b7d5a' : D.ground);
  for (const sx of [-1, 1]) {
    const s = new THREE.Mesh(geo(new THREE.PlaneGeometry(30, 2000)), side); s.rotation.x = -Math.PI / 2; s.position.set(sx * (LANE_W * 1.5 + 15.5), 0.02, 1000); scene.add(s);
  }
  // buildings (or huts on the creek) along both sides, repeating
  const blocks: THREE.Mesh[] = [];
  const bGeo = geo(new THREE.BoxGeometry(6, 1, 6));
  for (let i = 0; i < 40; i++) for (const sx of [-1, 1]) {
    const h = kind === 'boat' ? 2.5 : 5 + ((i * 37 + (sx > 0 ? 11 : 0)) % 9);
    const b = new THREE.Mesh(bGeo, mat(D.roofs[(i + (sx > 0 ? 1 : 0)) % 2])); b.scale.y = h; b.position.set(sx * (LANE_W * 1.5 + 5), h / 2, i * 7); scene.add(b); blocks.push(b);
  }
  const dash = mat('#e5e7eb');
  const dashes: THREE.Mesh[] = [];
  if (kind !== 'boat') for (let i = 0; i < 30; i++) for (const lx of [-0.5, 0.5]) { const d = new THREE.Mesh(geo(new THREE.PlaneGeometry(0.12, 1.6)), dash); d.rotation.x = -Math.PI / 2; d.position.set(lx * LANE_W, 0.03, i * 4); scene.add(d); dashes.push(d); }

  const ride = kind === 'road' ? 'bike' : null;
  const mkPerson = (k: 'officer' | 'suspect') => {
    if (ride) { const v = vehicle('bike', k === 'officer' ? 1 : 4, k === 'officer', low, mat, geo); const r = figure(k === 'officer' ? 'officer' : 'suspect', 2, low, mat, geo); r.g.position.y = 0.35; r.legL.rotation.x = -1.2; r.legR.rotation.x = -1.2; v.g.add(r.g); scene.add(v.g); return { root: v.g, fig: null as Figure | null }; }
    if (kind === 'boat') { const g = new THREE.Group(); const hull = new THREE.Mesh(geo(new THREE.BoxGeometry(1.2, 0.5, 3)), mat(k === 'officer' ? '#1e3a8a' : '#78350f')); hull.position.y = 0.2; g.add(hull); const f = figure(k === 'officer' ? 'officer' : 'suspect', 2, low, mat, geo); f.g.position.y = 0.45; g.add(f.g); scene.add(g); return { root: g, fig: f }; }
    const f = figure(k === 'officer' ? 'officer' : 'suspect', 2, low, mat, geo); scene.add(f.g); return { root: f.g, fig: f };
  };
  const me = mkPerson('officer'), him = mkPerson('suspect');
  const obs = new Map<Obstacle, THREE.Object3D>();
  const mkObstacle = (ob: Obstacle) => {
    let g: THREE.Object3D;
    if (ob.kind === 'low') { const c = new THREE.Group(); const box = new THREE.Mesh(geo(new THREE.BoxGeometry(1.6, 0.6, 1)), mat(kind === 'boat' ? '#a16207' : '#15803d')); box.position.y = 0.5; c.add(box); g = c; }
    else if (ob.kind === 'high') { const c = new THREE.Group(); const bar = new THREE.Mesh(geo(new THREE.BoxGeometry(LANE_W, 0.5, 0.2)), mat('#dc2626')); bar.position.y = 1.6; c.add(bar); for (const sx of [-1, 1]) { const p = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 5)), mat('#4b5563')); p.position.set(sx * LANE_W / 2, 0.95, 0); c.add(p); } g = c; }
    else if (ob.kind === 'block') { if (kind === 'boat') { const c = new THREE.Group(); const hull = new THREE.Mesh(geo(new THREE.BoxGeometry(1.6, 0.7, 3.2)), mat('#e5e7eb')); hull.position.y = 0.3; c.add(hull); g = c; } else { g = vehicle('auto', 0, false, low, mat, geo).g; } }
    else { const c = new THREE.Group(); for (let k = 0; k < 2; k++) { const f = figure('person', (ob.z | 0) + k, low, mat, geo); f.g.position.x = (k - 0.5) * 0.7; f.g.rotation.y = Math.PI; c.add(f.g); } g = c; }
    scene.add(g); obs.set(ob, g); return g;
  };
  let last: Chase | null = null;
  const resize = () => { const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  resize();
  const run = (f: Figure | null, t: number, v: number) => { if (!f) return; const a = Math.sin(t * (6 + v)) * 0.9; f.legL.rotation.x = a; f.legR.rotation.x = -a; f.armL.rotation.x = -a * 0.8; f.armR.rotation.x = a * 0.8; };
  return {
    update(c) { last = c; },
    render(dt) {
      const c = last;
      if (c) {
        const z0 = c.me.z;
        me.root.position.set(c.me.x * LANE_W, c.me.jump > 0 ? Math.sin((c.me.jump / 0.65) * Math.PI) * 1.1 : 0, z0);
        me.root.scale.y = c.me.duck > 0 ? 0.6 : 1;
        him.root.position.set(c.him.x * LANE_W, 0, c.him.z);
        run(me.fig, c.t, c.me.v / 3); run(him.fig, c.t + 0.4, c.him.v / 3);
        for (const ob of c.obstacles) {
          const near = ob.z > z0 - 6 && ob.z < z0 + 90;
          let g = obs.get(ob);
          if (near && !g) g = mkObstacle(ob);
          if (g) {
            g.visible = near;
            // people step aside when the officer comes close
            const stepAside = ob.kind === 'people' && ob.z - z0 < 6 ? Math.min(1, (6 - (ob.z - z0)) / 4) * (LANES[ob.lane] >= 0 ? 1 : -1) * 1.6 : 0;
            g.position.set(LANES[ob.lane] * LANE_W + stepAside, 0, ob.z);
            if (!near && ob.z < z0 - 6) { scene.remove(g); obs.delete(ob); }
          }
        }
        const base = Math.floor(z0 / 7) * 7 - 14;
        blocks.forEach((b, i) => { b.position.z = base + Math.floor(i / 2) * 7; });
        dashes.forEach((d, i) => { d.position.z = Math.floor(z0 / 4) * 4 - 8 + Math.floor(i / 2) * 4; });
        const cx = c.me.x * LANE_W * 0.6;
        camera.position.set(cx, ride ? 3.2 : 3.4, z0 - 7);
        camera.lookAt(cx, 1.2, z0 + 12);
      }
      renderer.render(scene, camera);
      void dt;
    },
    resize,
    dispose() { for (const d of disposables) d.dispose(); renderer.dispose(); },
  };
}
