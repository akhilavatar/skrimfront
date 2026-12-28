/**
 * Vanara Veer — what's behind each kingdom's levels (it only draws). Each
 * kingdom has its own scenery; Devgarh shows its old temple towns in the
 * background only.
 */
import * as THREE from 'three';
import { buildBackground, ball, box, cone, cyl, lambert, put } from './models';
import { kingdomTheme } from './theme';

type Rnd = () => number;
function rand(seed: number): Rnd { let r = seed >>> 0; return () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; }; }

/** Far hills in a colour. */
function hills(scene: THREE.Scene, span: number, color: string, r: Rnd, y = -6, z = -30) {
  for (let x = -20; x < span + 20; x += 18) { const h = put(scene, ball(10 + r() * 6, 10), color, x, y, z); h.scale.set(1.6, 0.9, 0.6); }
}

/** Kingdom 2, Gramya: mud huts with thatched roofs, mango trees, wells and haystacks, fields behind. */
function gramya(scene: THREE.Scene, span: number, r: Rnd, low: boolean) {
  const walls = ['#e7c08a', '#f5deb3', '#d6a35c', '#fde68a'].map(lambert), thatch = lambert('#a16207'), leaf = lambert('#4d7c0f'), trunk = lambert('#78350f'), mango = lambert('#f59e0b');
  for (let x = -10; x < span; x += (low ? 9 : 6) + r() * 4) {
    const z = -5 - r() * 6;
    const kind = r();
    if (kind < 0.4) {
      const w = 2 + r(); put(scene, box(w, 1.6, 1.8), walls[Math.floor(r() * 4)], x, 0.8 - 0.5, z);
      const roof = put(scene, cone(w * 0.85, 1.2, 4), thatch, x, 2.1 - 0.5, z); roof.rotation.y = Math.PI / 4;
      put(scene, box(0.5, 0.9, 0.05), lambert('#78350f'), x, 0.45 - 0.5, z + 0.92);
    } else if (kind < 0.75) {
      const h = 3 + r() * 2; put(scene, cyl(0.25, 0.35, h, 6), trunk, x, h / 2 - 1, z);
      const c = put(scene, ball(1.6 + r() * 0.6, 8), leaf, x, h, z); c.scale.set(1.3, 0.9, 1); c.userData.leaf = true; c.userData.sway = 0.035; c.userData.phase = x * 0.37; c.userData.rz = 0;
      if (!low) for (let i = 0; i < 4; i++) put(scene, ball(0.12, 6), mango, x + Math.cos(i * 1.7) * 1.2, h - 0.6, z + 0.9);
    } else if (kind < 0.88) {
      put(scene, cyl(0.8, 0.8, 0.7, 12), lambert('#a8a29e'), x, 0.35 - 0.5, z);
      for (const dx of [-0.7, 0.7]) put(scene, cyl(0.05, 0.05, 1.6, 4), trunk, x + dx, 0.6, z);
      put(scene, box(1.6, 0.08, 0.08), trunk, x, 1.4, z);
    } else {
      put(scene, cone(1, 1.6, 8), lambert('#eab308'), x, 0.3, z);
    }
  }
  // green and yellow fields far away
  for (let x = -20; x < span + 20; x += 12) put(scene, box(12, 0.1, 10), lambert(r() < 0.5 ? '#84cc16' : '#facc15'), x, -1.4, -20);
  hills(scene, span, '#65a30d', r);
}

/** Kingdom 3, Rajgarh: fort walls with towers and flags, palace domes, rocky hills. */
function rajgarh(scene: THREE.Scene, span: number, r: Rnd, low: boolean) {
  const stone = lambert('#d6a35c'), dark = lambert('#9f5f3a'), dome = lambert('#fef3c7'), flag = lambert('#f97316');
  hills(scene, span, '#b45309', r, -5, -34);
  // a long fort wall far behind, with towers
  for (let x = -20; x < span + 20; x += 8) {
    put(scene, box(8, 5, 1.5), stone, x, 1.5, -16);
    for (let i = 0; i < 4; i++) put(scene, box(1, 0.8, 1.5), stone, x - 3 + i * 2, 4.4, -16);
    if (Math.floor(x / 8) % 3 === 0) {
      put(scene, cyl(1.4, 1.6, 8, 10), dark, x, 3, -15);
      put(scene, ball(1.4, 10), dome, x, 7.2, -15).scale.set(1, 0.8, 1);
      put(scene, cyl(0.04, 0.04, 1.6, 4), lambert('#57534e'), x, 8.6, -15);
      put(scene, box(0.7, 0.4, 0.05), flag, x + 0.35, 9.1, -15);
    }
  }
  // chhatris (small domed pavilions) nearer
  if (!low) for (let x = -5; x < span; x += 14 + r() * 8) {
    const z = -6 - r() * 3;
    for (const [dx, dz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) put(scene, cyl(0.1, 0.1, 2, 6), stone, x + dx, 0.5, z + dz);
    put(scene, box(2, 0.2, 2), dark, x, 1.6, z);
    put(scene, ball(1, 10), dome, x, 1.8, z).scale.set(1, 0.8, 1);
  }
}

/** Kingdom 4, Marubhumi: sand dunes, cacti, a desert fort far away, a big sun. */
function marubhumi(scene: THREE.Scene, span: number, r: Rnd, low: boolean) {
  const sand = ['#e6c07b', '#d6a35c', '#f2d49b'].map((c) => lambert(c));
  put(scene, ball(4, 16), new THREE.MeshBasicMaterial({ color: '#fde68a' }), span / 2, 18, -60);
  for (let x = -20; x < span + 20; x += 9) { const d = put(scene, ball(6 + r() * 4, 10), sand[Math.floor(r() * 3)], x, -4.5, -14 - r() * 10); d.scale.set(1.8, 0.7, 0.8); }
  for (let x = -10; x < span; x += (low ? 8 : 5) + r() * 4) {
    const z = -4 - r() * 6, h = 1.5 + r() * 1.5;
    put(scene, cyl(0.25, 0.3, h, 8), lambert('#4d7c0f'), x, h / 2 - 0.5, z);
    if (r() < 0.7) { const arm = put(scene, cyl(0.15, 0.15, 0.8, 6), lambert('#4d7c0f'), x + 0.4, h * 0.6, z); arm.rotation.z = -0.4; }
  }
  // a desert fort on a far hill
  for (let x = 30; x < span; x += 90) {
    put(scene, box(10, 4, 3), lambert('#c2410c'), x, 2, -40);
    for (let i = 0; i < 3; i++) put(scene, cyl(1, 1.1, 6, 8), lambert('#9a3412'), x - 4 + i * 4, 3, -39);
  }
}

/** Kingdom 5, Himadri: snowy peaks, pine trees, strings of bright flags, a stone hut. */
function himadri(scene: THREE.Scene, span: number, r: Rnd, low: boolean) {
  const rock = lambert('#64748b'), snow = lambert('#f8fafc'), pine = lambert('#14532d');
  for (let x = -30; x < span + 30; x += 16 + r() * 8) {
    const h = 14 + r() * 10, z = -38 - r() * 12;
    put(scene, cone(8 + r() * 4, h, 6), rock, x, h / 2 - 4, z);
    put(scene, cone(3.2, h * 0.32, 6), snow, x, h - 4 - h * 0.16 + 0.2, z);
  }
  for (let x = -10; x < span; x += (low ? 7 : 4) + r() * 3) {
    const z = -5 - r() * 7, h = 2 + r() * 2;
    put(scene, cyl(0.12, 0.15, 0.8, 5), lambert('#57534e'), x, -0.1, z);
    const pn = put(scene, cone(0.9, h, 7), pine, x, h / 2 + 0.2, z); pn.userData.leaf = true; pn.userData.sway = 0.02; pn.userData.phase = x * 0.37; pn.userData.rz = 0;
    put(scene, cone(0.55, h * 0.35, 7), snow, x, h * 0.85 + 0.2, z);
  }
  if (!low) for (let x = 10; x < span; x += 40 + r() * 20) {
    const z = -9, colors = ['#2563eb', '#f8fafc', '#dc2626', '#16a34a', '#facc15'];
    for (let i = 0; i < 10; i++) put(scene, box(0.45, 0.35, 0.02), lambert(colors[i % 5]), x + i * 0.55, 3.2 - Math.sin((i / 9) * Math.PI) * 0.6, z);
    put(scene, box(3, 1.8, 2.4), lambert('#78716c'), x + 8, 0.4, z - 2);
    put(scene, box(3.4, 0.3, 2.8), snow, x + 8, 1.45, z - 2);
  }
}

/** Kingdom 6, Sagarika: the sea, coconut palms, a lighthouse, sailing boats far out. */
function sagarika(scene: THREE.Scene, span: number, r: Rnd, low: boolean) {
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(span + 200, 80), lambert('#0ea5e9'));
  sea.rotation.x = -Math.PI / 2; sea.position.set(span / 2, -1.2, -45); scene.add(sea);
  const trunk = lambert('#92400e'), frond = lambert('#15803d');
  for (let x = -8; x < span; x += (low ? 9 : 5) + r() * 4) {
    const z = -4 - r() * 5, h = 3 + r() * 1.5;
    const t = put(scene, cyl(0.12, 0.18, h, 6), trunk, x, h / 2 - 0.6, z); t.rotation.z = (r() - 0.5) * 0.3;
    for (let i = 0; i < 5; i++) { const f = put(scene, box(1.6, 0.06, 0.35), frond, x + Math.cos(i * 1.26) * 0.7, h - 0.5, z + Math.sin(i * 1.26) * 0.7); f.rotation.y = -i * 1.26; f.rotation.z = -0.35; f.userData.leaf = true; f.userData.sway = 0.08; f.userData.phase = x * 0.37 + i; f.userData.rz = -0.35; }
  }
  for (let x = 40; x < span; x += 120) {
    put(scene, cyl(0.8, 1.2, 8, 10), lambert('#f8fafc'), x, 3, -30);
    put(scene, cyl(0.85, 0.85, 1, 10), lambert('#dc2626'), x, 5.5, -30);
    put(scene, ball(0.6, 8), new THREE.MeshBasicMaterial({ color: '#fde047' }), x, 7.6, -30);
  }
  if (!low) for (let x = 0; x < span; x += 30 + r() * 20) {
    const z = -25 - r() * 10;
    put(scene, box(2.5, 0.6, 0.9), lambert('#78350f'), x, -0.6, z);
    const sail = put(scene, cone(0.9, 2.2, 3), lambert('#fef3c7'), x, 0.9, z); sail.scale.z = 0.15;
  }
}

/** Kingdom 7, Devgarh: old stone temples far in the background, pillared halls, lamp pillars, hills. */
function devgarh(scene: THREE.Scene, span: number, r: Rnd, low: boolean) {
  const stone = lambert('#a8a29e'), dark = lambert('#78716c'), gold = lambert('#ca8a04');
  hills(scene, span, '#65a30d', r, -6, -40);
  // temple towers, far back only
  for (let x = 20; x < span; x += 70 + r() * 30) {
    const z = -32;
    put(scene, box(6, 3, 5), stone, x, 0.5, z);
    for (let i = 0; i < 4; i++) put(scene, box(4.4 - i, 1.6, 3.6 - i * 0.8), i % 2 ? dark : stone, x, 2.8 + i * 1.6, z);
    put(scene, ball(0.6, 8), gold, x, 9.6, z);
  }
  // pillared halls and tall lamp pillars nearer
  if (!low) for (let x = 0; x < span; x += 24 + r() * 14) {
    const z = -10 - r() * 4;
    for (let i = 0; i < 5; i++) put(scene, cyl(0.25, 0.3, 3, 8), stone, x + i * 1.4, 1, z);
    put(scene, box(7.2, 0.5, 1.4), dark, x + 2.8, 2.7, z);
    put(scene, cyl(0.2, 0.3, 4, 8), dark, x + 10, 1.5, z + 2);
    for (let i = 0; i < 4; i++) put(scene, ball(0.12, 6), new THREE.MeshBasicMaterial({ color: '#fbbf24' }), x + 10 + Math.cos(i * 1.57) * 0.35, 1 + i * 0.8, z + 2 + Math.sin(i * 1.57) * 0.35);
  }
}

/** Kingdom 8, Navabharat: tall towers with lit windows, a metro line on pillars, wind turbines, green rooftops. */
function navabharat(scene: THREE.Scene, span: number, r: Rnd, low: boolean) {
  const glass = ['#1e3a8a', '#0f766e', '#334155'].map((c) => lambert(c)), lit = new THREE.MeshBasicMaterial({ color: '#fde68a' });
  for (let x = -20; x < span + 20; x += 6 + r() * 4) {
    const h = 8 + r() * 14, w = 3 + r() * 2, z = -26 - r() * 10;
    put(scene, box(w, h, 3), glass[Math.floor(r() * 3)], x, h / 2 - 2, z);
    put(scene, box(w * 0.9, 0.4, 2.6), lambert('#16a34a'), x, h - 1.8, z);
    if (!low) for (let y = 0; y < h - 3; y += 1.4) if (r() < 0.5) put(scene, box(0.5, 0.5, 0.05), lit, x - w / 4 + r() * (w / 2), y, z + 1.52);
  }
  // metro line on pillars
  for (let x = -20; x < span + 20; x += 10) put(scene, cyl(0.4, 0.4, 6, 8), lambert('#94a3b8'), x, 0.5, -14);
  put(scene, box(span + 40, 0.6, 2), lambert('#cbd5e1'), span / 2, 3.6, -14);
  if (!low) for (let x = 15; x < span; x += 50) {
    put(scene, cyl(0.15, 0.2, 9, 6), lambert('#f8fafc'), x, 2, -20);
    for (let i = 0; i < 3; i++) { const bl = put(scene, box(0.2, 3, 0.05), lambert('#f8fafc'), x, 6.5, -19.8); bl.rotation.z = i * 2.09; bl.position.x += Math.sin(i * 2.09) * 1.5; bl.position.y += Math.cos(i * 2.09) * 1.5; }
  }
}

/** Kingdom 9, Akashlok: big clouds, floating rocks with little trees, distant islands, sun rays. */
function akashlok(scene: THREE.Scene, span: number, r: Rnd, low: boolean) {
  const cloud = lambert('#f8fafc'), rock = lambert('#a8a29e'), tree = lambert('#16a34a');
  for (let x = -20; x < span + 20; x += 7 + r() * 6) {
    const z = -12 - r() * 20, y = -2 + r() * 10;
    for (let i = 0; i < 4; i++) put(scene, ball(1.2 + r(), 8), cloud, x + i * 1.2, y + (i % 2) * 0.5, z);
  }
  for (let x = 0; x < span; x += (low ? 30 : 18) + r() * 10) {
    const z = -20 - r() * 12, y = 2 + r() * 8;
    const isl = put(scene, cone(2, 3, 7), rock, x, y, z); isl.rotation.x = Math.PI;
    put(scene, cyl(2, 2, 0.3, 10), lambert('#4ade80'), x, y + 1.6, z);
    if (!low) { put(scene, cyl(0.1, 0.12, 1, 5), lambert('#78350f'), x + 0.5, y + 2.2, z); const tt = put(scene, ball(0.6, 7), tree, x + 0.5, y + 2.9, z); tt.userData.leaf = true; tt.userData.sway = 0.04; tt.userData.phase = x; tt.userData.rz = 0; }
  }
}

/** Kingdom 10, Mahayudh: a dark purple sky, broken stone spires, ash, a red moon, faint lights of all nine kingdoms on the horizon. */
function mahayudh(scene: THREE.Scene, span: number, r: Rnd, low: boolean) {
  put(scene, ball(5, 16), new THREE.MeshBasicMaterial({ color: '#b91c1c' }), span / 2, 16, -60);
  const spire = lambert('#312e81'), dark = lambert('#1e1b4b');
  for (let x = -20; x < span + 20; x += 6 + r() * 6) {
    const h = 6 + r() * 12, z = -20 - r() * 16;
    const s = put(scene, cone(1 + r() * 1.5, h, 5), r() < 0.5 ? spire : dark, x, h / 2 - 3, z); s.rotation.z = (r() - 0.5) * 0.3;
  }
  if (!low) {
    const colors = ['#22c55e', '#f59e0b', '#ef4444', '#fde68a', '#bae6fd', '#0ea5e9', '#a8a29e', '#22d3ee', '#e0e7ff'];
    for (let x = 0; x < span; x += 12) put(scene, ball(0.35, 6), new THREE.MeshBasicMaterial({ color: colors[Math.floor(x / 12) % 9] }), x, 0.5, -45);
    for (let i = 0; i < 40; i++) put(scene, ball(0.06, 4), new THREE.MeshBasicMaterial({ color: '#a8a29e' }), r() * span, r() * 8, -3 - r() * 6);
  }
}

/** Simple trees in the kingdom's colours, for kingdoms whose own scenery comes in a later round. */
function plain(scene: THREE.Scene, kingdom: number, span: number, seed: number, low: boolean) {
  const th = kingdomTheme(kingdom);
  buildBackground(scene, span, seed, th.trunk, th.leaf, low);
}

export function buildScenery(scene: THREE.Scene, kingdom: number, span: number, seed: number, low: boolean) {
  const r = rand(seed);
  switch (kingdom) {
    case 2: return gramya(scene, span, r, low);
    case 3: return rajgarh(scene, span, r, low);
    case 4: return marubhumi(scene, span, r, low);
    case 5: return himadri(scene, span, r, low);
    case 6: return sagarika(scene, span, r, low);
    case 7: return devgarh(scene, span, r, low);
    case 8: return navabharat(scene, span, r, low);
    case 9: return akashlok(scene, span, r, low);
    case 10: return mahayudh(scene, span, r, low);
    default: return plain(scene, kingdom, span, seed, low);
  }
}
