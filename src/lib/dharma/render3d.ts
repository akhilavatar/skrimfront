/**
 * Dharmakshetra in 3D (Three.js / WebGL), with a painted look: flat colours
 * (toon shading) and dark outlines, like Kalamkari and Pattachitra. The
 * arena is seen from above at a tilt and the camera follows the brother
 * gently. Downloaded only when the game opens. It only DRAWS: every rule is
 * in engine.ts. A foe who is beaten kneels, leans back and fades into light.
 */
import * as THREE from 'three';
import { KNEEL_T, weaponOf, type Foe, type LevelDef } from './engine';
import { partTheme } from './theme';
import type { Fx, Renderer, RenderOptions, View } from './view';

const OUTLINE = new THREE.MeshBasicMaterial({ color: '#1c1410', side: THREE.BackSide });
let gradient: THREE.DataTexture | null = null;
function toonRamp(): THREE.DataTexture {
  if (gradient) return gradient;
  const d = new Uint8Array([90, 170, 255]);
  gradient = new THREE.DataTexture(d, 3, 1, THREE.RedFormat);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
  gradient.needsUpdate = true;
  return gradient;
}
const toon = (c: string) => new THREE.MeshToonMaterial({ color: c, gradientMap: toonRamp() });
/** A mesh with a dark outline (a slightly bigger copy, drawn inside out). */
function inked(geo: THREE.BufferGeometry, mat: THREE.Material, thick = 1.07, low = false): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  if (!low) { const o = new THREE.Mesh(geo, OUTLINE); o.scale.setScalar(thick); m.add(o); }
  return m;
}

interface Figure { g: THREE.Group; body: THREE.Group; armR: THREE.Group; armL: THREE.Group; mats: THREE.Material[]; ring: THREE.Mesh; stars: THREE.Group }
function figure(o: { skin: string; cloth: string; sash: string; head: 'crown' | 'turban' | 'none'; weapon: 'gada' | 'sword' | 'bow' | 'none'; shield?: boolean; low: boolean; scale?: number }): Figure {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const mats: THREE.Material[] = [];
  const m = (c: string) => { const x = toon(c); mats.push(x); return x; };
  const legs = inked(new THREE.ConeGeometry(0.34, 0.75, 10), m(o.cloth), 1.07, o.low); legs.position.y = 0.38; body.add(legs);
  const torso = inked(new THREE.CylinderGeometry(0.2, 0.25, 0.55, 10), m(o.skin), 1.07, o.low); torso.position.y = 1.0; body.add(torso);
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.04, 6, 14), m(o.sash)); sash.position.y = 0.8; sash.rotation.x = Math.PI / 2; body.add(sash);
  const head = inked(new THREE.SphereGeometry(0.17, 14, 10), m(o.skin), 1.08, o.low); head.position.y = 1.45; body.add(head);
  if (o.head === 'crown') { const c = inked(new THREE.ConeGeometry(0.15, 0.32, 8), m('#eab308'), 1.08, o.low); c.position.y = 1.7; body.add(c); }
  if (o.head === 'turban') { const c = inked(new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), m(o.sash), 1.08, o.low); c.position.y = 1.5; body.add(c); }
  const arm = (side: number) => {
    const p = new THREE.Group(); p.position.set(side * 0.27, 1.2, 0);
    const a = inked(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 6), m(o.skin), 1.1, o.low); a.position.y = -0.24; p.add(a);
    body.add(p); return p;
  };
  const armR = arm(1), armL = arm(-1);
  if (o.weapon === 'gada') {
    const shaft = inked(new THREE.CylinderGeometry(0.035, 0.035, 0.8, 6), m('#78350f'), 1.15, o.low); shaft.position.set(0, -0.55, 0.25); shaft.rotation.x = Math.PI / 2.6; armR.add(shaft);
    const headG = inked(new THREE.SphereGeometry(0.2, 14, 10), m('#ca8a04'), 1.07, o.low); headG.position.set(0, -0.7, 0.62); armR.add(headG);
  } else if (o.weapon === 'bow') {
    // a tall bow held in the left hand (Gandiva comes with the story later; this is a practice bow)
    const bow = inked(new THREE.TorusGeometry(0.55, 0.03, 6, 20, Math.PI * 0.9), m('#7c2d12'), 1.2, o.low);
    bow.rotation.set(0, Math.PI / 2, Math.PI / 2 + 0.05 * Math.PI); bow.position.set(0, -0.5, 0.15); armL.add(bow);
    const quiver = inked(new THREE.CylinderGeometry(0.08, 0.07, 0.55, 8), m('#92400e'), 1.1, o.low); quiver.position.set(0.15, 1.15, -0.22); quiver.rotation.z = -0.4; body.add(quiver);
  } else if (o.weapon === 'sword') {
    const blade = inked(new THREE.BoxGeometry(0.05, 0.05, 0.75), m('#a16207'), 1.12, o.low); blade.position.set(0, -0.5, 0.35); armR.add(blade);
  }
  if (o.shield) { const sh = inked(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 18), m('#92400e'), 1.06, o.low); sh.rotation.z = Math.PI / 2; sh.position.set(-0.08, -0.25, 0.2); armL.add(sh); }
  // the red ring under a foe about to strike
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.65, 24), new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; g.add(ring);
  // dizzy stars above a stunned foe
  const stars = new THREE.Group();
  for (let i = 0; i < 3; i++) { const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), new THREE.MeshBasicMaterial({ color: '#fde047' })); st.position.set(Math.cos(i * 2.1) * 0.3, 1.95, Math.sin(i * 2.1) * 0.3); stars.add(st); }
  stars.visible = false; g.add(stars);
  if (o.scale) g.scale.setScalar(o.scale);
  return { g, body, armR, armL, mats, ring, stars };
}
/** A painted chariot: a box on two big wheels, pulled by a horse, with a driver. */
function chariotFigure(low: boolean): Figure {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const mats: THREE.Material[] = [];
  const m = (c: string) => { const x = toon(c); mats.push(x); return x; };
  const box = inked(new THREE.BoxGeometry(1.0, 0.6, 1.1), m('#b45309'), 1.05, low); box.position.set(-0.3, 0.8, 0); body.add(box);
  for (const z of [0.62, -0.62]) { const wh = inked(new THREE.TorusGeometry(0.42, 0.06, 6, 16), m('#3f2a14'), 1.1, low); wh.position.set(-0.3, 0.45, z); body.add(wh); }
  const pole = inked(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 6), m('#78350f'), 1.15, low); pole.rotation.z = Math.PI / 2; pole.position.set(0.5, 0.6, 0); body.add(pole);
  const hb = inked(new THREE.CapsuleGeometry(0.25, 0.7, 4, 8), m('#e7e5e4'), 1.06, low); hb.rotation.z = Math.PI / 2; hb.position.set(1.15, 0.85, 0); body.add(hb);
  const hn = inked(new THREE.CapsuleGeometry(0.11, 0.4, 4, 8), m('#e7e5e4'), 1.08, low); hn.position.set(1.6, 1.2, 0); hn.rotation.z = -0.6; body.add(hn);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3), m('#1e3a8a')); flag.position.set(-0.6, 1.8, 0); body.add(flag);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 4), m('#78350f')); mast.position.set(-0.75, 1.5, 0); body.add(mast);
  const driver = inked(new THREE.SphereGeometry(0.16, 10, 8), m('#a16c3a'), 1.08, low); driver.position.set(-0.2, 1.35, 0); body.add(driver);
  body.rotation.y = 0; const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.05, 24), new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; g.add(ring);
  // the figure faces +x; turn it so it faces like the others (+z before the y rotation)
  body.rotation.y = -Math.PI / 2;
  return { g, body, armR: new THREE.Group(), armL: new THREE.Group(), mats, ring, stars: new THREE.Group() };
}
/** A stylised elephant with a painted cloth, never hurt: it kneels and fades like everyone else. */
function elephantFigure(low: boolean): Figure {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const mats: THREE.Material[] = [];
  const m = (c: string) => { const x = toon(c); mats.push(x); return x; };
  const torso = inked(new THREE.SphereGeometry(0.85, 16, 12), m('#9ca3af'), 1.04, low); torso.scale.set(1.3, 1, 1); torso.position.set(0, 1.3, 0); body.add(torso);
  const cloth = inked(new THREE.BoxGeometry(1.2, 0.08, 1.5), m('#b91c1c'), 1.04, low); cloth.position.set(0, 2.1, 0); body.add(cloth);
  const head = inked(new THREE.SphereGeometry(0.5, 14, 10), m('#9ca3af'), 1.05, low); head.position.set(1.1, 1.55, 0); body.add(head);
  const trunk = inked(new THREE.CylinderGeometry(0.1, 0.16, 1.0, 8), m('#9ca3af'), 1.1, low); trunk.position.set(1.45, 1.0, 0); trunk.rotation.z = 0.25; body.add(trunk);
  for (const z of [0.45, -0.45]) { const ear = inked(new THREE.CircleGeometry(0.4, 10), m('#d1d5db'), 1.05, low); ear.position.set(0.95, 1.6, z); ear.rotation.y = Math.PI / 2; body.add(ear); }
  for (const [x, z] of [[0.5, 0.4], [0.5, -0.4], [-0.5, 0.4], [-0.5, -0.4]]) { const lg = inked(new THREE.CylinderGeometry(0.2, 0.22, 0.9, 8), m('#9ca3af'), 1.08, low); lg.position.set(x, 0.45, z); body.add(lg); }
  body.rotation.y = -Math.PI / 2;
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.0, 2.2, 32), new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; g.add(ring);
  return { g, body, armR: new THREE.Group(), armL: new THREE.Group(), mats, ring, stars: new THREE.Group() };
}
function dummyFigure(low: boolean): Figure {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const mats: THREE.Material[] = [];
  const m = (c: string) => { const x = toon(c); mats.push(x); return x; };
  const pole = inked(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 6), m('#78350f'), 1.15, low); pole.position.y = 0.85; body.add(pole);
  const straw = inked(new THREE.CylinderGeometry(0.28, 0.22, 0.7, 10), m('#eab308'), 1.06, low); straw.position.y = 1.05; body.add(straw);
  const bar = inked(new THREE.CylinderGeometry(0.04, 0.04, 1.0, 6), m('#78350f'), 1.15, low); bar.rotation.z = Math.PI / 2; bar.position.y = 1.25; body.add(bar);
  const head = inked(new THREE.SphereGeometry(0.18, 10, 8), m('#fde68a'), 1.08, low); head.position.y = 1.6; body.add(head);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.6, 16), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 })); g.add(ring);
  return { g, body, armR: new THREE.Group(), armL: new THREE.Group(), mats, ring, stars: new THREE.Group() };
}

export function create3D(canvas: HTMLCanvasElement, level: LevelDef, opts: RenderOptions): Renderer {
  const th = partTheme(level.part);
  const low = opts.quality === 'low';
  const R = level.arenaR;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : opts.quality === 'medium' ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(th.sky[0]);
  scene.fog = new THREE.Fog(th.sky[1], 22, 50);
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 120);
  scene.add(new THREE.HemisphereLight('#fff7e6', th.ground, 1.0 - th.night * 0.6));
  const sun = new THREE.DirectionalLight('#fff1d6', 1.2 - th.night * 0.6); sun.position.set(-6, 12, 5); scene.add(sun);

  // the practice field: a painted ground with rings of pattern, a border of pillars and flags
  const ground = new THREE.Mesh(new THREE.CircleGeometry(R + 12, 48), toon(th.ground)); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const field = new THREE.Mesh(new THREE.CircleGeometry(R, 48), toon('#e9cf9f')); field.rotation.x = -Math.PI / 2; field.position.y = 0.005; scene.add(field);
  for (const [r, c] of [[R - 0.1, th.border[0]], [R * 0.66, th.border[1]], [R * 0.33, th.border[0]]] as const) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.12, r, 64), new THREE.MeshBasicMaterial({ color: c })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01; scene.add(ring);
  }
  // little painted lotus marks around the middle ring
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.CircleGeometry(0.25, 5), new THREE.MeshBasicMaterial({ color: th.border[i % 2] })); petal.rotation.x = -Math.PI / 2;
    petal.position.set(Math.cos(a) * R * 0.5, 0.012, Math.sin(a) * R * 0.5); scene.add(petal);
  }
  const flagCols = opts.banner ? [opts.banner[0], opts.banner[1], opts.banner[0]] : [th.border[0], th.accent, th.border[1]];
  // night battles: a darker sky and dimmer light, with lamps on the pillars
  if (level.night) { scene.background = new THREE.Color('#1e1b4b'); scene.fog = new THREE.Fog('#1e1b4b', 18, 40); }
  // protect: the camp in the middle (a painted tent); reach: the flag at the far side
  let campTent: THREE.Group | null = null;
  if (level.goal === 'protect') {
    campTent = new THREE.Group();
    const tent = inked(new THREE.ConeGeometry(0.95, 1.4, 8), toon('#fef3c7'), 1.05, low); tent.position.y = 0.7; campTent.add(tent);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.15, 8), toon(th.border[0])); band.position.y = 0.45; campTent.add(band);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 4), toon('#78350f')); pole.position.y = 1.7; campTent.add(pole);
    const pen = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.25), new THREE.MeshBasicMaterial({ color: th.accent, side: THREE.DoubleSide })); pen.position.set(0.2, 1.95, 0); campTent.add(pen);
    scene.add(campTent);
  }
  if (level.goal === 'reach') {
    const goalFlag = new THREE.Group();
    const pole = inked(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), toon('#78350f'), 1.15, low); pole.position.y = 1.2; goalFlag.add(pole);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5), new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide })); cloth.position.set(0.4, 2.1, 0); goalFlag.add(cloth);
    const glow = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 24), new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.6, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.03; goalFlag.add(glow);
    goalFlag.position.set(0, 0, -(R - 1)); scene.add(goalFlag);
  }
  for (let i = 0; i < (low ? 12 : 20); i++) {
    const a = (i / (low ? 12 : 20)) * Math.PI * 2;
    const p = inked(new THREE.CylinderGeometry(0.14, 0.18, 1.6, 8), toon('#f5e6c8'), 1.08, low); p.position.set(Math.cos(a) * (R + 0.5), 0.8, Math.sin(a) * (R + 0.5)); scene.add(p);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.35), new THREE.MeshBasicMaterial({ color: flagCols[i % 3], side: THREE.DoubleSide }));
    flag.position.set(Math.cos(a) * (R + 0.5) + 0.25, 1.75, Math.sin(a) * (R + 0.5)); scene.add(flag);
  }
  // the scenery beyond the field, by part of the story
  const P = level.part;
  const tree = (x: number, z: number, sc = 1, col = '#4d7c0f') => { const tr = inked(new THREE.SphereGeometry(1.2 * sc, 10, 8), toon(col), 1.05, low); tr.position.set(x, 1.6 * sc, z); scene.add(tr); const tk = new THREE.Mesh(new THREE.CylinderGeometry(0.15 * sc, 0.2 * sc, 1.2 * sc, 6), toon('#78350f')); tk.position.set(x, 0.6 * sc, z); scene.add(tk); };
  const hall = (x: number, z: number, h: number, wall: string, roof: string, domed = true) => {
    const b = inked(new THREE.BoxGeometry(4.5, h, 3), toon(wall), 1.02, low); b.position.set(x, h / 2, z); scene.add(b);
    const top = domed ? inked(new THREE.SphereGeometry(1.1, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon(roof), 1.04, low) : inked(new THREE.ConeGeometry(2.6, 1.4, 4), toon(roof), 1.04, low);
    top.position.set(x, h, z); if (!domed) top.rotation.y = Math.PI / 4; scene.add(top);
  };
  const tent = (x: number, z: number, col: string) => { const t = inked(new THREE.ConeGeometry(1.4, 2.2, 8), toon(col), 1.04, low); t.position.set(x, 1.1, z); scene.add(t); };
  const mountain = (x: number, z: number, h: number) => { const m = inked(new THREE.ConeGeometry(h * 0.9, h, 6), toon('#a8a29e'), 1.02, low); m.position.set(x, h / 2, z); scene.add(m); const cap = new THREE.Mesh(new THREE.ConeGeometry(h * 0.3, h * 0.33, 6), toon('#f8fafc')); cap.position.set(x, h * 0.84, z); scene.add(cap); };
  const ring = (n: number, f: (x: number, z: number, i: number) => void, r = R + 6, from = 0.15, to = 0.85) => { for (let i = 0; i < n; i++) { const a = Math.PI * (from + (i / Math.max(1, n - 1)) * (to - from)); f(Math.cos(a) * r, Math.sin(a) * r, i); } };
  const back = (n: number, f: (x: number, z: number, i: number) => void) => { for (let i = 0; i < n; i++) f(-15 + i * (30 / Math.max(1, n - 1)), -R - 9 - (i % 2) * 3, i); };
  if (P === 1) { back(6, (x, z, i) => hall(x, z, 3 + (i % 3), i % 2 ? '#f1dfb8' : '#e7c99a', th.border[i % 2])); ring(10, (x, z) => tree(x, z)); }
  else if (P === 2) { back(7, (x, z, i) => (i === 3 ? hall(x, z, 3, '#d6b47a', '#92400e', false) : tree(x, z + (i % 2) * 2, 1.4, i % 2 ? '#166534' : '#14532d'))); ring(14, (x, z, i) => tree(x, z, 1 + (i % 3) * 0.2, '#15803d')); }
  else if (P === 3) { back(5, (x, z, i) => hall(x, z, 4 + (i % 2), '#fde68a', i % 2 ? '#be185d' : '#1d4ed8')); ring(8, (x, z) => tent(x, z, '#fef3c7')); }
  else if (P === 4) { back(5, (x, z, i) => mountain(x, z - 4, 7 + (i % 3) * 2)); ring(14, (x, z, i) => tree(x, z, 1.2, i % 2 ? '#166534' : '#3f6212')); }
  else if (P === 5) { back(5, (x, z, i) => hall(x, z, 3 + (i % 2), '#e7e5e4', '#7c2d12', i % 2 === 0)); ring(10, (x, z, i) => (i % 2 ? tree(x, z, 0.9) : tent(x, z, '#fde68a'))); }
  else if (P === 6) { back(7, (x, z, i) => tent(x, z, i % 2 ? '#fef3c7' : '#fca5a5')); ring(10, (x, z, i) => tent(x, z, i % 2 ? '#e0e7ff' : '#fef3c7')); }
  else if (P >= 7 && P <= 9) { back(9, (x, z, i) => tent(x, z - 2, i % 2 ? th.border[0] : '#e7e5e4')); ring(12, (x, z, i) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.4), new THREE.MeshBasicMaterial({ color: i % 2 ? th.border[0] : th.border[1], side: THREE.DoubleSide })); f.position.set(x, 2.4, z); scene.add(f); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 4), toon('#78350f')); pole.position.set(x - 0.3, 1.3, z); scene.add(pole); }); }
  else { back(6, (x, z, i) => hall(x, z, 3, '#fefce8', i % 2 ? '#a16207' : '#e7e5e4')); ring(12, (x, z, i) => tree(x, z, 1, i % 3 ? '#4d7c0f' : '#f9a8d4')); }

  // the brother: Bhima with the gada, Arjuna with the bow
  const LOOK: Record<string, { skin: string; cloth: string; sash: string; weapon: 'gada' | 'bow' | 'sword'; scale: number }> = {
    bhima: { skin: '#b4783f', cloth: '#b91c1c', sash: '#eab308', weapon: 'gada', scale: 1.12 },
    arjuna: { skin: '#9a6a3c', cloth: '#f8fafc', sash: '#1d4ed8', weapon: 'bow', scale: 1 },
    yudhishthira: { skin: '#a8743f', cloth: '#fde68a', sash: '#7c2d12', weapon: 'sword', scale: 1 },
    nakula: { skin: '#b07a44', cloth: '#0f766e', sash: '#fef3c7', weapon: 'sword', scale: 1 },
    sahadeva: { skin: '#b07a44', cloth: '#6d28d9', sash: '#fef3c7', weapon: 'sword', scale: 1 },
  };
  // one figure for each brother who can fight here; the one fighting now is shown
  const heroes = new Map<string, Figure>();
  for (const b of new Set([level.brother, ...(level.brothers ?? [])])) {
    const look = LOOK[b] ?? LOOK.bhima;
    const f = figure({ skin: look.skin, cloth: look.cloth, sash: look.sash, head: 'crown', weapon: look.weapon, low, scale: look.scale });
    if (b === 'nakula') {
      // Nakula rides: a painted horse under him
      const horse = new THREE.Group();
      const hb = inked(new THREE.CapsuleGeometry(0.32, 0.9, 4, 10), toon('#f5f5f4'), 1.06, low); hb.rotation.z = Math.PI / 2; hb.position.y = 0.95; horse.add(hb);
      const hn = inked(new THREE.CapsuleGeometry(0.14, 0.5, 4, 8), toon('#f5f5f4'), 1.08, low); hn.position.set(0.65, 1.35, 0); hn.rotation.z = -0.6; horse.add(hn);
      for (const [x, z] of [[0.4, 0.18], [0.4, -0.18], [-0.4, 0.18], [-0.4, -0.18]]) { const lg = inked(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 6), toon('#e7e5e4'), 1.15, low); lg.position.set(x, 0.38, z); horse.add(lg); }
      horse.rotation.y = -Math.PI / 2; f.g.add(horse); f.body.position.y = 0.55; f.body.userData.ride = 0.55;
    }
    f.g.visible = false; scene.add(f.g); heroes.set(b, f);
  }
  let hero = heroes.get(level.brother)!;
  const heroShadow = new THREE.Mesh(new THREE.CircleGeometry(0.45, 16), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.25, depthWrite: false }));
  heroShadow.rotation.x = -Math.PI / 2; scene.add(heroShadow);

  // foes, made as they come
  const foeFigs = new Map<number, Figure>();
  const makeFoe = (f: Foe): Figure => {
    const duel = level.duel;
    const fig = f.kind === 'dummy' || f.kind === 'target' ? dummyFigure(low)
      : f.kind === 'chariot' ? chariotFigure(low)
      : f.kind === 'elephant' ? elephantFigure(low)
      : f.kind === 'champion' && duel ? figure({ skin: '#a8743f', cloth: '#facc15', sash: '#7f1d1d', head: 'crown', weapon: duel.style === 'mace' ? 'gada' : duel.style === 'bow' ? 'bow' : 'sword', low, scale: 1.1 })
      : figure({ skin: '#a16c3a', cloth: f.kind === 'shield' ? '#1e3a8a' : f.kind === 'archer' ? '#065f46' : '#4b5563', sash: '#f5f5f4', head: 'turban', weapon: f.kind === 'archer' ? 'bow' : 'sword', shield: f.kind === 'shield', low });
    fig.mats.forEach((mt) => { mt.transparent = true; });
    scene.add(fig.g); foeFigs.set(f.id, fig); return fig;
  };
  // rings and light for effects
  const fxPool: THREE.Mesh[] = [];
  const fxMesh = () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; scene.add(m); return m; };
  // arrows in flight
  const arrowPool: THREE.Mesh[] = [];
  const arrowGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.7, 5); arrowGeo.rotateZ(Math.PI / 2);
  const arrowMat = new THREE.MeshBasicMaterial({ color: '#3f2a14' });
  const light = new THREE.Group();
  for (let i = 0; i < 8; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true })); light.add(p); }

  const resize = () => {
    const w = opts.size?.w ?? (canvas.clientWidth || 1), h = opts.size?.h ?? (canvas.clientHeight || 1);
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 0.7 ? 60 : 48; camera.updateProjectionMatrix();
  };
  resize();
  const camAt = new THREE.Vector3(0, 0, 0);

  return {
    render(v: View) {
      const s = v.s, h = s.hero, W = weaponOf(level, s);
      // camera: above and behind, following gently
      camAt.lerp(new THREE.Vector3(h.x * 0.6, 0, h.z * 0.6), 0.08);
      camera.position.set(camAt.x, 10.5, camAt.z + 8.5); camera.lookAt(camAt.x, 0.5, camAt.z - 0.5);
      // hero: the brother fighting now
      const now = heroes.get(h.brother) ?? hero;
      if (now !== hero) { hero.g.visible = false; hero = now; }
      hero.g.visible = true;
      hero.g.position.set(h.x, 0, h.z);
      hero.g.rotation.y = -h.face + Math.PI / 2;
      heroShadow.position.set(h.x, 0.015, h.z);
      const sw = h.swing >= 0 ? Math.min(1, h.swing / W.swing) : -1;
      hero.armR.rotation.x = sw < 0 ? -0.2 + Math.sin(v.t * 3) * 0.05 : sw < 0.3 ? -0.2 - (sw / 0.3) * 2.2 : -2.4 + ((sw - 0.3) / 0.7) * 3.4;
      hero.armR.rotation.z = h.big && sw >= 0 ? -0.6 : 0;
      const ride = (hero.body.userData.ride as number) ?? 0;
      hero.body.rotation.x = h.dodge > 0 ? 0.6 : h.dash > 0 ? -0.3 : 0;
      hero.body.position.y = ride + (h.dodge > 0 ? -0.15 : 0);
      hero.g.visible = h.invuln > 0 ? Math.floor(v.t * 14) % 2 === 0 : true;
      // foes
      const seen = new Set<number>();
      for (const f of s.foes) {
        seen.add(f.id);
        const fig = foeFigs.get(f.id) ?? makeFoe(f);
        const def = s.defs[f.kind];
        fig.g.position.set(f.x, 0, f.z);
        fig.g.rotation.y = -f.face + Math.PI / 2;
        const ringMat = fig.ring.material as THREE.MeshBasicMaterial;
        const near = def.speed > 0 && Math.hypot(f.x - h.x, f.z - h.z) < def.reach + 1.4;
        ringMat.opacity = f.state === 'windup' ? 0.35 + 0.5 * (f.t / Math.max(0.01, def.windup)) : h.foresight > 0 && near && f.state === 'walk' ? 0.25 : 0;
        ringMat.color.set(h.foresight > 0 && f.state !== 'windup' ? '#a78bfa' : '#ef4444');
        fig.armR.rotation.x = f.state === 'windup' ? -2.2 * Math.min(1, f.t / Math.max(0.01, def.windup)) : f.state === 'strike' ? 0.9 : f.state === 'recover' ? 0.5 : Math.sin(v.t * 4 + f.id) * 0.15;
        fig.stars.visible = f.state === 'stun';
        if (f.kind === 'sentry') {
          if (!fig.g.userData.cone) {
            const cone = new THREE.Mesh(new THREE.CircleGeometry(4.2, 16, -0.55, 1.1), new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
            cone.rotation.x = -Math.PI / 2; cone.position.y = 0.03; scene.add(cone); fig.g.userData.cone = cone;
          }
          const cone = fig.g.userData.cone as THREE.Mesh; cone.position.set(f.x, 0.03, f.z); cone.rotation.z = f.face;
        } else if (fig.g.userData.cone) { scene.remove(fig.g.userData.cone as THREE.Mesh); fig.g.userData.cone = null; }
        if (fig.stars.visible) fig.stars.rotation.y = v.t * 5;
        if (f.state === 'kneel' && s.defs[f.kind].yields) {
          // a named hero steps back and lowers his weapon: the duel is over
          fig.armR.rotation.x = 0.6; fig.body.rotation.x = -0.15; fig.body.position.y = 0;
          fig.mats.forEach((mt) => { mt.opacity = 1; });
        } else if (f.state === 'kneel') {
          // kneel, lean back, fade into light
          const k = Math.min(1, f.t / KNEEL_T);
          fig.body.position.y = -0.35 * Math.min(1, k * 3);
          fig.body.rotation.x = -0.9 * Math.max(0, k - 0.3);
          fig.mats.forEach((mt) => { mt.opacity = 1 - Math.max(0, k - 0.4) / 0.6; });
        } else {
          fig.body.position.y = 0; fig.body.rotation.x = f.state === 'stun' ? 0.2 : 0;
          fig.mats.forEach((mt) => { mt.opacity = 1; });
        }
      }
      for (const [id, fig] of foeFigs) if (!seen.has(id)) { scene.remove(fig.g); if (fig.g.userData.cone) scene.remove(fig.g.userData.cone as THREE.Mesh); foeFigs.delete(id); }
      // arrows
      [...s.arrows, ...s.foeArrows].forEach((a, i) => {
        const m = arrowPool[i] ?? (arrowPool[i] = (() => { const x = new THREE.Mesh(arrowGeo, arrowMat); scene.add(x); return x; })());
        m.visible = true; m.position.set(a.x, 1.0, a.z); m.rotation.y = -Math.atan2(a.vz, a.vx);
      });
      for (let i = s.arrows.length + s.foeArrows.length; i < arrowPool.length; i++) arrowPool[i].visible = false;
      // the bow bends while Arjuna draws
      if (W.bow) hero.armL.rotation.x = h.drawT >= 0 ? -1.4 : -0.2;
      // effects
      let k = 0;
      for (const e of v.fx) {
        const age = v.t - e.at;
        if (e.kind === 'smash' || e.kind === 'special') {
          const life = e.kind === 'special' ? 0.6 : 0.4;
          if (age > life) continue;
          const m = fxPool[k] ?? (fxPool[k] = fxMesh()); k++;
          const r = (e.kind === 'special' ? (W.special.r || 5) : Math.max(W.big.reach, 2.4)) * (0.3 + 0.7 * (age / life));
          m.position.set(e.x, 0.03, e.z); m.scale.setScalar(r); (m.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - age / life);
          (m.material as THREE.MeshBasicMaterial).color.set(e.kind === 'special' ? '#fde68a' : '#f59e0b');
        }
      }
      for (; k < fxPool.length; k++) (fxPool[k].material as THREE.MeshBasicMaterial).opacity = 0;
      // light rising from the last foe who kneeled
      const lastDefeat = [...v.fx].reverse().find((e) => e.kind === 'defeat' && v.t - e.at < 1.6);
      if (lastDefeat && !opts.light) {
        if (!light.parent) scene.add(light);
        const age = v.t - lastDefeat.at;
        light.children.forEach((p, i) => { p.position.set(lastDefeat.x + Math.cos(i * 0.8) * 0.3, 0.5 + age * (1 + (i % 3) * 0.4), lastDefeat.z + Math.sin(i * 0.8) * 0.3); ((p as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - age / 1.6); });
      } else if (light.parent) scene.remove(light);
      // foresight: the world takes a soft violet tint
      scene.background = new THREE.Color(h.foresight > 0 ? '#c4b5fd' : level.night ? '#1e1b4b' : th.sky[0]);
      if (campTent) campTent.scale.setScalar(0.6 + 0.4 * (s.camp / 8));
      renderer.render(scene, camera);
    },
    resize,
    dispose() {
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x !== OUTLINE && x.dispose()); else if (mat && mat !== OUTLINE) mat.dispose();
      });
      renderer.dispose();
    },
  };
}
