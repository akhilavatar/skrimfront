/**
 * Vanara Veer — how each kingdom's creatures, bosses and ground hazards look.
 * Every creature is built on one of four shapes (a charger, a low crawler, a
 * flyer, a shelled one) and given its own colours and a few extra parts, so a
 * new kingdom needs only a row here (and its rules in build.ts).
 */
import * as THREE from 'three';
import { ball, box, buildBeetle, buildBoar, buildHornets, buildSnake, cone, cyl, lambert, put } from './models';
import { BOSS_BASE, CREATURE_LOOKS, GIANTS, HAZARD_LOOKS, type GiantLook, type Look } from './lookData';
export { BOSS_BASE, CREATURE_LOOKS, GIANTS, HAZARD_LOOKS };



/** Extra parts, sized for a creature about 1 × 1. */
function addExtras(g: THREE.Group, look: Look) {
  const a = look.accent ?? '#e5e7eb';
  for (const ex of look.extras ?? []) {
    switch (ex) {
      case 'horns': for (const z of [0.16, -0.16]) { const h = put(g, cone(0.05, 0.3, 5), a, -0.62, 0.66, z, 'thorn'); h.rotation.z = 0.9; h.rotation.x = z > 0 ? -0.5 : 0.5; } break;
      case 'hump': put(g, ball(0.2, 8), look.hide, -0.15, 0.78, 0, 'hide'); break;
      case 'ears': for (const z of [0.09, -0.09]) put(g, ball(0.07, 6), a, -0.6, 0.38, z).scale.set(0.4, 1, 1); break;
      case 'tail': { const t = put(g, cyl(0.02, 0.01, 0.6, 4), a, 0.75, 0.15, 0); t.rotation.z = 1.2; break; }
      case 'beak': g.traverse((o) => { if (o.name === 'bug') { const b = put(o, cone(0.03, 0.12, 4), a, -0.2, 0, 0); b.rotation.z = Math.PI / 2; } }); break;
      case 'claws': for (const z of [0.3, -0.3]) { const c = put(g, cone(0.08, 0.25, 4), a, -0.55, 0.25, z, 'thorn'); c.rotation.z = Math.PI / 2; } break;
      case 'antenna': for (const z of [0.06, -0.06]) { const c = put(g, cyl(0.01, 0.01, 0.35, 4), a, -0.5, 0.65, z); c.rotation.z = 0.5; } break;
      case 'fins': { const f = put(g, cone(0.12, 0.3, 3), a, 0, 0.45, 0); f.rotation.x = Math.PI / 2; break; }
      case 'spikes': for (let i = 0; i < 5; i++) put(g, cone(0.05, 0.2, 4), a, -0.3 + i * 0.15, 0.78, 0, 'thorn'); break;
      case 'robot': put(g, box(0.25, 0.08, 0.3), a, -0.1, 0.85, 0); put(g, cyl(0.015, 0.015, 0.3, 4), '#94a3b8', -0.1, 1.0, 0); put(g, ball(0.04, 6), '#ef4444', -0.1, 1.15, 0, 'eye'); break;
      case 'wool': for (let i = 0; i < 6; i++) put(g, ball(0.16, 6), a, -0.3 + (i % 3) * 0.3, 0.55 + Math.floor(i / 3) * 0.15, (i % 2 ? 0.15 : -0.15)); break;
      case 'crest': for (let i = 0; i < 3; i++) { const c = put(g, cone(0.04, 0.18, 4), a, -0.6 + i * 0.05, 0.62 + i * 0.03, 0, 'thorn'); c.rotation.z = 0.4; } break;
    }
  }
}

/** Sets the colour of the main body parts. */
function recolor(g: THREE.Object3D, color: string) {
  g.traverse((o) => { if (o.name === 'hide') { const m = (o as THREE.Mesh).material as THREE.MeshLambertMaterial; m.color.set(color); m.userData.angry = color; } });
}

export function buildLook(kind: string): THREE.Group {
  const look = CREATURE_LOOKS[kind] ?? CREATURE_LOOKS.boar;
  const g = look.base === 'snake' ? buildSnake() : look.base === 'hornet' ? buildHornets() : look.base === 'beetle' ? buildBeetle() : buildBoar();
  recolor(g, look.hide);
  addExtras(g, look);
  return g;
}
/** Base size of each shape (the scene scales the model to the creature's size). */
export const BASE_SIZE: Record<Look['base'], { w: number; h: number }> = { boar: { w: 1.1, h: 0.8 }, snake: { w: 1.3, h: 0.42 }, hornet: { w: 0.75, h: 0.6 }, beetle: { w: 1.0, h: 0.75 } };
export const lookOf = (kind: string) => CREATURE_LOOKS[kind] ?? CREATURE_LOOKS.boar;


export function buildGiant(look: GiantLook): THREE.Group {
  const g = new THREE.Group();
  put(g, cyl(0.55, 0.7, 1.4, 10), look.body, 0, 0.9, 0, 'hide');
  const head = put(g, ball(0.6, 10), look.head, 0, 1.9, 0, 'hide'); head.scale.set(1.2, 1, 1);
  for (const z of [0.2, -0.2]) put(g, ball(0.09, 6), look.eyes, -0.5, 1.95, z, 'eye');
  for (const z of [0.75, -0.75]) { const a = put(g, cyl(0.16, 0.2, 1.2, 8), look.body, -0.1, 1.0, z, 'arm'); a.rotation.x = z > 0 ? 0.2 : -0.2; }
  for (const z of [0.3, -0.3]) put(g, cyl(0.2, 0.25, 0.5, 8), look.body, 0, 0.25, z, 'leg');
  const topColor = look.top === 'flames' ? '#f97316' : look.top === 'snow' ? '#f8fafc' : look.top === 'stone' ? '#78716c' : look.top === 'crown' ? '#facc15' : look.top === 'wires' ? '#38bdf8' : look.top === 'clouds' ? '#e0e7ff' : look.top === 'shadow' ? '#3b0764' : look.top === 'horns' ? '#e7e5e4' : '#14532d';
  for (let i = 0; i < 6; i++) {
    const geo = look.top === 'clouds' || look.top === 'snow' ? ball(0.22, 6) : look.top === 'stone' ? box(0.25, 0.25, 0.25) : cone(0.12, look.top === 'horns' ? 0.7 : 0.5, 4);
    const m = put(g, geo, topColor, Math.cos(i) * 0.3, 2.4, Math.sin(i) * 0.4, 'thorn');
    if (look.top === 'horns') { m.rotation.z = (i % 2 ? 0.6 : -0.6); }
  }
  return g;
}

export function buildHazard(skin: string, w: number, h: number): THREE.Group {
  const look = HAZARD_LOOKS[skin] ?? HAZARD_LOOKS.thorns;
  const g = new THREE.Group();
  const n = Math.max(2, Math.round(w / 0.25));
  for (let i = 0; i < n; i++) for (const z of [-0.3, 0, 0.3]) {
    const geo = look.shape === 'box' ? box(0.12, h, 0.12) : look.shape === 'ball' ? ball(h / 2, 6) : cone(0.1, h, 4);
    const c = put(g, geo, look.colors[i % 2], (i + 0.5) * (w / n), h / 2, z + (i % 2) * 0.1);
    if (look.shape === 'cone') c.rotation.z = (i % 3 - 1) * 0.2;
  }
  return g;
}
export { lambert };

export function buildCreature(kind: string): THREE.Group { return buildLook(kind); }

/** A boss: a giant for kingdom bosses, otherwise a crowned version of a kingdom creature; with dizzy stars. */
export function buildBoss(kind: string): THREE.Group {
  let g: THREE.Group;
  if (GIANTS[kind]) g = buildGiant(GIANTS[kind]);
  else {
    const baseKind = BOSS_BASE[kind] ?? 'boar';
    g = buildLook(baseKind);
    const top = lookOf(baseKind).base === 'beetle' ? 0.7 : 0.75;
    const crown = new THREE.Group(); crown.position.set(-0.45, top, 0); g.add(crown);
    put(crown, cyl(0.16, 0.16, 0.1, 10), '#facc15');
    for (let i = 0; i < 5; i++) put(crown, cone(0.04, 0.12, 4), '#facc15', Math.cos(i * 1.26) * 0.14, 0.1, Math.sin(i * 1.26) * 0.14);
  }
  const stars = new THREE.Group(); stars.name = 'stars'; stars.visible = false; g.add(stars);
  for (let i = 0; i < 4; i++) put(stars, new THREE.OctahedronGeometry(0.08), new THREE.MeshBasicMaterial({ color: '#fde047' }), Math.cos(i * 1.57) * 0.35, 0, Math.sin(i * 1.57) * 0.35);
  return g;
}
/** A boss model's own size before scaling. */
export function bossBaseSize(kind: string): { w: number; h: number } {
  if (GIANTS[kind]) return { w: 1.4, h: 2.4 };
  return BASE_SIZE[lookOf(BOSS_BASE[kind] ?? 'boar').base];
}
