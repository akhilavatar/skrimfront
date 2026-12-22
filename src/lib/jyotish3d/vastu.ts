/**
 * Jyotish Mitra round 45 — a Vastu house you can turn. The plot is split
 * into the eight directions and the centre (Brahmasthan). For the chosen
 * part of the home, the best zones glow green, the ones to avoid red and the
 * rest amber; the chosen direction pulses. North is marked so the house can
 * be lined up with the real one.
 */
import * as THREE from 'three';
import { createStage } from './base';
import type { SceneHandle } from '../../components/jyotish/Scene3D';
import type { VastuDirection } from '../jyotishApi';

export interface VastuData { best: VastuDirection[]; avoid: VastuDirection[]; selected: VastuDirection }

/** Grid cell (x, z) of each direction, north at the back (negative z). */
const CELL: Record<VastuDirection, [number, number]> = { NW: [-1, -1], N: [0, -1], NE: [1, -1], W: [-1, 0], E: [1, 0], SW: [-1, 1], S: [0, 1], SE: [1, 1] };
const COL = { best: '#10b981', avoid: '#f43f5e', fine: '#f59e0b' };

export function create(canvas: HTMLCanvasElement, first: VastuData): SceneHandle<VastuData> {
  const st = createStage(canvas, { camera: [0, 7.5, 7.5], look: [0, 0, 0] });
  const { scene, keep } = st;
  const plot = new THREE.Group();
  scene.add(plot);
  st.turntable(plot, { auto: 0.08 });

  const zones = new Map<VastuDirection, { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }>();
  const tileGeo = keep(new THREE.BoxGeometry(1.95, 0.08, 1.95));
  (Object.keys(CELL) as VastuDirection[]).forEach((d) => {
    const [x, z] = CELL[d];
    const mat = keep(new THREE.MeshStandardMaterial({ color: COL.fine, emissive: COL.fine, emissiveIntensity: 0.25, transparent: true, opacity: 0.85 }));
    const mesh = new THREE.Mesh(tileGeo, mat);
    mesh.position.set(x * 2, 0, z * 2);
    plot.add(mesh);
    const lab = st.label(d, { size: 0.55 });
    lab.position.set(x * 2.95, 0.35, z * 2.95);
    plot.add(lab);
    zones.set(d, { mesh, mat });
  });
  const centre = new THREE.Mesh(tileGeo, keep(new THREE.MeshStandardMaterial({ color: '#e0e7ff', emissive: '#a5b4fc', emissiveIntensity: 0.3 })));
  plot.add(centre);

  // The house: walls, a pitched roof and a door on the east side.
  const house = new THREE.Group();
  const walls = new THREE.Mesh(keep(new THREE.BoxGeometry(3.4, 1.4, 3.4)), keep(new THREE.MeshStandardMaterial({ color: '#f5efe0', transparent: true, opacity: 0.35, roughness: 0.8 })));
  walls.position.y = 0.75;
  house.add(walls);
  const roof = new THREE.Mesh(keep(new THREE.ConeGeometry(2.7, 1.2, 4)), keep(new THREE.MeshStandardMaterial({ color: '#b45309', transparent: true, opacity: 0.55 })));
  roof.position.y = 2.05;
  roof.rotation.y = Math.PI / 4;
  house.add(roof);
  const door = new THREE.Mesh(keep(new THREE.BoxGeometry(0.05, 0.9, 0.6)), keep(new THREE.MeshStandardMaterial({ color: '#7c2d12' })));
  door.position.set(1.72, 0.5, 0);
  house.add(door);
  plot.add(house);

  const north = st.label('▲ North', { size: 0.6, color: '#ffd98a' });
  north.position.set(0, 0.5, -3.9);
  plot.add(north);

  let selected: VastuDirection = first.selected;
  const update = (d: VastuData) => {
    selected = d.selected;
    for (const [dir, z] of zones) {
      const c = d.best.includes(dir) ? COL.best : d.avoid.includes(dir) ? COL.avoid : COL.fine;
      z.mat.color.set(c);
      z.mat.emissive.set(c);
    }
  };

  st.onFrame((t) => {
    for (const [dir, z] of zones) {
      const on = dir === selected;
      z.mat.emissiveIntensity = on ? 0.6 + 0.4 * Math.sin(t * 4) : 0.2;
      z.mesh.position.y = on ? 0.12 + 0.06 * Math.sin(t * 4) : 0;
    }
  });

  update(first);
  return { update, dispose: st.dispose };
}
