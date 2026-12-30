/**
 * Bullet Train Sprint in 3D (Three.js / WebGL): the train seen from behind
 * and a little above, racing along a made-up line with platforms, stop
 * marks, speed boards, signals, tunnels, slopes, rain and night. Downloaded
 * only when the game opens. It only DRAWS: every rule is in sim.ts, so the
 * server's replays never depend on anything here.
 *
 * Built on the shared look kit (lib/look3d): filmic colours, light for each
 * line's time of day, surfaces drawn in code (grass, sand, ballast, concrete,
 * platform tiles), a glossy train that reflects the sky, glowing headlights
 * and signals (glow on Best), shadows on Normal and Best.
 *
 * The line now really bends where a speed limit is (the rules only count
 * metres along the line, so bending the picture changes nothing in play).
 * Metres along the line (x in the rules) run into the screen (−z here), and
 * the line moves sideways by bend(x).
 */
import * as THREE from 'three';
import { FPS, isRed, type BulletState, type LineDef } from './sim';
import { lineLook, stationName } from './lines';
import { setupRenderer, type Tier } from '../look3d/base';
import { addLights, type TimeOfDay } from '../look3d/light';
import { paint, surfaceMaterial } from '../look3d/textures';
import { glowMaterial, particles, skyEnvironment } from '../look3d/fx';
import { createGlow, type Glow } from '../look3d/post';

export interface RenderOptions { quality: 'low' | 'medium' | 'high'; size?: { w: number; h: number }; paint?: { body: string; stripe: string; nose: string } }
export interface Renderer { render(st: BulletState, t: number): void; resize(): void; dispose(): void }

export const CAR_LEN = 25;
const CARS = 4;
/** Each line's time of day (line 1 … 10); night and rain lines override it. */
const LINE_TIME: TimeOfDay[] = ['noon', 'golden', 'noon', 'afternoon', 'dawn', 'monsoon', 'night', 'noon', 'morning', 'golden'];

/** a number on a white board, for speed limits */
function limitTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fill();
  g.lineWidth = 12; g.strokeStyle = '#dc2626'; g.stroke();
  g.fillStyle = '#111827'; g.font = 'bold 52px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** a station name board */
function nameTexture(text: string, bg: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#ffffff'; g.font = 'bold 58px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 66, 480);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function create3D(canvas: HTMLCanvasElement, l: LineDef, opts: RenderOptions): Renderer {
  const look = lineLook(l.line);
  const tier: Tier = opts.quality;
  const low = tier === 'low';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, preserveDrawingBuffer: !!opts.size });
  setupRenderer(renderer, { tier });
  const scene = new THREE.Scene();
  const time: TimeOfDay = l.night ? 'night' : l.rain ? 'monsoon' : LINE_TIME[(l.line - 1) % LINE_TIME.length];
  const lights = addLights(scene, time, tier, 60);
  renderer.toneMappingExposure = lights.preset.exposure;
  const sky = l.night ? '#0b1026' : l.rain ? '#64748b' : time === 'golden' ? '#fdba74' : time === 'dawn' ? '#fbcfe8' : look.sky;
  scene.background = new THREE.Color(sky);
  scene.fog = new THREE.Fog(sky, l.night ? 120 : l.rain ? 260 : 500, l.night ? 700 : l.rain ? 900 : 1600);
  const env = skyEnvironment(renderer, tier, sky, sky, look.ground, { dir: lights.preset.key[2], color: lights.preset.key[0] });
  if (env) scene.environment = env;
  const camera = new THREE.PerspectiveCamera(55, 1, 0.5, 2200);
  const seg = low ? 6 : 14;
  const len = (l.stops[l.stops.length - 1] ?? 2000) + 600;
  const end = len + 1500;
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };
  const mats = new Map<string, THREE.Material>();
  const mat = (c: string, rough = 0.8, metal = 0) => { const k = `${c}:${rough}:${metal}`; let m = mats.get(k); if (!m) { m = keep(paint(c, tier, { roughness: rough, metalness: metal })); mats.set(k, m); } return m; };

  // ---- the bend: the line moves sideways through each speed-limit zone (alternating left and right)
  const bends = l.limits.map((z, i) => ({ a: z.from - 120, b: z.to + 120, amp: (i % 2 ? 1 : -1) * Math.min(80, Math.max(25, (z.to - z.from) * 0.1)) }));
  const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  const bend = (d: number) => { let x = 0; for (const b of bends) x += b.amp * smooth((d - b.a) / (b.b - b.a)); return x; };
  const slope = (d: number) => (bend(d + 2) - bend(d - 2)) / 4;
  /** a point beside the line: `side` metres right of it, at height y, `d` metres along */
  const at = (d: number, side: number, y: number) => { const k = slope(d), n = Math.sqrt(1 + k * k); return new THREE.Vector3(bend(d) + side / n, y, -d + (side * k) / n); };
  const place = (o: THREE.Object3D, d: number, side: number, y: number) => { o.position.copy(at(d, side, y)); o.rotation.y = -Math.atan(slope(d)); };
  /** a flat strip along the line from d0 to d1, between `s0` and `s1` metres to the side, at height y */
  const ribbon = (d0: number, d1: number, s0: number, s1: number, y: number, m: THREE.Material, step = 8) => {
    const pos: number[] = [], idx: number[] = [], uv: number[] = [];
    let n = 0;
    for (let d = d0; d < d1; d += step) {
      const e = Math.min(d1, d + step);
      for (const dd of [d, e]) for (const s of [s0, s1]) { const p = at(dd, s, y); pos.push(p.x, p.y, p.z); uv.push(s === s0 ? 0 : 1, dd / 10); }
      // counter-clockwise seen from above, so the strip faces up
      idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); n += 4;
    }
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; scene.add(mesh); return mesh;
  };

  // ---- ground and the track
  const groundKind = l.line === 3 ? 'sand' : l.line === 7 ? 'soil' : 'grass';
  const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(1600, end + 1500)), keep(surfaceMaterial(groundKind, tier, { repeat: [200, (end + 1500) / 8], tint: groundKind === 'grass' ? '#' + new THREE.Color(look.ground).lerp(new THREE.Color('#ffffff'), 0.35).getHexString() : '#ffffff' })));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.05, -end / 2 + 600); ground.receiveShadow = true; scene.add(ground);
  ribbon(-600, end, -3.2, 3.2, 0.25, keep(surfaceMaterial('ballast', tier, { repeat: [3, 1] })), 10);
  const railMat = mat('#d4d4d8', 0.3, 0.8);
  for (const side of [-0.72, 0.72]) ribbon(-600, end, side - 0.05, side + 0.05, 0.42, railMat, 10);
  // sleepers, line-side masts and trees are a few dozen pieces moved along with the train
  const sleepers = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(2.6, 0.12, 0.3)), keep(surfaceMaterial('concrete', tier)), low ? 150 : 300);
  sleepers.receiveShadow = true; sleepers.frustumCulled = false; scene.add(sleepers);
  const masts = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(0.3, 8, 0.3)), mat('#9ca3af', 0.5, 0.6), 30);
  masts.castShadow = !low; masts.frustumCulled = false; scene.add(masts);
  const arms = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(3, 0.15, 0.15)), mat('#9ca3af', 0.5, 0.6), 30);
  arms.frustumCulled = false; scene.add(arms);
  const treeGeo = keep(l.line === 3 ? new THREE.CylinderGeometry(0.6, 0.8, 5, 6) : new THREE.ConeGeometry(3, 9, seg));
  const trees = new THREE.InstancedMesh(treeGeo, mat(l.line === 3 ? '#4d7c0f' : look.far, 0.9), l.line === 3 ? 20 : low ? 40 : 90);
  trees.castShadow = !low; trees.frustumCulled = false; scene.add(trees);
  const trunks = new THREE.InstancedMesh(keep(new THREE.CylinderGeometry(0.35, 0.45, 2.5, 6)), mat('#78350f', 0.9), trees.count);
  trunks.frustumCulled = false; scene.add(trunks);
  const dummy = new THREE.Object3D();

  // ---- each line's own scenery: the sea beside the coastal line, dunes in the desert, rivers under the bridges
  if (l.line === 2 || l.line === 10) {
    const sea = new THREE.Mesh(keep(new THREE.PlaneGeometry(900, end + 3000)), keep(paint('#0ea5e9', tier, { roughness: 0.15, metalness: 0.1 })));
    sea.rotation.x = -Math.PI / 2; sea.position.set(480, 0.05, -end / 2); scene.add(sea);
    const beach = new THREE.Mesh(keep(new THREE.PlaneGeometry(60, end + 3000)), keep(surfaceMaterial('sand', tier, { repeat: [8, (end + 3000) / 8] })));
    beach.rotation.x = -Math.PI / 2; beach.position.set(15 + 30 + 0, 0.02, -end / 2); scene.add(beach);
  }
  if (l.line === 3) {
    for (let i = 0; i < (low ? 10 : 24); i++) {
      const dune = new THREE.Mesh(keep(new THREE.SphereGeometry(30 + (i % 4) * 12, seg, 6, 0, Math.PI * 2, 0, Math.PI / 2)), keep(surfaceMaterial('sand', tier, { repeat: [4, 4] })));
      dune.scale.y = 0.35; dune.position.set((i % 2 ? 1 : -1) * (60 + (i % 5) * 50), 0, -(i * (len / 24))); scene.add(dune);
    }
  }
  if (l.line === 4 || l.line === 9) {
    for (const z of l.limits) {
      const mid = (z.from + z.to) / 2;
      const river = new THREE.Mesh(keep(new THREE.PlaneGeometry(1600, z.to - z.from)), keep(paint('#38bdf8', tier, { roughness: 0.1, metalness: 0.15 })));
      river.rotation.x = -Math.PI / 2; river.position.set(0, 0.03, -mid); scene.add(river);
      for (let x = z.from; x <= z.to; x += 50) {
        const pier = new THREE.Mesh(keep(new THREE.BoxGeometry(5, 6, 2)), keep(surfaceMaterial('concrete', tier, { repeat: [2, 2] })));
        place(pier, x, 0, -2.8); scene.add(pier);
      }
    }
  }
  // busy junctions: more tracks beside yours, with other trains standing on them
  if (l.line === 8 || l.line === 10) {
    const bed2 = keep(surfaceMaterial('ballast', tier, { repeat: [2, 1] }));
    for (const side of [-1, 1]) for (let k = 1; k <= 2; k++) {
      const x0 = side * (7 + k * 4.5);
      ribbon(-600, end, x0 - 2.5, x0 + 2.5, 0.2, bed2, 20);
      for (let z = 800 * k; z < len; z += 1_700) {
        const other = new THREE.Mesh(keep(new THREE.BoxGeometry(3, 3.2, 70)), mat(k === 1 ? '#fbbf24' : '#94a3b8', 0.4, 0.3));
        place(other, z + side * 300, x0, 2); other.castShadow = !low; scene.add(other);
      }
    }
  }
  // far hills
  for (let i = 0; i < (low ? 6 : 12); i++) {
    const h = new THREE.Mesh(keep(new THREE.ConeGeometry(120 + (i % 3) * 60, 80 + (i % 4) * 40, seg)), mat(look.far, 0.95));
    h.position.set((i % 2 ? 1 : -1) * (400 + (i % 5) * 90), 20, -(i * 420)); scene.add(h);
  }

  // ---- platforms with a stop mark, a name board, a roof and people waiting at each station
  const marks: THREE.Mesh[] = [];
  const platMat = keep(surfaceMaterial('tiles', tier, { repeat: [2, 46] }));
  const edgeMat = keep(surfaceMaterial('tactile', tier, { repeat: [1, 230] }));
  const roofMat = keep(surfaceMaterial('tin', tier, { tint: look.color, repeat: [2, 20] }));
  const crowdMat = mat('#e5e7eb', 0.8);
  l.stops.forEach((stopAt, si) => {
    const plat = new THREE.Mesh(keep(new THREE.BoxGeometry(5, 1.1, 230)), platMat);
    place(plat, stopAt - 105, -5.6, 0.55); plat.receiveShadow = true; scene.add(plat);
    const edge = new THREE.Mesh(keep(new THREE.BoxGeometry(0.5, 0.02, 230)), edgeMat);
    place(edge, stopAt - 105, -3.4, 1.12); scene.add(edge);
    const roof = new THREE.Mesh(keep(new THREE.BoxGeometry(6, 0.3, 120)), roofMat);
    place(roof, stopAt - 60, -6, 5); roof.castShadow = !low; scene.add(roof);
    for (let k = 0; k < 6; k++) { const col = new THREE.Mesh(keep(new THREE.BoxGeometry(0.3, 4, 0.3)), mat('#64748b', 0.5, 0.5)); place(col, stopAt - 10 - k * 20, -8, 3); scene.add(col); }
    const mark = new THREE.Mesh(keep(new THREE.BoxGeometry(5, 0.04, 0.6)), keep(new THREE.MeshBasicMaterial({ color: '#22c55e', toneMapped: false })));
    place(mark, stopAt, -5.6, 1.13); scene.add(mark); marks.push(mark);
    const pole = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.08, 0.08, 4, 6)), mat('#111827', 0.5));
    place(pole, stopAt, -3.6, 2); scene.add(pole);
    const sign = new THREE.Mesh(keep(new THREE.BoxGeometry(1.4, 0.9, 0.1)), keep(new THREE.MeshBasicMaterial({ color: '#16a34a' })));
    place(sign, stopAt, -3.6, 4.2); scene.add(sign);
    const nt = keep(nameTexture(stationName(l.id * 7 + si), look.color));
    const board = new THREE.Mesh(keep(new THREE.PlaneGeometry(6, 1.5)), keep(new THREE.MeshBasicMaterial({ map: nt, side: THREE.DoubleSide, toneMapped: !l.night })));
    place(board, stopAt - 45, -6, 3.9); board.rotation.y += Math.PI / 2; scene.add(board);
    // people waiting on the platform (simple figures, drawn in one batch)
    const n = low ? 10 : 26;
    const crowd = new THREE.InstancedMesh(keep(new THREE.CapsuleGeometry(0.25, 1.0, 3, 6)), crowdMat, n);
    const cols = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#0ea5e9', '#a855f7', '#ec4899', '#f8fafc'];
    for (let i = 0; i < n; i++) {
      const hsh = Math.imul((l.id * 131 + si * 17 + i) ^ 0x9e3779b9, 2654435761) >>> 0;
      dummy.position.copy(at(stopAt - 15 - (hsh % 180), -5.2 - ((hsh >>> 8) % 30) / 10, 1.85)); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
      crowd.setMatrixAt(i, dummy.matrix); crowd.setColorAt(i, new THREE.Color(cols[hsh % cols.length]));
    }
    crowd.castShadow = !low; scene.add(crowd);
    if (l.night) {
      const lamp = new THREE.PointLight('#fde68a', 30, 90, 1.5); lamp.position.copy(at(stopAt - 50, -6, 4.5)); scene.add(lamp);
      const tube = new THREE.Mesh(keep(new THREE.BoxGeometry(0.15, 0.1, 100)), keep(glowMaterial('#fef9c3', 2)));
      place(tube, stopAt - 60, -5.5, 4.75); scene.add(tube);
    }
  });
  // speed boards before each limit, and red-white kerbs along the curve itself
  const kerbMat = mat('#ef4444', 0.6);
  for (const z of l.limits) {
    const tex = keep(limitTexture(String(Math.round(z.limit * 3.6))));
    const b = new THREE.Mesh(keep(new THREE.CircleGeometry(1.1, seg)), keep(new THREE.MeshBasicMaterial({ map: tex })));
    place(b, z.from - 300, 3.4, 3.2); scene.add(b);
    const p = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.06, 0.06, 3, 5)), mat('#374151', 0.5));
    place(p, z.from - 300, 3.4, 1.5); scene.add(p);
    ribbon(z.from, z.to, 3.0, 3.5, 0.3, kerbMat, 6);
  }
  // signals: red until their time, then green (the lamp glows on Best)
  const lamps: { s: LineDef['signals'][number]; m: THREE.MeshBasicMaterial }[] = [];
  for (const sg of l.signals) {
    const p = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.1, 0.1, 6, 6)), mat('#111827', 0.5));
    place(p, sg.at, 3, 3); scene.add(p);
    const head = new THREE.Mesh(keep(new THREE.BoxGeometry(0.8, 1.6, 0.5)), mat('#1f2937', 0.5));
    place(head, sg.at, 3, 6.4); scene.add(head);
    const m = keep(new THREE.MeshBasicMaterial({ color: '#ef4444', toneMapped: false }));
    const lamp = new THREE.Mesh(keep(new THREE.SphereGeometry(0.35, seg, 8)), m);
    place(lamp, sg.at - 0.3, 3, 6.4); scene.add(lamp);
    lamps.push({ s: sg, m });
  }
  // tunnels
  for (const tn of l.tunnels) {
    const mid = (tn.from + tn.to) / 2;
    const tube = new THREE.Mesh(keep(new THREE.CylinderGeometry(7, 7, tn.to - tn.from, seg, 1, true, 0, Math.PI)), keep(surfaceMaterial('concrete', tier, { repeat: [6, (tn.to - tn.from) / 10], side: THREE.DoubleSide, tint: '#78716c' })));
    tube.rotation.z = Math.PI / 2; tube.rotation.y = Math.PI / 2; tube.rotation.x = Math.PI / 2;
    tube.position.copy(at(mid, 0, 0)); scene.add(tube);
    const hill = new THREE.Mesh(keep(new THREE.BoxGeometry(40, 18, tn.to - tn.from)), keep(surfaceMaterial('laterite', tier, { repeat: [4, (tn.to - tn.from) / 20], tint: look.far })));
    place(hill, mid, 0, 16); scene.add(hill);
    if (!low) for (let k = tn.from; k < tn.to; k += 60) { const lt = new THREE.Mesh(keep(new THREE.BoxGeometry(0.3, 0.15, 1.2)), keep(glowMaterial('#fde68a', 1.8))); place(lt, k, 5.5, 4); scene.add(lt); }
  }
  // slopes are shown as the land rising or falling beside the line
  for (const gr of l.grades) {
    const bank = new THREE.Mesh(keep(new THREE.BoxGeometry(30, 6, gr.to - gr.from)), keep(surfaceMaterial(groundKind, tier, { repeat: [4, (gr.to - gr.from) / 10], tint: look.far })));
    place(bank, (gr.from + gr.to) / 2, gr.g > 0 ? 22 : -22, 3); bank.receiveShadow = true; scene.add(bank);
  }

  // ---- the train: a long glossy nose and four cars behind it, with glowing headlights
  const pnt = opts.paint ?? { body: '#f8fafc', stripe: look.color, nose: '#e2e8f0' };
  const train = new THREE.Group();
  const bodyMat = keep(paint(pnt.body, tier, { roughness: 0.22, metalness: 0.35 })), stripeMat = keep(paint(pnt.stripe, tier, { roughness: 0.3, metalness: 0.2 }));
  const glassMat = keep(paint('#0f172a', tier, { roughness: 0.05, metalness: 0.6 }));
  for (let i = 0; i < CARS; i++) {
    const car = new THREE.Mesh(keep(new THREE.BoxGeometry(3.2, 3.4, CAR_LEN - 0.6)), bodyMat);
    car.position.set(0, 2.2, i * CAR_LEN + CAR_LEN / 2); train.add(car);
    const st = new THREE.Mesh(keep(new THREE.BoxGeometry(3.25, 0.35, CAR_LEN - 0.6)), stripeMat);
    st.position.set(0, 1.6, i * CAR_LEN + CAR_LEN / 2); train.add(st);
    const win = new THREE.Mesh(keep(new THREE.BoxGeometry(3.26, 0.6, CAR_LEN - 2)), glassMat);
    win.position.set(0, 2.8, i * CAR_LEN + CAR_LEN / 2); train.add(win);
    const roofBox = new THREE.Mesh(keep(new THREE.BoxGeometry(2.6, 0.25, CAR_LEN - 3)), mat('#cbd5e1', 0.4, 0.5));
    roofBox.position.set(0, 4.0, i * CAR_LEN + CAR_LEN / 2); train.add(roofBox);
    for (const bz of [3, CAR_LEN - 3]) { const bogie = new THREE.Mesh(keep(new THREE.BoxGeometry(2.6, 0.6, 2.4)), mat('#1f2937', 0.6, 0.4)); bogie.position.set(0, 0.6, i * CAR_LEN + bz); train.add(bogie); }
  }
  const nose = new THREE.Mesh(keep(new THREE.SphereGeometry(1.7, seg, 10)), keep(paint(pnt.nose, tier, { roughness: 0.2, metalness: 0.35 })));
  nose.scale.set(1, 1, 4); nose.position.set(0, 2, 2.5); train.add(nose);
  const glass = new THREE.Mesh(keep(new THREE.SphereGeometry(1.0, seg, 8)), glassMat);
  glass.scale.set(1.2, 0.5, 2); glass.position.set(0, 3.1, 1.5); train.add(glass);
  for (const hx of [-0.7, 0.7]) { const hl = new THREE.Mesh(keep(new THREE.SphereGeometry(0.18, 8, 6)), keep(glowMaterial('#fffbeb', l.night || tier === 'high' ? 3 : 1.4))); hl.position.set(hx, 1.6, -3.6); train.add(hl); }
  train.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = !low; });
  scene.add(train);
  const head = new THREE.SpotLight('#fffbeb', l.night ? 60 : 0, 260, 0.35, 0.5, 1.2);
  head.position.set(0, 2, -2); head.target.position.set(0, 0, -80); train.add(head); train.add(head.target);

  // rain falls around the camera
  const rain = l.rain ? particles(tier, { count: 1400, area: 90, height: 40, color: '#cbd5e1', size: 0.25, speed: 50 }) : null;
  if (rain) scene.add(rain.points);

  let w = 0, h = 0;
  let glow: Glow | null = null;
  const resize = () => {
    w = opts.size?.w ?? canvas.clientWidth; h = opts.size?.h ?? canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix();
    if (!opts.size && w > 0 && h > 0) { if (!glow) glow = createGlow(renderer, scene, camera, tier, { strength: l.night ? 0.7 : 0.35, threshold: 0.9 }); glow?.setSize(w, h); }
  };
  resize();
  const ro = opts.size ? null : new ResizeObserver(resize);
  ro?.observe(canvas);
  let lastT = 0;

  return {
    render(st, t) {
      const dt = Math.min(0.05, Math.max(0, t - lastT)); lastT = t;
      place(train, st.x, 0, 0);
      const kmh = st.v * 3.6;
      // the camera sits behind and above the train, following the bend; it pulls back and widens a little with speed
      camera.fov = 52 + Math.min(16, kmh / 22);
      camera.updateProjectionMatrix();
      // a three-quarter view from behind and to the side, so the train reads as a train and not a white bar
      const back = 24 + Math.min(12, kmh / 25);
      const cp = at(st.x - back, 9, 9.5 + Math.min(3, kmh / 120));
      camera.position.copy(cp);
      const lk = at(st.x + 70, 0, 2.5);
      camera.lookAt(lk);
      lights.follow(train.position.x, 0, train.position.z - 20);
      // move the repeating pieces into view
      const base = Math.floor(st.x / 2) * 2;
      for (let i = 0; i < sleepers.count; i++) { const d = base - 40 + i * 2; dummy.position.copy(at(d, 0, 0.32)); dummy.rotation.set(0, -Math.atan(slope(d)), 0); dummy.scale.setScalar(1); dummy.updateMatrix(); sleepers.setMatrixAt(i, dummy.matrix); }
      sleepers.instanceMatrix.needsUpdate = true;
      const mb = Math.floor(st.x / 60) * 60;
      for (let i = 0; i < masts.count; i++) {
        const d = mb - 60 + i * 60;
        dummy.position.copy(at(d, 2.6, 4)); dummy.rotation.set(0, -Math.atan(slope(d)), 0); dummy.updateMatrix(); masts.setMatrixAt(i, dummy.matrix);
        dummy.position.copy(at(d, 1.3, 7.2)); dummy.updateMatrix(); arms.setMatrixAt(i, dummy.matrix);
      }
      masts.instanceMatrix.needsUpdate = true; arms.instanceMatrix.needsUpdate = true;
      const tb = Math.floor(st.x / 25) * 25;
      for (let i = 0; i < trees.count; i++) {
        const k = Math.floor(tb / 25) + i, hsh = Math.imul(k ^ 0x27d4eb2d, 2654435761) >>> 0;
        const d = tb - 50 + i * 25 + ((hsh >>> 8) % 20), side = (hsh & 1 ? 1 : -1) * (14 + (hsh % 60)), sc = 0.7 + ((hsh >>> 4) % 6) / 10;
        dummy.rotation.set(0, 0, 0);
        dummy.position.copy(at(d, side, l.line === 3 ? 2.5 : 4.5 + 1.2)); dummy.scale.setScalar(sc); dummy.updateMatrix(); trees.setMatrixAt(i, dummy.matrix);
        dummy.position.copy(at(d, side, 1.2)); dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix); dummy.scale.setScalar(1);
      }
      trees.instanceMatrix.needsUpdate = true; trunks.instanceMatrix.needsUpdate = true;
      for (const lp of lamps) lp.m.color.set(isRed(lp.s, st.f) ? '#ff3b3b' : '#22ff7a');
      marks.forEach((m, i) => { (m.material as THREE.MeshBasicMaterial).color.set(i < st.stop ? '#94a3b8' : i === st.stop ? (((t * 2) | 0) % 2 ? '#22c55e' : '#86efac') : '#22c55e'); });
      rain?.update(dt, camera.position.x, 0, camera.position.z - 30);
      // a little sway at speed
      train.rotation.z = Math.min(0.01, kmh / 30000) * (((st.f / FPS) * 3) % 2 < 1 ? 1 : -1) * 0.3;
      if (glow) glow.render(); else renderer.render(scene, camera);
    },
    resize,
    dispose() {
      ro?.disconnect();
      glow?.dispose();
      rain?.dispose();
      env?.dispose();
      disposables.forEach((d) => { try { d.dispose(); } catch { /* ignore */ } });
      renderer.dispose();
    },
  };
}
