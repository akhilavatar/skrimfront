/**
 * Gully Cricket round 7: each lane looks like its place. The set dressing
 * for the 3D picture: what makes the housing society look like a society,
 * the chawl like a chawl, and so on, plus what every Indian lane has
 * (wires overhead, black water tanks on the roofs, posters on the walls)
 * and the light for its time of day. It only DRAWS: nothing here touches
 * the ball (the lane objects that do are in sim.ts and drawn in render3d).
 *
 * Everything sits outside the lane or flat against its walls, or high
 * overhead, so the batter's view of the ball stays clear.
 */
import * as THREE from 'three';
import type { Gully } from './theme';
import { hash, rng } from './rng';

export interface SetCtx {
  scene: THREE.Scene;
  gully: number;
  th: Gully;
  /** lane half-width, lane length, side house height, end house height */
  half: number; end: number; SH: number; EH: number;
  low: boolean;
  /** light mode: no rain */
  light: boolean;
  seed: number;
  /** a person standing in the set (render3d makes them with people.ts); returns their root */
  person: (name: string, x: number, y: number, h: number, turn: number) => THREE.Object3D;
  /** round 9: the High picture (real materials, and glowing things brighter than white for the bloom) */
  hq?: boolean;
}
/** Things in the set that move, called every frame. */
export interface SetLife {
  tick(t: number): void;
  /** where the street lamps' heads are (lane points), for the light cones of the High picture */
  lamps: { x: number; y: number; h: number }[];
  /** the beach's sea, which the High picture turns into a mirror */
  sea?: THREE.Mesh;
}

/** Lane point (x across, y along, h up) to world point. */
const P = (x: number, y: number, h = 0) => new THREE.Vector3(x, h, -y);

export function buildSet(c: SetCtx): SetLife {
  const { scene, gully, th, half, end, SH, EH, low } = c;
  const r = rng(hash(`set-${gully}-${c.seed}`));
  // glowing things are this much brighter in the High picture, so the bloom catches them
  const G = c.hq ? 2.6 : 1;
  const glowCol = (col: string) => new THREE.Color(col).multiplyScalar(G);
  const lamps: SetLife['lamps'] = [];
  let sea: THREE.Mesh | undefined;
  const mats = new Map<string, THREE.Material>();
  const mat = (col: string, glow = 0) => {
    const k = `${col}-${glow}`;
    let m = mats.get(k);
    if (!m) {
      const look = { color: col, ...(glow ? { emissive: col, emissiveIntensity: glow } : {}) };
      m = c.hq ? new THREE.MeshStandardMaterial({ ...look, roughness: 0.85, metalness: 0 }) : new THREE.MeshLambertMaterial(look);
      mats.set(k, m);
    }
    return m;
  };
  const add = <T extends THREE.Object3D>(o: T, x: number, y: number, h: number): T => { o.position.copy(P(x, y, h)); scene.add(o); return o; };
  const box = (w: number, hh: number, d: number, col: string, x: number, y: number, h: number, glow = 0) =>
    add(new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), mat(col, glow)), x, y, h + hh / 2);
  const cyl = (rt: number, rb: number, hh: number, col: string, x: number, y: number, h: number, seg = 10) =>
    add(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, hh, seg), mat(col)), x, y, h + hh / 2);
  const ticks: Array<(t: number) => void> = [];
  const wallFace = (side: number) => side * (half - 0.01);
  const faceY = (side: number) => (side === -1 ? Math.PI / 2 : -Math.PI / 2);

  // ---------------------------------------------------------------- every lane

  // wires overhead: a few sagging cables from roof to roof, and a pole at the end
  if (gully !== 4 && gully !== 5) {
    const wireMat = mat('#1f2937');
    for (const y of [4.5, 11, 17.5].filter((y) => y < end - 2)) {
      for (const dh of [0, 0.25, 0.5]) {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= 8; i++) {
          const u = i / 8, x = -half - 0.2 + u * (2 * half + 0.4);
          pts.push(P(x, y + dh * 0.6, SH + 0.5 + dh - Math.sin(u * Math.PI) * 0.55));
        }
        const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.012, 4, false), wireMat);
        scene.add(tube);
      }
    }
  }
  // black water tanks on the side roofs (not in the village or on the terrace, which have their own)
  if (gully !== 3 && gully !== 4 && gully !== 5) {
    for (const side of [-1, 1]) for (let y = 2 + (side === 1 ? 3 : 0); y < end - 1; y += 9) {
      cyl(0.45, 0.45, 0.8, '#111827', side * (half + 1.3), y, SH + 0.14, low ? 8 : 12);
      cyl(0.47, 0.47, 0.06, '#1f2937', side * (half + 1.3), y, SH + 0.94, low ? 8 : 12);
    }
  }
  // posters and painted ads on the walls (colour blocks, no words)
  const posterCols = ['#dc2626', '#2563eb', '#f59e0b', '#16a34a', '#db2777', '#7c3aed'];
  if (gully !== 4) {
    for (let i = 0; i < (low ? 3 : 6); i++) {
      const side = i % 2 ? 1 : -1, y = 3 + ((i * 5.3 + r() * 3) % Math.max(6, end - 6));
      const w = 0.6 + r() * 0.5, hh = 0.8 + r() * 0.4;
      const p = add(new THREE.Mesh(new THREE.PlaneGeometry(w, hh), mat(posterCols[i % posterCols.length])), wallFace(side) * 1.0005, y, 0.6 + hh / 2);
      p.rotation.y = faceY(side);
      const band = add(new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, hh * 0.22), mat('#f8fafc')), wallFace(side) * 1.0007, y, 0.6 + hh * 0.72);
      band.rotation.y = faceY(side);
    }
  }
  // street lamps for the evening and night lanes
  if (th.night >= 0.25) {
    for (const [side, y] of [[-1, 6], [1, 15], [-1, 22]] as const) {
      if (y > end - 1) continue;
      cyl(0.04, 0.05, 3.2, '#374151', side * (half - 0.15), y, 0, 6);
      box(0.5, 0.05, 0.08, '#374151', side * (half - 0.4), y, 3.15);
      box(0.2, 0.08, 0.2, '#fef3c7', side * (half - 0.6), y, 3.05, 1.2 * G);
      lamps.push({ x: side * (half - 0.6), y, h: 3.05 });
      if (!low) { const l = new THREE.PointLight('#fde68a', 0.9, 9); l.position.copy(P(side * (half - 0.6), y, 2.9)); scene.add(l); }
    }
  }

  // ---------------------------------------------------------------- each lane's own

  if (gully === 1) {
    // the housing society: the gate painted on the end wall, a watchman on his chair, parked scooters by the wall
    box(0.35, 2.4, 0.35, '#e7e5e4', -1.5, end - 0.2, 0);
    box(0.35, 2.4, 0.35, '#e7e5e4', 1.5, end - 0.2, 0);
    box(3.4, 0.4, 0.35, th.accent, 0, end - 0.2, 2.4);
    const bars = add(new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.9), new THREE.MeshLambertMaterial({ color: '#334155' })), 0, end - 0.03, 0.95);
    bars.rotation.y = 0;
    box(0.5, 0.45, 0.45, '#78350f', 2.4, end - 0.6, 0);
    c.person('Bahadur', 2.4, end - 0.6, 0.15, Math.PI);
    for (const y of [end - 4, end - 2.6]) {
      box(0.45, 0.5, 1.3, ['#2563eb', '#16a34a'][Math.round(y) % 2], -half + 0.35, y, 0.2);
      box(0.38, 0.1, 0.5, '#111827', -half + 0.35, y + 0.2, 0.72);
    }
  } else if (gully === 2) {
    // the chawl: a balcony with railings along each floor, buckets and washing
    for (const side of [-1, 1]) {
      const fh = SH * 0.52;
      box(0.45, 0.08, end + 3, '#a8a29e', side * (half - 0.22), end / 2 - 1.5, fh);
      for (let y = -1; y < end; y += 0.6) cyl(0.015, 0.015, 0.7, '#374151', side * (half - 0.44), y, fh + 0.08, 4);
      box(0.03, 0.04, end + 3, '#374151', side * (half - 0.44), end / 2 - 1.5, fh + 0.78);
      for (let i = 0; i < (low ? 3 : 6); i++) {
        const y = 1 + i * (end / 6) + r() * 1.5;
        cyl(0.12, 0.09, 0.22, ['#2563eb', '#dc2626', '#16a34a'][i % 3], side * (half - 0.25), y, fh + 0.08, 8);
        const cloth = add(new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.55), new THREE.MeshLambertMaterial({ color: posterCols[(i + 2) % 6], side: THREE.DoubleSide })), side * (half - 0.46), y + 1, fh + 0.5);
        cloth.rotation.y = faceY(side);
      }
    }
  } else if (gully === 3) {
    // the village: thatch on the huts, fields beyond, the haystack, a buffalo, a neem tree
    for (const side of [-1, 1]) for (let y = 0; y < end; y += 5) {
      const th3 = add(new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.2, 4), mat('#ca8a04')), side * (half + 1), y + 2.5, SH + 0.6); th3.rotation.y = Math.PI / 4;
    }
    add(new THREE.Mesh(new THREE.SphereGeometry(2.4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('#eab308')), 0, end + 2, EH - 0.2);
    const field = add(new THREE.Mesh(new THREE.PlaneGeometry(80, 40), mat('#65a30d')), 0, end + 15, -0.02); field.rotation.x = -Math.PI / 2;
    // a buffalo grazing behind the end wall
    const buf = new THREE.Group(); add(buf, 3.6, end + 6, 0);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 0.9), mat('#1c1917')); body.position.y = 0.95; buf.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.45), mat('#1c1917')); head.position.set(-1.1, 0.75, 0); buf.add(head);
    for (const z of [-0.2, 0.2]) { const horn = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 4, 8, Math.PI), mat('#57534e')); horn.position.set(-1.15, 1.05, z); horn.rotation.y = Math.PI / 2; buf.add(horn); }
    for (const [x, z] of [[-0.7, -0.3], [-0.7, 0.3], [0.7, -0.3], [0.7, 0.3]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55, 0.18), mat('#1c1917')); leg.position.set(x, 0.28, z); buf.add(leg); }
    ticks.push((t) => { head.rotation.z = Math.sin(t * 0.8) * 0.15 - 0.2; });
    // a neem tree
    cyl(0.25, 0.35, 3, '#78350f', -half - 3, end - 2, 0, 8);
    add(new THREE.Mesh(new THREE.SphereGeometry(2, 10, 8), mat('#3f6212')), -half - 3, end - 2, 4);
  } else if (gully === 4) {
    // the terrace: tanks, dish antennas on the parapet, kites in the sky, the city far below
    for (const [x, y] of [[-half - 1.5, 6], [half + 1.5, 15]]) cyl(0.7, 0.7, 1.4, '#1f2937', x, y, 0, 14);
    const city = add(new THREE.Mesh(new THREE.PlaneGeometry(160, 160), mat('#94a3b8')), 0, end / 2, -12); city.rotation.x = -Math.PI / 2;
    for (let i = 0; i < (low ? 10 : 24); i++) {
      const a = (i / 24) * Math.PI * 2, d = 18 + r() * 25, hh = 4 + r() * 10;
      box(3 + r() * 3, hh, 3 + r() * 3, ['#cbd5e1', '#94a3b8', '#e2e8f0', '#a1a1aa'][i % 4], Math.cos(a) * d, end / 2 + Math.sin(a) * d, -12);
    }
    for (const [side, y] of [[-1, 9], [1, 4], [1, 20]] as const) {
      if (y > end - 1) continue;
      const dish = add(new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.6), new THREE.MeshLambertMaterial({ color: '#e5e7eb', side: THREE.DoubleSide })), side * (half + 0.25), y, SH + 0.5);
      dish.rotation.z = side * 1.1;
    }
    const kites: THREE.Mesh[] = [];
    for (let i = 0; i < (low ? 2 : 4); i++) {
      const k = add(new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshLambertMaterial({ color: posterCols[i], side: THREE.DoubleSide })), -6 + i * 4, end + 4 + i * 3, 9 + i);
      k.rotation.z = Math.PI / 4; kites.push(k);
    }
    ticks.push((t) => kites.forEach((k, i) => { k.position.y = 9 + i + Math.sin(t * 0.9 + i) * 0.5; k.rotation.x = Math.sin(t * 1.3 + i) * 0.3; }));
  } else if (gully === 5) {
    // the beach at evening: the sea, the low sun, fishing boats, coconut palms
    sea = add(new THREE.Mesh(new THREE.PlaneGeometry(160, 70), new THREE.MeshLambertMaterial({ color: '#0369a1', emissive: '#0c4a6e', emissiveIntensity: 0.25 })), 0, end + 36, -0.05); sea.rotation.x = -Math.PI / 2;
    const sunDisc = add(new THREE.Mesh(new THREE.CircleGeometry(3.2, 24), new THREE.MeshBasicMaterial({ color: glowCol('#fdba74') })), 6, end + 60, 5);
    sunDisc.lookAt(0, 3, 8);
    for (const [x, y] of [[-3, end + 3], [3.5, end + 5]]) {
      const boat = new THREE.Group(); add(boat, x, y, 0);
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1, 0.5, 3.4), mat('#0e7490')); hull.position.y = 0.3; boat.add(hull);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.12, 3.42), mat('#fde047')); stripe.position.y = 0.48; boat.add(stripe);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), mat('#78350f')); mast.position.y = 1.5; boat.add(mast);
      boat.rotation.y = x * 0.2;
    }
    const sail = add(new THREE.Mesh(new THREE.ConeGeometry(1.2, 3, 3), mat('#fef3c7')), 1, end + 2, EH + 1.6);
    sail.rotation.y = 0.3;
    const fronds: THREE.Group[] = [];
    for (const [x, y] of [[-half - 2.2, 4], [half + 2.4, 10], [-half - 2.6, 18], [half + 2.2, end - 2]]) {
      const palm = new THREE.Group(); add(palm, x, y, 0);
      for (let i = 0; i < 6; i++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1, 6), mat('#92400e')); seg.position.set(Math.sin(i * 0.25) * 0.5, 0.5 + i, 0); seg.rotation.z = -0.12 * i * Math.sign(x); palm.add(seg); }
      const top = new THREE.Group(); top.position.set(Math.sin(1.5) * 0.5, 6.2, 0); palm.add(top);
      for (let i = 0; i < 6; i++) { const leaf = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.05, 0.45), mat('#15803d')); leaf.position.x = 1; leaf.geometry.translate(0, 0, 0); const arm = new THREE.Group(); arm.rotation.y = (i / 6) * Math.PI * 2; arm.rotation.z = -0.5; arm.add(leaf); top.add(arm); }
      fronds.push(top);
    }
    ticks.push((t) => fronds.forEach((f, i) => { f.rotation.z = Math.sin(t * 0.7 + i) * 0.08; }));
  } else if (gully === 6) {
    // the railway colony: the line on its bank behind the ground (high enough to see over the end
    // wall), a signal, and a train going by now and then
    const BANK = 1.3;
    box(80, BANK, 4, '#78716c', 0, end + 8, 0);
    for (const dx of [-0.7, 0.7]) box(80, 0.08, 0.08, '#6b7280', 0, end + 8 + dx, BANK + 0.02);
    for (let x = -40; x < 40; x += 1.2) box(0.25, 0.05, 2, '#57534e', x, end + 8, BANK);
    cyl(0.06, 0.06, 4, '#374151', 6, end + 6.5, 0, 6);
    const sig = box(0.3, 0.7, 0.2, '#111827', 6, end + 6.5, 4);
    const red = add(new THREE.Mesh(new THREE.CircleGeometry(0.09, 10), new THREE.MeshBasicMaterial({ color: '#ef4444' })), 6, end + 6.39, 4.5);
    void sig;
    const train = new THREE.Group(); add(train, -60, end + 8, BANK);
    for (let i = 0; i < 6; i++) {
      const car = new THREE.Mesh(new THREE.BoxGeometry(11, 2.6, 2.6), mat(i === 0 ? '#b91c1c' : '#1d4ed8')); car.position.set(i * 11.4, 1.6, 0); train.add(car);
      const band = new THREE.Mesh(new THREE.BoxGeometry(11.02, 0.25, 2.62), mat('#fde047')); band.position.set(i * 11.4, 2.3, 0); train.add(band);
      for (let w = -4; w <= 4; w += 1.6) { const win = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 2.64), mat('#0f172a')); win.position.set(i * 11.4 + w, 1.9, 0); train.add(win); }
    }
    ticks.push((t) => {
      // a train every 30 seconds, about 8 seconds to pass
      const u = (t % 30) / 8;
      train.position.x = u < 1 ? -70 + u * 140 : -70;
      train.visible = u < 1;
      (red.material as THREE.MeshBasicMaterial).color.set(u < 1.2 ? '#ef4444' : '#22c55e');
    });
  } else if (gully === 7) {
    // the monsoon lane: rain (not in light mode), dark clouds, umbrellas left open by the doors
    const drops = new THREE.Group(); drops.visible = !c.light;
    const dropMat = new THREE.MeshBasicMaterial({ color: '#cbd5e1', transparent: true, opacity: 0.5 });
    const dropGeo = new THREE.BoxGeometry(0.01, 0.35, 0.01);
    for (let i = 0; i < (low ? 60 : 160); i++) { const dr = new THREE.Mesh(dropGeo, dropMat); dr.position.set(((i * 37) % 100) / 100 * 12 - 6, ((i * 53) % 100) / 100 * 8, -((i * 71) % 100) / 100 * (end + 4)); drops.add(dr); }
    scene.add(drops);
    if (!c.light) ticks.push(() => drops.children.forEach((dr) => { dr.position.y -= 0.25; if (dr.position.y < 0) dr.position.y = 8; }));
    for (let i = 0; i < (low ? 4 : 8); i++) box(6 + r() * 6, 1.5, 4, '#475569', -20 + i * 6, end + 20 + r() * 10, 12 + r() * 3);
    for (const [side, y, col] of [[-1, 5, '#111827'], [1, 13, '#dc2626'], [-1, 19, '#2563eb']] as const) {
      if (y > end - 1) continue;
      const u = add(new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.35, 8), mat(col)), side * (half - 0.4), y, 0.55);
      u.rotation.z = side * 0.9;
      cyl(0.012, 0.012, 0.8, '#d6d3d1', side * (half - 0.25), y, 0, 4);
    }
  } else if (gully === 8) {
    // the hill town: hills, pine trees behind the houses, mist drifting down the lane
    for (let i = 0; i < 5; i++) add(new THREE.Mesh(new THREE.ConeGeometry(9, 10 + (i % 3) * 3, 6), mat(i % 2 ? '#166534' : '#15803d')), -20 + i * 10, end + 25, 4);
    for (const side of [-1, 1]) for (let y = 0; y < end + 6; y += 4) {
      const x = side * (half + 3 + r() * 2);
      cyl(0.12, 0.15, 1, '#78350f', x, y, 0, 6);
      for (let k = 0; k < 3; k++) add(new THREE.Mesh(new THREE.ConeGeometry(1.1 - k * 0.3, 1.4, 7), mat('#14532d')), x, y, 1.6 + k * 0.9);
    }
    // mist: soft-edged sheets (a little picture made in code, white fading to clear)
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 32;
    const g = cv.getContext('2d');
    if (g) { const grad = g.createRadialGradient(32, 16, 2, 32, 16, 30); grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = grad; g.fillRect(0, 0, 64, 32); }
    const mistTex = new THREE.CanvasTexture(cv);
    const mistMat = new THREE.MeshBasicMaterial({ color: '#f1f5f9', map: mistTex, transparent: true, opacity: 0.35, depthWrite: false });
    const mist: THREE.Mesh[] = [];
    for (let i = 0; i < (low ? 2 : 5); i++) { const m = add(new THREE.Mesh(new THREE.PlaneGeometry(14, 2.5), mistMat), 0, 6 + i * 5, 2.2 + (i % 2)); mist.push(m); }
    ticks.push((t) => mist.forEach((m, i) => { m.position.x = Math.sin(t * 0.07 + i * 1.7) * 4; }));
  } else if (gully === 9) {
    // the school after hours: the tall building with its rows of windows, a clock and the bell
    const school = box(2 * half + 6, 2.4, 3, '#fde68a', 0, end + 2, EH);
    void school;
    for (let i = 0; i < 6; i++) box(0.7, 0.6, 0.05, '#0c4a6e', -half - 1.5 + i * ((2 * half + 3) / 5), end + 0.48, EH + 0.9);
    const clock = add(new THREE.Mesh(new THREE.CircleGeometry(0.45, 20), new THREE.MeshBasicMaterial({ color: '#f8fafc' })), 0, end + 0.45, EH + 2.8);
    void clock;
    const hand = add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.35, 0.01), new THREE.MeshBasicMaterial({ color: '#111827' })), 0, end + 0.43, EH + 2.8);
    ticks.push((t) => { hand.rotation.z = -t * 0.05; });
    // the bell on its frame by the gate
    cyl(0.05, 0.05, 2.2, '#374151', half - 0.3, end - 0.4, 0, 6);
    cyl(0.05, 0.05, 2.2, '#374151', half - 1.1, end - 0.4, 0, 6);
    box(0.95, 0.06, 0.06, '#374151', half - 0.7, end - 0.4, 2.2);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.2, 0.3, 10), mat('#b45309')), half - 0.7, end - 0.4, 1.95);
  } else if (gully === 10) {
    // the festival night: strings of bulbs, diyas at the walls, rangoli by the doors, lanterns
    const bulb = ['#f0abfc', '#fde047', '#67e8f9', '#fca5a5', '#86efac'];
    const bulbs: THREE.Mesh[] = [];
    for (const side of [-1, 1]) for (let y = 0; y < end; y += low ? 1.2 : 0.8) {
      const b = add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), new THREE.MeshBasicMaterial({ color: glowCol(bulb[Math.round(y / 0.8) % bulb.length]) })), side * (half - 0.03), y, SH - 0.15 - Math.abs(Math.sin(y * 0.8)) * 0.3);
      bulbs.push(b);
    }
    const diyaMat = new THREE.MeshLambertMaterial({ color: '#f97316', emissive: '#f59e0b', emissiveIntensity: G });
    for (const side of [-1, 1]) for (let y = 1; y < end - 1; y += low ? 2.4 : 1.2) {
      cyl(0.06, 0.04, 0.05, '#92400e', side * (half - 0.12), y, 0, 6);
      add(new THREE.Mesh(new THREE.SphereGeometry(0.025, 5, 4), diyaMat), side * (half - 0.12), y, 0.08);
    }
    const rangCols = ['#db2777', '#f59e0b', '#16a34a', '#2563eb'];
    for (const [side, y] of [[-1, 4], [1, 9], [-1, 14]] as const) {
      if (y > end - 2) continue;
      for (let k = 0; k < 4; k++) {
        const ring = add(new THREE.Mesh(new THREE.RingGeometry(0.1 + k * 0.12, 0.2 + k * 0.12, 16), new THREE.MeshBasicMaterial({ color: rangCols[k], side: THREE.DoubleSide })), side * (half - 0.55), y, 0.012 + k * 0.001);
        ring.rotation.x = -Math.PI / 2;
      }
    }
    const lanterns: THREE.Mesh[] = [];
    for (const y of [6, 13, 20].filter((y) => y < end - 2)) {
      const l = add(new THREE.Mesh(new THREE.OctahedronGeometry(0.25), new THREE.MeshLambertMaterial({ color: '#fb923c', emissive: '#fb923c', emissiveIntensity: 0.8 * G })), 0.2, y, SH + 0.2);
      lanterns.push(l);
    }
    ticks.push((t) => {
      diyaMat.emissiveIntensity = (0.8 + Math.sin(t * 13) * 0.15 + Math.sin(t * 7.3) * 0.1) * G;
      lanterns.forEach((l, i) => { l.rotation.y = t * 0.6 + i; l.position.y = SH + 0.2 + Math.sin(t * 1.2 + i) * 0.05; });
      bulbs.forEach((b, i) => { b.visible = ((Math.floor(t * 2) + i) % 7) !== 0; });
    });
  }

  return { tick: (t) => ticks.forEach((f) => f(t)), lamps, sea };
}

/** The light for the gully's time of day: a warm low sun in the evening, a cool dim one at night. */
export function sunFor(th: Gully): { color: string; intensity: number; pos: [number, number, number]; sky: number } {
  if (th.night >= 0.6) return { color: '#a5b4fc', intensity: 0.45, pos: [-3, 9, 6], sky: 0.45 };
  if (th.night >= 0.2) return { color: '#ffb36b', intensity: 1.0, pos: [4, 3.5, -20], sky: 0.85 };
  return { color: '#fff7e0', intensity: 1.1, pos: [-4, 10, 4], sky: 1.05 };
}
