/**
 * Vanara Veer — 3D models made in code from simple shapes (nothing to
 * download). Veer faces +x. Creatures are about their game size, standing on
 * y = 0. Parts named 'leg' swing while walking.
 */
import * as THREE from 'three';

export const lambert = (color: string) => new THREE.MeshLambertMaterial({ color });
export function put(g: THREE.Object3D, geo: THREE.BufferGeometry, color: string | THREE.Material, x = 0, y = 0, z = 0, name = ''): THREE.Mesh {
  const m = new THREE.Mesh(geo, typeof color === 'string' ? lambert(color) : color);
  m.position.set(x, y, z); if (name) m.name = name; g.add(m); return m;
}
export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export const ball = (r: number, seg = 10) => new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2));
export const cyl = (rt: number, rb: number, h: number, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg);
export const cone = (r: number, h: number, seg = 8) => new THREE.ConeGeometry(r, h, seg);

export interface VeerModel {
  group: THREE.Group; body: THREE.Group;
  arms: THREE.Group[]; legs: THREE.Group[];
  tail: THREE.Group; lathi: THREE.Group; head: THREE.Object3D;
}

function limb(g: THREE.Object3D, x: number, y: number, z: number, len: number, r: number, mat: THREE.Material, hand?: THREE.Material): THREE.Group {
  const p = new THREE.Group(); p.position.set(x, y, z);
  const m = new THREE.Mesh(cyl(r, r * 0.85, len, 6), mat); m.position.y = -len / 2; p.add(m);
  if (hand) { const h = new THREE.Mesh(ball(r * 1.3, 6), hand); h.position.y = -len; p.add(h); }
  g.add(p); return p;
}

/** Veer: a young brown monkey with a saffron headband and a bamboo lathi. */
export function buildVeer(outfit?: { band: string; glow: string; scarf?: string }): VeerModel {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const fur = lambert('#8b5a2b'), face = lambert('#f1c27d'), dark = lambert('#111827');
  // a little warm light through the fur and the face (a cheap stand-in for subsurface scattering)
  fur.emissive.set('#2a1408'); face.emissive.set('#3d2410');
  // a bright saffron headband that glows a little, so Veer is easy to find on screen
  const band = new THREE.MeshLambertMaterial({ color: outfit?.band ?? '#fb923c', emissive: outfit?.glow ?? '#ea580c', emissiveIntensity: 0.55 });
  const torso = put(body, ball(0.26, 12), fur, 0, 0.5, 0); torso.scale.set(0.95, 1.15, 0.85);
  put(body, ball(0.17, 10), face, 0.06, 0.48, 0).scale.set(0.6, 1, 0.9); // belly
  const head = new THREE.Group(); head.position.set(0.04, 0.86, 0); body.add(head);
  put(head, ball(0.2, 12), fur);
  put(head, ball(0.14, 10), face, 0.1, -0.03, 0).scale.set(0.8, 0.9, 1.1);
  for (const z of [0.07, -0.07]) put(head, ball(0.03, 6), dark, 0.2, 0.03, z);
  put(head, ball(0.025, 6), dark, 0.23, -0.05, 0); // nose
  for (const z of [0.2, -0.2]) put(head, ball(0.07, 8), face, -0.02, 0.02, z).scale.set(0.5, 1, 0.4); // ears
  const hb = put(head, new THREE.TorusGeometry(0.2, 0.03, 6, 18), band, 0, 0.08, 0); hb.rotation.x = Math.PI / 2;
  const knot = put(head, cone(0.05, 0.16, 5), band, -0.22, 0.06, 0); knot.rotation.z = Math.PI / 2 + 0.4;
  // some outfits add a scarf round the neck, its end flying behind
  if (outfit?.scarf) {
    const sc = put(body, new THREE.TorusGeometry(0.15, 0.04, 6, 14), outfit.scarf, 0.02, 0.7, 0); sc.rotation.x = Math.PI / 2;
    const tail = put(body, box(0.22, 0.05, 0.08), outfit.scarf, -0.18, 0.68, 0); tail.rotation.z = -0.4;
  }
  const arms = [0.22, -0.22].map((z) => limb(body, 0.02, 0.66, z, 0.34, 0.05, fur, face));
  const legs = [0.11, -0.11].map((z) => limb(body, 0, 0.3, z, 0.3, 0.06, fur, face));
  // the tail: a chain of segments that curls
  const tail = new THREE.Group(); tail.position.set(-0.22, 0.36, 0); body.add(tail);
  let parent: THREE.Object3D = tail;
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Group(); seg.name = 'tailseg';
    seg.position.set(i === 0 ? 0 : -0.13, 0, 0);
    const m = new THREE.Mesh(cyl(0.035 - i * 0.003, 0.035 - i * 0.003, 0.14, 5), fur); m.rotation.z = Math.PI / 2; m.position.x = -0.065; seg.add(m);
    parent.add(seg); parent = seg;
  }
  // the lathi, held in the front hand
  const lathi = new THREE.Group(); lathi.position.set(0, -0.34, 0); arms[0].add(lathi);
  const stick = put(lathi, cyl(0.025, 0.025, 1.1, 6), '#d6b46a'); stick.rotation.z = Math.PI / 2; stick.position.x = 0.3;
  for (const x of [-0.1, 0.3, 0.7]) { const r = put(lathi, cyl(0.03, 0.03, 0.03, 6), '#92400e', x, 0, 0); r.rotation.z = Math.PI / 2; }
  return { group: g, body, arms, legs, tail, lathi, head };
}

/** The weapon held in Veer's hand (replaces the lathi's look). Colour tint = the element of an upgraded weapon. */
export function buildHeldWeapon(id: string, tint?: string): THREE.Group {
  const g = new THREE.Group();
  const wood = tint || '#d6b46a', dark = '#92400e';
  if (id === 'lathi') {
    const stick = put(g, cyl(0.025, 0.025, 1.1, 6), wood); stick.rotation.z = Math.PI / 2; stick.position.x = 0.3;
    for (const x of [-0.1, 0.3, 0.7]) { const r = put(g, cyl(0.03, 0.03, 0.03, 6), dark, x, 0, 0); r.rotation.z = Math.PI / 2; }
  } else if (id === 'gulel') {
    put(g, cyl(0.025, 0.025, 0.25, 6), dark, 0, -0.1, 0);
    for (const z of [0.06, -0.06]) { const a = put(g, cyl(0.02, 0.02, 0.16, 6), dark, 0, 0.08, z); a.rotation.x = z > 0 ? -0.4 : 0.4; }
    put(g, box(0.02, 0.02, 0.16), tint || '#dc2626', 0, 0.15, 0);
  } else if (id === 'lattu') {
    const top = put(g, cone(0.1, 0.18, 10), tint || '#dc2626', 0.05, 0, 0); top.rotation.z = Math.PI;
    put(g, ball(0.1, 10), tint || '#facc15', 0.05, 0.06, 0).scale.set(1, 0.5, 1);
  } else if (id === 'valari') {
    const v = put(g, new THREE.TorusGeometry(0.18, 0.03, 5, 12, Math.PI * 0.9), tint || '#78350f', 0.12, 0, 0); v.rotation.x = Math.PI / 2;
  } else if (id === 'rassi') {
    put(g, new THREE.TorusGeometry(0.1, 0.025, 5, 12), tint || '#a16207', 0.05, 0, 0);
    put(g, new THREE.TorusGeometry(0.08, 0.025, 5, 12), tint || '#a16207', 0.05, 0, 0.04);
  } else if (id === 'dhol') {
    const d = put(g, cyl(0.16, 0.16, 0.3, 12), tint || '#b91c1c', 0.1, 0.05, 0); d.rotation.z = Math.PI / 2;
    for (const x of [-0.05, 0.25]) { const r = put(g, cyl(0.165, 0.165, 0.03, 12), '#fef3c7', x, 0.05, 0); r.rotation.z = Math.PI / 2; }
  } else if (id === 'bansuri') {
    const f = put(g, cyl(0.02, 0.02, 0.5, 6), tint || '#a16207', 0.2, 0, 0); f.rotation.z = Math.PI / 2;
    for (let i = 0; i < 4; i++) put(g, ball(0.012, 4), '#111827', 0.1 + i * 0.07, 0.02, 0);
  } else if (id === 'dhaal') {
    const d = put(g, cyl(0.28, 0.28, 0.05, 16), tint || '#b45309', 0.12, 0.1, 0); d.rotation.z = Math.PI / 2;
    put(g, ball(0.06, 8), '#fde68a', 0.15, 0.1, 0);
  } else if (id === 'pichkari') {
    const t = put(g, cyl(0.045, 0.045, 0.35, 8), tint || '#22c55e', 0.15, 0, 0); t.rotation.z = Math.PI / 2;
    const n = put(g, cone(0.03, 0.1, 6), '#facc15', 0.37, 0, 0); n.rotation.z = -Math.PI / 2;
  } else {
    put(g, new THREE.TorusGeometry(0.14, 0.03, 5, 14), tint || '#ec4899', 0.12, 0.06, 0);
    put(g, ball(0.04, 6), '#facc15', 0.12, 0.06, 0);
  }
  return g;
}

/** What a thrown weapon looks like in the air. */
export function buildProjectile(id: string, tint?: string): THREE.Group {
  const g = new THREE.Group();
  if (id === 'gulel') put(g, ball(0.09, 6), tint || '#78716c');
  else if (id === 'lattu') { const c = put(g, cone(0.16, 0.28, 10), tint || '#dc2626', 0, 0.14, 0); c.rotation.z = Math.PI; c.name = 'spin'; put(g, ball(0.16, 10), tint || '#facc15', 0, 0.22, 0, 'spin').scale.set(1, 0.4, 1); }
  else if (id === 'valari') { const v = put(g, new THREE.TorusGeometry(0.25, 0.05, 5, 12, Math.PI * 0.9), tint || '#78350f'); v.name = 'spin'; }
  else if (id === 'bansuri') { for (let i = 0; i < 3; i++) put(g, ball(0.07, 6), new THREE.MeshBasicMaterial({ color: tint || '#7dd3fc', transparent: true, opacity: 0.8 }), i * 0.18 - 0.18, Math.sin(i) * 0.1, 0, 'note'); }
  else if (id === 'pichkari') put(g, ball(0.1, 6), new THREE.MeshBasicMaterial({ color: tint || '#ec4899', transparent: true, opacity: 0.85 }));
  else { const t = put(g, new THREE.TorusGeometry(0.3, 0.06, 5, 16), tint || '#ec4899'); t.name = 'spin'; for (let i = 0; i < 6; i++) { const blade = put(t, box(0.25, 0.08, 0.02), i % 2 ? '#facc15' : '#22c55e', Math.cos(i) * 0.15, Math.sin(i) * 0.15, 0); blade.rotation.z = i; } }
  return g;
}

/** Animal friends (small, they trot behind Veer). */
export function buildFriend(id: string): THREE.Group {
  const g = new THREE.Group();
  if (id === 'haathi') {
    const grey = '#9ca3af';
    put(g, ball(0.35, 10), grey, 0, 0.45, 0).scale.set(1.3, 1, 1);
    put(g, ball(0.22, 10), grey, 0.4, 0.6, 0);
    const trunk = put(g, cyl(0.06, 0.04, 0.4, 6), grey, 0.58, 0.4, 0); trunk.rotation.z = 0.3;
    for (const z of [0.2, -0.2]) put(g, ball(0.16, 8), '#d1d5db', 0.32, 0.65, z).scale.set(0.3, 1, 1);
    for (const [x, z] of [[-0.2, 0.15], [0.2, 0.15], [-0.2, -0.15], [0.2, -0.15]]) put(g, cyl(0.08, 0.08, 0.3, 6), grey, x, 0.15, z, 'leg');
    put(g, box(0.3, 0.04, 0.3), '#dc2626', 0, 0.78, 0); // a red cloth on its back
  } else if (id === 'mor') {
    put(g, ball(0.16, 8), '#1d4ed8', 0, 0.45, 0).scale.set(1, 1.4, 0.8);
    put(g, ball(0.08, 8), '#1d4ed8', 0.08, 0.72, 0);
    put(g, cone(0.02, 0.1, 4), '#1e3a8a', 0.08, 0.84, 0);
    const fan = new THREE.Group(); fan.position.set(-0.12, 0.5, 0); fan.name = 'fan'; g.add(fan);
    for (let i = 0; i < 7; i++) { const f = put(fan, cone(0.08, 0.6, 4), i % 2 ? '#15803d' : '#0d9488', 0, 0.3, 0); f.rotation.z = (i - 3) * 0.25; f.position.set(-Math.sin((i - 3) * 0.25) * 0.3, Math.cos((i - 3) * 0.25) * 0.3, 0); put(f, ball(0.035, 5), '#1d4ed8', 0, 0.22, 0.03); }
    for (const z of [0.05, -0.05]) put(g, cyl(0.015, 0.015, 0.3, 4), '#a16207', 0, 0.15, z, 'leg');
  } else if (id === 'bagh') {
    const orange = '#f97316';
    put(g, ball(0.28, 10), orange, 0, 0.38, 0).scale.set(1.5, 0.8, 0.8);
    put(g, ball(0.18, 10), orange, 0.45, 0.48, 0);
    for (let i = 0; i < 4; i++) put(g, box(0.04, 0.2, 0.42), '#111827', -0.25 + i * 0.16, 0.42, 0);
    for (const z of [0.1, -0.1]) put(g, cone(0.05, 0.08, 4), orange, 0.45, 0.66, z);
    const tail = put(g, cyl(0.03, 0.03, 0.45, 5), orange, -0.5, 0.5, 0); tail.rotation.z = 0.8;
    for (const [x, z] of [[-0.25, 0.12], [0.25, 0.12], [-0.25, -0.12], [0.25, -0.12]]) put(g, cyl(0.05, 0.05, 0.25, 5), orange, x, 0.12, z, 'leg');
  } else {
    put(g, ball(0.16, 8), '#f8fafc', 0, 0.6, 0).scale.set(1.4, 1, 0.8);
    const neck = put(g, cyl(0.03, 0.03, 0.4, 5), '#f8fafc', 0.18, 0.85, 0); neck.rotation.z = -0.3;
    put(g, ball(0.06, 6), '#dc2626', 0.25, 1.05, 0);
    const beak = put(g, cone(0.02, 0.16, 4), '#facc15', 0.36, 1.05, 0); beak.rotation.z = -Math.PI / 2;
    for (const z of [0.12, -0.12]) { const w = put(g, box(0.4, 0.03, 0.18), '#e2e8f0', -0.05, 0.65, z, 'wing'); w.userData.z = z; }
    for (const z of [0.04, -0.04]) put(g, cyl(0.012, 0.012, 0.45, 4), '#57534e', 0, 0.25, z, 'leg');
  }
  return g;
}

/** A bamboo cage; the friend sits inside until freed. */
export function buildCage(): THREE.Group {
  const g = new THREE.Group();
  const bamboo = lambert('#ca8a04');
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; put(g, cyl(0.04, 0.04, 1.3, 5), bamboo, Math.cos(a) * 0.5, 0.65, Math.sin(a) * 0.5, 'bar'); }
  for (const y of [0.05, 1.3]) { const r = put(g, new THREE.TorusGeometry(0.5, 0.04, 4, 14), bamboo, 0, y, 0, 'bar'); r.rotation.x = Math.PI / 2; }
  return g;
}

/** A cracked stone wall (Haathi smashes it). */
export function buildCrackWall(w: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const m = put(g, box(w, h, 1.6), '#a8a29e', w / 2, h / 2, 0); m.name = 'wall';
  for (let i = 0; i < 5; i++) { const c = put(g, box(0.05, h * 0.3, 0.02), '#44403c', w * (0.2 + (i % 3) * 0.3), h * (0.2 + i * 0.15), 0.81); c.rotation.z = (i % 2 ? 0.6 : -0.5); }
  put(g, ball(0.18, 6), '#57534e', w / 2, h * 0.75, 0.82).scale.set(1, 1, 0.2); // a trunk-print sign
  return g;
}

/** A thorn boar: dark, with thorns on its back. Calmed, it turns brown and the thorns fall off. */
export function buildBoar(): THREE.Group {
  const g = new THREE.Group();
  const hide = lambert('#3f3f46'), tusk = lambert('#fef3c7'), red = lambert('#dc2626');
  const torso = put(g, ball(0.42, 12), hide, 0, 0.42, 0, 'hide'); torso.scale.set(1.3, 0.85, 0.85);
  const head = put(g, box(0.36, 0.32, 0.34), hide, -0.55, 0.42, 0, 'hide'); head.rotation.z = -0.15;
  put(g, cyl(0.1, 0.12, 0.12, 8), '#a8a29e', -0.76, 0.36, 0).rotation.z = Math.PI / 2; // snout
  for (const z of [0.12, -0.12]) { const t = put(g, cone(0.03, 0.18, 5), tusk, -0.72, 0.28, z); t.rotation.z = 0.9; put(g, ball(0.035, 6), red, -0.62, 0.52, z, 'eye'); }
  for (let i = 0; i < 6; i++) { const th = put(g, cone(0.05, 0.22, 4), '#14532d', 0.35 - i * 0.14, 0.82 - Math.abs(i - 2.5) * 0.02, 0, 'thorn'); th.rotation.z = 0.3; }
  for (const [x, z] of [[-0.3, 0.2], [0.3, 0.2], [-0.3, -0.2], [0.3, -0.2]]) put(g, box(0.1, 0.24, 0.1), hide, x, 0.12, z, 'leg');
  return g;
}

/** A vine snake: long and low, green with dark bands. */
export function buildSnake(): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const seg = put(g, ball(0.17 - i * 0.012, 8), i % 2 ? '#14532d' : '#4d7c0f', -0.5 + i * 0.17, 0.17, 0, 'hide');
    seg.name = i === 0 ? 'hide' : 'hide'; seg.userData.seg = i;
  }
  const head = put(g, ball(0.17, 8), '#365314', -0.6, 0.24, 0, 'hide'); head.scale.set(1.3, 0.8, 1);
  for (const z of [0.07, -0.07]) put(g, ball(0.03, 6), '#dc2626', -0.72, 0.3, z, 'eye');
  put(g, box(0.12, 0.01, 0.02), '#dc2626', -0.82, 0.22, 0, 'thorn'); // tongue
  return g;
}

/** A hornet swarm: three big hornets buzzing around one point. */
export function buildHornets(): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Group(); b.name = 'bug'; b.userData.i = i; g.add(b);
    const body = put(b, ball(0.11, 8), '#facc15', 0, 0, 0, 'hide'); body.scale.set(1.5, 1, 1);
    put(b, box(0.05, 0.2, 0.2), '#111827', 0.02, 0, 0, 'thorn');
    for (const z of [0.1, -0.1]) { const w = put(b, new THREE.PlaneGeometry(0.18, 0.1), new THREE.MeshLambertMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.7, side: THREE.DoubleSide }), 0, 0.1, z, 'wing'); w.rotation.x = Math.PI / 2; }
    put(b, ball(0.025, 6), '#dc2626', -0.15, 0.03, 0.05, 'eye');
  }
  return g;
}

/** A stone beetle: a hard grey shell, with a soft orange back end. */
export function buildBeetle(): THREE.Group {
  const g = new THREE.Group();
  const shell = put(g, ball(0.45, 12), '#57534e', 0.05, 0.4, 0, 'hide'); shell.scale.set(1.1, 0.75, 0.9);
  put(g, ball(0.18, 8), '#f97316', 0.48, 0.35, 0, 'soft');
  const head = put(g, ball(0.18, 8), '#292524', -0.45, 0.32, 0); head.scale.set(1, 0.8, 1);
  for (const z of [0.08, -0.08]) { put(g, ball(0.03, 6), '#dc2626', -0.6, 0.38, z, 'eye'); const h = put(g, cone(0.03, 0.2, 4), '#292524', -0.6, 0.48, z); h.rotation.z = 0.7; }
  for (const x of [-0.25, 0, 0.25]) for (const z of [0.3, -0.3]) put(g, box(0.06, 0.2, 0.06), '#292524', x, 0.1, z, 'leg');
  return g;
}

/** The carved stone that closes a boss arena; crumbles when the boss is calmed. */
export function buildLockStone(): THREE.Group {
  const g = new THREE.Group();
  put(g, box(1.2, 7, 1.8), '#78716c', 0.6, 3.5, 0, 'stone');
  const sun = put(g, new THREE.TorusGeometry(0.3, 0.06, 6, 16), '#f59e0b', 0.6, 2.2, 0.92); sun.name = 'glyph';
  put(g, ball(0.12, 8), '#f59e0b', 0.6, 2.2, 0.92, 'glyph');
  return g;
}


/** Calmed creatures lose their angry look: thorns and red eyes go, colours turn warm. */
export function setCalmed(m: THREE.Object3D, calm: boolean) {
  m.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (o.name === 'thorn') o.visible = !calm;
    if (o.name === 'hide') {
      const mat = mesh.material as THREE.MeshLambertMaterial;
      if (mat.userData.angry === undefined) mat.userData.angry = '#' + mat.color.getHexString();
      mat.color.set(calm ? '#d6a35c' : mat.userData.angry);
    }
    if (o.name === 'eye') (mesh.material as THREE.MeshLambertMaterial).color.set(calm ? '#111827' : '#dc2626');
    if (o.name === 'smile') o.visible = calm;
  });
}

export function buildThorns(w: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const n = Math.max(2, Math.round(w / 0.25));
  for (let i = 0; i < n; i++) for (const z of [-0.3, 0, 0.3]) {
    const c = put(g, cone(0.1, h, 4), i % 2 ? '#166534' : '#3f6212', (i + 0.5) * (w / n), h / 2, z + (i % 2) * 0.1);
    c.rotation.z = (i % 3 - 1) * 0.2;
  }
  return g;
}

/** A hook: a rope hanging from above, a branch sticking out of a trunk, or a bell. Its grab point is at (0,0). */
export function buildHook(skin: 'branch' | 'rope' | 'bell', trunk: string, leaf: string): THREE.Group {
  const g = new THREE.Group();
  if (skin === 'rope') {
    const r = put(g, cyl(0.04, 0.04, 6, 5), '#a16207', 0, 3, 0); r.name = 'rope';
    put(g, new THREE.TorusGeometry(0.14, 0.035, 5, 12), '#92400e', 0, 0, 0);
    const top = put(g, ball(0.6, 8), leaf, 0, 6.2, 0); top.scale.set(2, 0.8, 1.2); top.userData.leaf = true;
  } else if (skin === 'branch') {
    put(g, cyl(0.25, 0.32, 9, 8), trunk, -1.6, -2.5, -0.6);
    const b = put(g, cyl(0.08, 0.12, 2, 6), trunk, -0.7, 0.12, -0.3); b.rotation.z = Math.PI / 2 - 0.15;
    put(g, ball(1.3, 8), leaf, -1.6, 2.2, -0.6).scale.set(1.4, 1, 1);
    put(g, ball(0.25, 6), leaf, 0.1, 0.25, -0.2);
  } else {
    put(g, cyl(0.03, 0.03, 4, 5), '#57534e', 0, 2.3, 0);
    const bell = put(g, cyl(0.16, 0.3, 0.4, 12), '#b45309', 0, 0.15, 0);
    bell.name = 'bell';
    put(g, ball(0.06, 6), '#78350f', 0, -0.1, 0);
  }
  return g;
}

/** The torana gate with its big bell, where every level ends. */
export function buildGate(): { group: THREE.Group; bell: THREE.Object3D } {
  const g = new THREE.Group();
  const stone = lambert('#d97706'), dark = lambert('#92400e');
  for (const x of [0, 1.2]) put(g, cyl(0.12, 0.16, 2.8, 10), stone, x, 1.4, -0.4);
  put(g, box(1.7, 0.18, 0.4), dark, 0.6, 2.85, -0.4);
  put(g, box(1.4, 0.14, 0.36), stone, 0.6, 2.6, -0.4);
  const marigold = [lambert('#f97316'), lambert('#facc15')];
  for (let i = 0; i <= 10; i++) { const a = i / 10; put(g, ball(0.06, 6), marigold[i % 2], a * 1.2, 2.45 - Math.sin(a * Math.PI) * 0.25, -0.2); }
  const bell = new THREE.Group(); bell.position.set(0.6, 2.5, -0.4); g.add(bell);
  put(bell, cyl(0.02, 0.02, 0.3, 4), '#57534e', 0, -0.15, 0);
  put(bell, cyl(0.12, 0.24, 0.32, 12), '#ca8a04', 0, -0.45, 0);
  return { group: g, bell };
}

export function buildFlag(): { group: THREE.Group; cloth: THREE.Mesh } {
  const g = new THREE.Group();
  put(g, cyl(0.04, 0.04, 2, 6), '#a8a29e', 0, 1, 0);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.4), new THREE.MeshLambertMaterial({ color: '#a855f7', side: THREE.DoubleSide }));
  cloth.position.set(0.32, 1.75, 0); g.add(cloth);
  return { group: g, cloth };
}

/** Jungle trees and hills behind the level. */
export function buildBackground(scene: THREE.Scene, span: number, seed: number, trunk: string, leaf: string, low: boolean) {
  let r = seed >>> 0;
  const rnd = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; };
  const trunkMat = lambert(trunk), leafMats = [lambert(leaf), lambert('#166534'), lambert('#65a30d')];
  for (const m of leafMats) m.userData.leaf = true;
  const step = low ? 5 : 3;
  for (let x = -10; x < span; x += step + rnd() * 2) {
    const z = -4 - rnd() * 8, h = 4 + rnd() * 5;
    put(scene, cyl(0.25, 0.4, h, 6), trunkMat, x, h / 2 - 1, z);
    const c = put(scene, ball(1.5 + rnd(), 8), leafMats[Math.floor(rnd() * 3)], x, h, z); c.scale.set(1.3, 1, 1);
    c.userData.leaf = true; c.userData.sway = 0.035; c.userData.phase = x * 0.37; c.userData.rz = 0;
    if (!low && rnd() < 0.5) { const v = put(scene, cyl(0.02, 0.02, h * 0.6, 4), '#365314', x + 0.6, h * 0.65, z + 0.5); v.rotation.z = 0.05; }
  }
  for (let x = -20; x < span + 20; x += 18) {
    const hill = put(scene, ball(10 + rnd() * 6, 10), '#4d7c0f', x, -6, -30); hill.scale.set(1.6, 0.9, 0.6);
  }
}

/** A five-pointed star shape (star fruit slices). */
function starShape(r: number, inner: number): THREE.Shape {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? inner : r;
    if (i === 0) sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  sh.closePath(); return sh;
}

/**
 * The fruit Veer collects in a kingdom (fruits.ts), about 0.4 units across,
 * centred on its middle. Made once per level and cloned (the clones share
 * shapes and colours). A little shine so it catches the eye.
 */
export function buildFruit(def: { id: string; color: string; accent: string; leaf: string }): THREE.Group {
  const g = new THREE.Group();
  const shiny = (c: string, glow = 0.12) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, metalness: 0, emissive: c, emissiveIntensity: glow });
  const leaf = (x: number, y: number, rz: number) => { const l = put(g, ball(0.07, 6), def.leaf, x, y, 0); l.scale.set(1.6, 0.45, 0.8); l.rotation.z = rz; return l; };
  const stem = (x: number, y: number) => put(g, cyl(0.012, 0.016, 0.08, 4), '#713f12', x, y, 0);
  switch (def.id) {
    case 'mango': {
      const m = put(g, ball(0.16, 12), shiny(def.color)); m.scale.set(1.25, 1, 0.9); m.rotation.z = -0.35;
      put(g, ball(0.1, 8), shiny(def.accent, 0.1), 0.06, 0.07, 0.05).scale.set(1.2, 1, 0.8); // the red-orange blush
      stem(-0.1, 0.15); leaf(-0.02, 0.19, 0.4); break;
    }
    case 'guava': {
      put(g, ball(0.16, 12), shiny(def.color));
      put(g, cyl(0.035, 0.05, 0.04, 6), '#3f6212', 0, -0.16, 0); // the little crown at the bottom
      stem(0, 0.16); leaf(0.07, 0.18, -0.3); break;
    }
    case 'pomegranate': {
      put(g, ball(0.17, 12), shiny(def.color, 0.15));
      for (let i = 0; i < 5; i++) { const c = put(g, cone(0.025, 0.08, 4), def.accent, Math.cos(i * 1.26) * 0.035, 0.19, Math.sin(i * 1.26) * 0.035); c.rotation.z = Math.cos(i * 1.26) * -0.5; }
      break;
    }
    case 'dates': {
      for (const [x, y, rz] of [[-0.07, 0, 0.3], [0.07, 0.01, -0.3], [0, 0.07, 0]] as const) { const d = put(g, ball(0.075, 8), shiny(def.color, 0.08), x, y, 0); d.scale.set(0.75, 1.35, 0.75); d.rotation.z = rz; }
      put(g, cyl(0.01, 0.01, 0.16, 4), '#ca8a04', 0, 0.17, 0); break;
    }
    case 'apricot': {
      const a = put(g, ball(0.15, 12), shiny(def.color)); a.scale.set(1, 0.95, 1);
      put(g, ball(0.08, 8), shiny(def.accent, 0.1), 0.07, 0.04, 0.07);
      const crease = put(g, new THREE.TorusGeometry(0.15, 0.008, 4, 16, Math.PI), def.accent); crease.rotation.y = Math.PI / 2;
      stem(0, 0.15); leaf(0.07, 0.17, -0.4); break;
    }
    case 'coconut': {
      put(g, ball(0.17, 10), shiny(def.color, 0.05));
      for (const [x, y] of [[-0.05, 0.05], [0.05, 0.05], [0, -0.03]] as const) put(g, ball(0.025, 6), def.accent, x, y, 0.16);
      break;
    }
    case 'banana': {
      for (const z of [0.05, -0.05]) {
        const b = put(g, new THREE.TorusGeometry(0.2, 0.045, 6, 12, Math.PI * 0.55), shiny(def.color), 0, -0.12, z); b.rotation.z = Math.PI * 0.22;
      }
      put(g, cyl(0.02, 0.025, 0.08, 5), def.accent, 0.03, 0.09, 0);
      break;
    }
    case 'orange': {
      put(g, ball(0.16, 12), shiny(def.color));
      put(g, ball(0.02, 5), '#3f6212', 0, 0.16, 0); leaf(0.06, 0.17, -0.3); break;
    }
    case 'starfruit': {
      const geo = new THREE.ExtrudeGeometry(starShape(0.18, 0.09), { depth: 0.22, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 1 });
      geo.translate(0, 0, -0.11);
      const s = put(g, geo, shiny(def.color, 0.18)); s.rotation.y = 0.5;
      stem(0, 0.2); break;
    }
    default: { // amla
      put(g, ball(0.15, 12), new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.3, emissive: def.accent, emissiveIntensity: 0.15, transparent: true, opacity: 0.95 }));
      for (let i = 0; i < 6; i++) { const r = put(g, new THREE.TorusGeometry(0.151, 0.004, 3, 16, Math.PI), def.accent); r.rotation.y = (i / 6) * Math.PI; }
      break;
    }
  }
  return g;
}

/**
 * A dark outline around a model (the "inverted hull" trick): each part gets a
 * slightly bigger copy, drawn from the inside in a dark colour. Cheap, and
 * makes a small hero easy to see against a busy background.
 */
export function addOutline(root: THREE.Object3D, color = '#1c1208', grow = 1.12) {
  const mat = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.name !== 'outline') meshes.push(m); });
  for (const m of meshes) {
    const o = new THREE.Mesh(m.geometry, mat); o.name = 'outline'; o.scale.setScalar(grow);
    m.add(o);
  }
}

/** A warning "!" over a creature about to charge. */
export function buildAlert(): THREE.Group {
  const g = new THREE.Group(); g.name = 'alert';
  const red = new THREE.MeshBasicMaterial({ color: '#ef4444' });
  put(g, box(0.07, 0.22, 0.07), red, 0, 0.16, 0);
  put(g, box(0.07, 0.07, 0.07), red, 0, 0, 0);
  return g;
}

/** A small smile next to a creature's eye (shown once it is calmed). */
export function addSmile(m: THREE.Object3D) {
  let eye: THREE.Object3D | null = null;
  m.traverse((o) => { if (o.name === 'eye' && (!eye || o.position.z > eye.position.z)) eye = o; });
  const e = eye as THREE.Object3D | null;
  if (!e || !e.parent) return;
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 4, 10, Math.PI), new THREE.MeshBasicMaterial({ color: '#1f2937' }));
  smile.name = 'smile'; smile.rotation.z = Math.PI; smile.visible = false;
  smile.position.set(e.position.x + 0.02, e.position.y - 0.1, e.position.z + 0.02);
  e.parent.add(smile);
}
