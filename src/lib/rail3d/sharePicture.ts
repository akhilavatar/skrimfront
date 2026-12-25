/**
 * Skrim Rail 3D round R6 — a picture of the 3D route for sharing. Drawn on
 * the phone (nothing is uploaded to make it): the route line with the
 * boarding and getting-off stations marked and the train where it is, with
 * the train's number and the stations written underneath. It never shows
 * the person's own place, the same rule as the journey link.
 */
import * as THREE from 'three';
import { createStage } from '../jyotish3d/base';
import { buildRibbon, RAIL_BG, type RibbonData } from './ribbon';

const SIZE = 1080;
const FOOT = 200;

export async function journeyPicture(d: RibbonData, title: string, subtitle: string): Promise<Blob> {
  const gl = document.createElement('canvas');
  gl.width = SIZE;
  gl.height = SIZE;
  const st = createStage(gl, { camera: [0, 7.8, 7.2], look: [0, 0, 0.2], bg: RAIL_BG, stars: false, preserveDrawingBuffer: true });
  try {
    st.renderer.setPixelRatio(1);
    st.renderer.setSize(SIZE, SIZE, false);
    st.camera.aspect = 1;
    st.camera.updateProjectionMatrix();
    const g = new THREE.Group();
    st.scene.add(g);
    buildRibbon(st, g, d);
    st.renderer.render(st.scene, st.camera);

    const out = document.createElement('canvas');
    out.width = SIZE;
    out.height = SIZE + FOOT;
    const c = out.getContext('2d')!;
    c.fillStyle = RAIL_BG;
    c.fillRect(0, 0, out.width, out.height);
    c.drawImage(gl, 0, 0);
    c.fillStyle = '#00F0FF';
    c.fillRect(0, SIZE, SIZE, 6);
    c.textAlign = 'left';
    c.fillStyle = '#ffffff';
    c.font = 'bold 54px "Noto Sans", "Nirmala UI", sans-serif';
    c.fillText(title, 48, SIZE + 86, SIZE - 96);
    c.fillStyle = 'rgba(229,231,235,0.85)';
    c.font = '38px "Noto Sans", "Nirmala UI", sans-serif';
    c.fillText(subtitle, 48, SIZE + 150, SIZE - 96);
    c.textAlign = 'right';
    c.fillStyle = '#B026FF';
    c.font = 'bold 34px "Noto Sans", sans-serif';
    c.fillText('Skrim Rail', SIZE - 48, 64);
    return await new Promise<Blob>((resolve, reject) => out.toBlob((b) => (b ? resolve(b) : reject(new Error('no picture'))), 'image/png'));
  } finally {
    st.dispose();
  }
}

/** Share the picture from the phone, or save it when sharing files isn't possible. */
export async function sharePicture(blob: Blob, fileName: string, text: string): Promise<'shared' | 'saved'> {
  const file = new File([blob], fileName, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    await nav.share({ files: [file], text, title: 'Skrim Rail' });
    return 'shared';
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'saved';
}
