/**
 * Skrim Rail live-map round 4 — the land beside the track, made up as you go:
 * fields, trees, palms, houses near stations, wires on their masts, and rivers
 * with bridges. It is drawn in pieces of CHUNK_M along the line. Each piece is
 * worked out from its own number, so a place looks the same every time.
 *
 * Apart from where the towns and the two big rivers are, none of this is the
 * real landscape, and the screen says so.
 */
import * as THREE from 'three';
import type { LonLat } from '../rail/geo';
import { seeded, type TrackPath } from './track';
import { SECOND_TRACK } from './stationPlan';

export const CHUNK_M = 400;
export const GROUND_Y = -1.95;
const STEP_M = 20;

export interface River { m: number; width: number; name: string | null }

/** Big rivers the demo line crosses, by rough place. */
const NAMED: Array<{ name: string; at: LonLat; width: number }> = [
  { name: 'Penna', at: [79.99, 14.49], width: 420 },
  { name: 'Krishna', at: [80.63, 16.49], width: 760 },
];

/** Named rivers near this line, and a small one here and there, clear of the stations. */
export function riversOn(track: TrackPath, points: LonLat[], stationM: number[]): River[] {
  const out: River[] = [];
  for (const r of NAMED) {
    const n = track.nearest(r.at[0], r.at[1], points);
    if (n.offM < 2500) out.push({ m: n.m, width: r.width, name: r.name });
  }
  const rnd = seeded(Math.round(track.lengthM));
  for (let m = 14_000; m < track.lengthM - 8000; m += 26_000 + rnd() * 30_000) out.push({ m, width: 60 + rnd() * 150, name: null });
  return out
    .filter((r) => stationM.every((s) => Math.abs(s - r.m) > r.width / 2 + 620))
    .filter((r, i, all) => all.findIndex((x) => Math.abs(x.m - r.m) < 3000) === i)
    .sort((a, b) => a.m - b.m);
}

export interface Station { m: number; half: number; big: boolean }

function sleeperTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#7B736A';
  g.fillRect(0, 0, 128, 128);
  const rnd = seeded('ballast');
  for (let i = 0; i < 900; i++) { g.fillStyle = ['#645D55', '#8F877C', '#A39A8D', '#55504A'][Math.floor(rnd() * 4)]; g.fillRect(rnd() * 128, rnd() * 128, 2.4, 2.4); }
  g.fillStyle = '#C9C4BA';
  for (let i = 0; i < 4; i++) g.fillRect(10, i * 32 + 9, 108, 13);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function houseTextures(): { face: THREE.CanvasTexture; glow: THREE.CanvasTexture } {
  const make = (night: boolean) => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = night ? '#000' : '#FFF';
    g.fillRect(0, 0, 128, 128);
    const rnd = seeded('house');
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
      const lit = rnd() > 0.35;
      g.fillStyle = night ? (lit ? '#FFD28A' : '#000') : '#4A5670';
      g.fillRect(14 + x * 38, 14 + y * 40, 22, 24);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { face: make(false), glow: make(true) };
}

export interface Scenery {
  /** Builds or drops pieces so the land is there round `m`. `all` builds every missing piece now (after a jump). */
  update(m: number, all: boolean): void;
  group: THREE.Group;
  setNight(n: number): void;
  dispose(): void;
}

export function createScenery(track: TrackPath, stations: Station[], rivers: River[], opts: { ahead: number; behind: number; detail: number; coastUntilM: number }): Scenery {
  const group = new THREE.Group();
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const quad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const crown = new THREE.IcosahedronGeometry(1, 1);
  const trunk = new THREE.CylinderGeometry(0.16, 0.24, 1, 6).translate(0, 0.5, 0);
  const roofShape = new THREE.ConeGeometry(0.76, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0);
  const palmTop = (() => {
    // seven drooping leaves
    const pos: number[] = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const at = (r: number, side: number, y: number) => [c * r - s * side, y, s * r + c * side];
      const [p, q, r, t] = [at(0, 0, 0), at(1.5, 0.42, 0.45), at(1.5, -0.42, 0.45), at(3, 0, -0.65)];
      pos.push(...p, ...q, ...r, ...q, ...t, ...r);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  })();
  const sleepers = sleeperTexture();
  const house = houseTextures();
  const M = {
    bed: new THREE.MeshStandardMaterial({ color: '#877C6E', roughness: 1, side: THREE.DoubleSide }),
    top: new THREE.MeshStandardMaterial({ map: sleepers, roughness: 1, side: THREE.DoubleSide }),
    rail: new THREE.MeshStandardMaterial({ color: '#A9B1C0', roughness: 0.35, side: THREE.DoubleSide }),
    steel: new THREE.MeshStandardMaterial({ color: '#8A93A6', roughness: 0.6 }),
    girder: new THREE.MeshStandardMaterial({ color: '#5B6CB8', roughness: 0.6 }),
    stone: new THREE.MeshStandardMaterial({ color: '#B8AFA2', roughness: 1 }),
    wire: new THREE.LineBasicMaterial({ color: '#4A5163' }),
    // Flat things on flat ground are drawn in order instead of by depth, so they never flicker.
    field: new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 1, depthWrite: false }),
    water: new THREE.MeshStandardMaterial({ color: '#3F87B8', roughness: 0.25, depthWrite: false }),
    sand: new THREE.MeshStandardMaterial({ color: '#DCC998', roughness: 1, depthWrite: false }),
    leaf: new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 1 }),
    palm: new THREE.MeshStandardMaterial({ color: '#4F9A45', roughness: 1, side: THREE.DoubleSide }),
    bark: new THREE.MeshStandardMaterial({ color: '#7D5F43', roughness: 1 }),
    wall: new THREE.MeshStandardMaterial({ map: house.face, emissiveMap: house.glow, emissive: '#FFFFFF', emissiveIntensity: 0, roughness: 1 }),
    tile: new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 1 }),
  };
  const FIELD = ['#7DA94E', '#94B85A', '#B9BE5E', '#D8C46A', '#6F9A48', '#A98F5B', '#88B36A', '#5F9150'];
  const CROWN = ['#3E7D3A', '#4F8F42', '#5D9B49', '#357047', '#6BA24B'];
  const WALL = ['#F2E3C9', '#E7C6A1', '#CFE1E8', '#F3D2D2', '#D9E8CF', '#EFE9DC', '#E3D3EE'];
  const TILE = ['#B5533C', '#8E4A33', '#A9683F', '#6E7F95', '#93887A'];
  const pieces = new Map<number, { group: THREE.Group; geos: THREE.BufferGeometry[] }>();

  const riverAt = (m: number, pad = 0) => rivers.find((r) => Math.abs(r.m - m) < r.width / 2 + pad) ?? null;
  const stationNear = (m: number, pad: number) => stations.find((s) => Math.abs(s.m - m) < s.half + pad) ?? null;
  const townness = (m: number) => stations.reduce((t, s) => Math.max(t, Math.exp(-(((m - s.m) / (s.big ? 1900 : 950)) ** 2)) * (s.big ? 1 : 0.55)), 0.035);

  /** A strip along the track through the given side/height points, with an optional running texture. */
  const strip = (m0: number, m1: number, o: { x: number; z: number }, shape: (m: number) => Array<[number, number]>, metresPerTile = 0): THREE.BufferGeometry => {
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const n = Math.max(1, Math.round((m1 - m0) / STEP_M));
    let w = 0;
    for (let i = 0; i <= n; i++) {
      const m = m0 + ((m1 - m0) * i) / n;
      const pts = shape(m);
      w = pts.length;
      const p = track.pos(m);
      const h = track.heading(m);
      const [c, s] = [Math.cos(h), Math.sin(h)];
      pts.forEach(([x, y], k) => { pos.push(p.x + c * x - o.x, y, p.z + s * x - o.z); uv.push(k / (w - 1), metresPerTile ? (m - m0) / metresPerTile : 0); });
      if (i) for (let k = 0; k + 1 < w; k++) { const a = (i - 1) * w + k; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };

  const Y = new THREE.Vector3(0, 1, 0);
  const build = (i: number) => {
    const m0 = i * CHUNK_M;
    const m1 = m0 + CHUNK_M;
    const mid = track.pos((m0 + m1) / 2);
    const g = new THREE.Group();
    g.position.set(mid.x, 0, mid.z);
    const geos: THREE.BufferGeometry[] = [];
    const keep = <T extends THREE.BufferGeometry>(x: T) => { geos.push(x); return x; };
    const rnd = seeded(i * 7919 + 13);
    const pick = (a: string[]) => a[Math.floor(rnd() * a.length)];

    // ---- the railway itself
    const [L, R] = [SECOND_TRACK, 0];
    const over = (m: number) => !!riverAt(m, 4);
    g.add(new THREE.Mesh(keep(strip(m0, m1, mid, (m) => (over(m)
      ? [[L - 2.6, -1.25], [L - 2.6, -0.3], [R + 2.6, -0.3], [R + 2.6, -1.25], [L - 2.6, -1.25]]
      : [[L - 5.2, GROUND_Y], [L - 2.4, -0.3], [R + 2.4, -0.3], [R + 5.2, GROUND_Y], [R + 5.2, GROUND_Y]]))), M.bed));
    for (const x of [L, R]) {
      g.add(new THREE.Mesh(keep(strip(m0, m1, mid, () => [[x - 1.45, -0.23], [x + 1.45, -0.23]], 2.6)), M.top));
      for (const r of [-0.84, 0.84]) g.add(new THREE.Mesh(keep(strip(m0, m1, mid, () => [[x + r - 0.05, -0.2], [x + r - 0.05, -0.01], [x + r + 0.05, -0.01], [x + r + 0.05, -0.2]])), M.rail));
    }
    const line: number[] = [];
    for (const x of [L, R]) for (let m = m0; m < m1; m += STEP_M) for (const q of [m, m + STEP_M]) { const p = track.beside(q, x); line.push(p.x - mid.x, 6.05, p.z - mid.z); }
    const wires = keep(new THREE.BufferGeometry());
    wires.setAttribute('position', new THREE.Float32BufferAttribute(line, 3));
    g.add(new THREE.LineSegments(wires, M.wire));

    // ---- copies of small shapes, collected and then drawn together
    const sets = new Map<string, { geo: THREE.BufferGeometry; mat: THREE.Material; at: THREE.Matrix4[]; tint: string[]; order: number }>();
    const add = (key: string, geo: THREE.BufferGeometry, mat: THREE.Material, m: number, side: number, y: number, size: [number, number, number], turn: number, tint = '', order = 0) => {
      const p = track.beside(m, side);
      let s = sets.get(key);
      if (!s) { s = { geo, mat, at: [], tint: [], order }; sets.set(key, s); }
      s.at.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x - mid.x, y, p.z - mid.z), new THREE.Quaternion().setFromAxisAngle(Y, turn - track.heading(m)), new THREE.Vector3(...size)));
      if (tint) s.tint.push(tint);
    };

    for (let m = m0 + 25; m < m1; m += 50) {
      if (stationNear(m, 12) || riverAt(m, 8)) continue; // the bridge carries the wires itself
      add('mast', unit, M.steel, m, 4.1, 2.6, [0.24, 9.2, 0.24], 0);
      add('mast', unit, M.steel, m, 2.05, 6.6, [4.2, 0.1, 0.1], 0);
      add('mast', unit, M.steel, m, L - 4.1, 2.6, [0.24, 9.2, 0.24], 0);
      add('mast', unit, M.steel, m, L - 2.05, 6.6, [4.2, 0.1, 0.1], 0);
    }

    // ---- fields in bands on both sides
    for (const way of [-1, 1]) {
      let side = 13;
      while (side < 620) {
        const deep = 34 + side * 0.22 + rnd() * 40;
        for (let m = m0; m < m1 - 5;) {
          const long = Math.min(m1 - m, 45 + rnd() * 90);
          const c = m + long / 2;
          if (!riverAt(c, long / 2 + 26) && !(stationNear(c, 60) && side < 120) && rnd() > townness(c) * 0.75) add('field', quad, M.field, c, way * (side + deep / 2), GROUND_Y + 0.02, [deep - 2.5, 1, long - 2.5], 0, pick(FIELD), 2);
          m += long;
        }
        side += deep;
      }
    }

    // ---- trees and palms
    const coast = m0 < opts.coastUntilM;
    const count = Math.round(54 * opts.detail);
    for (let k = 0; k < count; k++) {
      const m = m0 + rnd() * CHUNK_M;
      const side = (rnd() < 0.5 ? -1 : 1) * (15 + Math.pow(rnd(), 1.7) * 430);
      const size = 0.8 + rnd() * 0.8;
      const spin = rnd() * 6.28;
      const kind = rnd();
      const tint = pick(CROWN);
      if (riverAt(m, 30) || (stationNear(m, 30) && Math.abs(side) < 95)) continue;
      if (kind < (coast ? 0.5 : 0.18)) {
        const high = 7 + size * 3.6;
        add('trunk', trunk, M.bark, m, side, GROUND_Y, [0.9, high, 0.9], spin);
        add('palm', palmTop, M.palm, m, side, GROUND_Y + high, [size, size, size], spin);
      } else {
        add('trunk', trunk, M.bark, m, side, GROUND_Y, [1.3, 3 * size, 1.3], spin);
        add('crown', crown, M.leaf, m, side, GROUND_Y + 4.5 * size, [2.7 * size, 2.4 * size, 2.7 * size], spin, tint);
      }
    }

    // ---- houses: many near a station, a few on their own elsewhere
    const homes = Math.round(95 * opts.detail);
    for (let k = 0; k < homes; k++) {
      const m = m0 + rnd() * CHUNK_M;
      const side = (rnd() < 0.5 ? -1 : 1) * (30 + Math.pow(rnd(), 1.3) * 380);
      const t = townness(m);
      const [w, d] = [7 + rnd() * 6, 7 + rnd() * 7];
      const tall = 3.4 * (1 + Math.floor(rnd() * (1 + 3.2 * t * t)));
      const wall = pick(WALL);
      const tile = pick(TILE);
      const flat = rnd() < 0.35 + t * 0.4;
      const turn = Math.floor(rnd() * 4) * (Math.PI / 2) + (rnd() - 0.5) * 0.12;
      if (rnd() > t || riverAt(m, 40) || (stationNear(m, 25) && Math.abs(side) < 95)) continue;
      add('wall', unit, M.wall, m, side, GROUND_Y + tall / 2, [w, tall, d], turn, wall);
      if (flat) add('flat', unit, M.tile, m, side, GROUND_Y + tall + 0.2, [w + 0.6, 0.4, d + 0.6], turn, '#D8D2C6');
      else add('tile', roofShape, M.tile, m, side, GROUND_Y + tall, [w * 1.12, 2.2, d * 1.12], turn, tile);
    }

    // ---- a river, its sand and its bridge (each belongs to the piece its middle is in)
    for (const r of rivers) {
      if (r.m < m0 || r.m >= m1) continue;
      add('sand', quad, M.sand, r.m, 0, GROUND_Y + 0.03, [3600, 1, r.width + 46], 0, '', 3);
      add('water', quad, M.water, r.m, 0, GROUND_Y + 0.04, [3600, 1, r.width], 0, '', 4);
      const big = r.width > 260;
      const half = r.width / 2 + 6;
      const bay = 14;
      const n = Math.ceil((half * 2) / bay);
      const high = big ? 8.6 : 1.5;
      const [a, b] = [L - 3.1, R + 3.1];
      for (let k = 0; k <= n; k++) {
        const m = r.m - half + (k * half * 2) / n;
        if (k % 2 === 0) add('pier', unit, M.stone, m, (a + b) / 2, -1.7, [b - a + 1, 1.1, 2.2], 0);
        for (const x of [a, b]) add('girder', unit, M.girder, m, x, high / 2 - 0.4, [0.34, high, 0.34], 0);
        if (big) add('girder', unit, M.girder, m, (a + b) / 2, high - 0.4, [b - a, 0.3, 0.3], 0);
        if (k === n) continue;
        const span = (half * 2) / n;
        for (const x of [a, b]) {
          add('girder', unit, M.girder, m + span / 2, x, high - 0.4, [0.36, 0.36, span + 0.3], 0);
          add('girder', unit, M.girder, m + span / 2, x, 0.1, [0.3, 0.3, span + 0.3], 0);
        }
      }
      if (big) {
        // slanting bars, leaning one way and then the other
        const lean: THREE.Matrix4[] = [];
        for (let k = 0; k < n; k++) for (const x of [a, b]) {
          const span = (half * 2) / n;
          const m = r.m - half + (k + 0.5) * span;
          const p = track.beside(m, x);
          const q = new THREE.Quaternion().setFromAxisAngle(Y, -track.heading(m)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.atan2(high, span) * (k % 2 ? 1 : -1)));
          lean.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x - mid.x, high / 2 - 0.4, p.z - mid.z), q, new THREE.Vector3(0.22, 0.22, Math.hypot(high, span))));
        }
        sets.set('lean', { geo: unit, mat: M.girder, at: lean, tint: [], order: 0 });
      }
    }

    const tintOf = new THREE.Color();
    for (const s of sets.values()) {
      const o = new THREE.InstancedMesh(s.geo, s.mat, s.at.length);
      s.at.forEach((x, k) => { o.setMatrixAt(k, x); if (s.tint[k]) o.setColorAt(k, tintOf.set(s.tint[k])); });
      o.computeBoundingSphere();
      if (s.order) o.renderOrder = s.order - 8; // after the ground (-8), before everything solid
      g.add(o);
    }
    group.add(g);
    pieces.set(i, { group: g, geos });
  };

  const drop = (i: number) => {
    const p = pieces.get(i);
    if (!p) return;
    p.group.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); });
    p.geos.forEach((x) => x.dispose());
    group.remove(p.group);
    pieces.delete(i);
  };

  return {
    group,
    update(m, all) {
      const c = Math.floor(m / CHUNK_M);
      for (const i of [...pieces.keys()]) if (i < c - opts.behind - 1 || i > c + opts.ahead + 1) drop(i);
      // nearest first, ahead before behind; one a frame keeps the ride smooth
      for (let d = 0; d <= Math.max(opts.ahead, opts.behind); d++) {
        for (const i of d === 0 ? [c] : [c + d, c - d]) {
          if (i < c - opts.behind || i > c + opts.ahead || pieces.has(i)) continue;
          build(i);
          if (!all) return;
        }
      }
    },
    setNight(n) { M.wall.emissiveIntensity = 0.9 * n; },
    dispose() {
      for (const i of [...pieces.keys()]) drop(i);
      [unit, quad, crown, trunk, roofShape, palmTop].forEach((x) => x.dispose());
      Object.values(M).forEach((x) => x.dispose());
      sleepers.dispose();
      house.face.dispose();
      house.glow.dispose();
    },
  };
}
