/**
 * Awaaz Uchhal — each world's background: buildings, trees, crops and far
 * hills, drawn as instanced shapes (one draw call per kind, cheap on phones).
 * Background only: nothing here can be touched or jumped on.
 */
import * as THREE from 'three';
import type { DecorKind, WorldTheme } from './theme';
import { lambert } from './models';

interface DecorSpec {
  /** buildings behind the track; `every` = metres of track per building */
  buildings: { shape: 'box' | 'round'; roof: 'pyramid' | 'cone' | 'flat' | 'dome'; every: number; hMin: number; hMax: number; roofColor: string; roofColors?: string[] } | null;
  trees: { kind: 'round' | 'pine' | 'palm' | 'none'; every: number };
  /** rows of crops between the track and the buildings */
  crops?: string;
  hills: { color: string; shape: 'soft' | 'peaks' | 'dunes' };
  /** a big thing far behind, every `every` metres */
  landmark?: { kind: 'wheel' | 'temple' | 'fort' | 'net' | 'turbine'; every: number };
  /** a strip of calm water just behind the track (backwaters) */
  backWater?: string;
  /** wide stone steps rising behind the track (ghats) */
  terraces?: string;
  /** rain or snow falling over the whole level */
  weather?: 'rain' | 'snow' | 'dust';
  /** trains passing behind, both ways: on rails, or a metro on a raised track */
  trains?: 'rail' | 'metro';
}

export const DECOR: Record<DecorKind, DecorSpec> = {
  village: {
    buildings: { shape: 'box', roof: 'pyramid', every: 4, hMin: 1.4, hMax: 2.8, roofColor: '#9a3412' },
    trees: { kind: 'round', every: 3 },
    hills: { color: '#86a35a', shape: 'soft' },
  },
  fields: {
    buildings: { shape: 'round', roof: 'cone', every: 14, hMin: 1.1, hMax: 1.5, roofColor: '#a16207' },
    trees: { kind: 'round', every: 7 },
    crops: '#65a30d',
    hills: { color: '#7aa65a', shape: 'soft' },
  },
  mela: {
    buildings: { shape: 'round', roof: 'cone', every: 5, hMin: 1.0, hMax: 1.6, roofColor: '#ffffff', roofColors: ['#ef4444', '#f59e0b', '#3b82f6', '#a855f7', '#ffffff'] },
    trees: { kind: 'round', every: 9 },
    hills: { color: '#c08457', shape: 'soft' },
    landmark: { kind: 'wheel', every: 70 },
  },
  railway: {
    buildings: { shape: 'box', roof: 'flat', every: 9, hMin: 2.2, hMax: 3.6, roofColor: '#78716c' },
    trees: { kind: 'round', every: 11 },
    hills: { color: '#a8a29e', shape: 'soft' },
    trains: 'rail',
  },
  ghat: {
    buildings: { shape: 'box', roof: 'dome', every: 5, hMin: 2.4, hMax: 4.2, roofColor: '#fde68a' },
    trees: { kind: 'round', every: 14 },
    terraces: '#d6b48c',
    hills: { color: '#d9a066', shape: 'soft' },
    landmark: { kind: 'temple', every: 45 },
  },
  city: {
    buildings: { shape: 'box', roof: 'flat', every: 3, hMin: 4, hMax: 11, roofColor: '#64748b' },
    trees: { kind: 'round', every: 16 },
    hills: { color: '#94a3b8', shape: 'soft' },
    weather: 'rain',
  },
  hills: {
    buildings: { shape: 'box', roof: 'pyramid', every: 16, hMin: 1.4, hMax: 2.2, roofColor: '#b91c1c' },
    trees: { kind: 'pine', every: 2.5 },
    hills: { color: '#64748b', shape: 'peaks' },
    weather: 'snow',
  },
  desert: {
    buildings: { shape: 'round', roof: 'cone', every: 22, hMin: 1.0, hMax: 1.4, roofColor: '#a16207' },
    trees: { kind: 'round', every: 25 },
    hills: { color: '#e9c27f', shape: 'dunes' },
    landmark: { kind: 'fort', every: 90 },
    weather: 'dust',
  },
  backwaters: {
    buildings: { shape: 'box', roof: 'pyramid', every: 12, hMin: 1.4, hMax: 2.0, roofColor: '#b45309' },
    trees: { kind: 'palm', every: 3 },
    backWater: '#0e7490',
    hills: { color: '#6aa45a', shape: 'soft' },
    landmark: { kind: 'net', every: 40 },
  },
  future: {
    buildings: { shape: 'box', roof: 'flat', every: 4, hMin: 5, hMax: 14, roofColor: '#1e3a8a' },
    trees: { kind: 'round', every: 5 },
    hills: { color: '#a5b4fc', shape: 'soft' },
    landmark: { kind: 'turbine', every: 35 },
    trains: 'metro',
  },
};

/** A tiny seeded random so the background is the same every time. */
function rng(seed: number) { let x = seed % 2147483647; if (x <= 0) x += 2147483646; return () => (x = (x * 16807) % 2147483647) / 2147483647; }

export interface DecorOpts {
  span: number; seed: number; low: boolean;
  track: <T extends { dispose(): void }>(x: T) => T;
  canvasTex: (w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) => THREE.CanvasTexture;
}

/** Builds the background; `update` (if any) moves its moving parts each frame. */
export function buildBackground(scene: THREE.Scene, th: WorldTheme, o: DecorOpts): { update?: (t: number) => void } {
  const spec = DECOR[th.decor] ?? DECOR.village;
  const rand = rng(o.seed);
  const { span, low, track } = o;
  const mtx = new THREE.Matrix4(), col = new THREE.Color(), q0 = new THREE.Quaternion();
  const sparse = low ? 1.5 : 1;

  // buildings
  const bs = spec.buildings;
  if (bs) {
    const n = Math.max(1, Math.floor(span / (bs.every * sparse)));
    const wall = track(bs.shape === 'round' ? new THREE.CylinderGeometry(0.5, 0.5, 1, 12) : new THREE.BoxGeometry(1, 1, 1));
    const roofGeo = track(bs.roof === 'dome' ? new THREE.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2) : bs.roof === 'cone' ? new THREE.ConeGeometry(0.62, 0.7, 12) : bs.roof === 'pyramid' ? new THREE.ConeGeometry(0.8, 0.6, 4) : new THREE.BoxGeometry(1.05, 0.12, 1.05));
    const hm = new THREE.InstancedMesh(wall, track(new THREE.MeshLambertMaterial({ color: '#ffffff' })), n);
    const rm = new THREE.InstancedMesh(roofGeo, track(lambert(bs.roofColors ? '#ffffff' : bs.roofColor)), n);
    for (let i = 0; i < n; i++) {
      const x = -10 + (i / n) * span + rand() * 2, z = -5 - rand() * 9, w = (bs.shape === 'round' ? 1.4 : 1.8) + rand() * 1.6, hgt = bs.hMin + rand() * (bs.hMax - bs.hMin);
      const d = bs.shape === 'round' ? w : 1.6;
      mtx.compose(new THREE.Vector3(x, hgt / 2 - 0.5, z), q0, new THREE.Vector3(w, hgt, d)); hm.setMatrixAt(i, mtx);
      hm.setColorAt(i, col.set(th.houseColors[Math.floor(rand() * th.houseColors.length)]));
      if (bs.roof === 'pyramid') mtx.compose(new THREE.Vector3(x, hgt - 0.2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 4, 0)), new THREE.Vector3(w * 0.95, 1, 1.4));
      else if (bs.roof === 'cone') mtx.compose(new THREE.Vector3(x, hgt - 0.15, z), q0, new THREE.Vector3(w, 1, w));
      else if (bs.roof === 'dome') mtx.compose(new THREE.Vector3(x, hgt - 0.5, z), q0, new THREE.Vector3(Math.min(w, 1.6) * 0.8, 0.9, 1.2));
      else mtx.compose(new THREE.Vector3(x, hgt - 0.5, z), q0, new THREE.Vector3(w, 1, d));
      rm.setMatrixAt(i, mtx);
      if (bs.roofColors) rm.setColorAt(i, col.set(bs.roofColors[Math.floor(rand() * bs.roofColors.length)]));
    }
    scene.add(hm, rm);
  }

  // trees
  if (spec.trees.kind === 'pine') {
    const n = Math.max(1, Math.floor(span / (spec.trees.every * sparse)));
    const trunk = new THREE.InstancedMesh(track(new THREE.CylinderGeometry(0.1, 0.14, 1, 6)), track(lambert('#57534e')), n);
    const lower = new THREE.InstancedMesh(track(new THREE.ConeGeometry(0.9, 1.6, 7)), track(lambert(th.treeColor)), n);
    const upper = new THREE.InstancedMesh(track(new THREE.ConeGeometry(0.6, 1.3, 7)), track(lambert(th.treeColor)), n);
    for (let i = 0; i < n; i++) {
      const x = -10 + (i / n) * span + rand() * 2, z = -3.5 - rand() * 16, s = 0.8 + rand() * 1.0;
      mtx.compose(new THREE.Vector3(x, 0 * s, z), q0, new THREE.Vector3(s, s, s)); trunk.setMatrixAt(i, mtx);
      mtx.compose(new THREE.Vector3(x, 1.1 * s, z), q0, new THREE.Vector3(s, s, s)); lower.setMatrixAt(i, mtx);
      mtx.compose(new THREE.Vector3(x, 2.0 * s, z), q0, new THREE.Vector3(s, s, s)); upper.setMatrixAt(i, mtx);
    }
    scene.add(trunk, lower, upper);
  }
  if (spec.trees.kind === 'palm') {
    // coconut palms: a leaning trunk with a crown of long leaves
    const n = Math.max(1, Math.floor(span / (spec.trees.every * sparse)));
    const trunk = new THREE.InstancedMesh(track(new THREE.CylinderGeometry(0.1, 0.16, 4, 6)), track(lambert('#78716c')), n);
    const leafGeo = track(new THREE.BoxGeometry(1.8, 0.04, 0.35));
    const leaves = new THREE.InstancedMesh(leafGeo, track(lambert(th.treeColor)), n * 6);
    const nuts = new THREE.InstancedMesh(track(new THREE.SphereGeometry(0.15, 6, 4)), track(lambert('#65a30d')), n);
    for (let i = 0; i < n; i++) {
      const x = -10 + (i / n) * span + rand() * 2, z = -6 - rand() * 12, s = 0.8 + rand() * 0.5, lean = (rand() - 0.5) * 0.4;
      mtx.compose(new THREE.Vector3(x, 1.5 * s, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, lean)), new THREE.Vector3(s, s, s)); trunk.setMatrixAt(i, mtx);
      const topX = x - Math.sin(lean) * 2 * s, topY = 3.5 * s;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        mtx.compose(new THREE.Vector3(topX + Math.cos(a) * 0.8 * s, topY - 0.2, z + Math.sin(a) * 0.8 * s), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a, -0.35)), new THREE.Vector3(s, s, s)); leaves.setMatrixAt(i * 6 + k, mtx);
      }
      mtx.compose(new THREE.Vector3(topX, topY - 0.25, z), q0, new THREE.Vector3(s, s, s)); nuts.setMatrixAt(i, mtx);
    }
    scene.add(trunk, leaves, nuts);
  }
  if (spec.trees.kind === 'round') {
    const n = Math.max(1, Math.floor(span / (spec.trees.every * sparse)));
    const trunk = new THREE.InstancedMesh(track(new THREE.CylinderGeometry(0.12, 0.16, 1.6, 6)), track(lambert('#78350f')), n);
    const crown = new THREE.InstancedMesh(track(new THREE.SphereGeometry(1, 10, 8)), track(lambert(th.treeColor)), n);
    for (let i = 0; i < n; i++) {
      const x = -10 + (i / n) * span + rand() * 2.5, z = -3.5 - rand() * 14, s = 0.8 + rand() * 0.9;
      mtx.compose(new THREE.Vector3(x, 0.3 * s, z), q0, new THREE.Vector3(s, s, s)); trunk.setMatrixAt(i, mtx);
      mtx.compose(new THREE.Vector3(x, 1.5 * s, z), q0, new THREE.Vector3(s * 1.1, s * 0.9, s * 1.1)); crown.setMatrixAt(i, mtx);
    }
    scene.add(trunk, crown);
  }

  // crop rows: short green tufts in lines, just behind the track
  if (spec.crops) {
    const rows = low ? 2 : 4, per = Math.floor(span / (low ? 1.6 : 0.9));
    const n = rows * per;
    const tuft = new THREE.InstancedMesh(track(new THREE.ConeGeometry(0.22, 0.55, 5)), track(new THREE.MeshLambertMaterial({ color: '#ffffff' })), n);
    let i = 0;
    for (let r = 0; r < rows; r++) for (let k = 0; k < per; k++) {
      const x = -10 + (k / per) * span + rand() * 0.3, z = -2.4 - r * 0.9, s = 0.8 + rand() * 0.5;
      mtx.compose(new THREE.Vector3(x, -0.25 + 0.27 * s, z), q0, new THREE.Vector3(s, s, s)); tuft.setMatrixAt(i, mtx);
      tuft.setColorAt(i, col.set(spec.crops).offsetHSL(0, 0, (rand() - 0.5) * 0.12)); i++;
    }
    scene.add(tuft);
  }

  // calm water just behind the track
  if (spec.backWater) {
    const w = new THREE.Mesh(track(new THREE.PlaneGeometry(span + 60, 4)), track(lambert(spec.backWater)));
    w.rotation.x = -Math.PI / 2; w.position.set(span / 2 - 10, -0.42, -3.6); scene.add(w);
  }

  // wide stone steps behind the track
  if (spec.terraces) {
    for (let k = 0; k < 4; k++) {
      const step = new THREE.Mesh(track(new THREE.BoxGeometry(span + 40, 0.5 + k * 0.5, 1.2)), track(lambert(new THREE.Color(spec.terraces).offsetHSL(0, 0, -k * 0.03).getStyle())));
      step.position.set(span / 2 - 10, -0.5 + (0.5 + k * 0.5) / 2, -2.6 - k * 1.2); scene.add(step);
    }
  }

  // landmarks far behind (wind turbine blades turn)
  const spinners: THREE.Object3D[] = [];
  if (spec.landmark) {
    for (let x = 12 + rand() * 20; x < span; x += spec.landmark.every * (low ? 1.5 : 1)) {
      const lm = spec.landmark.kind === 'temple' ? temple(track) : spec.landmark.kind === 'fort' ? fort(track) : spec.landmark.kind === 'net' ? fishingNet(track) : spec.landmark.kind === 'turbine' ? turbine(track) : giantWheel(track);
      lm.traverse((c) => { if (c.name === 'blades') spinners.push(c); });
      lm.position.set(x, -0.5, -17 - rand() * 4);
      scene.add(lm);
    }
  }

  // far hills
  const hillColor = spec.hills.color;
  const hills = new THREE.Mesh(track(new THREE.PlaneGeometry(span + 120, 18)), track(new THREE.MeshBasicMaterial({
    map: o.canvasTex(512, 64, (c) => {
      c.clearRect(0, 0, 512, 64); c.fillStyle = hillColor; c.beginPath(); c.moveTo(0, 64);
      if (spec.hills.shape === 'dunes') {
        // long smooth sand dunes
        for (let x = 0; x <= 512; x += 8) c.lineTo(x, 40 - Math.sin(x / 70) * 10 - Math.sin(x / 23 + 1) * 3);
        c.lineTo(512, 64); c.fill();
      } else if (spec.hills.shape === 'peaks') {
        // jagged mountains with snow on top
        const tops: [number, number][] = [];
        for (let x = 0; x <= 512; x += 32) { const y = 6 + ((x * 37) % 23); tops.push([x, y]); c.lineTo(x, y); c.lineTo(x + 16, y + 18); }
        c.lineTo(512, 64); c.fill();
        c.fillStyle = '#f8fafc';
        for (const [x, y] of tops) { c.beginPath(); c.moveTo(x - 6, y + 7); c.lineTo(x, y); c.lineTo(x + 6, y + 7); c.fill(); }
      } else {
        for (let x = 0; x <= 512; x += 8) c.lineTo(x, 30 - Math.sin(x / 40) * 12 - Math.sin(x / 13) * 4);
        c.lineTo(512, 64); c.fill();
      }
    }),
    transparent: true, fog: true,
  })));
  hills.position.set(span / 2 - 40, 3, -45); scene.add(hills);

  // rain or snow: two layers of streaks (or flakes) stacked on top of each other, sliding down and wrapping
  const movers: ((t: number) => void)[] = [];
  if (spec.weather) {
    const snow = spec.weather === 'snow', dust = spec.weather === 'dust';
    const H = 14, n = Math.floor(span * (low ? 1.5 : snow ? 2.5 : dust ? 1.5 : 4));
    const streak = track(snow ? new THREE.SphereGeometry(0.05, 4, 3) : dust ? new THREE.BoxGeometry(0.25, 0.02, 0.02) : new THREE.BoxGeometry(0.02, 0.55, 0.02));
    const mat = track(new THREE.MeshBasicMaterial({ color: snow ? '#ffffff' : dust ? '#f5deb3' : '#dbeafe', transparent: true, opacity: snow ? 0.9 : 0.55, fog: true }));
    const layers = [0, 1].map(() => {
      const m = new THREE.InstancedMesh(streak, mat, n);
      for (let i = 0; i < n; i++) { mtx.compose(new THREE.Vector3(-10 + rand() * span, rand() * H, 4 - rand() * 14), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.15)), new THREE.Vector3(1, 1, 1)); m.setMatrixAt(i, mtx); }
      scene.add(m); return m;
    });
    const fall = snow ? 1.6 : dust ? 0.4 : 16;
    movers.push((t) => {
      const y = -((t * fall) % H); layers[0].position.y = y; layers[1].position.y = y + H;
      if (snow) { const dx = Math.sin(t * 0.7) * 0.6; layers[0].position.x = dx; layers[1].position.x = -dx; }
      // dust blows sideways in gusts, back and forth so it never runs out
      if (dust) { const dx = Math.sin(t * 0.35) * 6; layers[0].position.x = dx; layers[1].position.x = dx * 0.7; }
    });
  }

  // trains rushing past on two tracks behind the platform
  if (spec.trains) {
    const metro = spec.trains === 'metro';
    const railY = metro ? 4.2 : -0.45;
    const rails = new THREE.Mesh(track(new THREE.BoxGeometry(span + 60, metro ? 0.6 : 0.08, 3.4)), track(lambert(metro ? '#cbd5e1' : '#57534e')));
    rails.position.set(span / 2 - 10, railY, -8.5); scene.add(rails);
    if (metro) {
      // pillars under the raised track
      const pillar = track(new THREE.BoxGeometry(0.8, railY + 0.5, 0.8)), pm = track(lambert('#e2e8f0'));
      for (let x = -10; x < span + 30; x += 14) { const p = new THREE.Mesh(pillar, pm); p.position.set(x, (railY - 0.5) / 2, -8.5); scene.add(p); }
    }
    const trains = metro ? [train(track, 6, '#f8fafc', '#0ea5e9'), train(track, 6, '#f8fafc', '#f97316')] : [train(track, 10, '#1d4ed8'), train(track, 8, '#7f1d1d')];
    const zs = [-7.7, -9.3];
    trains.forEach((tr, i) => { tr.position.set(0, railY + (metro ? 0.3 : 0.05), zs[i]); scene.add(tr); });
    const loop = span + 260, speeds = [24, -18];
    movers.push((t) => trains.forEach((tr, i) => {
      const d = ((t * Math.abs(speeds[i]) + i * loop * 0.45) % loop);
      tr.position.x = speeds[i] > 0 ? -130 + d : span + 130 - d;
    }));
  }
  if (spinners.length) movers.push((t) => spinners.forEach((b, i) => { b.rotation.z = t * 1.2 + i; }));
  return movers.length ? { update: (t) => movers.forEach((f) => f(t)) } : {};
}

/** A train: an engine and `coaches` coaches with a window stripe, about 13 m per coach. */
function train(track: DecorOpts['track'], coaches: number, color: string, stripeColor = '#fde68a'): THREE.Group {
  const g = new THREE.Group();
  const coachGeo = track(new THREE.BoxGeometry(12.4, 2.4, 1.4)), stripeGeo = track(new THREE.BoxGeometry(12.2, 0.45, 1.42));
  const body = track(lambert(color)), stripe = track(lambert(stripeColor));
  for (let i = 0; i < coaches; i++) {
    const c = new THREE.Mesh(coachGeo, body); c.position.set(-i * 13, 1.4, 0); g.add(c);
    const w = new THREE.Mesh(stripeGeo, stripe); w.position.set(-i * 13, 1.8, 0); g.add(w);
  }
  const eng = new THREE.Mesh(track(new THREE.BoxGeometry(10, 2.6, 1.5)), track(lambert(stripeColor === '#fde68a' ? '#b91c1c' : stripeColor))); eng.position.set(12, 1.5, 0); g.add(eng);
  return g;
}

/** A mela giant wheel: ring, spokes, coloured cabins and an A-frame. */
function giantWheel(track: DecorOpts['track']): THREE.Group {
  const g = new THREE.Group();
  const steel = track(lambert('#e5e7eb')), frame = track(lambert('#9ca3af'));
  const R = 4.2, hub = R + 0.8;
  const ring = new THREE.Mesh(track(new THREE.TorusGeometry(R, 0.12, 6, 40)), steel); ring.position.y = hub; g.add(ring);
  const spoke = track(new THREE.BoxGeometry(0.08, R * 2, 0.08));
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(spoke, steel); s.position.y = hub; s.rotation.z = (i / 6) * Math.PI; g.add(s); }
  const cabin = track(new THREE.BoxGeometry(0.6, 0.5, 0.6));
  const colors = ['#ef4444', '#f59e0b', '#3b82f6', '#22c55e', '#a855f7', '#ec4899'];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const c = new THREE.Mesh(cabin, track(lambert(colors[i % colors.length])));
    c.position.set(Math.cos(a) * R, hub + Math.sin(a) * R - 0.35, 0); g.add(c);
  }
  const leg = track(new THREE.BoxGeometry(0.18, hub / Math.cos(0.32) + 0.2, 0.18));
  for (const s of [-1, 1]) for (const z of [0.5, -0.5]) {
    const l = new THREE.Mesh(leg, frame); l.position.set(s * hub * Math.tan(0.32) / 2, hub / 2, z); l.rotation.z = s * 0.32; g.add(l);
  }
  return g;
}

/** A temple tower in the background (never something to jump on): base, curved shikhara, kalash and flag. */
function temple(track: DecorOpts['track']): THREE.Group {
  const g = new THREE.Group();
  const stone = track(lambert('#e8c9a0')), dark = track(lambert('#c99a6a'));
  const base = new THREE.Mesh(track(new THREE.BoxGeometry(4, 2.2, 4)), stone); base.position.y = 1.1; g.add(base);
  const tower = new THREE.Mesh(track(new THREE.CylinderGeometry(0.4, 1.8, 5.5, 8)), dark); tower.position.y = 4.95; g.add(tower);
  for (let i = 0; i < 4; i++) { const ring = new THREE.Mesh(track(new THREE.TorusGeometry(1.65 - i * 0.33, 0.12, 4, 8)), stone); ring.rotation.x = Math.PI / 2; ring.position.y = 3.0 + i * 1.3; g.add(ring); }
  const kalash = new THREE.Mesh(track(new THREE.SphereGeometry(0.35, 8, 6)), track(lambert('#f59e0b'))); kalash.position.y = 7.9; g.add(kalash);
  const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 4)), track(lambert('#78350f'))); pole.position.y = 8.7; g.add(pole);
  const flag = new THREE.Mesh(track(new THREE.PlaneGeometry(0.8, 0.45)), track(new THREE.MeshLambertMaterial({ color: '#f97316', side: THREE.DoubleSide }))); flag.position.set(0.42, 9.2, 0); g.add(flag);
  return g;
}

/** A Rajasthani hill fort far behind: walls with battlements and round towers. */
function fort(track: DecorOpts['track']): THREE.Group {
  const g = new THREE.Group();
  const stone = track(lambert('#d6a35c')), dark = track(lambert('#b9874a'));
  const hill = new THREE.Mesh(track(new THREE.SphereGeometry(9, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), track(lambert('#c9a066'))); hill.scale.set(1.4, 0.35, 0.6); g.add(hill);
  const wall = new THREE.Mesh(track(new THREE.BoxGeometry(16, 3.2, 2)), stone); wall.position.y = 4.4; g.add(wall);
  const merlon = track(new THREE.BoxGeometry(0.6, 0.6, 2.05));
  for (let x = -7.6; x <= 7.6; x += 1.2) { const m = new THREE.Mesh(merlon, stone); m.position.set(x, 6.3, 0); g.add(m); }
  for (const x of [-8, -2.5, 3, 8]) { const t = new THREE.Mesh(track(new THREE.CylinderGeometry(1.2, 1.4, 4.6, 10)), dark); t.position.set(x, 5.1, 0.4); g.add(t); }
  const palace = new THREE.Mesh(track(new THREE.BoxGeometry(5, 2.4, 1.6)), stone); palace.position.set(0.5, 7.2, -0.6); g.add(palace);
  for (const x of [-1, 2]) { const d = new THREE.Mesh(track(new THREE.SphereGeometry(0.7, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)), dark); d.position.set(x, 8.4, -0.6); g.add(d); }
  return g;
}

/** A Kerala shore fishing net (cheena vala): a frame of poles with a hanging net, standing at the water's edge far behind. */
function fishingNet(track: DecorOpts['track']): THREE.Group {
  const g = new THREE.Group();
  const wood = track(lambert('#78350f'));
  const pole = track(new THREE.CylinderGeometry(0.08, 0.1, 7, 5));
  for (const [rz, x] of [[0.5, -1.2], [-0.5, 1.2], [0.15, 0]] as [number, number][]) { const p = new THREE.Mesh(pole, wood); p.rotation.z = rz; p.position.set(x, 3.2, 0); g.add(p); }
  const net = new THREE.Mesh(track(new THREE.SphereGeometry(2.2, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), track(new THREE.MeshBasicMaterial({ color: '#57534e', wireframe: true, fog: true })));
  net.position.set(-3.6, 5.2, 0); g.add(net);
  const platform = new THREE.Mesh(track(new THREE.BoxGeometry(3, 0.25, 1.5)), wood); platform.position.set(1.5, 0.6, 0); g.add(platform);
  return g;
}

/** A wind turbine far behind; its blades (named 'blades') turn. */
function turbine(track: DecorOpts['track']): THREE.Group {
  const g = new THREE.Group();
  const white = track(lambert('#f8fafc'));
  const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.2, 0.4, 12, 8)), white); mast.position.y = 6; g.add(mast);
  const hub = new THREE.Group(); hub.position.set(0, 12, 0.5); hub.name = 'blades'; g.add(hub);
  hub.add(new THREE.Mesh(track(new THREE.SphereGeometry(0.4, 8, 6)), white));
  const blade = track(new THREE.BoxGeometry(0.1, 5, 0.5));
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(blade, white); const arm = new THREE.Group(); arm.rotation.z = (i / 3) * Math.PI * 2; b.position.y = 2.5; arm.add(b); hub.add(arm); }
  return g;
}
