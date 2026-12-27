/**
 * Awaaz Uchhal — the 3D models of every obstacle and chaser, made in code
 * from simple shapes (nothing to download). Each obstacle is about
 * 1 x 1 x 1, standing on y = 0 and facing the hero (towards -x); the scene
 * scales it to its size. Parts named 'spin' turn while a mover rolls, 'wing'
 * flap, and 'leg' swing on a chaser.
 */
import * as THREE from 'three';
import type { ChaserSkin, HazardSkin } from './skins';

/**
 * A plain coloured material. One material per colour is shared by every model
 * (fewer things for the phone to switch between while drawing). Don't change a
 * shared material's colour; make a new MeshLambertMaterial for that.
 */
const LAMBERT = new Map<string, THREE.MeshLambertMaterial>();
export const lambert = (color: string) => {
  let m = LAMBERT.get(color);
  if (!m) { m = new THREE.MeshLambertMaterial({ color }); LAMBERT.set(color, m); }
  return m;
};
/** Frees the shared materials (when the game's picture is closed). */
export function clearLambertCache() { LAMBERT.forEach((m) => m.dispose()); LAMBERT.clear(); }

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

  // ---- world 3: Mela
  toybox: (g) => {
    put(g, box(0.95, 0.6, 0.85), '#a16207', 0, 0.3);
    put(g, ball(0.16, 8), '#ef4444', -0.25, 0.72); put(g, box(0.22, 0.22, 0.22), '#3b82f6', 0.05, 0.71); put(g, cone(0.13, 0.3, 8), '#22c55e', 0.3, 0.75);
  },
  dhol: (g) => {
    const d = put(g, cyl(0.42, 0.42, 0.9, 14), '#b91c1c', 0, 0.45); d.rotation.x = Math.PI / 2;
    for (const z of [0.44, -0.44]) put(g, cyl(0.43, 0.43, 0.04, 14), '#fef3c7', 0, 0.45, z).rotation.x = Math.PI / 2;
    for (const z of [0.2, -0.2]) put(g, new THREE.TorusGeometry(0.43, 0.025, 4, 16), '#facc15', 0, 0.45, z);
  },
  sweetbox: (g) => {
    ['#f97316', '#ec4899', '#facc15'].forEach((c, i) => { put(g, box(0.85 - i * 0.12, 0.28, 0.75 - i * 0.1), c, 0, 0.14 + i * 0.29); });
    put(g, ball(0.08, 8), '#f59e0b', 0, 0.98); // a laddoo on top
  },
  balloonstand: (g) => {
    put(g, cyl(0.03, 0.03, 0.75, 5), '#78350f', 0, 0.38);
    ['#ef4444', '#3b82f6', '#facc15', '#22c55e', '#ec4899', '#a855f7'].forEach((c, i) => {
      const a = (i / 6) * Math.PI * 2;
      put(g, ball(0.17, 10), c, Math.cos(a) * 0.22, 0.85 + (i % 2) * 0.1, Math.sin(a) * 0.22).scale.set(1, 1.2, 1);
    });
  },
  stall: (g) => {
    put(g, box(1, 0.55, 0.8), '#fde68a', 0, 0.28);
    for (const x of [-0.45, 0.45]) put(g, cyl(0.03, 0.03, 0.5, 5), '#78350f', x, 0.8, 0.3);
    for (let i = 0; i < 4; i++) put(g, box(0.25, 0.06, 0.95), i % 2 ? '#ffffff' : '#ef4444', -0.375 + i * 0.25, 1.02); // striped awning
    put(g, ball(0.1, 8), '#3b82f6', -0.2, 0.65); put(g, ball(0.1, 8), '#22c55e', 0.15, 0.65);
  },
  bigball: (g) => {
    const b = put(g, ball(0.48, 14), '#facc15', 0, 0.48, 0, 'spin');
    put(b, new THREE.TorusGeometry(0.485, 0.04, 4, 20), '#ef4444');
    put(b, new THREE.TorusGeometry(0.485, 0.04, 4, 20), '#3b82f6').rotation.y = Math.PI / 2;
  },
  toytrain: (g) => {
    put(g, box(0.5, 0.45, 0.55), '#dc2626', -0.22, 0.5); // engine
    put(g, cyl(0.07, 0.09, 0.22, 8), '#1f2937', -0.38, 0.84); // chimney
    put(g, box(0.4, 0.35, 0.5), '#2563eb', 0.28, 0.45); // carriage
    for (const x of [-0.35, -0.1, 0.18, 0.38]) for (const z of [0.29, -0.29]) put(g, new THREE.TorusGeometry(0.1, 0.04, 5, 10), '#111827', x, 0.15, z, 'spin');
  },
  kite: (g) => {
    const k = put(g, box(0.6, 0.6, 0.02), '#ec4899', 0, 0.55); k.rotation.z = Math.PI / 4;
    put(g, box(0.85, 0.03, 0.03), '#facc15', 0, 0.55);
    put(g, box(0.5, 0.02, 0.02), '#f97316', 0.5, 0.35).rotation.z = 0.5; // tail
    for (const z of [0.05, -0.05]) put(g, box(0.25, 0.02, 0.2), '#be185d', 0, 0.6, z, 'wing');
  },
  balloon: (g) => {
    put(g, ball(0.3, 12), '#ef4444', 0, 0.62).scale.set(0.9, 1.15, 0.9);
    put(g, cone(0.05, 0.08, 6), '#b91c1c', 0, 0.26).rotation.z = Math.PI;
    put(g, box(0.01, 0.3, 0.01), '#e5e7eb', 0, 0.08);
  },
  tent: (g) => {
    put(g, cyl(0.5, 0.5, 0.6, 12), '#fef3c7', 0, 0.3);
    put(g, cone(0.56, 0.5, 12), '#ffffff', 0, 0.85);
    put(g, cone(0.57, 0.5, 6), '#ef4444', 0, 0.86).rotation.y = Math.PI / 6; // red and white stripes
    put(g, cyl(0.015, 0.015, 0.25, 4), '#78350f', 0, 1.2);
    put(g, box(0.12, 0.08, 0.01), '#f97316', 0.07, 1.27);
  },

  // ---- world 4: Railway Platform
  suitcase: (g) => {
    put(g, box(0.95, 0.7, 0.4), '#1d4ed8', 0, 0.35);
    put(g, box(0.3, 0.06, 0.08), '#1e293b', 0, 0.74); // handle
    for (const x of [-0.3, 0.3]) put(g, box(0.05, 0.7, 0.42), '#1e3a8a', x, 0.35);
  },
  kettle: (g) => {
    put(g, box(0.9, 0.08, 0.6), '#78350f', 0, 0.5); // little stand
    for (const x of [-0.4, 0.4]) put(g, cyl(0.03, 0.03, 0.5, 5), '#78350f', x, 0.25);
    put(g, ball(0.22, 10), '#a8a29e', -0.15, 0.72).scale.set(1, 0.9, 1);
    put(g, cone(0.04, 0.22, 6), '#a8a29e', -0.42, 0.78).rotation.z = 1.1; // spout
    for (let i = 0; i < 3; i++) put(g, cyl(0.05, 0.04, 0.1, 8), '#fef3c7', 0.15 + i * 0.12, 0.6); // kulhad cups
  },
  bedroll: (g) => {
    const r = put(g, cyl(0.35, 0.35, 0.95, 12), '#15803d', 0, 0.35); r.rotation.z = Math.PI / 2;
    for (const x of [-0.25, 0.25]) put(g, new THREE.TorusGeometry(0.36, 0.03, 4, 14), '#78350f', x, 0.35).rotation.y = Math.PI / 2;
  },
  trunks: (g) => {
    ['#334155', '#1e3a8a', '#7f1d1d'].forEach((c, i) => {
      put(g, box(0.95 - i * 0.1, 0.32, 0.6), c, 0, 0.16 + i * 0.33);
      put(g, box(0.97 - i * 0.1, 0.04, 0.62), '#cbd5e1', 0, 0.3 + i * 0.33);
    });
  },
  parcels: (g) => {
    put(g, box(0.5, 0.5, 0.6), '#d6b77a', -0.22, 0.25); put(g, box(0.45, 0.45, 0.55), '#c8a465', 0.25, 0.23);
    put(g, box(0.55, 0.45, 0.55), '#e2c792', 0, 0.72);
    put(g, box(0.56, 0.04, 0.04), '#7c2d12', 0, 0.75); // string
  },
  portercart: (g) => {
    put(g, box(1, 0.08, 0.75), '#b91c1c', 0, 0.35);
    put(g, box(0.4, 0.4, 0.5), '#1d4ed8', -0.2, 0.6); put(g, box(0.35, 0.3, 0.45), '#78350f', 0.25, 0.54);
    put(g, cyl(0.03, 0.03, 0.8, 5), '#7f1d1d', 0.6, 0.6).rotation.z = 0.7;
    for (const z of [0.38, -0.38]) put(g, new THREE.TorusGeometry(0.17, 0.05, 6, 12), '#111827', 0, 0.18, z, 'spin');
  },
  trolley: (g) => {
    put(g, box(1, 0.1, 0.8), '#475569', 0, 0.3);
    put(g, box(0.06, 0.8, 0.8), '#64748b', 0.47, 0.7);
    ['#dc2626', '#16a34a', '#2563eb'].forEach((c, i) => put(g, box(0.28, 0.35, 0.6), c, -0.33 + i * 0.29, 0.53));
    for (const x of [-0.35, 0.35]) for (const z of [0.38, -0.38]) put(g, new THREE.TorusGeometry(0.12, 0.04, 6, 12), '#111827', x, 0.14, z, 'spin');
  },
  pigeon: (g) => {
    put(g, ball(0.26, 10), '#6b7280', 0, 0.5).scale.set(1.3, 0.85, 0.75);
    put(g, ball(0.14, 8), '#4b5563', -0.33, 0.62);
    put(g, ball(0.08, 8), '#10b981', -0.25, 0.52).scale.set(1, 0.7, 1.3); // green neck shine
    put(g, cone(0.04, 0.1, 6), '#f59e0b', -0.48, 0.6).rotation.z = Math.PI / 2;
    for (const z of [0.22, -0.22]) put(g, box(0.38, 0.03, 0.36), '#9ca3af', 0, 0.58, z, 'wing');
  },
  mailbags: (g) => {
    for (let i = 0; i < 5; i++) {
      const x = [-0.25, 0.25, 0, -0.2, 0.2][i], y = [0.25, 0.25, 0.62, 0.95, 0.95][i] * 0.95;
      put(g, ball(0.3, 10), i % 2 ? '#78716c' : '#a8a29e', x, y).scale.set(1, 0.75, 0.9);
    }
    put(g, box(0.25, 0.15, 0.01), '#dc2626', 0, 0.62, 0.3); // red label
  },

  // ---- world 5: Ghat
  diya: (g) => {
    put(g, cyl(0.5, 0.45, 0.12, 14), '#a16207', 0, 0.06); // brass plate
    const flame = new THREE.MeshBasicMaterial({ color: '#fbbf24' });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2, x = Math.cos(a) * 0.28, z = Math.sin(a) * 0.28;
      put(g, cyl(0.1, 0.06, 0.08, 8), '#c2410c', x, 0.16, z); // clay diya
      put(g, cone(0.035, 0.12, 6), flame, x, 0.28, z);
    }
    put(g, ball(0.12, 8), '#f97316', 0, 0.2); // marigold in the middle
  },
  flowerbasket: (g) => {
    put(g, cyl(0.48, 0.35, 0.45, 12), '#a16207', 0, 0.23);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = (i % 3) * 0.14; put(g, ball(0.13, 8), i % 2 ? '#f97316' : '#facc15', Math.cos(a) * r, 0.52, Math.sin(a) * r); }
  },
  lota: (g) => {
    put(g, ball(0.38, 12), '#d97706', 0, 0.38).scale.set(1, 0.9, 1);
    put(g, cyl(0.16, 0.2, 0.2, 10), '#b45309', 0, 0.78);
    put(g, cyl(0.24, 0.16, 0.06, 12), '#d97706', 0, 0.9);
  },
  umbrella: (g) => {
    put(g, cyl(0.03, 0.03, 1, 6), '#78350f', 0, 0.5);
    put(g, cone(0.75, 0.3, 12), '#f97316', 0, 1.02); // big ghat umbrella
    put(g, cone(0.76, 0.3, 6), '#facc15', 0, 1.0).rotation.y = Math.PI / 6;
    put(g, box(0.6, 0.3, 0.6), '#78350f', 0, 0.15); // wooden takht under it
  },
  flowerstall: (g) => {
    put(g, box(0.95, 0.6, 0.7), '#92400e', 0, 0.3);
    for (let i = 0; i < 4; i++) put(g, new THREE.TorusGeometry(0.13, 0.04, 5, 10), i % 2 ? '#f97316' : '#facc15', -0.33 + i * 0.22, 0.95, 0.2); // garlands
    put(g, box(1, 0.05, 0.75), '#fef3c7', 0, 1.12);
    for (const x of [-0.45, 0.45]) put(g, cyl(0.025, 0.025, 0.55, 5), '#78350f', x, 0.85, 0.3);
    put(g, ball(0.12, 8), '#f97316', -0.2, 0.68); put(g, ball(0.12, 8), '#facc15', 0.15, 0.68);
  },
  brasspot: (g) => {
    const p = put(g, ball(0.42, 12), '#d97706', 0, 0.45, 0, 'spin');
    put(p, cyl(0.15, 0.2, 0.18, 10), '#b45309', 0.42, 0).rotation.z = Math.PI / 2;
  },
  rickshaw: (g) => {
    put(g, box(0.45, 0.35, 0.7), '#16a34a', 0.2, 0.6); // seat box
    const hood = put(g, ball(0.38, 10), '#14532d', 0.25, 0.95); hood.scale.set(0.8, 0.9, 1.05);
    put(g, box(0.6, 0.04, 0.04), '#1f2937', -0.2, 0.55); // frame
    put(g, cyl(0.02, 0.02, 0.45, 5), '#1f2937', -0.45, 0.72); // handle post
    for (const z of [0.36, -0.36]) put(g, new THREE.TorusGeometry(0.25, 0.03, 5, 16), '#111827', 0.2, 0.26, z, 'spin');
    put(g, new THREE.TorusGeometry(0.22, 0.03, 5, 16), '#111827', -0.45, 0.23, 0, 'spin');
  },
  boat: (g) => {
    const hull = put(g, cyl(0.5, 0.5, 1, 12), '#0f766e', 0, 0.55); hull.rotation.z = Math.PI / 2; hull.scale.set(1, 1, 0.55);
    put(g, box(1.02, 0.12, 0.6), '#f59e0b', 0, 0.98); // painted rim
    put(g, box(0.06, 0.5, 0.06), '#78350f', 0.1, 1.2); // oar post
  },

  // ---- world 6: Monsoon Mumbai
  bucket: (g) => {
    put(g, cyl(0.42, 0.32, 0.7, 14), '#ef4444', 0, 0.35);
    put(g, cyl(0.38, 0.38, 0.02, 14), '#60a5fa', 0, 0.62); // rainwater inside
    const h = put(g, new THREE.TorusGeometry(0.4, 0.02, 4, 14, Math.PI), '#991b1b', 0, 0.7); h.rotation.y = Math.PI / 2;
  },
  bluedrum: (g) => {
    put(g, cyl(0.42, 0.42, 0.95, 14), '#2563eb', 0, 0.48);
    for (const y of [0.25, 0.7]) put(g, new THREE.TorusGeometry(0.42, 0.03, 4, 16), '#1e40af', 0, y).rotation.x = Math.PI / 2;
  },
  paperboat: (g) => {
    put(g, cyl(0.5, 0.5, 0.04, 16), '#60a5fa', 0, 0.02); // puddle
    const hull = put(g, cyl(0.15, 0.4, 0.28, 4), '#f8fafc', 0, 0.2); hull.rotation.y = Math.PI / 4; hull.scale.set(1.4, 1, 0.5);
    put(g, cone(0.22, 0.42, 4), '#f1f5f9', 0, 0.5).rotation.y = Math.PI / 4;
  },
  blacktank: (g) => {
    put(g, cyl(0.45, 0.45, 0.9, 16), '#111827', 0, 0.45);
    put(g, cyl(0.2, 0.2, 0.12, 12), '#1f2937', 0, 0.96); // lid
    for (const y of [0.3, 0.6]) put(g, new THREE.TorusGeometry(0.455, 0.02, 4, 16), '#374151', 0, y).rotation.x = Math.PI / 2;
  },
  tarp: (g) => {
    put(g, box(0.95, 0.75, 0.8), '#1d4ed8', 0, 0.38);
    put(g, ball(0.5, 10), '#2563eb', 0, 0.75).scale.set(0.95, 0.35, 0.8);
    for (const x of [-0.48, 0.48]) put(g, box(0.02, 0.8, 0.82), '#facc15', x, 0.4); // rope
    put(g, ball(0.1, 6), '#111827', 0.3, 0.95); // a brick holding it down
  },
  rollingumbrella: (g) => {
    const u = new THREE.Group(); u.name = 'spin'; u.position.y = 0.5; g.add(u);
    const canopy = put(u, new THREE.SphereGeometry(0.45, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.4), '#7c3aed'); canopy.rotation.z = Math.PI / 2;
    put(u, cyl(0.02, 0.02, 0.6, 5), '#1f2937', -0.25, 0).rotation.z = Math.PI / 2;
  },
  taxi: (g) => {
    put(g, box(1, 0.35, 0.7), '#111827', 0, 0.42); // black lower body
    put(g, box(0.55, 0.3, 0.66), '#facc15', 0.05, 0.75); // yellow roof
    put(g, box(0.02, 0.22, 0.6), '#bae6fd', -0.23, 0.76); // windscreen
    put(g, box(0.2, 0.08, 0.15), '#facc15', 0.05, 0.94); // taxi sign
    for (const x of [-0.32, 0.32]) for (const z of [0.36, -0.36]) put(g, new THREE.TorusGeometry(0.13, 0.05, 6, 12), '#1f2937', x, 0.18, z, 'spin');
  },
  umbrellafly: (g) => {
    const canopy = put(g, new THREE.SphereGeometry(0.45, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.4), '#db2777', 0, 0.5); canopy.rotation.z = Math.PI; // blown inside out
    put(g, cyl(0.02, 0.02, 0.55, 5), '#1f2937', 0, 0.72);
    for (const z of [0.2, -0.2]) put(g, box(0.3, 0.02, 0.2), '#be185d', 0, 0.48, z, 'wing');
  },
  tanktower: (g) => {
    for (const [x, z] of [[-0.35, 0.3], [0.35, 0.3], [-0.35, -0.3], [0.35, -0.3]]) put(g, box(0.06, 0.55, 0.06), '#374151', x, 0.28, z);
    put(g, box(0.85, 0.05, 0.75), '#4b5563', 0, 0.57);
    put(g, cyl(0.38, 0.38, 0.45, 14), '#111827', 0, 0.82);
  },

  // ---- world 7: Pahadi Raste
  rock: (g) => {
    put(g, new THREE.DodecahedronGeometry(0.45), '#78716c', 0, 0.38).scale.set(1.1, 0.85, 0.9);
    put(g, new THREE.DodecahedronGeometry(0.22), '#a8a29e', 0.35, 0.18, 0.2);
  },
  milestone: (g) => {
    put(g, box(0.7, 0.6, 0.3), '#f8fafc', 0, 0.3);
    const top = put(g, cyl(0.35, 0.35, 0.3, 14), '#facc15', 0, 0.6); top.rotation.x = Math.PI / 2; // yellow rounded top
    put(g, box(0.4, 0.12, 0.02), '#111827', 0, 0.32, 0.16); // distance text
  },
  firewood: (g) => {
    for (let i = 0; i < 6; i++) {
      const l = put(g, cyl(0.1, 0.1, 0.95, 7), i % 2 ? '#92400e' : '#78350f', 0, 0.12 + Math.floor(i / 3) * 0.2, -0.22 + (i % 3) * 0.22 + (i > 2 ? 0.11 : 0));
      l.rotation.z = Math.PI / 2;
    }
    put(g, new THREE.TorusGeometry(0.32, 0.03, 4, 12), '#a16207', 0, 0.25).rotation.y = Math.PI / 2;
  },
  boulder: (g) => {
    put(g, new THREE.DodecahedronGeometry(0.55), '#57534e', 0, 0.55).scale.set(0.95, 1, 0.9);
    put(g, ball(0.25, 6), '#f8fafc', 0.05, 0.98).scale.set(1.3, 0.35, 1.2); // snow on top
  },
  logpile: (g) => {
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4 - r; k++) {
      const l = put(g, cyl(0.13, 0.13, 0.9, 8), (r + k) % 2 ? '#a16207' : '#92400e', 0, 0.13 + r * 0.24, -0.39 + k * 0.26 + r * 0.13);
      l.rotation.z = Math.PI / 2;
    }
  },
  rollingrock: (g) => {
    put(g, new THREE.DodecahedronGeometry(0.45), '#6b7280', 0, 0.45, 0, 'spin');
    put(g, ball(0.35, 6), '#d6d3d1', 0.35, 0.3).scale.set(1, 0.5, 1.5); // dust
  },
  jeep: (g) => {
    put(g, box(1, 0.4, 0.75), '#15803d', 0, 0.48);
    put(g, box(0.55, 0.35, 0.72), '#f5f5f4', 0.15, 0.85); // canvas top
    put(g, box(0.03, 0.3, 0.6), '#bae6fd', -0.13, 0.82); // windscreen
    put(g, box(0.06, 0.12, 0.72), '#111827', -0.52, 0.4); // bumper
    put(g, box(0.25, 0.2, 0.4), '#f59e0b', 0.2, 1.12); // luggage on the roof
    for (const x of [-0.32, 0.32]) for (const z of [0.38, -0.38]) put(g, new THREE.TorusGeometry(0.16, 0.06, 6, 12), '#111827', x, 0.2, z, 'spin');
  },
  eagle: (g) => {
    put(g, ball(0.25, 10), '#713f12', 0, 0.5).scale.set(1.5, 0.7, 0.7);
    put(g, ball(0.13, 8), '#f5f5f4', -0.36, 0.56);
    put(g, cone(0.05, 0.14, 6), '#f59e0b', -0.5, 0.54).rotation.z = Math.PI / 2;
    for (const z of [0.32, -0.32]) put(g, box(0.45, 0.03, 0.6), '#78350f', 0.05, 0.56, z, 'wing');
  },
  snowdrift: (g) => {
    put(g, ball(0.55, 12), '#f8fafc', 0, 0.35).scale.set(1, 1.1, 0.9);
    put(g, ball(0.35, 10), '#e2e8f0', 0.3, 0.75).scale.set(1, 0.8, 1);
    put(g, cyl(0.025, 0.025, 0.6, 4), '#dc2626', -0.35, 0.95); // red snow pole
  },

  // ---- world 8: Thar
  cactus: (g) => {
    put(g, cyl(0.15, 0.17, 0.75, 8), '#4d7c0f', 0, 0.38);
    for (const s of [-1, 1]) { put(g, cyl(0.08, 0.08, 0.3, 6), '#4d7c0f', s * 0.22, 0.4).rotation.z = s * Math.PI / 2; put(g, cyl(0.08, 0.08, 0.3, 6), '#4d7c0f', s * 0.35, 0.55); }
    put(g, ball(0.06, 6), '#f472b6', 0, 0.78); // flower
  },
  saddlebag: (g) => {
    put(g, box(0.95, 0.5, 0.6), '#b91c1c', 0, 0.25);
    for (let i = 0; i < 5; i++) put(g, box(0.12, 0.12, 0.02), i % 2 ? '#facc15' : '#1d4ed8', -0.36 + i * 0.18, 0.28, 0.31); // mirror-work pattern
    put(g, box(0.97, 0.06, 0.62), '#f59e0b', 0, 0.48);
  },
  clayjars: (g) => {
    put(g, ball(0.32, 10), '#c2410c', -0.2, 0.3).scale.set(1, 0.95, 1);
    put(g, ball(0.25, 10), '#9a3412', 0.28, 0.25);
    put(g, ball(0.22, 10), '#ea580c', 0.0, 0.7);
    for (const [x, y] of [[-0.2, 0.6], [0.28, 0.5], [0, 0.92]]) put(g, cyl(0.08, 0.1, 0.08, 8), '#7c2d12', x, y);
  },
  tallcactus: (g) => {
    put(g, cyl(0.17, 0.2, 1, 8), '#3f6212', 0, 0.5);
    put(g, cyl(0.09, 0.09, 0.35, 6), '#3f6212', 0.25, 0.75); put(g, cyl(0.09, 0.09, 0.22, 6), '#3f6212', 0.15, 0.6).rotation.z = Math.PI / 2;
    put(g, cyl(0.09, 0.09, 0.3, 6), '#3f6212', -0.25, 0.55); put(g, cyl(0.09, 0.09, 0.22, 6), '#3f6212', -0.15, 0.42).rotation.z = Math.PI / 2;
  },
  chhatri: (g) => {
    put(g, box(0.95, 0.15, 0.85), '#c99a5b', 0, 0.08);
    for (const [x, z] of [[-0.35, 0.3], [0.35, 0.3], [-0.35, -0.3], [0.35, -0.3]]) put(g, cyl(0.05, 0.05, 0.6, 6), '#d6a35c', x, 0.45, z);
    put(g, box(0.95, 0.08, 0.85), '#c99a5b', 0, 0.78);
    put(g, new THREE.SphereGeometry(0.4, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#e0b673', 0, 0.82);
    put(g, cone(0.05, 0.15, 6), '#a16207', 0, 1.27);
  },
  tumbleweed: (g) => {
    const tw = put(g, new THREE.IcosahedronGeometry(0.42, 1), new THREE.MeshLambertMaterial({ color: '#a16207', wireframe: true }), 0, 0.42, 0, 'spin');
    put(tw, new THREE.IcosahedronGeometry(0.3, 0), new THREE.MeshLambertMaterial({ color: '#854d0e', wireframe: true }));
  },
  camelcart: (g) => {
    put(g, box(0.75, 0.12, 0.7), '#92400e', 0.15, 0.5); // cart bed
    put(g, box(0.6, 0.3, 0.6), '#f59e0b', 0.15, 0.7); // load
    for (const z of [0.38, -0.38]) put(g, new THREE.TorusGeometry(0.3, 0.05, 5, 14), '#78350f', 0.15, 0.3, z, 'spin');
    // the camel pulling it, in front (towards -x)
    put(g, box(0.45, 0.3, 0.3), '#d6a35c', -0.45, 0.7);
    put(g, ball(0.15, 8), '#c99a5b', -0.45, 0.9); // hump
    put(g, box(0.08, 0.35, 0.08), '#d6a35c', -0.72, 0.95).rotation.z = 0.4; // neck
    put(g, box(0.18, 0.1, 0.1), '#d6a35c', -0.82, 1.1);
    for (const x of [-0.6, -0.32]) put(g, box(0.06, 0.55, 0.06), '#c99a5b', x, 0.28);
  },
  peacock: (g) => {
    put(g, ball(0.2, 10), '#1d4ed8', -0.1, 0.5).scale.set(1.3, 0.85, 0.75);
    put(g, cyl(0.04, 0.05, 0.25, 6), '#1e40af', -0.33, 0.65).rotation.z = 0.4;
    put(g, ball(0.07, 8), '#1d4ed8', -0.4, 0.78);
    put(g, cone(0.02, 0.08, 4), '#1e3a8a', -0.4, 0.86); // crest
    const tail = put(g, box(0.6, 0.04, 0.25), '#15803d', 0.35, 0.47); tail.rotation.z = 0.08; // long green tail
    for (let i = 0; i < 3; i++) put(tail, ball(0.04, 6), '#facc15', -0.15 + i * 0.15, 0.03, 0);
    for (const z of [0.2, -0.2]) put(g, box(0.3, 0.03, 0.3), '#92400e', -0.05, 0.56, z, 'wing');
  },
  sanddune: (g) => {
    put(g, ball(0.6, 14), '#e6c07b', 0, 0.2).scale.set(1, 1.35, 0.9);
    put(g, ball(0.35, 10), '#d9ad62', -0.25, 0.85).scale.set(1.2, 0.6, 1);
  },

  // ---- world 9: Backwaters
  coconuts: (g) => {
    const pos = [[-0.3, 0.2, 0.2], [0.05, 0.2, 0.25], [0.35, 0.2, 0.1], [-0.15, 0.2, -0.2], [0.2, 0.2, -0.22], [-0.05, 0.52, 0], [0.22, 0.5, 0.05]];
    pos.forEach(([x, y, z], i) => put(g, ball(0.2, 8), i % 3 === 0 ? '#65a30d' : '#78350f', x, y, z).scale.set(1, 1.1, 1));
  },
  fishbasket: (g) => {
    put(g, cyl(0.45, 0.35, 0.5, 12), '#a16207', 0, 0.25);
    for (let i = 0; i < 5; i++) { const f = put(g, ball(0.1, 6), '#94a3b8', -0.25 + i * 0.12, 0.55, (i % 2 ? 0.1 : -0.1)); f.scale.set(2.2, 0.6, 0.8); }
  },
  bananabunch: (g) => {
    put(g, box(0.9, 0.1, 0.7), '#78350f', 0, 0.05); // wooden stand
    put(g, cyl(0.04, 0.04, 0.9, 5), '#3f6212', 0, 0.5);
    for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const b = put(g, cyl(0.045, 0.04, 0.28, 5), '#facc15', Math.cos(a) * 0.16, 0.25 + r * 0.16, Math.sin(a) * 0.16); b.rotation.z = 0.3;
    }
  },
  coirstack: (g) => {
    for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) {
      const c = put(g, cyl(0.24, 0.24, 0.42, 10), (i + k) % 2 ? '#b45309' : '#c2410c', -0.25 + k * 0.5, 0.21 + i * 0.32, 0); c.rotation.x = Math.PI / 2; c.scale.set(1, 1, 0.7);
    }
  },
  coconutstall: (g) => {
    put(g, box(0.95, 0.5, 0.7), '#78350f', 0, 0.25);
    for (let i = 0; i < 6; i++) put(g, ball(0.13, 8), '#65a30d', -0.35 + (i % 3) * 0.35, 0.62 + Math.floor(i / 3) * 0.22, (i > 2 ? 0 : 0.12));
    for (const x of [-0.45, 0.45]) put(g, cyl(0.025, 0.025, 0.7, 5), '#57534e', x, 0.85, 0.3);
    put(g, cone(0.75, 0.3, 4), '#15803d', 0, 1.25).rotation.y = Math.PI / 4; // palm-leaf roof
  },
  rollingcoconut: (g) => {
    const c = put(g, ball(0.42, 10), '#65a30d', 0, 0.42, 0, 'spin'); c.scale.set(1, 1.15, 1);
    put(c, ball(0.08, 6), '#3f6212', 0, 0.48);
  },
  scooter: (g) => {
    put(g, box(0.6, 0.18, 0.3), '#0ea5e9', 0.05, 0.35);
    put(g, box(0.3, 0.35, 0.3), '#0ea5e9', -0.3, 0.55); // front shield
    put(g, box(0.35, 0.1, 0.32), '#1f2937', 0.2, 0.52); // seat
    put(g, cyl(0.02, 0.02, 0.35, 5), '#1f2937', -0.35, 0.85);
    put(g, box(0.05, 0.03, 0.4), '#1f2937', -0.35, 1.02); // handlebar
    put(g, ball(0.05, 6), '#fef9c3', -0.47, 0.7); // headlight
    for (const x of [-0.35, 0.35]) put(g, new THREE.TorusGeometry(0.14, 0.05, 6, 12), '#111827', x, 0.16, 0, 'spin');
  },
  kingfisher: (g) => {
    put(g, ball(0.22, 10), '#0284c7', 0, 0.5).scale.set(1.3, 0.85, 0.75);
    put(g, ball(0.15, 8), '#c2410c', -0.28, 0.58); // orange head and chest
    put(g, cone(0.04, 0.26, 6), '#dc2626', -0.52, 0.56).rotation.z = Math.PI / 2; // long red beak
    put(g, box(0.25, 0.03, 0.12), '#0369a1', 0.33, 0.47);
    for (const z of [0.2, -0.2]) put(g, box(0.32, 0.03, 0.3), '#38bdf8', 0, 0.58, z, 'wing');
  },
  houseboat: (g) => {
    const hull = put(g, box(1, 0.35, 0.8), '#78350f', 0, 0.18);
    put(g, cyl(0.42, 0.42, 1, 12), '#d6b77a', 0, 0.55).rotation.z = Math.PI / 2; // rounded thatched roof
    put(g, box(0.9, 0.3, 0.6), '#92400e', 0, 0.48); // cabin
    put(g, box(0.15, 0.15, 0.62), '#fef3c7', -0.25, 0.5); put(g, box(0.15, 0.15, 0.62), '#fef3c7', 0.2, 0.5); // windows
  },

  // ---- world 10: Navabharat 2047
  solarpanel: (g) => {
    for (const x of [-0.3, 0.3]) put(g, box(0.05, 0.35, 0.05), '#94a3b8', x, 0.18);
    const p = put(g, box(1, 0.05, 0.8), '#1e3a8a', 0, 0.45); p.rotation.z = 0.35;
    for (let i = 0; i < 3; i++) put(p, box(0.02, 0.06, 0.8), '#93c5fd', -0.33 + i * 0.33, 0);
  },
  deliverybot: (g) => {
    put(g, box(0.75, 0.5, 0.6), '#f8fafc', 0, 0.42);
    put(g, box(0.77, 0.06, 0.62), '#f97316', 0, 0.55); // stripe
    put(g, box(0.02, 0.12, 0.3), new THREE.MeshBasicMaterial({ color: '#22d3ee' }), -0.39, 0.5); // face screen
    put(g, cyl(0.01, 0.01, 0.3, 4), '#64748b', 0.25, 0.8); put(g, ball(0.04, 6), '#f97316', 0.25, 0.96); // aerial with a flag-ball
    for (const x of [-0.25, 0, 0.25]) for (const z of [0.31, -0.31]) put(g, cyl(0.09, 0.09, 0.06, 10), '#1f2937', x, 0.1, z).rotation.x = Math.PI / 2;
  },
  evcharger: (g) => {
    put(g, box(0.35, 0.85, 0.3), '#10b981', 0, 0.43);
    put(g, box(0.02, 0.22, 0.2), new THREE.MeshBasicMaterial({ color: '#a7f3d0' }), -0.18, 0.62); // screen
    const cable = put(g, new THREE.TorusGeometry(0.2, 0.025, 4, 12, Math.PI * 1.3), '#111827', -0.25, 0.35); cable.rotation.y = Math.PI / 2;
    put(g, box(0.7, 0.06, 0.6), '#cbd5e1', 0, 0.03);
  },
  solartree: (g) => {
    put(g, cyl(0.05, 0.08, 0.9, 8), '#94a3b8', 0, 0.45);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const leaf = put(g, box(0.45, 0.03, 0.3), '#0ea5e9', Math.cos(a) * 0.25, 0.85 + i * 0.05, Math.sin(a) * 0.25); leaf.rotation.set(0, -a, 0.3);
    }
    put(g, ball(0.08, 8), '#facc15', 0, 1.0);
  },
  kiosk: (g) => {
    put(g, box(0.5, 1, 0.4), '#6366f1', 0, 0.5);
    put(g, box(0.02, 0.45, 0.32), new THREE.MeshBasicMaterial({ color: '#c7d2fe' }), -0.26, 0.65); // glowing screen
    put(g, box(0.9, 0.05, 0.5), '#cbd5e1', 0, 0.02);
  },
  robocart: (g) => {
    put(g, cyl(0.45, 0.48, 0.35, 16), '#f59e0b', 0, 0.3);
    put(g, cyl(0.3, 0.35, 0.18, 14), '#fde68a', 0, 0.55);
    put(g, ball(0.08, 6), new THREE.MeshBasicMaterial({ color: '#22d3ee' }), -0.4, 0.4);
    const brush = put(g, cyl(0.2, 0.2, 0.05, 8), '#1f2937', -0.38, 0.06, 0.25, 'spin'); brush.rotation.x = Math.PI / 2;
  },
  podcar: (g) => {
    const shell = put(g, ball(0.5, 14), '#e2e8f0', 0, 0.48); shell.scale.set(1, 0.75, 0.75);
    put(g, ball(0.42, 12), new THREE.MeshLambertMaterial({ color: '#38bdf8', transparent: true, opacity: 0.7 }), -0.12, 0.6).scale.set(0.8, 0.55, 0.72);
    put(g, box(1.02, 0.05, 0.6), '#0ea5e9', 0, 0.3); // light strip
    for (const x of [-0.3, 0.3]) for (const z of [0.3, -0.3]) put(g, new THREE.TorusGeometry(0.1, 0.04, 6, 12), '#111827', x, 0.12, z, 'spin');
  },
  drone: (g) => {
    put(g, box(0.35, 0.12, 0.35), '#334155', 0, 0.5);
    put(g, ball(0.05, 6), new THREE.MeshBasicMaterial({ color: '#ef4444' }), -0.19, 0.5);
    for (const [x, z] of [[-0.3, 0.3], [0.3, 0.3], [-0.3, -0.3], [0.3, -0.3]]) {
      put(g, box(0.3, 0.03, 0.03), '#475569', x / 2, 0.52, z / 2).rotation.y = Math.atan2(z, x);
      put(g, cyl(0.15, 0.15, 0.01, 10), '#94a3b8', x, 0.58, z, 'wing');
    }
    put(g, box(0.2, 0.15, 0.2), '#f97316', 0, 0.35); // the parcel it carries
  },
  cargopod: (g) => {
    put(g, box(0.95, 0.95, 0.85), '#f97316', 0, 0.48);
    for (const y of [0.2, 0.48, 0.76]) put(g, box(0.97, 0.04, 0.87), '#ea580c', 0, y);
    put(g, box(0.3, 0.12, 0.02), new THREE.MeshBasicMaterial({ color: '#fef08a' }), 0, 0.85, 0.44);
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

function elephant(): THREE.Object3D {
  const g = new THREE.Group();
  const grey = '#9ca3af';
  put(g, box(1.9, 1.2, 1.1), grey, 0, 1.35);
  put(g, box(0.75, 0.75, 0.8), grey, 1.2, 1.6);
  const trunk = put(g, cyl(0.12, 0.08, 0.9, 8), grey, 1.6, 1.05); trunk.rotation.z = 0.25;
  for (const z of [0.5, -0.5]) put(g, box(0.1, 0.6, 0.5), '#d1d5db', 1.0, 1.65, z); // ears
  for (const z of [0.2, -0.2]) put(g, cone(0.05, 0.35, 6), '#fffbeb', 1.55, 1.25, z).rotation.z = -2.2; // tusks
  put(g, box(1.2, 0.08, 1.15), '#dc2626', 0, 1.96); // decorated cloth
  put(g, box(0.5, 0.35, 0.05), '#facc15', 1.25, 1.85, 0); // forehead ornament
  legs4(g, grey, 0.65, 0.35, 0.75, 0.3);
  return g;
}

function monkeys(): THREE.Object3D {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Group();
    put(m, ball(0.28, 10), '#a16207', 0, 0.6).scale.set(1.1, 1, 0.8);
    put(m, ball(0.18, 10), '#a16207', 0.28, 0.9);
    put(m, ball(0.11, 8), '#fcd34d', 0.4, 0.86); // face
    put(m, cyl(0.03, 0.02, 0.6, 5), '#92400e', -0.4, 0.75).rotation.z = -0.9; // tail
    legs4(m, '#92400e', 0.15, 0.12, 0.35, 0.08);
    m.position.set(-i * 0.75, 0, (i - 1) * 0.5);
    g.add(m);
  }
  return g;
}

function dogs(): THREE.Object3D {
  const g = new THREE.Group();
  ['#a16207', '#fafaf9', '#44403c'].forEach((c, i) => {
    const d = new THREE.Group();
    put(d, box(0.7, 0.32, 0.3), c, 0, 0.5);
    put(d, box(0.28, 0.26, 0.26), c, 0.42, 0.68);
    for (const z of [0.08, -0.08]) put(d, cone(0.05, 0.14, 4), c, 0.42, 0.87, z);
    put(d, cyl(0.03, 0.02, 0.35, 5), c, -0.42, 0.66).rotation.z = 0.8;
    legs4(d, c, 0.25, 0.1, 0.36, 0.08);
    d.position.set(-i * 0.85, 0, (i - 1) * 0.5);
    g.add(d);
  });
  return g;
}

function engine(): THREE.Object3D {
  const g = new THREE.Group();
  put(g, box(2.2, 1.2, 1.2), '#1e3a8a', -0.2, 1.0); // body
  put(g, box(0.7, 0.9, 1.25), '#facc15', 0.85, 1.25); // cab front
  put(g, box(0.05, 0.3, 0.8), '#bae6fd', 1.21, 1.45); // window
  put(g, ball(0.12, 8), '#fef9c3', 1.22, 0.85); // headlight
  put(g, box(2.4, 0.15, 1.3), '#111827', 0, 0.38); // frame
  for (const x of [-0.9, -0.3, 0.3, 0.9]) for (const z of [0.55, -0.55]) put(g, new THREE.TorusGeometry(0.22, 0.07, 6, 14), '#374151', x, 0.25, z, 'spin');
  return g;
}

function cows(): THREE.Object3D {
  const g = new THREE.Group();
  ['#f5f5f4', '#d6d3d1'].forEach((c, i) => {
    const cow = new THREE.Group();
    put(cow, box(1.4, 0.7, 0.7), c, 0, 0.95);
    put(cow, box(0.45, 0.42, 0.42), c, 0.85, 1.1);
    for (const z of [0.15, -0.15]) put(cow, cone(0.04, 0.25, 5), '#78716c', 0.85, 1.42, z);
    put(cow, box(0.3, 0.3, 0.02), '#f97316', 0.4, 1.0, 0.36); // marigold garland patch
    put(cow, ball(0.1, 6), '#a8a29e', 0.3, 1.36); // hump
    legs4(cow, c, 0.5, 0.25, 0.6, 0.15);
    cow.position.set(-i * 1.6, 0, i ? 0.5 : -0.3);
    g.add(cow);
  });
  return g;
}

function bus(): THREE.Object3D {
  const g = new THREE.Group();
  put(g, box(2.6, 1.0, 1.2), '#b91c1c', 0, 0.85); // lower deck
  put(g, box(2.6, 0.9, 1.2), '#dc2626', 0, 1.8); // upper deck
  for (const y of [1.05, 1.95]) put(g, box(2.4, 0.35, 1.22), '#bae6fd', -0.05, y); // window rows
  put(g, box(0.05, 0.5, 0.9), '#bae6fd', 1.31, 1.1); // windscreen
  put(g, box(0.05, 0.2, 0.8), '#facc15', 1.31, 2.1); // route board
  put(g, box(2.6, 0.06, 1.24), '#fef3c7', 0, 1.36); // cream band
  for (const x of [-0.85, 0.85]) for (const z of [0.6, -0.6]) put(g, new THREE.TorusGeometry(0.25, 0.08, 6, 14), '#111827', x, 0.3, z, 'spin');
  return g;
}

function wave(): THREE.Object3D {
  const g = new THREE.Group();
  const water = new THREE.MeshLambertMaterial({ color: '#3b82f6', transparent: true, opacity: 0.85 });
  const curl = put(g, new THREE.TorusGeometry(0.9, 0.55, 8, 16, Math.PI * 1.2), water, 0, 0.9); curl.scale.set(1, 1, 1.8);
  put(g, box(1.8, 0.7, 2.4), water, -0.6, 0.35);
  for (let i = 0; i < 7; i++) put(g, ball(0.18, 6), '#e0f2fe', 0.3 + Math.sin(i) * 0.2, 1.7 + Math.cos(i * 1.7) * 0.15, -1 + i * 0.33); // foam
  return g;
}

function yaks(): THREE.Object3D {
  const g = new THREE.Group();
  ['#292524', '#57534e', '#44403c'].forEach((c, i) => {
    const y = new THREE.Group();
    put(y, box(1.3, 0.75, 0.75), c, 0, 0.95);
    for (const z of [0.3, -0.3]) put(y, box(1.2, 0.35, 0.12), c, 0, 0.55, z); // long shaggy hair
    put(y, box(0.42, 0.42, 0.45), c, 0.8, 1.0);
    for (const z of [0.2, -0.2]) put(y, cone(0.05, 0.35, 5), '#e7e5e4', 0.85, 1.35, z).rotation.x = z > 0 ? -0.6 : 0.6;
    put(y, box(0.15, 0.15, 0.05), '#dc2626', 0.95, 0.9, 0.24); // red tassel
    legs4(y, c, 0.45, 0.25, 0.55, 0.15);
    y.position.set(-i * 1.5, 0, (i - 1) * 0.5);
    g.add(y);
  });
  return g;
}

function landslide(): THREE.Object3D {
  const g = new THREE.Group();
  const dust = new THREE.MeshLambertMaterial({ color: '#d6d3d1', transparent: true, opacity: 0.7 });
  put(g, ball(1.2, 10), dust, -0.5, 1.1).scale.set(1.3, 1, 1.5);
  [[0.4, 0.5, 0.55], [-0.1, 0.4, -0.6], [0.2, 1.3, 0.2], [-0.6, 0.35, 0.5]].forEach(([x, y, z], i) => put(g, new THREE.DodecahedronGeometry(0.45 - i * 0.05), i % 2 ? '#57534e' : '#78716c', x, y, z, 'spin'));
  return g;
}

function camels(): THREE.Object3D {
  const g = new THREE.Group();
  for (let i = 0; i < 2; i++) {
    const c = new THREE.Group(), tan = i ? '#c99a5b' : '#d6a35c';
    put(c, box(1.2, 0.55, 0.55), tan, 0, 1.35);
    put(c, ball(0.3, 8), tan, 0, 1.7); // hump
    put(c, box(0.5, 0.06, 0.6), '#b91c1c', 0, 1.64); // saddle cloth
    const neck = put(c, box(0.18, 0.8, 0.18), tan, 0.75, 1.65); neck.rotation.z = -0.6;
    put(c, box(0.38, 0.2, 0.22), tan, 1.05, 2.0);
    for (let k = 0; k < 4; k++) put(c, ball(0.04, 5), k % 2 ? '#facc15' : '#ef4444', 0.6 + k * 0.08, 1.4 + k * 0.1, 0.12); // tassels
    legs4(c, tan, 0.45, 0.2, 1.1, 0.12);
    c.position.set(-i * 2, 0, i ? 0.4 : -0.3);
    g.add(c);
  }
  return g;
}

function sandstorm(): THREE.Object3D {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const m = new THREE.MeshLambertMaterial({ color: i % 2 ? '#d9ad62' : '#c2924f', transparent: true, opacity: 0.55 });
    put(g, ball(0.9 + (i % 3) * 0.3, 8), m, -i * 0.5, 0.8 + (i % 3) * 0.6, (i % 2 ? 0.6 : -0.6), 'spin').scale.set(1.4, 1, 1.2);
  }
  return g;
}

function snakeboat(): THREE.Object3D {
  const g = new THREE.Group();
  const black = '#1c1917';
  const hull = put(g, box(4.2, 0.35, 0.6), black, -0.6, 0.35); hull.rotation.z = 0.04;
  const stern = put(g, box(1.2, 0.25, 0.5), black, -3.0, 0.9); stern.rotation.z = -0.6; // high raised back
  put(g, cone(0.12, 0.4, 6), '#facc15', -3.5, 1.4).rotation.z = 0.9; // brass tip
  for (let i = 0; i < 6; i++) {
    const x = 0.8 - i * 0.6;
    put(g, box(0.2, 0.35, 0.22), i % 2 ? '#ffffff' : '#dc2626', x, 0.7); // rower
    put(g, ball(0.1, 6), '#78350f', x, 0.95);
    for (const z of [0.4, -0.4]) put(g, box(0.05, 0.6, 0.05), '#a16207', x + 0.05, 0.45, z, 'leg'); // oars
  }
  return g;
}

function robots(): THREE.Object3D {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Group();
    put(r, box(0.5, 0.55, 0.45), '#e2e8f0', 0, 0.85);
    put(r, box(0.38, 0.3, 0.36), '#cbd5e1', 0.02, 1.32);
    put(r, box(0.02, 0.08, 0.25), new THREE.MeshBasicMaterial({ color: '#22d3ee' }), 0.22, 1.34); // eyes
    put(r, box(0.08, 0.5, 0.08), '#f59e0b', 0.3, 0.75, 0.2).rotation.z = -0.5; // a mop arm
    put(r, box(0.25, 0.06, 0.3), '#1f2937', 0.48, 0.5, 0.2);
    for (const z of [0.12, -0.12]) put(r, box(0.1, 0.55, 0.1), '#94a3b8', 0, 0.28, z, 'leg');
    r.position.set(-i * 0.8, 0, (i - 1) * 0.55);
    g.add(r);
  }
  return g;
}

function droneswarm(): THREE.Object3D {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const d = new THREE.Group();
    put(d, box(0.35, 0.1, 0.35), '#334155', 0, 0);
    for (const [x, z] of [[-0.25, 0.25], [0.25, 0.25], [-0.25, -0.25], [0.25, -0.25]]) put(d, cyl(0.12, 0.12, 0.01, 8), '#94a3b8', x, 0.06, z, 'spin');
    put(d, box(0.15, 0.12, 0.15), '#f97316', 0, -0.12);
    d.position.set(-(i % 3) * 0.7, 0.8 + Math.floor(i / 3) * 0.8, (i % 2 ? 0.5 : -0.5));
    g.add(d);
  }
  return g;
}

/** The final boss: Mahayantra, a giant friendly-scary robot, three times the bull's size. */
function mahayantra(): THREE.Object3D {
  const g = new THREE.Group();
  const steel = '#475569', light = new THREE.MeshBasicMaterial({ color: '#f97316' });
  put(g, box(1.6, 1.8, 1.3), steel, -0.6, 2.7); // body
  put(g, box(1.2, 0.2, 1.32), '#f97316', -0.6, 3.2); // saffron band
  put(g, box(1.2, 0.2, 1.32), '#16a34a', -0.6, 2.2); // green band
  put(g, cyl(0.22, 0.22, 0.05, 12), '#1e3a8a', 0.21, 2.7).rotation.z = Math.PI / 2; // round chest light
  put(g, box(1.0, 0.8, 0.9), '#64748b', -0.5, 4.05); // head
  for (const z of [0.22, -0.22]) put(g, box(0.05, 0.15, 0.18), light, 0.01, 4.15, z); // glowing eyes
  put(g, cyl(0.03, 0.03, 0.6, 4), steel, -0.5, 4.75); put(g, ball(0.1, 6), light, -0.5, 5.1); // antenna
  for (const z of [0.8, -0.8]) { const arm = put(g, box(0.35, 1.5, 0.35), '#64748b', -0.3, 2.6, z, 'leg'); arm.rotation.z = -0.4; }
  for (const z of [0.35, -0.35]) put(g, box(0.45, 1.8, 0.45), steel, -0.6, 0.9, z, 'leg');
  return g;
}

const CHASERS: Record<ChaserSkin, () => THREE.Object3D> = { bull, goats, buffalo, ducks, elephant, monkeys, dogs, engine, cows, bus, wave, yaks, landslide, camels, sandstorm, snakeboat, robots, droneswarm, mahayantra };

/** What runs after the hero on every 100th level. */
export function buildChaserModel(skin: string): THREE.Object3D {
  return ((CHASERS as Record<string, (() => THREE.Object3D) | undefined>)[skin] ?? bull)();
}
