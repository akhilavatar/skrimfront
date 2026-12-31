/**
 * Skrim Rail live-map round 3 — a 3D station built in code from its plan
 * (stationPlan.ts): platforms with their edges and roofs, a footbridge, name
 * boards in three scripts, lamps, benches, tea stalls, people, and a front
 * building in the station's own look. All shapes are our own; nothing is a
 * copy of the real building and nothing is downloaded.
 *
 * The station's middle is at 0,0,0; tracks run along z, our train's track is
 * at x = 0 and heads for -z. The top of the rails is y = 0.
 */
import * as THREE from 'three';
import type { StationPlan } from './stationPlan';
import { seeded } from './track';

export const PLATFORM_Y = 0.95;
const ROOF_Y = 5.4;
const BRIDGE_Y = 7.4;

export interface StationModel { group: THREE.Group; setNight(n: number): void; dispose(): void }

function boardTexture(plan: StationPlan): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 320;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0C0F26';
  g.fillRect(0, 0, 768, 320);
  g.strokeStyle = plan.accent;
  g.lineWidth = 14;
  g.strokeRect(12, 12, 744, 296);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#FFFFFF';
  const n = plan.boards.length;
  plan.boards.forEach((line, i) => {
    const main = i === n - 1;
    let size = main ? 82 : 66;
    const font = () => `${main ? 800 : 700} ${size}px "Noto Sans", "Noto Sans Telugu", "Noto Sans Devanagari", "Nirmala UI", system-ui, sans-serif`;
    g.font = font();
    while (g.measureText(line).width > 690 && size > 26) { size -= 4; g.font = font(); }
    g.fillStyle = main ? plan.accent : '#FFFFFF';
    g.fillText(line, 384, 160 + (i - (n - 1) / 2) * 92);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function createStation(plan: StationPlan): StationModel {
  const group = new THREE.Group();
  const rnd = seeded(`station-${plan.code}`);
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texes: THREE.Texture[] = [];
  const geo = <G extends THREE.BufferGeometry>(g: G) => { geos.push(g); return g; };
  const mat = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o }); mats.push(m); return m; };
  const cube = geo(new THREE.BoxGeometry(1, 1, 1));
  const box = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, to: THREE.Object3D = group) => {
    const o = new THREE.Mesh(cube, m); o.scale.set(w, h, d); o.position.set(x, y, z); to.add(o); return o;
  };
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = group) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); to.add(o); return o; };
  /** Many copies of one shape. */
  const many = (g: THREE.BufferGeometry, m: THREE.Material, at: THREE.Matrix4[], colours?: string[]) => {
    if (at.length === 0) return;
    const o = new THREE.InstancedMesh(g, m, at.length);
    at.forEach((x, i) => { o.setMatrixAt(i, x); if (colours) o.setColorAt(i, new THREE.Color(colours[i])); });
    o.computeBoundingSphere();
    group.add(o);
  };
  const M = (x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz));

  const wall = mat(plan.wall);
  const trim = mat('#FFFFFF', { roughness: 0.7 });
  const roof = mat(plan.roof, { side: THREE.DoubleSide, roughness: 0.6 });
  const paving = mat('#B9B4AA');
  const base = mat('#6F6A62');
  const edge = mat('#FFD43B');
  const steel = mat('#5B6478', { roughness: 0.6 });
  const wood = mat('#8A5A34');
  const glow = mat(plan.accent, { emissive: plan.accent, emissiveIntensity: 0.35 });
  const lampHead = mat('#FFF4D6', { emissive: '#FFE3A3', emissiveIntensity: 0.1 });
  const window3 = mat('#33476B', { emissive: '#FFD890', emissiveIntensity: 0, roughness: 0.2 });
  const L = plan.lengthM;

  // the yard the station stands on
  const left = Math.min(...plan.platforms.map((p) => p.from), ...plan.tracks) - 6;
  const right = plan.platforms[0].to + 46;
  box(mat('#8D867A'), right - left, 1.6, L + 60, (left + right) / 2, -1.12, 0);

  // extra tracks beside the two that every route has
  for (const t of plan.tracks.slice(2)) {
    box(base, 3.2, 0.12, L + 40, t, -0.26, 0);
    for (const r of [-0.84, 0.84]) box(steel, 0.09, 0.16, L + 40, t + r, -0.1, 0);
  }

  const people: THREE.Matrix4[] = [];
  const heads: THREE.Matrix4[] = [];
  const clothes: string[] = [];
  const skins: string[] = [];
  const pillars: THREE.Matrix4[] = [];
  const poles: THREE.Matrix4[] = [];
  const lamps: THREE.Matrix4[] = [];
  const seats: THREE.Matrix4[] = [];
  const CLOTH = ['#E4572E', '#F3A712', '#2E86AB', '#7B2CBF', '#06A77D', '#D7263D', '#F5F1E8', '#3D405B', '#EF6F9D', '#1B998B'];
  const SKIN = ['#8D5A3B', '#A9714B', '#6E4329', '#C08A5E'];
  const boardTex = boardTexture(plan);
  texes.push(boardTex);
  const board = new THREE.MeshStandardMaterial({ map: boardTex, emissiveMap: boardTex, emissive: '#FFFFFF', emissiveIntensity: 0.25, roughness: 0.6 });
  mats.push(board);
  const boardFace = geo(new THREE.PlaneGeometry(5.4, 2.25));

  plan.platforms.forEach((p, pi) => {
    const w = p.to - p.from;
    const x = (p.from + p.to) / 2;
    box(base, w, PLATFORM_Y + 0.3, L, x, (PLATFORM_Y - 0.3) / 2 - 0.02, 0);
    box(paving, w, 0.06, L, x, PLATFORM_Y, 0);
    for (const e of [p.from + 0.45, p.to - 0.45]) if (!(pi === 0 && e > x)) box(edge, 0.22, 0.02, L, e, PLATFORM_Y + 0.04, 0);
    // the roof covers the middle part
    const cover = L * 0.62;
    const bays = Math.floor(cover / 12);
    for (let i = 0; i <= bays; i++) pillars.push(M(x, PLATFORM_Y + (ROOF_Y - PLATFORM_Y) / 2, -cover / 2 + (cover / bays) * i, 0, 0.26, ROOF_Y - PLATFORM_Y, 0.26));
    group.add(platformRoof(plan, roof, glow, geo, w + 1.2, cover, x));
    // lamps where there's no roof
    for (let z = -L / 2 + 8; z < L / 2; z += 18) {
      if (Math.abs(z) < cover / 2 + 2) continue;
      poles.push(M(x, PLATFORM_Y + 2.4, z, 0, 0.12, 4.8, 0.12));
      lamps.push(M(x, PLATFORM_Y + 4.85, z, 0, 1.5, 0.14, 0.36));
    }
    for (let z = -cover / 2 + 7; z < cover / 2; z += 22) {
      lamps.push(M(x, ROOF_Y - 0.45, z, 0, 0.3, 0.1, 2.2));
      seats.push(M(x, PLATFORM_Y + 0.45, z + 5, 0, 0.55, 0.1, 2), M(x, PLATFORM_Y + 0.22, z + 5, 0, 0.4, 0.4, 0.12));
    }
    // name boards near both ends, readable from a train going either way
    for (const z of [-L / 2 + 16, L / 2 - 16, 0]) {
      const at = z === 0 ? PLATFORM_Y + 3.1 : PLATFORM_Y + 2.35;
      const turn = z === 0 ? Math.PI / 2 : 0;
      const b = new THREE.Group();
      b.position.set(x, at, z);
      b.rotation.y = turn;
      mesh(boardFace, board, 0, 0, 0.07, b);
      mesh(boardFace, board, 0, 0, -0.07, b).rotation.y = Math.PI;
      box(steel, 5.5, 2.35, 0.1, 0, 0, 0, b);
      if (z !== 0) for (const px of [-2.3, 2.3]) box(steel, 0.14, 2.4, 0.14, px, -1.6, 0, b);
      group.add(b);
    }
    // people waiting, a step back from the edge
    const crowd = Math.round((plan.look === 'plain' ? 14 : 30) * (0.7 + rnd() * 0.6));
    for (let i = 0; i < crowd; i++) {
      const px = p.from + 1.2 + rnd() * (w - 2.4);
      const pz = (rnd() - 0.5) * cover * 1.05;
      const tall = 0.88 + rnd() * 0.2;
      people.push(M(px, PLATFORM_Y + 0.68 * tall, pz, rnd() * 6, tall, tall, tall));
      heads.push(M(px, PLATFORM_Y + 1.5 * tall, pz, 0, tall, tall, tall));
      clothes.push(CLOTH[Math.floor(rnd() * CLOTH.length)]);
      skins.push(SKIN[Math.floor(rnd() * SKIN.length)]);
    }
    // tea stalls
    for (const z of pi === 0 ? [-cover * 0.3, cover * 0.22] : [cover * 0.12]) {
      const sx = x + (pi === 0 ? w / 2 - 1.3 : 0);
      box(wood, 1.5, 1.05, 2.8, sx, PLATFORM_Y + 0.55, z);
      box(glow, 1.9, 0.16, 3.3, sx, PLATFORM_Y + 2.6, z);
      for (const dz of [-1.4, 1.4]) box(steel, 0.08, 2.6, 0.08, sx - 0.6, PLATFORM_Y + 1.3, z + dz);
    }
  });

  const plainMat = mat('#FFFFFF');
  many(cube, steel, [...pillars, ...poles]);
  many(cube, lampHead, lamps);
  many(cube, wood, seats);
  many(geo(new THREE.CapsuleGeometry(0.22, 0.85, 3, 8)), plainMat, people, clothes);
  many(geo(new THREE.SphereGeometry(0.15, 8, 6)), plainMat, heads, skins);

  // the footbridge over all the platforms
  if (plan.footbridge) {
    const z = -L * 0.38;
    const from = plan.platforms[plan.platforms.length - 1].from + 1.5;
    const to = plan.platforms[0].to - 1.2;
    const len = to - from;
    const x = (from + to) / 2;
    box(steel, len, 0.25, 3, x, BRIDGE_Y, z);
    box(roof, len + 0.8, 0.14, 3.6, x, BRIDGE_Y + 2.7, z);
    for (const s of [-1.45, 1.45]) { box(glow, len, 0.1, 0.08, x, BRIDGE_Y + 1.1, z + s); box(steel, len, 0.08, 0.06, x, BRIDGE_Y + 0.6, z + s); }
    for (const p of plan.platforms) {
      const px = (p.from + p.to) / 2;
      for (const s of [-1.3, 1.3]) box(steel, 0.24, BRIDGE_Y + 2.6 - PLATFORM_Y, 0.24, px, (BRIDGE_Y + 2.6 + PLATFORM_Y) / 2, z + s);
      const run = 11;
      const rise = BRIDGE_Y - PLATFORM_Y;
      const stair = box(steel, 1.9, 0.22, Math.hypot(run, rise), px, (BRIDGE_Y + PLATFORM_Y) / 2, z + 1.5 + run / 2);
      stair.rotation.x = Math.atan2(rise, run);
    }
  }

  group.add(frontBuilding(plan, { wall, trim, roof, glow, window3, steel, base, leaves: mat('#3E8E4A') }, geo, plan.platforms[0].to + 1, L, boardFace, board));

  return {
    group,
    setNight(n) {
      lampHead.emissiveIntensity = 0.1 + 2.4 * n;
      glow.emissiveIntensity = 0.35 + 1.1 * n;
      window3.emissiveIntensity = 1.1 * n;
      board.emissiveIntensity = 0.25 + 0.55 * n;
    },
    dispose() {
      group.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); });
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texes.forEach((t) => t.dispose());
    },
  };
}

type Keep = <G extends THREE.BufferGeometry>(g: G) => G;

/** The roof over a platform, shaped by the station's look: a cross-section run along the platform. */
function platformRoof(plan: StationPlan, roof: THREE.Material, glow: THREE.Material, geo: Keep, width: number, length: number, x: number): THREE.Group {
  const g = new THREE.Group();
  const half = width / 2;
  const top: Record<StationPlan['look'], (u: number, v: number) => number> = {
    plain: (u) => 0.9 - Math.abs(u) * 0.9, // a simple gable
    leaf: (u) => 1.5 * u * u - 0.1, // two leaves lifting at the edges
    river: (u, v) => 0.7 + Math.sin(v * length * 0.11 + u * 1.2) * 0.55, // waves
    gate: (u) => (Math.abs(u) > 0.55 ? 0 : 0.8), // stepped stone
    clock: (u) => 1.5 * Math.sqrt(Math.max(0, 1 - u * u)), // a round shed roof
    pearl: (u, v) => 1.25 * Math.sqrt(Math.max(0, 1 - u * u)) * (0.45 + 0.55 * Math.abs(Math.sin((v * length * Math.PI) / 16))), // a row of shells
  };
  const nu = 14;
  const nv = Math.max(8, Math.round(length / 2.5));
  const s = geo(new THREE.PlaneGeometry(1, 1, nu, nv));
  const p = s.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2;
    const v = p.getY(i);
    p.setXYZ(i, u * half, ROOF_Y + top[plan.look](u, v), v * length);
  }
  s.computeVertexNormals();
  g.add(new THREE.Mesh(s, roof));
  const strip = geo(new THREE.BoxGeometry(0.1, 0.14, length));
  if (plan.look !== 'river') for (const u of [-1, 1]) { const m = new THREE.Mesh(strip, glow); m.position.set(u * half, ROOF_Y + top[plan.look](u, 0), 0); g.add(m); }
  g.position.x = x;
  return g;
}

interface Mats { wall: THREE.Material; trim: THREE.Material; roof: THREE.Material; glow: THREE.Material; window3: THREE.Material; steel: THREE.Material; base: THREE.Material; leaves: THREE.Material }

/** The building people come in through, on the platform 1 side. */
function frontBuilding(plan: StationPlan, m: Mats, geo: Keep, x0: number, L: number, boardFace: THREE.BufferGeometry, board: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const big = plan.look !== 'plain';
  const len = big ? 92 : 40;
  const deep = big ? 15 : 9;
  const high = big ? 9 : 5.6;
  const cx = x0 + deep / 2;
  const cube = geo(new THREE.BoxGeometry(1, 1, 1));
  const box = (mt: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => { const o = new THREE.Mesh(cube, mt); o.scale.set(w, h, d); o.position.set(x, y, z); g.add(o); return o; };
  const add = (ge: THREE.BufferGeometry, mt: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(ge, mt); o.position.set(x, y, z); g.add(o); return o; };
  const by = -0.3;

  box(m.wall, deep, high, len, cx, by + high / 2, 0);
  box(m.trim, deep + 0.5, 0.35, len + 0.5, cx, by + high, 0);
  // windows and doors on both long sides, as one set of copies
  const rows = big ? 2 : 1;
  const win: THREE.Matrix4[] = [];
  for (let z = -len / 2 + 4; z <= len / 2 - 4; z += 4.6) {
    for (let r = 0; r < rows; r++) for (const x of [x0 - 0.02, x0 + deep + 0.02]) win.push(new THREE.Matrix4().compose(new THREE.Vector3(x, by + 2.4 + r * 4, z), new THREE.Quaternion(), new THREE.Vector3(0.12, 2.1, 2.2)));
  }
  const windows = new THREE.InstancedMesh(cube, m.window3, win.length);
  win.forEach((w, i) => windows.setMatrixAt(i, w));
  g.add(windows);
  // the name over the platform and over the road
  for (const [x, ry] of [[x0 - 0.35, -Math.PI / 2], [x0 + deep + 0.4, Math.PI / 2]] as Array<[number, number]>) {
    // the clock tower stands in the middle, so its board hangs beside it
    const b = add(boardFace, board, x, by + high + (big ? 1.4 : 0.9), plan.look === 'clock' ? 13 : 0);
    b.rotation.y = ry;
    b.scale.setScalar(big ? 1.7 : 1.05);
  }
  const front = x0 + deep;

  if (plan.look === 'plain') {
    const gable = geo(new THREE.CylinderGeometry(0.01, deep * 0.75, 3, 4, 1));
    const r = add(gable, m.roof, cx, by + high + 1.5, 0);
    r.rotation.y = Math.PI / 4;
    r.scale.set(1, 1, 1);
    for (const z of [-len / 2 + 3, len / 2 - 3]) box(m.glow, deep + 1.4, 0.3, 5, cx, by + high + 0.35, z);
  }
  if (plan.look === 'leaf') {
    // big leaves fanned over the door, like a young paddy plant
    const leaf = geo(new THREE.SphereGeometry(1, 18, 10));
    for (let i = -3; i <= 3; i++) {
      const o = add(leaf, i % 2 ? m.glow : m.roof, front - 1, by + high + 3.6 - Math.abs(i) * 0.5, i * 2.6);
      o.scale.set(0.5, 6.4 - Math.abs(i) * 0.7, 1.5);
      o.rotation.x = i * 0.24;
    }
    for (const z of [-len / 2 + 8, len / 2 - 8]) { const o = add(leaf, m.roof, cx, by + high, z); o.scale.set(deep * 0.55, 3.2, 9); }
  }
  if (plan.look === 'river') {
    // a long row of arches with water-coloured waves above
    const arch = geo(new THREE.TorusGeometry(3.2, 0.42, 8, 22, Math.PI));
    for (let z = -len / 2 + 6; z <= len / 2 - 6; z += 8) { const o = add(arch, m.trim, front + 0.3, by + 2.2, z); o.rotation.y = Math.PI / 2; box(m.trim, 0.7, 2.4, 0.8, front + 0.3, by + 1.1, z - 3.2); }
    for (let i = 0; i < 3; i++) {
      const wave = geo(new THREE.PlaneGeometry(1.6, len, 1, 70));
      const p = wave.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < p.count; k++) { const z = p.getY(k); p.setXYZ(k, p.getX(k) + i * 1.9, Math.sin(z * 0.2 + i * 1.3) * 1.1, z); }
      wave.computeVertexNormals();
      add(wave, i === 1 ? m.glow : m.roof, cx - 1.9, by + high + 2.2 + i * 0.9, 0);
    }
  }
  if (plan.look === 'gate') {
    // a free-standing stone gateway: two pairs of pillars with stepped beams
    for (const z of [-7, 7]) for (const dz of [-1, 1]) { box(m.wall, 1.5, 12, 1.1, front + 6, by + 6, z + dz); box(m.roof, 2, 0.7, 1.7, front + 6, by + 12, z + dz); }
    [[22, 12.8, 1], [19, 14.4, 0.8], [13, 15.8, 0.7]].forEach(([w, y, h], i) => box(i === 1 ? m.glow : m.wall, 1.7 - i * 0.3, h, w, front + 6, by + y, 0));
    const tip = geo(new THREE.ConeGeometry(0.7, 2, 8));
    for (const z of [-5, 0, 5]) add(tip, m.roof, front + 6, by + 17, z);
    for (let i = 0; i < 3; i++) box(m.roof, deep - i * 3.5, 1.3, 30 - i * 8, cx, by + high + 0.7 + i * 1.3, 0);
  }
  if (plan.look === 'clock') {
    box(m.wall, 7, 23, 7, front - 1, by + 11.5, 0);
    box(m.trim, 7.8, 0.6, 7.8, front - 1, by + 16.6, 0);
    const face = geo(new THREE.CylinderGeometry(2.3, 2.3, 0.3, 32).rotateZ(Math.PI / 2));
    for (const [x, z, ry] of [[front + 2.55, 0, 0], [front - 4.55, 0, 0], [front - 1, 3.55, Math.PI / 2], [front - 1, -3.55, Math.PI / 2]]) {
      const f = add(face, m.glow, x, by + 19.8, z);
      f.rotation.y = ry;
    }
    const cap = add(geo(new THREE.ConeGeometry(5.8, 6.5, 4)), m.roof, front - 1, by + 26.2, 0);
    cap.rotation.y = Math.PI / 4;
    for (const z of [-len / 2 + 9, len / 2 - 9]) { const c = add(geo(new THREE.ConeGeometry(9.5, 5, 4)), m.roof, cx, by + high + 2.5, z); c.rotation.y = Math.PI / 4; }
  }
  if (plan.look === 'pearl') {
    const dome = geo(new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.62));
    const d = add(dome, m.trim, cx, by + high + 3.1, 0);
    d.scale.set(6.4, 7.4, 6.4);
    const ring = add(geo(new THREE.CylinderGeometry(6.2, 6.6, 1.6, 28)), m.roof, cx, by + high + 0.9, 0);
    ring.scale.set(1, 1, 1);
    add(geo(new THREE.SphereGeometry(0.75, 14, 10)), m.glow, cx, by + high + 11, 0);
    const shaft = geo(new THREE.CylinderGeometry(1, 1.35, 17, 14));
    const cap = geo(new THREE.SphereGeometry(1.5, 16, 10));
    for (const z of [-15, 15]) for (const x of [x0 + 2.4, front - 2.4]) {
      add(shaft, m.wall, x, by + 8.5 + 2, z);
      box(m.roof, 3.4, 0.5, 3.4, x, by + 14.5, z);
      const c = add(cap, m.glow, x, by + 20, z);
      c.scale.y = 1.35;
    }
    for (let z = -len / 2 + 6; z <= len / 2 - 6; z += 9) { const o = add(dome, m.trim, cx, by + high, z); if (Math.abs(z) > 17) o.scale.set(2, 2.2, 2); else o.visible = false; }
  }
  // the road side: a few round trees in pots along the forecourt
  const crown = geo(new THREE.IcosahedronGeometry(1.7, 1));
  const green = new THREE.InstancedMesh(crown, m.leaves, 10);
  const pots = new THREE.InstancedMesh(cube, m.trim, 10);
  for (let i = 0; i < 10; i++) {
    const z = (i - 4.5) * (Math.min(len + 20, L * 0.6) / 10);
    green.setMatrixAt(i, new THREE.Matrix4().makeTranslation(front + 21, by + 3.2, z));
    pots.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(front + 21, by + 0.9, z), new THREE.Quaternion(), new THREE.Vector3(1.1, 1.8, 1.1)));
  }
  g.add(green, pots);
  // the road side: a forecourt with a lit edge
  box(m.base, 22, 0.1, Math.min(len + 20, L * 0.6), front + 13, by + 0.02, 0);
  box(m.glow, 0.3, 0.12, Math.min(len + 20, L * 0.6), front + 2.6, by + 0.08, 0);
  return g;
}
