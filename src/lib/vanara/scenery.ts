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
      const c = put(scene, ball(1.6 + r() * 0.6, 8), leaf, x, h, z); c.scale.set(1.3, 0.9, 1);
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

/** Simple trees in the kingdom's colours, for kingdoms whose own scenery comes in a later round. */
function plain(scene: THREE.Scene, kingdom: number, span: number, seed: number, low: boolean) {
  const th = kingdomTheme(kingdom);
  buildBackground(scene, span, seed, th.trunk, th.leaf, low);
}

export function buildScenery(scene: THREE.Scene, kingdom: number, span: number, seed: number, low: boolean) {
  const r = rand(seed);
  switch (kingdom) {
    case 2: return gramya(scene, span, r, low);
    default: return plain(scene, kingdom, span, seed, low);
  }
}
