/**
 * 3D round J4 — the sky when you were born. A see-through dome over a ground
 * disc with the compass points; each planet where it stood in the sky at the
 * birth moment over the birth place. Planets below the horizon show faintly
 * under the ground. The Lagna is a gold star on the eastern horizon.
 * Taps report "graha:<id>". Still unless dragged.
 */
import * as THREE from 'three';
import { createStage } from './base';
import type { SceneContext, SceneHandle } from '../../components/jyotish/Scene3D';
import { GRAHA_COLOURS } from './wheelMath';
import { skyPos } from './skyMath';

export interface SkyData {
  key: string;
  grahas: Array<{ id: string; short: string; altitude: number; azimuth: number }>;
  lagna: { altitude: number; azimuth: number } | null;
  words: { east: string; west: string; north: string; south: string; lagna: string };
}

const R = 3.6;

export function create(canvas: HTMLCanvasElement, first: SkyData, ctx?: SceneContext): SceneHandle<SkyData> {
  const st = createStage(canvas, { camera: [0, 4.2, 8.6], look: [0, 0.9, 0] });
  const { keep } = st;
  const root = new THREE.Group();
  st.scene.add(root);
  st.turntable(root, { tilt: true });
  st.onPick((id) => ctx?.pick(id));

  const ground = new THREE.Mesh(keep(new THREE.CircleGeometry(R, 64)), keep(new THREE.MeshStandardMaterial({ color: '#13301f', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })));
  ground.rotation.x = -Math.PI / 2;
  root.add(ground);
  const dome = new THREE.Mesh(keep(new THREE.SphereGeometry(R, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color: '#4f46e5', transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false })));
  root.add(dome);
  // Rings of equal height (30° and 60°) and the horizon.
  for (const alt of [0, 30, 60]) {
    const r = R * Math.cos((alt * Math.PI) / 180);
    const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(r, alt === 0 ? 0.02 : 0.008, 4, 96)), keep(new THREE.MeshBasicMaterial({ color: alt === 0 ? '#a5b4fc' : '#6366f1', transparent: true, opacity: alt === 0 ? 0.9 : 0.5 })));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = R * Math.sin((alt * Math.PI) / 180);
    root.add(ring);
  }

  let content: THREE.Group | null = null;
  let key = '';
  const build = (d: SkyData) => {
    if (content) root.remove(content);
    content = new THREE.Group();
    root.add(content);
    const compass: Array<[string, number]> = [[d.words.north, 0], [d.words.east, 90], [d.words.south, 180], [d.words.west, 270]];
    for (const [w, az] of compass) {
      const [x, , z] = skyPos(0, az, R + 0.45);
      const l = st.label(w, { size: 0.3, color: az === 90 ? '#ffd98a' : '#c7d2fe' });
      l.position.set(x, 0.15, z);
      content.add(l);
    }
    const ball = keep(new THREE.SphereGeometry(0.16, st.lowEnd ? 12 : 18, st.lowEnd ? 8 : 12));
    for (const g of d.grahas) {
      const col = GRAHA_COLOURS[g.id] ?? '#ffffff';
      const up = g.altitude >= 0;
      const holder = new THREE.Group();
      const [x, y, z] = skyPos(g.altitude, g.azimuth, R - 0.15);
      holder.position.set(x, y, z);
      holder.add(new THREE.Mesh(ball, keep(new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: up ? 1 : 0.25, transparent: !up, opacity: up ? 1 : 0.45 }))));
      const l = st.label(g.short, { size: 0.26, color: up ? '#ffffff' : '#94a3b8' });
      l.position.y = 0.34;
      holder.add(l);
      content.add(holder);
      st.pickable(holder, `graha:${g.id}`);
      // A faint line from the centre shows the direction.
      const lg = keep(new THREE.BufferGeometry());
      lg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, x, y, z], 3));
      content.add(new THREE.Line(lg, keep(new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: up ? 0.35 : 0.12 }))));
    }
    if (d.lagna) {
      const [x, y, z] = skyPos(Math.max(0, d.lagna.altitude), d.lagna.azimuth, R);
      const star = new THREE.Mesh(keep(new THREE.OctahedronGeometry(0.2)), keep(new THREE.MeshStandardMaterial({ color: '#ffd98a', emissive: '#ffd98a', emissiveIntensity: 1 })));
      star.position.set(x, y + 0.05, z);
      content.add(star);
      const l = st.label(d.words.lagna, { size: 0.3, color: '#ffd98a', bg: 'rgba(20,16,60,0.7)' });
      l.position.set(x, y + 0.45, z);
      content.add(l);
    }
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
