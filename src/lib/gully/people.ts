/**
 * Gully Cricket Super Over — the people in the lane, built in code (no files
 * to download): young men and women of the mohalla, the uncle who umpires,
 * neighbours on the roofs, an aunty at her window, and a dog.
 *
 * Each person is a small rig of joints (hips, spine, neck, shoulders,
 * elbows, hips, knees) with rounded low-poly parts on them: skin, hair,
 * face, clothes and shoes. The pictures pose the joints every frame; the
 * rules never look at any of this.
 *
 * A person faces +z in their own space, with their feet at y = 0 and about
 * 1.7 m tall, so their own left is +x. Joint angles: a limb hangs straight
 * down at 0; a negative x rotation swings it forward; a positive z rotation
 * lifts the left arm (or leg) out to the side, a negative one the right.
 */
import * as THREE from 'three';
import { hash, rng } from './rng';

/** Which material a part needs; the picture decides how each one looks (flat, toon or real). */
export type Part = 'skin' | 'cloth' | 'hair' | 'shoe' | 'eye' | 'wood' | 'metal';
export type MatFn = (colour: string, part: Part) => THREE.Material;

export type HairStyle = 'short' | 'curly' | 'spiky' | 'long' | 'braid' | 'bun' | 'grey';
export type Top = 'tee' | 'shirt' | 'kurta' | 'vest' | 'jersey';
export interface Look {
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  top: string;
  topKind: Top;
  bottom: string;
  shoes: string;
  /** chappals show the feet; sneakers don't */
  chappals: boolean;
  woman: boolean;
  /** about 1 (1.70 m); 0.94 to 1.06 */
  height: number;
  /** 0.9 slim … 1.15 broad */
  build: number;
  beard?: boolean;
  moustache?: boolean;
  glasses?: boolean;
  cap?: string;
  dupatta?: string;
}

/** Skin tones from across India, lighter to darker. */
export const SKINS = ['#f3cfa6', '#e8b88a', '#d6a072', '#c68642', '#a86b3c', '#8d5524', '#6b3e26'];
const HAIR = ['#141011', '#1f1712', '#2b1d14', '#3b2716'];
const BOTTOMS = ['#1e3a8a', '#1f2937', '#374151', '#7c6f5a', '#0f172a', '#44403c', '#334155'];
const KURTAS = ['#f59e0b', '#be185d', '#0e7490', '#7c3aed', '#16a34a', '#dc2626', '#f97316', '#e11d48'];
const SHOES = ['#f8fafc', '#111827', '#475569', '#7c2d12'];

/** Names in the game that belong to women (everyone else is a man). */
const WOMEN = new Set(['Munni', 'Pinky', 'Dolly', 'Sweety', 'Chikki', 'Minku', 'Pappi', 'Nimmi', 'Tara', 'Meenu', 'Rocket Didi', 'Bijli Bua', 'Captain Didi', 'Lucky']);
export const isWoman = (name: string) => WOMEN.has(name);
/** Grown-ups of the lane who look older (grey hair, a kurta). */
const ELDERS = new Set(['Googly Uncle', 'Thunder Dada', 'Chakri Chacha', 'Gola Masterji', 'Lattoo Mama', 'Sultan Chacha']);

/** A look made from a name, the same on every phone. `top` keeps a player's shirt colour where the game gives one. */
export function lookFor(name: string, top?: string): Look {
  const r = rng(hash(`look-${name}`));
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const woman = isWoman(name), elder = ELDERS.has(name);
  const kurta = elder || (woman && r() < 0.45);
  const look: Look = {
    skin: pick(SKINS),
    hair: elder ? '#9ca3af' : pick(HAIR),
    hairStyle: elder ? 'grey' : woman ? pick(['long', 'braid', 'bun', 'braid'] as HairStyle[]) : pick(['short', 'curly', 'spiky', 'short'] as HairStyle[]),
    top: top ?? (kurta ? pick(KURTAS) : pick(['#2563eb', '#16a34a', '#db2777', '#ea580c', '#7c3aed', '#0891b2', '#f8fafc', '#facc15'])),
    topKind: kurta ? 'kurta' : pick(['tee', 'tee', 'shirt', 'jersey'] as Top[]),
    bottom: woman && kurta ? pick(['#f8fafc', '#fde68a', '#1f2937', '#fbcfe8']) : pick(BOTTOMS),
    shoes: pick(SHOES),
    chappals: r() < 0.4,
    woman,
    height: (woman ? 0.95 : 1) * (0.97 + r() * 0.07),
    build: woman ? 0.92 + r() * 0.1 : 0.95 + r() * 0.18,
    beard: !woman && r() < (elder ? 0.6 : 0.25),
    moustache: !woman && r() < (elder ? 0.8 : 0.35),
    glasses: r() < (elder ? 0.6 : 0.1),
    dupatta: woman && kurta && r() < 0.6 ? pick(KURTAS) : undefined,
  };
  return look;
}

/** Your own look: from your kit (man or woman, skin tone), in a white tee. */
export function myLook(me: { woman: boolean; skin: number } | undefined, cap?: string): Look {
  const woman = !!me?.woman;
  return {
    skin: SKINS[Math.max(0, Math.min(SKINS.length - 1, me?.skin ?? 3))],
    hair: '#141011', hairStyle: woman ? 'braid' : 'short', top: '#f8fafc', topKind: 'jersey', bottom: '#1f2937',
    shoes: '#f8fafc', chappals: false, woman, height: woman ? 0.96 : 1, build: woman ? 0.95 : 1.02, cap,
  };
}

export interface Person {
  root: THREE.Group;
  hips: THREE.Group; spine: THREE.Group; neck: THREE.Group; head: THREE.Group;
  shL: THREE.Group; shR: THREE.Group; elL: THREE.Group; elR: THREE.Group; handL: THREE.Group; handR: THREE.Group;
  hipL: THREE.Group; hipR: THREE.Group; knL: THREE.Group; knR: THREE.Group;
  look: Look;
}

// geometry is shared between everyone (one copy each, scaled per part)
const geoCache = new Map<string, THREE.BufferGeometry>();
function geo(key: string, make: () => THREE.BufferGeometry) { let g = geoCache.get(key); if (!g) { g = make(); geoCache.set(key, g); } return g; }
/** Frees the shared geometry (when the last picture closes). */
export function disposePeopleGeometry() { geoCache.forEach((g) => g.dispose()); geoCache.clear(); }

const at = <T,>(o: T, x: number, y: number, z: number): T => { (o as unknown as THREE.Object3D).position.set(x, y, z); return o; };

/**
 * Builds one person. `detail` 0 is for far-away people and cheap phones
 * (fewer sides on every part, no face), 1 is the full person.
 */
export function makePerson(look: Look, mat: MatFn, detail: 0 | 1 = 1): Person {
  const seg = detail ? 10 : 6, cap = detail ? 3 : 2;
  const capsule = (r: number, len: number) => geo(`cap-${r}-${len}-${seg}`, () => new THREE.CapsuleGeometry(r, len, cap, seg));
  const sphere = (r: number) => geo(`sph-${r}-${seg}`, () => new THREE.SphereGeometry(r, seg + 2, Math.max(6, seg - 2)));
  const box = (w: number, h: number, d: number) => geo(`box-${w}-${h}-${d}`, () => new THREE.BoxGeometry(w, h, d));
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => { const x = new THREE.Mesh(g, m); x.castShadow = true; return x; };
  const skin = mat(look.skin, 'skin'), cloth = mat(look.top, 'cloth'), legs = mat(look.bottom, 'cloth'), hairM = mat(look.hair, 'hair');
  const shoe = mat(look.shoes, 'shoe');
  const W = look.woman, b = look.build;

  const root = new THREE.Group();
  root.scale.setScalar(look.height);
  const hips = at(new THREE.Group(), 0, 0.93, 0); root.add(hips);
  // pelvis
  const pelvis = mesh(capsule(0.13, 0.06), legs); pelvis.rotation.z = Math.PI / 2; pelvis.scale.set(1, (W ? 1.15 : 1.05) * b, 0.85); hips.add(pelvis);

  // legs: hip -> knee -> foot
  const leg = (side: 1 | -1) => {
    const hip = at(new THREE.Group(), side * 0.09 * b, -0.02, 0); hips.add(hip);
    const thigh = at(mesh(capsule(0.068 * b, 0.32), legs), 0, -0.21, 0); hip.add(thigh);
    const knee = at(new THREE.Group(), 0, -0.43, 0); hip.add(knee);
    const shin = at(mesh(capsule(0.055 * b, 0.3), legs), 0, -0.2, 0); knee.add(shin);
    // the foot: a sneaker, or a chappal with the foot showing
    const foot = at(mesh(box(0.1, 0.07, 0.24), look.chappals ? skin : shoe), 0, -0.4, 0.05); knee.add(foot);
    if (look.chappals) knee.add(at(mesh(box(0.11, 0.02, 0.26), shoe), 0, -0.435, 0.05));
    return { hip, knee };
  };
  // facing +z, a person's own left is +x
  const { hip: hipL, knee: knL } = leg(1);
  const { hip: hipR, knee: knR } = leg(-1);

  // body
  const spine = at(new THREE.Group(), 0, 0.06, 0); hips.add(spine);
  const torso = at(mesh(capsule(0.15, 0.24), cloth), 0, 0.24, 0);
  torso.scale.set((W ? 1.02 : 1.14) * b, 1, 0.72 * (0.95 + b * 0.05)); spine.add(torso);
  if (look.topKind === 'kurta') {
    // a kurta falls to the knees
    const skirt = at(mesh(geo(`kurta-${seg}`, () => new THREE.CylinderGeometry(0.17, 0.26, 0.5, seg + 2, 1, true)), mat(look.top, 'cloth')), 0, -0.22, 0);
    skirt.scale.set(b, 1, 0.8); spine.add(skirt);
  }
  if (look.topKind === 'vest' || look.topKind === 'jersey') {
    // a stripe across the chest for a jersey
    const stripe = at(mesh(box(0.3, 0.05, 0.05), mat(look.topKind === 'jersey' ? '#1e3a8a' : look.top, 'cloth')), 0, 0.3, 0.1); stripe.scale.x = b; spine.add(stripe);
  }
  if (look.dupatta) {
    const d = at(mesh(box(0.08, 0.62, 0.02), mat(look.dupatta, 'cloth')), 0, 0.2, 0.11); d.rotation.z = 0.55; spine.add(d);
  }

  // head and face
  const neck = at(new THREE.Group(), 0, 0.47, 0); spine.add(neck);
  neck.add(at(mesh(capsule(0.045, 0.05), skin), 0, 0.03, 0));
  const head = at(new THREE.Group(), 0, 0.15, 0.01); neck.add(head);
  const skull = mesh(sphere(0.105), skin); skull.scale.set(0.9, 1.08, 0.98); head.add(skull);
  for (const s of [-1, 1]) head.add(at(mesh(sphere(0.025), skin), s * 0.095, 0, -0.005));
  if (detail) {
    const eye = mat('#1b1412', 'eye');
    for (const s of [-1, 1]) {
      head.add(at(mesh(sphere(0.013), mat('#f8fafc', 'eye')), s * 0.033, 0.015, 0.088));
      head.add(at(mesh(sphere(0.008), eye), s * 0.033, 0.015, 0.098));
      const brow = at(mesh(box(0.035, 0.008, 0.01), hairM), s * 0.034, 0.042, 0.092); brow.rotation.z = s * -0.12; head.add(brow);
    }
    const nose = at(mesh(geo('nose', () => new THREE.ConeGeometry(0.014, 0.04, 6)), skin), 0, -0.005, 0.1); nose.rotation.x = Math.PI / 2; head.add(nose);
    head.add(at(mesh(box(0.035, 0.007, 0.01), mat('#7f1d1d', 'skin')), 0, -0.045, 0.092));
    if (look.moustache) head.add(at(mesh(box(0.05, 0.012, 0.012), hairM), 0, -0.03, 0.097));
    if (look.glasses) {
      const frame = mat('#111827', 'metal');
      for (const s of [-1, 1]) { const ring = at(mesh(geo('glass', () => new THREE.TorusGeometry(0.02, 0.004, 4, 10)), frame), s * 0.034, 0.015, 0.1); head.add(ring); }
    }
  }
  if (look.beard) { const beard = at(mesh(geo(`beard-${seg}`, () => new THREE.SphereGeometry(0.1, seg + 2, 6, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45)), hairM), 0, 0.005, 0.01); beard.scale.set(0.92, 1.1, 1); head.add(beard); }
  // hair
  const hairCap = at(mesh(geo(`hair-${seg}`, () => new THREE.SphereGeometry(0.112, seg + 2, 6, 0, Math.PI * 2, 0, Math.PI * 0.55)), hairM), 0, 0.015, -0.008);
  hairCap.scale.set(0.95, 1.1, 1.02); head.add(hairCap);
  if (look.hairStyle === 'curly') for (let i = 0; i < 7; i++) head.add(at(mesh(sphere(0.035), hairM), Math.cos(i) * 0.07, 0.08 + (i % 2) * 0.02, Math.sin(i) * 0.06 - 0.01));
  if (look.hairStyle === 'spiky') for (let i = 0; i < 5; i++) { const sp = at(mesh(geo('spike', () => new THREE.ConeGeometry(0.025, 0.06, 5)), hairM), (i - 2) * 0.03, 0.12, 0.02 - Math.abs(i - 2) * 0.01); head.add(sp); }
  if (look.hairStyle === 'long') { const back = at(mesh(box(0.2, 0.26, 0.05), hairM), 0, -0.08, -0.08); head.add(back); }
  if (look.hairStyle === 'bun') head.add(at(mesh(sphere(0.05), hairM), 0, 0.07, -0.1));
  if (look.hairStyle === 'braid') for (let i = 0; i < 6; i++) head.add(at(mesh(sphere(0.03 - i * 0.002), hairM), 0, -0.04 - i * 0.055, -0.1 - i * 0.012));
  if (look.cap) {
    const capM = mat(look.cap, 'cloth');
    head.add(at(mesh(geo(`capdome-${seg}`, () => new THREE.SphereGeometry(0.118, seg + 2, 6, 0, Math.PI * 2, 0, Math.PI / 2)), capM), 0, 0.03, 0));
    head.add(at(mesh(box(0.15, 0.012, 0.11), capM), 0, 0.035, 0.12));
  }

  // arms: shoulder -> elbow -> hand
  const arm = (side: 1 | -1) => {
    const sh = at(new THREE.Group(), side * (W ? 0.17 : 0.19) * b, 0.42, 0); spine.add(sh);
    sh.add(at(mesh(sphere(0.06 * b), cloth), 0, 0, 0));
    const full = look.topKind === 'shirt' || look.topKind === 'kurta';
    const upper = at(mesh(capsule(0.045 * b, 0.2), skin), 0, -0.14, 0); sh.add(upper);
    // a sleeve over the top of the arm (to the elbow for shirts and kurtas)
    const sleeve = at(mesh(capsule(0.052 * b, full ? 0.2 : 0.07), cloth), 0, full ? -0.14 : -0.06, 0); sh.add(sleeve);
    const el = at(new THREE.Group(), 0, -0.29, 0); sh.add(el);
    el.add(at(mesh(capsule(0.04 * b, 0.18), full && look.topKind === 'kurta' ? cloth : skin), 0, -0.12, 0));
    const hand = at(new THREE.Group(), 0, -0.26, 0); el.add(hand);
    const palm = mesh(sphere(0.042), skin); palm.scale.set(0.8, 1.1, 0.6); hand.add(palm);
    return { sh, el, hand };
  };
  const L = arm(1), R = arm(-1);
  return { root, hips, spine, neck, head, shL: L.sh, shR: R.sh, elL: L.el, elR: R.el, handL: L.hand, handR: R.hand, hipL, hipR, knL, knR, look };
}

/** Back to standing straight, arms at the sides. */
export function rest(p: Person) {
  for (const j of [p.hips, p.spine, p.neck, p.head, p.shL, p.shR, p.elL, p.elR, p.hipL, p.hipR, p.knL, p.knR]) j.rotation.set(0, 0, 0);
  p.hips.position.y = 0.93;
  p.shL.rotation.z = 0.08; p.shR.rotation.z = -0.08;
  p.elL.rotation.x = -0.15; p.elR.rotation.x = -0.15;
}

/** Walking or running: `phase` in radians, `amt` 0 (still) to 1 (a sprint). */
export function stride(p: Person, phase: number, amt: number) {
  const s = Math.sin(phase), c = Math.cos(phase);
  const leg = 0.35 + amt * 0.55, armA = 0.3 + amt * 0.7;
  p.hipL.rotation.x = -s * leg; p.hipR.rotation.x = s * leg;
  p.knL.rotation.x = Math.max(0, -c) * (0.4 + amt * 1.1); p.knR.rotation.x = Math.max(0, c) * (0.4 + amt * 1.1);
  p.shL.rotation.x = s * armA; p.shR.rotation.x = -s * armA;
  p.elL.rotation.x = -0.3 - amt * 1.1; p.elR.rotation.x = -0.3 - amt * 1.1;
  p.spine.rotation.x = 0.06 + amt * 0.22;
  p.hips.position.y = 0.93 - amt * 0.05 + Math.abs(Math.sin(phase)) * 0.04 * (0.5 + amt);
}

/** Knees bent, leaning in, ready (a fielder as the bowler runs in), 0 to 1. */
export function ready(p: Person, amt: number) {
  p.hipL.rotation.x = -0.5 * amt; p.hipR.rotation.x = -0.5 * amt;
  p.knL.rotation.x = 0.9 * amt; p.knR.rotation.x = 0.9 * amt;
  p.spine.rotation.x = 0.45 * amt;
  p.hips.position.y = 0.93 - 0.12 * amt;
  p.shL.rotation.x = -0.6 * amt; p.shR.rotation.x = -0.6 * amt;
  p.elL.rotation.x = -0.4 * amt; p.elR.rotation.x = -0.4 * amt;
  p.hipL.rotation.z = 0.12 * amt; p.hipR.rotation.z = -0.12 * amt;
}

/** A crouch behind the stumps (the wicketkeeper), hands out in front. */
export function crouch(p: Person, amt: number) {
  p.hipL.rotation.x = -1.4 * amt; p.hipR.rotation.x = -1.4 * amt;
  p.knL.rotation.x = 2.0 * amt; p.knR.rotation.x = 2.0 * amt;
  p.hipL.rotation.z = 0.35 * amt; p.hipR.rotation.z = -0.35 * amt;
  p.hips.position.y = 0.93 - 0.45 * amt;
  p.spine.rotation.x = 0.35 * amt;
  p.shL.rotation.x = -1.0 * amt; p.shR.rotation.x = -1.0 * amt;
  p.elL.rotation.x = -0.5 * amt; p.elR.rotation.x = -0.5 * amt;
}

/** Both arms up (a catch, a cheer, a six signal); `wave` adds a little shake. */
export function armsUp(p: Person, amt: number, wave = 0) {
  p.shL.rotation.x = -0.2 * amt; p.shR.rotation.x = -0.2 * amt;
  p.shL.rotation.z = 2.7 * amt - wave; p.shR.rotation.z = -2.7 * amt + wave;
  p.elL.rotation.x = -0.2; p.elR.rotation.x = -0.2;
}

/** One arm up with the finger raised: out (the umpire), or an appeal. */
export function fingerUp(p: Person, amt: number) {
  p.shR.rotation.x = -0.3 * amt; p.shR.rotation.z = -2.8 * amt; p.elR.rotation.x = -0.1;
}

/** A sweep of the arm across the body: four (the umpire). */
export function waveFour(p: Person, t: number) {
  p.shR.rotation.x = -1.4; p.shR.rotation.z = -0.4 - Math.sin(t * 9) * 0.7; p.elR.rotation.x = -0.1;
}

/** Head down, shoulders dropped: out, and not happy about it. */
export function sulk(p: Person, amt: number) {
  p.spine.rotation.x = 0.25 * amt; p.neck.rotation.x = 0.55 * amt;
  p.shL.rotation.x = 0.1 * amt; p.shR.rotation.x = 0.1 * amt;
}

// a reusable scratch vector set for reach()
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
/**
 * Points an arm (shoulder joint) straight at a point in the world, with the
 * elbow nearly straight: used to keep both hands on the bat handle.
 */
export function reach(shoulder: THREE.Object3D, elbow: THREE.Object3D, target: THREE.Vector3) {
  const parent = shoulder.parent!;
  parent.updateWorldMatrix(true, false);
  tmpA.copy(target); parent.worldToLocal(tmpA);
  tmpB.copy(tmpA).sub(shoulder.position).normalize();
  shoulder.quaternion.setFromUnitVectors(down, tmpB);
  elbow.rotation.set(-0.12, 0, 0);
}

/** A street dog: body, head, ears, tail and four legs that trot. */
export interface Dog { root: THREE.Group; legs: THREE.Object3D[]; tail: THREE.Object3D; head: THREE.Object3D }
export function makeDog(mat: MatFn, coat = '#b45309'): Dog {
  const m = mat(coat, 'cloth'), dark = mat('#292524', 'hair');
  const root = new THREE.Group();
  const body = at(new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.4, 2, 8), m), 0, 0.42, 0); body.rotation.x = Math.PI / 2; root.add(body);
  const head = at(new THREE.Group(), 0, 0.58, 0.33); root.add(head);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), m));
  head.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.12), m), 0, -0.03, 0.1));
  head.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 4), dark), 0, -0.02, 0.17));
  for (const s of [-1, 1]) { const ear = at(new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 4), dark), s * 0.07, 0.1, -0.01); head.add(ear); }
  const legs: THREE.Object3D[] = [];
  for (const [x, z] of [[-0.08, 0.2], [0.08, 0.2], [-0.08, -0.2], [0.08, -0.2]]) {
    const pivot = at(new THREE.Group(), x, 0.36, z); root.add(pivot);
    pivot.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.36, 6), m), 0, -0.18, 0));
    legs.push(pivot);
  }
  const tail = at(new THREE.Group(), 0, 0.5, -0.32); root.add(tail);
  const tailM = at(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.012, 0.22, 5), m), 0, 0.1, 0); tail.add(tailM); tail.rotation.x = -0.6;
  root.traverse((o) => { (o as THREE.Mesh).castShadow = true; });
  return { root, legs, tail, head };
}
/** The dog trots (amt 0 to 1) and wags. */
export function trot(d: Dog, phase: number, amt: number, t: number) {
  d.legs.forEach((l, i) => { l.rotation.x = Math.sin(phase + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.7 * amt; });
  d.tail.rotation.z = Math.sin(t * 14) * (0.3 + amt * 0.3);
}
