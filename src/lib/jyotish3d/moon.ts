/**
 * 3D round J7 — today's Moon. A cratered Moon lit from the Sun's side at the
 * angle the Tithi gives (12° per Tithi), so the lit part matches the day's
 * phase as seen from India (waxing lit on the right). Drag to turn.
 */
import * as THREE from 'three';
import { createStage } from './base';
import type { SceneHandle } from '../../components/jyotish/Scene3D';
import { elongationForTithi } from './moonDashaMath';

export interface MoonData { tithi: number; label: string }

export function create(canvas: HTMLCanvasElement, first: MoonData): SceneHandle<MoonData> {
  const st = createStage(canvas, { camera: [0, 0, 5.2], look: [0, 0, 0] });
  const { scene, keep } = st;
  // The stage's soft lights would light the dark side; keep only a faint fill.
  scene.children.forEach((c: THREE.Object3D) => { const l = c as THREE.Light; if (l.isLight) l.intensity = 0.04; });
  // Craters drawn once onto a texture (a fixed pattern, not random each time).
  const tex = st.canvasTexture(512, 256, (g) => {
    g.fillStyle = '#b9b5ad';
    g.fillRect(0, 0, 512, 256);
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 160; i++) {
      const x = rnd() * 512;
      const y = rnd() * 256;
      const r = 2 + rnd() * rnd() * 22;
      g.fillStyle = `rgba(${90 + rnd() * 40},${88 + rnd() * 40},${84 + rnd() * 40},${0.35 + rnd() * 0.3})`;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  });
  const moon = new THREE.Mesh(keep(new THREE.SphereGeometry(1.5, st.lowEnd ? 32 : 64, st.lowEnd ? 16 : 32)), keep(new THREE.MeshStandardMaterial({ map: tex, roughness: 1 })));
  scene.add(moon);
  st.turntable(moon);
  const sun = new THREE.DirectionalLight(0xfff4dc, 2.6);
  scene.add(sun);
  const label = st.label('', { size: 0.45, color: '#ffd98a' });
  label.position.set(0, -2.05, 0);
  scene.add(label);

  let shown = '';
  const update = (d: MoonData) => {
    const e = (elongationForTithi(d.tithi) * Math.PI) / 180;
    // Camera looks down −z; the Sun sits behind the Moon at new Moon and
    // behind the viewer at full Moon, coming round from the right while waxing.
    sun.position.set(Math.sin(e) * 10, 0, -Math.cos(e) * 10);
    if (d.label !== shown) {
      const old = label.material as THREE.SpriteMaterial;
      label.material = st.label(d.label, { size: 0.45, color: '#ffd98a' }).material;
      old.dispose();
      shown = d.label;
    }
    st.invalidate();
  };
  update(first);
  st.onFrame(() => false);
  return { update, reset: () => st.resetView(), dispose: () => st.dispose() };
}
