/**
 * Bharat 2047 City Builder — sharing pictures. The clip plays your city
 * being built again from your recorded moves (the rules are the same every
 * time), each building rising as it was placed, on a hidden upright canvas,
 * in your picked looks, ending on the finished city. Long pauses between
 * moves are skipped. The score card draws your city from above, block by
 * block. Nothing is uploaded unless the player shares it.
 */
import type { Input } from '../arcade/inputs';
import { makeRunClip } from '../arcade/clip';
import type { Settings } from '../arcade/settings';
import { initState, replay, step, WATER, GREEN, FLOOD, OLD, FACTORY, type CityLevel, type CityState } from './sim';
import { looksOf } from './looks';

/** moves are replayed half a second apart, whatever the pauses were, so a slow build still makes a short clip */
const GAP = 30;

export function squeeze(inputs: Input[]): Input[] {
  const out: Input[] = [];
  let f = 10, last = -1;
  for (const i of inputs) { if (i.f !== last) { if (last >= 0) f += GAP; last = i.f; } out.push({ f, c: i.c }); }
  return out;
}

export async function makeCityClip(o: { level: CityLevel; inputs: Input[]; title: string; label: string; settings: Settings; onProgress(f: number): void }): Promise<Blob> {
  const W = 720, H = 1280;
  const gl = document.createElement('canvas'); gl.width = W; gl.height = H;
  const { create3D } = await import('./render3d');
  const moves = squeeze(o.inputs);
  const by = new Map<number, string[]>();
  for (const i of moves) { const a = by.get(i.f) ?? []; a.push(i.c); by.set(i.f, a); }
  const end = replay(o.level, moves).f + 90;
  const r3 = create3D(gl, o.level, { quality: 'medium', size: { w: W, h: H }, ...looksOf(o.settings.picks) });
  return makeRunClip<CityState>({
    run: {
      init: () => initState(o.level),
      // the city keeps showing for a moment after it is finished, so the camera can circle it
      step: (s, codes) => { if (s.done) { s.f++; return; } step(o.level, s, codes); },
      done: (s) => s.f >= end,
      frame: (s) => s.f,
      slow: [Math.max(0, end - 90), end + 1],
      total: end,
      draw: r3,
    },
    gl, inputs: by, game: 'Bharat 2047 City Builder', title: o.title, label: o.label, accent: '#16a34a', onProgress: o.onProgress,
  });
}

const COL: Record<string, string> = { h: '#f97316', s: '#facc15', c: '#f8fafc', p: '#22c55e', e: '#1e40af', m: '#2563eb', w: '#7dd3fc', t: '#a855f7' };
/** The score card's picture: the map from above, ground first, then every block in its colour. */
export function drawCard(g: CanvasRenderingContext2D, S: number, l: CityLevel, grid: string[]) {
  const size = Math.min((S - 160) / l.n, 480 / l.n), x0 = (S - size * l.n) / 2, y0 = 60 + (480 - size * l.n) / 2;
  g.save();
  for (let i = 0; i < l.n * l.n; i++) {
    const x = x0 + (i % l.n) * size, y = y0 + Math.floor(i / l.n) * size, gr = l.ground[i];
    g.fillStyle = gr === WATER ? '#38bdf8' : gr === GREEN ? '#4d7c0f' : gr === FLOOD ? '#b6c98a' : gr === OLD ? '#b45309' : gr === FACTORY ? '#57534e' : '#a3c77a';
    g.fillRect(x + 2, y + 2, size - 4, size - 4);
    const b = grid[i];
    if (b) { g.fillStyle = COL[b]; const p = size * 0.18; g.fillRect(x + p, y + p, size - 2 * p, size - 2 * p); }
  }
  g.restore();
}
/** the last city you finished, kept for its score card (the card is drawn after the result shows) */
let last: { key: string; grid: string[] } | null = null;
const keyOf = (l: CityLevel) => `${l.id}:${l.seed}:${l.n}`;
export function rememberCity(l: CityLevel, grid: string[]) { last = { key: keyOf(l), grid: grid.slice() }; }
export const lastGridFor = (l: CityLevel) => (last && last.key === keyOf(l) ? last.grid : l.ground.map(() => ''));
