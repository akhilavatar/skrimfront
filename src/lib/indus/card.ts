/**
 * Indus Seal Decoder — the score card's picture: the puzzle's board with
 * only its starting seals, balances and trade routes, never the answer, so a
 * friend can try the same puzzle without it being spoiled. There is no clip
 * for this game, because a clip of a solve would give the answer away.
 */
import type { ArcadeResult } from '../arcade/spec';
import type { IndusLevel } from './sim';
import { SEAL_PATHS } from './glyphs';

// older phones have no roundRect: fall back to a plain rectangle
const rr = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => { if (typeof g.roundRect === 'function') g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };

export function drawCard(g: CanvasRenderingContext2D, S: number, l: IndusLevel, _r: ArcadeResult) {
  const n = l.n, size = Math.min(500, S - 160), cell = size / n, x0 = (S - size) / 2, y0 = 60;
  g.fillStyle = '#7c2d12'; g.beginPath(); rr(g, x0 - 14, y0 - 14, size + 28, size + 28, 24); g.fill();
  const at = (i: number) => [x0 + (i % n) * cell + cell / 2, y0 + Math.floor(i / n) * cell + cell / 2];
  // trade routes under the tags
  g.strokeStyle = 'rgba(250,204,21,0.55)'; g.lineWidth = cell * 0.16; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const c of l.clues) if (c.kind === 'route') { g.beginPath(); c.cells.forEach((i, k) => { const [x, y] = at(i); if (k) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); }
  for (let i = 0; i < n * n; i++) {
    const x = x0 + (i % n) * cell, y = y0 + Math.floor(i / n) * cell;
    const v = l.givens[i];
    g.fillStyle = v ? '#a16207' : '#e7c9a0'; g.beginPath(); rr(g, x + 4, y + 4, cell - 8, cell - 8, 10); g.fill();
    if (v) {
      const s = (cell - 22) / 100;
      g.save(); g.translate(x + 11, y + 11); g.scale(s, s);
      g.fillStyle = '#57534e'; g.beginPath(); rr(g, 4, 4, 92, 92, 14); g.fill();
      g.strokeStyle = '#e7e5e4'; g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round';
      g.stroke(new Path2D(SEAL_PATHS[l.seals[v - 1] % SEAL_PATHS.length]));
      g.restore();
    }
  }
  // balance signs, pointing to the lighter tag
  g.font = `bold ${Math.round(cell * 0.32)}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const c of l.clues) if (c.kind === 'gt') {
    const [ax, ay] = at(c.a), [bx, by] = at(c.b);
    const mx = (ax + bx) / 2, my = (ay + by) / 2;
    g.fillStyle = '#7c2d12'; g.beginPath(); g.arc(mx, my, cell * 0.2, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fef3c7'; g.fillText(bx > ax ? '›' : bx < ax ? '‹' : by > ay ? '⌄' : '⌃', mx, my + 1);
  }
}
