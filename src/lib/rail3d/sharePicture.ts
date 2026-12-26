/**
 * Skrim Rail 3D round R6 — a picture of the route for sharing. Drawn on the
 * phone (nothing is uploaded to make it): the route line with the boarding
 * and getting-off stations marked and the train where it is, with the
 * train's number and the stations written underneath. It never shows the
 * person's own place, the same rule as the journey link.
 *
 * 2.5D round 7: drawn with the plain 2D canvas (glow and soft shadows)
 * instead of three.js, so every phone and laptop can make it.
 */
import { layoutRibbon, type RibbonStop } from './ribbonMath';
import type { LonLat } from '../rail/geo';

export interface JourneyPictureData {
  key?: string;
  stops: RibbonStop[];
  routePoints: LonLat[] | null;
  stopKm: Array<number | null> | null;
  trainKm: number | null;
  nextCode?: string | null;
  nextTime?: string | null;
  hideTrain?: boolean;
  /** Stations to mark and label (boarding and getting off). */
  marks?: Array<{ code: string; text: string }>;
}

const SIZE = 1080;
const FOOT = 200;
const BG = '#0b0f14';
const FONT = '"Noto Sans", "Nirmala UI", sans-serif';

export async function journeyPicture(d: JourneyPictureData, title: string, subtitle: string): Promise<Blob> {
  const out = document.createElement('canvas');
  out.width = SIZE;
  out.height = SIZE + FOOT;
  const c = out.getContext('2d');
  if (!c) throw new Error('no picture');
  // Background with a soft vignette.
  c.fillStyle = BG;
  c.fillRect(0, 0, out.width, out.height);
  const vg = c.createRadialGradient(SIZE / 2, SIZE / 2, 80, SIZE / 2, SIZE / 2, SIZE * 0.7);
  vg.addColorStop(0, '#16212e');
  vg.addColorStop(1, BG);
  c.fillStyle = vg;
  c.fillRect(0, 0, SIZE, SIZE);

  // Route laid out in a square of 8 units round the middle; map to 860 px.
  const lay = layoutRibbon(d.stops, d.routePoints, d.stopKm, 8);
  const k = 860 / 8;
  const px = ([x, z]: [number, number]): [number, number] => [SIZE / 2 + x * k, SIZE / 2 + z * k + 20];

  const line = (width: number, colour: string, blur: number, dy = 0) => {
    if (lay.path.length < 2) return;
    c.save();
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.strokeStyle = colour;
    c.lineWidth = width;
    c.shadowColor = colour;
    c.shadowBlur = blur;
    c.beginPath();
    lay.path.forEach((p, i) => { const [x, y] = px(p); if (i) c.lineTo(x, y + dy); else c.moveTo(x, y + dy); });
    c.stroke();
    c.restore();
  };
  line(22, 'rgba(0,0,0,0.55)', 0, 10); // shadow under the track
  line(16, 'rgba(0,240,255,0.35)', 30);
  line(6, '#00F0FF', 12);

  // Stations: small raised dots; marked ones larger with their label.
  const last = d.stops.length - 1;
  d.stops.forEach((s, i) => {
    const pos = lay.stops[i];
    if (!pos) return;
    const [x, y] = px(pos);
    const mark = d.marks?.find((m) => m.code === s.code);
    const end = i === 0 || i === last;
    const r = mark ? 16 : end ? 11 : 6;
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.5)';
    c.beginPath(); c.arc(x, y + 5, r, 0, Math.PI * 2); c.fill();
    c.fillStyle = mark ? '#B026FF' : end ? '#00F0FF' : '#cbd5e1';
    c.shadowColor = c.fillStyle;
    c.shadowBlur = mark ? 24 : 6;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    c.restore();
    if (mark) {
      c.save();
      c.font = `bold 34px ${FONT}`;
      c.textAlign = 'center';
      c.lineWidth = 8;
      c.strokeStyle = BG;
      c.strokeText(`${mark.text}: ${s.name}`, x, y - 30, 600);
      c.fillStyle = '#ffffff';
      c.fillText(`${mark.text}: ${s.name}`, x, y - 30, 600);
      c.restore();
    }
  });

  // The train, glowing where it is.
  if (!d.hideTrain && d.trainKm !== null) {
    const [x, y] = px(lay.at(d.trainKm));
    c.save();
    c.fillStyle = '#ffffff';
    c.shadowColor = '#00F0FF';
    c.shadowBlur = 40;
    c.beginPath(); c.arc(x, y, 18, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  // Footer and name.
  c.fillStyle = '#00F0FF';
  c.fillRect(0, SIZE, SIZE, 6);
  c.textAlign = 'left';
  c.fillStyle = '#ffffff';
  c.font = `bold 54px ${FONT}`;
  c.fillText(title, 48, SIZE + 86, SIZE - 96);
  c.fillStyle = 'rgba(229,231,235,0.85)';
  c.font = `38px ${FONT}`;
  c.fillText(subtitle, 48, SIZE + 150, SIZE - 96);
  c.textAlign = 'right';
  c.fillStyle = '#B026FF';
  c.font = `bold 34px ${FONT}`;
  c.fillText('Skrim Rail', SIZE - 48, 64);
  return await new Promise<Blob>((resolve, reject) => out.toBlob((b) => (b ? resolve(b) : reject(new Error('no picture'))), 'image/png'));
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
