/**
 * 3D round J6 — two birth charts side by side for Kundli Milan. Each wheel
 * shows the 27 Nakshatras with the person's planets (faint) and their Moon
 * (bright); a glowing arch joins the two Moons' Nakshatras, and the Guna
 * total floats between the wheels. Still unless dragged.
 */
import * as THREE from 'three';
import { createStage, type Stage } from './base';
import type { SceneHandle } from '../../components/jyotish/Scene3D';
import { GRAHA_COLOURS, onWheel, wheelAngle } from './wheelMath';

export interface MatchSide { name: string; lons: Record<string, number>; moonNakshatra: string }
export interface MatchWheelsData { key: string; a: MatchSide; b: MatchSide; scoreText: string; shorts: Record<string, string> }

const R1 = 1.35;
const R2 = 1.85;
const CX = 2.25;

function wheel(st: Stage, parent: THREE.Object3D, side: MatchSide, cx: number, shorts: Record<string, string>): THREE.Vector3 {
  const { keep } = st;
  const g = new THREE.Group();
  g.position.x = cx;
  parent.add(g);
  const span = 360 / 27;
  const moonLon = side.lons.moon ?? 0;
  const moonNak = Math.floor(moonLon / span);
  for (let i = 0; i < 27; i++) {
    const on = i === moonNak;
    const shade = on ? '#e2e8f0' : i % 2 ? '#2e3a8c' : '#1e2766';
    const seg = new THREE.Mesh(
      keep(new THREE.RingGeometry(R1, R2, 1, 3, wheelAngle(i * span, 0) + 0.004, (span * Math.PI) / 180 - 0.008)),
      keep(new THREE.MeshStandardMaterial({ color: shade, emissive: shade, emissiveIntensity: on ? 0.6 : 0.25, side: THREE.DoubleSide })),
    );
    seg.rotation.x = -Math.PI / 2;
    g.add(seg);
  }
  const ball = keep(new THREE.SphereGeometry(0.09, 12, 8));
  for (const [id, lon] of Object.entries(side.lons)) {
    const col = GRAHA_COLOURS[id] ?? '#ffffff';
    const moon = id === 'moon';
    const [x, z] = onWheel(wheelAngle(lon, 0), moon ? (R1 + R2) / 2 : R1 - 0.25);
    const b = new THREE.Mesh(moon ? keep(new THREE.SphereGeometry(0.17, 16, 12)) : ball, keep(new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: moon ? 1 : 0.4 })));
    b.position.set(x, moon ? 0.2 : 0.1, z);
    g.add(b);
    if (moon || !st.lowEnd) {
      const l = st.label(shorts[id] ?? id, { size: moon ? 0.24 : 0.16, color: moon ? '#ffffff' : '#c7d2fe' });
      l.position.set(x, moon ? 0.45 : 0.28, z);
      g.add(l);
    }
  }
  const nm = st.label(side.name, { size: 0.3, bg: 'rgba(20,16,60,0.7)' });
  nm.position.set(0, 0.2, R2 + 0.45);
  g.add(nm);
  const nk = st.label(side.moonNakshatra, { size: 0.24, color: '#e2e8f0' });
  nk.position.set(0, 0.2, R2 + 0.85);
  g.add(nk);
  const [mx, mz] = onWheel(wheelAngle(moonLon, 0), (R1 + R2) / 2);
  return new THREE.Vector3(cx + mx, 0.2, mz);
}

export function create(canvas: HTMLCanvasElement, first: MatchWheelsData): SceneHandle<MatchWheelsData> {
  const st = createStage(canvas, { camera: [0, 5.4, 6.4], look: [0, 0, 0.3] });
  const { keep } = st;
  const root = new THREE.Group();
  st.scene.add(root);
  st.turntable(root, { tilt: true });
  let content: THREE.Group | null = null;
  let key = '';
  const build = (d: MatchWheelsData) => {
    if (content) root.remove(content);
    content = new THREE.Group();
    root.add(content);
    const pa = wheel(st, content, d.a, -CX, d.shorts);
    const pb = wheel(st, content, d.b, CX, d.shorts);
    const mid = pa.clone().add(pb).multiplyScalar(0.5);
    mid.y = 1.6;
    const curve = new THREE.CatmullRomCurve3([pa, mid, pb]);
    content.add(new THREE.Mesh(keep(new THREE.TubeGeometry(curve, 48, 0.03, 6, false)), keep(new THREE.MeshBasicMaterial({ color: '#f9a8d4' }))));
    const score = st.label(d.scoreText, { size: 0.5, color: '#ffd98a', bg: 'rgba(20,16,60,0.8)' });
    score.position.set(0, 2.1, 0);
    content.add(score);
    key = d.key;
    st.invalidate();
  };
  build(first);
  st.onFrame(() => false);
  return {
    update: (d) => { if (d.key !== key) build(d); },
    reset: () => st.resetView(),
    dispose: () => st.dispose(),
  };
}
