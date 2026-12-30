/**
 * Chandrayaan Rover Run in 3D (Three.js / WebGL): grey Moon ground with
 * made-up craters, boulders and slopes, long shadows from a low Sun, the
 * Earth low in a black sky, the lander, the samples and your six-wheeled
 * rover. Two cameras: behind the rover, and a map view from above.
 * Downloaded only when the game opens. It only DRAWS: every rule is in
 * sim.ts.
 *
 * Since the look round it uses the shared look kit (lib/look3d): one hard,
 * low Sun with crisp shadows (no blue sky light: the Moon has no air),
 * textured regolith with fine bumps, shiny gold foil on the lander, solar
 * cells on the panels, a textured Earth, a glowing arrow to the next sample
 * or home, and a glow pass on Best. The start and result cameras keep the
 * lander out of the way.
 */
import * as THREE from 'three';
import type { RoverLevel, RoverState } from './sim';
import { regionOf } from './regions';
import { setupRenderer, type Tier } from '../look3d/base';
import { addLights } from '../look3d/light';
import { paint, surfaceMaterial } from '../look3d/textures';
import { blobShadow, glowMaterial, skyEnvironment } from '../look3d/fx';
import { createGlow, type Glow } from '../look3d/post';

/** a made-up Earth: oceans, patches of land, white clouds and ice caps (no real map) */
function earthTexture(seed: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d')!;
  const sea = g.createLinearGradient(0, 0, 0, 256); sea.addColorStop(0, '#1e40af'); sea.addColorStop(0.5, '#2563eb'); sea.addColorStop(1, '#1e3a8a');
  g.fillStyle = sea; g.fillRect(0, 0, 512, 256);
  let a = seed * 7 + 3; const rnd = () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; };
  for (let i = 0; i < 14; i++) {
    const x = rnd() * 512, y = 40 + rnd() * 176, r = 18 + rnd() * 42;
    g.fillStyle = ['#15803d', '#4d7c0f', '#a16207', '#65a30d'][i % 4];
    g.beginPath(); for (let k = 0; k < 12; k++) { const t = (k / 12) * Math.PI * 2, rr = r * (0.6 + rnd() * 0.6); g.lineTo(x + Math.cos(t) * rr * 1.4, y + Math.sin(t) * rr); } g.fill();
  }
  g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(0, 0, 512, 14); g.fillRect(0, 242, 512, 14);
  g.fillStyle = 'rgba(255,255,255,0.45)';
  for (let i = 0; i < 40; i++) { g.beginPath(); g.ellipse(rnd() * 512, rnd() * 256, 10 + rnd() * 40, 3 + rnd() * 6, 0, 0, Math.PI * 2); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** solar cells: dark blue squares with thin silver lines */
function cellsTexture(color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = color; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(203,213,225,0.7)'; g.lineWidth = 2;
  for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16, 128); g.stroke(); g.beginPath(); g.moveTo(0, i * 16); g.lineTo(128, i * 16); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export interface RenderOptions { quality: 'low' | 'medium' | 'high'; size?: { w: number; h: number }; view?: 'chase' | 'top'; body?: string; panel?: string; wheel?: string }
export interface Renderer { render(st: RoverState, t: number): void; setView(v: 'chase' | 'top'): void; resize(): void; dispose(): void }

/** the ground's height, for drawing only: bowls for craters, gentle mounds for slopes */
export function heightAt(l: RoverLevel, x: number, z: number): number {
  let h = 0;
  for (const zn of l.zones) {
    const dx = x - zn.x, dz = z - zn.z, q = (dx * dx + dz * dz) / (zn.r * zn.r);
    if (zn.kind === 'steep' && q < 2.25) h += q < 1 ? -zn.r * 0.55 * (1 - q) + zn.r * 0.12 : zn.r * 0.12 * (2.25 - q) / 1.25;
    if (zn.kind === 'slope' && q < 1) h += zn.r * 0.35 * (1 - q) * (1 - q);
  }
  return h;
}

export function create3D(canvas: HTMLCanvasElement, l: RoverLevel, opts: RenderOptions): Renderer {
  const low = opts.quality === 'low';
  const tier: Tier = opts.quality;
  const reg = regionOf(l.part);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, preserveDrawingBuffer: !!opts.size });
  setupRenderer(renderer, { tier });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(reg.sky);
  // a low, hard Sun near the south pole: long crisp shadows, no sky light
  const lights = addLights(scene, 'moon', tier, 24, reg.sun);
  renderer.toneMappingExposure = lights.preset.exposure;
  const sun = lights.key;
  const sunBase = sun.intensity;
  const env = skyEnvironment(renderer, tier, '#000000', '#1f2937', '#6b7280', { dir: lights.preset.key[2], color: '#fffbeb' });
  if (env) scene.environment = env;
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 3000);
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };
  const mats = new Map<string, THREE.Material>();
  const mat = (c: string, e = false) => { const k = c + e; let m = mats.get(k); if (!m) { m = keep(e ? glowMaterial(c, 1.6) : paint(c, tier, { roughness: 0.85 })); mats.set(k, m); } return m; };
  const box = (w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(keep(new THREE.BoxGeometry(w, h, d)), mat(c)); m.position.set(x, y, z); return m; };
  const W = (x: number, z: number, y = 0) => new THREE.Vector3(x, heightAt(l, x, z) + y, -z);

  // stars and the Earth low over the horizon
  const n = low ? 250 : 800, sp = new Float32Array(n * 3);
  let a = l.seed + 7; const rnd = () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; };
  for (let i = 0; i < n; i++) { const u = rnd() * 0.95 + 0.03, th = rnd() * Math.PI * 2, r = 1500; sp.set([Math.sqrt(1 - u * u) * Math.cos(th) * r, u * r, Math.sqrt(1 - u * u) * Math.sin(th) * r], i * 3); }
  const sg = keep(new THREE.BufferGeometry()); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  scene.add(new THREE.Points(sg, keep(new THREE.PointsMaterial({ color: '#e2e8f0', size: low ? 2 : 1.5, sizeAttenuation: false }))));
  // near the south pole the Earth sits low on the horizon; the deep crater sees it only just
  const earthY = reg.look === 'pole' ? 18 : reg.look === 'ice' || reg.look === 'shadow' ? 35 : 60;
  const earth = new THREE.Mesh(keep(new THREE.SphereGeometry(40, low ? 16 : 32, low ? 12 : 24)), keep(new THREE.MeshBasicMaterial({ map: keep(earthTexture(l.seed)) }))); earth.position.set(300, earthY, -900); scene.add(earth);
  if (!low) { const cloud = new THREE.Mesh(keep(new THREE.SphereGeometry(40.6, 32, 24)), keep(new THREE.MeshLambertMaterial({ color: '#f8fafc', transparent: true, opacity: 0.35 }))); cloud.position.copy(earth.position); scene.add(cloud); }

  // the ground: a grid bent by the craters and slopes
  const SIZE = 100, SEG = low ? 60 : 120;
  const gg = keep(new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG)); gg.rotateX(-Math.PI / 2);
  const pos = gg.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3), base = new THREE.Color(reg.ground), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = -pos.getZ(i);
    pos.setY(i, heightAt(l, x, z) + (Math.sin(x * 1.7) * Math.cos(z * 1.3)) * 0.04);
    let k = 0.9 + ((Math.sin(x * 0.37 + z * 0.21) + Math.sin(x * 2.3 - z * 1.9) * 0.4) * 0.06);
    for (const zn of l.zones) { const q = ((x - zn.x) ** 2 + (z - zn.z) ** 2) / (zn.r * zn.r); if (q < 1) { if (zn.kind === 'shadow') k *= 0.45; if (zn.kind === 'dust') k *= 1.12; } }
    // a little lighter than the plain colour: the regolith picture darkens it again
    tmp.copy(base).multiplyScalar(Math.min(1.6, k * 1.45)); col.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  gg.setAttribute('color', new THREE.BufferAttribute(col, 3)); gg.computeVertexNormals();
  const groundMat = keep(surfaceMaterial('regolith', tier, { repeat: [30, 30], roughness: 1 }));
  groundMat.vertexColors = true;
  const groundMesh = new THREE.Mesh(gg, groundMat); groundMesh.receiveShadow = true; scene.add(groundMesh);
  const rockMat = keep(surfaceMaterial('regolith', tier, { repeat: [1, 1], tint: '#8a8a90', roughness: 0.95 }));
  // boulders, and a faint blue frost in the cold shadows
  for (const zn of l.zones) {
    if (zn.kind === 'rock') { const m = new THREE.Mesh(keep(new THREE.DodecahedronGeometry(zn.r, low ? 0 : 1)), rockMat); m.position.copy(W(zn.x, zn.z, zn.r * 0.55)); m.rotation.set(zn.x, zn.z, zn.r); m.scale.y = 0.75; m.castShadow = !low; m.receiveShadow = !low; scene.add(m); if (low) { const b = blobShadow(zn.r * 2.6, zn.r * 2.6, 0.9); b.position.copy(W(zn.x - zn.r * 0.6, zn.z, 0.04)); scene.add(b); } }
    if (zn.kind === 'shadow' && !low) { const m = new THREE.Mesh(keep(new THREE.CircleGeometry(zn.r * 0.6, 20)), keep(new THREE.MeshBasicMaterial({ color: '#93c5fd', transparent: true, opacity: 0.08 }))); m.rotation.x = -Math.PI / 2; m.position.copy(W(zn.x, zn.z, 0.03)); scene.add(m); }
    if (zn.kind === 'slope') { const m = new THREE.Mesh(keep(new THREE.RingGeometry(zn.r - 0.12, zn.r, low ? 24 : 48)), keep(new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.45 }))); m.rotation.x = -Math.PI / 2; m.position.copy(W(zn.x, zn.z, 0.05)); scene.add(m); }
  }
  // each region's own ground: scattered pebbles (many in the boulder field), small rocks round crater rims, frost glints in the shadows
  const pebbleN = low ? 60 : ({ plain: 120, craters: 160, boulders: 420, slopes: 160, shadow: 180, ice: 200, dusk: 200, dust: 80, ridges: 320, pole: 260 } as Record<string, number>)[reg.look] ?? 200;
  const pebbleGeo = keep(new THREE.DodecahedronGeometry(0.12, 0));
  const pebbles = new THREE.InstancedMesh(pebbleGeo, mat('#71717a'), pebbleN);
  const pm = new THREE.Matrix4(), pq = new THREE.Quaternion(), pv = new THREE.Vector3(), psc = new THREE.Vector3();
  for (let i = 0; i < pebbleN; i++) {
    const x = (rnd() - 0.5) * 80, z = (rnd() - 0.5) * 80, s = 0.5 + rnd() * 2;
    pq.setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, rnd() * 3)); pv.copy(W(x, z, 0.05 * s)); psc.set(s, s * 0.7, s);
    pm.compose(pv, pq, psc); pebbles.setMatrixAt(i, pm);
  }
  scene.add(pebbles);
  for (const zn of l.zones) if (zn.kind === 'steep') for (let k = 0; k < (low ? 0 : 8); k++) {
    const a2 = rnd() * Math.PI * 2, rr = zn.r * (1.15 + rnd() * 0.3);
    const m = new THREE.Mesh(pebbleGeo, mat('#6b6b72')); m.scale.setScalar(1.5 + rnd() * 2); m.position.copy(W(zn.x + Math.cos(a2) * rr, zn.z + Math.sin(a2) * rr, 0.1)); scene.add(m);
  }
  if (!low && (reg.look === 'shadow' || reg.look === 'ice' || reg.look === 'pole')) for (const zn of l.zones) if (zn.kind === 'shadow') {
    const gn = 30, gp = new Float32Array(gn * 3);
    for (let i = 0; i < gn; i++) { const a2 = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * zn.r, p = W(zn.x + Math.cos(a2) * rr, zn.z + Math.sin(a2) * rr, 0.05); gp.set([p.x, p.y, p.z], i * 3); }
    const g2 = keep(new THREE.BufferGeometry()); g2.setAttribute('position', new THREE.BufferAttribute(gp, 3));
    scene.add(new THREE.Points(g2, keep(new THREE.PointsMaterial({ color: '#e0f2fe', size: 0.08 }))));
  }
  // the lander: gold foil body on four legs, with a ring that marks "home"
  const lander = new THREE.Group();
  const foil = keep(paint('#d4a017', tier, { roughness: 0.28, metalness: 0.9 }));
  { const b = new THREE.Mesh(keep(new THREE.BoxGeometry(2, 1.4, 2)), foil); b.position.set(0, 1.6, 0); lander.add(b); }
  for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const leg = box(0.1, 1.4, 0.1, '#cbd5e1', x * 1.2, 0.7, z * 1.2); leg.rotation.z = x * 0.3; leg.rotation.x = -z * 0.3; lander.add(leg); }
  const cells = keep(cellsTexture('#1e3a8a'));
  { const p = new THREE.Mesh(keep(new THREE.BoxGeometry(1.8, 0.05, 1)), keep(paint('#ffffff', tier, { roughness: 0.25, metalness: 0.4 }))); (p.material as THREE.MeshStandardMaterial).map = cells; p.position.set(0, 2.4, 0); lander.add(p); }
  const lamp = new THREE.Mesh(keep(new THREE.SphereGeometry(0.12, 8, 8)), keep(glowMaterial('#22c55e', 2.4))); lamp.position.set(0, 2.5, 0.9); lander.add(lamp);
  const homeFlag = box(0.7, 0.45, 0.03, '#f97316', 0.35, 0, 0); const pole = new THREE.Group(); pole.add(box(0.05, 1.6, 0.05, '#e5e7eb', 0, 0.8, 0)); homeFlag.position.y = 0.2; pole.add(homeFlag); pole.position.set(1.6, 0, 1.6); lander.add(pole);
  lander.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = !low; });
  lander.position.copy(W(0, 0)); scene.add(lander);
  const home = new THREE.Mesh(keep(new THREE.RingGeometry(2.8, 3, 48)), keep(new THREE.MeshBasicMaterial({ color: '#22c55e', transparent: true, opacity: 0.5 }))); home.rotation.x = -Math.PI / 2; home.position.copy(W(0, 0, 0.05)); scene.add(home);
  // the samples: grey rocks with a marker; ice glows pale blue
  const samples = l.samples.map((p) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(keep(new THREE.IcosahedronGeometry(0.25, 0)), mat(p.ice ? '#bae6fd' : '#a8a29e', p.ice)));
    const pin = box(0.05, 1.2, 0.05, p.ice ? '#38bdf8' : '#f97316', 0, 0.8, 0); g.add(pin);
    const flag = box(0.4, 0.25, 0.02, p.ice ? '#38bdf8' : '#f97316', 0.2, 1.3, 0); g.add(flag);
    g.position.copy(W(p.x, p.z, 0.2)); scene.add(g); return g;
  });
  // your rover: a body, a solar panel, a camera mast and six wheels
  const rover = new THREE.Group(), body = new THREE.Group(); rover.add(body);
  body.add(box(1.1, 0.45, 1.5, opts.body ?? '#e5e7eb', 0, 0.65, 0));
  { const p = new THREE.Mesh(keep(new THREE.BoxGeometry(1.5, 0.05, 1.1)), keep(paint('#ffffff', tier, { roughness: 0.25, metalness: 0.4 }))); (p.material as THREE.MeshStandardMaterial).map = keep(cellsTexture(opts.panel ?? '#1e40af')); p.position.set(0, 0.92, 0.15); body.add(p); }
  for (const sx of [-0.25, 0.25]) { const hl = new THREE.Mesh(keep(new THREE.SphereGeometry(0.06, 8, 6)), keep(glowMaterial('#fff7d6', 2.2))); hl.position.set(sx, 0.7, -0.77); body.add(hl); }
  body.add(box(0.08, 0.6, 0.08, '#94a3b8', 0.3, 1.2, -0.55));
  body.add(box(0.35, 0.2, 0.2, '#334155', 0.3, 1.55, -0.6));
  const wheels: THREE.Mesh[] = [];
  for (const x of [-0.7, 0.7]) for (const z of [-0.6, 0, 0.6]) { const w = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.22, 0.22, 0.18, low ? 8 : 14)), mat(opts.wheel ?? '#475569')); w.rotation.z = Math.PI / 2; w.position.set(x, 0.22, z); body.add(w); wheels.push(w); }
  rover.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = !low; });
  if (low) { const b = blobShadow(1.8, 2, 0.8); b.position.y = 0.03; rover.add(b); }
  scene.add(rover);
  // a glowing arrow over the rover that points to the nearest sample left, or home
  const arrow = new THREE.Group();
  // small and not too bright, high over the rover, so it never hides what is just ahead
  { const head = new THREE.Mesh(keep(new THREE.ConeGeometry(0.22, 0.5, 12)), keep(glowMaterial('#fbbf24', 1.2))); head.rotation.x = -Math.PI / 2; head.position.z = -0.25; arrow.add(head); }
  { const tail = new THREE.Mesh(keep(new THREE.BoxGeometry(0.1, 0.06, 0.4)), keep(glowMaterial('#fbbf24', 1.2))); tail.position.z = 0.18; arrow.add(tail); }
  scene.add(arrow);

  // wheel tracks that stay where you drove (two lines of small dark marks), and dust that floats up slowly in low gravity and falls back
  const MAXT = low ? 600 : 2000;
  const trackGeo = keep(new THREE.PlaneGeometry(0.16, 0.3)); trackGeo.rotateX(-Math.PI / 2);
  const tracks = new THREE.InstancedMesh(trackGeo, keep(new THREE.MeshBasicMaterial({ color: '#3f3f46', transparent: true, opacity: 0.55 })), MAXT);
  tracks.count = 0; tracks.frustumCulled = false; scene.add(tracks);
  const tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), ts = new THREE.Vector3(1, 1, 1), tp = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let lastTrack = -1, nextTrack = 0;
  const DUST = low ? 0 : 60;
  const dustPos = new Float32Array(DUST * 3), dustVel = new Float32Array(DUST * 3), dustAge = new Float32Array(DUST).fill(99);
  const dg = keep(new THREE.BufferGeometry()); dg.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dg, keep(new THREE.PointsMaterial({ color: '#d6d3d1', size: 0.12, transparent: true, opacity: 0.7 }))); if (DUST) scene.add(dust);
  let dustNext = 0, lastT = 0;
  // a little sparkle where a sample is picked up
  const sparks = l.samples.map((p) => { const m = new THREE.Mesh(keep(new THREE.RingGeometry(0.2, 0.32, 20)), keep(new THREE.MeshBasicMaterial({ color: p.ice ? '#7dd3fc' : '#fdba74', transparent: true, opacity: 0 }))); m.rotation.x = -Math.PI / 2; m.position.copy(W(p.x, p.z, 0.1)); scene.add(m); return m; });
  const gotAt = l.samples.map(() => 0);

  let view: 'chase' | 'top' = opts.view ?? 'chase';
  let w = 0, h = 0;
  let glow: Glow | null = null;
  function resize() {
    const Wd = opts.size?.w ?? canvas.clientWidth, Ht = opts.size?.h ?? canvas.clientHeight;
    if (Wd === w && Ht === h) return;
    w = Wd; h = Ht; renderer.setSize(Wd, Ht, false); camera.aspect = Wd / Math.max(1, Ht); camera.updateProjectionMatrix();
    if (!opts.size) { if (!glow) glow = createGlow(renderer, scene, camera, tier, { strength: 0.45, threshold: 0.92 }); glow?.setSize(Wd, Ht); }
  }
  let endAt = 0, roll = 0;
  const camPos = new THREE.Vector3(), camAt = new THREE.Vector3();
  let first = true;
  function render(st: RoverState, t: number) {
    resize();
    const yaw = Math.atan2(-st.hx, st.hz);
    // the floaty low-gravity bob over bumps, drawn only
    const bob = Math.abs(Math.sin(st.dist * 2.1)) * 0.06 * Math.min(1, Math.abs(st.v));
    rover.position.copy(W(st.x, st.z, bob)); rover.rotation.y = yaw;
    for (const wl of wheels) wl.rotation.x = -st.dist / 0.22;
    for (let i = 0; i < samples.length; i++) {
      samples[i].visible = !st.got[i]; samples[i].rotation.y = t;
      if (st.got[i] && !gotAt[i]) gotAt[i] = t;
      const k = gotAt[i] ? (t - gotAt[i]) / 0.8 : 1;
      const m = sparks[i].material as THREE.MeshBasicMaterial; m.opacity = k < 1 ? 1 - k : 0; sparks[i].scale.setScalar(1 + k * 4);
    }
    // a pair of track marks every 30 cm driven
    const mark = Math.floor(st.dist / 0.3);
    if (mark !== lastTrack && Math.abs(st.v) > 0.01) {
      lastTrack = mark;
      tq.setFromAxisAngle(up, yaw);
      for (const side of [-0.7, 0.7]) {
        const x = st.x + st.hz * side, z = st.z - st.hx * side;
        tp.copy(W(x, z, 0.02)); tm.compose(tp, tq, ts); tracks.setMatrixAt(nextTrack % MAXT, tm); nextTrack++;
      }
      tracks.count = Math.min(MAXT, nextTrack); tracks.instanceMatrix.needsUpdate = true;
    }
    // dust kicked up by the back wheels, rising slowly and falling back in low gravity (about a sixth of Earth's)
    const dt = Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
    if (DUST) {
      if (Math.abs(st.v) > 0.3 && !st.done) for (let k = 0; k < 2; k++) {
        const i = dustNext++ % DUST, side = k ? 0.7 : -0.7;
        const p0 = W(st.x - st.hx * 0.8 + st.hz * side, st.z - st.hz * 0.8 - st.hx * side, 0.15);
        dustPos.set([p0.x, p0.y, p0.z], i * 3);
        dustVel.set([(Math.random() - 0.5) * 0.4 - st.hx * 0.3, 0.5 + Math.random() * 0.5, (Math.random() - 0.5) * 0.4 + st.hz * 0.3], i * 3);
        dustAge[i] = 0;
      }
      for (let i = 0; i < DUST; i++) {
        if (dustAge[i] > 3) { dustPos[i * 3 + 1] = -99; continue; }
        dustAge[i] += dt; dustVel[i * 3 + 1] -= 1.62 * dt;
        dustPos[i * 3] += dustVel[i * 3] * dt; dustPos[i * 3 + 1] += dustVel[i * 3 + 1] * dt; dustPos[i * 3 + 2] += dustVel[i * 3 + 2] * dt;
        if (dustPos[i * 3 + 1] < -0.5) dustAge[i] = 99;
      }
      (dg.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
    if (st.done && !endAt) endAt = t;
    // the arrow: to the nearest sample left, or home once all are picked up
    {
      let tx = 0, tz = 0, best = Infinity;
      l.samples.forEach((p, i) => { if (st.got[i]) return; const dd = (p.x - st.x) ** 2 + (p.z - st.z) ** 2; if (dd < best) { best = dd; tx = p.x; tz = p.z; } });
      const far = Math.sqrt((tx - st.x) ** 2 + (tz - st.z) ** 2);
      arrow.visible = !st.done && far > 1.5;
      arrow.position.copy(W(st.x, st.z, 2.9 + Math.sin(t * 3) * 0.06));
      arrow.rotation.y = Math.atan2(-(tx - st.x), (tz - st.z));
    }
    // a tip is a slow, gentle roll onto the side
    if (st.done && st.outcome === 'tip') roll = Math.min(Math.PI / 2, (t - endAt) * 0.9);
    body.rotation.z = roll;
    if (st.done && st.outcome === 'home') { homeFlag.position.y = Math.min(1.35, 0.2 + (t - endAt) * 0.8); lamp.visible = Math.floor(t * 4) % 2 === 0; }
    (home.material as THREE.MeshBasicMaterial).opacity = st.got.every(Boolean) ? 0.5 + Math.sin(t * 5) * 0.3 : 0.25;
    if (view === 'top') {
      camera.fov = 50; camera.updateProjectionMatrix();
      camPos.set(st.x * 0.6, 42, -st.z * 0.6 + 12); camAt.set(st.x * 0.6, 0, -st.z * 0.6);
    } else {
      camera.fov = 55; camera.updateProjectionMatrix();
      // after any ending the camera swings round and rises a little, looking at the rover (not into the ground)
      const orbit = st.done ? (t - endAt) * 0.5 : 0, back = st.done ? 6 + Math.min(3, (t - endAt) * 2) : 6;
      const bx = -Math.sin(yaw + orbit) * -back, bz = -Math.cos(yaw + orbit) * -back;
      // near the lander, lift the camera and swing it to the side away from it, so the lander never fills the view
      const rx = rover.position.x, rz = rover.position.z;
      let cx = rx + bx, cz = rz + bz, lift = st.done ? Math.min(2.5, (t - endAt) * 1.5) : 0;
      const ld = Math.sqrt(cx * cx + cz * cz);
      // the lander is 2 m across and 2.5 m tall: within 7 m, swing the camera to the side away from it and lift it
      if (ld < 7) {
        const k = (7 - ld) / 7, fx = -Math.sin(yaw), fz = -Math.cos(yaw), px = -fz, pz = fx;
        const side = (0 - rx) * px + (0 - rz) * pz > 0 ? -1 : 1;
        cx += px * side * k * 7; cz += pz * side * k * 7; lift += k * 5;
      }
      camPos.set(cx, rover.position.y + 4.2 + lift, cz);
      camAt.set(st.done ? rx : rx - Math.sin(yaw) * 4, rover.position.y + 0.6, st.done ? rz : rz - Math.cos(yaw) * 4);
    }
    if (first) { camera.position.copy(camPos); first = false; } else camera.position.lerp(camPos, 0.15);
    camera.lookAt(camAt);
    earth.rotation.y = t * 0.02;
    // night coming: the Sun sinks and reddens as the time to dark runs out
    if (l.limit) {
      const k = Math.min(1, st.f / 60 / l.limit);
      sun.intensity = sunBase * (1 - k * 0.75); sun.color.setRGB(1, 0.98 - k * 0.4, 0.92 - k * 0.6);
    }
    lights.follow(rover.position.x, rover.position.y, rover.position.z);
    if (glow) glow.render(); else renderer.render(scene, camera);
  }
  return { render, resize, setView(v) { view = v; first = true; }, dispose() { glow?.dispose(); env?.dispose(); for (const d of disposables) d.dispose(); renderer.dispose(); } };
}
