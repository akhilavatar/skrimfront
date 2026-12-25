/**
 * 3D round J8 — a Nakshatra's main star in the sky. A see-through sky globe
 * with the celestial equator and the ecliptic (the path of the Sun and
 * Moon); the 27 Nakshatra main stars sit on it, the chosen one large, lit and
 * named, turned towards the viewer. Taps report "nakshatra:<n>".
 */
import * as THREE from 'three';
import { createStage, type Stage } from './base';
import type { SceneContext, SceneHandle } from '../../components/jyotish/Scene3D';
import { eclipticToRaDec, raDecVec, YOGATARAS } from './starData';

export interface StarsData { selected: number; names: string[]; selectedLabel: string }

const R = 3.2;

function circle(st: Stage, parent: THREE.Object3D, pts: Array<[number, number, number]>, color: string, opacity: number) {
  const g = st.keep(new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(([x, y, z]) => [x * R, y * R, z * R]), 3));
  parent.add(new THREE.LineLoop(g, st.keep(new THREE.LineBasicMaterial({ color, transparent: true, opacity }))));
}

export function create(canvas: HTMLCanvasElement, first: StarsData, ctx?: SceneContext): SceneHandle<StarsData> {
  const st = createStage(canvas, { camera: [0, 1.2, 9.2], look: [0, 0, 0] });
  const { keep } = st;
  const root = new THREE.Group();
  st.scene.add(root);
  st.turntable(root, { tilt: true });
  st.onPick((id) => ctx?.pick(id));
  root.add(new THREE.Mesh(keep(new THREE.SphereGeometry(R, 32, 16)), keep(new THREE.MeshBasicMaterial({ color: '#4f46e5', transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false }))));
  const eq: Array<[number, number, number]> = [];
  const ec: Array<[number, number, number]> = [];
  for (let i = 0; i < 120; i++) {
    eq.push(raDecVec((i / 120) * 24, 0));
    const p = eclipticToRaDec((i / 120) * 360);
    ec.push(raDecVec(p.raH, p.decD));
  }
  circle(st, root, eq, '#6366f1', 0.45);
  circle(st, root, ec, '#ffd98a', 0.85);

  let content: THREE.Group | null = null;
  let shown = -1;
  const build = (d: StarsData) => {
    if (content) root.remove(content);
    content = new THREE.Group();
    root.add(content);
    for (const s of YOGATARAS) {
      const on = s.nakshatra === d.selected;
      const [x, y, z] = raDecVec(s.raH, s.decD);
      const m = new THREE.Mesh(keep(new THREE.SphereGeometry(on ? 0.13 : 0.06, 12, 8)), keep(new THREE.MeshBasicMaterial({ color: on ? '#ffffff' : '#c7d2fe' })));
      m.position.set(x * R, y * R, z * R);
      content.add(m);
      st.pickable(m, `nakshatra:${s.nakshatra}`);
      if (on) {
        const halo = new THREE.Mesh(keep(new THREE.SphereGeometry(0.3, 16, 10)), keep(new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0.3, depthWrite: false })));
        halo.position.copy(m.position);
        content.add(halo);
      }
      const l = st.label(on ? d.selectedLabel : (d.names[s.nakshatra - 1] ?? String(s.nakshatra)), { size: on ? 0.32 : 0.18, color: on ? '#ffd98a' : '#a5b4fc', bg: on ? 'rgba(20,16,60,0.75)' : undefined });
      l.position.set(x * (R + 0.35), y * (R + 0.35) + (on ? 0.25 : 0.12), z * (R + 0.35));
      content.add(l);
    }
    // Turn the globe so the chosen star faces the viewer.
    const sel = YOGATARAS.find((s) => s.nakshatra === d.selected);
    if (sel) {
      const ra = (sel.raH * 15 * Math.PI) / 180;
      root.rotation.y = -ra - Math.PI / 2;
    }
    shown = d.selected;
    st.invalidate();
  };
  build(first);
  st.onFrame(() => false);
  return {
    update: (d) => { if (d.selected !== shown) build(d); },
    reset: () => st.resetView(),
    dispose: () => st.dispose(),
  };
}
