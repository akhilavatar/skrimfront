/**
 * Awaaz Uchhal — the 3D models of every obstacle and chaser, made in code
 * from simple shapes (nothing to download). Each obstacle is about
 * 1 x 1 x 1, standing on y = 0 and facing the hero (towards -x); the scene
 * scales it to its size. Parts named 'spin' turn while a mover rolls, 'wing'
 * flap, and 'leg' swing on a chaser.
 */
import * as THREE from 'three';
import type { ChaserSkin, HazardSkin } from './skins';

export const lambert = (color: string) => new THREE.MeshLambertMaterial({ color });

export function wheel(r: number, color = '#78350f') {
  return new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.18, 6, 14), lambert(color));
}

/** Adds a mesh to g at (x, y, z) and returns it. */
function put(g: THREE.Object3D, geo: THREE.BufferGeometry, color: string | THREE.Material, x = 0, y = 0, z = 0, name = ''): THREE.Mesh {
  const m = new THREE.Mesh(geo, typeof color === 'string' ? lambert(color) : color);
  m.position.set(x, y, z); if (name) m.name = name; g.add(m); return m;
}
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const ball = (r: number, seg = 10) => new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2));
const cyl = (rt: number, rb: number, h: number, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg);
const cone = (r: number, h: number, seg = 8) => new THREE.ConeGeometry(r, h, seg);

/** Four legs (named 'leg') under a body, for chasers. */
function legs4(g: THREE.Object3D, color: string, dx: number, dz: number, len: number, thick: number) {
  for (const [x, z] of [[-dx, dz], [dx, dz], [-dx, -dz], [dx, -dz]]) put(g, box(thick, len, thick), color, x, len / 2, z, 'leg');
}

const HAZARDS: Record<HazardSkin, (g: THREE.Group) => void> = {
  // ---- world 1: Gaon ki Gali
  haybale: (g) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 12), lambert('#eab308')); m.rotation.x = Math.PI / 2; m.position.y = 0.5; g.add(m);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 4, 16), lambert('#a16207')); band.position.y = 0.5; g.add(band);
  },
  pot: (g) => potStack(g, 1),
  pots: (g) => potStack(g, 2),
  cart: (g) => {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1, 0.35, 0.9), lambert('#92400e')); bed.position.y = 0.6; g.add(bed);
    const hay = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.8), lambert('#facc15')); hay.position.y = 0.9; g.add(hay);
    for (const z of [0.5, -0.5]) { const w = wheel(0.3); w.position.set(0.05, 0.3, z); g.add(w); }
  },
  dog: (g) => {
    const brown = lambert('#a16207');
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), brown); body.scale.set(1, 0.55, 0.6); body.position.y = 0.32; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), brown); head.position.set(0.42, 0.36, 0); g.add(head);
    for (const z of [0.1, -0.1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 6), lambert('#713f12')); ear.position.set(0.42, 0.58, z); g.add(ear); }
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.35, 6), brown); tail.position.set(-0.5, 0.42, 0); tail.rotation.z = 0.9; g.add(tail);
    // fast asleep: Zzz
  },
  tyre: (g) => {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.12, 8, 18), lambert('#1f2937')); t.position.y = 0.5; t.name = 'spin'; g.add(t);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 5), lambert('#a16207')); stick.position.set(-0.45, 0.6, 0.2); stick.rotation.z = 0.8; g.add(stick);
  },
  handcart: (g) => {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1, 0.3, 0.8), lambert('#b45309')); bed.position.y = 0.55; g.add(bed);
    const load = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.35, 0.7), lambert('#16a34a')); load.position.y = 0.85; g.add(load); // a load of vegetables
    for (const z of [0.45, -0.45]) { const w = wheel(0.25, '#1f2937'); w.position.set(0, 0.27, z); w.name = 'spin'; g.add(w); }
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 5), lambert('#78350f')); handle.rotation.z = 1.2; handle.position.set(-0.7, 0.75, 0); g.add(handle);
  },
  haystack: (g) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.5, 0.85, 10), lambert('#ca8a04')); m.position.y = 0.42; g.add(m);
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.3, 10), lambert('#a16207')); top.position.y = 0.98; g.add(top);
  },
  crow: (g) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), lambert('#111827')); b.scale.set(1.3, 0.8, 0.7); b.position.y = 0.5; g.add(b);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 6), lambert('#374151')); beak.rotation.z = Math.PI / 2; beak.position.set(-0.45, 0.52, 0); g.add(beak);
    for (const z of [0.25, -0.25]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.4), lambert('#1f2937')); w.position.set(0, 0.6, z); w.name = 'wing'; g.add(w); }
  },
  // ---- world 2: Khet aur Nahar
  sack: (g) => {
    put(g, ball(0.5, 12), '#c8a465', 0, 0.48).scale.set(0.95, 0.95, 0.8);
    put(g, cyl(0.1, 0.18, 0.18, 8), '#a8865a', 0, 0.98);
    put(g, new THREE.TorusGeometry(0.12, 0.03, 4, 10), '#7c2d12', 0, 0.92).rotation.x = Math.PI / 2;
  },
  pumpkin: (g) => {
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; put(g, ball(0.3, 10), i % 2 ? '#ea580c' : '#f97316', Math.cos(a) * 0.2, 0.36, Math.sin(a) * 0.2).scale.set(1, 1.15, 1); }
    put(g, cyl(0.04, 0.06, 0.22, 6), '#3f6212', 0, 0.82);
  },
  duck: (g) => {
    put(g, ball(0.35, 12), '#fafaf9', 0.05, 0.32).scale.set(1.3, 0.8, 0.9);
    put(g, ball(0.2, 10), '#fafaf9', -0.32, 0.68);
    put(g, cone(0.07, 0.2, 6), '#f97316', -0.55, 0.66).rotation.z = Math.PI / 2;
    put(g, cone(0.12, 0.22, 6), '#e7e5e4', 0.48, 0.45).rotation.z = -1.1; // tail
  },
  scarecrow: (g) => {
    put(g, cyl(0.04, 0.05, 1, 6), '#78350f', 0, 0.5);
    put(g, box(0.9, 0.07, 0.07), '#78350f', 0, 0.68).rotation.x = Math.PI / 2;
    put(g, box(0.7, 0.07, 0.07), '#92400e', 0, 0.68);
    put(g, box(0.32, 0.36, 0.22), '#2563eb', 0, 0.62); // kurta
    put(g, ball(0.15, 10), '#fde68a', 0, 0.92); // straw head
    put(g, cone(0.22, 0.16, 10), '#b45309', 0, 1.06); // hat
    for (const s of [-1, 1]) put(g, cone(0.05, 0.14, 5), '#facc15', 0, 0.68, s * 0.5).rotation.x = s * Math.PI / 2; // straw hands
  },
  sugarcane: (g) => {
    for (let i = 0; i < 7; i++) {
      const x = (i % 3 - 1) * 0.25 + (i > 3 ? 0.12 : 0), z = (Math.floor(i / 3) - 1) * 0.25, h = 0.85 + (i % 4) * 0.06;
      put(g, cyl(0.035, 0.045, h, 6), i % 2 ? '#65a30d' : '#4d7c0f', x, h / 2, z);
      const leaf = put(g, cone(0.05, 0.4, 4), '#84cc16', x + 0.08, h - 0.05, z); leaf.rotation.z = -0.8;
    }
  },
  pipe: (g) => {
    const p = put(g, cyl(0.45, 0.45, 0.85, 14), '#a8a29e', 0, 0.48, 0, 'spin'); p.rotation.x = Math.PI / 2;
    put(p, cyl(0.33, 0.33, 0.87, 12), '#57534e');
  },
  tractor: (g) => {
    put(g, box(0.55, 0.32, 0.5), '#dc2626', -0.2, 0.5); // bonnet
    put(g, box(0.4, 0.45, 0.6), '#b91c1c', 0.25, 0.6); // seat
    put(g, box(0.42, 0.04, 0.64), '#1f2937', 0.25, 1.0); // roof
    for (const z of [0.25, -0.25]) put(g, cyl(0.015, 0.015, 0.38, 4), '#1f2937', 0.25, 0.8, z);
    put(g, cyl(0.03, 0.03, 0.3, 6), '#44403c', -0.3, 0.8); // exhaust
    for (const z of [0.36, -0.36]) { put(g, new THREE.TorusGeometry(0.28, 0.09, 6, 14), '#111827', 0.3, 0.33, z, 'spin'); put(g, new THREE.TorusGeometry(0.15, 0.06, 6, 12), '#111827', -0.35, 0.2, z, 'spin'); }
  },
  parrot: (g) => {
    put(g, ball(0.25, 10), '#16a34a', 0, 0.5).scale.set(1.4, 0.8, 0.7);
    put(g, ball(0.13, 8), '#22c55e', -0.32, 0.58);
    put(g, cone(0.05, 0.12, 6), '#dc2626', -0.45, 0.55).rotation.z = Math.PI / 2;
    put(g, box(0.4, 0.03, 0.08), '#15803d', 0.4, 0.48); // long tail
    for (const z of [0.22, -0.22]) put(g, box(0.36, 0.03, 0.36), '#15803d', 0, 0.58, z, 'wing');
  },
  strawpile: (g) => {
    put(g, cyl(0.42, 0.5, 0.75, 12), '#eab308', 0, 0.38);
    put(g, ball(0.42, 12), '#ca8a04', 0, 0.72).scale.set(1, 0.6, 1);
    put(g, cyl(0.02, 0.02, 0.3, 4), '#78350f', 0, 1.0);
  },
};

function potStack(g: THREE.Group, pots: number) {
  const n = pots;
  for (let i = 0; i < n; i++) {
    const y0 = i / n;
    const pot = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), lambert(i % 2 ? '#c2410c' : '#9a3412')); pot.scale.set(1, 0.8 / n, 1); pot.position.y = y0 + 0.42 / n; g.add(pot);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.16 / n, 10), lambert('#7c2d12')); neck.position.y = y0 + 0.9 / n; g.add(neck);
  }
}

/** An obstacle's model, about 1 x 1 x 1, scaled later to its size. */
export function buildHazardModel(skin: string): THREE.Object3D {
  const g = new THREE.Group();
  const make = (HAZARDS as Record<string, ((g: THREE.Group) => void) | undefined>)[skin];
  if (make) make(g); else put(g, box(1, 1, 0.9), '#78716c', 0, 0.5);
  return g;
}

// ---------------------------------------------------------------- chasers

function goats(): THREE.Object3D {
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

function bull(): THREE.Object3D {
  const g = new THREE.Group();
  const grey = lambert('#d6d3d1'), dark = lambert('#57534e');
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 0.8), grey); body.position.y = 1.0; g.add(body);
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), grey); hump.position.set(0.45, 1.45, 0); g.add(hump);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.5), grey); head.position.set(1.0, 1.15, 0); g.add(head);
  for (const z of [0.2, -0.2]) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.4, 6), dark); h.position.set(1.0, 1.5, z); h.rotation.z = -0.5; g.add(h); }
  for (const [x, z] of [[-0.6, 0.3], [0.6, 0.3], [-0.6, -0.3], [0.6, -0.3]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.7, 0.18), grey); l.position.set(x, 0.35, z); l.name = 'leg'; g.add(l); }
  return g;
}

function buffalo(): THREE.Object3D {
  const g = new THREE.Group();
  const black = '#292524';
  put(g, box(1.7, 0.85, 0.85), black, 0, 1.0);
  put(g, box(0.55, 0.45, 0.5), black, 1.05, 1.05);
  for (const z of [0.3, -0.3]) { const h = put(g, new THREE.TorusGeometry(0.22, 0.05, 5, 10, Math.PI), '#78716c', 1.0, 1.3, z); h.rotation.set(0, 0, Math.PI / 2); }
  put(g, cyl(0.03, 0.02, 0.5, 5), black, -0.9, 1.05).rotation.z = 0.6; // tail
  legs4(g, black, 0.62, 0.3, 0.7, 0.2);
  return g;
}

function ducks(): THREE.Object3D {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const d = new THREE.Group();
    put(d, ball(0.3, 10), '#fafaf9', 0, 0.55).scale.set(1.3, 0.8, 0.9);
    put(d, ball(0.17, 8), '#fafaf9', 0.32, 0.88);
    put(d, cone(0.06, 0.18, 6), '#f97316', 0.52, 0.86).rotation.z = -Math.PI / 2;
    for (const z of [0.1, -0.1]) put(d, box(0.05, 0.32, 0.05), '#f97316', 0, 0.16, z, 'leg');
    d.position.set(-i * 0.7, 0, (i % 2 ? 0.45 : -0.45));
    g.add(d);
  }
  return g;
}

const CHASERS: Record<ChaserSkin, () => THREE.Object3D> = { bull, goats, buffalo, ducks };

/** What runs after the hero on every 100th level. */
export function buildChaserModel(skin: string): THREE.Object3D {
  return ((CHASERS as Record<string, (() => THREE.Object3D) | undefined>)[skin] ?? bull)();
}
