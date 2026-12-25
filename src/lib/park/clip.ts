/**
 * Gaadi Park Karo — sharing pictures. The clip plays your whole park again
 * from your recorded moves (the rules are the same every time), seen from
 * straight above like a parking camera, on a hidden upright canvas, in your
 * car's paint, with the last moments in slow motion. The score card draws
 * the spot from above with your car in it. Nothing is uploaded unless the
 * player shares it.
 */
import type { Input } from '../arcade/inputs';
import { makeRunClip } from '../arcade/clip';
import type { Settings } from '../arcade/settings';
import type { ArcadeResult } from '../arcade/spec';
import { initState, replay, step, FPS, type ParkLevel, type ParkState } from './sim';
import { carBox, corners, CAR_HL, CAR_HW, type Box } from '../road/car';
import { looksOf } from './looks';

/** the longest clip: the last 100 seconds of a long park */
const MAX_CLIP = 100 * FPS;

export async function makeParkClip(o: { level: ParkLevel; inputs: Input[]; title: string; label: string; settings: Settings; onProgress(f: number): void }): Promise<Blob> {
  const W = 720, H = 1280;
  const gl = document.createElement('canvas'); gl.width = W; gl.height = H;
  const { create3D } = await import('./render3d');
  const by = new Map<number, string[]>();
  for (const i of o.inputs) { const a = by.get(i.f) ?? []; a.push(i.c); by.set(i.f, a); }
  const end = replay(o.level, o.inputs).f;
  // a very long park starts the clip partway through
  const start = initState(o.level);
  while (!start.done && start.f < end - MAX_CLIP) step(o.level, start, by.get(start.f) ?? []);
  const f0 = start.f;
  const shifted = new Map<number, string[]>();
  for (const [f, cs] of by) if (f >= f0) shifted.set(f - f0, cs);
  const r3 = create3D(gl, o.level, { quality: 'medium', size: { w: W, h: H }, view: 'top', ...looksOf(o.settings.picks) });
  return makeRunClip<ParkState>({
    run: {
      init: () => structuredClone(start),
      step: (s, codes) => step(o.level, s, codes),
      done: (s) => s.done,
      frame: (s) => s.f - f0,
      slow: [Math.max(0, end - f0 - 120), end - f0 + 1],
      total: end - f0,
      draw: r3,
    },
    gl, inputs: shifted, game: 'Gaadi Park Karo', title: o.title, label: o.label, accent: '#f97316', onProgress: o.onProgress,
  });
}

/** The score card's picture: the spot from above, the cars and things around it, and your car in the spot. */
export function drawCard(g: CanvasRenderingContext2D, S: number, l: ParkLevel, r: ArcadeResult, paint: string) {
  const boxes: Box[] = [l.spot, ...l.obstacles];
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const b of boxes) for (const [x, z] of corners(b)) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
  // keep the picture close around the spot
  const cx = l.spot.x, cz = l.spot.z, R = 7;
  minX = Math.max(minX, cx - R); maxX = Math.min(maxX, cx + R); minZ = Math.max(minZ, cz - R); maxZ = Math.min(maxZ, cz + R);
  const sc = Math.min((S - 160) / Math.max(1, maxX - minX), 480 / Math.max(1, maxZ - minZ));
  const X = (x: number) => S / 2 + (x - (minX + maxX) / 2) * sc;
  const Y = (z: number) => 300 + (z - (minZ + maxZ) / 2) * sc;
  const poly = (b: Box, fill: string, stroke?: string) => {
    const c = corners(b);
    g.beginPath(); c.forEach(([x, z], i) => (i ? g.lineTo(X(x), Y(z)) : g.moveTo(X(x), Y(z)))); g.closePath();
    g.fillStyle = fill; g.fill();
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = 6; g.stroke(); }
  };
  g.save();
  g.beginPath(); g.rect(60, 40, S - 120, 520); g.clip();
  g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(60, 40, S - 120, 520);
  poly(l.spot, 'rgba(34,197,94,0.25)', '#f8fafc');
  const col: Record<string, string> = { car: '#94a3b8', scooter: '#ef4444', kerb: '#d6d3d1', wall: '#a8a29e', pillar: '#d4d4d8', cow: '#f5f5f4', person: '#60a5fa', cart: '#a16207', plant: '#16a34a', puddle: 'rgba(30,58,138,0.6)' };
  for (const o of l.obstacles) poly(o, col[o.kind] ?? '#9ca3af');
  // your car: in the spot when you parked, where you started when you didn't
  poly(r.won ? { ...l.spot, hl: CAR_HL, hw: CAR_HW } : carBox(l.start), paint, '#111827');
  g.restore();
}
