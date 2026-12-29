/**
 * Kheti Duniya — a square picture of your farm to share in a chat, on Vibes or
 * anywhere: your plot from above, and how far you have come. Drawn on the
 * phone; nothing is sent until you share it.
 */
import { cropOf } from './crops';
import type { Bed } from './farm';
import { PLOT } from './map';

export interface CardInfo { title: string; region: string; lines: string[]; beds: Bed[]; footer: string }

export async function farmCard(o: CardInfo): Promise<Blob> {
  const S = 1080;
  const cv = document.createElement('canvas');
  cv.width = S; cv.height = S;
  const g = cv.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, S);
  bg.addColorStop(0, '#fde68a'); bg.addColorStop(1, '#84cc16');
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  g.fillStyle = 'rgba(17,20,15,0.82)'; g.beginPath(); g.roundRect(60, 60, S - 120, S - 120, 48); g.fill();
  g.fillStyle = '#ffffff'; g.textAlign = 'center';
  g.font = 'bold 64px system-ui, sans-serif'; g.fillText(`🌾 ${o.title}`, S / 2, 170);
  g.font = '36px system-ui, sans-serif'; g.fillStyle = '#d9f99d'; g.fillText(o.region, S / 2, 225);
  // the plot, 6 by 4 beds
  const cell = 120, x0 = (S - cell * PLOT.w) / 2, y0 = 280;
  o.beds.forEach((b, i) => {
    const x = x0 + (i % PLOT.w) * cell, y = y0 + Math.floor(i / PLOT.w) * cell;
    g.fillStyle = b.mulch ? '#d6b98c' : b.water > 50 ? '#6b2f12' : '#b45309';
    g.beginPath(); g.roundRect(x + 6, y + 6, cell - 12, cell - 12, 16); g.fill();
    if (b.plant) {
      const c = cropOf(b.plant.crop);
      g.font = `${Math.round(30 + 40 * b.plant.growth)}px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
      g.fillText(c.emoji, x + cell / 2, y + cell / 2 + 20);
    }
  });
  g.fillStyle = '#ffffff'; g.font = '40px system-ui, sans-serif';
  o.lines.forEach((l, k) => g.fillText(l, S / 2, 830 + k * 56));
  g.fillStyle = 'rgba(255,255,255,0.6)'; g.font = '30px system-ui, sans-serif'; g.fillText(o.footer, S / 2, S - 90);
  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('no picture'))), 'image/png'));
}
