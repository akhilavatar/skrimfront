/**
 * Shaadi Plate Stack in 3D (Three.js / WebGL): the buffet line and the hall,
 * seen from the side and a little above. Downloaded only when the game opens.
 * It only DRAWS: every rule is in sim.ts.
 *
 * Along the buffet and the walk is x (cm), up is y (cm); one world unit is
 * 20 cm so the food is big on a phone.
 *
 * Round 2: every dish squashes when it lands and when something lands on it,
 * the tower bends as it leans, papad cracks flat and spilt food tumbles and
 * bounces on the floor (lib/soft, shared with Local Train Rush).
 */
import * as THREE from 'three';
import { dishOf, PLATES, type Dish } from './dishes';
import { DT, FALL, FPS, dishX, type PlateDef, type PlateState } from './sim';
import { weddingLook } from './weddings';
import { bend, Jiggle } from '../soft/spring';

const U = 0.05;
const PLATE_Y = 100;
const BELT_Y = 122;
const lambert = (c: string) => new THREE.MeshLambertMaterial({ color: c });

export interface RenderOptions { quality: 'low' | 'medium' | 'high'; size?: { w: number; h: number }; outfit?: { top: string; bottom: string; extra?: string } }
export interface Renderer { render(st: PlateState, t: number): void; resize(): void; dispose(): void }

/** The shape of a dish, its bottom at y = 0, in world units. */
export function dishMesh(d: Dish, seg = 14): THREE.Object3D {
  const g = new THREE.Group();
  const w = d.w * U, h = d.h * U;
  const m = lambert(d.c[0]), m2 = lambert(d.c[1]);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number) => { const x = new THREE.Mesh(geo, mat); x.position.y = y; g.add(x); return x; };
  switch (d.shape) {
    case 'mound': { const s = add(new THREE.SphereGeometry(w / 2, seg, 8, 0, Math.PI * 2, 0, Math.PI / 2), m, 0); s.scale.y = h / (w / 2); break; }
    case 'bowl': add(new THREE.CylinderGeometry(w / 2, w * 0.36, h, seg), m2, h / 2); add(new THREE.CylinderGeometry(w * 0.44, w * 0.44, h * 0.1, seg), m, h * 0.95); break;
    case 'disc': add(new THREE.CylinderGeometry(w / 2, w / 2, h, seg), m, h / 2); break;
    case 'ball': add(new THREE.SphereGeometry(Math.min(w, h) / 2, seg, 10), m, h / 2); break;
    case 'triangle': { const c = add(new THREE.ConeGeometry(w / 2, h, 3), m, h / 2); c.rotation.y = Math.PI / 6; break; }
    case 'long': { const c = add(new THREE.CapsuleGeometry(h / 2, Math.max(0.01, w - h), 4, seg), m, h / 2); c.rotation.z = Math.PI / 2; break; }
    case 'cube': add(new THREE.BoxGeometry(w, h, w * 0.8), m, h / 2); break;
    case 'coil': { const t = add(new THREE.TorusGeometry(w * 0.32, h * 0.35, 6, seg), m, h / 2); t.rotation.x = Math.PI / 2; add(new THREE.TorusGeometry(w * 0.16, h * 0.3, 6, seg), m2, h / 2).rotation.x = Math.PI / 2; break; }
  }
  return g;
}

function person(shirt: string, skin: string, h = 165, bottom = '#1f2937', extra?: string): THREE.Group {
  const g = new THREE.Group(), s = h * U / 165;
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.5 * s, 0.6 * s, 4 * s, 8), lambert(bottom));
  legs.position.y = 2 * s; g.add(legs);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1 * s, 0.9 * s, 3.2 * s, 10), lambert(shirt));
  body.position.y = 5.6 * s; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.8 * s, 14, 10), lambert(skin));
  head.position.y = 8 * s; g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.84 * s, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), lambert('#111827'));
  hair.position.y = 8.1 * s; g.add(hair);
  if (extra) {
    // a dupatta, stole or border across the shoulder
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.35 * s, 3.6 * s, 2.1 * s), lambert(extra));
    sash.position.set(0, 5.7 * s, 0); sash.rotation.x = 0.5; g.add(sash);
  }
  return g;
}

export function create3D(canvas: HTMLCanvasElement, p: PlateDef, opts: RenderOptions): Renderer {
  const look = weddingLook(p.wedding);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: opts.quality !== 'low', alpha: false, preserveDrawingBuffer: !!opts.size });
  renderer.setPixelRatio(Math.min(opts.quality === 'high' ? 2 : 1.25, window.devicePixelRatio || 1));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(look.wall);
  scene.add(new THREE.HemisphereLight('#ffffff', '#a8a29e', 1.1));
  const sun = new THREE.DirectionalLight('#fff7ed', 1.1); sun.position.set(-5, 20, 12); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);

  // the hall floor, the back wall's lights, the buffet table and your dining table
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 80), lambert(look.floor));
  floor.rotation.x = -Math.PI / 2; floor.position.set(40, 0, 0); scene.add(floor);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(400, 60), lambert(look.wall));
  back.position.set(40, 30, -14); scene.add(back);
  const seg = opts.quality === 'low' ? 8 : 14;
  for (let x = -40; x < 150; x += opts.quality === 'low' ? 8 : 4) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.25, 6, 4), new THREE.MeshBasicMaterial({ color: x % 8 ? look.lights : '#ffffff' }));
    bulb.position.set(x, 16 + Math.sin(x * 0.7) * 0.6, -13); scene.add(bulb);
  }
  const buffetLen = 520 * U;
  const buffet = new THREE.Mesh(new THREE.BoxGeometry(buffetLen, 90 * U, 60 * U), lambert(look.cloth));
  buffet.position.set(-buffetLen / 2 + 40 * U, 45 * U, -45 * U); scene.add(buffet);
  const tableX = p.walk.length * U + 60 * U;
  const dining = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(70 * U, 70 * U, 4 * U, 24), lambert('#fafaf9'));
  top.position.y = 76 * U; dining.add(top);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(6 * U, 10 * U, 74 * U, 10), lambert('#78716c'));
  leg.position.y = 37 * U; dining.add(leg);
  dining.position.set(tableX, 0, -30 * U); scene.add(dining);

  // you, the plate and the tower
  const you = person(opts.outfit?.top ?? '#2563eb', '#c68642', 170, opts.outfit?.bottom ?? '#1f2937', opts.outfit?.extra);
  scene.add(you);
  const plate = PLATES[p.plate];
  const plateMesh = new THREE.Mesh(new THREE.CylinderGeometry(plate.w / 2 * U, plate.w / 2.4 * U, (1 + plate.rim) * U, 24), lambert(plate.c));
  const tower = new THREE.Group();
  tower.add(plateMesh);
  scene.add(tower);

  // a mesh for every dish of the plate (by dish number)
  const meshes = p.dishes.map((d) => { const m = dishMesh(dishOf(d.kind), seg); scene.add(m); return m; });
  // soft food: rice and raita are softer than a samosa
  const jig = p.dishes.map((d) => { const dd = dishOf(d.kind); return new Jiggle(dd.shape === 'mound' || dd.shape === 'bowl' ? 1.3 : dd.shape === 'ball' ? 1.1 : 0.8); });
  let seen = 0, lastT = 0;
  const trays = p.dishes.map(() => { const t = new THREE.Mesh(new THREE.BoxGeometry(22 * U, 1.5 * U, 18 * U), lambert('#d4d4d8')); scene.add(t); return t; });

  // the people who bump you on the walk
  const bumpers = p.walk.bumps.map((b, i) => {
    if (b.who === 'step') {
      // the mandapam's step: a low, decorated platform edge you walk over
      const g = new THREE.Group();
      const st = new THREE.Mesh(new THREE.BoxGeometry(30 * U, 12 * U, 160 * U), lambert('#f59e0b'));
      st.position.y = 6 * U; g.add(st); scene.add(g); return g;
    }
    const h = b.who === 'kid' ? 110 : 165;
    const shirt = ['#db2777', '#16a34a', '#f59e0b', '#7c3aed', '#0891b2'][i % 5];
    const g = person(shirt, '#d4a373', h); scene.add(g); return g;
  });

  let w = 0, h = 0;
  const resize = () => {
    const nw = opts.size?.w ?? canvas.clientWidth, nh = opts.size?.h ?? canvas.clientHeight;
    if (!nw || !nh || (nw === w && nh === h)) return;
    w = nw; h = nh;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  resize();

  const camX = { v: 0 };
  return {
    render(st: PlateState, t: number) {
      resize();
      const dt = Math.min(0.05, Math.max(0, t - lastT)); lastT = t;
      // what happened since the last picture: kick the springs
      for (; seen < st.log.length; seen++) {
        const e = st.log[seen];
        if (e.dish === undefined) { if (e.what === 'bump') st.stack.forEach((it, k) => jig[it.dish].hit(0.25 + k * 0.05, Math.sign(st.leanV) || 1)); continue; }
        if (e.what === 'land') {
          const d = dishOf(p.dishes[e.dish].kind);
          jig[e.dish].hit(0.5 + d.mass * 0.3);
          st.stack.forEach((it) => { if (it.dish !== e.dish) jig[it.dish].hit(0.15 * d.mass); });
        } else if (e.what === 'crack') jig[e.dish].hit(0.9);
      }
      jig.forEach((j) => j.step(dt));
      const sx = st.s * U;
      const walking = st.phase === 'walk' || st.phase === 'done';
      const bob = walking && !st.done ? Math.sin(t * 9) * 0.12 : 0;
      you.position.set(sx, bob, 14 * U);
      you.rotation.y = walking ? -Math.PI / 2 : 0;
      tower.position.set(sx, PLATE_Y * U + bob, 0);
      tower.rotation.z = -st.lean;
      // the camera follows you; a little closer while you pick food
      camX.v += (sx + (walking ? 60 * U : 0) - camX.v) * 0.08;
      const dist = walking ? 34 : 24;
      camera.position.set(camX.v, PLATE_Y * U + 10, dist);
      camera.lookAt(camX.v, PLATE_Y * U + 1.5, 0);

      // the tower: each dish on the one below, leaning together
      let y = (1 + plate.rim) * U / 2;
      const onPlate = new Set<number>();
      const total = st.stack.reduce((a, it) => a + it.h, 0) * U || 1;
      for (const it of st.stack) {
        const m = meshes[it.dish];
        if (m.parent !== tower) tower.add(m);
        const j = jig[it.dish];
        const [sxs, sys] = j.scale();
        const full = dishOf(it.kind).h;
        // the tower bends like a reed; each dish squashes on its own
        m.position.set(it.o * U + bend(y / total, -st.lean, total, 0.4), y, 0);
        m.rotation.set(0, 0, j.lean() * 0.4 - st.lean * 0.3 * (y / total));
        m.scale.set(sxs, sys * (it.h / full), sxs);
        y += it.h * U * sys;
        onPlate.add(it.dish);
      }
      p.dishes.forEach((d, i) => {
        const ds = st.dishes[i], m = meshes[i], tray = trays[i];
        tray.visible = ds.s === 'belt';
        if (onPlate.has(i)) return;
        if (m.parent !== scene) scene.add(m);
        m.visible = true;
        if (ds.s === 'belt' || ds.s === 'missed') {
          const x = dishX(p, i, st.f) * U;
          m.position.set(x, BELT_Y * U, -8 * U);
          tray.position.set(x, BELT_Y * U - 1 * U, -8 * U);
          m.visible = ds.s === 'belt' || x < 400 * U;
        } else if (ds.s === 'falling') {
          const k = 1 - Math.max(0, (ds.land - st.f) / (FALL * FPS));
          const topY = PLATE_Y * U + y;
          m.position.set(sx + ds.o * U, BELT_Y * U + (topY - BELT_Y * U) * k * k, -8 * U * (1 - k));
        } else if (ds.s === 'spilt') {
          // falls, hits the floor, bounces twice and settles (squashing as it lands)
          const age = (st.f - ds.f) * DT;
          const h0 = (PLATE_Y + 10) * U, g = 60;
          const tHit = Math.sqrt(2 * h0 / g);
          let hy: number;
          if (age < tHit) hy = h0 - 0.5 * g * age * age;
          else {
            const a2 = age - tHit, v = g * tHit * 0.35, t2 = 2 * v / g;
            hy = a2 < t2 ? v * a2 - 0.5 * g * a2 * a2 : 0;
            if (a2 < 0.02) jig[i].hit(0.8);
          }
          const side = Math.sign(ds.o || 1);
          m.position.set(sx + ds.o * U + side * Math.min(age, 1.2) * 3, Math.max(0, hy), 2 * U);
          m.rotation.z = Math.min(age, 1) * 2.4 * side;
          const [a, b] = jig[i].scale(); m.scale.set(a, b, a);
        }
      });
      bumpers.forEach((g, i) => {
        const b = p.walk.bumps[i];
        if (b.who === 'step') { g.position.set(b.at * U, 0, 0); return; }
        const dz = (b.at - st.s) * 0.04;
        g.position.set(b.at * U, 0, Math.max(-20, Math.min(20, dz)) * U * 8);
        g.rotation.y = Math.sign(b.push) * Math.PI / 2;
      });
      renderer.render(scene, camera);
    },
    resize,
    dispose() {
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
      });
      renderer.dispose();
    },
  };
}
