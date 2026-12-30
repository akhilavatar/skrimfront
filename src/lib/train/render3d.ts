/**
 * Local Train Rush in 3D (Three.js / WebGL): the platform and the coach,
 * seen from the platform side and a little above. The coach's near wall is
 * cut away at waist height so you can see the people inside. Downloaded only
 * when the game opens. It only DRAWS: every rule is in sim.ts, so the server's
 * replays never depend on anything here.
 *
 * Built on the shared look kit (lib/look3d): filmic colours, a light preset
 * per line (morning sun, monsoon, festival evening, night…), surfaces drawn in
 * code (platform tiles, the yellow tactile strip, steel coach panels),
 * shadows on Normal and Best (soft blobs on Light), sun beams through the
 * platform roof, glowing name boards and lights (glow on Best), rain on the
 * monsoon line and string lights on the festival line.
 *
 * The train pulls in while the doors are about to open, and pulls out with
 * you inside when you made it.
 *
 * Rule points (x along the platform, y across it, y < 0 inside the coach)
 * become world points (x, up, y).
 */
import * as THREE from 'three';
import { Jiggle } from '../soft/spring';
import { ARRIVE, COACH_DEPTH, DOOR_HW, FPS, HALF_LEN, PLATFORM_DEPTH, SEAT_Y, thingAt, WINDOW_X, type Body, type StationDef, type TrainState } from './sim';
import { lineLook, stationName } from './lines';
import { setupRenderer, type Tier } from '../look3d/base';
import { addLights, shadowsOn, type TimeOfDay } from '../look3d/light';
import { paint, surfaceMaterial } from '../look3d/textures';
import { blobShadow, glowMaterial, lightShaft, particles, skyEnvironment } from '../look3d/fx';
import { createGlow, type Glow } from '../look3d/post';

export interface RenderOptions { quality: 'low' | 'medium' | 'high'; size?: { w: number; h: number }; outfit?: { top: string; bottom: string; extra?: string } }
export interface Renderer { render(st: TrainState, t: number): void; resize(): void; dispose(): void }

/** Each line's time of day (line 1 … 10). */
const LINE_TIME: TimeOfDay[] = ['morning', 'afternoon', 'monsoon', 'golden', 'noon', 'noon', 'dawn', 'indoor', 'night', 'golden'];

const SHIRTS = ['#0ea5e9', '#f97316', '#22c55e', '#a855f7', '#ef4444', '#eab308', '#14b8a6', '#ec4899', '#64748b', '#84cc16', '#be123c', '#0f766e'];
const SKIN = ['#8d5524', '#a0662f', '#c68642', '#b5773e', '#7a4a21'];

/** The distance the train travels while pulling in (m). */
const ARRIVE_FROM = 45;

/** A name board picture (white letters on the line's colour). */
function boardTexture(text: string, bg: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, 512, 128);
  g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(0, 0, 512, 10); g.fillRect(0, 118, 512, 10);
  g.fillStyle = '#ffffff'; g.font = 'bold 60px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 66, 480);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function create3D(canvas: HTMLCanvasElement, s: StationDef, opts: RenderOptions): Renderer {
  const tier: Tier = opts.quality;
  const low = tier === 'low';
  const look = lineLook(s.line);
  const time = LINE_TIME[(s.line - 1) % LINE_TIME.length];
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, preserveDrawingBuffer: !!opts.size });
  setupRenderer(renderer, { tier, exposure: undefined });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(look.sky);
  const lights = addLights(scene, time, tier, 14);
  renderer.toneMappingExposure = lights.preset.exposure;
  const env = skyEnvironment(renderer, tier, look.sky, look.sky, look.platform, { dir: lights.preset.key[2], color: lights.preset.key[0] });
  if (env) scene.environment = env;
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 300);
  const seg = low ? 6 : 12;
  const night = time === 'night';
  const wet = time === 'monsoon';

  // shared materials (one per colour), so a crowd costs a few materials, not hundreds
  const mats = new Map<string, THREE.Material>();
  const mat = (c: string, rough = 0.75) => { const k = `${c}:${rough}`; let m = mats.get(k); if (!m) { m = paint(c, tier, { roughness: rough }); mats.set(k, m); } return m; };

  // ---- the platform: tiles, the yellow tactile strip at the edge, the roof with gaps for sun beams
  const platLen = HALF_LEN * 2 + 30;
  const platform = new THREE.Mesh(new THREE.BoxGeometry(platLen, 0.4, PLATFORM_DEPTH + 1.5), surfaceMaterial('tiles', tier, { repeat: [platLen / 2, (PLATFORM_DEPTH + 1.5) / 2], tint: look.platform === '#a8a29e' ? '#e7e2da' : look.platform, roughness: wet ? 0.25 : 0.7 }));
  platform.position.set(0, -0.2, (PLATFORM_DEPTH + 1.5) / 2); platform.receiveShadow = true; scene.add(platform);
  if (s.slope) platform.rotation.z = -s.slope * 0.4;
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(platLen, 0.5), surfaceMaterial('tactile', tier, { repeat: [platLen / 0.5, 1] }));
  strip.rotation.x = -Math.PI / 2; strip.position.set(0, 0.012, 0.55); strip.receiveShadow = true; scene.add(strip);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(platLen, 0.08, 0.12), mat('#e5e7eb', 0.5));
  edge.position.set(0, 0.0, 0.06); scene.add(edge);
  // the station's name board on two posts, near the platform edge where the camera sees it
  const nameTex = boardTexture(stationName(s.id), look.stripe);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), night || tier === 'high' ? new THREE.MeshBasicMaterial({ map: nameTex, toneMapped: !night }) : new THREE.MeshLambertMaterial({ map: nameTex }));
  board.position.set(-6.2, 2.75, 2.4); scene.add(board);
  for (const px of [-7.6, -4.8]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 6), mat('#374151', 0.5)); post.position.set(px, 1.6, 2.42); post.castShadow = true; scene.add(post); }
  // the roof is above and behind the camera: it isn't drawn, but its slats still throw striped shadows on the platform
  const roofY = 4.4;
  if (tier !== 'low') {
    const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    for (let z = -0.2; z < PLATFORM_DEPTH + 3; z += 1.1) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(platLen, 0.08, 0.75), ghost);
      slat.position.set(0, roofY, z); slat.castShadow = true; scene.add(slat);
    }
  }
  const sunny = time === 'morning' || time === 'afternoon' || time === 'golden' || time === 'dawn';
  if (sunny && !low) {
    // faint beams of sunlight coming down through the roof's gaps
    const dir = new THREE.Vector3(...lights.preset.key[2]).normalize();
    for (let i = 0; i < 5; i++) {
      const sh = lightShaft(0.6, 4.6, lights.preset.key[0], tier === 'high' ? 0.12 : 0.09);
      sh.position.set(-9 + i * 4.5, roofY, 2.2 + (i % 2) * 1.1);
      sh.lookAt(sh.position.x + dir.x, sh.position.y + dir.y, sh.position.z + dir.z);
      sh.rotateX(Math.PI / 2);
      scene.add(sh);
    }
  }
  // lamp posts on the platform (they glow at night and on Best)
  for (const lx of [-9, 7]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 3, 6), mat('#334155', 0.5)); post.position.set(lx, 1.5, 3.1); post.castShadow = !low; scene.add(post);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.25), night ? glowMaterial('#fef9c3', 2.4) : mat('#e5e7eb', 0.4)); head.position.set(lx, 3.0, 3.0); scene.add(head);
  }
  if (night) { const lamp = new THREE.PointLight('#fef3c7', 8, 14, 1.6); lamp.position.set(0, 3.2, 2.6); scene.add(lamp); }

  // ---- beyond the train: the city on the far side
  const skyline = new THREE.Group();
  for (let i = 0; i < (low ? 10 : 22); i++) {
    const h = 4 + ((i * 37) % 9) * 1.4, w = 3 + ((i * 13) % 4);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 3), surfaceMaterial(s.line === 7 ? 'wall' : 'concrete', tier, { repeat: [w / 3, h / 3], tint: night ? '#475569' : ['#e7e5e4', '#fde68a', '#bfdbfe', '#fecaca', '#d9f99d'][i % 5] }));
    b.position.set(-40 + i * 4, h / 2 - 0.5, -COACH_DEPTH - 9 - (i % 3) * 3); skyline.add(b);
    if (night) { const win = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.7, h * 0.6), glowMaterial('#fde68a', 1.2)); win.position.set(b.position.x, b.position.y, b.position.z + 1.51); skyline.add(win); }
  }
  if (s.line === 7) {
    for (let i = 0; i < 8; i++) { const hill = new THREE.Mesh(new THREE.ConeGeometry(14 + i * 2, 12 + (i % 3) * 4, seg), mat('#3f6212', 0.9)); hill.position.set(-50 + i * 14, 4, -COACH_DEPTH - 28); skyline.add(hill); }
  }
  scene.add(skyline);
  // the track bed under the coach
  const bed = new THREE.Mesh(new THREE.BoxGeometry(platLen + 60, 0.2, COACH_DEPTH + 3), surfaceMaterial('ballast', tier, { repeat: [(platLen + 60) / 2, 2] }));
  bed.position.set(0, -1.05, -COACH_DEPTH / 2); bed.receiveShadow = true; scene.add(bed);

  // ---- the train: this coach (cut away on the near side), the coaches either side, all in one group that pulls in and out
  const train = new THREE.Group(); scene.add(train);
  const body = surfaceMaterial('metal', tier, { tint: look.coach, roughness: 0.45, metalness: 0.35 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(HALF_LEN * 2 + 2, 0.1, COACH_DEPTH), surfaceMaterial('tiles', tier, { repeat: [8, 2], tint: '#78716c' }));
  floor.position.set(0, -0.04, -COACH_DEPTH / 2); floor.receiveShadow = true; train.add(floor);
  const under = new THREE.Mesh(new THREE.BoxGeometry(HALF_LEN * 2 + 2, 0.9, COACH_DEPTH), mat('#1f2937', 0.8));
  under.position.set(0, -0.55, -COACH_DEPTH / 2); train.add(under);
  const farWall = new THREE.Mesh(new THREE.BoxGeometry(HALF_LEN * 2 + 2, 2.6, 0.1), body);
  farWall.position.set(0, 1.3, -COACH_DEPTH); farWall.receiveShadow = true; train.add(farWall);
  const wallH = 0.9;
  const wallL = new THREE.Mesh(new THREE.BoxGeometry(HALF_LEN + 1 - DOOR_HW, wallH, 0.08), body);
  wallL.position.set(-(HALF_LEN + 1 + DOOR_HW) / 2, wallH / 2, 0); wallL.castShadow = true; train.add(wallL);
  const wallR = wallL.clone(); wallR.position.x = -wallL.position.x; train.add(wallR);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(HALF_LEN * 2 + 2, 0.14, 0.12), mat(look.stripe, 0.4));
  stripe.position.set(0, 2.4, 0); train.add(stripe);
  const stripeLow = new THREE.Mesh(new THREE.BoxGeometry(HALF_LEN * 2 + 2, 0.12, 0.1), mat(look.stripe, 0.4));
  stripeLow.position.set(0, 0.55, 0.05); train.add(stripeLow);
  // the coaches before and after this one (closed, full height)
  for (const side of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(HALF_LEN * 2 + 1, 2.7, COACH_DEPTH), body);
    c.position.set(side * (HALF_LEN * 2 + 2.6), 1.3, -COACH_DEPTH / 2); c.castShadow = true; train.add(c);
    const st2 = new THREE.Mesh(new THREE.BoxGeometry(HALF_LEN * 2 + 1.02, 0.14, COACH_DEPTH + 0.02), mat(look.stripe, 0.4));
    st2.position.set(c.position.x, 2.4, c.position.z); train.add(st2);
    for (let k = -2; k <= 2; k++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.7), paint('#0f172a', tier, { roughness: 0.15, metalness: 0.2 })); w.position.set(c.position.x + k * 2.6, 1.6, 0.01); train.add(w); }
  }
  // posts by the door, and the two door leaves that slide open
  for (const px of [-DOOR_HW - 0.04, DOOR_HW + 0.04]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.4, 0.12), mat('#d4d4d8', 0.35)); p.position.set(px, 1.2, 0); train.add(p); }
  const leafGeo = new THREE.BoxGeometry(DOOR_HW, 2.3, 0.05);
  const leafMat = surfaceMaterial('metal', tier, { tint: look.door, roughness: 0.4, metalness: 0.4 });
  const leafL = new THREE.Mesh(leafGeo, leafMat), leafR = new THREE.Mesh(leafGeo, leafMat);
  leafL.position.set(-DOOR_HW / 2, 1.15, 0.03); leafR.position.set(DOOR_HW / 2, 1.15, 0.03);
  train.add(leafL, leafR);
  // inside: overhead handles, fans, the seats along the far side, the windows
  const handleMat = mat('#e5e7eb', 0.3);
  for (let x = -HALF_LEN; x <= HALF_LEN; x += low ? 1.2 : 0.6) {
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 4, 8), handleMat);
    h.position.set(x, 1.95, -0.9); train.add(h);
  }
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, HALF_LEN * 2, 6), handleMat);
  rail.rotation.z = Math.PI / 2; rail.position.set(0, 2.05, -0.9); train.add(rail);
  const fans: THREE.Mesh[] = [];
  if (!low) for (let x = -5; x <= 5; x += 2.5) {
    const fan = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.02, 0.1), mat('#334155', 0.5));
    fan.position.set(x, 2.45, -1.4); train.add(fan); fans.push(fan);
  }
  const bench = new THREE.Mesh(new THREE.BoxGeometry(HALF_LEN * 2, 0.45, 0.45), surfaceMaterial('fabric', tier, { repeat: [20, 1], tint: s.line === 6 || s.line === 8 ? '#1e40af' : '#7c2d12' }));
  bench.position.set(0, 0.22, SEAT_Y - 0.3); bench.receiveShadow = true; train.add(bench);
  for (const wx of [-WINDOW_X - 0.6, WINDOW_X + 0.6]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 0.04), paint('#bae6fd', tier, { roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.75 }));
    win.position.set(wx, 1.6, -COACH_DEPTH + 0.06); train.add(win);
  }
  if (night) {
    for (let x = -5; x <= 5; x += 5) { const tl = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 0.08), glowMaterial('#f8fafc', 2)); tl.position.set(x, 2.55, -1.3); train.add(tl); }
  }
  shadowsOn(farWall, false, true);

  // ---- line extras: string lights and marigolds on the festival line, rain on the monsoon line
  if (s.line === 4 || s.line === 10) {
    // string lights along the top of the coach
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 6, 4), glowMaterial('#fde047', tier === 'high' ? 3 : 1.6), low ? 30 : 80);
    const d = new THREE.Object3D();
    for (let i = 0; i < bulbs.count; i++) { const x = -HALF_LEN - 0.8 + ((HALF_LEN * 2 + 1.6) * i) / bulbs.count; d.position.set(x, 2.62 - Math.abs(Math.sin(i * 0.6)) * 0.12, 0.08); d.updateMatrix(); bulbs.setMatrixAt(i, d.matrix); }
    train.add(bulbs);
    const garland = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 4), mat('#f97316', 0.8), low ? 20 : 60);
    for (let i = 0; i < garland.count; i++) { const x = -10 + (20 * i) / garland.count; d.position.set(x, 2.25 - Math.abs(Math.sin(i * 0.5)) * 0.2, 0.12); d.updateMatrix(); garland.setMatrixAt(i, d.matrix); }
    train.add(garland);
  }
  const rain = wet ? particles(tier, { count: 900, area: 30, height: 8, color: '#cbd5e1', size: 0.05, speed: 9 }) : null;
  if (rain) scene.add(rain.points);

  // ---- platform things: a pillar, a tea stall with steam, a puddle, a goat
  const goats: { o: NonNullable<StationDef['obstacles']>[number]; g: THREE.Group }[] = [];
  for (const o of s.obstacles ?? []) {
    if (o.kind === 'goat') {
      const g = new THREE.Group();
      const gb = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.35, 4, 8), mat('#f5f5f4', 0.9)); gb.rotation.z = Math.PI / 2; gb.position.y = 0.45; g.add(gb);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mat('#e7e5e4', 0.9)); head.position.set(0.32, 0.62, 0); g.add(head);
      for (const lx of [-0.15, 0.15]) for (const lz of [-0.08, 0.08]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 5), mat('#a8a29e', 0.9)); leg.position.set(lx, 0.17, lz); g.add(leg); }
      g.add(blobShadow(0.8, 0.5)); shadowsOn(g, true, false);
      scene.add(g); goats.push({ o, g }); continue;
    }
    if (o.kind === 'puddle') { const p = new THREE.Mesh(new THREE.CircleGeometry(o.r, 20), paint('#7dd3fc', tier, { roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.6 })); p.rotation.x = -Math.PI / 2; p.position.set(o.x, 0.016, o.y); scene.add(p); }
    else if (o.kind === 'pillar') { const p = new THREE.Mesh(new THREE.CylinderGeometry(o.r, o.r, roofY, 12), surfaceMaterial('concrete', tier, { repeat: [2, 2] })); p.position.set(o.x, roofY / 2, o.y); p.castShadow = true; scene.add(p); }
    else {
      const p = new THREE.Mesh(new THREE.BoxGeometry(o.r * 1.8, 1, o.r * 1.6), surfaceMaterial('wood', tier, { tint: '#d97706' })); p.position.set(o.x, 0.5, o.y); p.castShadow = true; scene.add(p);
      const k = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.25, 10), mat('#cbd5e1', 0.3)); k.position.set(o.x, 1.12, o.y); scene.add(k);
      const awn = new THREE.Mesh(new THREE.BoxGeometry(o.r * 2.2, 0.05, o.r * 2), mat('#dc2626', 0.8)); awn.position.set(o.x, 1.9, o.y); awn.castShadow = true; scene.add(awn);
    }
  }

  // ---- people
  function personMesh(b: Body, i: number, look2: RenderOptions['outfit'], bag?: string): THREE.Group {
    const g = new THREE.Group();
    const elder = b.kind === 'elder';
    const h = elder ? 1.55 : 1.62 + ((i * 7) % 5) * 0.02;
    const woman = b.kind !== 'you' && i % 3 === 1;
    const top = b.kind === 'you' ? look2?.top ?? '#facc15' : b.kind === 'alighter' ? '#94a3b8' : SHIRTS[(i * 5) % SHIRTS.length];
    const bottom = b.kind === 'you' ? look2?.bottom ?? '#1e3a8a' : woman ? SHIRTS[(i * 3 + 4) % SHIRTS.length] : '#334155';
    const skin = SKIN[i % SKIN.length];
    if (woman && !low) {
      // a saree or salwar: a flared lower half
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 0.6, b.r * 0.95, h * 0.5, seg), mat(bottom, 0.85));
      skirt.position.y = h * 0.25; g.add(skirt);
    } else {
      for (const lx of [-b.r * 0.3, b.r * 0.3]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 0.25, b.r * 0.22, h * 0.46, seg), mat(bottom, 0.85)); leg.position.set(lx, h * 0.23, 0); g.add(leg); }
    }
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(b.r * 0.78, h * 0.22, 4, seg), mat(top, 0.85));
    torso.position.y = h * 0.62; torso.name = 'body'; g.add(torso);
    if (!low) for (const ax of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CapsuleGeometry(b.r * 0.18, h * 0.26, 3, 6), mat(top, 0.85)); arm.position.set(ax * b.r * 0.95, h * 0.58, 0); arm.rotation.z = ax * 0.12; g.add(arm); }
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, seg, 8), mat(skin, 0.6));
    head.position.y = h * 0.92; g.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.122, seg, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(elder ? '#e5e7eb' : '#111827', 0.7));
    hair.position.y = h * 0.93; g.add(hair);
    if (woman && !low) { const bun = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mat('#111827', 0.7)); bun.position.set(0, h * 0.94, -0.11); g.add(bun); }
    if (elder) { const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.9, 5), mat('#78350f', 0.8)); stick.position.set(b.r + 0.05, 0.45, 0); g.add(stick); }
    if (b.kind === 'parent') {
      const kid = new THREE.Group();
      const kb = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.25, 3, 8), mat('#f472b6', 0.8)); kb.position.y = 0.45; kid.add(kb);
      const kh = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), mat(skin, 0.6)); kh.position.y = 0.75; kid.add(kh);
      kid.position.set(b.r * 0.9, 0, 0.12); g.add(kid);
    }
    if (b.bag) { const bagM = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.14), mat('#1e293b', 0.8)); bagM.position.set(0, h * 0.6, -b.r - 0.05); g.add(bagM); }
    if (b.kind === 'load') { const sack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.4), surfaceMaterial('fabric', tier, { tint: '#a16207' })); sack.position.y = h + 0.12; g.add(sack); }
    if (b.kind === 'you' && bag === 'backpack') { const bp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.38, 0.16), mat('#b91c1c', 0.8)); bp.position.set(0, h * 0.62, -b.r - 0.06); g.add(bp); }
    if (b.kind === 'you' && bag === 'guitar') { const gt = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.95, 0.1), surfaceMaterial('wood', tier)); gt.position.set(0, h * 0.55, -b.r - 0.06); gt.rotation.z = 0.35; g.add(gt); }
    if (b.kind === 'you' && bag === 'pot') { const pt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.28, seg), paint('#a1a1aa', tier, { roughness: 0.3, metalness: 0.8 })); pt.position.set(0, h * 0.5, b.r + 0.15); g.add(pt); }
    if (b.kind === 'you') {
      const ring = new THREE.Mesh(new THREE.RingGeometry(b.r + 0.05, b.r + 0.12, 24), new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide, toneMapped: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; g.add(ring);
      if (look2?.extra) { const sash = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, b.r * 1.9), mat(look2.extra, 0.8)); sash.position.y = h * 0.64; sash.rotation.x = 0.5; g.add(sash); }
    }
    shadowsOn(g, !low, false);
    g.add(blobShadow(b.r * 3, b.r * 3, low ? 1 : 0.7));
    return g;
  }
  const people = s.people.map((p, i) => personMesh({ ...p, inside: false, insideAt: -1, lastPush: -99 }, i + 1, opts.outfit));
  const youMesh = personMesh({ kind: 'you', x: 0, y: 0, r: 0.25, mass: 1, speed: 1.6, side: 0, wait: 0, inside: false, insideAt: -1, lastPush: -99 }, 0, opts.outfit, s.youBag);
  const meshes = [youMesh, ...people];
  meshes.forEach((m) => scene.add(m));
  const jig = meshes.map((_, i) => new Jiggle(i === 0 ? 1.1 : 0.9));
  let seen = 0, lastT = 0, doneAt = -1;

  let w = 0, h = 0;
  let glow: Glow | null = null;
  const resize = () => {
    const nw = opts.size?.w ?? canvas.clientWidth, nh = opts.size?.h ?? canvas.clientHeight;
    if (!nw || !nh || (nw === w && nh === h)) return;
    w = nw; h = nh;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (!opts.size) { if (!glow) glow = createGlow(renderer, scene, camera, tier, { strength: night ? 0.6 : 0.35, threshold: 0.92 }); glow?.setSize(w, h); }
  };
  resize();
  const cam = { x: s.you.x * 0.5 };
  const prev = meshes.map(() => ({ x: 0, z: 0 }));
  const arriveFrames = Math.round(ARRIVE * FPS);

  return {
    render(st: TrainState, t: number) {
      resize();
      const dt = Math.min(0.05, Math.max(0, t - lastT)); lastT = t;
      for (; seen < st.log.length; seen++) {
        const e = st.log[seen];
        if (e.what === 'push' && e.who !== undefined) { jig[e.who].hit(0.7, Math.sign(st.bodies[e.who].x - st.bodies[0].x) || 1); jig[0].hit(0.4); }
        if (e.what === 'squeeze') jig[0].hit(-0.6);
        if (e.what === 'move') jig[0].hit(e.who === 1 ? 0.5 : -0.3, e.who === 2 ? st.moveSide : 0);
        if (e.what === 'door') jig[0].hit(1.2, 0);
        if (e.what === 'snag' && e.who !== undefined) jig[e.who].hit(0.5, -Math.sign(st.bodies[e.who].x) || 1);
        if (e.what === 'in') jig[0].hit(-0.5);
      }
      jig.forEach((j) => j.step(dt));
      // the train pulls in while the doors are about to open, and pulls out with you inside when you made it
      let trainX = 0;
      if (st.phase === 'arrive') { const k = Math.min(1, st.f / arriveFrames); trainX = ARRIVE_FROM * (1 - k) * (1 - k) * (1 - k); }
      if (st.done && st.outcome === 'in') {
        if (doneAt < 0) doneAt = t;
        const k = Math.max(0, t - doneAt - 0.45);
        trainX = -k * k * 6;
      }
      train.position.x = trainX;
      const open = st.doorOpen;
      leafL.position.x = -DOOR_HW / 2 - DOOR_HW * open * 0.98;
      leafR.position.x = DOOR_HW / 2 + DOOR_HW * open * 0.98;
      for (const f of fans) f.rotation.y += dt * 9;
      st.bodies.forEach((b, i) => {
        const m = meshes[i]; if (!m) return;
        const rides = (b.kind === 'inside' && st.phase === 'arrive') || (b.inside && st.done && st.outcome === 'in');
        m.position.set(b.x + (rides ? trainX : 0), 0, b.y);
        // face where you're walking, and bob a little while moving
        const dx = b.x - prev[i].x, dz = b.y - prev[i].z;
        if (dx * dx + dz * dz > 1e-6) m.rotation.y = Math.atan2(dx, dz);
        const moving = dx * dx + dz * dz > 1e-5;
        m.position.y = moving ? Math.abs(Math.sin(t * 10 + i)) * 0.04 : 0;
        prev[i].x = b.x; prev[i].z = b.y;
        const [sx, sy] = jig[i].scale();
        const narrow = i === 0 ? b.r / 0.25 : 1;
        m.scale.set(sx * narrow, sy, sx * narrow);
        m.rotation.z = jig[i].lean() * 0.5 + (b.kind === 'inside' && !st.done ? Math.sin(t * 1.3 + i) * 0.02 : 0);
      });
      for (const { o, g } of goats) { const [gx, gy] = thingAt(o, st.f); g.rotation.y = gx > g.position.x ? 0 : Math.PI; g.position.set(gx, 0, gy); }
      const you = st.bodies[0];
      cam.x += (you.x * 0.5 - cam.x) * 0.06;
      // a little higher and further back than before, so people getting off don't fill the view
      camera.position.set(cam.x, 6.9, 7.6);
      camera.lookAt(cam.x, 0.4, -0.3);
      lights.follow(cam.x, 0, 0.5);
      rain?.update(dt, cam.x, 0, 1);
      if (glow) glow.render(); else renderer.render(scene, camera);
    },
    resize,
    dispose() {
      glow?.dispose();
      rain?.dispose();
      nameTex.dispose();
      env?.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mt = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mt)) mt.forEach((x) => x.dispose()); else mt?.dispose();
      });
      renderer.dispose();
    },
  };
}
