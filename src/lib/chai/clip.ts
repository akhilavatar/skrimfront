/**
 * Chai Tapri Tycoon — sharing pictures. The clip plays the last part of your
 * rush hour again from your recorded taps (the rules are the same every
 * time) on a hidden upright canvas, in your stall's looks, with the last
 * cups poured in slow motion. The score card draws your tapri from the
 * street, with your chain of stalls under it. Nothing is uploaded unless the
 * player shares it.
 */
import type { Input } from '../arcade/inputs';
import { makeRunClip } from '../arcade/clip';
import type { Settings } from '../arcade/settings';
import type { ArcadeResult } from '../arcade/spec';
import { initState, replay, step, FPS, type ChaiLevel, type ChaiState } from './sim';
import { looksOf } from './looks';
import { loadChain } from './chain';

/** the longest clip: the last 45 seconds of a rush */
const MAX_CLIP = 45 * FPS;

export async function makeChaiClip(o: { level: ChaiLevel; inputs: Input[]; title: string; label: string; settings: Settings; onProgress(f: number): void }): Promise<Blob> {
  const W = 720, H = 1280;
  const gl = document.createElement('canvas'); gl.width = W; gl.height = H;
  const { create3D } = await import('./render3d');
  const by = new Map<number, string[]>();
  for (const i of o.inputs) { const a = by.get(i.f) ?? []; a.push(i.c); by.set(i.f, a); }
  const end = replay(o.level, o.inputs).f;
  const start = initState(o.level);
  while (!start.done && start.f < end - MAX_CLIP) step(o.level, start, by.get(start.f) ?? []);
  const f0 = start.f;
  const shifted = new Map<number, string[]>();
  for (const [f, cs] of by) if (f >= f0) shifted.set(f - f0, cs);
  const r3 = create3D(gl, o.level, { quality: 'medium', size: { w: W, h: H }, ...looksOf(o.settings.picks) });
  // each serve pours a glass, as in the game
  const draw = {
    render: (s: ChaiState, t: number) => { for (const e of s.ev) if (e.kind === 'serve' || e.kind === 'perfect') r3.pour(e.n, e.kind === 'perfect'); r3.render(s, t); },
    dispose: () => r3.dispose(),
  };
  return makeRunClip<ChaiState>({
    run: {
      init: () => structuredClone(start),
      step: (s, codes) => step(o.level, s, codes),
      done: (s) => s.done,
      frame: (s) => s.f - f0,
      slow: [Math.max(0, end - f0 - 150), end - f0 + 1],
      total: end - f0,
      draw,
    },
    gl, inputs: shifted, game: 'Chai Tapri Tycoon', title: o.title, label: o.label, accent: '#f59e0b', onProgress: o.onProgress,
  });
}

/** The score card's picture: your tapri from the street (in your looks), steam rising, and your chain of stalls under it. */
export function drawCard(g: CanvasRenderingContext2D, S: number, _l: ChaiLevel, r: ArcadeResult, s: Settings) {
  const lk = looksOf(s.picks);
  const cx = S / 2, top = 120, w = Math.min(560, S - 160);
  // awning in stripes
  const n = 8, sw = w / n;
  for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? lk.cloth[1] : lk.cloth[0]; g.fillRect(cx - w / 2 + i * sw, top, sw + 1, 70); }
  for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? lk.cloth[1] : lk.cloth[0]; g.beginPath(); g.arc(cx - w / 2 + i * sw + sw / 2, top + 70, sw / 2, 0, Math.PI); g.fill(); }
  // posts and the counter
  g.fillStyle = '#57534e'; g.fillRect(cx - w / 2 + 6, top + 70, 14, 240); g.fillRect(cx + w / 2 - 20, top + 70, 14, 240);
  g.fillStyle = lk.stall; g.fillRect(cx - w / 2 - 10, top + 250, w + 20, 150);
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(cx - w / 2 - 10, top + 250, w + 20, 14);
  // kettles and steam
  for (let k = 0; k < 3; k++) {
    const x = cx - 150 + k * 150;
    g.fillStyle = '#9ca3af'; g.beginPath(); g.ellipse(x, top + 225, 42, 30, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(248,250,252,0.35)';
    for (let p = 0; p < 4; p++) { g.beginPath(); g.arc(x + Math.sin(p * 1.7 + k) * 14, top + 175 - p * 34, 14 + p * 5, 0, Math.PI * 2); g.fill(); }
  }
  // the cups in a row
  for (let i = 0; i < 7; i++) { g.fillStyle = lk.cup; g.fillRect(cx - 200 + i * 62, top + 280, 34, 46); g.fillStyle = '#b45309'; g.fillRect(cx - 197 + i * 62, top + 290, 28, 30); }
  // your chain: one little stall for each place you've reached
  const c = loadChain();
  const m = Math.max(1, Math.min(10, c.stalls)), cw = Math.min(64, (S - 160) / 10);
  for (let i = 0; i < m; i++) {
    const x = cx - (m * (cw + 10)) / 2 + i * (cw + 10);
    g.fillStyle = lk.cloth[0]; g.fillRect(x, top + 440, cw, 16);
    g.fillStyle = lk.stall; g.fillRect(x + 4, top + 456, cw - 8, 30);
  }
  if (r.won) { g.fillStyle = '#fde68a'; g.font = 'bold 34px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('☕'.repeat(Math.max(1, r.stars)), cx, top + 540); }
}
