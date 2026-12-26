/**
 * 3D round C1 — the Daily Missions reward chest.
 *
 * Shown only after the server has added the coins (the claim already
 * succeeded). The chest drops in, the lid opens, coins rise, and the exact
 * amount appears. Then drawing stops. A tap jumps straight to the end.
 * Never random, never for sale: it only shows what was already given.
 */
import * as THREE from 'three';
import { createStage } from './stage';
import type { SceneHandle } from '../../components/jyotish/Scene3D';
import { chestPose, coinCount, coinSpot, CHEST_DONE_AT } from './chestMath';

export interface ChestData { coins: number; label: string; big?: boolean }

export function create(canvas: HTMLCanvasElement, first: ChestData): SceneHandle<ChestData> & { skip(): void } {
  const st = createStage(canvas, { camera: [0, 2.4, 6.4], look: [0, 0.7, 0], stars: false, bg: '#15121f' });
  const { scene, keep } = st;

  const wood = keep(new THREE.MeshStandardMaterial({ color: 0x7a3e1d, roughness: 0.75 }));
  const gold = keep(new THREE.MeshStandardMaterial({ color: 0xffc93c, metalness: 0.85, roughness: 0.3, emissive: 0x4a3200, emissiveIntensity: 0.4 }));
  const inside = keep(new THREE.MeshStandardMaterial({ color: 0xffd76a, emissive: 0xffb800, emissiveIntensity: 0.9 }));

  const chest = new THREE.Group();
  scene.add(chest);
  const w = first.big ? 2.8 : 2.4;
  // Base with two gold bands and a glowing inside.
  const base = new THREE.Mesh(keep(new THREE.BoxGeometry(w, 1.2, 1.6)), wood);
  base.position.y = 0.6;
  chest.add(base);
  const glow = new THREE.Mesh(keep(new THREE.BoxGeometry(w - 0.2, 0.05, 1.4)), inside);
  glow.position.y = 1.18;
  chest.add(glow);
  for (const x of [-w / 2 + 0.35, w / 2 - 0.35]) {
    const band = new THREE.Mesh(keep(new THREE.BoxGeometry(0.16, 1.24, 1.64)), gold);
    band.position.set(x, 0.6, 0);
    chest.add(band);
  }
  // Lid on a hinge along the back top edge.
  const hinge = new THREE.Group();
  hinge.position.set(0, 1.2, -0.8);
  chest.add(hinge);
  const lid = new THREE.Mesh(keep(new THREE.BoxGeometry(w + 0.06, 0.36, 1.66)), wood);
  lid.position.set(0, 0.18, 0.8);
  hinge.add(lid);
  const lock = new THREE.Mesh(keep(new THREE.BoxGeometry(0.34, 0.3, 0.08)), gold);
  lock.position.set(0, 0.05, 1.66);
  hinge.add(lock);

  const light = new THREE.PointLight(0xffc24a, 0, 8);
  light.position.set(0, 1.6, 0.4);
  scene.add(light);

  // Coins.
  const coinGeo = keep(new THREE.CylinderGeometry(0.24, 0.24, 0.06, st.lowEnd ? 16 : 28));
  const n = Math.min(16, coinCount(first.coins) + (first.big ? 4 : 0));
  const coins: THREE.Mesh[] = [];
  for (let i = 0; i < n; i++) {
    const c = new THREE.Mesh(coinGeo, gold);
    c.rotation.x = Math.PI / 2;
    c.visible = false;
    scene.add(c);
    coins.push(c);
  }

  const label = st.label(first.label, { size: 0.8, color: '#ffd76a' });
  label.position.set(0, 3.1, 0);
  (label.material as THREE.SpriteMaterial).opacity = 0;
  scene.add(label);

  let t0: number | null = null;
  let offset = 0;
  st.onFrame((t) => {
    if (t0 === null) t0 = t;
    const time = t - t0 + offset;
    const p = chestPose(time);
    chest.scale.setScalar(Math.max(0.001, p.scale));
    hinge.rotation.x = p.lid;
    light.intensity = 2.2 * Math.min(1, -p.lid / 1.9);
    coins.forEach((c, i) => {
      const [x, y, z] = coinSpot(i, n);
      c.visible = p.rise > 0;
      c.position.set(x * p.rise, 0.9 + (y - 0.9) * p.rise, z * p.rise);
      c.rotation.z = time * 3 + i;
    });
    (label.material as THREE.SpriteMaterial).opacity = p.label;
    return time < CHEST_DONE_AT;
  });

  return {
    update: (d: ChestData) => {
      const old = label.material as THREE.SpriteMaterial;
      label.material = st.label(d.label, { size: 0.8, color: '#ffd76a' }).material;
      (label.material as THREE.SpriteMaterial).opacity = old.opacity;
      old.dispose();
      st.invalidate();
    },
    skip: () => { offset = CHEST_DONE_AT + 1; st.invalidate(); },
    dispose: () => st.dispose(),
  };
}
