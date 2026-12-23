/**
 * Awaaz Uchhal in 2.5D (Three.js / WebGL): 3D models made in code, seen from
 * the side. It only DRAWS — every rule is in engine.ts. Downloaded only when
 * the game opens.
 *
 * The hero (Kukdi the hen), the obstacles, houses and trees are built from
 * simple shapes, so nothing has to be downloaded and it stays light on phones.
 */
import * as THREE from 'three';
import { hazardAt, HERO_DUCK_H, HERO_H, HERO_W, solidAt, type Level, type State } from './engine';
import { themeFor } from './theme';

export interface Renderer { draw(s: State): void; resize(): void; dispose(): void }
export interface RenderOptions { quality: 'low' | 'medium' | 'high'; hero?: string }

const lambert = (color: string) => new THREE.MeshLambertMaterial({ color });

function canvasTex(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** A tiny seeded random so the background is the same every time. */
function rng(seed: number) { let x = seed % 2147483647; if (x <= 0) x += 2147483646; return () => (x = (x * 16807) % 2147483647) / 2147483647; }

// ---------------------------------------------------------------- models

export interface HeroModel { group: THREE.Group; body: THREE.Group; wings: THREE.Object3D[]; legs: THREE.Group[]; head: THREE.Object3D }

/** A leg: a pivot at the hip with a shin and a foot below. */
function leg(x: number, y: number, z: number, len: number, r: number, mat: THREE.Material, foot?: THREE.Material): THREE.Group {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const shin = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.9, len, 6), mat); shin.position.y = -len / 2; g.add(shin);
  if (foot) { const f = new THREE.Mesh(new THREE.BoxGeometry(r * 5, r * 1.2, r * 3.2), foot); f.position.set(r * 1.5, -len, 0); g.add(f); }
  return g;
}

/** The hero's model (all heroes have the same size and the same moving parts). */
export function buildHero(kind = 'kukdi'): HeroModel {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const black = lambert('#111827');
  const eyes = (x: number, y: number, zs = [0.11, -0.11]) => zs.forEach((z) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), black); e.position.set(x, y, z); body.add(e); });
  if (kind === 'bablu') {
    const skin = lambert('#a16207'), kurta = lambert('#f97316'), shorts = lambert('#1d4ed8');
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.42, 10), kurta); torso.position.y = 0.42; body.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), skin); head.position.set(0.02, 0.78, 0); body.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), black); hair.position.set(0.0, 0.8, 0); body.add(hair);
    eyes(0.16, 0.8, [0.06, -0.06]);
    const arms = [0.25, -0.25].map((z) => { const a = leg(0.0, 0.6, z, 0.32, 0.045, kurta); body.add(a); return a; });
    const legs = [0.09, -0.09].map((z) => { const l = leg(0.0, 0.22, z, 0.22, 0.05, shorts, skin); body.add(l); return l; });
    return { group: g, body, wings: arms, legs, head };
  }
  if (kind === 'bakri' || kind === 'motu') {
    const goat = kind === 'bakri';
    const fur = lambert(goat ? '#f5f5f4' : '#374151'), dark = lambert(goat ? '#78716c' : '#111827');
    const torso = new THREE.Mesh(goat ? new THREE.BoxGeometry(0.62, 0.34, 0.36) : new THREE.SphereGeometry(0.3, 12, 10), fur);
    if (!goat) torso.scale.set(1.25, 0.95, 1); torso.position.y = 0.44; body.add(torso);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.24), fur); head.position.set(0.38, 0.62, 0); body.add(head);
    eyes(0.5, 0.66, [0.08, -0.08]);
    const ears = [0.13, -0.13].map((z) => { const e = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.14), dark); e.position.set(0.32, 0.7, z); body.add(e); return e; });
    [0.06, -0.06].forEach((z) => { const h = new THREE.Mesh(new THREE.ConeGeometry(0.03, goat ? 0.2 : 0.1, 5), dark); h.position.set(0.34, 0.8, z); h.rotation.z = goat ? 0.6 : -0.3; body.add(h); });
    if (goat) { const beard = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 5), dark); beard.rotation.z = Math.PI; beard.position.set(0.47, 0.46, 0); body.add(beard); }
    // front pair and back pair, each swinging together
    const legs = [0.2, -0.2].map((x) => {
      const pair = new THREE.Group(); pair.position.set(x, 0.3, 0);
      for (const z of [0.1, -0.1]) { const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.3, 6), fur); shin.position.set(0, -0.15, z); pair.add(shin); }
      body.add(pair); return pair;
    });
    return { group: g, body, wings: ears, legs, head };
  }
  if (kind === 'auto') {
    const yellow = lambert('#facc15'), green = lambert('#15803d'), tyre = lambert('#111827');
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.26, 0.46), green); base.position.y = 0.3; body.add(base);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.48), yellow); cabin.position.set(-0.04, 0.6, 0); body.add(cabin);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.52), black); roof.position.set(-0.04, 0.8, 0); body.add(roof);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), lambert('#fef9c3')); lamp.position.set(0.34, 0.42, 0); body.add(lamp);
    const legs = [0.24, -0.22].map((x) => { const w = new THREE.Group(); w.position.set(x, 0.12, 0); const m = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.04, 6, 12), tyre); w.add(m); body.add(w); return w; });
    return { group: g, body, wings: [], legs, head: lamp };
  }
  // Kukdi the hen
  const white = lambert('#fff7ed');
  const red = lambert('#dc2626'), yellow = lambert('#f59e0b'), orange = lambert('#ea580c');
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), white); torso.scale.set(1.15, 0.95, 0.9); torso.position.y = 0.42; body.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), white); head.position.set(0.26, 0.74, 0); body.add(head);
  for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), red); c.position.set(0.2 + i * 0.07, 0.95 - Math.abs(i - 1) * 0.02, 0); body.add(c); }
  const wattle = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), red); wattle.scale.set(0.8, 1.4, 0.8); wattle.position.set(0.42, 0.62, 0); body.add(wattle);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 8), yellow); beak.rotation.z = -Math.PI / 2; beak.position.set(0.48, 0.72, 0); body.add(beak);
  eyes(0.38, 0.79, [0.12, -0.12]);
  const tail = new THREE.Group(); tail.position.set(-0.36, 0.55, 0); body.add(tail);
  ['#7c2d12', '#065f46', '#7c2d12'].forEach((c, i) => { const f = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.34, 6), lambert(c)); f.position.set(-0.05, 0.12, (i - 1) * 0.08); f.rotation.z = 0.7 + (i - 1) * 0.2; tail.add(f); });
  const wings: THREE.Mesh[] = [];
  for (const z of [0.3, -0.3]) { const w = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), white); w.scale.set(1.2, 0.6, 0.25); w.position.set(-0.04, 0.45, z); body.add(w); wings.push(w); }
  const legs = [0.1, -0.1].map((z) => { const l = leg(0.02, 0.2, z, 0.22, 0.025, orange, orange); body.add(l); return l; });
  return { group: g, body, wings, legs, head };
}

function wheel(r: number, color = '#78350f') {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.18, 6, 14), lambert(color));
  return m;
}

/** An obstacle's model, about 1 x 1 x 1, scaled later to its size. */
function buildHazardModel(skin: string): THREE.Object3D {
  const g = new THREE.Group();
  switch (skin) {
    case 'haybale': {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 12), lambert('#eab308')); m.rotation.x = Math.PI / 2; m.position.y = 0.5; g.add(m);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 4, 16), lambert('#a16207')); band.position.y = 0.5; g.add(band);
      break;
    }
    case 'pot': case 'pots': {
      const n = skin === 'pots' ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const y0 = i / n;
        const pot = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), lambert(i % 2 ? '#c2410c' : '#9a3412')); pot.scale.set(1, 0.8 / n, 1); pot.position.y = y0 + 0.42 / n; g.add(pot);
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.16 / n, 10), lambert('#7c2d12')); neck.position.y = y0 + 0.9 / n; g.add(neck);
      }
      break;
    }
    case 'cart': {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(1, 0.35, 0.9), lambert('#92400e')); bed.position.y = 0.6; g.add(bed);
      const hay = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.8), lambert('#facc15')); hay.position.y = 0.9; g.add(hay);
      for (const z of [0.5, -0.5]) { const w = wheel(0.3); w.position.set(0.05, 0.3, z); g.add(w); }
      break;
    }
    case 'dog': {
      const brown = lambert('#a16207');
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), brown); body.scale.set(1, 0.55, 0.6); body.position.y = 0.32; g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), brown); head.position.set(0.42, 0.36, 0); g.add(head);
      for (const z of [0.1, -0.1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 6), lambert('#713f12')); ear.position.set(0.42, 0.58, z); g.add(ear); }
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.35, 6), brown); tail.position.set(-0.5, 0.42, 0); tail.rotation.z = 0.9; g.add(tail);
      // fast asleep: Zzz
      break;
    }
    case 'tyre': {
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.12, 8, 18), lambert('#1f2937')); t.position.y = 0.5; t.name = 'spin'; g.add(t);
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 5), lambert('#a16207')); stick.position.set(-0.45, 0.6, 0.2); stick.rotation.z = 0.8; g.add(stick);
      break;
    }
    case 'handcart': {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(1, 0.3, 0.8), lambert('#b45309')); bed.position.y = 0.55; g.add(bed);
      const load = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.35, 0.7), lambert('#16a34a')); load.position.y = 0.85; g.add(load); // a load of vegetables
      for (const z of [0.45, -0.45]) { const w = wheel(0.25, '#1f2937'); w.position.set(0, 0.27, z); w.name = 'spin'; g.add(w); }
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 5), lambert('#78350f')); handle.rotation.z = 1.2; handle.position.set(-0.7, 0.75, 0); g.add(handle);
      break;
    }
    case 'haystack': {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.5, 0.85, 10), lambert('#ca8a04')); m.position.y = 0.42; g.add(m);
      const top = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.3, 10), lambert('#a16207')); top.position.y = 0.98; g.add(top);
      break;
    }
    case 'crow': {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), lambert('#111827')); b.scale.set(1.3, 0.8, 0.7); b.position.y = 0.5; g.add(b);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 6), lambert('#374151')); beak.rotation.z = Math.PI / 2; beak.position.set(-0.45, 0.52, 0); g.add(beak);
      for (const z of [0.25, -0.25]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.4), lambert('#1f2937')); w.position.set(0, 0.6, z); w.name = 'wing'; g.add(w); }
      break;
    }
    default: {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.9), lambert('#78716c')); m.position.y = 0.5; g.add(m);
    }
  }
  return g;
}

function buildCharpai(): THREE.Object3D {
  const g = new THREE.Group();
  const wood = lambert('#92400e');
  const weave = canvasTex(64, 64, (c) => { c.fillStyle = '#fef3c7'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#b45309'; c.lineWidth = 3; for (let i = -64; i < 128; i += 10) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 64, 64); c.stroke(); c.beginPath(); c.moveTo(i + 64, 0); c.lineTo(i, 64); c.stroke(); } });
  const top = new THREE.Mesh(new THREE.BoxGeometry(1, 0.12, 1), new THREE.MeshLambertMaterial({ map: weave })); top.position.y = 0.88; g.add(top);
  for (const [x, z] of [[-0.45, 0.4], [0.45, 0.4], [-0.45, -0.4], [0.45, -0.4]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 6), wood); l.position.set(x, 0.42, z); g.add(l); }
  return g;
}

function buildTorana(): THREE.Object3D {
  const g = new THREE.Group();
  const stone = lambert('#f59e0b'), dark = lambert('#b45309');
  for (const z of [1.3, -1.3]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3.2, 10), stone); p.position.set(0, 1.6, z); g.add(p); }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.16, 8, 24, Math.PI), dark); arch.rotation.y = Math.PI / 2; arch.position.y = 3.1; g.add(arch);
  const marigold = [lambert('#f97316'), lambert('#facc15')];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI;
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), marigold[i % 2]);
    m.position.set(0.15, 3.0 + Math.sin(a) * 0.9 - 0.25, Math.cos(a) * 1.15); g.add(m);
  }
  return g;
}

function buildFlag(): { group: THREE.Group; cloth: THREE.Mesh } {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), lambert('#a8a29e')); pole.position.y = 1.1; g.add(pole);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.45), new THREE.MeshLambertMaterial({ color: '#a855f7', side: THREE.DoubleSide })); cloth.position.set(0.37, 1.95, 0); g.add(cloth);
  return { group: g, cloth };
}

function buildGoats(): THREE.Object3D {
  const g = new THREE.Group();
  const cols = ['#f5f5f4', '#44403c', '#a8a29e'];
  for (let i = 0; i < 3; i++) {
    const goat = new THREE.Group();
    const m = lambert(cols[i]);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.45, 0.4), m); body.position.y = 0.6; goat.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.28), m); head.position.set(0.5, 0.85, 0); goat.add(head);
    for (const z of [0.08, -0.08]) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.2, 5), lambert('#57534e')); h.position.set(0.48, 1.06, z); h.rotation.z = 0.5; goat.add(h); }
    for (const [x, z] of [[-0.3, 0.14], [0.3, 0.14], [-0.3, -0.14], [0.3, -0.14]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.4, 0.09), m); l.position.set(x, 0.2, z); l.name = 'leg'; goat.add(l); }
    goat.position.set(-i * 0.9, 0, (i - 1) * 0.6);
    g.add(goat);
  }
  return g;
}

function buildBull(): THREE.Object3D {
  const g = new THREE.Group();
  const grey = lambert('#d6d3d1'), dark = lambert('#57534e');
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 0.8), grey); body.position.y = 1.0; g.add(body);
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), grey); hump.position.set(0.45, 1.45, 0); g.add(hump);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.5), grey); head.position.set(1.0, 1.15, 0); g.add(head);
  for (const z of [0.2, -0.2]) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.4, 6), dark); h.position.set(1.0, 1.5, z); h.rotation.z = -0.5; g.add(h); }
  for (const [x, z] of [[-0.6, 0.3], [0.6, 0.3], [-0.6, -0.3], [0.6, -0.3]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.7, 0.18), grey); l.position.set(x, 0.35, z); l.name = 'leg'; g.add(l); }
  return g;
}

// ---------------------------------------------------------------- scene

export function create3D(canvas: HTMLCanvasElement, level: Level, opts: RenderOptions): Renderer {
  const th = themeFor(level.world);
  const low = opts.quality === 'low';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : opts.quality === 'medium' ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background = canvasTex(4, 256, (c) => { const gr = c.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, th.sky[0]); gr.addColorStop(1, th.sky[1]); c.fillStyle = gr; c.fillRect(0, 0, 4, 256); });
  scene.fog = new THREE.Fog(th.fog, 30, low ? 55 : 80);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight('#ffffff', '#8b6b3e', 1.1));
  const sun = new THREE.DirectionalLight('#fff7e0', 1.4); sun.position.set(-8, 14, 10); scene.add(sun); scene.add(sun.target);
  // Cinematic: real shadows from the sun (costs more, so only on this setting)
  const shadows = opts.quality === 'high';
  if (shadows) {
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    const c = sun.shadow.camera; c.left = -14; c.right = 14; c.top = 10; c.bottom = -6; c.near = 1; c.far = 50;
  }

  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };

  // ground and planks
  const sideMat = track(lambert(th.groundSide)), topMat = track(lambert(th.groundTop));
  const plankMat = track(lambert('#a16207'));
  const solidMeshes: (THREE.Object3D | null)[] = level.solids.map((sd) => {
    if (sd.bounce) { const c = buildCharpai(); c.scale.set(sd.w, sd.h * 1.1, 1.4); c.position.set(sd.x + sd.w / 2, sd.y, 0); scene.add(c); return c; }
    const isPlank = sd.skin === 'plank';
    const grp = new THREE.Group();
    const box = new THREE.Mesh(track(new THREE.BoxGeometry(sd.w, sd.h, isPlank ? 1.6 : 3)), isPlank ? plankMat : sideMat);
    box.position.set(sd.w / 2, sd.h / 2, 0); grp.add(box);
    if (!isPlank) { const top = new THREE.Mesh(track(new THREE.BoxGeometry(sd.w, 0.14, 3.02)), topMat); top.position.set(sd.w / 2, sd.h - 0.06, 0); grp.add(top); }
    grp.position.set(sd.x, sd.y, 0);
    if (shadows) grp.traverse((o) => { o.receiveShadow = true; });
    scene.add(grp);
    return grp;
  });
  // mud zones
  for (const z of level.zones) {
    const m = new THREE.Mesh(track(new THREE.BoxGeometry(z.x1 - z.x0, 0.05, 2.6)), track(lambert('#5b3a1e')));
    let top = 0; for (const sd of level.solids) if (z.x0 >= sd.x && z.x0 < sd.x + sd.w) top = sd.y + sd.h;
    m.position.set((z.x0 + z.x1) / 2, top + 0.03, 0); scene.add(m);
  }
  // water under everything (shows through the gaps)
  const water = new THREE.Mesh(track(new THREE.PlaneGeometry(level.finish + 80, 30)), track(new THREE.MeshLambertMaterial({ color: th.water })));
  water.rotation.x = -Math.PI / 2; water.position.set(level.finish / 2, -2.2, 0); scene.add(water);

  // obstacles
  const hazardMeshes = level.hazards.map((hz) => {
    const m = buildHazardModel(hz.skin);
    m.scale.set(hz.w, hz.h, hz.skin === 'crow' ? 1 : Math.max(0.8, hz.w * 0.8));
    m.position.set(hz.x + hz.w / 2, hz.y, 0);
    if (shadows) m.traverse((o) => { o.castShadow = true; });
    scene.add(m);
    return m;
  });

  // kaudi shells
  const shellGeo = track(new THREE.SphereGeometry(0.2, 10, 8));
  const shellMat = track(new THREE.MeshStandardMaterial({ color: '#fff7e6', roughness: 0.3, metalness: 0.1, emissive: '#3b2f1a' }));
  const shells = level.kaudi.map((k) => { const m = new THREE.Mesh(shellGeo, shellMat); m.scale.set(1, 0.7, 0.55); m.position.set(k.x, k.y, 0); scene.add(m); return m; });
  const shellGone = level.kaudi.map(() => -1);

  // checkpoints and the finish gate
  const flags = level.checkpoints.map((cx) => { const f = buildFlag(); let top = 0; for (const sd of level.solids) if (cx >= sd.x && cx < sd.x + sd.w) top = sd.y + sd.h; f.group.position.set(cx, top, -1.1); scene.add(f.group); return f; });
  { const t = buildTorana(); let top = 0; for (const sd of level.solids) if (level.finish >= sd.x && level.finish < sd.x + sd.w) top = sd.y + sd.h; t.position.set(level.finish + 0.5, top, 0); scene.add(t); }

  // background: houses and trees (instanced: cheap to draw)
  {
    const rand = rng(level.id * 31 + 7);
    const span = level.finish + 30;
    const houses = Math.floor(span / (low ? 6 : 4));
    const wall = track(new THREE.BoxGeometry(1, 1, 1));
    const roof = track(new THREE.ConeGeometry(0.8, 0.6, 4));
    const hm = new THREE.InstancedMesh(wall, track(new THREE.MeshLambertMaterial({ color: '#ffffff' })), houses);
    const rm = new THREE.InstancedMesh(roof, track(lambert('#9a3412')), houses);
    const mtx = new THREE.Matrix4(), col = new THREE.Color();
    for (let i = 0; i < houses; i++) {
      const x = -10 + (i / houses) * span + rand() * 2, z = -5 - rand() * 9, w = 1.8 + rand() * 1.6, hgt = 1.4 + rand() * 1.4;
      mtx.compose(new THREE.Vector3(x, hgt / 2 - 0.5, z), new THREE.Quaternion(), new THREE.Vector3(w, hgt, 1.6)); hm.setMatrixAt(i, mtx);
      hm.setColorAt(i, col.set(th.houseColors[Math.floor(rand() * th.houseColors.length)]));
      mtx.compose(new THREE.Vector3(x, hgt - 0.2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 4, 0)), new THREE.Vector3(w * 0.95, 1, 1.4)); rm.setMatrixAt(i, mtx);
    }
    scene.add(hm, rm);
    const trees = Math.floor(span / (low ? 5 : 3));
    const trunk = new THREE.InstancedMesh(track(new THREE.CylinderGeometry(0.12, 0.16, 1.6, 6)), track(lambert('#78350f')), trees);
    const crown = new THREE.InstancedMesh(track(new THREE.SphereGeometry(1, 10, 8)), track(lambert(th.treeColor)), trees);
    for (let i = 0; i < trees; i++) {
      const x = -10 + (i / trees) * span + rand() * 2.5, z = -3.5 - rand() * 14, s = 0.8 + rand() * 0.9;
      mtx.compose(new THREE.Vector3(x, 0.3 * s, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s)); trunk.setMatrixAt(i, mtx);
      mtx.compose(new THREE.Vector3(x, 1.5 * s, z), new THREE.Quaternion(), new THREE.Vector3(s * 1.1, s * 0.9, s * 1.1)); crown.setMatrixAt(i, mtx);
    }
    scene.add(trunk, crown);
    // far hills
    const hills = new THREE.Mesh(track(new THREE.PlaneGeometry(span + 120, 18)), track(new THREE.MeshBasicMaterial({
      map: canvasTex(512, 64, (c) => { c.fillStyle = 'rgba(0,0,0,0)'; c.clearRect(0, 0, 512, 64); c.fillStyle = '#86a35a'; c.beginPath(); c.moveTo(0, 64); for (let x = 0; x <= 512; x += 8) c.lineTo(x, 30 - Math.sin(x / 40) * 12 - Math.sin(x / 13) * 4); c.lineTo(512, 64); c.fill(); }),
      transparent: true, fog: true,
    })));
    hills.position.set(span / 2 - 40, 3, -45); scene.add(hills);
  }

  // the hero and its shadow
  const hero = buildHero(opts.hero);
  if (shadows) hero.group.traverse((o) => { o.castShadow = true; });
  scene.add(hero.group);
  const shadow = new THREE.Mesh(track(new THREE.CircleGeometry(0.35, 16)), track(new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.25 })));
  shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
  const bull = level.chase ? (level.chase.skin === 'goats' ? buildGoats() : buildBull()) : null;
  if (bull) scene.add(bull);

  let camX = level.start.x + 3.5, camY = 2.4;
  let lastT = -1;

  function groundTopBelow(x: number, y: number, t: number): number | null {
    let best: number | null = null;
    for (const sd of level.solids) { const p = solidAt(sd, t); const top = p.y + sd.h; if (x + HERO_W / 2 >= p.x && x + HERO_W / 2 <= p.x + sd.w && top <= y + 0.01 && (best === null || top > best)) best = top; }
    return best;
  }

  function resize() {
    const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // narrow phone screens: step back a little so you can see what's coming
    camera.position.z = camera.aspect < 1 ? 15 : 11.5;
    camera.updateProjectionMatrix();
  }
  resize();

  function draw(s: State) {
    const t = s.t;
    const h = s.hero;
    // moving planks and movers
    level.solids.forEach((sd, i) => { if (sd.move && solidMeshes[i]) { const p = solidAt(sd, t); solidMeshes[i]!.position.set(p.x, p.y, 0); } });
    level.hazards.forEach((hz, i) => {
      const m = hazardMeshes[i];
      if (hz.mover) {
        const x = hazardAt(hz, s.moverStart[i], t); m.position.x = x + hz.w / 2;
        if (s.moverStart[i] !== null) m.traverse((c) => { if (c.name === 'spin') c.rotation.z = t * 8; });
      }
      if (hz.skin === 'crow') { m.children.forEach((c) => { if (c.name === 'wing') c.rotation.x = Math.sin(t * 14) * 0.6 * (c.position.z > 0 ? 1 : -1); }); }
    });
    // shells: spin, and pop when collected
    shells.forEach((m, i) => {
      if (s.collected[i]) {
        if (shellGone[i] < 0) shellGone[i] = t;
        const k = (t - shellGone[i]) / 0.3;
        if (k >= 1) m.visible = false; else { m.position.y = level.kaudi[i].y + k * 0.8; m.scale.setScalar(1 + k); }
      } else { m.visible = true; m.rotation.y = t * 3 + i; }
    });
    flags.forEach((f, i) => { const reached = s.checkpoint.x >= level.checkpoints[i]; (f.cloth.material as THREE.MeshLambertMaterial).color.set(reached ? '#f97316' : '#a855f7'); f.cloth.rotation.y = Math.sin(t * 3 + i) * 0.3; });

    // hero pose
    const hh = h.ducking ? HERO_DUCK_H : HERO_H;
    hero.group.position.set(h.x + HERO_W / 2, h.y, 0);
    const moving = h.onGround && h.vx > 0.1;
    const run = moving ? Math.sin(t * (h.vx > 4 ? 22 : 14)) : 0;
    if (opts.hero === 'auto') hero.legs.forEach((w) => { w.rotation.z = -h.x * 3; });
    else { hero.legs[0].rotation.z = run * 0.7; hero.legs[1].rotation.z = -run * 0.7; }
    hero.body.position.y = moving ? Math.abs(run) * 0.05 : 0;
    const flap = !h.onGround ? Math.sin(t * 30) * 0.9 : 0;
    if (hero.wings.length === 2) { hero.wings[0].rotation.x = flap; hero.wings[1].rotation.x = -flap; if (opts.hero === 'bablu') { hero.wings[0].rotation.z = -run * 0.6; hero.wings[1].rotation.z = run * 0.6; } }
    hero.body.scale.set(1, hh / HERO_H, 1);
    hero.body.rotation.z = !h.onGround ? Math.max(-0.4, Math.min(0.3, h.vy * 0.03)) : 0;
    hero.group.visible = !(h.invulnT > 0 && Math.floor(t * 12) % 2 === 0);
    const gtop = groundTopBelow(h.x, h.y, t);
    shadow.visible = gtop !== null && !shadows;
    if (gtop !== null) { shadow.position.set(h.x + HERO_W / 2, gtop + 0.02, 0); const k = Math.max(0.3, 1 - (h.y - gtop) * 0.2); shadow.scale.setScalar(k); }
    if (bull) {
      bull.position.set(s.chaserX, 0, 0);
      let top = 0; for (const sd of level.solids) if (s.chaserX >= sd.x && s.chaserX < sd.x + sd.w) top = sd.y + sd.h;
      bull.position.y = top;
      bull.traverse((c) => { if (c.name === 'leg') c.rotation.z = Math.sin(t * 16 + c.position.x * 5 + c.position.z * 3) * 0.5; });
    }

    // camera follows smoothly
    const dt = lastT < 0 ? 1 : Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
    const k = 1 - Math.pow(0.002, dt);
    camX += (h.x + 3.5 - camX) * (dt === 1 ? 1 : k);
    camY += (Math.max(2.3, h.y + 1.9) - camY) * (dt === 1 ? 1 : k * 0.7);
    camera.position.x = camX; camera.position.y = camY + 0.6;
    camera.lookAt(camX, camY - 0.6, 0);
    if (shadows) { sun.position.set(camX - 8, 14, 10); sun.target.position.set(camX, 0, 0); }
    renderer.render(scene, camera);
  }

  function dispose() {
    disposables.forEach((d) => { try { d.dispose(); } catch { /* ignore */ } });
    scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); const mat = m.material as THREE.Material | THREE.Material[] | undefined; if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose(); });
    renderer.dispose();
  }

  return { draw, resize, dispose };
}
