/**
 * Chandrayaan Rover Run — sharing pictures. The clip plays your whole drive
 * again from your recorded moves (the rules are the same every time), from
 * the map view above, so your wheel tracks draw themselves across the Moon,
 * on a hidden upright canvas, in your rover's colours, with the last moments
 * in slow motion. The score card draws the drive's map: the lander, the
 * samples, boulders, craters, slopes and shadows. Nothing is uploaded unless
 * the player shares it.
 */
import type { Input } from '../arcade/inputs';
import { makeRunClip } from '../arcade/clip';
import type { Settings } from '../arcade/settings';
import type { ArcadeResult } from '../arcade/spec';
import { initState, replay, step, FPS, type RoverLevel, type RoverState } from './sim';
import { looksOf } from './looks';

/** the longest clip: the last 100 seconds of a long drive */
const MAX_CLIP = 100 * FPS;

export async function makeRoverClip(o: { level: RoverLevel; inputs: Input[]; title: string; label: string; settings: Settings; onProgress(f: number): void }): Promise<Blob> {
  const W = 720, H = 1280;
  const gl = document.createElement('canvas'); gl.width = W; gl.height = H;
  const { create3D } = await import('./render3d');
  const by = new Map<number, string[]>();
  for (const i of o.inputs) { const a = by.get(i.f) ?? []; a.push(i.c); by.set(i.f, a); }
  const end = replay(o.level, o.inputs).f;
  // a very long drive starts the clip partway through
  const start = initState(o.level);
  while (!start.done && start.f < end - MAX_CLIP) step(o.level, start, by.get(start.f) ?? []);
  const f0 = start.f;
  const shifted = new Map<number, string[]>();
  for (const [f, cs] of by) if (f >= f0) shifted.set(f - f0, cs);
  const r3 = create3D(gl, o.level, { quality: 'medium', size: { w: W, h: H }, view: 'top', ...looksOf(o.settings.picks) });
  return makeRunClip<RoverState>({
    run: {
      init: () => structuredClone(start),
      step: (s, codes) => step(o.level, s, codes),
      done: (s) => s.done,
      frame: (s) => s.f - f0,
      slow: [Math.max(0, end - f0 - 120), end - f0 + 1],
      total: end - f0,
      draw: r3,
    },
    gl, inputs: shifted, game: 'Chandrayaan Rover Run', title: o.title, label: o.label, accent: '#f59e0b', onProgress: o.onProgress,
  });
}

/** The score card's picture: the drive's map from above, with samples ticked off when you got home. */
export function drawCard(g: CanvasRenderingContext2D, S: number, l: RoverLevel, r: ArcadeResult, body: string) {
  let R = 8;
  for (const p of l.samples) R = Math.max(R, Math.abs(p.x) + 3, Math.abs(p.z) + 3);
  const sc = Math.min((S - 160) / (2 * R), 480 / (2 * R));
  const X = (x: number) => S / 2 + x * sc, Y = (z: number) => 300 - z * sc;
  const dot = (x: number, z: number, rad: number, fill: string, stroke?: string) => { g.beginPath(); g.arc(X(x), Y(z), rad, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); if (stroke) { g.lineWidth = 4; g.strokeStyle = stroke; g.stroke(); } };
  g.save();
  g.beginPath(); g.rect(60, 40, S - 120, 520); g.clip();
  g.fillStyle = 'rgba(161,161,170,0.18)'; g.fillRect(60, 40, S - 120, 520);
  for (const zn of l.zones) {
    const rad = zn.r * sc;
    if (zn.kind === 'shadow') dot(zn.x, zn.z, rad, 'rgba(30,41,59,0.75)');
    if (zn.kind === 'dust') dot(zn.x, zn.z, rad, 'rgba(214,211,209,0.25)');
    if (zn.kind === 'slope') dot(zn.x, zn.z, rad, 'rgba(245,158,11,0.12)', 'rgba(245,158,11,0.7)');
    if (zn.kind === 'steep') dot(zn.x, zn.z, rad, 'rgba(24,24,27,0.85)', '#a1a1aa');
    if (zn.kind === 'rock') dot(zn.x, zn.z, Math.max(4, rad), '#71717a');
  }
  dot(0, 0, 3 * sc, 'rgba(34,197,94,0.18)', '#22c55e');
  g.fillStyle = '#d4a017'; g.fillRect(X(0) - 10, Y(0) - 10, 20, 20);
  for (const p of l.samples) {
    dot(p.x, p.z, 9, p.ice ? '#7dd3fc' : '#f97316', '#fff');
    if (r.won) { g.strokeStyle = '#052e16'; g.lineWidth = 4; g.beginPath(); g.moveTo(X(p.x) - 5, Y(p.z)); g.lineTo(X(p.x) - 1, Y(p.z) + 4); g.lineTo(X(p.x) + 6, Y(p.z) - 5); g.stroke(); }
  }
  // your rover, home when you got there, at the start otherwise
  g.fillStyle = body; g.strokeStyle = '#111827'; g.lineWidth = 3;
  const rx = X(r.won ? 1.5 : l.start.x), ry = Y(r.won ? 1.5 : l.start.z);
  g.fillRect(rx - 9, ry - 12, 18, 24); g.strokeRect(rx - 9, ry - 12, 18, 24);
  g.restore();
}
