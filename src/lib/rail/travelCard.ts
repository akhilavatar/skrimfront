/**
 * Skrim Rail live-map round 6 — the yearly travel card: a 1080 x 1350 picture
 * drawn on the phone. It shows totals and a sketch of the trips. Station
 * names are only on it when the person asks for them.
 */
import type { Trip } from '../railApi';
import { bend, sketch, totalsOf } from './travelLog';

export interface CardWords { title: string; km: string; trips: string; stations: string; hours: string; longest: string | null; demo: string | null }

const FONT = '"Noto Sans", "Nirmala UI", system-ui, sans-serif';

export async function travelCard(trips: Trip[], words: CardWords): Promise<Blob> {
  const W = 1080;
  const H = 1350;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  if (!g) throw new Error('no picture');
  const sum = totalsOf(trips);
  const back = g.createLinearGradient(0, 0, W, H);
  back.addColorStop(0, '#1A0B33');
  back.addColorStop(0.55, '#0A0A14');
  back.addColorStop(1, '#03222B');
  g.fillStyle = back;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,.14)';
  g.lineWidth = 3;
  g.beginPath(); g.roundRect(36, 36, W - 72, H - 72, 48); g.stroke();

  g.textBaseline = 'alphabetic';
  g.fillStyle = '#00F0FF';
  g.font = `800 34px ${FONT}`;
  g.fillText('SKRIM RAIL', 84, 118);
  if (words.demo) { g.textAlign = 'right'; g.fillStyle = '#FCD34D'; g.fillText(words.demo, W - 84, 118); g.textAlign = 'left'; }
  g.fillStyle = '#FFFFFF';
  g.font = `900 78px ${FONT}`;
  g.fillText(words.title, 84, 208, W - 168);

  // the sketch of trips
  const box = { x: 84, y: 250, w: W - 168, h: 590 };
  g.fillStyle = 'rgba(255,255,255,.04)';
  g.beginPath(); g.roundRect(box.x, box.y, box.w, box.h, 36); g.fill();
  const lines = sketch(trips, box.w, box.h, 70);
  g.lineCap = 'round';
  for (const [width, colour, blur] of [[14, 'rgba(176,38,255,.35)', 26], [5, '#00F0FF', 10]] as Array<[number, string, number]>) {
    g.strokeStyle = colour;
    g.lineWidth = width;
    g.shadowColor = colour;
    g.shadowBlur = blur;
    for (const l of lines) {
      const m = bend(l.from, l.to);
      g.beginPath();
      g.moveTo(box.x + l.from[0], box.y + l.from[1]);
      g.quadraticCurveTo(box.x + m[0], box.y + m[1], box.x + l.to[0], box.y + l.to[1]);
      g.stroke();
    }
  }
  g.shadowBlur = 0;
  for (const l of lines) for (const p of [l.from, l.to]) { g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(box.x + p[0], box.y + p[1], 9, 0, Math.PI * 2); g.fill(); }

  // totals
  g.fillStyle = '#FFFFFF';
  g.font = `900 150px ${FONT}`;
  const big = sum.km.toLocaleString('en-IN');
  g.fillText(big, 84, 1010, 700);
  const wide = Math.min(700, g.measureText(big).width);
  g.fillStyle = '#B9C2D6';
  g.font = `700 50px ${FONT}`;
  g.fillText(words.km, 84 + wide + 24, 1010, W - 168 - wide - 24);
  const cols: Array<[string, string]> = [[String(sum.trips), words.trips], [String(sum.stations), words.stations], [String(Math.round(sum.minutes / 60)), words.hours]];
  cols.forEach(([n, w], i) => {
    const x = 84 + i * 310;
    g.fillStyle = '#FFFFFF';
    g.font = `900 70px ${FONT}`;
    g.fillText(n, x, 1124, 280);
    g.fillStyle = '#B9C2D6';
    g.font = `600 34px ${FONT}`;
    g.fillText(w, x, 1172, 280);
  });
  if (words.longest) { g.fillStyle = '#E5E7EB'; g.font = `600 36px ${FONT}`; g.fillText(words.longest, 84, 1254, W - 168); }
  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('no picture'))), 'image/png'));
}
