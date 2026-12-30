/**
 * Ghat Road Rider (road dash) in 3D (Three.js / WebGL): you on your bike from
 * behind, on a road of 2 to 4 lanes through a real Indian district, with
 * autos, cars, bikes, buses, trucks ("Horn OK Please"), tractors and carts,
 * cows, barricades, potholes, speed breakers and chai cups. A welcome arch at
 * the start names the district and the state, with a welcome word in the
 * state's language. The land sets the scenery: city buildings and shops,
 * fields and trees, palms and the sea, desert dunes, hills with pines, tea
 * gardens, a river, snow.
 *
 * Built on the shared look kit (lib/look3d). It only DRAWS: every rule is in
 * sim.ts. The road gently bends in the picture only (the rules count metres
 * along the road and lanes across it), so the bends never change play.
 * Metres along the road run into the screen (−z here).
 */
import * as THREE from 'three';
import { LANE_W, laneX, vehicleAt, VEHICLE_LEN, type DashLevel, type DashState, type VehicleKind } from './sim';
import { REGIONS } from './places';
import { setupRenderer, type Tier } from '../../look3d/base';
import { addLights, type TimeOfDay } from '../../look3d/light';
import { paint, surfaceMaterial, type Surface } from '../../look3d/textures';
import { blobShadow, glowMaterial, particles, skyEnvironment } from '../../look3d/fx';
import { createGlow, type Glow } from '../../look3d/post';
import { CameraFeel } from '../../look3d/camera';

export interface Gear { bike: string; helmet: string; jacket: string; stripe?: string; style?: string }
export interface RenderOptions { quality: 'low' | 'medium' | 'high'; size?: { w: number; h: number }; gear?: Gear }
export interface Renderer { render(st: DashState, t: number): void; resize(): void; dispose(): void }

const LAND_TIME: Record<string, TimeOfDay[]> = {
  city: ['afternoon', 'golden', 'morning'], plains: ['morning', 'noon', 'afternoon'], coast: ['golden', 'afternoon'], desert: ['noon', 'golden'],
  hills: ['dawn', 'morning'], forest: ['morning', 'afternoon'], snow: ['noon', 'morning'], tea: ['dawn', 'morning'], river: ['afternoon', 'golden'],
};
const GROUND: Record<string, [Surface, string]> = {
  city: ['concrete', '#d6d3d1'], plains: ['grass', '#8bbf4a'], coast: ['sand', '#ffffff'], desert: ['sand', '#ffffff'], hills: ['grass', '#5f9a3a'],
  forest: ['grass', '#3f7f2a'], snow: ['snow', '#ffffff'], tea: ['grass', '#4caf50'], river: ['grass', '#7cb342'],
};
const SKY: Record<string, string> = { city: '#cbd5e1', plains: '#bae6fd', coast: '#a5f3fc', desert: '#fde68a', hills: '#bfdbfe', forest: '#bbf7d0', snow: '#e0f2fe', tea: '#d9f99d', river: '#bae6fd' };

/** The welcome arch's board: the welcome word, the district and the state. */
function archTexture(word: string, district: string, state: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 1024, 0); gr.addColorStop(0, '#f97316'); gr.addColorStop(0.5, '#fbbf24'); gr.addColorStop(1, '#16a34a');
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 256);
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 150, 1024, 106);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 84px sans-serif'; g.fillText(word, 512, 82, 980);
  g.font = 'bold 54px sans-serif'; g.fillText(`${district} · ${state}`, 512, 204, 980);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function hornTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f59e0b'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#b91c1c'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.fillText('HORN', 128, 44); g.fillText('OK PLEASE', 128, 92);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function stripes(a: string, b: string, n = 8): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 128; c.height = 16;
  const g = c.getContext('2d')!;
  for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect((128 / n) * i, 0, 128 / n, 16); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function create3D(canvas: HTMLCanvasElement, l: DashLevel, opts: RenderOptions): Renderer {
  const tier: Tier = opts.quality;
  const low = tier === 'low';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, preserveDrawingBuffer: !!opts.size });
  setupRenderer(renderer, { tier });
  const scene = new THREE.Scene();
  const times = LAND_TIME[l.land] ?? ['morning'];
  const time: TimeOfDay = l.night ? 'night' : l.wet ? 'monsoon' : times[l.seed % times.length];
  const lights = addLights(scene, time, tier, 40);
  renderer.toneMappingExposure = lights.preset.exposure;
  const skyCol = l.night ? '#0b1026' : l.wet ? '#94a3b8' : time === 'golden' ? '#fdba74' : time === 'dawn' ? '#fbcfe8' : (SKY[l.land] ?? REGIONS[l.part - 1]?.sky ?? '#bae6fd');
  scene.background = new THREE.Color(skyCol);
  scene.fog = new THREE.Fog(skyCol, l.night ? 40 : l.wet ? 60 : 120, l.night ? 220 : l.wet ? 260 : 520);
  const env = skyEnvironment(renderer, tier, skyCol, skyCol, '#57534e', { dir: lights.preset.key[2], color: lights.preset.key[0] });
  if (env) scene.environment = env;
  const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 900);
  const feel = new CameraFeel(60);
  const seg = low ? 6 : 12;
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };
  const mats = new Map<string, THREE.Material>();
  const mat = (c: string, rough = 0.75, metal = 0) => { const k = `${c}:${rough}:${metal}`; let m = mats.get(k); if (!m) { m = keep(paint(c, tier, { roughness: rough, metalness: metal })); mats.set(k, m); } return m; };
  const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(keep(new THREE.BoxGeometry(w, h, d)), m); b.position.set(x, y, z); return b; };
  const wheelGeo = keep(new THREE.CylinderGeometry(1, 1, 0.22, low ? 8 : 12));
  const wheel = (x: number, z: number, r: number) => { const w = new THREE.Mesh(wheelGeo, mat('#111827', 0.9)); w.scale.set(r, 1, r); w.rotation.z = Math.PI / 2; w.position.set(x, r, z); return w; };

  // ---- the gentle bends (picture only)
  const amp = l.land === 'hills' || l.land === 'snow' || l.land === 'tea' ? 22 : l.land === 'city' ? 6 : 12;
  const bends = Array.from({ length: Math.ceil(l.length / 260) + 3 }, (_, i) => ({ a: i * 260 + 40, b: i * 260 + 240, amp: ((l.seed >> (i % 13)) & 1 ? 1 : -1) * amp * (0.5 + ((l.seed >> (i % 7)) & 3) / 6) }));
  const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  const bend = (d: number) => { let x = 0; for (const b of bends) x += b.amp * smooth((d - b.a) / (b.b - b.a)); return x; };
  const slope = (d: number) => (bend(d + 2) - bend(d - 2)) / 4;
  const at = (d: number, side: number, y: number) => { const k = slope(d), n = Math.sqrt(1 + k * k); return new THREE.Vector3(bend(d) + side / n, y, -d + (side * k) / n); };
  const place = (o: THREE.Object3D, d: number, side: number, y: number) => { o.position.copy(at(d, side, y)); o.rotation.y = -Math.atan(slope(d)); };
  const ribbon = (d0: number, d1: number, s0: number, s1: number, y: number, m: THREE.Material, step = 4) => {
    const pos: number[] = [], idx: number[] = [], uv: number[] = [];
    let n = 0;
    for (let d = d0; d < d1; d += step) {
      const e = Math.min(d1, d + step);
      for (const dd of [d, e]) for (const s of [s0, s1]) { const p = at(dd, s, y); pos.push(p.x, p.y, p.z); uv.push(s === s0 ? 0 : 1, dd / 8); }
      idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); n += 4;
    }
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; scene.add(mesh); return mesh;
  };

  // ---- ground, road, shoulders, lane markings
  const [gk, gt] = GROUND[l.land] ?? ['grass', '#7cb342'];
  const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(1400, l.length + 1400)), keep(surfaceMaterial(gk, tier, { repeat: [175, (l.length + 1400) / 8], tint: gt })));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.05, -l.length / 2); ground.receiveShadow = true; scene.add(ground);
  const half = (l.lanes * LANE_W) / 2;
  const roadEnd = l.length + 300;
  ribbon(-60, roadEnd, -half - 0.6, half + 0.6, 0.02, keep(surfaceMaterial('asphalt', tier, { repeat: [l.lanes, 1], roughness: l.wet ? 0.3 : 0.9 })));
  const shoulder = keep(surfaceMaterial(l.land === 'snow' ? 'snow' : l.land === 'desert' || l.land === 'coast' ? 'sand' : l.land === 'city' ? 'concrete' : 'soil', tier, { repeat: [1, 1] }));
  ribbon(-60, roadEnd, -half - 2.6, -half - 0.6, 0.01, shoulder); ribbon(-60, roadEnd, half + 0.6, half + 2.6, 0.01, shoulder);
  const white = mat('#f8fafc', 0.5);
  ribbon(-60, roadEnd, -half - 0.45, -half - 0.3, 0.03, white); ribbon(-60, roadEnd, half + 0.3, half + 0.45, 0.03, white);
  if (l.land === 'city') { const kerb = keep(new THREE.MeshLambertMaterial({ map: keep(stripes('#111827', '#facc15', 2)) })); for (const sx of [-half - 2.7, half + 2.6]) { const k = ribbon(-60, roadEnd, sx, sx + 0.1, 0.18, kerb); k.receiveShadow = false; } }
  // lane dashes: a few dozen pieces moved along with you (yellow in the middle of a two-way road)
  const dashGeo = keep(new THREE.BoxGeometry(0.14, 0.02, 3));
  const dashes: { m: THREE.InstancedMesh; side: number }[] = [];
  for (let i = 1; i < l.lanes; i++) {
    const side = -half + i * LANE_W, yellow = l.oncomingLane >= 0 && (l.oncomingLane === i - 1 || l.oncomingLane === i);
    const m = new THREE.InstancedMesh(dashGeo, yellow ? mat('#facc15', 0.5) : white, 40);
    m.frustumCulled = false; scene.add(m); dashes.push({ m, side });
  }
  const dummy = new THREE.Object3D();
  const tmpCol = new THREE.Color();
  const WALLS = ['#fde68a', '#fecaca', '#bfdbfe', '#bbf7d0', '#f5f5f4', '#fed7aa', '#e9d5ff', '#fef3c7'];
  const AWNINGS = ['#dc2626', '#16a34a', '#2563eb', '#f97316', '#7c3aed'];

  // ---- the welcome arch with the district, the state and a welcome word; the finish arch
  const region = REGIONS[Math.max(0, Math.min(REGIONS.length - 1, l.part - 1))];
  const word = region.states.find((s) => s.name === l.state)?.welcome ?? 'Welcome';
  const autoColour = region.states.find((s) => s.name === l.state)?.auto ?? '#facc15';
  const archTex = keep(archTexture(word, l.district, l.state));
  const arch = new THREE.Group();
  arch.add(box(0.6, 6, 0.6, mat('#b45309', 0.6), -half - 1.6, 3, 0), box(0.6, 6, 0.6, mat('#b45309', 0.6), half + 1.6, 3, 0));
  const board = new THREE.Mesh(keep(new THREE.PlaneGeometry(half * 2 + 3.8, (half * 2 + 3.8) / 4)), keep(new THREE.MeshBasicMaterial({ map: archTex, side: THREE.DoubleSide, toneMapped: !l.night })));
  board.position.set(0, 6.2, 0); arch.add(board);
  place(arch, 22, 0, 0); scene.add(arch);
  const finish = new THREE.Group();
  finish.add(box(0.5, 5, 0.5, mat('#f97316', 0.6), -half - 1.4, 2.5, 0), box(0.5, 5, 0.5, mat('#f97316', 0.6), half + 1.4, 2.5, 0));
  finish.add(box(half * 2 + 3.3, 0.7, 0.3, mat('#16a34a', 0.6), 0, 5, 0));
  const flag = new THREE.Mesh(keep(new THREE.PlaneGeometry(half * 2, 0.6)), keep(new THREE.MeshLambertMaterial({ map: keep(stripes('#111827', '#f8fafc', 16)) })));
  flag.rotation.x = -Math.PI / 2; flag.position.y = 0.04; finish.add(flag);
  place(finish, l.length, 0, 0); scene.add(finish);

  // ---- scenery for the land, a few dozen pieces moved along with you
  type Prop = { m: THREE.InstancedMesh; gap: number; min: number; spread: number; y: number; scale: [number, number]; both: boolean; side?: number };
  const props: Prop[] = [];
  const addProp = (geo: THREE.BufferGeometry, m: THREE.Material, count: number, gap: number, min: number, spread: number, y: number, scale: [number, number], both = true, side?: number) => {
    const im = new THREE.InstancedMesh(keep(geo), m, low ? Math.ceil(count * 0.5) : count);
    // these pieces are moved along with you, so they must never be culled by their first position
    im.castShadow = !low; im.frustumCulled = false; scene.add(im); props.push({ m: im, gap, min, spread, y, scale, both, side });
  };
  const land = l.land;
  if (land === 'city') {
    // shops and houses in a row along the pavement, each with its own colour, and an awning on its front (same spacing, so each sits on its building)
    // plain painted walls (a picture under them made the colours muddy)
    addProp(new THREE.BoxGeometry(1, 1, 1), keep(paint('#ffffff', tier, { roughness: 0.9 })), 40, 9, half + 3.4, 0, 0, [6, 16]);
    addProp(new THREE.BoxGeometry(2.2, 0.18, 4), mat('#ffffff', 0.8), 40, 9, half + 3.2, 0, 2.8, [1, 1]);
    addProp(new THREE.CylinderGeometry(0.08, 0.1, 6, 6), mat('#475569', 0.5, 0.6), 24, 25, half + 2.2, 0, 3, [1, 1]);
    addProp(new THREE.BoxGeometry(0.6, 0.15, 0.3), l.night ? keep(glowMaterial('#fef9c3', 2.2)) : mat('#e5e7eb', 0.4), 24, 25, half + 1.6, 0, 6, [1, 1]);
  } else if (land === 'coast') {
    addProp(new THREE.CylinderGeometry(0.15, 0.25, 7, 6), mat('#92400e', 0.9), 40, 10, half + 4, 10, 3.5, [0.8, 1.2]);
    addProp(new THREE.ConeGeometry(2.4, 1.6, 7), mat('#15803d', 0.8), 40, 10, half + 4, 10, 7.2, [0.8, 1.2]);
    const sea = new THREE.Mesh(keep(new THREE.PlaneGeometry(900, l.length + 1400)), keep(paint('#0ea5e9', tier, { roughness: 0.12, metalness: 0.1 })));
    sea.rotation.x = -Math.PI / 2; sea.position.set(half + 470, 0.04, -l.length / 2); scene.add(sea);
  } else if (land === 'desert') {
    addProp(new THREE.SphereGeometry(10, seg, 5, 0, Math.PI * 2, 0, Math.PI / 2), keep(surfaceMaterial('sand', tier, { repeat: [3, 3] })), 26, 30, half + 18, 60, 0, [1.5, 3.5]);
    addProp(new THREE.SphereGeometry(0.8, 6, 4), mat('#a3a33a', 0.9), 40, 12, half + 4, 20, 0.4, [0.5, 1.2]);
  } else if (land === 'snow') {
    addProp(new THREE.ConeGeometry(2.2, 8, seg), mat('#1e3a2f', 0.9), 50, 9, half + 5, 25, 4, [0.6, 1.3]);
    addProp(new THREE.SphereGeometry(1.6, 7, 4), keep(surfaceMaterial('snow', tier)), 40, 10, half + 3, 6, 0.2, [0.6, 1.5]);
  } else if (land === 'tea') {
    addProp(new THREE.SphereGeometry(0.7, 7, 4), mat('#16a34a', 0.85), 120, 2.4, half + 3, 30, 0.35, [0.8, 1.2]);
    addProp(new THREE.ConeGeometry(2, 7, seg), mat('#14532d', 0.9), 30, 20, half + 20, 40, 3.5, [0.7, 1.3]);
  } else if (land === 'hills' || land === 'forest') {
    addProp(new THREE.ConeGeometry(2.4, 8, seg), mat(land === 'forest' ? '#14532d' : '#166534', 0.9), 70, 6, half + 4, 30, 4, [0.6, 1.4]);
    addProp(new THREE.SphereGeometry(2.4, 8, 6), mat('#15803d', 0.9), 40, 9, half + 6, 30, 3, [0.7, 1.4]);
  } else {
    // plains and river banks: round trees, electric poles, a field fence
    addProp(new THREE.SphereGeometry(2.6, 8, 6), mat('#4d7c0f', 0.9), 50, 11, half + 6, 40, 4, [0.7, 1.4]);
    addProp(new THREE.CylinderGeometry(0.3, 0.4, 3, 6), mat('#78350f', 0.9), 50, 11, half + 6, 40, 1.5, [0.8, 1.2]);
    addProp(new THREE.CylinderGeometry(0.1, 0.12, 8, 5), mat('#78716c', 0.6), 20, 35, half + 3, 0, 4, [1, 1], false, -1);
    if (land === 'river') { const river = new THREE.Mesh(keep(new THREE.PlaneGeometry(120, l.length + 1400)), keep(paint('#38bdf8', tier, { roughness: 0.1, metalness: 0.15 }))); river.rotation.x = -Math.PI / 2; river.position.set(-half - 70, 0.04, -l.length / 2); scene.add(river); }
  }
  // far hills or skyline
  for (let i = 0; i < (low ? 6 : 12); i++) {
    const far = land === 'city'
      ? new THREE.Mesh(keep(new THREE.BoxGeometry(30, 40 + (i % 4) * 18, 30)), mat(l.night ? '#334155' : '#94a3b8', 0.9))
      : new THREE.Mesh(keep(new THREE.ConeGeometry(120 + (i % 3) * 40, (land === 'snow' || land === 'hills' ? 120 : 50) + (i % 4) * 25, seg)), mat(land === 'snow' ? '#e2e8f0' : land === 'desert' ? '#d6a65c' : '#64748b', 0.95));
    far.position.set((i % 2 ? 1 : -1) * (260 + (i % 5) * 70), land === 'city' ? 20 : 25, -(i * (l.length + 400)) / 12); scene.add(far);
  }

  // ---- vehicles, built once each
  const hornTex = keep(hornTexture());
  const hornMat = keep(new THREE.MeshLambertMaterial({ map: hornTex }));
  const glassMat = keep(paint('#0f172a', tier, { roughness: 0.1, metalness: 0.5 }));
  const lightMat = keep(glowMaterial('#fff7d6', l.night || tier === 'high' ? 2.6 : 1.2));
  const tailMat = keep(glowMaterial('#ef4444', l.night ? 2.4 : 1.1));
  const CAR_COLS = ['#f8fafc', '#dc2626', '#1d4ed8', '#111827', '#9ca3af', '#f59e0b', '#16a34a'];
  function vehicle(kind: VehicleKind, i: number, coming: boolean): THREE.Group {
    const g = new THREE.Group();
    const len = VEHICLE_LEN[kind];
    if (kind === 'auto') {
      g.add(wheel(0, -1.1, 0.28), wheel(0.6, 0.7, 0.28), wheel(-0.6, 0.7, 0.28));
      g.add(box(1.35, 0.7, 2.2, mat(autoColour === '#111827' ? '#111827' : '#16a34a', 0.5, 0.2), 0, 0.72, 0));
      g.add(box(1.42, 0.12, 2.0, mat(autoColour === '#111827' ? '#facc15' : autoColour, 0.6), 0, 2.0, 0.05));
      g.add(box(1.36, 0.9, 0.08, mat('#111827', 0.7), 0, 1.5, 1.05));
    } else if (kind === 'bike') {
      g.add(wheel(0, -0.7, 0.32), wheel(0, 0.7, 0.32));
      g.add(box(0.3, 0.35, 1.3, mat(CAR_COLS[i % CAR_COLS.length], 0.5, 0.3), 0, 0.62, 0));
      g.add(box(0.44, 0.6, 0.3, mat(['#0ea5e9', '#f97316', '#a855f7', '#22c55e'][i % 4], 0.9), 0, 1.3, 0.1));
      const hl = new THREE.Mesh(keep(new THREE.SphereGeometry(0.2, 8, 6)), mat(['#111827', '#dc2626', '#f8fafc'][i % 3], 0.4)); hl.position.set(0, 1.75, 0.1); g.add(hl);
    } else if (kind === 'car') {
      for (const [x, z] of [[-0.8, -1.4], [0.8, -1.4], [-0.8, 1.4], [0.8, 1.4]]) g.add(wheel(x, z, 0.32));
      const col = CAR_COLS[i % CAR_COLS.length];
      g.add(box(1.75, 0.65, len, mat(col, 0.3, 0.4), 0, 0.68, 0));
      g.add(box(1.55, 0.55, len * 0.5, glassMat, 0, 1.28, 0.2));
    } else if (kind === 'bus') {
      for (const z of [-len * 0.35, len * 0.35]) for (const x of [-1.15, 1.15]) g.add(wheel(x, z, 0.5));
      const top = ['#dc2626', '#16a34a', '#1d4ed8', '#f97316'][i % 4];
      g.add(box(2.5, 2.6, len, mat('#f8fafc', 0.5, 0.2), 0, 1.75, 0));
      g.add(box(2.52, 0.6, len, mat(top, 0.5), 0, 1.0, 0));
      g.add(box(2.54, 0.7, len - 1.2, glassMat, 0, 2.3, 0));
    } else if (kind === 'truck') {
      for (const z of [-len * 0.38, len * 0.1, len * 0.38]) for (const x of [-1.1, 1.1]) g.add(wheel(x, z, 0.5));
      g.add(box(2.4, 2.2, 2.2, mat(['#f97316', '#2563eb', '#dc2626', '#eab308'][i % 4], 0.5, 0.2), 0, 1.6, -len / 2 + 1.1));
      g.add(box(2.5, 2.6, len - 2.4, mat(['#eab308', '#16a34a', '#be123c', '#7c3aed'][i % 4], 0.8), 0, 2.0, 1.2));
      const back = new THREE.Mesh(keep(new THREE.PlaneGeometry(2.4, 1.2)), hornMat); back.position.set(0, 2.0, len / 2 + 0.02); g.add(back);
    } else if (kind === 'tractor') {
      g.add(wheel(0.85, 1.0, 0.75), wheel(-0.85, 1.0, 0.75), wheel(0.7, -1.2, 0.4), wheel(-0.7, -1.2, 0.4));
      g.add(box(1.0, 1.0, 2.6, mat('#dc2626', 0.6), 0, 1.0, 0));
      g.add(box(0.35, 0.9, 0.35, mat('#111827', 0.6), 0.35, 1.9, -0.8));
      g.add(box(1.8, 0.8, 2.2, mat('#78350f', 0.9), 0, 0.9, 2.6));
    } else {
      // a bullock cart or camel cart in the desert
      g.add(wheel(0.9, 0.6, 0.7), wheel(-0.9, 0.6, 0.7));
      g.add(box(1.6, 0.3, 2.2, keep(surfaceMaterial('wood', tier)), 0, 0.9, 0.6));
      const ox = box(0.7, 0.8, 1.4, mat(l.land === 'desert' ? '#c08a4a' : '#f5f5f4', 0.9), 0, 0.9, -1.4);
      g.add(ox);
    }
    // lights at the front (headlights) and the back (tail lights)
    if (kind !== 'cart') {
      const fz = -len / 2, bz = len / 2, w = kind === 'bike' ? 0 : kind === 'auto' ? 0.4 : 0.7;
      for (const x of w ? [-w, w] : [0]) { g.add(box(0.18, 0.12, 0.04, lightMat, x, 0.85, fz - 0.03)); g.add(box(0.18, 0.12, 0.04, tailMat, x, 0.85, bz + 0.03)); }
    }
    if (coming) g.rotation.y = Math.PI;
    g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = !low; });
    g.add(blobShadow(kind === 'bike' ? 1 : 2.4, len * 1.1, low ? 1 : 0.6));
    return g;
  }
  const vMeshes = l.vehicles.map((c, i) => { const m = vehicle(c.kind, i, c.v < 0); scene.add(m); return m; });

  // ---- things on the road
  const breakerTex = keep(stripes('#facc15', '#111827', 10));
  for (const h of l.hazards) {
    if (h.kind === 'breaker') { const b = new THREE.Mesh(keep(new THREE.BoxGeometry(half * 2, 0.12, 0.6)), keep(new THREE.MeshLambertMaterial({ map: breakerTex }))); place(b, h.d, 0, 0.06); scene.add(b); continue; }
    const x = laneX(l, h.lane);
    if (h.kind === 'pothole') { const p = new THREE.Mesh(keep(new THREE.CircleGeometry(0.7, 10)), mat('#1c1917', 0.95)); p.rotation.x = -Math.PI / 2; p.position.copy(at(h.d, x, 0.035)); scene.add(p); continue; }
    if (h.kind === 'cow') {
      const g = new THREE.Group();
      g.add(box(0.7, 0.75, 1.8, mat('#f5f5f4', 0.9), 0, 1.1, 0));
      g.add(box(0.45, 0.45, 0.6, mat('#e7e5e4', 0.9), 0, 1.4, -1.1));
      g.add(box(0.06, 0.25, 0.06, mat('#a8a29e', 0.6), -0.18, 1.75, -1.1), box(0.06, 0.25, 0.06, mat('#a8a29e', 0.6), 0.18, 1.75, -1.1));
      for (const lx of [-0.25, 0.25]) for (const lz of [-0.65, 0.65]) g.add(box(0.14, 0.75, 0.14, mat('#d6d3d1', 0.9), lx, 0.38, lz));
      g.add(blobShadow(1.4, 2.2, 0.6));
      place(g, h.d, x, 0); g.rotation.y += Math.PI / 2 * ((h.d | 0) % 2 ? 1 : -1) * 0.4; g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = !low; }); scene.add(g);
      continue;
    }
    // a barricade with cones
    const g = new THREE.Group();
    const bar = new THREE.Mesh(keep(new THREE.BoxGeometry(2.6, 0.5, 0.15)), keep(new THREE.MeshLambertMaterial({ map: keep(stripes('#dc2626', '#f8fafc', 6)) }))); bar.position.y = 0.9; g.add(bar);
    g.add(box(0.12, 0.9, 0.12, mat('#374151', 0.6), -1.1, 0.45, 0), box(0.12, 0.9, 0.12, mat('#374151', 0.6), 1.1, 0.45, 0));
    for (const cx of [-1.3, 1.3]) { const cone = new THREE.Mesh(keep(new THREE.ConeGeometry(0.25, 0.7, 8)), mat('#f97316', 0.6)); cone.position.set(cx, 0.35, 1); g.add(cone); }
    place(g, h.d, x, 0); scene.add(g);
  }
  // chai cups: small glasses of chai that spin, and glow a little
  const cupGeo = keep(new THREE.CylinderGeometry(0.2, 0.15, 0.34, 10));
  const cupMat = keep(paint('#d97706', tier, { roughness: 0.2, metalness: 0.1, emissive: '#b45309', emissiveIntensity: 0.6 }));
  const cups = l.chai.map((c) => { const m = new THREE.Mesh(cupGeo, cupMat); m.position.copy(at(c.d, laneX(l, c.lane), 0.9)); scene.add(m); return m; });

  // ---- you on your bike
  const gear = opts.gear ?? { bike: '#dc2626', helmet: '#f8fafc', jacket: '#1d4ed8', stripe: '#0f172a' };
  const me = new THREE.Group();
  {
    me.add(wheel(0, -0.7, 0.32), wheel(0, 0.7, 0.32));
    me.add(box(0.3, 0.35, 1.3, mat(gear.bike, 0.3, 0.4), 0, 0.62, 0));
    me.add(box(0.36, 0.22, 0.45, mat(gear.bike, 0.3, 0.4), 0, 0.9, -0.2));
    me.add(box(0.34, 0.12, 0.55, mat('#111827', 0.8), 0, 0.85, 0.2));
    me.add(box(0.7, 0.06, 0.06, mat('#9ca3af', 0.3, 0.8), 0, 1.05, -0.55));
    me.add(box(0.2, 0.18, 0.05, lightMat, 0, 0.8, -0.67));
    me.add(box(0.18, 0.1, 0.04, tailMat, 0, 0.8, 0.67));
    me.add(box(0.46, 0.6, 0.3, mat(gear.jacket, 0.9), 0, 1.3, 0.12));
    me.add(box(0.12, 0.45, 0.12, mat(gear.jacket, 0.9), -0.26, 1.2, -0.2), box(0.12, 0.45, 0.12, mat(gear.jacket, 0.9), 0.26, 1.2, -0.2));
    me.add(box(0.14, 0.5, 0.16, mat('#1f2937', 0.9), -0.2, 0.75, 0.1), box(0.14, 0.5, 0.16, mat('#1f2937', 0.9), 0.2, 0.75, 0.1));
    const helmet = new THREE.Mesh(keep(new THREE.SphereGeometry(0.22, seg, 8)), mat(gear.helmet, 0.25, 0.2)); helmet.position.set(0, 1.78, 0.08); me.add(helmet);
    me.add(box(0.3, 0.1, 0.04, glassMat, 0, 1.76, -0.13));
    me.add(box(0.05, 0.05, 0.42, mat(gear.stripe ?? '#0f172a', 0.5), 0, 1.99, 0.08));
    me.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = !low; });
    me.add(blobShadow(1.1, 2.2, low ? 1 : 0.6));
  }
  scene.add(me);
  const head = l.night ? new THREE.SpotLight('#fff7d6', 80, 90, 0.5, 0.6, 1.2) : null;
  if (head) { scene.add(head); scene.add(head.target); }
  const rain = l.wet ? particles(tier, { count: 1200, area: 60, height: 20, color: '#cbd5e1', size: 0.08, speed: 22 }) : null;
  if (rain) scene.add(rain.points);
  const dust = l.land === 'desert' && !low ? particles(tier, { count: 300, area: 50, height: 4, color: '#e7c48a', size: 0.12, speed: 1.5, dust: true }) : null;
  if (dust) scene.add(dust.points);

  let w = 0, h = 0;
  let glow: Glow | null = null;
  const resize = () => {
    const nw = opts.size?.w ?? canvas.clientWidth, nh = opts.size?.h ?? canvas.clientHeight;
    if (!nw || !nh || (nw === w && nh === h)) return;
    w = nw; h = nh;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (!opts.size) { if (!glow) glow = createGlow(renderer, scene, camera, tier, { strength: l.night ? 0.7 : 0.35, threshold: 0.9 }); glow?.setSize(w, h); }
  };
  resize();
  let lastT = 0, seen = 0, lastX = 0;

  return {
    render(st, t) {
      resize();
      const dt = Math.min(0.05, Math.max(0, t - lastT)); lastT = t;
      for (; seen < st.log.length; seen++) {
        const e = st.log[seen];
        if (e.what === 'jolt' || e.what === 'breaker') feel.shake(0.18);
        if (e.what === 'hit' || e.what === 'animal') feel.shake(0.4);
        if (e.what === 'chai' && e.n !== undefined && cups[e.n]) cups[e.n].visible = false;
      }
      // you: lean into a lane change
      const lean = (st.x - lastX) / Math.max(dt, 0.001); lastX = st.x;
      place(me, st.d, st.x, 0);
      me.rotation.z = Math.max(-0.35, Math.min(0.35, -lean * 0.05));
      // vehicles: only the ones near you are drawn
      l.vehicles.forEach((c, i) => {
        const cd = vehicleAt(c, st.f), m = vMeshes[i];
        const near = cd > st.d - 40 && cd < st.d + 260;
        m.visible = near;
        if (near) { place(m, cd, laneX(l, c.lane), 0); if (c.v < 0) m.rotation.y += Math.PI; }
      });
      for (const c of cups) if (c.visible) c.rotation.y += dt * 3;
      // lane dashes and scenery near you
      const base = Math.floor(st.d / 8) * 8;
      for (const dsh of dashes) {
        for (let i = 0; i < dsh.m.count; i++) { const d = base - 40 + i * 8; dummy.position.copy(at(d, dsh.side, 0.04)); dummy.rotation.set(0, -Math.atan(slope(d)), 0); dummy.scale.setScalar(1); dummy.updateMatrix(); dsh.m.setMatrixAt(i, dummy.matrix); }
        dsh.m.instanceMatrix.needsUpdate = true;
      }
      for (const p of props) {
        const pb = Math.floor(st.d / p.gap) * p.gap;
        for (let i = 0; i < p.m.count; i++) {
          const k = Math.floor(pb / p.gap) + i, hsh = Math.imul((k + (p.gap * 131 | 0)) ^ 0x27d4eb2d, 2654435761) >>> 0;
          const d = pb - 30 + i * p.gap + ((hsh >>> 8) % Math.max(1, Math.floor(p.gap * 0.6)));
          const sd = p.side ?? (p.both ? (hsh & 1 ? 1 : -1) : 1);
          const off = sd * (p.min + ((hsh >>> 4) % 1000) / 1000 * p.spread);
          const sc = p.scale[0] + ((hsh >>> 12) % 100) / 100 * (p.scale[1] - p.scale[0]);
          dummy.position.copy(at(d, off, p.y * (p.scale[0] === p.scale[1] ? 1 : sc)));
          dummy.rotation.set(0, (hsh % 628) / 100, 0);
          if (land === 'city' && p.y === 0) {
            const wd = 6 + (hsh % 5);
            dummy.position.copy(at(d, sd * (half + 3.4 + wd / 2), sc / 2)); dummy.scale.set(wd, sc, 6 + ((hsh >>> 3) % 4)); dummy.rotation.set(0, -Math.atan(slope(d)), 0);
            p.m.setColorAt(i, tmpCol.set(WALLS[(hsh >>> 5) % WALLS.length]));
          } else if (land === 'city' && p.y === 2.8) {
            // fixed to the wall and sloping down towards the road, like a real shop awning
            dummy.position.copy(at(d, sd * (half + 3.4 - 1.0), 2.75)); dummy.scale.setScalar(1); dummy.rotation.set(0, -Math.atan(slope(d)), sd * 0.3);
            p.m.setColorAt(i, tmpCol.set(AWNINGS[(hsh >>> 9) % AWNINGS.length]));
          }
          else dummy.scale.setScalar(sc);
          dummy.updateMatrix(); p.m.setMatrixAt(i, dummy.matrix);
        }
        p.m.instanceMatrix.needsUpdate = true;
        if (p.m.instanceColor) p.m.instanceColor.needsUpdate = true;
      }
      // the camera behind and above you, widening a little with speed
      const cp = at(st.d - 9, st.x * 0.6, 4.2);
      camera.position.copy(cp);
      camera.lookAt(at(st.d + 18, st.x * 0.8, 1.2));
      feel.apply(camera, dt, st.v / Math.max(1, l.top), 10);
      lights.follow(me.position.x, 0, me.position.z - 10);
      if (head) { head.position.copy(at(st.d, st.x, 1.4)); head.target.position.copy(at(st.d + 30, st.x, 0)); }
      rain?.update(dt, camera.position.x, 0, camera.position.z - 20);
      dust?.update(dt, camera.position.x, 0, camera.position.z - 15);
      if (glow) glow.render(); else renderer.render(scene, camera);
    },
    resize,
    dispose() {
      glow?.dispose(); rain?.dispose(); dust?.dispose(); env?.dispose();
      disposables.forEach((d) => { try { d.dispose(); } catch { /* ignore */ } });
      renderer.dispose();
    },
  };
}
