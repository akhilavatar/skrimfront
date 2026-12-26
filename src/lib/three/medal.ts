/**
 * 3D round I2 — a badge as a 3D medal: a metal rim in the badge's colour, the
 * badge's icon on both faces. It turns for a few seconds, then rests (drag to
 * turn it again). With `drop`, it falls in with a bounce first (the
 * "you earned a badge" moment).
 */
import * as THREE from 'three';
import { createStage, easeOutBack, clamp01 } from './stage';
import type { SceneHandle } from '../../components/jyotish/Scene3D';

export interface MedalData { icon: string; color: string; drop?: boolean }

/** Seconds the medal keeps turning on its own before it rests. */
export const MEDAL_SPIN_S = 4;

export function create(canvas: HTMLCanvasElement, first: MedalData): SceneHandle<MedalData> {
  const st = createStage(canvas, { camera: [0, 0, 4.2], look: [0, 0, 0], stars: false, bg: '#0c0c16' });
  const { scene, keep } = st;
  const color = new THREE.Color(first.color || '#B026FF');

  const rimMat = keep(new THREE.MeshStandardMaterial({ color, metalness: 0.9, roughness: 0.25, emissive: color.clone().multiplyScalar(0.15) }));
  const face = st.canvasTexture(256, 256, (g) => {
    const grd = g.createRadialGradient(128, 110, 20, 128, 128, 128);
    grd.addColorStop(0, '#2a2440');
    grd.addColorStop(1, '#100c1e');
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    g.font = '130px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(first.icon, 128, 140);
  });
  const faceMat = keep(new THREE.MeshStandardMaterial({ map: face, roughness: 0.6, metalness: 0.2 }));
  const seg = st.lowEnd ? 32 : 64;

  const medal = new THREE.Group();
  // Cylinder faces point along y; turn it so a face looks at the camera.
  const body = new THREE.Mesh(keep(new THREE.CylinderGeometry(1.2, 1.2, 0.18, seg)), [rimMat, faceMat, faceMat]);
  body.rotation.x = Math.PI / 2;
  medal.add(body);
  const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(1.2, 0.09, 12, seg)), rimMat);
  medal.add(ring);
  scene.add(medal);
  st.turntable(medal);

  let t0: number | null = null;
  st.onFrame((t) => {
    if (t0 === null) t0 = t;
    const time = t - t0;
    if (first.drop) {
      const k = easeOutBack(clamp01(time / 0.7));
      medal.position.y = (1 - k) * 3;
      medal.scale.setScalar(0.4 + 0.6 * clamp01(time / 0.7));
    }
    if (time < MEDAL_SPIN_S) {
      // Slow down smoothly to a stop.
      const left = 1 - time / MEDAL_SPIN_S;
      medal.rotation.y += 0.05 * left * 4;
      return true;
    }
    return false;
  });

  return { update: () => st.invalidate(), reset: () => st.resetView(), dispose: () => st.dispose() };
}
