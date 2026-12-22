/**
 * Jyotish Mitra round 45 — the Lo Shu number grid in 3D. The nine squares
 * stand in the traditional order (4 9 2 / 3 5 7 / 8 1 6). Numbers that appear
 * in the date of birth rise and glow, as many times as they appear; missing
 * numbers stay dark. The birth and destiny numbers get a gold ring.
 */
import * as THREE from 'three';
import { createStage } from './base';
import type { SceneHandle } from '../../components/jyotish/Scene3D';

import { LOSHU_ORDER, type LoShuData } from './loshuMath';

export function create(canvas: HTMLCanvasElement, first: LoShuData): SceneHandle<LoShuData> {
  const st = createStage(canvas, { camera: [0, 6.5, 6.5], look: [0, 0, 0] });
  const { scene, keep } = st;
  const board = new THREE.Group();
  board.rotation.x = -0.12;
  scene.add(board);
  st.turntable(board, { tilt: true, auto: 0.12 });

  const base = new THREE.Mesh(keep(new THREE.BoxGeometry(5.4, 0.2, 5.4)), keep(new THREE.MeshStandardMaterial({ color: '#141a4a', roughness: 0.4, metalness: 0.3 })));
  base.position.y = -0.15;
  board.add(base);

  const tiles: Array<{ n: number; mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; lab: THREE.Sprite; ring: THREE.Mesh; goal: number }> = [];
  const ringGeo = keep(new THREE.TorusGeometry(0.78, 0.05, 12, 48));
  const ringMat = keep(new THREE.MeshStandardMaterial({ color: '#ffd98a', emissive: '#d4af37', emissiveIntensity: 1.2 }));
  LOSHU_ORDER.forEach((n, i) => {
    const x = (i % 3) - 1;
    const z = Math.floor(i / 3) - 1;
    const mat = keep(new THREE.MeshStandardMaterial({ color: '#2b2f6b', emissive: '#7c3aed', emissiveIntensity: 0, roughness: 0.35 }));
    const mesh = new THREE.Mesh(keep(new THREE.BoxGeometry(1.5, 0.3, 1.5)), mat);
    mesh.position.set(x * 1.7, 0.1, z * 1.7);
    board.add(mesh);
    const lab = st.label(String(n), { size: 0.9 });
    lab.position.set(x * 1.7, 0.9, z * 1.7);
    board.add(lab);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x * 1.7, 0.3, z * 1.7);
    ring.visible = false;
    board.add(ring);
    tiles.push({ n, mesh, mat, lab, ring, goal: 0 });
  });

  const update = (d: LoShuData) => {
    for (const t of tiles) {
      const c = d.counts[t.n] ?? 0;
      t.goal = c;
      t.mat.color.set(c ? '#5b3fd6' : '#1f2350');
      t.ring.visible = t.n === d.birth || t.n === d.destiny;
      (t.lab.material as THREE.SpriteMaterial).opacity = c ? 1 : 0.35;
    }
  };

  st.onFrame((time, dt) => {
    for (const t of tiles) {
      const h = t.goal ? 0.3 + t.goal * 0.35 : 0.15;
      t.mesh.scale.y += (h / 0.3 - t.mesh.scale.y) * Math.min(1, dt * 4);
      t.mesh.position.y = (0.3 * t.mesh.scale.y) / 2 - 0.05;
      t.lab.position.y = 0.3 * t.mesh.scale.y + 0.45;
      t.mat.emissiveIntensity = t.goal ? 0.6 + 0.25 * Math.sin(time * 2 + t.n) : 0;
      t.ring.position.y = 0.3 * t.mesh.scale.y + 0.02;
      t.ring.rotation.z = time * 0.8;
    }
  });

  update(first);
  return { update, dispose: st.dispose };
}
