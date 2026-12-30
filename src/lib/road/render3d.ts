/**
 * The shared road engine in 3D (Three.js / WebGL): the road winding over
 * hills with its centre line, edge lines, guard stones on the outside of
 * bends and a rock wall on the inside of blind ones, trees, far hills, the
 * rider (helmet always on), vehicles coming the other way, slow vehicles
 * ahead, animals, potholes, puddles and ice, rain, mist, snow and night;
 * dust (or spray, or snow) kicked up behind the wheels; and at the end of a
 * good ride, the camera rises to show the view from the top.
 * Downloaded only when a game opens. It only DRAWS: every rule is in sim.ts.
 *
 * Since the look round it uses the shared look kit (lib/look3d): filmic tone
 * mapping, a key light with soft shadows, textured asphalt and walls, glowing
 * signals (green, amber, red) and a glow pass on Best. Auto Wala's streets
 * take their colours, landmark, sea, hills or river and the area's name
 * board from the real place the shift is in (lib/auto/places.ts).
 */
import * as THREE from 'three';
import { setupRenderer, type Tier } from '../look3d/base';
import { addLights, shadowsOn, type TimeOfDay } from '../look3d/light';
import { paint, surfaceMaterial } from '../look3d/textures';
import { glowMaterial, skyEnvironment } from '../look3d/fx';
import { createGlow, type Glow } from '../look3d/post';
import { HW, EDGE, pathPoints, placeAt, type PathPoint } from './track';
import { aheadAt, aheadGone, crossingOn, FPS, isAmber, isRed, oncomingAt, trackOf, type RoadLevel, type RoadState } from './sim';

export interface RoadLook {
  sky: string; ground: string; hill: string; tree: string; scenery: string;
  /** Auto Wala's real place: wall colours, a landmark shape, sea, hills or a river, and the names for the area's board */
  palette?: string[];
  landmark?: 'gopuram' | 'clock' | 'gate' | 'dome' | 'church' | 'pagoda' | 'tower' | 'lighthouse' | 'minar' | 'statue';
  sea?: boolean; hills?: boolean; river?: boolean;
  names?: { area: string; city: string; state: string };
  time?: TimeOfDay;
}
export interface Gear { bike: string; helmet: string; jacket: string; stripe?: string; style?: 'commuter' | 'trail' | 'cruiser' | 'sport' | 'tourer'; hood?: string; seat?: string; toy?: string }
export interface RenderOptions { quality: 'low' | 'medium' | 'high'; size?: { w: number; h: number }; look: RoadLook; gear?: Gear; player?: 'bike' | 'auto' | 'car' }
export interface Renderer { render(st: RoadState, t: number): void; resize(): void; dispose(): void }

const STEP = 2;

export function create3D(canvas: HTMLCanvasElement, l: RoadLevel, opts: RenderOptions): Renderer {
  const low = opts.quality === 'low';
  const look = opts.look;
  const gear = opts.gear ?? { bike: '#dc2626', helmet: '#f8fafc', jacket: '#1d4ed8' };
  const tier: Tier = opts.quality;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, preserveDrawingBuffer: !!opts.size });
  setupRenderer(renderer, { tier });
  const scene = new THREE.Scene();
  const time: TimeOfDay = l.night ? 'night' : l.wet || l.mist ? 'monsoon' : l.snow ? 'noon' : look.time ?? 'afternoon';
  const sun = addLights(scene, time, tier, 26);
  renderer.toneMappingExposure = sun.preset.exposure;
  const sky = l.night ? '#0b1026' : l.mist ? '#cbd5e1' : l.wet ? '#94a3b8' : look.sky;
  scene.background = new THREE.Color(sky);
  scene.fog = new THREE.Fog(sky, l.night ? 25 : l.mist ? 30 : 80, l.night ? 160 : l.mist ? 150 : 420);
  const env = skyEnvironment(renderer, tier, sky, sky, look.ground);
  if (env) scene.environment = env;
  const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 900);
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };
  const mats = new Map<string, THREE.Material>();
  const mat = (c: string) => { let m = mats.get(c); if (!m) { m = keep(paint(c, tier, { roughness: 0.8 })); mats.set(c, m); } return m; };
  const box = (w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(keep(new THREE.BoxGeometry(w, h, d)), mat(c)); m.position.set(x, y, z); return m; };
  const wheel = (x: number, z: number, rr: number) => { const w = new THREE.Mesh(keep(new THREE.CylinderGeometry(rr, rr, 0.22, low ? 8 : 12)), mat('#111827')); w.rotation.z = Math.PI / 2; w.position.set(x, rr, z); return w; };

  const track = trackOf(l);
  const pts: PathPoint[] = pathPoints(track, STEP, 260);
  const at = (s: number, d: number) => placeAt(pts, STEP, s, d);

  // ground under everything, following the road's height loosely
  const groundKind = look.scenery.startsWith('city') ? 'concrete' : l.snow || look.scenery === 'pass' ? 'snow' : look.scenery === 'desert' ? 'sand' : 'grass';
  const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(4000, 4000)), keep(surfaceMaterial(groundKind, tier, { repeat: [500, 500], tint: look.ground })));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.4; ground.receiveShadow = true; scene.add(ground);

  // the road: one strip, with its shoulders, centre dashes and edge lines
  // (the triangles face up: the first version faced down, so the road itself never showed)
  const strip = (w0: number, w1: number, y: number, color: string | THREE.Material, every = 1, on = 1) => {
    const pos: number[] = [], idx: number[] = [], uv: number[] = [];
    let n = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      if (i % every >= on) continue;
      const a = pts[i], b = pts[i + 1];
      for (const [p, v] of [[a, i * STEP], [b, (i + 1) * STEP]] as const) for (const w of [w0, w1]) { pos.push(p.x + Math.cos(p.h) * w, p.y + y, p.z + Math.sin(p.h) * w); uv.push(w === w0 ? 0 : 1, v / 6); }
      idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); n += 4;
    }
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, typeof color === 'string' ? mat(color) : color); m.receiveShadow = true; scene.add(m); return m;
  };
  strip(-EDGE - 2, EDGE + 2, -0.02, keep(surfaceMaterial(l.snow ? 'snow' : look.scenery.startsWith('city') ? 'tiles' : 'soil', tier, { repeat: [2, 1], tint: l.snow ? '#ffffff' : '#d6d3d1' })));
  strip(-HW, HW, 0, keep(surfaceMaterial('asphalt', tier, { repeat: [1.5, 1], tint: l.wet ? '#9ca3af' : l.snow ? '#cbd5e1' : '#ffffff', roughness: l.wet ? 0.25 : 0.9 })));
  strip(-0.08, 0.08, 0.01, '#fde047', 3, 1);
  strip(-HW + 0.1, -HW + 0.25, 0.01, '#f8fafc');
  strip(HW - 0.25, HW - 0.1, 0.01, '#f8fafc');

  // the finish arch
  {
    const [x, y, z, h] = at(track.length, 0);
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = -h; scene.add(g);
    for (const sx of [-HW - 0.6, HW + 0.6]) { const p = new THREE.Mesh(keep(new THREE.BoxGeometry(0.4, 5, 0.4)), mat('#f97316')); p.position.set(sx, 2.5, 0); g.add(p); }
    const top = new THREE.Mesh(keep(new THREE.BoxGeometry(2 * HW + 1.6, 0.8, 0.3)), mat('#fb923c')); top.position.y = 5; g.add(top);
    const flags = new THREE.Mesh(keep(new THREE.BoxGeometry(2 * HW, 0.05, 0.6)), mat('#f8fafc')); flags.position.y = 0.02; g.add(flags);
  }

  // guard stones on the outside of every bend, a rock wall inside blind ones, signs before tight bends
  const stoneGeo = keep(new THREE.BoxGeometry(0.35, 0.55, 0.35));
  const stones: THREE.Matrix4[] = [], stripes: THREE.Matrix4[] = [];
  const m4 = (x: number, y: number, z: number, h: number, sy = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -h, 0)), new THREE.Vector3(1, sy, 1));
  for (let i = 0; i < track.segs.length; i++) {
    const sg = track.segs[i], s0 = track.starts[i];
    if (sg.k === 0) continue;
    const out = sg.k > 0 ? -1 : 1;
    for (let s = s0; s < s0 + sg.len; s += 4) { const [x, y, z, h] = at(s, out * (EDGE + 0.3)); (Math.floor(s / 4) % 2 ? stones : stripes).push(m4(x, y + 0.27, z, h)); }
    if (sg.blind) {
      const [x, y, z, h] = at(s0 + sg.len / 2, -out * (EDGE + 6));
      const rock = new THREE.Mesh(keep(new THREE.DodecahedronGeometry(Math.min(14, sg.len / 3 + 4), 0)), mat(look.hill));
      rock.position.set(x, y + 3, z); rock.rotation.y = -h; rock.scale.set(1, 1.3, 1); scene.add(rock);
    }
    if (Math.abs(sg.k) > 1 / 60) {
      const [x, y, z, h] = at(Math.max(0, s0 - 40), -(EDGE + 0.6));
      const sign = new THREE.Group(); sign.position.set(x, y, z); sign.rotation.y = -h; scene.add(sign);
      const pole = new THREE.Mesh(keep(new THREE.BoxGeometry(0.08, 1.6, 0.08)), mat('#e5e7eb')); pole.position.y = 0.8; sign.add(pole);
      const tri = new THREE.Mesh(keep(new THREE.ConeGeometry(0.45, 0.1, 3)), mat(sg.blind ? '#dc2626' : '#f59e0b')); tri.rotation.x = Math.PI / 2; tri.position.y = 1.8; sign.add(tri);
    }
  }
  const inst = (geo: THREE.BufferGeometry, color: string, list: THREE.Matrix4[]) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geo, mat(color), list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m)); scene.add(im);
  };
  inst(stoneGeo, '#f8fafc', stones); inst(stoneGeo, '#ef4444', stripes);

  // trees, tea bushes, cacti or snowy pines either side, and hills far away
  const treeGeo = keep(new THREE.ConeGeometry(1.6, 5, low ? 5 : 7)), trunkGeo = keep(new THREE.CylinderGeometry(0.18, 0.22, 1.2, 5)), bushGeo = keep(new THREE.SphereGeometry(0.8, 6, 4));
  const trees: THREE.Matrix4[] = [], trunks: THREE.Matrix4[] = [], bushes: THREE.Matrix4[] = [], cacti: THREE.Matrix4[] = [], snowBanks: THREE.Matrix4[] = [];
  let r = l.seed * 9301 + 49297;
  const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
  // a forest is thicker; tea gardens are neat rows of bushes on the slopes
  const gapT = (low ? 14 : 8) * (look.scenery === 'forest' ? 0.55 : 1);
  if (look.scenery === 'tea') {
    for (let s = 0; s < track.length + 200; s += low ? 6 : 3) for (const side of [-1, 1]) for (let row = 0; row < (low ? 3 : 6); row++) {
      const [x, y, z, h] = at(s, side * (EDGE + 3 + row * 2.4));
      bushes.push(m4(x, y + 0.35 + row * 0.25, z, h));
    }
  }
  // a city: shops and houses in rows either side, some with awnings (fixed to the wall, sloping down towards the road)
  // each city its own look: low houses, a bazaar's awnings and bunting, a port's cranes, tall glass towers
  const city = look.scenery.startsWith('city');
  const cityNo = city ? Number(look.scenery.slice(4)) || 1 : 0;
  const tallest = [0, 8, 7, 10, 6, 14, 12, 8, 30, 20, 36][cityNo] ?? 12;
  const blocks: THREE.Matrix4[] = [], blockCols: string[] = [], awnings: THREE.Matrix4[] = [];
  if (city) {
    const cols = look.palette?.length ? look.palette : cityNo === 8 || cityNo === 10 ? ['#93c5fd', '#a5b4fc', '#cbd5e1', '#7dd3fc', '#e2e8f0', '#94a3b8'] : cityNo === 2 ? ['#fde68a', '#fed7aa', '#fecaca', '#f5f5f4', '#fef3c7'] : ['#fca5a5', '#fde68a', '#bbf7d0', '#bfdbfe', '#f5d0fe', '#fed7aa', '#e5e7eb', '#99f6e4'];
    for (let s = -40; s < track.length + 200; s += low ? 14 : 9) for (const side of [-1, 1]) {
      const hgt = 4 + rnd() * (low ? Math.min(8, tallest) : tallest), wid = 6 + rnd() * 4;
      const [x, y, z, h] = at(Math.max(0, s), side * (EDGE + 3.5 + wid / 2));
      blocks.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y + hgt / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -h, 0)), new THREE.Vector3(wid, hgt, 8)));
      blockCols.push(cols[Math.floor(rnd() * cols.length)]);
      if (rnd() < (cityNo === 4 ? 0.9 : cityNo === 8 || cityNo === 10 ? 0.15 : 0.5)) { const [ax, ay, az] = at(Math.max(0, s), side * (EDGE + 3.5 - 0.78)); awnings.push(new THREE.Matrix4().compose(new THREE.Vector3(ax, ay + 2.75, az), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -h, side * 0.3)), new THREE.Vector3(1.6, 0.12, 7))); }
    }
    const unit = keep(new THREE.BoxGeometry(1, 1, 1));
    const im = new THREE.InstancedMesh(unit, keep(surfaceMaterial(cityNo === 8 || cityNo === 10 ? 'concrete' : 'wall', tier, { repeat: [2, 3] })), blocks.length);
    blocks.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, new THREE.Color(blockCols[i])); });
    im.castShadow = !low; im.receiveShadow = !low; scene.add(im);
    inst(unit, cityNo === 4 ? '#dc2626' : cityNo === 3 ? '#16a34a' : '#f97316', awnings);
    // festival bunting across the lanes of the temple town and the bazaar
    if (cityNo === 2 || cityNo === 4) for (let s = 30; s < track.length; s += 45) {
      const [x, y, z, h] = at(s, 0);
      for (let i = 0; i < 9; i++) {
        const u = i / 8, sx = -HW - 1 + u * (2 * HW + 2);
        const flag = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.4, 0.45)), mat(['#f97316', '#facc15', '#ef4444', '#22c55e'][i % 4]));
        flag.position.set(x + Math.cos(h) * sx, y + 5 - Math.sin(u * Math.PI) * 0.5, z + Math.sin(h) * sx); flag.rotation.y = -h; scene.add(flag);
      }
    }
    // lit windows at night in every city (and on the IT towers and the metro's skyline by day too)
    if ((l.night || cityNo === 8 || cityNo === 10) && !low) {
      const win: THREE.Matrix4[] = [];
      blocks.forEach((m) => {
        const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(); m.decompose(p, q, sc);
        for (let fy = 2; fy < sc.y - 1; fy += 3) if (rnd() < 0.6) win.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y - sc.y / 2 + fy, p.z), q, new THREE.Vector3(sc.x * 1.01, 0.6, sc.z * 1.01)));
      });
      if (win.length) { const im = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(1, 1, 1)), keep(new THREE.MeshBasicMaterial({ color: l.night ? '#fde68a' : '#bae6fd' })), win.length); win.forEach((m, i) => im.setMatrixAt(i, m)); scene.add(im); }
    }
    // street lights in the night city
    if (cityNo === 9) for (let s = 0; s < track.length; s += 30) {
      const [x, y, z, h] = at(s, -(EDGE + 0.6));
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = -h; scene.add(g);
      g.add(box(0.1, 5, 0.1, '#374151', 0, 2.5, 0));
      const bulb = new THREE.Mesh(keep(new THREE.SphereGeometry(0.25, 8, 6)), keep(new THREE.MeshBasicMaterial({ color: '#fef3c7' }))); bulb.position.set(0.5, 5, 0); g.add(bulb);
    }
    // the metro's flyover overhead
    if (cityNo === 10) for (let s = 40; s < track.length; s += 300) {
      const [x, y, z, h] = at(s, 0);
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = -h; scene.add(g);
      g.add(box(40, 1.2, 9, '#9ca3af', 0, 9, 0), box(1.2, 9, 1.2, '#78716c', -EDGE - 3, 4.5, 0), box(1.2, 9, 1.2, '#78716c', EDGE + 3, 4.5, 0));
    }
    // the port's cranes and the sea beyond
    if (cityNo === 5) for (let s = 60; s < track.length; s += 160) {
      const [x, y, z, h] = at(s, (s / 160) % 2 < 1 ? 40 : -40);
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = -h; scene.add(g);
      g.add(box(1.2, 22, 1.2, '#f59e0b', 0, 11, 0), box(18, 1, 1, '#f59e0b', 6, 22, 0), box(2, 3, 2, '#1e3a8a', 14, 19, 0));
    }
    // trees along the college town's roads
    if (cityNo === 3) for (let s = 0; s < track.length; s += 18) for (const side of [-1, 1]) {
      const [x, y, z] = at(s, side * (EDGE + 1.4));
      trees.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y + 2.6, z), new THREE.Quaternion(), new THREE.Vector3(0.6, 0.7, 0.6)));
    }
  }
  // the place: a landmark shape near the drop, the area's name board at the start, the sea, hills or a river beyond the street
  if (look.landmark) {
    const side = l.seed % 2 ? 1 : -1;
    const [x, y, z, h] = at(Math.max(30, track.length * 0.7), side * (EDGE + 24));
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = -h; scene.add(g);
    const stone = '#e7e5e4', warm = '#f59e0b';
    switch (look.landmark) {
      case 'gopuram': for (let i = 0; i < 6; i++) g.add(box(9 - i * 1.3, 2.6, 6 - i * 0.8, ['#f97316', '#facc15', '#22c55e', '#ef4444', '#3b82f6', '#f472b6'][i], 0, 1.3 + i * 2.6, 0)); g.add(box(1.2, 1.5, 1.2, warm, 0, 17, 0)); break;
      case 'clock': g.add(box(3, 16, 3, '#b45309', 0, 8, 0), box(3.6, 3.6, 3.6, stone, 0, 17, 0)); { const face = new THREE.Mesh(keep(new THREE.CircleGeometry(1.3, 20)), mat('#f8fafc')); face.position.set(0, 17, 1.82); g.add(face); } g.add(box(1, 2.4, 1, '#7f1d1d', 0, 20, 0)); break;
      case 'gate': g.add(box(3, 12, 3, '#dc2626', -6, 6, 0), box(3, 12, 3, '#dc2626', 6, 6, 0), box(15, 3, 3.4, '#b91c1c', 0, 12.5, 0)); for (const sx of [-6, 0, 6]) { const d = new THREE.Mesh(keep(new THREE.SphereGeometry(1.4, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)), mat(stone)); d.position.set(sx, 14, 0); g.add(d); } break;
      case 'dome': g.add(box(14, 7, 12, stone, 0, 3.5, 0)); { const d = new THREE.Mesh(keep(new THREE.SphereGeometry(5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2)), mat('#f8fafc')); d.position.y = 7; g.add(d); } for (const sx of [-6, 6]) g.add(box(1.2, 14, 1.2, stone, sx, 7, 5)); break;
      case 'church': g.add(box(8, 9, 14, '#f8fafc', 0, 4.5, 0), box(3.5, 16, 3.5, '#f8fafc', 0, 8, 7.5)); { const sp = new THREE.Mesh(keep(new THREE.ConeGeometry(2.4, 5, 4)), mat('#7f1d1d')); sp.position.set(0, 18.5, 7.5); g.add(sp); } g.add(box(0.3, 2, 0.3, warm, 0, 22, 7.5), box(1.2, 0.3, 0.3, warm, 0, 22.3, 7.5)); break;
      case 'pagoda': for (let i = 0; i < 4; i++) { g.add(box(7 - i * 1.4, 2.4, 7 - i * 1.4, '#fef3c7', 0, 1.2 + i * 3.2, 0)); const roof = new THREE.Mesh(keep(new THREE.ConeGeometry((9 - i * 1.6) / 1.4, 1.4, 4)), mat('#b91c1c')); roof.position.y = 3 + i * 3.2; roof.rotation.y = Math.PI / 4; g.add(roof); } break;
      case 'tower': g.add(box(10, 40, 10, '#93c5fd', 0, 20, 0), box(10.2, 0.4, 10.2, '#e2e8f0', 0, 40, 0), box(7, 22, 7, '#a5b4fc', 12, 11, 4)); break;
      case 'lighthouse': { const t2 = new THREE.Mesh(keep(new THREE.CylinderGeometry(1.4, 2.4, 18, 12)), mat('#f8fafc')); t2.position.y = 9; g.add(t2); g.add(box(3, 2, 3, '#dc2626', 0, 19, 0)); const lamp2 = new THREE.Mesh(keep(new THREE.SphereGeometry(0.9, 10, 8)), keep(glowMaterial('#fef08a', l.night ? 3 : 1.4))); lamp2.position.y = 20.6; g.add(lamp2); } break;
      case 'minar': for (const sx of [-5, 5]) { const m2 = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.9, 1.2, 18, 10)), mat(stone)); m2.position.set(sx, 9, 0); g.add(m2); const top = new THREE.Mesh(keep(new THREE.SphereGeometry(1.1, 10, 8)), mat(stone)); top.position.set(sx, 18.6, 0); g.add(top); } g.add(box(10, 8, 6, stone, 0, 4, 0), box(4, 4, 6.2, '#78716c', 0, 2, 0)); break;
      case 'statue': g.add(box(4, 3, 4, '#a8a29e', 0, 1.5, 0), box(1.4, 5, 1, '#78716c', 0, 5.5, 0), box(5, 0.8, 0.6, '#78716c', 0, 7.2, 0)); break;
    }
    g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = !low; });
  }
  if (look.names) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 160;
    const g2 = c.getContext('2d')!;
    g2.fillStyle = '#065f46'; g2.fillRect(0, 0, 512, 160); g2.strokeStyle = '#f8fafc'; g2.lineWidth = 6; g2.strokeRect(6, 6, 500, 148);
    g2.fillStyle = '#f8fafc'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
    g2.font = 'bold 54px sans-serif'; g2.fillText(look.names.area, 256, 60, 480);
    g2.font = 'bold 32px sans-serif'; g2.fillText(`${look.names.city} · ${look.names.state}`, 256, 120, 480);
    const tex = keep(new THREE.CanvasTexture(c)); tex.colorSpace = THREE.SRGBColorSpace;
    const [x, y, z, h] = at(22, -(EDGE + 0.8));
    const board = new THREE.Group(); board.position.set(x, y, z); board.rotation.y = -h; scene.add(board);
    board.add(box(0.12, 3.2, 0.12, '#475569', -1.2, 1.6, 0), box(0.12, 3.2, 0.12, '#475569', 1.2, 1.6, 0));
    const face = new THREE.Mesh(keep(new THREE.PlaneGeometry(3.2, 1.0)), keep(new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })));
    face.position.y = 3.3; board.add(face);
  }
  if (look.sea) {
    const sea = new THREE.Mesh(keep(new THREE.PlaneGeometry(4000, 4000)), keep(paint('#0ea5e9', tier, { roughness: 0.15, metalness: 0.1 })));
    const [x, y, z] = at(track.length / 2, (l.seed % 3 ? 1 : -1) * 2200);
    sea.rotation.x = -Math.PI / 2; sea.position.set(x, y - 0.35, z); scene.add(sea);
  }
  if (look.river) {
    const [x, y, z, h] = at(track.length * 0.4, (l.seed % 2 ? -1 : 1) * 60);
    const river = new THREE.Mesh(keep(new THREE.PlaneGeometry(40, 3000)), keep(paint('#38bdf8', tier, { roughness: 0.12, metalness: 0.1 })));
    river.rotation.x = -Math.PI / 2; river.rotation.z = -h; river.position.set(x, y - 0.3, z); scene.add(river);
  }
  if (look.hills && city) {
    const hg = keep(new THREE.ConeGeometry(70, 90, low ? 6 : 10));
    for (let i = 0; i < (low ? 5 : 10); i++) { const [x, y, z] = at(rnd() * (track.length + 200), (rnd() < 0.5 ? -1 : 1) * (120 + rnd() * 160)); const m = new THREE.Mesh(hg, mat(i % 2 ? '#4d7c0f' : '#3f6212')); m.position.set(x, y + 20, z); m.scale.setScalar(0.6 + rnd()); scene.add(m); }
  }
  for (let s = city ? 1e9 : 0; s < track.length + 200; s += gapT) {
    for (const side of [-1, 1]) {
      if (rnd() < 0.35) continue;
      const d = side * (EDGE + (look.scenery === 'tea' ? 18 : 4) + rnd() * 30);
      const [x, y, z, h] = at(s + rnd() * gapT, d);
      if (look.scenery === 'river' && rnd() < 0.5) { bushes.push(m4(x, y + 0.4, z, h)); continue; }
      if (look.scenery === 'desert' && rnd() < 0.7) { (rnd() < 0.5 ? cacti : bushes).push(m4(x, y + (rnd() < 0.5 ? 1 : 0.3), z, h, 0.6)); continue; }
      if ((look.scenery === 'snow' || look.scenery === 'pass') && rnd() < 0.4) { snowBanks.push(m4(x, y + 0.2, z, h, 0.5)); continue; }
      const sc = 0.7 + rnd() * 0.8;
      trees.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y + 3 * sc, z), new THREE.Quaternion(), new THREE.Vector3(sc, sc, sc)));
      trunks.push(m4(x, y + 0.6, z, h));
    }
  }
  inst(keep(new THREE.CylinderGeometry(0.25, 0.3, 2.2, 6)), '#4d7c0f', cacti);
  inst(keep(new THREE.SphereGeometry(1.6, 7, 4)), '#f8fafc', snowBanks);
  inst(treeGeo, l.snow ? '#1e3a2f' : look.tree, trees); inst(trunkGeo, '#78350f', trunks); inst(bushGeo, look.scenery === 'desert' ? '#a3a33a' : '#15803d', bushes);
  const hillGeo = keep(new THREE.ConeGeometry(60, 70, low ? 5 : 8));
  for (let i = 0; i < (low ? 10 : 22); i++) {
    const s = rnd() * (track.length + 200), side = rnd() < 0.5 ? -1 : 1;
    const [x, y, z] = at(s, side * (140 + rnd() * 240));
    const hill = new THREE.Mesh(hillGeo, mat(l.snow || look.scenery === 'pass' ? '#e2e8f0' : look.hill));
    const sc = 0.6 + rnd() * 1.6; hill.scale.set(sc, sc * (0.8 + rnd()), sc); hill.position.set(x, y - 5, z); scene.add(hill);
  }
  // fireflies in the forest at night; a waterfall down the rock in the ghats
  if (l.night && look.scenery === 'forest' && !low) {
    const n = 80, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const [x, y, z] = at(rnd() * track.length, (rnd() < 0.5 ? -1 : 1) * (EDGE + 2 + rnd() * 12)); pos[i * 3] = x; pos[i * 3 + 1] = y + 0.5 + rnd() * 2.5; pos[i * 3 + 2] = z; }
    const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(g, keep(new THREE.PointsMaterial({ color: '#fef08a', size: 0.18 }))));
  }
  if (look.scenery === 'ghat' || look.scenery === 'monsoon') {
    for (let i = 0; i < track.segs.length; i++) {
      const sg = track.segs[i];
      if (!sg.blind || i % 2) continue;
      const [x, y, z, h] = at(track.starts[i] + sg.len / 2, (sg.k > 0 ? 1 : -1) * (EDGE + 2.5));
      const fall = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.6, 9)), new THREE.MeshLambertMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
      fall.position.set(x, y + 4.5, z); fall.rotation.y = -h + Math.PI / 2; scene.add(fall); disposables.push(fall.material as THREE.Material);
    }
  }
  if (look.scenery === 'river' || look.scenery === 'ford') {
    const water = new THREE.Mesh(keep(new THREE.PlaneGeometry(4000, 4000)), new THREE.MeshLambertMaterial({ color: '#38bdf8', transparent: true, opacity: 0.85 }));
    water.rotation.x = -Math.PI / 2; water.position.y = Math.min(...pts.map((p) => p.y)) - 6; scene.add(water); disposables.push(water.material as THREE.Material);
  }

  // at the fords, a stream runs across the whole road where each puddle is
  if (look.scenery === 'ford') for (const b of l.bumps) {
    const [x, y, z, h] = at(b.x, 0);
    const stream = new THREE.Mesh(keep(new THREE.PlaneGeometry(2 * EDGE + 30, 3)), new THREE.MeshLambertMaterial({ color: '#38bdf8', transparent: true, opacity: 0.6 }));
    stream.rotation.x = -Math.PI / 2; stream.rotation.z = -h; stream.position.set(x, y + 0.03, z); scene.add(stream); disposables.push(stream.material as THREE.Material);
  }
  // colourful bunting across the road at the top of the highest pass
  if (look.scenery === 'pass') {
    const [x, y, z, h] = at(track.length - 4, 0);
    const cols = ['#ef4444', '#f8fafc', '#22c55e', '#facc15', '#3b82f6'];
    for (let i = 0; i < 14; i++) {
      const u = i / 13, sx = -HW - 0.6 + u * (2 * HW + 1.2);
      const flag = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.45, 0.5)), new THREE.MeshLambertMaterial({ color: cols[i % 5], side: THREE.DoubleSide }));
      flag.position.set(x + Math.cos(h) * sx, y + 4.6 - Math.sin(u * Math.PI) * 0.6, z + Math.sin(h) * sx); flag.rotation.y = -h; scene.add(flag); disposables.push(flag.material as THREE.Material);
    }
  }
  // traffic signals, zebra crossings, the passenger at the kerb and the drop sign
  // each signal: a pole at the kerb and a second head over the lane, so it can still be seen when you stop at the line
  const lights: { g: THREE.Mesh[]; a: THREE.Mesh[]; r: THREE.Mesh[]; at: number }[] = [];
  const lampGeo = keep(new THREE.SphereGeometry(0.15, 10, 8));
  const onMat = { r: keep(glowMaterial('#ef4444', 2.6)), a: keep(glowMaterial('#f59e0b', 2.6)), g: keep(glowMaterial('#22c55e', 2.6)) };
  const offMat = mat('#1f2937');
  for (const sg of l.signals ?? []) {
    const [x, y, z, h] = at(sg.at - 1.5, -(EDGE + 0.4));
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = -h; scene.add(g);
    g.add(box(0.14, 5.4, 0.14, '#374151', 0, 2.7, 0), box(HW + 0.6, 0.12, 0.12, '#374151', (HW + 0.6) / 2, 5.3, 0));
    const set = { g: [] as THREE.Mesh[], a: [] as THREE.Mesh[], r: [] as THREE.Mesh[], at: sg.at };
    for (const [hx, hy] of [[0, 3.1], [HW * 0.55, 4.7]] as const) {
      g.add(box(0.45, 1.35, 0.32, '#111827', hx, hy, 0));
      for (const [k, dy] of [['r', 0.42], ['a', 0], ['g', -0.42]] as const) {
        const lamp = new THREE.Mesh(lampGeo, offMat); lamp.position.set(hx, hy + dy, 0.17); g.add(lamp); set[k].push(lamp);
      }
    }
    lights.push(set);
    const [lx, ly, lz, lh] = at(sg.at, -HW / 2);
    const line = new THREE.Mesh(keep(new THREE.PlaneGeometry(HW, 0.3)), mat('#f8fafc')); line.rotation.x = -Math.PI / 2; line.rotation.z = -lh; line.position.set(lx, ly + 0.02, lz); scene.add(line);
  }
  for (const c of l.crossing) if (c.kind === 'people') for (let i = 0; i < 7; i++) {
    const [x, y, z, h] = at(c.x, -HW + 0.5 + i * (2 * HW - 1) / 6);
    const bar = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.5, 2.6)), mat('#f8fafc')); bar.rotation.x = -Math.PI / 2; bar.rotation.z = -h; bar.position.set(x, y + 0.015, z); scene.add(bar);
  }
  const marks: THREE.Group[] = [];
  (l.stops ?? []).forEach((m, i) => {
    const [x, y, z, h] = at(m, -(EDGE + 0.2));
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = -h; scene.add(g);
    if (i === 0) {
      g.add(box(0.4, 0.8, 0.25, '#2563eb', 0, 1.1, 0), box(0.16, 0.7, 0.16, '#1f2937', -0.1, 0.35, 0), box(0.16, 0.7, 0.16, '#1f2937', 0.1, 0.35, 0));
      const hd = new THREE.Mesh(keep(new THREE.SphereGeometry(0.15, 8, 6)), mat('#8d5524')); hd.position.y = 1.66; g.add(hd);
      g.add(box(0.08, 0.5, 0.08, '#2563eb', 0.3, 1.6, 0));
    } else {
      g.add(box(0.1, 2.4, 0.1, '#e5e7eb', 0, 1.2, 0), box(1.0, 0.6, 0.06, '#16a34a', 0, 2.4, 0));
    }
    const [rx, ry, rz, rh] = at(m, -HW / 2);
    const ring = new THREE.Mesh(keep(new THREE.RingGeometry(0.9, 1.2, 24)), new THREE.MeshBasicMaterial({ color: i === 0 ? '#60a5fa' : '#4ade80', transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.rotation.z = -rh; ring.position.set(rx, ry + 0.03, rz); scene.add(ring); disposables.push(ring.material as THREE.Material);
    marks.push(g);
  });

  // bumps on the road
  for (const b of l.bumps) {
    const [x, y, z, h] = at(b.x, b.d);
    const c = b.kind === 'ice' ? '#e0f2fe' : b.kind === 'puddle' ? '#1e3a8a' : '#1c1917';
    const m = new THREE.Mesh(keep(new THREE.CircleGeometry(b.kind === 'pothole' ? 0.55 : 0.9, 10)), b.kind === 'pothole' ? mat(c) : new THREE.MeshLambertMaterial({ color: c, transparent: true, opacity: 0.75 }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = h; m.position.set(x, y + 0.02, z); scene.add(m);
  }

  // figures
  function rider(): THREE.Group {
    const g = new THREE.Group();
    if ((opts.player ?? 'bike') === 'bike') {
      const style = gear.style ?? 'commuter';
      const wr = style === 'trail' ? 0.38 : style === 'cruiser' ? 0.34 : 0.32;
      g.add(wheel(0, -0.7, wr), wheel(0, style === 'cruiser' ? 0.8 : 0.7, wr));
      g.add(box(0.3, 0.35, 1.3, gear.bike, 0, 0.62 + (wr - 0.32), 0));
      // the tank and the seat: a tall trail seat, a low cruiser seat, a sport fairing, a tourer's boxes
      g.add(box(0.36, 0.22, 0.45, gear.bike, 0, 0.9 + (wr - 0.32), -0.2));
      g.add(box(0.34, 0.12, 0.55, '#111827', 0, style === 'cruiser' ? 0.78 : style === 'trail' ? 0.98 : 0.85, 0.2));
      if (style === 'sport') g.add(box(0.42, 0.4, 0.3, gear.bike, 0, 1.0, -0.6));
      if (style === 'tourer') { g.add(box(0.25, 0.35, 0.5, '#374151', -0.32, 0.75, 0.45), box(0.25, 0.35, 0.5, '#374151', 0.32, 0.75, 0.45), box(0.4, 0.3, 0.05, '#bfdbfe', 0, 1.25, -0.6)); }
      if (style === 'trail') g.add(box(0.1, 0.06, 0.5, gear.bike, 0, 0.78, -0.7));
      g.add(box(style === 'cruiser' ? 0.9 : 0.7, 0.06, 0.06, '#9ca3af', 0, style === 'cruiser' ? 1.15 : 1.05, -0.55));
      g.add(box(0.2, 0.18, 0.05, '#fde68a', 0, 0.8, -0.67));
      // the rider: jacket, gloves, boots, and the helmet (always on)
      g.add(box(0.46, 0.6, 0.3, gear.jacket, 0, 1.3, 0.12));
      g.add(box(0.12, 0.45, 0.12, gear.jacket, -0.26, 1.2, -0.2), box(0.12, 0.45, 0.12, gear.jacket, 0.26, 1.2, -0.2));
      g.add(box(0.14, 0.5, 0.16, '#1f2937', -0.2, 0.75, 0.1), box(0.14, 0.5, 0.16, '#1f2937', 0.2, 0.75, 0.1));
      const helmet = new THREE.Mesh(keep(new THREE.SphereGeometry(0.22, low ? 8 : 12, 8)), mat(gear.helmet)); helmet.position.set(0, 1.78, 0.08); g.add(helmet);
      g.add(box(0.3, 0.1, 0.04, '#0f172a', 0, 1.76, -0.13));
      g.add(box(0.05, 0.05, 0.42, gear.stripe ?? '#0f172a', 0, 1.99, 0.08));
    } else {
      // the auto-rickshaw (a made-up design): one wheel at the front, two at the back, a tapered nose with
      // the headlight, a rounded canvas hood, open sides, the driver up front and a bench seat behind
      const body = gear.bike, hood = gear.hood ?? '#facc15';
      const shiny = keep(paint(body, tier, { roughness: 0.35, metalness: 0.25 }));
      const part = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(keep(geo), m); o.position.set(x, y, z); g.add(o); return o; };
      g.add(wheel(0, -1.05, 0.27), wheel(0.62, 0.7, 0.27), wheel(-0.62, 0.7, 0.27));
      // the floor and the lower body around the back seat
      part(new THREE.BoxGeometry(1.36, 0.5, 1.7), shiny, 0, 0.62, 0.35);
      // the nose: narrow at the front, wider at the windscreen
      const nose = part(new THREE.CylinderGeometry(0.42, 0.62, 1.0, low ? 6 : 12), shiny, 0, 0.78, -0.75);
      nose.rotation.set(Math.PI / 2, 0, Math.PI); nose.scale.set(1, 1, 0.75);
      part(new THREE.BoxGeometry(1.26, 0.9, 0.08), mat('#111827'), 0, 1.3, -0.48);
      const glass = part(new THREE.BoxGeometry(1.0, 0.55, 0.05), keep(paint('#bfdbfe', tier, { roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.55 })), 0, 1.55, -0.62);
      glass.rotation.x = -0.25;
      // the rounded hood: half a tube along the auto, with the back closed
      const roof = part(new THREE.CylinderGeometry(0.72, 0.72, 2.0, low ? 8 : 16, 1, true, -Math.PI / 2, Math.PI), keep(surfaceMaterial('fabric', tier, { tint: hood, side: THREE.DoubleSide })), 0, 1.72, 0.2);
      roof.rotation.x = -Math.PI / 2;
      part(new THREE.BoxGeometry(1.42, 0.85, 0.06), keep(surfaceMaterial('fabric', tier, { tint: '#111827' })), 0, 1.4, 1.18);
      // the hood's closed back: a half disc in the hood's colour, so from behind it reads as a canopy, not a thin arch
      part(new THREE.CircleGeometry(0.72, low ? 8 : 16, 0, Math.PI), keep(surfaceMaterial('fabric', tier, { tint: hood, side: THREE.DoubleSide })), 0, 1.72, 1.2);
      for (const sx of [-0.68, 0.68]) for (const sz of [-0.45, 1.1]) part(new THREE.BoxGeometry(0.05, 0.95, 0.05), mat('#111827'), sx, 1.3, sz);
      // a stripe along each side, the back bench and the driver
      for (const sx of [-0.69, 0.69]) part(new THREE.BoxGeometry(0.02, 0.1, 1.6), mat(hood), sx, 0.82, 0.35);
      part(new THREE.BoxGeometry(1.1, 0.22, 0.5), mat(gear.seat ?? '#7c2d12'), 0, 1.0, 0.75);
      part(new THREE.BoxGeometry(1.1, 0.5, 0.12), mat(gear.seat ?? '#7c2d12'), 0, 1.25, 1.02);
      part(new THREE.BoxGeometry(0.36, 0.5, 0.3), mat(gear.jacket), 0, 1.3, -0.1);
      const head = part(new THREE.SphereGeometry(0.15, low ? 6 : 10, 6), mat('#8d5524'), 0, 1.68, -0.1); void head;
      part(new THREE.BoxGeometry(0.7, 0.05, 0.05), mat('#9ca3af'), 0, 1.2, -0.35);
      part(new THREE.BoxGeometry(0.14, 0.12, 0.06), mat('#fbbf24'), 0.3, 1.32, -0.42);
      if (gear.toy) part(new THREE.BoxGeometry(0.12, 0.14, 0.12), mat(gear.toy), -0.35, 1.34, -0.42);
      part(new THREE.SphereGeometry(0.11, 10, 8), keep(glowMaterial('#fff7d6', l.night ? 2.5 : 1.2)), 0, 0.98, -1.18);
      for (const sx of [-0.55, 0.55]) part(new THREE.BoxGeometry(0.14, 0.1, 0.04), keep(glowMaterial('#ef4444', l.night ? 2 : 1)), sx, 0.75, 1.21);
    }
    return g;
  }
  const me = rider(); shadowsOn(me, !low); scene.add(me);
  const lamp = l.night ? new THREE.SpotLight('#fff7d6', 3, 70, 0.5, 0.6) : null;
  if (lamp) { scene.add(lamp); scene.add(lamp.target); }

  function vehicle(kind: string): THREE.Group {
    const g = new THREE.Group();
    if (kind === 'bus') {
      g.add(box(2.5, 2.8, 10, '#dc2626', 0, 1.7, 0), box(2.52, 0.8, 9, '#bfdbfe', 0, 2.2, 0), box(2.52, 0.3, 10.02, '#f8fafc', 0, 1.2, 0));
      for (const x of [-1.1, 1.1]) for (const z of [-3.5, 3.5]) g.add(wheel(x, z, 0.5));
    } else if (kind === 'truck') {
      g.add(box(2.4, 2.3, 2.3, '#f59e0b', 0, 1.6, -3.4), box(2.42, 0.7, 0.1, '#bfdbfe', 0, 2.2, -4.56), box(2.4, 2.4, 6, '#ea580c', 0, 1.8, 0.8), box(2.42, 0.5, 6.02, '#16a34a', 0, 2.6, 0.8));
      for (const x of [-1, 1]) for (const z of [-3.2, 0, 2.6]) g.add(wheel(x, z, 0.5));
    } else if (kind === 'tractor') {
      g.add(box(1.4, 1, 2.2, '#dc2626', 0, 1.1, -0.6), box(1.3, 1.2, 1, '#111827', 0, 2, 0.2), wheel(0.8, 0.6, 0.75), wheel(-0.8, 0.6, 0.75), wheel(0.7, -1.4, 0.4), wheel(-0.7, -1.4, 0.4));
      g.add(box(2.2, 1, 3, '#a16207', 0, 1, 3.2), wheel(1, 3.2, 0.45), wheel(-1, 3.2, 0.45));
    } else if (kind === 'cart') {
      g.add(box(1.6, 0.4, 2.4, '#92400e', 0, 1, 1), wheel(0.9, 1, 0.7), wheel(-0.9, 1, 0.7), box(0.9, 1.2, 1.6, '#f5f5f4', 0, 1, -1.2), box(0.25, 0.25, 0.5, '#f5f5f4', 0, 1.7, -2.1));
    } else {
      const c = kind === 'jeep' ? '#365314' : '#e5e7eb';
      g.add(box(1.8, 0.7, 4, c, 0, 0.8, 0), box(1.6, 0.6, 2, kind === 'jeep' ? '#3f6212' : '#1f2937', 0, 1.45, 0.3));
      for (const x of [-0.85, 0.85]) for (const z of [-1.3, 1.3]) g.add(wheel(x, z, 0.36));
    }
    return g;
  }
  function animal(kind: string): THREE.Group {
    const g = new THREE.Group();
    if (kind === 'people') {
      const shirt = ['#ef4444', '#3b82f6', '#eab308', '#a855f7', '#14b8a6'][Math.floor(rnd() * 5)];
      g.add(box(0.4, 0.65, 0.25, shirt, 0, 1.1, 0), box(0.14, 0.75, 0.14, '#1f2937', -0.1, 0.38, 0), box(0.14, 0.75, 0.14, '#1f2937', 0.1, 0.38, 0));
      const hd = new THREE.Mesh(keep(new THREE.SphereGeometry(0.15, 8, 6)), mat('#a16207')); hd.position.y = 1.62; g.add(hd);
      return g;
    }
    const c = kind === 'buffalo' ? '#292524' : kind === 'yak' ? '#44403c' : kind === 'elephant' ? '#78716c' : kind === 'monkeys' ? '#a16207' : kind === 'sheep' ? '#f5f5f4' : kind === 'goats' ? '#d6d3d1' : '#f5f5f4';
    const big = kind === 'elephant' ? 2.4 : kind === 'cow' || kind === 'buffalo' || kind === 'yak' ? 1 : 0.45;
    g.add(box(0.7 * big, 0.7 * big, 1.6 * big, c, 0, 1.0 * big, 0), box(0.4 * big, 0.45 * big, 0.5 * big, c, 0, 1.3 * big, -1 * big));
    for (const x of [-0.25, 0.25]) for (const z of [-0.6, 0.6]) g.add(box(0.14 * big, 0.7 * big, 0.14 * big, c, x * big, 0.35 * big, z * big));
    if (kind === 'cow' || kind === 'buffalo' || kind === 'yak') g.add(box(0.7, 0.08, 0.08, '#e7e5e4', 0, 1.6, -1.05));
    return g;
  }
  const oncoming = l.oncoming.map((o) => { const g = vehicle(o.kind); shadowsOn(g, !low); scene.add(g); return g; });
  const ahead = l.ahead.map((a) => { const g = vehicle(a.kind); shadowsOn(g, !low); scene.add(g); return g; });
  for (const c of l.standing) { const g = animal(c.kind); const [x, y, z, h] = at(c.x, c.d); g.position.set(x, y, z); g.rotation.y = -h + 1.2; scene.add(g); }
  const herds = l.crossing.map((c) => {
    const n = c.kind === 'elephant' ? 1 : low ? 3 : 6;
    const list = Array.from({ length: n }, (_, i) => { const g = animal(c.kind); scene.add(g); return { g, off: i }; });
    return { c, list };
  });

  // rain and snow
  let drops: THREE.Points | null = null;
  if ((l.wet || l.snow) && !low) {
    const n = 1500, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = (rnd() - 0.5) * 60; pos[i * 3 + 1] = rnd() * 30; pos[i * 3 + 2] = (rnd() - 0.5) * 60; }
    const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    drops = new THREE.Points(g, keep(new THREE.PointsMaterial({ color: l.snow ? '#ffffff' : '#bfdbfe', size: l.snow ? 0.25 : 0.08 })));
    scene.add(drops);
  }

  // dust, spray or snow kicked up behind the back wheel: a small ring of points, each with its age
  const DUST = low ? 40 : 120;
  const dustPos = new Float32Array(DUST * 3), dustAge = new Float32Array(DUST).fill(9);
  const dustGeo = keep(new THREE.BufferGeometry()); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, keep(new THREE.PointsMaterial({ color: l.snow ? '#f8fafc' : l.wet ? '#e0f2fe' : '#d6b98c', size: l.wet ? 0.18 : 0.3, transparent: true, opacity: 0.55, depthWrite: false })));
  dust.frustumCulled = false; scene.add(dust);
  let dustNext = 0, lastT = 0;

  let w = 0, h = 0;
  function resize() {
    const W = opts.size?.w ?? canvas.clientWidth, H = opts.size?.h ?? canvas.clientHeight;
    if (W === w && H === h) return;
    w = W; h = H; renderer.setSize(W, H, false); camera.aspect = W / Math.max(1, H); camera.updateProjectionMatrix();
    if (!opts.size) { if (!glow) glow = createGlow(renderer, scene, camera, tier, { strength: l.night ? 0.7 : 0.35, threshold: 0.9 }); glow?.setSize(W, H); }
  }
  let glow: Glow | null = null;
  let lean = 0, endT = 0;
  function render(st: RoadState, t: number) {
    resize();
    const [x, y, z, hd] = at(st.s, st.d);
    me.position.set(x, y, z);
    const sg = track.segs[st.seg] ?? track.segs[0];
    const want = Math.max(-0.6, Math.min(0.6, st.v * st.v * sg.k * 0.12 + (st.steer === 'l' ? -0.12 : st.steer === 'r' ? 0.12 : 0) * Math.min(1, st.v / 8)));
    lean += (want - lean) * 0.15;
    me.rotation.set(0, -hd, 0); me.rotateZ(-lean);
    if (st.outcome === 'won' && st.done) me.rotateY(Math.sin(t * 2) * 0.05);
    const [cx, cy, cz] = at(Math.max(0, st.s - 7), st.d * 0.6);
    const [lx, ly, lz] = at(st.s + 14, st.d * 0.4);
    camera.position.set(cx, cy + 3.2, cz); camera.lookAt(lx, ly + 1, lz);
    // the view from the top: after a good ride the camera rises and swings round to the valley
    if (st.done && st.outcome === 'won') {
      if (!endT) endT = t;
      const u = Math.min(1, (t - endT) / 2.5), e = u * u * (3 - 2 * u);
      const ang = hd + Math.PI * 0.75 * e, dist = 7 + 18 * e;
      camera.position.set(x - Math.sin(ang) * dist, y + 3.2 + 14 * e, z + Math.cos(ang) * dist);
      camera.lookAt(x, y + 1 + 2 * e, z);
    }
    // dust behind the back wheel, more the faster you go and when braking or sliding
    const dt = Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
    const rate = st.v > 4 && !st.done ? (st.v / 20) * (st.pedal === 'b' || st.sliding ? 3 : 1) * (low ? 0.5 : 1) : 0;
    dustNext += rate * dt * 60;
    while (dustNext >= 1) {
      dustNext -= 1;
      let i = -1;
      for (let j = 0; j < DUST; j++) if (dustAge[j] > 1.2) { i = j; break; }
      if (i < 0) { dustNext = 0; break; }
      const [px, py, pz] = at(st.s - 0.8, st.d + (Math.random() - 0.5) * 0.4);
      dustPos[i * 3] = px; dustPos[i * 3 + 1] = py + 0.15; dustPos[i * 3 + 2] = pz; dustAge[i] = 0;
    }
    for (let i = 0; i < DUST; i++) {
      if (dustAge[i] > 1.2) { dustPos[i * 3 + 1] = -999; continue; }
      dustAge[i] += dt; dustPos[i * 3 + 1] += dt * 0.9;
      dustPos[i * 3] += (Math.random() - 0.5) * dt; dustPos[i * 3 + 2] += (Math.random() - 0.5) * dt;
    }
    (dustGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    if (lamp) { lamp.position.set(x, y + 1.2, z); const [tx, ty, tz] = at(st.s + 25, st.d); lamp.target.position.set(tx, ty, tz); }
    l.oncoming.forEach((o, i) => { const p = oncomingAt(o, st.f); const g = oncoming[i]; g.visible = p > st.s - 30 && p < st.s + 260; if (!g.visible) return; const [ox, oy, oz, oh] = at(p + (o.kind === 'bus' || o.kind === 'truck' ? 5 : 2), HW / 2); g.position.set(ox, oy, oz); g.rotation.y = -oh + Math.PI; });
    l.ahead.forEach((a, i) => { const g = ahead[i]; const gone = aheadGone(a, st.f); g.visible = !gone; if (gone) return; const p = aheadAt(a, st.f); const [ax, ay, az, ah] = at(p + (a.kind === 'truck' ? 4.5 : 2.5), -HW / 2); g.position.set(ax, ay, az); g.rotation.y = -ah; });
    for (const { c, list } of herds) {
      const on = crossingOn(c, st.f);
      const u = on ? (st.f - c.f0) / Math.max(1, c.f1 - c.f0) : st.f < c.f0 ? 0 : 1;
      list.forEach(({ g, off }) => {
        const d = -EDGE - 2 + u * (2 * EDGE + 4) + (off % 3) * 0.8 - 0.8;
        const [ax, ay, az, ah] = at(c.x - 1.5 + (off % 2) * 1.6 + Math.floor(off / 2) * 0.4, d);
        g.position.set(ax, ay, az); g.rotation.y = -ah + Math.PI / 2 + (on ? Math.sin(t * 8 + off) * 0.1 : 0);
        g.visible = st.f < c.f1 + 3 * FPS;
      });
    }
    for (const li of lights) {
      const sg = (l.signals ?? []).find((q) => q.at === li.at)!;
      const red = isRed(sg, st.f), amber = !red && isAmber(sg, st.f);
      for (const m of li.r) m.material = red ? onMat.r : offMat;
      for (const m of li.a) m.material = amber ? onMat.a : offMat;
      for (const m of li.g) m.material = !red && !amber ? onMat.g : offMat;
    }
    marks.forEach((g, i) => { g.visible = i >= st.stop; });
    if (drops) {
      drops.position.set(x, y, z);
      const p = drops.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) { let yy = p.getY(i) - (l.snow ? 0.05 : 0.5); if (yy < 0) yy += 30; p.setY(i, yy); }
      p.needsUpdate = true;
    }
    sun.follow(x, y, z);
    if (glow) glow.render(); else renderer.render(scene, camera);
  }
  return {
    render, resize,
    dispose() { glow?.dispose(); env?.dispose(); for (const d of disposables) d.dispose(); renderer.dispose(); },
  };
}
