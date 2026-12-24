/**
 * Sanjeevani in 3D (Three.js / WebGL), 2.5D isometric: the district is seen
 * from above at an angle through a camera without perspective, so streets,
 * the settlement and many Khokhle fit on a phone screen. Low-poly and warm:
 * flat colours, soft light. Downloaded only when the game opens. It only
 * DRAWS: every rule is in engine.ts.
 *
 * Khokhle are grey and hollow in plain everyday clothes, never dressed like
 * any real group. A beaten Khokhla sinks and crumbles to grey dust.
 */
import * as THREE from 'three';
import { CLOUD_R, CRUMBLE_T, KHOKHLE, SPECIALS, WEAPONS, seen as seenBy, type Block, type Khokhla, type LevelDef, type Person, type Role, type WeaponId } from './engine';
import { regionTheme } from './theme';
import type { Fx, Renderer, RenderOptions, View } from './view';

const flat = (c: string) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
const box = (w: number, h: number, d: number, c: string) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), flat(c));

interface Figure { g: THREE.Group; body: THREE.Group; armR: THREE.Group; armL: THREE.Group; mats: THREE.Material[]; ring: THREE.Mesh; tool?: THREE.Object3D; tools?: Partial<Record<WeaponId, THREE.Object3D>> }
const ROLE_LOOK: Record<Role, { cloth: string; top: string; head?: string }> = {
  doctor: { cloth: '#334155', top: '#f8fafc', head: '#0f766e' },
  farmer: { cloth: '#78350f', top: '#65a30d', head: '#f5f5f4' },
  engineer: { cloth: '#1e3a8a', top: '#f59e0b', head: '#facc15' },
};
/** A low-poly person: legs, body, head, arms; options for hair or a cap, and what they hold. */
function person(o: { skin: string; legs: string; top: string; cap?: string; hair?: string; low: boolean; scale?: number; lathi?: boolean; hollow?: boolean; mouth?: boolean }): Figure {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const mats: THREE.Material[] = [];
  const m = (c: string) => { const x = flat(c); mats.push(x); return x; };
  const seg = o.low ? 6 : 8;
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.62, seg), m(o.legs)); legs.position.y = 0.31; body.add(legs);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.55, seg), m(o.top)); torso.position.y = 0.88; body.add(torso);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, o.low ? 0 : 1), m(o.skin)); head.position.y = 1.32; body.add(head);
  if (o.hollow) {
    // dark, empty eyes
    for (const sx of [-0.06, 0.06]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), m('#1f2937')); e.position.set(sx, 1.35, 0.14); body.add(e); }
  }
  if (o.mouth) { const mo = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), m('#111827')); mo.position.set(0, 1.26, 0.15); mo.scale.y = 1.6; body.add(mo); }
  if (o.cap) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.1, seg), m(o.cap)); c.position.y = 1.46; body.add(c); }
  if (o.hair) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.18, seg, 6, 0, Math.PI * 2, 0, Math.PI / 2), m(o.hair)); c.position.y = 1.35; body.add(c); }
  const arm = (side: number) => {
    const p = new THREE.Group(); p.position.set(side * 0.27, 1.08, 0);
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.48, 5), m(o.skin)); a.position.y = -0.22; p.add(a);
    body.add(p); return p;
  };
  const armR = arm(1), armL = arm(-1);
  let tool: THREE.Object3D | undefined;
  const tools: Partial<Record<WeaponId, THREE.Object3D>> = {};
  if (o.lathi) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 5), m('#a16207')); stick.position.set(0, -0.45, 0.3); stick.rotation.x = Math.PI / 2.4; armR.add(stick); tool = stick; tools.lathi = stick;
    // the other weapons, shown when picked
    const bat = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 5), m('#7c2d12')); handle.position.y = -0.15; bat.add(handle);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.55, 0.05), m('#fde68a')); blade.position.y = -0.55; bat.add(blade);
    bat.position.set(0, -0.4, 0.05); bat.rotation.x = Math.PI / 3; armR.add(bat); tools.bat = bat;
    const pan = new THREE.Group();
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), m('#374151')); bowl.position.y = -0.5; pan.add(bowl);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.25, 5), m('#1f2937')); grip.position.y = -0.2; pan.add(grip);
    pan.position.set(0, -0.3, 0.1); pan.rotation.x = Math.PI / 3; armR.add(pan); tools.kadhai = pan;
    const sling = new THREE.Group();
    const fork = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 4, 8, Math.PI), m('#92400e')); fork.position.y = -0.55; sling.add(fork);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 5), m('#92400e')); stem.position.y = -0.44; sling.add(stem);
    armR.add(sling); tools.gulel = sling;
    for (const k of Object.keys(tools) as WeaponId[]) tools[k]!.visible = k === 'lathi';
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.58, 20), new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring);
  if (o.scale) g.scale.setScalar(o.scale);
  return { g, body, armR, armL, mats, ring, tool, tools };
}

const SKINS = ['#8d5524', '#a0662c', '#c68642', '#7a4a1f', '#b07040'];
const CLOTHES = ['#b91c1c', '#1d4ed8', '#047857', '#a21caf', '#ca8a04', '#0e7490', '#9a3412'];

export function create3D(canvas: HTMLCanvasElement, level: LevelDef, opts: RenderOptions): Renderer {
  const th = regionTheme(level.region);
  const low = opts.quality === 'low';
  const M = level.map;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : opts.quality === 'medium' ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(th.sky[1]);
  const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 200);
  scene.add(new THREE.HemisphereLight('#fff7e6', th.ground, 1.05 - th.night * 0.6));
  const sun = new THREE.DirectionalLight('#fff1d6', 1.3 - th.night * 0.7); sun.position.set(-8, 14, 6); scene.add(sun);

  // the ground: road, pavements, and a bit of the town beyond the map
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(M.w + 30, M.h + 30), flat(th.ground)); ground.rotation.x = -Math.PI / 2; ground.position.set(M.w / 2, -0.01, M.h / 2); scene.add(ground);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(M.w - 4.5, M.h - 4.4), flat(th.road)); road.rotation.x = -Math.PI / 2; road.position.set(4.5 + (M.w - 4.5) / 2, 0, M.h / 2); scene.add(road);
  for (let x = 6; x < M.w - 1; x += 2.2) { const dash = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.12), new THREE.MeshBasicMaterial({ color: '#f5f0e1' })); dash.rotation.x = -Math.PI / 2; dash.position.set(x, 0.01, M.h / 2); scene.add(dash); }
  // the settlement's yard and chai stall
  const S = M.safe;
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(S.x1 - S.x0 + 0.6, S.z1 - S.z0 + 0.6), flat('#e7d3a7')); yard.rotation.x = -Math.PI / 2; yard.position.set((S.x0 + S.x1) / 2, 0.012, (S.z0 + S.z1) / 2); scene.add(yard);
  const safeGlow = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.1, 32), new THREE.MeshBasicMaterial({ color: '#22c55e', transparent: true, opacity: 0.5, depthWrite: false })); safeGlow.rotation.x = -Math.PI / 2; safeGlow.position.set((S.x0 + S.x1) / 2, 0.02, (S.z0 + S.z1) / 2); safeGlow.scale.set((S.x1 - S.x0) / 2, (S.z1 - S.z0) / 2, 1); scene.add(safeGlow);
  const stall = new THREE.Group();
  const counter = box(1.6, 0.8, 0.8, '#92400e'); counter.position.set(0, 0.4, 0); stall.add(counter);
  const awning = new THREE.Group();
  for (let i = 0; i < 5; i++) { const st = box(0.36, 0.06, 1.2, i % 2 ? '#f8fafc' : '#dc2626'); st.position.set(-0.72 + i * 0.36, 1.7, 0); awning.add(st); }
  awning.rotation.x = 0.15; stall.add(awning);
  for (const sx of [-0.75, 0.75]) { const post = box(0.08, 1.7, 0.08, '#78350f'); post.position.set(sx, 0.85, 0.5); stall.add(post); }
  const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.22, 8), flat('#d4d4d8')); kettle.position.set(0.4, 0.92, 0); stall.add(kettle);
  stall.position.set(S.x0 + 1.1, 0, (S.z0 + S.z1) / 2); stall.rotation.y = Math.PI / 2; scene.add(stall);
  // the gate: two posts and a bamboo bar
  for (const dz of [-2.2, 2.2]) { const p = box(0.2, 1.4, 0.2, '#78350f'); p.position.set(S.x1 + 0.5, 0.7, (S.z0 + S.z1) / 2 + dz); scene.add(p); }

  // houses, shops, carts, crates, autos, trees, walls, water
  const drawBlock = (b: Block, i: number) => {
    const w = b.x1 - b.x0, d = b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    const wall = th.walls[i % th.walls.length], roof = th.roofs[i % th.roofs.length];
    if (b.kind === 'house' || b.kind === 'shop') {
      const hgt = b.kind === 'shop' ? 1.8 : 2.2 + (i % 3) * 0.5;
      const bx = box(w - 0.05, hgt, d - 0.05, wall); bx.position.set(cx, hgt / 2, cz); scene.add(bx);
      const top = box(w + 0.1, 0.18, d + 0.1, roof); top.position.set(cx, hgt + 0.09, cz); scene.add(top);
      // a door and windows on the street side
      const street = cz < M.h / 2 ? b.z1 + 0.01 : b.z0 - 0.01;
      const door = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.9), flat('#5b3a1f')); door.position.set(cx, 0.45, street); if (cz > M.h / 2) door.rotation.y = Math.PI; scene.add(door);
      if (!low) for (const wx of [-w / 3, w / 3]) { const win = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.35), flat('#1f2937')); win.position.set(cx + wx, hgt * 0.7, street); if (cz > M.h / 2) win.rotation.y = Math.PI; scene.add(win); }
      if (b.kind === 'shop') {
        const aw = box(w - 0.2, 0.06, 0.7, roof); aw.position.set(cx, 1.35, cz < M.h / 2 ? b.z1 + 0.3 : b.z0 - 0.3); aw.rotation.x = cz < M.h / 2 ? 0.25 : -0.25; scene.add(aw);
      }
    } else if (b.kind === 'wall') {
      const bx = box(w, 1.1, d, '#d6c3a0'); bx.position.set(cx, 0.55, cz); scene.add(bx);
    } else if (b.kind === 'cart') {
      const top = box(w, 0.15, d, '#a16207'); top.position.set(cx, 0.6, cz); scene.add(top);
      for (const sx of [-w / 2 + 0.1, w / 2 - 0.1]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.08, low ? 8 : 12), flat('#3f2a14')); wh.rotation.x = Math.PI / 2; wh.position.set(cx + sx, 0.3, cz + d / 2); scene.add(wh); }
      const load = box(w * 0.7, 0.3, d * 0.6, CLOTHES[i % CLOTHES.length]); load.position.set(cx, 0.82, cz); scene.add(load);
    } else if (b.kind === 'crates') {
      const n = w > 1.3 ? 2 : 1;
      for (let k = 0; k < n; k++) { const c = box(w / n - 0.08, 0.7, d - 0.08, '#b45309'); c.position.set(b.x0 + (k + 0.5) * (w / n), 0.35, cz); scene.add(c); }
    } else if (b.kind === 'auto') {
      // a parked auto-rickshaw: green body, yellow top
      const base = box(w, 0.6, d * 0.9, '#15803d'); base.position.set(cx, 0.45, cz); scene.add(base);
      const roofA = box(w * 0.8, 0.12, d * 0.9, '#facc15'); roofA.position.set(cx + 0.1, 1.25, cz); scene.add(roofA);
      for (const sx of [-w / 2 + 0.2, w / 2 - 0.2]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.1, 10), flat('#111827')); wh.rotation.x = Math.PI / 2; wh.position.set(cx + sx, 0.18, cz + d * 0.45); scene.add(wh); }
      const post = box(0.06, 0.6, 0.06, '#111827'); post.position.set(cx - w / 2 + 0.25, 0.95, cz); scene.add(post);
    } else if (b.kind === 'tree') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1, 6), flat('#78350f')); trunk.position.set(cx, 0.5, cz); scene.add(trunk);
      const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 0), flat('#3f7d20')); leaves.position.set(cx, 1.45, cz); scene.add(leaves);
    } else if (b.kind === 'water') {
      const wt = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ color: '#3b82f6', transparent: true, opacity: 0.75 })); wt.rotation.x = -Math.PI / 2; wt.position.set(cx, 0.02, cz); scene.add(wt);
    }
  };
  M.blocks.forEach(drawBlock);
  // the town beyond: rows of rooftops past the map's top and bottom
  for (let i = 0; i < (low ? 8 : 16); i++) {
    const x = -4 + i * ((M.w + 8) / (low ? 8 : 16)), hgt = 2 + ((i * 7) % 5) * 0.6;
    for (const z of [-2.2, M.h + 2.2]) { const b = box(2.4, hgt, 2.4, th.walls[i % th.walls.length]); b.position.set(x, hgt / 2, z); scene.add(b); const r = box(2.5, 0.15, 2.5, th.roofs[i % th.roofs.length]); r.position.set(x, hgt + 0.08, z); scene.add(r); }
  }

  // crates to bring back
  const crateMeshes = new Map<number, THREE.Group>();
  const makeCrate = (id: number) => {
    const g = new THREE.Group();
    const c = box(0.6, 0.5, 0.6, '#d97706'); c.position.y = 0.25; g.add(c);
    const band = box(0.62, 0.08, 0.62, '#16a34a'); band.position.y = 0.3; g.add(band);
    scene.add(g); crateMeshes.set(id, g); return g;
  };

  // the team
  const team = level.team.map((role) => { const look = ROLE_LOOK[role]; const f = person({ skin: '#a0662c', legs: look.cloth, top: look.top, cap: look.head, low, lathi: true, scale: 1.05 }); scene.add(f.g); return f; });
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 24), new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.85, depthWrite: false })); marker.rotation.x = -Math.PI / 2; scene.add(marker);

  // people to rescue
  const peopleFigs = new Map<number, Figure>();
  const makePerson = (p: Person) => {
    const f = person({ skin: SKINS[p.id % SKINS.length], legs: CLOTHES[(p.id + 2) % CLOTHES.length], top: CLOTHES[p.id % CLOTHES.length], hair: '#1c1917', low, scale: 0.92 });
    f.mats.forEach((mt) => { mt.transparent = true; });
    scene.add(f.g); peopleFigs.set(p.id, f); return f;
  };
  // Khokhle
  const khFigs = new Map<number, Figure>();
  const makeKhokhla = (k: Khokhla) => {
    // each kind has its own shape; none is dressed like any real group
    const f = person({
      skin: k.kind === 'runner' ? '#8a9a8f' : k.kind === 'bloated' ? '#a3ab92' : k.kind === 'crawler' ? '#7f8a80' : k.kind === 'jal' ? '#7d9a9e' : k.kind === 'raat' ? '#6b7280' : k.kind === 'mahakhokhla' ? '#8b8f86' : '#9aa39b',
      legs: ['#57534e', '#525b66', '#5b5246'][k.id % 3], top: ['#78716c', '#6b7280', '#7c7466'][k.id % 3],
      hollow: true, low, scale: k.kind === 'mahakhokhla' ? 2.2 : k.kind === 'bhaari' ? 1.75 : k.kind === 'runner' ? 0.95 : 1,
      cap: k.kind === 'helmet' ? '#9ca3af' : undefined, mouth: k.kind === 'screamer',
    });
    if (k.kind === 'bloated') f.body.scale.set(1.4, 1, 1.4);
    if (k.kind === 'raat') for (const sx of [-0.06, 0.06]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), new THREE.MeshBasicMaterial({ color: '#facc15' })); e.position.set(sx, 1.35, 0.15); f.body.add(e); }
    f.mats.forEach((mt) => { mt.transparent = true; });
    scene.add(f.g); khFigs.set(k.id, f); return f;
  };
  // effects
  const fxPool: THREE.Mesh[] = [];
  const fxMesh = () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; scene.add(m); return m; };
  const dust = new THREE.Group();
  for (let i = 0; i < (low ? 8 : 16); i++) { const p = new THREE.Mesh(new THREE.TetrahedronGeometry(0.07), new THREE.MeshBasicMaterial({ color: '#a8a29e', transparent: true })); dust.add(p); }
  const sparkle = new THREE.Group();
  for (let i = 0; i < 8; i++) { const p = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), new THREE.MeshBasicMaterial({ color: '#86efac', transparent: true })); sparkle.add(p); }

  // stones, dust clouds, firecrackers and traps
  const pool = (make: () => THREE.Object3D) => { const list: THREE.Object3D[] = []; return { at(i: number) { if (!list[i]) { list[i] = make(); scene.add(list[i]); } list[i].visible = true; return list[i]; }, hideFrom(i: number) { for (; i < list.length; i++) list[i].visible = false; } }; };
  const stones = pool(() => new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0), flat('#78716c')));
  const clouds = pool(() => { const c = new THREE.Mesh(new THREE.CircleGeometry(CLOUD_R, 24), new THREE.MeshBasicMaterial({ color: '#a8a29e', transparent: true, opacity: 0.35, depthWrite: false })); c.rotation.x = -Math.PI / 2; return c; });
  const lures = pool(() => { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.28, 6), flat('#dc2626')); c.position.y = 0.14; g.add(c); const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), new THREE.MeshBasicMaterial({ color: '#fde047' })); sp.position.y = 0.34; g.add(sp); return g; });
  const traps = pool(() => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 4, 10), flat('#a16207')); r.rotation.x = -Math.PI / 2; r.position.y = 0.05; return r; });

  // weather and night
  if (level.weather === 'fog') scene.fog = new THREE.Fog(th.sky[1], 15, 27);
  if (level.weather === 'sand') { scene.fog = new THREE.Fog('#e8c28a', 13, 25); scene.background = new THREE.Color('#e8c28a'); }
  if (level.weather === 'snow') scene.fog = new THREE.Fog('#e2e8f0', 18, 32);
  let lamp: THREE.PointLight | null = null;
  if (level.night) {
    scene.background = new THREE.Color('#0b1220');
    scene.children.forEach((o) => { if ((o as THREE.Light).isLight) (o as THREE.Light).intensity *= 0.32; });
    // the team's lantern
    lamp = new THREE.PointLight('#ffd9a0', 2.4, 10, 1.1); lamp.position.set(M.start.x, 2.2, M.start.z); scene.add(lamp);
  }
  const rain = new THREE.Group();
  if ((level.weather === 'rain' || level.weather === 'snow') && !low) {
    const snow = level.weather === 'snow';
    const mat = new THREE.MeshBasicMaterial({ color: snow ? '#ffffff' : '#cbd5e1', transparent: true, opacity: snow ? 0.9 : 0.55 });
    for (let i = 0; i < 120; i++) { const d = new THREE.Mesh(snow ? new THREE.BoxGeometry(0.07, 0.07, 0.07) : new THREE.BoxGeometry(0.02, 0.4, 0.02), mat); d.position.set(Math.random() * 28 - 14, Math.random() * 10, Math.random() * 28 - 14); rain.add(d); }
    scene.add(rain);
  }
  for (const b of level.puddles ?? []) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(b.x1 - b.x0, b.z1 - b.z0), new THREE.MeshBasicMaterial({ color: '#60a5fa', transparent: true, opacity: 0.45, depthWrite: false }));
    p.rotation.x = -Math.PI / 2; p.position.set((b.x0 + b.x1) / 2, 0.02, (b.z0 + b.z1) / 2); scene.add(p);
  }
  // vehicles: an auto (green and yellow), a tractor (red), a boat (wooden) or a bullock cart
  const vehicleMesh = (kind: string) => {
    const g = new THREE.Group();
    if (kind === 'auto') {
      const body = box(1.3, 0.7, 0.8, '#15803d'); body.position.y = 0.55; g.add(body);
      const roof = box(1.1, 0.12, 0.85, '#facc15'); roof.position.y = 1.15; g.add(roof);
    } else if (kind === 'tractor') {
      const body = box(1.2, 0.6, 0.7, '#b91c1c'); body.position.y = 0.6; g.add(body);
      for (const [x, r] of [[-0.4, 0.45], [0.45, 0.28]] as [number, number][]) for (const z of [-0.42, 0.42]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.16, 10), flat('#1c1917')); w.rotation.x = Math.PI / 2; w.position.set(x, r, z); g.add(w); }
    } else if (kind === 'boat') {
      const hull = box(1.7, 0.35, 0.7, '#92400e'); hull.position.y = 0.2; g.add(hull);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 5), flat('#78350f')); mast.position.y = 0.9; g.add(mast);
    } else {
      const bed = box(1.4, 0.15, 0.8, '#a16207'); bed.position.y = 0.55; g.add(bed);
      for (const z of [-0.45, 0.45]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.05, 5, 12), flat('#78350f')); w.position.set(0, 0.4, z); g.add(w); }
    }
    scene.add(g); return g;
  };
  const vehicles = (level.vehicles ?? []).map((v) => { const g = vehicleMesh(v.kind); g.position.set(v.x, 0, v.z); return g; });

  // Deccan Nagar: a local train passes now and then beyond the far edge of the street
  const train = new THREE.Group();
  if (level.region === 1 && !low) {
    for (let i = 0; i < 4; i++) { const c = box(3, 1.2, 1.1, i % 2 ? '#7c2d12' : '#9a3412'); c.position.set(i * 3.2, 0.7, 0); train.add(c); const w = box(2.6, 0.3, 1.12, '#fde68a'); w.position.set(i * 3.2, 0.95, 0); train.add(w); }
    train.position.set(-30, 0, -3.2); scene.add(train);
  }

  let zoom = 1;
  const resize = () => {
    const w = opts.size?.w ?? (canvas.clientWidth || 1), h = opts.size?.h ?? (canvas.clientHeight || 1);
    renderer.setSize(w, h, false);
    // about 15 units across on a phone held upright, more on a wide screen
    const across = w / h < 0.8 ? 13 : Math.min(26, 13 * (w / h));
    zoom = across / 2;
    camera.left = -zoom; camera.right = zoom; camera.top = zoom * (h / w); camera.bottom = -zoom * (h / w);
    camera.updateProjectionMatrix();
  };
  resize();
  const camAt = new THREE.Vector3(M.start.x, 0, M.start.z);
  const animate = (f: Figure, moving: boolean, t: number) => {
    const sw = moving ? Math.sin(t * 9) * 0.5 : 0;
    f.armL.rotation.x = sw; f.body.position.y = moving ? Math.abs(Math.sin(t * 9)) * 0.05 : 0;
  };

  return {
    render(v: View) {
      const s = v.s, h = s.team[s.active], W = WEAPONS[h.weapon];
      // camera: high up and to the front, looking down at an angle; follows the leader gently, staying on the map
      const tx = Math.max(zoom * 0.6, Math.min(M.w - zoom * 0.6, h.x)), tz = Math.max(2, Math.min(M.h - 2, h.z));
      camAt.lerp(new THREE.Vector3(tx, 0, tz), 0.1);
      camera.position.set(camAt.x + 9, 13, camAt.z + 11); camera.lookAt(camAt.x, 0, camAt.z);
      // the team
      s.team.forEach((sv, i) => {
        const f = team[i]; if (!f) return;
        f.g.position.set(sv.x, 0, sv.z);
        f.g.rotation.y = -sv.face + Math.PI / 2;
        const Wv = WEAPONS[sv.weapon];
        if (f.tools) for (const k of Object.keys(f.tools) as WeaponId[]) f.tools[k]!.visible = k === sv.weapon;
        const swing = sv.swing >= 0 ? Math.min(1, sv.swing / Wv.swing) : -1;
        f.armR.rotation.x = swing < 0 ? -0.3 : swing < 0.3 ? -0.3 - (swing / 0.3) * 1.8 : -2.1 + ((swing - 0.3) / 0.7) * 3.0;
        f.armR.rotation.z = sv.big && swing >= 0 ? -0.8 : 0;
        // a survivor who is down lies on the ground until the doctor's first aid gets them up
        f.body.rotation.x = sv.hp <= 0 ? -1.45 : sv.dodge > 0 ? 0.7 : 0;
        f.body.position.y = sv.hp <= 0 ? 0.25 : f.body.position.y;
        f.g.visible = sv.hp <= 0 ? true : sv.invuln > 0 ? Math.floor(v.t * 14) % 2 === 0 : true;
        if (sv.hp > 0 && sv.swing < 0 && sv.dodge === 0) animate(f, true, v.t + i);
      });
      marker.position.set(h.x, 0.03, h.z);
      if (lamp) lamp.position.set(h.x, 2.2, h.z);
      if (train.parent) train.position.x = -30 + ((v.t * 6) % (M.w + 80));
      if (rain.parent) rain.children.forEach((d) => { d.position.y -= level.weather === 'snow' ? 0.06 : 0.35; if (d.position.y < 0) d.position.set(camAt.x + Math.random() * 28 - 14, 10, camAt.z + Math.random() * 28 - 14); });
      if (s.ride > 0 && vehicles[s.rideOn]) { const g = vehicles[s.rideOn]; g.position.set(h.x, 0, h.z); g.rotation.y = -h.face; }
      // people
      for (const p of s.people) {
        const f = peopleFigs.get(p.id) ?? makePerson(p);
        f.g.position.set(p.x, 0, p.z);
        if (p.state === 'waiting') {
          // waving for help (shaking after a fright)
          f.armR.rotation.z = p.scared > 0 ? Math.sin(v.t * 30) * 0.2 : -2.6 + Math.sin(v.t * 6 + p.id) * 0.4;
          f.g.rotation.y = Math.sin(v.t * 0.7 + p.id) * 0.4;
          f.mats.forEach((mt) => { mt.opacity = 1; });
        } else if (p.state === 'following') {
          f.armR.rotation.z = 0; animate(f, true, v.t + p.id);
          f.g.rotation.y = -Math.atan2(h.z - p.z, h.x - p.x) + Math.PI / 2;
        } else {
          // safe: walks into the yard and fades
          f.mats.forEach((mt) => { mt.opacity = Math.max(0, (mt.opacity ?? 1) - 0.02); });
        }
      }
      // crates
      for (const c of s.crates) {
        const g = crateMeshes.get(c.id) ?? makeCrate(c.id);
        g.visible = !c.taken;
        g.position.set(c.x, 0.05 + Math.sin(v.t * 2 + c.id) * 0.05, c.z);
        g.rotation.y = v.t * 0.6;
      }
      // Khokhle
      const seen = new Set<number>();
      for (const k of s.khokhle) {
        seen.add(k.id);
        const shown = seenBy(s, k);
        const f = khFigs.get(k.id) ?? makeKhokhla(k);
        const def = KHOKHLE[k.kind];
        f.g.position.set(k.x, 0, k.z);
        f.g.rotation.y = -k.face + Math.PI / 2;
        // arms forward, body bent: the hollow ones' shuffle
        f.armR.rotation.x = k.state === 'windup' ? -1.6 - 0.8 * Math.min(1, k.t / def.windup) : k.state === 'strike' ? -0.6 : -1.4 + Math.sin(v.t * 3 + k.id) * 0.15;
        f.armL.rotation.x = -1.4 + Math.cos(v.t * 3 + k.id) * 0.15;
        const ringMat = f.ring.material as THREE.MeshBasicMaterial;
        ringMat.opacity = k.state === 'windup' ? 0.3 + 0.55 * (k.t / def.windup) : 0;
        if (k.state === 'crumble' && k.restored) {
          // the mist: the hollow one stands up straight, warms to living colour and walks off to safety
          const c = Math.min(1, k.t / CRUMBLE_T);
          f.body.scale.set(1, 1, 1); f.body.rotation.x = 0;
          f.mats.forEach((mt) => { (mt as THREE.MeshLambertMaterial).color?.lerp(new THREE.Color('#c68642'), 0.08); mt.opacity = 1 - c * 0.9; });
          f.g.position.x -= c * 0.8;
        } else if (k.state === 'crumble') {
          const c = Math.min(1, k.t / CRUMBLE_T);
          f.body.scale.set(1 - c * 0.3, Math.max(0.05, 1 - c), 1 - c * 0.3);
          f.mats.forEach((mt) => { mt.opacity = 1 - c; });
        } else {
          const wide = k.kind === 'bloated' ? 1.4 : 1;
          f.body.scale.set(wide, 1, wide);
          // a crawler goes on all fours, low in the grass, faint until it is close
          f.body.rotation.x = k.kind === 'crawler' ? 1.25 : k.state === 'stun' ? -0.3 : 0.25;
          f.body.position.y = (k.kind === 'crawler' ? -0.35 : 0) + Math.abs(Math.sin(v.t * (k.kind === 'runner' ? 8 : 4) + k.id)) * 0.04;
          f.mats.forEach((mt) => { mt.opacity = shown ? 1 : 0.12; });
        }
      }
      for (const [id, f] of khFigs) if (!seen.has(id)) { scene.remove(f.g); khFigs.delete(id); }
      s.shots.forEach((sh, i) => stones.at(i).position.set(sh.x, 0.9, sh.z)); stones.hideFrom(s.shots.length);
      s.clouds.forEach((c, i) => { const o = clouds.at(i) as THREE.Mesh; o.position.set(c.x, 0.06, c.z); (o.material as THREE.MeshBasicMaterial).opacity = Math.min(0.4, c.t * 0.2); }); clouds.hideFrom(s.clouds.length);
      s.lures.forEach((lu, i) => { const o = lures.at(i); o.position.set(lu.x, 0, lu.z); o.children[1].visible = Math.floor(v.t * 12) % 2 === 0; }); lures.hideFrom(s.lures.length);
      s.traps.forEach((tr, i) => traps.at(i).position.set(tr.x, 0.05, tr.z)); traps.hideFrom(s.traps.length);
      // effects
      let k = 0;
      for (const e of v.fx) {
        const age = v.t - e.at;
        if (e.kind === 'smash' || e.kind === 'spin' || e.kind === 'heal' || e.kind === 'flare' || e.kind === 'scream' || e.kind === 'pop' || e.kind === 'snare' || e.kind === 'block') {
          const life = e.kind === 'smash' || e.kind === 'block' ? 0.35 : e.kind === 'scream' ? 1 : 0.7;
          if (age > life) continue;
          const m = fxPool[k] ?? (fxPool[k] = fxMesh()); k++;
          const full = e.kind === 'smash' ? W.big.reach : e.kind === 'scream' ? 4 : e.kind === 'pop' ? 1.9 : e.kind === 'snare' || e.kind === 'block' ? 0.7 : SPECIALS[e.kind === 'heal' ? 'doctor' : e.kind === 'spin' ? 'farmer' : 'engineer'].r;
          m.position.set(e.x, 0.04, e.z); m.scale.setScalar(full * (0.3 + 0.7 * (age / life)));
          const mat = m.material as THREE.MeshBasicMaterial;
          mat.opacity = 0.85 * (1 - age / life);
          mat.color.set(e.kind === 'heal' ? '#4ade80' : e.kind === 'flare' ? '#fef9c3' : e.kind === 'scream' ? '#c4b5fd' : e.kind === 'pop' ? '#f97316' : e.kind === 'block' ? '#e5e7eb' : '#fbbf24');
        }
      }
      for (; k < fxPool.length; k++) (fxPool[k].material as THREE.MeshBasicMaterial).opacity = 0;
      const lastCrumble = [...v.fx].reverse().find((e) => e.kind === 'crumble' && v.t - e.at < 1.2);
      if (lastCrumble && !opts.light) {
        if (!dust.parent) scene.add(dust);
        const age = v.t - lastCrumble.at;
        dust.children.forEach((p, i) => { p.position.set(lastCrumble.x + Math.cos(i * 0.9) * (0.2 + age * 0.6), 0.2 + Math.max(0, 0.9 - age) * (0.4 + (i % 3) * 0.3), lastCrumble.z + Math.sin(i * 0.9) * (0.2 + age * 0.6)); ((p as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - age / 1.2); });
      } else if (dust.parent) scene.remove(dust);
      const lastSafe = [...v.fx].reverse().find((e) => (e.kind === 'safe' || e.kind === 'crate' || e.kind === 'join') && v.t - e.at < 1);
      if (lastSafe && !opts.light) {
        if (!sparkle.parent) scene.add(sparkle);
        const age = v.t - lastSafe.at;
        sparkle.children.forEach((p, i) => { p.position.set(lastSafe.x + Math.cos(i * 0.8) * 0.4, 0.4 + age * 1.6 + (i % 2) * 0.2, lastSafe.z + Math.sin(i * 0.8) * 0.4); ((p as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - age); });
      } else if (sparkle.parent) scene.remove(sparkle);
      (safeGlow.material as THREE.MeshBasicMaterial).opacity = 0.35 + Math.sin(v.t * 3) * 0.15;
      renderer.render(scene, camera);
    },
    resize,
    dispose() {
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else if (mat) mat.dispose();
      });
      renderer.dispose();
    },
  };
}
