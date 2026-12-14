/**
 * Lagori in 3D (Three.js / WebGL). Works in every modern browser on phones
 * and computers. This module is only downloaded when the 3D view is used.
 *
 * It only DRAWS: the rules and physics stay in engine.ts (the same code the
 * test player used to clear all 10,000 levels). Engine positions map to the
 * 3D world like this:
 * - Throw: engine x (towards the stack) becomes depth, and engine height
 *   becomes height. Around the stack the depth scale matches the stone size,
 *   so the ball touches a stone in 3D exactly when the engine says "hit".
 * - Rebuild: the engine's field (x, y) becomes the ground plane around the
 *   tower.
 * Every level's place, sky, festival, kids, stones and ball come from
 * theme.ts, so each level looks different here too.
 */
import * as THREE from 'three';
import {
  BALL_R, BALL_START, dodging, FLOOR, fielderPos, kidX, KID_Y, nextStone, simulateThrow, stackStoneY, stackXAt, stoneSize, dragToVelocity,
  type Obstacle, type State,
} from './engine';
import type { Kid, Theme } from './theme';

// ---------------------------------------------------------------- engine → world

const KS = 1 / 95;  // stone size & all heights
const KZ = 1 / 24;  // depth (throw distance)
const KFX = 1 / 55; // rebuild field: sideways
const KFZ = 1 / 26; // rebuild field: front/back
const Z0 = 2;       // where the thrower stands

/** Depth of engine x, given where the stack is (sx). See the file comment. */
function zOf(x: number, sx: number, R: number) {
  const a = sx - R, b = sx + R;
  return Z0 - (Math.min(x, a) - BALL_START.x) * KZ - Math.max(0, Math.min(x, b) - a) * KS - Math.max(0, x - b) * KZ;
}
const yOf = (y: number) => (FLOOR - y) * KS;

export interface View3D {
  /** aiming: angle (deg) and power (0–1), or null when not aiming */
  aim: { dx: number; dy: number } | null;
  thrownAt: number;
  /** keyboard-selected stone while rebuilding (-1 = none) */
  cursor: number;
}

export interface Lagori3D {
  draw(s: State, view: View3D, now: number): void;
  /** stone id under a screen point (client coords), or -1 */
  pick(s: State, clientX: number, clientY: number): number;
  /** stone ids sorted left → right on screen (for keyboard selection) */
  order(s: State): number[];
  resize(): void;
  dispose(): void;
}

export function webglAvailable(): boolean {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

// ---------------------------------------------------------------- small helpers

function seeded(a: number) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const mat = (color: string, o: { flat?: boolean; [k: string]: unknown } = {}) => {
  const { flat, ...rest } = o;
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, flatShading: !!flat, ...(rest as object) });
};
function canvasTex(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void, repeat = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (repeat !== 1) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
  return t;
}

// ---------------------------------------------------------------- sky & light per level

const SKY: Record<Theme['sky'], { grad: [number, string][]; fog: string; near: number; far: number; sun: string; sunI: number; hemi: [string, string, number]; disc?: [string, number, number, number] }> = {
  sunrise: { grad: [[0, '#3b2a5a'], [0.55, '#f472b6'], [1, '#fdba74']], fog: '#f4b6a6', near: 18, far: 75, sun: '#ffd1b0', sunI: 2.2, hemi: ['#ffd6c9', '#6b3f1f', 1.05], disc: ['#fff1c2', -9, 5, 3] },
  noon: { grad: [[0, '#1d4ed8'], [0.6, '#60a5fa'], [1, '#dbeafe']], fog: '#cfe3f8', near: 24, far: 90, sun: '#ffffff', sunI: 2.6, hemi: ['#e0f2fe', '#78716c', 1.0], disc: ['#fffbe0', 10, 14, 2.4] },
  sunset: { grad: [[0, '#1e3a5f'], [0.55, '#f59e0b'], [1, '#fde68a']], fog: '#f3c27a', near: 18, far: 72, sun: '#ffd9a0', sunI: 2.3, hemi: ['#ffe2b8', '#6b3f1f', 1.1], disc: ['#fff1c2', 9, 7, 3.2] },
  night: { grad: [[0, '#020617'], [0.7, '#0f172a'], [1, '#312e81']], fog: '#1e1b4b', near: 14, far: 60, sun: '#a5b4fc', sunI: 0.55, hemi: ['#6366f1', '#1c1917', 0.55], disc: ['#fef9c3', -8, 10, 2.2] },
  monsoon: { grad: [[0, '#1f2937'], [0.6, '#4b5563'], [1, '#9ca3af']], fog: '#8b95a3', near: 12, far: 55, sun: '#e5e7eb', sunI: 1.1, hemi: ['#cbd5e1', '#374151', 1.15] },
  fog: { grad: [[0, '#64748b'], [0.6, '#94a3b8'], [1, '#e2e8f0']], fog: '#dbe3ec', near: 8, far: 42, sun: '#ffffff', sunI: 1.3, hemi: ['#f1f5f9', '#94a3b8', 1.25] },
};

const GROUND: Record<Theme['ground'], [string, string[]]> = {
  mud: ['#9a5b2e', ['rgba(255,220,170,0.15)', 'rgba(40,20,10,0.2)']],
  sand: ['#e3b778', ['rgba(255,255,255,0.25)', 'rgba(140,90,40,0.15)']],
  grass: ['#4d7c0f', ['rgba(190,242,100,0.18)', 'rgba(0,0,0,0.18)']],
  tiles: ['#b8b0a6', ['rgba(0,0,0,0.12)', 'rgba(255,255,255,0.15)']],
  snow: ['#eef2f7', ['rgba(148,163,184,0.25)', 'rgba(255,255,255,0.9)']],
  concrete: ['#9ca3af', ['rgba(255,255,255,0.1)', 'rgba(0,0,0,0.12)']],
};

const STONE_TONES: Record<Theme['stones'], string[]> = {
  river: ['#7b736b', '#8b8178', '#6b625a', '#857a6e', '#9a8f84', '#736a61', '#8f857a', '#7d7469', '#948a7f', '#6e665e'],
  painted: ['#ef4444', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#ec4899', '#f43f5e', '#84cc16'],
  sandstone: ['#c2410c', '#b45309', '#d97706', '#c2853f', '#a8622a', '#cf8a4b', '#b8743a', '#d0955a', '#a65f2a', '#c98545'],
  slate: ['#475569', '#52606d', '#3f4b59', '#5b6776', '#4a5562', '#64748b', '#556270', '#4d5866', '#5f6b79', '#465260'],
};

/** A flat river stone: a squashed, slightly lumpy disc. */
function stoneGeo(r: number, h: number, s: number) {
  const geo = new THREE.CylinderGeometry(r, r * 1.04, h, 16, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const a = Math.atan2(v.z, v.x), k = 1 + Math.sin(a * 3 + s) * 0.05 + Math.sin(a * 5 + s * 2) * 0.03;
    v.x *= k; v.z *= k;
    if (Math.abs(v.y) > h * 0.4) { const rr = Math.hypot(v.x, v.z) / r; v.y *= 1 - 0.25 * rr * rr; }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------- kids

interface KidRig { group: THREE.Group; legL: THREE.Object3D; legR: THREE.Object3D; armL: THREE.Object3D; armR: THREE.Object3D; body: THREE.Mesh; shirt: THREE.MeshStandardMaterial; held: THREE.Mesh }
type Pose = 'ready' | 'aim' | 'throw' | 'run' | 'jump' | 'hit' | 'cheer';

function makeKid(k: Kid, ballMesh: () => THREE.Mesh): KidRig {
  const g = new THREE.Group();
  const S = mat(k.skin), C = mat(k.shirt), B = mat(k.bottomColour), Hm = mat(k.hairColour);
  const limb = (len: number, r: number, m: THREE.Material) => {
    const geo = new THREE.CapsuleGeometry(r, len, 4, 8); geo.translate(0, -len / 2, 0);
    const pivot = new THREE.Object3D(); const mesh = new THREE.Mesh(geo, m); mesh.castShadow = true; pivot.add(mesh); return pivot;
  };
  const legL = limb(0.42, 0.06, k.bottom === 'pants' ? B : S), legR = limb(0.42, 0.06, k.bottom === 'pants' ? B : S);
  legL.position.set(-0.09, 0.5, 0); legR.position.set(0.09, 0.5, 0); g.add(legL, legR);
  let hips: THREE.Mesh;
  if (k.bottom === 'skirt') { hips = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.36, 14, 1, true), B); hips.position.y = 0.52; }
  else if (k.bottom === 'lungi') { hips = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.42, 12), B); hips.position.y = 0.45; }
  else { hips = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.18, 10), B); hips.position.y = 0.56; }
  hips.castShadow = true; g.add(hips);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.3, 4, 10), C); body.position.y = 0.86; body.castShadow = true; g.add(body);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.018, 6, 20), mat(k.trim)); trim.rotation.x = Math.PI / 2; trim.position.y = 0.68; g.add(trim);
  const armL = limb(0.34, 0.05, S), armR = limb(0.34, 0.05, S);
  armL.position.set(-0.19, 1.05, 0); armR.position.set(0.19, 1.05, 0); g.add(armL, armR);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14), S); head.position.y = 1.32; head.castShadow = true; g.add(head);
  for (const sx of [-0.05, 0.05]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), mat('#111111')); eye.position.set(sx, 1.34, 0.135); g.add(eye); }
  if (k.hair === 'cap') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(k.shirt)); cap.position.y = 1.36; g.add(cap);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.14), mat(k.shirt)); brim.position.set(0, 1.37, 0.17); g.add(brim);
  } else {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.158, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2.1), Hm); hair.position.y = 1.335; hair.rotation.x = -0.25; g.add(hair);
    if (k.hair === 'braid' || k.hair === 'ponytail') { const b = limb(k.hair === 'braid' ? 0.3 : 0.2, 0.04, Hm); b.position.set(0, 1.32, -0.13); b.rotation.x = 0.3; g.add(b); }
    if (k.hair === 'bun') { const bun = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), Hm); bun.position.set(0, 1.42, -0.12); g.add(bun); }
    if (k.hair === 'spiky') for (let i = -2; i <= 2; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 5), Hm); sp.position.set(i * 0.05, 1.49, -0.02); g.add(sp); }
  }
  if (k.girl) { const bindi = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), mat('#dc2626')); bindi.position.set(0, 1.4, 0.142); g.add(bindi); }
  const held = ballMesh(); held.visible = false; held.position.set(0, -0.4, 0.02); armR.add(held);
  return { group: g, legL, legR, armL, armR, body, shirt: C, held };
}

function pose(rig: KidRig, p: Pose, t: number) {
  const sw = Math.sin(t / 90);
  rig.legL.rotation.set(0, 0, 0); rig.legR.rotation.set(0, 0, 0); rig.armL.rotation.set(0, 0, -0.15); rig.armR.rotation.set(0, 0, 0.15);
  rig.group.position.y = 0;
  if (p === 'aim') { rig.armR.rotation.set(-1.9, 0, 0.3); rig.armL.rotation.set(0.9, 0, -0.3); }
  else if (p === 'throw') { rig.armR.rotation.set(-2.8, 0, 0); rig.armL.rotation.set(0.5, 0, 0); }
  else if (p === 'run') { rig.legL.rotation.x = sw * 0.7; rig.legR.rotation.x = -sw * 0.7; rig.armL.rotation.x = -sw * 0.8; rig.armR.rotation.x = sw * 0.8; }
  else if (p === 'jump') { rig.group.position.y = 0.45; rig.legL.rotation.x = -0.9; rig.legR.rotation.x = -0.7; rig.armL.rotation.set(0, 0, -2.6); rig.armR.rotation.set(0, 0, 2.6); }
  else if (p === 'cheer') { rig.group.position.y = Math.abs(Math.sin(t / 140)) * 0.25; rig.armL.rotation.set(0, 0, -2.7); rig.armR.rotation.set(0, 0, 2.7); }
  rig.shirt.emissive.set(p === 'hit' ? '#ef4444' : '#000000');
  rig.shirt.emissiveIntensity = p === 'hit' ? 0.8 : 0;
}

// ---------------------------------------------------------------- scenery

type Add = (m: THREE.Object3D, x: number, y: number, z: number, cast?: boolean) => THREE.Object3D;

function hut(add: Add, x: number, z: number, s: number, r: () => number) {
  const g = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 1.3, 10), mat('#9a5a2e', { flat: true })); wall.position.y = 0.65;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.65, 1.3, 10), mat('#c9962e', { flat: true })); roof.position.y = 1.9;
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.75, 0.05), mat('#3b1d0b')); door.position.set(0, 0.4, 1.17);
  g.add(wall, roof, door); g.scale.setScalar(s); g.rotation.y = r() * 0.6 - 0.3; add(g, x, 0, z);
}
function tree(add: Add, x: number, z: number, s: number, leaf = '#4d7c0f') {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.2, 7), mat('#5a3a22', { flat: true })); t.position.y = 1.1; g.add(t);
  for (const [dx, dy, dz, rad] of [[0, 2.8, 0, 1.2], [0.8, 2.4, 0.2, 0.9], [-0.8, 2.5, -0.1, 0.95], [0.1, 3.4, 0.3, 0.8]]) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(rad, 0), mat(leaf, { flat: true })); b.position.set(dx, dy, dz); g.add(b); }
  g.scale.setScalar(s); add(g, x, 0, z);
}
function palm(add: Add, x: number, z: number, s: number, lean: number) {
  const g = new THREE.Group(); let px = 0, py = 0;
  for (let i = 0; i < 8; i++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.13 - i * 0.008, 0.15 - i * 0.008, 0.6, 7), mat('#8b6a3e', { flat: true })); px += lean * 0.036 * i; seg.position.set(px, py + 0.3, 0); seg.rotation.z = -lean * 0.35; g.add(seg); py += 0.58; }
  for (let k = 0; k < 8; k++) { const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.25, 2.1, 4), mat('#15803d', { flat: true })); const a = (k / 8) * Math.PI * 2; leaf.position.set(px + Math.cos(a) * 0.8, py + 0.1, Math.sin(a) * 0.8); leaf.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2); g.add(leaf); }
  g.scale.setScalar(s); add(g, x, 0, z);
}
function pine(add: Add, x: number, z: number, s: number, snow: boolean) {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.8, 6), mat('#4a2f1b')); t.position.y = 0.4; g.add(t);
  [[1.0, 1.2], [0.8, 1.9], [0.55, 2.5]].forEach(([rad, y]) => { const c = new THREE.Mesh(new THREE.ConeGeometry(rad, 1.2, 7), mat('#14532d', { flat: true })); c.position.y = y; g.add(c); if (snow) { const sn = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.55, 0.45, 7), mat('#f8fafc', { flat: true })); sn.position.y = y + 0.4; g.add(sn); } });
  g.scale.setScalar(s); add(g, x, 0, z);
}
function hills(add: Add, color: string, n: number, dist: number, hgt: number, r: () => number) {
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), mat(color, { flat: true })); m.scale.set(14 + r() * 14, hgt * (0.6 + r() * 0.6), 8); add(m, -60 + i * (120 / n) + r() * 6, 0, -dist - r() * 10, false); }
}
function windowsTex(lit: boolean) {
  return canvasTex(64, 128, (g) => {
    g.fillStyle = lit ? '#1e293b' : '#cbd5e1'; g.fillRect(0, 0, 64, 128);
    for (let y = 8; y < 120; y += 16) for (let x = 6; x < 58; x += 14) { g.fillStyle = lit ? (Math.random() < 0.7 ? '#fde047' : '#334155') : '#475569'; g.fillRect(x, y, 8, 10); }
  });
}

function buildPlace(th: Theme, add: Add, r: () => number, farZ: number) {
  const n = th.sky === 'night';
  const leaf = n ? '#1a2e05' : '#4d7c0f';
  const hillC = n ? '#0b1120' : th.sky === 'fog' ? '#94a3b8' : '#6b2f1d';
  switch (th.place) {
    case 'village':
      hills(add, hillC, 7, 40, 7, r);
      hut(add, -7, farZ - 6, 1.1, r); hut(add, -3.5, farZ - 10, 0.9, r); hut(add, 7.5, farZ - 7, 1, r); hut(add, 4, farZ - 12, 0.8, r);
      tree(add, -1.5, farZ - 8, 1.2, leaf); tree(add, 10, farZ - 1, 1, leaf);
      break;
    case 'temple': {
      hills(add, hillC, 5, 45, 5, r);
      const cols = ['#d97706', '#ea580c', '#dc2626', '#c2410c', '#d97706', '#ea580c', '#b45309'];
      cols.forEach((c, i) => add(new THREE.Mesh(new THREE.BoxGeometry(9 - i * 1.15, 1.3, 3 - i * 0.25), mat(n ? '#57534e' : c, { flat: true })), 0, 0.65 + i * 1.3, farZ - 18));
      add(new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 8), mat('#facc15', { metalness: 0.4, roughness: 0.4 })), 0, 9.9, farZ - 18);
      for (const x of [-14, 14]) add(new THREE.Mesh(new THREE.BoxGeometry(14, 2.4, 1), mat(n ? '#44403c' : '#f5f5f4')), x, 1.2, farZ - 16);
      tree(add, -9, farZ - 6, 1.1, leaf); tree(add, 10, farZ - 8, 1, leaf);
      break;
    }
    case 'beach': {
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(260, 90), new THREE.MeshStandardMaterial({ color: n ? '#0c1a2e' : '#0284c7', roughness: 0.25, metalness: 0.1 }));
      sea.rotation.x = -Math.PI / 2; add(sea, 0, 0.02, farZ - 55, false);
      for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(260, 0.25), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 })); f.rotation.x = -Math.PI / 2; add(f, 0, 0.03, farZ - 12 - i * 3.5, false); }
      const boat = new THREE.Mesh(new THREE.BoxGeometry(3, 0.5, 1), mat(n ? '#451a03' : '#b45309')); add(boat, -6, 0.3, farZ - 30);
      palm(add, -7, farZ - 2, 1.3, 0.4); palm(add, 8, farZ - 4, 1.2, -0.4); palm(add, -4, farZ - 10, 1.1, 0.2); palm(add, 11, farZ + 2, 1, -0.3);
      break;
    }
    case 'paddy':
      hills(add, n ? '#0f1f0a' : '#3f6212', 6, 45, 6, r);
      for (let i = 0; i < 6; i++) {
        const terr = new THREE.Mesh(new THREE.BoxGeometry(60, 0.3 + i * 0.35, 3), mat(n ? '#14290a' : i % 2 ? '#65a30d' : '#84cc16', { flat: true })); add(terr, 0, (0.3 + i * 0.35) / 2, farZ - 6 - i * 3, false);
        const water = new THREE.Mesh(new THREE.PlaneGeometry(60, 0.6), new THREE.MeshStandardMaterial({ color: '#7dd3fc', roughness: 0.2 })); water.rotation.x = -Math.PI / 2; add(water, 0, 0.32 + i * 0.35, farZ - 5 - i * 3, false);
      }
      palm(add, -8, farZ - 3, 1.1, 0.2); palm(add, 9, farZ - 4, 1.0, -0.2); hut(add, 6, farZ - 22, 0.9, r);
      break;
    case 'desert': {
      for (let i = 0; i < 8; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), mat(n ? '#4a3416' : i % 2 ? '#f59e0b' : '#d97706', { flat: true })); d.scale.set(10 + r() * 8, 2 + r() * 3, 6 + r() * 4); add(d, -40 + i * 11, 0, farZ - 10 - r() * 25, false); }
      const camel = new THREE.Group(), cm = mat(n ? '#1c1917' : '#92400e');
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.8, 10, 8), cm); b.scale.set(1.3, 0.8, 0.7); b.position.y = 1.9; camel.add(b);
      const hump = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), cm); hump.position.y = 2.5; camel.add(hump);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 1.1, 6), cm); neck.position.set(1.1, 2.4, 0); neck.rotation.z = -0.6; camel.add(neck);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.25, 0.25), cm); head.position.set(1.55, 2.85, 0); camel.add(head);
      for (const [lx, lz] of [[-0.6, 0.25], [-0.6, -0.25], [0.6, 0.25], [0.6, -0.25]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 1.5, 5), cm); l.position.set(lx, 0.75, lz); camel.add(l); }
      add(camel, -8, 0, farZ - 6);
      const fortC = mat(n ? '#57534e' : '#fcd34d', { flat: true });
      add(new THREE.Mesh(new THREE.BoxGeometry(8, 3, 2), fortC), 9, 1.5, farZ - 20);
      for (const fx of [5, 13]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1, 4.5, 8), fortC), fx, 2.25, farZ - 20);
      break;
    }
    case 'tea':
      for (let k = 0; k < 3; k++) hills(add, n ? '#0b2412' : ['#15803d', '#166534', '#14532d'][k], 6, 18 + k * 10, 5 + k * 2, r);
      for (let row = 0; row < 7; row++) for (let i = 0; i < 14; i++) { const bush = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), mat(n ? '#14532d' : '#16a34a', { flat: true })); bush.scale.y = 0.6; add(bush, -13 + i * 2 + (row % 2), 0.3, farZ - 4 - row * 2.2); }
      for (const x of [-9, -3, 6, 11]) { const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5, 5), mat('#e7e5e4')); add(tr, x, 2.5, farZ - 10); const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 0), mat('#4d7c0f', { flat: true })); add(c, x, 5.2, farZ - 10); }
      break;
    case 'himalaya': {
      for (const [x, z, sz] of [[-30, -60, 26], [0, -75, 34], [32, -62, 24], [-12, -50, 16], [18, -48, 14]]) {
        add(new THREE.Mesh(new THREE.ConeGeometry(sz * 0.9, sz, 6), mat(n ? '#1e293b' : '#64748b', { flat: true })), x, sz / 2, farZ + z + 8, false);
        add(new THREE.Mesh(new THREE.ConeGeometry(sz * 0.36, sz * 0.4, 6), mat('#f8fafc', { flat: true })), x, sz * 0.81, farZ + z + 8, false);
      }
      for (let i = 0; i < 10; i++) pine(add, (i % 2 ? 1 : -1) * (5 + r() * 10), farZ - 4 - r() * 14, 1 + r() * 0.6, th.ground === 'snow');
      const fl = ['#2563eb', '#f8fafc', '#dc2626', '#16a34a', '#facc15'];
      for (let i = 0; i < 22; i++) { const u = i / 21; add(new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.45), new THREE.MeshStandardMaterial({ color: fl[i % 5], side: THREE.DoubleSide })), -6 + 12 * u, 3.4 - Math.sin(u * Math.PI) * 0.9, farZ - 3, false); }
      break;
    }
    case 'rooftop': {
      for (let i = 0; i < 14; i++) {
        const w = 3 + r() * 4, h = 6 + r() * 16;
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 4), new THREE.MeshStandardMaterial({ map: windowsTex(n), color: n ? '#ffffff' : ['#cbd5e1', '#fca5a5', '#fde68a', '#a8a29e'][i % 4], emissive: n ? '#ffffff' : '#000000', emissiveMap: n ? windowsTex(true) : null, emissiveIntensity: n ? 0.6 : 0 }));
        add(b, -30 + i * 4.6, h / 2, farZ - 14 - r() * 8, false);
        if (r() < 0.5) add(new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.1, 10), mat('#1e3a8a')), -30 + i * 4.6, h + 0.55, farZ - 14);
      }
      // the terrace wall around you
      for (const [x, z, w, d] of [[0, farZ - 3, 30, 0.3], [-8, 0, 0.3, 30], [8, 0, 0.3, 30]] as [number, number, number, number][]) add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.9, d), mat(n ? '#334155' : '#e5e7eb')), x, 0.45, z);
      break;
    }
    case 'school': {
      hills(add, hillC, 5, 45, 5, r);
      const bld = new THREE.Mesh(new THREE.BoxGeometry(20, 5, 3), new THREE.MeshStandardMaterial({ map: canvasTex(256, 64, (g) => { g.fillStyle = n ? '#57534e' : '#fde68a'; g.fillRect(0, 0, 256, 64); for (let row = 0; row < 2; row++) for (let i = 0; i < 12; i++) { g.fillStyle = n ? '#fde047' : '#0ea5e9'; g.fillRect(8 + i * 21, 8 + row * 28, 12, 16); } }) }));
      add(bld, 0, 2.5, farZ - 12);
      add(new THREE.Mesh(new THREE.BoxGeometry(21, 0.4, 3.4), mat(n ? '#7f1d1d' : '#b91c1c')), 0, 5.2, farZ - 12);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 7, 6), mat('#9ca3af')), -9, 3.5, farZ - 6);
      ['#f97316', '#ffffff', '#16a34a'].forEach((c, i) => add(new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.4), new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide })), -8.05, 6.7 - i * 0.4, farZ - 6, false));
      tree(add, 9, farZ - 4, 1, leaf);
      break;
    }
    case 'ghat': {
      const river = new THREE.Mesh(new THREE.PlaneGeometry(260, 30), new THREE.MeshStandardMaterial({ color: n ? '#172554' : '#0284c7', roughness: 0.3 }));
      river.rotation.x = -Math.PI / 2; add(river, 0, 0.02, farZ - 22, false);
      for (let i = 0; i < 3; i++) add(new THREE.Mesh(new THREE.BoxGeometry(60, 0.25, 1.2), mat(n ? '#57534e' : '#d6d3d1')), 0, 0.12 + i * 0.25, farZ - 5 - i * 1.2, false);
      for (const [x, h] of [[-14, 5], [-7, 7], [0, 4], [7, 8], [14, 5.5]]) {
        add(new THREE.Mesh(new THREE.BoxGeometry(3, h, 3), mat(n ? '#57534e' : '#fef3c7', { flat: true })), x, h / 2, farZ - 40, false);
        add(new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.6, 8), mat(n ? '#78350f' : '#f97316', { flat: true })), x, h + 1.3, farZ - 40, false);
      }
      for (const x of [-6, 5]) add(new THREE.Mesh(new THREE.BoxGeometry(3, 0.4, 1), mat('#92400e')), x, 0.2, farZ - 18);
      break;
    }
    case 'forest':
      hills(add, n ? '#052e16' : '#166534', 7, 40, 8, r);
      for (let i = 0; i < 22; i++) tree(add, (r() - 0.5) * 34, farZ - 3 - r() * 24, 0.8 + r() * 0.7, n ? '#052e16' : ['#166534', '#15803d', '#3f6212'][i % 3]);
      break;
    case 'fort': {
      hills(add, hillC, 6, 50, 6, r);
      const st = mat(n ? '#44403c' : '#c2a878', { flat: true });
      add(new THREE.Mesh(new THREE.BoxGeometry(34, 5, 2), st), 0, 2.5, farZ - 14);
      for (let x = -16; x <= 16; x += 2) add(new THREE.Mesh(new THREE.BoxGeometry(1, 0.8, 2), st), x, 5.4, farZ - 14);
      for (const x of [-17, 0, 17]) { add(new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 8, 10), st), x, 4, farZ - 14); add(new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(n ? '#7c2d12' : '#b45309')), x, 8, farZ - 14); }
      break;
    }
  }
}

function buildFestival(th: Theme, add: Add, scene: THREE.Scene, r: () => number, farZ: number) {
  if (th.festival === 'diwali') {
    for (let i = 0; i < 30; i++) { const u = i / 29; add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: ['#fde047', '#f97316', '#f472b6', '#4ade80'][i % 4] })), -10 + 20 * u, 3.4 - Math.sin(u * Math.PI) * 0.9, farZ - 4, false); }
    for (let i = 0; i < 9; i++) {
      const x = -6 + i * 1.6, z = Z0 - 1.2 - (i % 2) * 1.0;
      add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('#b45309')), x, 0.16, z, false);
      add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: '#fde047' })), x, 0.26, z, false);
      if (i % 3 === 0) { const l = new THREE.PointLight('#fbbf24', 1.6, 4.5, 2); l.position.set(x, 0.5, z); scene.add(l); }
    }
  } else if (th.festival === 'holi') {
    const cols = ['#f472b6', '#facc15', '#22d3ee', '#a3e635', '#c084fc', '#fb923c'];
    for (let i = 0; i < 20; i++) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.6 + r() * 1.1, 20), new THREE.MeshBasicMaterial({ color: cols[i % 6], transparent: true, opacity: 0.55 })); m.rotation.x = -Math.PI / 2; add(m, (r() - 0.5) * 18, 0.015 + i * 0.0005, Z0 + 1 - r() * 16, false); }
    for (let i = 0; i < 10; i++) add(new THREE.Mesh(new THREE.SphereGeometry(0.5 + r() * 0.8, 10, 8), new THREE.MeshBasicMaterial({ color: cols[i % 6], transparent: true, opacity: 0.25 })), (r() - 0.5) * 16, 1.5 + r() * 3, Z0 - 4 - r() * 12, false);
  } else if (th.festival === 'sankranti') {
    const cols = ['#ef4444', '#facc15', '#22c55e', '#3b82f6', '#ec4899', '#f97316'];
    for (let i = 0; i < 7; i++) {
      const kite = new THREE.Mesh(new THREE.CircleGeometry(0.7, 4), new THREE.MeshStandardMaterial({ color: cols[i % 6], side: THREE.DoubleSide }));
      kite.rotation.z = r() * 0.5 - 0.25; add(kite, (r() - 0.5) * 20, 7 + r() * 6, farZ - 6 - r() * 14, false);
    }
  } else if (th.festival === 'onam') {
    const rings = ['#f97316', '#facc15', '#dc2626', '#fef3c7', '#16a34a', '#a855f7'];
    rings.forEach((c, i) => { const m = new THREE.Mesh(new THREE.CircleGeometry(1.6 - i * 0.25, 28), new THREE.MeshBasicMaterial({ color: c })); m.rotation.x = -Math.PI / 2; add(m, -3.2, 0.02 + i * 0.002, Z0 + 0.4, false); });
    for (let i = 0; i < 40; i++) { const u = i / 39; add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), mat('#f97316')), -10 + 20 * u, 3.6 - Math.sin(u * Math.PI) * 0.8, farZ - 4, false); }
  }
}

function buildObstacle(o: Obstacle, add: Add, th: Theme, zCenter: number) {
  const n = th.sky === 'night';
  const depth = o.w * KZ, h = o.h * KS;
  if (o.kind === 'hay') {
    const hay = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(n ? '#78350f' : '#ca8a04', { flat: true }));
    hay.scale.set(1.0, h, depth / 2); add(hay, 0, 0, zCenter);
  } else if (o.kind === 'wall') {
    const tex = canvasTex(64, 64, (g) => { g.fillStyle = n ? '#57534e' : '#d6d3d1'; g.fillRect(0, 0, 64, 64); g.strokeStyle = 'rgba(0,0,0,0.25)'; for (let y = 0; y < 64; y += 10) { g.beginPath(); g.moveTo(0, y); g.lineTo(64, y); g.stroke(); for (let x = (y / 10) % 2 ? 0 : 10; x < 64; x += 20) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 10); g.stroke(); } } });
    add(new THREE.Mesh(new THREE.BoxGeometry(2.6, h, depth), new THREE.MeshStandardMaterial({ map: tex })), 0, h / 2, zCenter);
  } else {
    const g = new THREE.Group(), wood = mat(n ? '#451a03' : '#92400e', { flat: true });
    const wheelR = Math.min(h * 0.5, 0.5);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.6, Math.max(0.1, h - wheelR * 1.4), depth), wood); bed.position.y = wheelR * 1.4 + (h - wheelR * 1.4) / 2; g.add(bed);
    for (const sx of [-0.85, 0.85]) { const w = new THREE.Mesh(new THREE.TorusGeometry(wheelR, 0.06, 6, 16), mat('#3f2a1a')); w.rotation.y = Math.PI / 2; w.position.set(sx, wheelR, 0); g.add(w); }
    add(g, 0, 0, zCenter);
  }
}

// ---------------------------------------------------------------- the 3D view

export function create3D(canvas: HTMLCanvasElement, level: number, th: Theme, s0: State): Lagori3D {
  const r = seeded(level * 977 + 13);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  const lowEnd = (navigator.hardwareConcurrency || 4) <= 4 || ((navigator as any).deviceMemory || 4) <= 3;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowEnd ? 1.5 : 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = th.sky === 'night' ? 1.2 : 1.05;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 2 / 3, 0.1, 400);
  const add: Add = (m, x, y, z, cast = true) => { m.position.set(x, y, z); m.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = cast; o.receiveShadow = true; } }); scene.add(m); return m; };

  // sky, fog, light
  const sk = SKY[th.sky];
  scene.background = canvasTex(4, 256, (g) => { const gr = g.createLinearGradient(0, 0, 0, 256); sk.grad.forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); });
  scene.fog = new THREE.Fog(sk.fog, sk.near, sk.far);
  scene.add(new THREE.HemisphereLight(sk.hemi[0], sk.hemi[1], sk.hemi[2]));
  const sun = new THREE.DirectionalLight(sk.sun, sk.sunI);
  sun.position.set(-6, 12, 6); sun.castShadow = true; sun.shadow.mapSize.set(lowEnd ? 1024 : 2048, lowEnd ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 60 });
  sun.shadow.bias = -0.0005; scene.add(sun); scene.add(sun.target);
  if (sk.disc) {
    const [c, x, y, rad] = sk.disc;
    const d = new THREE.Mesh(new THREE.CircleGeometry(rad, 32), new THREE.MeshBasicMaterial({ color: c, fog: false })); d.position.set(x, y + 4, -70); scene.add(d);
    const halo = new THREE.Mesh(new THREE.CircleGeometry(rad * 1.9, 32), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.18, fog: false })); halo.position.set(x, y + 4, -70.1); scene.add(halo);
  }
  if (th.sky === 'night') {
    const pts: number[] = []; for (let i = 0; i < 400; i++) pts.push((r() - 0.5) * 300, 20 + r() * 80, -90 - r() * 20);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.6, fog: false })));
  }
  if (th.sky === 'noon' || th.sky === 'monsoon' || th.sky === 'sunset' || th.sky === 'sunrise') {
    const cc = th.sky === 'monsoon' ? '#4b5563' : th.sky === 'noon' ? '#ffffff' : '#ffd0b5';
    for (let i = 0; i < (th.sky === 'monsoon' ? 12 : 6); i++) {
      const g = new THREE.Group(); for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(1.5 + r() * 1.5, 10, 8), new THREE.MeshBasicMaterial({ color: cc, fog: false, transparent: true, opacity: 0.92 })); b.position.set(k * 2 - 4, r() * 1.2, r()); g.add(b); }
      g.position.set((r() - 0.5) * 120, 22 + r() * 18, -80 - r() * 10); scene.add(g);
    }
  }

  // ground
  const [gc, gs] = GROUND[th.ground];
  const night = th.sky === 'night';
  const groundTex = canvasTex(512, 512, (g) => {
    g.fillStyle = gc; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 3000; i++) { g.fillStyle = gs[i % gs.length]; g.beginPath(); g.ellipse(r() * 512, r() * 512, 1 + r() * 3, 0.6 + r() * 1.5, r() * 3, 0, 7); g.fill(); }
    if (th.ground === 'tiles') { g.strokeStyle = 'rgba(0,0,0,0.18)'; for (let i = 0; i <= 512; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); } }
  }, 12);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1, color: night ? '#9a8f84' : '#ffffff' }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  if (th.sky === 'monsoon' && th.ground !== 'snow') for (let i = 0; i < 8; i++) { const p = new THREE.Mesh(new THREE.CircleGeometry(0.8 + r() * 1.2, 20), new THREE.MeshStandardMaterial({ color: '#93c5fd', roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.55 })); p.rotation.x = -Math.PI / 2; add(p, (r() - 0.5) * 14, 0.012, Z0 - r() * 14, false); }

  const cfg = s0.cfg;
  const R = stoneSize(cfg, 0).w / 2 + BALL_R;
  const farZ = zOf(cfg.stackX + cfg.slideAmp + 60, cfg.stackX, R) - 4;
  buildPlace(th, add, r, farZ);
  buildFestival(th, add, scene, r, farZ);
  if (cfg.obstacle) buildObstacle(cfg.obstacle, add, th, zOf(cfg.obstacle.x, cfg.stackX, R));

  // ball(s)
  const ballTex = th.ball === 'tennis'
    ? canvasTex(256, 128, (g) => { g.fillStyle = '#c6f24e'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.beginPath(); for (let x = 0; x <= 256; x += 4) g.lineTo(x, 64 + Math.sin((x / 256) * Math.PI * 4) * 34); g.stroke(); })
    : th.ball === 'cloth'
      ? canvasTex(128, 64, (g) => { g.fillStyle = '#d6b98c'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#78350f'; g.lineWidth = 2; for (let x = 0; x < 128; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 8, 64); g.stroke(); } })
      : null;
  const ballMat = new THREE.MeshStandardMaterial({ map: ballTex, color: th.ball === 'rubber' ? '#dc2626' : '#ffffff', roughness: th.ball === 'rubber' ? 0.4 : 0.9 });
  const ballGeo = new THREE.SphereGeometry(0.16, 24, 16);
  const newBall = () => { const m = new THREE.Mesh(ballGeo, ballMat); m.castShadow = true; return m; };
  const ball = newBall(); scene.add(ball);
  const fBall = newBall(); scene.add(fBall);

  // chalk circle
  const chalk = new THREE.Mesh(new THREE.RingGeometry(1, 1.05, 64), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 }));
  chalk.rotation.x = -Math.PI / 2; chalk.position.y = 0.012; scene.add(chalk);

  // stones
  const tones = STONE_TONES[th.stones];
  const stones = s0.stones.map((st) => {
    const m = new THREE.Mesh(stoneGeo(st.w / 2 * KS * 1.0, st.h * KS, st.id), mat(tones[st.id % tones.length], { roughness: 0.75 }));
    m.castShadow = true; m.receiveShadow = true; m.userData.id = st.id; m.rotation.y = r() * 3; scene.add(m);
    return m;
  });
  const glow = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 8, 40), new THREE.MeshBasicMaterial({ color: '#fde047' }));
  glow.rotation.x = Math.PI / 2; scene.add(glow);
  const cursorRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 8, 40), new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
  cursorRing.rotation.x = Math.PI / 2; scene.add(cursorRing);

  // kids
  const you = makeKid(th.you, newBall); scene.add(you.group);
  const fielders = [makeKid(th.fielders[0], newBall), makeKid(th.fielders[1], newBall)];
  fielders.forEach((f, i) => { f.group.visible = i < cfg.fielders; scene.add(f.group); });
  const danger = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.04, 8, 40), new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true }));
  danger.rotation.x = Math.PI / 2; scene.add(danger);

  // aim dots
  const DOTS = 30;
  const dotGeo = new THREE.SphereGeometry(0.045, 8, 6);
  const dots = Array.from({ length: DOTS }, () => { const d = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true })); d.visible = false; scene.add(d); return d; });

  // rain & wind
  let rain: THREE.LineSegments | null = null;
  if (th.sky === 'monsoon') {
    const pts: number[] = []; for (let i = 0; i < 500; i++) { const x = (r() - 0.5) * 30, y = r() * 14, z = Z0 + 4 - r() * 26; pts.push(x, y, z, x - 0.05, y - 0.5, z); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#bfdbfe', transparent: true, opacity: 0.45 })); scene.add(rain);
  }
  const wind = cfg.wind ? Array.from({ length: 8 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.04, 1.6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.userData = { x: (r() - 0.5) * 6, y: 1 + r() * 3, o: r() * 10 }; scene.add(m); return m; }) : [];

  // field mapping for the rebuild (engine field → ground around the tower)
  let towerZ = zOf(cfg.stackX, cfg.stackX, R);
  const fieldPos = (s: State, x: number, y: number) => new THREE.Vector3((x - s.towerX) * KFX, 0, towerZ + (y - FLOOR) * KFZ);
  const camPos = new THREE.Vector3(0.3, 2.5, Z0 + 4.2), camLook = new THREE.Vector3(0.2, 0.7, Z0 - 7.5);
  const tmpV = new THREE.Vector3();
  let lastW = 0, lastH = 0;

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (w === lastW && h === lastH)) return;
    lastW = w; lastH = h;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }

  function draw(s: State, view: View3D, now: number) {
    resize();
    const throwing = s.phase === 'aim' || s.phase === 'throw';
    const sx = throwing ? stackXAt(cfg, s.t) : s.towerX;
    const stackZ = zOf(sx, sx, R);
    if (throwing) towerZ = stackZ;
    chalk.position.set(0, 0.012, throwing ? zOf(cfg.stackX, cfg.stackX, R) : towerZ);
    chalk.scale.setScalar(throwing ? 1.2 + cfg.slideAmp * KZ * 0.6 : 1.2);

    // stones
    const next = cfg.hint && s.phase === 'rebuild' ? nextStone(s) : -1;
    glow.visible = false; cursorRing.visible = false;
    for (const st of s.stones) {
      const m = stones[st.id];
      const stackPos = new THREE.Vector3(0, yOf(stackStoneY(cfg, st.id)), throwing ? stackZ : towerZ);
      let p: THREE.Vector3;
      if (throwing) p = stackPos;
      else {
        const field = fieldPos(s, st.x, st.y).setY(st.h * KS / 2);
        const from = st.placed ? field : stackPos, to = st.placed ? stackPos : field;
        if (s.t < st.t1) {
          const u = Math.max(0, (s.t - st.t0) / (st.t1 - st.t0));
          p = from.clone().lerp(to, u); p.y += Math.sin(u * Math.PI) * (st.placed ? 0.8 : 1.6);
          m.rotation.x = st.placed ? 0 : u * 6; m.rotation.z = st.placed ? 0 : u * 3;
        } else { p = st.placed ? stackPos : field; m.rotation.x = st.placed ? 0 : 0.08 * ((st.id % 3) - 1); m.rotation.z = 0; }
        if (st.shake) p.x += Math.sin(st.shake * 1.6) * 0.08;
      }
      m.position.copy(p);
      const rad = st.w / 2 * KS;
      if (st.id === next && !st.placed && s.t >= st.t1) { glow.visible = true; glow.position.set(p.x, 0.05, p.z); glow.scale.setScalar(rad + 0.15); }
      if (st.id === view.cursor && !st.placed && s.phase === 'rebuild') { cursorRing.visible = true; cursorRing.position.set(p.x, 0.07, p.z); cursorRing.scale.setScalar(rad + 0.28); }
    }

    // you
    const youThrowPos = new THREE.Vector3(-0.5, 0, Z0 - 0.1);
    let kidPose: Pose;
    if (throwing) {
      you.group.position.copy(youThrowPos); you.group.rotation.y = Math.PI + 0.12;
      kidPose = s.phase === 'throw' && s.t - view.thrownAt < 18 ? 'throw' : 'aim';
    } else {
      const target = fieldPos(s, kidX(s), KID_Y);
      const u = s.phase === 'scatter' ? Math.min(1, (s.t - (s.stones[0]?.t0 ?? s.t)) / 40) : 1;
      you.group.position.copy(youThrowPos.clone().lerp(target, u));
      you.group.rotation.y = s.phase === 'scatter' ? Math.PI * 0.85 : 0.6;
      const lastHit = s.throws.some((t) => t.result === 'hit' && s.t - t.arrive < 30);
      kidPose = s.phase === 'won' ? 'cheer' : lastHit ? 'hit' : dodging(s) ? 'jump' : s.phase === 'scatter' ? 'run' : 'ready';
    }
    pose(you, kidPose, now);
    you.held.visible = s.phase === 'aim';
    if (kidPose === 'jump') you.group.position.y = 0.45;

    // the other team
    const active = s.throws.find((t) => !t.done && s.t >= t.start);
    fielders.forEach((f, i) => {
      if (i >= cfg.fielders) return;
      const fp = fielderPos(i as 0 | 1);
      const pos = throwing ? new THREE.Vector3(i ? -2.6 : 2.8, 0, stackZ - (i ? 2.6 : 1.4)) : fieldPos(s, fp.x, fp.y);
      f.group.position.copy(pos);
      tmpV.copy(you.group.position).sub(pos); f.group.rotation.y = Math.atan2(tmpV.x, tmpV.z);
      const mine = active && active.from === i;
      pose(f, mine ? (s.t < active!.release ? 'aim' : 'throw') : 'ready', now + i * 300);
      f.held.visible = !!mine && s.t < active!.release;
    });

    // the fielder's ball
    fBall.visible = false; danger.visible = false;
    for (const t of s.throws) {
      if (s.t < t.release || (t.done && !(t.result === 'dodged' && s.t - t.arrive < 30))) continue;
      const f = fielders[t.from].group.position;
      const a = new THREE.Vector3(f.x, 1.6, f.z), b = you.group.position.clone().setY(1.0);
      const u = (Math.min(s.t, t.arrive) - t.release) / (t.arrive - t.release);
      const p = a.clone().lerp(b, u); p.y += Math.sin(u * Math.PI) * 1.2;
      if (t.done) { const k = (s.t - t.arrive) / 30; p.add(b.clone().sub(a).normalize().multiplyScalar(k * 3)); p.y = Math.max(0.16, p.y - k * 1.2); }
      fBall.position.copy(p); fBall.visible = true;
    }
    if (s.phase === 'rebuild' && active) {
      danger.visible = true;
      const left = (active.arrive - s.t) / (active.arrive - active.start);
      danger.position.set(you.group.position.x, 0.05, you.group.position.z);
      danger.scale.setScalar(0.8 + left * 0.8);
      (danger.material as THREE.MeshBasicMaterial).opacity = 0.6 + 0.4 * Math.sin(now / 80);
    }

    // the thrown ball + aim dots
    dots.forEach((d) => { d.visible = false; });
    const lift = (ticks: number) => 0.75 * Math.max(0, 1 - ticks / 16);
    if (s.phase === 'aim') {
      ball.visible = false;
      if (view.aim) {
        const { vx, vy } = dragToVelocity(view.aim.dx, view.aim.dy);
        if (vx > 60) {
          const path = simulateThrow(cfg, s.t, vx, vy, cfg.guideTicks, false).path;
          for (let i = 0; i < DOTS && i * 3 < path.length; i++) {
            const q = path[i * 3], d = dots[i];
            d.visible = true; d.position.set(-0.5 + 0.25 * Math.min(1, i / 6), yOf(q.y) + lift(i * 3), zOf(q.x, sx, R));
            (d.material as THREE.MeshBasicMaterial).opacity = 1 - (i * 3) / path.length * 0.7;
          }
        }
      }
    } else if (s.phase === 'throw') {
      ball.visible = true;
      ball.position.set(-0.5 + 0.25 * Math.min(1, s.ball.ticks / 18), yOf(s.ball.y) + lift(s.ball.ticks), zOf(s.ball.x, sx, R));
      ball.rotation.x -= 0.3;
    } else ball.visible = false;

    // camera: behind you while throwing, above the field while rebuilding
    let wantPos: THREE.Vector3, wantLook: THREE.Vector3;
    if (throwing) {
      const mid = (Z0 + stackZ) / 2;
      wantPos = new THREE.Vector3(0.3, 2.4, Z0 + 4.4); wantLook = new THREE.Vector3(0.2, 0.6, Math.min(mid - 3, stackZ - 1));
    } else {
      const fx = (FIELD_MID_X - s.towerX) * KFX;
      wantPos = new THREE.Vector3(fx, 9.5, towerZ + 9.5); wantLook = new THREE.Vector3(fx, 0, towerZ + 0.9);
    }
    camPos.lerp(wantPos, 0.06); camLook.lerp(wantLook, 0.06);
    camera.position.copy(camPos); camera.lookAt(camLook);
    sun.position.set(camLook.x - 6, 12, camLook.z + 6); sun.target.position.copy(camLook);

    if (rain) { rain.position.y = -((now * 0.012) % 7); }
    wind.forEach((m) => { const dir = Math.sign(cfg.wind); const z = Z0 + 1 - (((now * 0.004 * (1 + Math.abs(cfg.wind) / 150) + m.userData.o) % 12)) ; m.position.set(m.userData.x, m.userData.y, dir > 0 ? z : Z0 - 11 - (z - Z0 - 1)); });

    renderer.render(scene, camera);
  }

  const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function project(m: THREE.Object3D) {
    const rect = canvas.getBoundingClientRect();
    const v = m.position.clone().project(camera);
    return { x: rect.left + (v.x + 1) / 2 * rect.width, y: rect.top + (1 - v.y) / 2 * rect.height };
  }
  function pick(s: State, clientX: number, clientY: number) {
    const rect = canvas.getBoundingClientRect();
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const free = s.stones.filter((st) => !st.placed && s.t >= st.t1).map((st) => stones[st.id]);
    const hit = raycaster.intersectObjects(free, false)[0];
    if (hit) return hit.object.userData.id as number;
    // forgiving: the nearest stone within 36 px of the finger
    let best = -1, bestD = 36;
    for (const m of free) { const p = project(m); const d = Math.hypot(p.x - clientX, p.y - clientY); if (d < bestD) { bestD = d; best = m.userData.id; } }
    return best;
  }
  function order(s: State) {
    return s.stones.filter((st) => !st.placed).map((st) => ({ id: st.id, x: project(stones[st.id]).x })).sort((a, b) => a.x - b.x).map((o) => o.id);
  }
  function dispose() {
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      for (const mm of mats) { const sm = mm as THREE.MeshStandardMaterial; sm.map?.dispose(); sm.emissiveMap?.dispose(); mm.dispose(); }
    });
    (scene.background as THREE.Texture | null)?.dispose();
    renderer.dispose();
  }
  return { draw, pick, order, resize, dispose };
}

/** The middle of the rebuild field (engine x), the camera centres on it. */
const FIELD_MID_X = 200;
