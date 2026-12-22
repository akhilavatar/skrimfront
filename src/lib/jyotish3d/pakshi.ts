/**
 * Jyotish Mitra round 45 — the five birds of Pancha Pakshi (vulture, owl,
 * crow, cock and peacock) flying round a ring that stands for the day, with
 * the Sun or Moon moving across it at the local time. The person's own birth
 * bird flies higher, larger and glowing. This picture shows the five birds
 * and the time of day only; it does not claim each bird's activity.
 */
import * as THREE from 'three';
import { createStage } from './base';
import type { SceneHandle } from '../../components/jyotish/Scene3D';

export const BIRDS = ['vulture', 'owl', 'crow', 'cock', 'peacock'] as const;
const COLOURS: Record<string, string> = { vulture: '#a16207', owl: '#78716c', crow: '#1f2937', cock: '#dc2626', peacock: '#0ea5e9' };

export interface PakshiData { bird: string | null }

export function create(canvas: HTMLCanvasElement, first: PakshiData): SceneHandle<PakshiData> {
  const st = createStage(canvas, { camera: [0, 5, 8], look: [0, 0.6, 0] });
  const { scene, keep } = st;
  const world = new THREE.Group();
  scene.add(world);
  st.turntable(world);

  const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(3.2, 0.04, 8, 128)), keep(new THREE.MeshStandardMaterial({ color: '#a5b4fc', emissive: '#6366f1', emissiveIntensity: 0.8 })));
  ring.rotation.x = Math.PI / 2;
  world.add(ring);

  // The Sun by day, the Moon by night, along an arc over the ring.
  const sky = new THREE.Mesh(keep(new THREE.SphereGeometry(0.32, 24, 16)), keep(new THREE.MeshStandardMaterial({ color: '#fde68a', emissive: '#f59e0b', emissiveIntensity: 1.4 })));
  world.add(sky);

  const bodyGeo = keep(new THREE.SphereGeometry(0.22, 16, 12));
  const wingGeo = keep(new THREE.BoxGeometry(0.55, 0.03, 0.18));
  const tailGeo = keep(new THREE.ConeGeometry(0.1, 0.35, 8));
  const birds = BIRDS.map((name, i) => {
    const g = new THREE.Group();
    const mat = keep(new THREE.MeshStandardMaterial({ color: COLOURS[name], emissive: COLOURS[name], emissiveIntensity: 0.15, roughness: 0.5 }));
    const body = new THREE.Mesh(bodyGeo, mat);
    body.scale.set(1, 0.85, 1.4);
    g.add(body);
    const lw = new THREE.Mesh(wingGeo, mat);
    lw.position.set(-0.3, 0.05, 0);
    const rw = new THREE.Mesh(wingGeo, mat);
    rw.position.set(0.3, 0.05, 0);
    g.add(lw, rw);
    const tail = new THREE.Mesh(tailGeo, mat);
    tail.rotation.x = Math.PI / 2;
    tail.position.z = -0.38;
    g.add(tail);
    const lab = st.label(name.charAt(0).toUpperCase() + name.slice(1), { size: 0.4 });
    lab.position.y = 0.55;
    g.add(lab);
    world.add(g);
    return { name, g, mat, lw, rw, phase: (i / BIRDS.length) * Math.PI * 2 };
  });

  let mine: string | null = first.bird;
  const update = (d: PakshiData) => { mine = d.bird; };

  st.onFrame((t) => {
    const now = new Date();
    const dayFrac = (now.getHours() * 60 + now.getMinutes()) / 1440;
    const a = dayFrac * Math.PI * 2 - Math.PI / 2;
    sky.position.set(Math.cos(a) * 4.2, 1.2 + Math.sin(a + Math.PI / 2) * 1.6, Math.sin(a) * 1.2);
    const isDay = now.getHours() >= 6 && now.getHours() < 18;
    (sky.material as THREE.MeshStandardMaterial).color.set(isDay ? '#fde68a' : '#e0e7ff');
    (sky.material as THREE.MeshStandardMaterial).emissive.set(isDay ? '#f59e0b' : '#a5b4fc');
    for (const b of birds) {
      const own = b.name === mine;
      const ang = b.phase + t * 0.35;
      b.g.position.set(Math.cos(ang) * 3.2, (own ? 1.3 : 0.6) + Math.sin(t * 2 + b.phase) * 0.12, Math.sin(ang) * 3.2);
      b.g.rotation.y = -ang;
      const flap = Math.sin(t * (own ? 10 : 7) + b.phase) * 0.6;
      b.lw.rotation.z = flap;
      b.rw.rotation.z = -flap;
      const s = own ? 1.6 : 1;
      b.g.scale.set(s, s, s);
      b.mat.emissiveIntensity = own ? 0.6 + 0.3 * Math.sin(t * 3) : 0.12;
    }
  });

  return { update, dispose: st.dispose };
}
