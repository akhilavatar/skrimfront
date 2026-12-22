/**
 * Jyotish Mitra round 45 — the KP Prashna wheel of 249 numbers.
 *
 * KP divides the zodiac into 249 parts: each of the 27 Nakshatras is split
 * into nine sub-parts in proportion to the Vimshottari years, starting from
 * the Nakshatra's own lord, and the parts that cross a sign's edge are split
 * there. Number 1 starts at 0° Aries. The wheel spins and stops at the
 * number the person chose; each sign has its own colour.
 */
import * as THREE from 'three';
import { createStage, easeInOut } from './base';
import type { SceneHandle } from '../../components/jyotish/Scene3D';

import { kpParts } from './kpMath';

const SIGN_COLOURS = ['#ef4444', '#16a34a', '#eab308', '#e2e8f0', '#f97316', '#65a30d', '#ec4899', '#b91c1c', '#a855f7', '#334155', '#0ea5e9', '#14b8a6'];

export interface KpWheelData { number: number | null }

export function create(canvas: HTMLCanvasElement, first: KpWheelData): SceneHandle<KpWheelData> {
  const st = createStage(canvas, { camera: [0, 6.2, 5.2], look: [0, 0, 0.4] });
  const { scene, keep } = st;
  const parts = kpParts();
  const wheel = new THREE.Group();
  scene.add(wheel);
  const R1 = 1.6;
  const R2 = 3.4;

  const pick = keep(new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffd98a', emissiveIntensity: 1.5 }));
  const mats = SIGN_COLOURS.map((c) => keep(new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.12, roughness: 0.5, side: THREE.DoubleSide })));
  const meshes = parts.map((p) => {
    const a0 = (p.start * Math.PI) / 180;
    const a1 = (p.end * Math.PI) / 180;
    const geo = keep(new THREE.RingGeometry(R1, R2, 1, 1, a0, Math.max(0.0005, a1 - a0 - 0.002)));
    const m = new THREE.Mesh(geo, mats[p.sign - 1]);
    m.rotation.x = -Math.PI / 2;
    wheel.add(m);
    return m;
  });
  // Sign names round the outside.
  const NAMES = ['Ari', 'Tau', 'Gem', 'Can', 'Leo', 'Vir', 'Lib', 'Sco', 'Sag', 'Cap', 'Aqu', 'Pis'];
  NAMES.forEach((n, i) => {
    const a = ((i * 30 + 15) * Math.PI) / 180;
    const l = st.label(n, { size: 0.45 });
    l.position.set(Math.cos(a) * (R2 + 0.45), 0.1, -Math.sin(a) * (R2 + 0.45));
    wheel.add(l);
  });
  const hub = new THREE.Mesh(keep(new THREE.CylinderGeometry(R1 - 0.05, R1 - 0.05, 0.12, 48)), keep(new THREE.MeshStandardMaterial({ color: '#141a4a', metalness: 0.4, roughness: 0.4 })));
  wheel.add(hub);
  const pointer = new THREE.Mesh(keep(new THREE.ConeGeometry(0.22, 0.5, 4)), keep(new THREE.MeshStandardMaterial({ color: '#ffd98a', emissive: '#d4af37', emissiveIntensity: 1 })));
  pointer.rotation.x = Math.PI / 2;
  pointer.position.set(0, 0.25, R2 + 0.35);
  scene.add(pointer);
  const numLabel = st.label('', { size: 0.8, color: '#ffd98a' });
  numLabel.position.set(0, 0.4, 0);
  scene.add(numLabel);

  let from = 0;
  let to = 0;
  let t0 = -10;
  let now = 0;
  let current: number | null = null;
  let shown: THREE.Mesh | null = null;

  const setNumberLabel = (text: string) => {
    const old = numLabel.material as THREE.SpriteMaterial;
    const fresh = st.label(text, { size: 0.8, color: '#ffd98a' });
    numLabel.material = fresh.material;
    old.dispose();
  };

  const update = (d: KpWheelData) => {
    if (d.number === current) return;
    current = d.number;
    if (shown) { const i = meshes.indexOf(shown); shown.material = mats[parts[i].sign - 1]; shown.position.y = 0; }
    shown = null;
    if (!d.number) { setNumberLabel(''); return; }
    const p = parts[d.number - 1];
    shown = meshes[d.number - 1];
    shown.material = pick;
    shown.position.y = 0.08;
    // The pointer sits at +z (angle -90° in the ring's frame); turn the wheel so the part's middle faces it, after two full turns.
    const mid = ((p.start + p.end) / 2) * (Math.PI / 180);
    from = wheel.rotation.y;
    const target = -Math.PI / 2 - mid;
    let goal = target;
    while (goal < from + Math.PI * 4) goal += Math.PI * 2;
    to = goal;
    t0 = now;
    setNumberLabel(String(d.number));
  };

  st.onFrame((t) => {
    now = t;
    const e = Math.min(1, (t - t0) / 2.6);
    if (e < 1) wheel.rotation.y = from + (to - from) * easeInOut(e);
    else if (t0 > 0) wheel.rotation.y = to;
    if (shown) (shown.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.1 + 0.4 * Math.sin(t * 5);
  });

  update(first);
  return { update, dispose: st.dispose };
}
