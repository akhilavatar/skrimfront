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
import { eveningOf, themeFor } from './theme';
import { buildBackground } from './decor';
import { buildChaserModel, buildHazardModel, clearLambertCache, lambert } from './models';
import { isFlyer } from './skins';
import { boxUvScale, surfaceMaterial } from './hqTextures';
import type { Post } from './hqPost';
import { takeAll, takeHeaviest, type HqStep } from './hqSteps';

export interface Renderer {
  draw(s: State): void; resize(): void; dispose(): void;
  /**
   * Makes the picture lighter by one step (less sharp, then no shadows, then
   * less far-away detail), for when frames get slow. Returns false when there
   * is nothing left to lower.
   */
  degrade?(): boolean;
  /** True when the high quality picture is on (the screen runs a speed check for it). */
  hq?: boolean;
  /** High quality only: takes away every extra effect at once (after a slow speed check). */
  dropExtras?(): void;
}
/** Brightness for the filmic colours of high quality. */
const HQ_EXPOSURE = 1.15;
/** How dark the soft contact patches are (high quality). */
const CONTACT_OPACITY = 0.38;
/** How brightly shells, lamps and sparkles glow in high quality (above 1 means the soft glow picks them up). */
const SHELL_GLOW = 0.75; // play test: 1.6 turned shells into white balls
const LAMP_GLOW = 3;
const SPARK_GLOW = 2.2;
/** High quality: how strong the water shine is, and how many evening light shafts, how far apart. */
const WATER_SHINE = 0.12; // play test: 0.28 with the glow made a bright pillar in the gaps
const SHAFT_COUNT = 5;
const SHAFT_SPACING = 7;

export interface RenderOptions { quality: 'low' | 'medium' | 'high'; hero?: string; hat?: string }

function canvasTex(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}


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
  if (kind === 'bandar') {
    // Bandar the monkey: brown body and head, a pale face, long arms and a curly tail
    const fur = lambert('#92400e'), face = lambert('#fcd9b6');
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), fur); torso.scale.set(0.95, 1.1, 0.85); torso.position.y = 0.42; body.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), fur); head.position.set(0.12, 0.78, 0); body.add(head);
    const mask = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), face); mask.scale.set(0.6, 0.85, 1); mask.position.set(0.24, 0.76, 0); body.add(mask);
    for (const z of [0.18, -0.18]) { const ear = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), face); ear.position.set(0.1, 0.82, z); body.add(ear); }
    eyes(0.3, 0.8, [0.05, -0.05]);
    const tail = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 6, 12, Math.PI * 1.4), fur); tail.position.set(-0.3, 0.45, 0); tail.rotation.z = 0.6; body.add(tail);
    const arms = [0.24, -0.24].map((z) => { const a = leg(0.05, 0.6, z, 0.36, 0.04, fur, face); body.add(a); return a; });
    const legs = [0.1, -0.1].map((z) => { const l = leg(0.0, 0.2, z, 0.2, 0.045, fur, face); body.add(l); return l; });
    return { group: g, body, wings: arms, legs, head };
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

/** A hat on the hero's head (opened with a daily streak or stars). */
export function buildHat(kind: string): THREE.Object3D | null {
  const g = new THREE.Group();
  if (kind === 'pagdi') {
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.07, 8, 16), lambert('#f97316')); wrap.rotation.x = Math.PI / 2; g.add(wrap);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), lambert('#fb923c')); top.position.y = 0.02; g.add(top);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.04), lambert('#ea580c')); tail.position.set(-0.17, -0.05, 0); g.add(tail);
    const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), lambert('#dc2626')); jewel.position.set(0.17, 0.03, 0); g.add(jewel);
  } else if (kind === 'mukut') {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.1, 14, 1, true), lambert('#facc15')); g.add(band);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const p = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 6), lambert('#fde047')); p.position.set(Math.cos(a) * 0.13, 0.1, Math.sin(a) * 0.13); g.add(p); }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.04), lambert('#22d3ee')); gem.position.set(0.15, 0.02, 0); g.add(gem);
  } else if (kind === 'topi') {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.2), lambert('#f8fafc')); cap.position.y = 0.03; g.add(cap);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.04), lambert('#e2e8f0')); ridge.position.y = 0.09; g.add(ridge);
  } else if (kind === 'gajra') {
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; const f = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), lambert(i % 2 ? '#fef9c3' : '#f8fafc')); f.position.set(Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15); g.add(f); }
  } else if (kind === 'helmet') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), lambert('#1e3a8a')); g.add(dome);
    const grill = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 4, 12, Math.PI), lambert('#9ca3af')); grill.rotation.y = Math.PI / 2; grill.position.set(0.14, -0.06, 0); g.add(grill);
  } else return null;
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

/** A rest spot: a small chai stall behind the path, a bench and a mat on the ground. */
function buildRestSpot(len: number, top: number, x0: number): THREE.Object3D {
  const g = new THREE.Group();
  const mat = new THREE.Mesh(new THREE.BoxGeometry(len, 0.04, 2.4), lambert('#65a30d')); mat.position.set(len / 2, 0.02, 0); g.add(mat);
  const hut = new THREE.Group(); hut.position.set(len / 2, 0, -1.9); g.add(hut);
  const walls = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.5, 1.2), lambert('#fde68a')); walls.position.y = 0.75; hut.add(walls);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.9, 4), lambert('#b45309')); roof.rotation.y = Math.PI / 4; roof.position.y = 1.95; hut.add(roof);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.4), lambert('#92400e')); counter.position.set(0, 0.95, 0.65); hut.add(counter);
  for (let i = 0; i < 3; i++) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.12, 8), lambert('#f5f5f4')); cup.position.set(-0.4 + i * 0.4, 1.07, 0.65); hut.add(cup); }
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 0.4), lambert('#78350f')); bench.position.set(len / 2 + 2.2, 0.45, -1.0); g.add(bench);
  for (const dx of [-0.65, 0.65]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.35), lambert('#78350f')); leg.position.set(len / 2 + 2.2 + dx, 0.22, -1.0); g.add(leg); }
  g.position.set(x0, top, 0);
  return g;
}

function buildFlag(): { group: THREE.Group; cloth: THREE.Mesh } {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), lambert('#a8a29e')); pole.position.y = 1.1; g.add(pole);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.45), new THREE.MeshLambertMaterial({ color: '#a855f7', side: THREE.DoubleSide })); cloth.position.set(0.37, 1.95, 0); g.add(cloth);
  return { group: g, cloth };
}

/** Dust puffs, shell sparkles and the finish burst: small pools of shapes, reused. */
function makeEffects(scene: THREE.Scene, track: <T extends { dispose(): void }>(x: T) => T, glow = 1) {
  type P = { m: THREE.Mesh; born: number; life: number; vx: number; vy: number; vz: number; x: number; y: number; z: number; g: number; size: number };
  const dustGeo = track(new THREE.SphereGeometry(0.12, 6, 4));
  const sparkGeo = track(new THREE.OctahedronGeometry(0.07));
  const petalGeo = track(new THREE.SphereGeometry(0.09, 6, 4));
  const pool = (geo: THREE.BufferGeometry, color: string, n: number, bright = 1): P[] => Array.from({ length: n }, () => {
    const mat = track(new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0 }));
    // high quality: sparkles and petals are brighter than white, so the soft glow picks them up
    if (bright !== 1) mat.color.multiplyScalar(bright);
    const m = new THREE.Mesh(geo, mat); m.visible = false; scene.add(m);
    return { m, born: -10, life: 0.4, vx: 0, vy: 0, vz: 0, x: 0, y: 0, z: 0, g: 0, size: 1 };
  });
  const dusts = pool(dustGeo, '#e7d8c0', 12), sparks = pool(sparkGeo, '#fde047', 15, glow);
  const petals = [...pool(petalGeo, '#f97316', 14, glow), ...pool(petalGeo, '#facc15', 14, glow)];
  let di = 0, si = 0;
  const now = () => performance.now() / 1000;
  const fire = (p: P, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, g: number, size: number) => {
    Object.assign(p, { born: now(), x, y, z, vx, vy, vz, life, g, size }); p.m.visible = true;
  };
  return {
    dust(x: number, y: number, n: number) { for (let i = 0; i < n; i++) { const p = dusts[di++ % dusts.length]; fire(p, x - 0.2 + i * 0.12, y + 0.05, 0.2 - i * 0.12, -0.6 - i * 0.3, 0.4 + i * 0.15, (i - 1) * 0.3, 0.45, 0, 1); } },
    sparkle(x: number, y: number) { for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; const p = sparks[si++ % sparks.length]; fire(p, x, y, 0, Math.cos(a) * 1.6, Math.sin(a) * 1.6, 0.3, 0.35, 0, 1); } },
    burst(x: number, y: number) { petals.forEach((p, i) => { const a = (i / petals.length) * Math.PI * 2; fire(p, x, y, 0, Math.cos(a) * 3.2, 3 + Math.sin(a) * 2.5, Math.sin(a * 3) * 1.5, 1.4, 6, 1); }); },
    update(t: number) {
      for (const p of [...dusts, ...sparks, ...petals]) {
        if (!p.m.visible) continue;
        const a = t - p.born;
        if (a >= p.life || a < 0) { p.m.visible = false; continue; }
        p.m.position.set(p.x + p.vx * a, p.y + p.vy * a - 0.5 * p.g * a * a, p.z + p.vz * a);
        const f = a / p.life;
        p.m.scale.setScalar(p.size * (1 + f * 0.8));
        (p.m.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - f);
      }
    },
  };
}

// ---------------------------------------------------------------- scene

export function create3D(canvas: HTMLCanvasElement, level: Level, opts: RenderOptions): Renderer {
  const th = themeFor(level.world);
  const low = opts.quality === 'low';
  // Lambi Daud grows while you play: size things for the whole course (30 stretches, about 5,400 units)
  const span = level.endless ? 5600 : level.finish;
  // High quality (the old Cinematic setting): only when the player picks it, never from Auto
  const hq = opts.quality === 'high';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : opts.quality === 'medium' ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // filmic colours: bright spots roll off softly instead of turning flat white
  if (hq) { renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = HQ_EXPOSURE; }
  /**
   * The extra effects of high quality, each with a way to switch it off. The picture
   * lighter takes these away first (heaviest first), before its usual steps.
   */
  const hqSteps: HqStep[] = [];
  const scene = new THREE.Scene();
  // the day goes on across a world: morning light in the first parts, a warm evening in the last ones
  const evening = eveningOf(level.id);
  const skyTop = new THREE.Color(th.sky[0]).lerp(new THREE.Color('#5b21b6'), 0.4 * evening).getStyle();
  const skyBottom = new THREE.Color(th.sky[1]).lerp(new THREE.Color('#fdba74'), 0.6 * evening).getStyle();
  scene.background = canvasTex(4, 256, (c) => { const gr = c.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, skyTop); gr.addColorStop(1, skyBottom); c.fillStyle = gr; c.fillRect(0, 0, 4, 256); });
  scene.fog = new THREE.Fog(new THREE.Color(th.fog).lerp(new THREE.Color('#fdba74'), 0.35 * evening), 30, low ? 55 : 80);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
  // filmic colours darken the middle tones a little, so high quality lights are a touch stronger
  const lightBoost = hq ? 1.12 : 1;
  scene.add(new THREE.HemisphereLight('#ffffff', '#8b6b3e', (1.15 - 0.25 * evening) * (hq ? 0.9 : 1)));
  const sun = new THREE.DirectionalLight(new THREE.Color('#fff7e0').lerp(new THREE.Color('#fb923c'), 0.55 * evening), (1.45 - 0.3 * evening) * lightBoost); sun.position.set(-8, 14 - 5 * evening, 10); scene.add(sun); scene.add(sun.target);
  // high quality: a cool rim light from behind, so the hen and obstacles stand out from the background
  const rim = hq ? new THREE.DirectionalLight(new THREE.Color('#bfdbfe').lerp(new THREE.Color('#c4b5fd'), evening), 0.55 + 0.25 * evening) : null;
  if (rim) { rim.position.set(6, 6, -10); scene.add(rim); scene.add(rim.target); }
  // Cinematic: real shadows from the sun (costs more, so only on this setting)
  const shadows = hq;
  if (shadows) {
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    const c = sun.shadow.camera; c.left = -14; c.right = 14; c.top = 10; c.bottom = -6; c.near = 1; c.far = 50;
  }

  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };

  // ---- what is near the hen is built and drawn; what is far behind is let go
  // (a long level can be over 1,000 units with hundreds of things; building all
  // of it at once made phones hang). Only this window around the camera exists.
  const AHEAD = 48, BEHIND = 24;
  /** Frees one streamed object's shapes (materials are shared and freed at the end). */
  function letGo(o: THREE.Object3D) {
    scene.remove(o);
    o.traverse((c) => {
      // contact patches share one shape (freed at the end), so they are only forgotten here
      if (c.name === 'contact') { contactMeshes.delete(c); return; }
      const m = c as THREE.Mesh; if (m.geometry) m.geometry.dispose();
    });
  }

  // ground and planks (built when they come near)
  // high quality: painted soil, grass/sand and wood with bumps and shine (made once per level)
  const sideMat: THREE.Material = hq ? surfaceMaterial('soil', th.groundSide, level.world * 11 + 1, track) : track(lambert(th.groundSide));
  const topMat: THREE.Material = hq ? surfaceMaterial('top', th.groundTop, level.world * 11 + 2, track) : track(lambert(th.groundTop));
  const plankMat: THREE.Material = hq ? surfaceMaterial('wood', '#a16207', level.world * 11 + 3, track) : track(lambert('#a16207'));
  // ---- high quality contact shading: soft dark patches where things meet the ground
  // (a cheap stand-in for ambient occlusion; real screen-space shading costs too much here)
  let contactOn = hq;
  const contactMeshes = new Set<THREE.Object3D>();
  const blobTex = hq ? track(canvasTex(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  })) : null;
  const lipTex = hq ? track(canvasTex(4, 64, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, 4, 64);
  })) : null;
  const blobMat = blobTex ? track(new THREE.MeshBasicMaterial({ map: blobTex, color: '#000000', transparent: true, opacity: CONTACT_OPACITY, depthWrite: false })) : null;
  const lipMat = lipTex ? track(new THREE.MeshBasicMaterial({ map: lipTex, color: '#000000', transparent: true, opacity: 0.5, depthWrite: false })) : null;
  const blobGeo = hq ? track(new THREE.PlaneGeometry(1, 1)) : null;
  /** A soft dark patch lying on the ground, `w` wide and `d` deep. */
  function contactBlob(w: number, d: number): THREE.Mesh | null {
    if (!contactOn || !blobMat || !blobGeo) return null;
    const b = new THREE.Mesh(blobGeo, blobMat); b.rotation.x = -Math.PI / 2; b.scale.set(w, d, 1); b.name = 'contact'; b.renderOrder = 1;
    contactMeshes.add(b); return b;
  }
  if (hq) hqSteps.push({ name: 'contact', weight: 0.5, off: () => { contactOn = false; contactMeshes.forEach((m) => { m.visible = false; }); } });

  // how big one copy of each texture is, in world units
  // the soil copy is bigger, so its pattern repeats less often (play test)
  const UNIT_SIDE = 2.6, UNIT_TOP = 1.1, UNIT_PLANK = 0.9;
  if (hq) hqSteps.push({ name: 'surfaces', weight: 2, off: () => {
    // flat surfaces again: keep the painted colour, drop the bumps and the shine
    for (const m of [sideMat, topMat, plankMat] as THREE.MeshStandardMaterial[]) { m.normalMap = null; m.roughnessMap = null; m.roughness = 0.95; m.needsUpdate = true; }
  } });
  function buildSolid(sd: (typeof level.solids)[number]): THREE.Object3D {
    if (sd.bounce) { const c = buildCharpai(); c.scale.set(sd.w, sd.h * 1.1, 1.4); c.position.set(sd.x + sd.w / 2, sd.y, 0); scene.add(c); return c; }
    const isPlank = sd.skin === 'plank';
    const grp = new THREE.Group();
    const boxGeo = new THREE.BoxGeometry(sd.w, sd.h, isPlank ? 1.6 : 3);
    if (hq) boxUvScale(boxGeo, sd.w, sd.h, isPlank ? 1.6 : 3, isPlank ? UNIT_PLANK : UNIT_SIDE);
    const box = new THREE.Mesh(boxGeo, isPlank ? plankMat : sideMat);
    box.position.set(sd.w / 2, sd.h / 2, 0); grp.add(box);
    if (!isPlank) {
      const topGeo = new THREE.BoxGeometry(sd.w, 0.14, 3.02);
      if (hq) boxUvScale(topGeo, sd.w, 0.14, 3.02, UNIT_TOP);
      const top = new THREE.Mesh(topGeo, topMat); top.position.set(sd.w / 2, sd.h - 0.06, 0); grp.add(top);
      // high quality: a soft shade under the grass lip on the front of the ground
      if (contactOn && lipMat && blobGeo) {
        const lip = new THREE.Mesh(blobGeo, lipMat); lip.scale.set(sd.w, Math.min(0.55, sd.h), 1);
        lip.position.set(sd.w / 2, sd.h - 0.13 - Math.min(0.55, sd.h) / 2, 1.505); lip.name = 'contact'; contactMeshes.add(lip); grp.add(lip);
      }
    }
    grp.position.set(sd.x, sd.y, 0);
    if (shadows) grp.traverse((o) => { o.receiveShadow = true; });
    scene.add(grp);
    return grp;
  }
  const solidMeshes: (THREE.Object3D | null)[] = level.solids.map(() => null);
  // mud zones
  for (const z of level.zones) {
    const mudGeo = track(new THREE.BoxGeometry(z.x1 - z.x0, 0.05, 2.6));
    // high quality: wet mud that shines
    if (hq) boxUvScale(mudGeo, z.x1 - z.x0, 0.05, 2.6, 1.2);
    const m = new THREE.Mesh(mudGeo, hq ? surfaceMaterial('mud', th.mud ?? '#5b3a1e', level.world * 11 + 4, track) : track(lambert(th.mud ?? '#5b3a1e')));
    let top = 0; for (const sd of level.solids) if (z.x0 >= sd.x && z.x0 < sd.x + sd.w) top = sd.y + sd.h;
    m.position.set((z.x0 + z.x1) / 2, top + 0.03, 0); scene.add(m);
  }
  // water under everything (shows through the gaps)
  const water = new THREE.Mesh(track(new THREE.PlaneGeometry(span + 80, 30)), track(hq
    ? new THREE.MeshStandardMaterial({ color: th.water, roughness: 0.45, metalness: 0.05 })
    : new THREE.MeshLambertMaterial({ color: th.water })));
  water.rotation.x = -Math.PI / 2; water.position.set(span / 2, -2.2, 0); scene.add(water);
  // high quality: a slow moving shine on the water (a cheap stand-in for a real mirror,
  // which would draw the whole scene twice)
  let shineTex: THREE.CanvasTexture | null = null, shine: THREE.Mesh | null = null;
  if (hq) {
    shineTex = track(canvasTex(128, 64, (c) => {
      c.clearRect(0, 0, 128, 64);
      for (let i = 0; i < 26; i++) {
        const x = (i * 53) % 128, y = (i * 29) % 64, len = 10 + ((i * 7) % 18);
        const g = c.createLinearGradient(x, 0, x + len, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g; c.fillRect(x, y, len, 1.5);
      }
    }));
    shineTex.wrapS = shineTex.wrapT = THREE.RepeatWrapping;
    shineTex.repeat.set((span + 80) / 7, 30 / 7);
    const skyTint = new THREE.Color(skyBottom).lerp(new THREE.Color('#ffffff'), 0.1);
    shine = new THREE.Mesh(track(new THREE.PlaneGeometry(span + 80, 30)), track(new THREE.MeshBasicMaterial({ map: shineTex, color: skyTint, transparent: true, opacity: WATER_SHINE, blending: THREE.AdditiveBlending, depthWrite: false })));
    shine.rotation.x = -Math.PI / 2; shine.position.set(span / 2, -2.18, 0); scene.add(shine);
    hqSteps.push({ name: 'water', weight: 1.5, off: () => { if (shine) shine.visible = false; } });
  }

  // high quality, evening levels: soft shafts of sunlight slanting down behind the path
  // (see-through glowing shapes; real light shafts cost far too much)
  const shafts: THREE.Mesh[] = [];
  if (hq && evening > 0.25) {
    const shaftTex = track(canvasTex(16, 128, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, 16, 128);
      const s2 = c.createLinearGradient(0, 0, 16, 0); s2.addColorStop(0, 'rgba(0,0,0,1)'); s2.addColorStop(0.5, 'rgba(0,0,0,0)'); s2.addColorStop(1, 'rgba(0,0,0,1)');
      c.globalCompositeOperation = 'destination-out'; c.fillStyle = s2; c.fillRect(0, 0, 16, 128);
    }));
    const shaftGeo = track(new THREE.PlaneGeometry(1.8, 14));
    for (let i = 0; i < SHAFT_COUNT; i++) {
      const m = new THREE.Mesh(shaftGeo, track(new THREE.MeshBasicMaterial({ map: shaftTex, color: '#ffd59e', transparent: true, opacity: 0.16 * evening, blending: THREE.AdditiveBlending, depthWrite: false })));
      m.rotation.z = -0.38; m.position.set(0, 6.5, i % 2 ? -3.2 : -6);
      m.scale.x = 0.7 + (i % 3) * 0.35;
      shafts.push(m); scene.add(m);
    }
    hqSteps.push({ name: 'shafts', weight: 3, off: () => { shafts.forEach((m) => { m.visible = false; }); } });
  }

  // obstacles (built when they come near)
  function buildHazard(hz: (typeof level.hazards)[number]): THREE.Object3D {
    const m = buildHazardModel(hz.skin);
    m.scale.set(hz.w, hz.h, isFlyer(hz.skin) ? 1 : Math.max(0.8, hz.w * 0.8));
    m.position.set(hz.x + hz.w / 2, hz.y, 0);
    if (shadows) m.traverse((o) => { o.castShadow = true; });
    // high quality: a soft patch under obstacles that stand on the ground (it follows the
    // obstacle's own size, so it is drawn in the obstacle's stretched space)
    if (!isFlyer(hz.skin)) { const b = contactBlob(1.5, 1.3); if (b) { b.position.y = 0.02 / Math.max(0.1, hz.h); m.add(b); } }
    scene.add(m);
    return m;
  }
  const hazardMeshes: (THREE.Object3D | null)[] = level.hazards.map(() => null);

  // kaudi shells: one shared drawing for all of them (one draw call, not hundreds)
  const shellGeo = track(new THREE.SphereGeometry(0.2, 10, 8));
  // high quality: shells glow warmly (bright enough for the soft glow to pick them up)
  const shellMat = track(new THREE.MeshStandardMaterial(hq
    ? { color: '#fff7e6', roughness: 0.25, metalness: 0.15, emissive: '#ffcf70', emissiveIntensity: SHELL_GLOW }
    : { color: '#fff7e6', roughness: 0.3, metalness: 0.1, emissive: '#3b2f1a' }));
  const shellCount = Math.max(1, level.endless ? 3000 : level.kaudi.length);
  const shells = new THREE.InstancedMesh(shellGeo, shellMat, shellCount);
  shells.frustumCulled = false; // instances spread along the whole level
  scene.add(shells);
  const shellGone: number[] = Array.from({ length: shellCount }, () => -1);
  const shellShown: boolean[] = Array.from({ length: shellCount }, () => false);
  const sm = new THREE.Matrix4(), sq = new THREE.Quaternion(), sp = new THREE.Vector3(), ss = new THREE.Vector3(), yAxis = new THREE.Vector3(0, 1, 0);
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < shellCount; i++) shells.setMatrixAt(i, hidden);
  // high quality: one shared glowing material for lanterns and the gate's lights
  const glowMat = hq ? track(new THREE.MeshStandardMaterial({ color: '#fff1c2', emissive: '#ffb347', emissiveIntensity: LAMP_GLOW, roughness: 0.4 })) : null;
  const lampGeo = hq ? track(new THREE.SphereGeometry(0.14, 12, 10)) : null;
  const bulbGeo = hq ? track(new THREE.SphereGeometry(0.05, 8, 6)) : null;

  // rest spots: a chai stall and a shady mat, so the stop is easy to see
  // (built as the level grows, for Lambi Daud)
  let restsBuilt = 0;
  function buildNewRests() {
    const rs = level.rests ?? [];
    for (; restsBuilt < rs.length; restsBuilt++) {
      const r = rs[restsBuilt];
      let top = 0; for (const sd of level.solids) if (r.x0 + 1 >= sd.x && r.x0 + 1 < sd.x + sd.w && !sd.move) top = sd.y + sd.h;
      scene.add(buildRestSpot(r.x1 - r.x0, top, r.x0));
      const hut = contactBlob(3.4, 2.2); if (hut) { hut.position.set(r.x0 + (r.x1 - r.x0) / 2, top + 0.025, -1.9); scene.add(hut); }
      // high quality: a glowing lantern hangs at the chai stall
      if (glowMat) { const lamp = new THREE.Mesh(lampGeo!, glowMat); lamp.position.set(r.x0 + (r.x1 - r.x0) / 2 + 0.8, top + 1.55, -1.1); scene.add(lamp); }
      const bench = contactBlob(2.2, 0.9); if (bench) { bench.position.set(r.x0 + (r.x1 - r.x0) / 2 + 2.2, top + 0.025, -1.0); scene.add(bench); }
    }
  }
  buildNewRests();

  // checkpoints and the finish gate
  const newFlag = (cx: number) => { const f = buildFlag(); let top = 0; for (const sd of level.solids) if (cx >= sd.x && cx < sd.x + sd.w) top = sd.y + sd.h; f.group.position.set(cx, top, -1.1); f.group.visible = false; scene.add(f.group); return f; };
  const flags = level.checkpoints.map(newFlag);
  let gateTop = 0;
  if (!level.endless) { const t = buildTorana(); let top = 0; for (const sd of level.solids) if (level.finish >= sd.x && level.finish < sd.x + sd.w) top = sd.y + sd.h; gateTop = top; t.position.set(level.finish + 0.5, top, 0); scene.add(t);
    for (const z of [1.3, -1.3]) { const b = contactBlob(0.9, 0.9); if (b) { b.position.set(level.finish + 0.5, top + 0.025, z); scene.add(b); } }
    // high quality: a string of little lights along the gate's arch
    if (glowMat) for (let i = 0; i <= 18; i++) {
      const a = (i / 18) * Math.PI;
      const bulb = new THREE.Mesh(bulbGeo!, glowMat); bulb.position.set(level.finish + 0.5 + 0.22, top + 3.1 + Math.sin(a) * 1.3, Math.cos(a) * 1.3); scene.add(bulb);
    } }

  // ---- little effects, all from small reused pools (nothing is made while playing)
  const fx = makeEffects(scene, track, hq ? SPARK_GLOW : 1);

  // background: houses, trees and far hills of this world
  const background = buildBackground(scene, th, { span: span + 30, seed: level.id * 31 + 7, low, track, canvasTex });

  // the hero and its shadow
  const hero = buildHero(opts.hero);
  hero.group.scale.setScalar(1.12); // a little bigger, so the hero reads well on a phone
  {
    const hat = opts.hat ? buildHat(opts.hat) : null;
    if (hat) {
      // sits on top of the head, whichever hero it is (the auto-rickshaw wears it on its roof)
      const head = hero.head as THREE.Mesh;
      if (opts.hero === 'auto') hat.position.set(-0.04, 0.84, 0);
      else {
        head.geometry.computeBoundingBox();
        const top = head.position.y + (head.geometry.boundingBox?.max.y ?? 0.15) * head.scale.y;
        hat.position.set(head.position.x, top - 0.02, head.position.z);
      }
      hero.body.add(hat);
    }
  }
  if (shadows) hero.group.traverse((o) => { o.castShadow = true; });
  scene.add(hero.group);
  // the hero's shadow: a soft patch in high quality (it stays under the real shadow as contact shading)
  const shadow = hq && blobMat && blobGeo
    ? new THREE.Mesh(track(new THREE.PlaneGeometry(0.85, 0.85)), track(new THREE.MeshBasicMaterial({ map: blobTex, color: '#000000', transparent: true, opacity: 0.45, depthWrite: false })))
    : new THREE.Mesh(track(new THREE.CircleGeometry(0.35, 16)), track(new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.25 })));
  shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
  const bull = level.chase ? buildChaserModel(level.chase.skin) : null;
  if (bull) scene.add(bull);

  let camX = level.start.x + 3.5, camY = 2.4, camBack = 0, baseZ = 11.5;
  let wasGround = true, squashT = -10, squashKind = 0, celebrated = false;
  const sparkled: boolean[] = Array.from({ length: shellCount }, () => false);
  let lastT = -1;

  function groundTopBelow(x: number, y: number, t: number): number | null {
    let best: number | null = null;
    for (const sd of level.solids) { const p = solidAt(sd, t); const top = p.y + sd.h; if (x + HERO_W / 2 >= p.x && x + HERO_W / 2 <= p.x + sd.w && top <= y + 0.01 && (best === null || top > best)) best = top; }
    return best;
  }

  // ---- high quality: the soft glow is a separate small download, loaded after the level shows
  let post: Post | null = null, glowWanted = hq, disposed = false;
  if (hq) {
    import('./hqPost').then((m) => {
      if (disposed || !glowWanted) return;
      try { post = m.createPost(renderer, scene, camera, canvas.clientWidth || canvas.width, canvas.clientHeight || canvas.height); } catch { post = null; }
    }).catch(() => { /* no glow: the plain picture still works */ });
    hqSteps.push({ name: 'glow', weight: 5, off: () => { glowWanted = false; post?.dispose(); post = null; } });
  }

  function resize() {
    const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
    renderer.setSize(w, h, false);
    post?.setSize(w, h);
    camera.aspect = w / h;
    // narrow phone screens: step back a little so you can see what's coming
    baseZ = camera.aspect < 1 ? 15 : 11.5;
    camera.position.z = baseZ + camBack;
    camera.updateProjectionMatrix();
  }
  resize();

  /**
   * Builds what has come near and lets go of what is far away (behind, or far
   * ahead after a fall sends the hen back to a flag). A little slack on both
   * sides stops things being built and let go over and over.
   */
  function stream(t: number, s: State) {
    const lo = camX - BEHIND, hi = camX + AHEAD;
    for (let i = 0; i < level.solids.length; i++) {
      const sd = level.solids[i];
      const reach = sd.move ? Math.abs(sd.move.ax) : 0;
      const x0 = sd.x - reach, x1 = sd.x + sd.w + reach;
      if (!solidMeshes[i]) { if (x1 >= lo && x0 <= hi) solidMeshes[i] = buildSolid(sd); }
      else if (x1 < lo - 6 || x0 > hi + 6) { letGo(solidMeshes[i]!); solidMeshes[i] = null; }
    }
    for (let i = 0; i < level.hazards.length; i++) {
      const hz = level.hazards[i];
      const x = hazardAt(hz, s.moverStart[i], t);
      const x0 = Math.min(x, hz.x), x1 = Math.max(x, hz.x) + hz.w;
      if (!hazardMeshes[i]) { if (x1 >= lo && x0 <= hi) hazardMeshes[i] = buildHazard(hz); }
      else if (x1 < lo - 6 || x0 > hi + 6) { letGo(hazardMeshes[i]!); hazardMeshes[i] = null; }
    }
    flags.forEach((f, i) => { const cx = level.checkpoints[i]; f.group.visible = cx >= lo && cx <= hi; });
  }

  function draw(s: State) {
    const t = s.t;
    background.update?.(t);
    const h = s.hero;
    // after a restart (time went back) the camera jumps straight back to the start
    if (t < lastT) { lastT = -1; camX = h.x + 3.5; }
    if (level.endless) { buildNewRests(); while (flags.length < level.checkpoints.length) flags.push(newFlag(level.checkpoints[flags.length])); }
    stream(t, s);
    // moving planks and movers
    level.solids.forEach((sd, i) => { if (sd.move && solidMeshes[i]) { const p = solidAt(sd, t); solidMeshes[i]!.position.set(p.x, p.y, 0); } });
    level.hazards.forEach((hz, i) => {
      const m = hazardMeshes[i];
      if (!m) return;
      if (hz.mover) {
        const x = hazardAt(hz, s.moverStart[i], t); m.position.x = x + hz.w / 2;
        if (s.moverStart[i] !== null) m.traverse((c) => { if (c.name === 'spin') c.rotation.z = t * 8; });
      }
      if (isFlyer(hz.skin)) { m.children.forEach((c) => { if (c.name === 'wing') c.rotation.x = Math.sin(t * 14) * 0.6 * (c.position.z > 0 ? 1 : -1); }); }
    });
    // shells: spin, and pop when collected (only the ones near the camera are moved)
    const lo = camX - BEHIND, hi = camX + AHEAD;
    let changed = false;
    for (let i = 0; i < Math.min(shellCount, level.kaudi.length); i++) {
      const k = level.kaudi[i];
      const inWin = k.x >= lo - 4 && k.x <= hi;
      let y = k.y, sc = 1, show = inWin;
      if (s.collected[i]) {
        if (shellGone[i] < 0) shellGone[i] = t;
        const f = (t - shellGone[i]) / 0.3;
        if (f >= 1 || f < 0) show = false; else { y = k.y + f * 0.8; sc = 1 + f; }
      } else shellGone[i] = -1; // a restart puts shells back
      if (!show) { if (shellShown[i]) { shells.setMatrixAt(i, hidden); shellShown[i] = false; changed = true; } continue; }
      sq.setFromAxisAngle(yAxis, s.collected[i] ? 0 : t * 3 + i);
      sm.compose(sp.set(k.x, y, 0), sq, ss.set(sc, 0.7 * sc, 0.55 * sc));
      shells.setMatrixAt(i, sm); shellShown[i] = true; changed = true;
    }
    if (changed) shells.instanceMatrix.needsUpdate = true;
    // a sparkle where a shell was picked up
    for (let i = 0; i < Math.min(shellCount, level.kaudi.length); i++) if (s.collected[i] && !sparkled[i]) { sparkled[i] = true; fx.sparkle(level.kaudi[i].x, level.kaudi[i].y); }
    // a restart puts the sparkles back
    if (s.kaudiCount === 0 && sparkled.some(Boolean)) sparkled.fill(false);
    flags.forEach((f, i) => { if (!f.group.visible) return; const reached = s.checkpoint.x >= level.checkpoints[i]; (f.cloth.material as THREE.MeshLambertMaterial).color.set(reached ? '#f97316' : '#a855f7'); f.cloth.rotation.y = Math.sin(t * 3 + i) * 0.3; });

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
    // squash on landing, stretch on take-off (a short spring)
    const nowS = performance.now() / 1000;
    if (h.onGround !== wasGround) {
      if (h.onGround) { squashT = nowS; squashKind = -1; fx.dust(h.x + HERO_W / 2, h.y, 4); }
      else if (h.vy > 3) { squashT = nowS; squashKind = 1; fx.dust(h.x + HERO_W / 2, h.y, 3); }
      wasGround = h.onGround;
    }
    const spring = Math.max(0, 1 - (nowS - squashT) / 0.18);
    const springY = 1 + squashKind * 0.18 * spring, springXZ = 1 - squashKind * 0.12 * spring;
    hero.body.scale.set(springXZ, (hh / HERO_H) * springY, springXZ);
    hero.body.rotation.z = !h.onGround ? Math.max(-0.4, Math.min(0.3, h.vy * 0.03)) : 0;
    hero.group.visible = !(h.invulnT > 0 && Math.floor(t * 12) % 2 === 0);
    const gtop = groundTopBelow(h.x, h.y, t);
    shadow.visible = gtop !== null && (!shadows || (hq && contactOn));
    if (gtop !== null) { shadow.position.set(h.x + HERO_W / 2, gtop + 0.02, 0); const k = Math.max(0.3, 1 - (h.y - gtop) * 0.2); shadow.scale.setScalar(k); }
    if (bull) bull.visible = s.chaserX > -900; // a journey's chaser only shows in its chase stretches
    if (bull && bull.visible) {
      bull.position.set(s.chaserX, 0, 0);
      let top = 0; for (const sd of level.solids) if (s.chaserX >= sd.x && s.chaserX < sd.x + sd.w) top = sd.y + sd.h;
      bull.position.y = top;
      bull.traverse((c) => { if (c.name === 'leg') c.rotation.z = Math.sin(t * 16 + c.position.x * 5 + c.position.z * 3) * 0.5; else if (c.name === 'spin') c.rotation.z = -t * 9; });
    }

    // camera follows smoothly, looks a little ahead when running, and steps back in a chase
    const dt = lastT < 0 ? 1 : Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
    const k = 1 - Math.pow(0.002, dt);
    const ahead = h.vx > 4 ? 1.2 : 0;
    camX += (h.x + 3.5 + ahead - camX) * (dt === 1 ? 1 : k);
    const chasing = !!level.chase && s.chaserX > -900;
    camBack += ((chasing ? 2 : 0) - camBack) * (dt === 1 ? 1 : k * 0.5);
    camera.position.z = baseZ + camBack;
    // the finish: marigolds burst from the gate
    if (s.status === 'won' && !celebrated) { celebrated = true; fx.burst(level.finish + 0.5, gateTop + 3); }
    if (s.status === 'playing' && celebrated && t < 1) celebrated = false;
    fx.update(nowS);
    camY += (Math.max(2.3, h.y + 1.9) - camY) * (dt === 1 ? 1 : k * 0.7);
    camera.position.x = camX; camera.position.y = camY + 0.6;
    camera.lookAt(camX, camY - 0.6, 0);
    if (shadows) { sun.position.set(camX - 8, 14, 10); sun.target.position.set(camX, 0, 0); }
    if (rim) { rim.position.set(camX + 6, 6, -10); rim.target.position.set(camX, 1, 0); }
    if (shineTex) shineTex.offset.x = (t * 0.035) % 1;
    // light shafts drift slowly past (a little parallax), and breathe a little
    shafts.forEach((m, i) => {
      const lane = SHAFT_SPACING * SHAFT_COUNT;
      const off = ((((i * SHAFT_SPACING - camX * 0.35) % lane) + lane) % lane) - lane / 2;
      m.position.x = camX + off;
      (m.material as THREE.MeshBasicMaterial).opacity = (0.13 + 0.04 * Math.sin(t * 0.7 + i * 1.7)) * evening;
    });
    if (post) post.render(); else renderer.render(scene, camera);
  }

  // ---- lighter picture when frames get slow: less sharp, then no shadows, then less far away
  let lightness = 0;
  function shadowsOff() {
    renderer.shadowMap.enabled = false; sun.castShadow = false;
    scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined; if (Array.isArray(m)) m.forEach((x) => { x.needsUpdate = true; }); else if (m) m.needsUpdate = true; });
  }
  if (rim) hqSteps.push({ name: 'rim', weight: 1, off: () => { rim.visible = false; } });
  if (shadows) hqSteps.push({ name: 'shadows', weight: 4, off: shadowsOff });
  function degrade(): boolean {
    // high quality: take the extra effects away first, one at a time
    if (takeHeaviest(hqSteps)) return true;
    lightness += 1;
    if (lightness === 1) { renderer.setPixelRatio(Math.max(0.75, renderer.getPixelRatio() * 0.7)); resize(); return true; }
    if (lightness === 2 && shadows && renderer.shadowMap.enabled) { shadowsOff(); return true; }
    if (lightness <= 3) { camera.far = 60; camera.updateProjectionMatrix(); (scene.fog as THREE.Fog).near = 22; (scene.fog as THREE.Fog).far = 45; return true; }
    if (lightness === 4 && renderer.getPixelRatio() > 0.6) { renderer.setPixelRatio(0.6); resize(); return true; }
    return false;
  }

  function dispose() {
    disposed = true; post?.dispose(); post = null;
    disposables.forEach((d) => { try { d.dispose(); } catch { /* ignore */ } });
    scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); const mat = m.material as THREE.Material | THREE.Material[] | undefined; if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose(); });
    renderer.dispose();
    // give the drawing surface back to the browser now (it only keeps a few; without this,
    // after many levels Chrome warns "Too many active WebGL contexts" and memory grows)
    try { renderer.forceContextLoss(); } catch { /* already gone */ }
    clearLambertCache();
  }

  function dropExtras() { takeAll(hqSteps); }

  return { draw, resize, dispose, degrade, hq, dropExtras };
}
