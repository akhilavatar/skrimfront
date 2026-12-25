/**
 * Gaganyaan Docking — sharing pictures. The clip plays your whole docking
 * again from your recorded moves (the rules are the same every time), from
 * the chase view behind the capsule, on a hidden upright canvas, in your
 * capsule's colours, with the last moments before contact in slow motion.
 * The score card draws the docking port head-on and a speed meter. Nothing
 * is uploaded unless the player shares it.
 */
import type { Input } from '../arcade/inputs';
import { makeRunClip } from '../arcade/clip';
import type { Settings } from '../arcade/settings';
import type { ArcadeResult } from '../arcade/spec';
import { initState, replay, step, FPS, CAPTURE_SPEED, type DockLevel, type DockState } from './sim';
import { looksOf } from './looks';

/** the longest clip: the last 100 seconds of a long docking */
const MAX_CLIP = 100 * FPS;

export async function makeDockClip(o: { level: DockLevel; inputs: Input[]; title: string; label: string; settings: Settings; onProgress(f: number): void }): Promise<Blob> {
  const W = 720, H = 1280;
  const gl = document.createElement('canvas'); gl.width = W; gl.height = H;
  const { create3D } = await import('./render3d');
  const by = new Map<number, string[]>();
  for (const i of o.inputs) { const a = by.get(i.f) ?? []; a.push(i.c); by.set(i.f, a); }
  const end = replay(o.level, o.inputs).f;
  // a very long docking starts the clip partway through
  const start = initState(o.level);
  while (!start.done && start.f < end - MAX_CLIP) step(o.level, start, by.get(start.f) ?? []);
  const f0 = start.f;
  const shifted = new Map<number, string[]>();
  for (const [f, cs] of by) if (f >= f0) shifted.set(f - f0, cs);
  const r3 = create3D(gl, o.level, { quality: 'medium', size: { w: W, h: H }, view: 'chase', ...looksOf(o.settings.picks) });
  return makeRunClip<DockState>({
    run: {
      init: () => structuredClone(start),
      step: (s, codes) => step(o.level, s, codes),
      done: (s) => s.done,
      frame: (s) => s.f - f0,
      slow: [Math.max(0, end - f0 - 150), end - f0 + 1],
      total: end - f0,
      draw: r3,
    },
    gl, inputs: shifted, game: 'Gaganyaan Docking', title: o.title, label: o.label, accent: '#f97316', onProgress: o.onProgress,
  });
}

/** The score card's picture: the docking port head-on with its cross, your capsule's ring over it, and a speed meter. */
export function drawCard(g: CanvasRenderingContext2D, S: number, r: ArcadeResult, paint: string, band: string) {
  const cx = S / 2, cy = 270, R = 170;
  g.save();
  // stars
  g.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 40; i++) { const x = 70 + ((i * 97) % (S - 140)), y = 50 + ((i * 53) % 460); g.fillRect(x, y, 2, 2); }
  // the port: a grey ring with latches and a cross
  g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fillStyle = '#334155'; g.fill();
  g.lineWidth = 14; g.strokeStyle = '#94a3b8'; g.stroke();
  g.fillStyle = '#facc15';
  for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; g.beginPath(); g.arc(cx + Math.cos(a) * (R - 26), cy + Math.sin(a) * (R - 26), 10, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = r.won ? '#22c55e' : '#f8fafc'; g.lineWidth = 6;
  g.beginPath(); g.moveTo(cx - 60, cy); g.lineTo(cx + 60, cy); g.moveTo(cx, cy - 60); g.lineTo(cx, cy + 60); g.stroke();
  // your capsule's nose ring: on the port when you docked, set aside when you didn't
  const ox = r.won ? 0 : 120, oy = r.won ? 0 : -60;
  g.beginPath(); g.arc(cx + ox, cy + oy, R * 0.62, 0, Math.PI * 2); g.lineWidth = 18; g.strokeStyle = paint; g.stroke();
  g.beginPath(); g.arc(cx + ox, cy + oy, R * 0.62 + 12, 0, Math.PI * 2); g.lineWidth = 6; g.strokeStyle = band; g.stroke();
  // speed meter: green up to the capture speed
  const mx = 110, my = 500, mw = S - 220, max = CAPTURE_SPEED * 100 * 1.5;
  g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(mx, my, mw, 18);
  g.fillStyle = 'rgba(34,197,94,0.55)'; g.fillRect(mx, my, (mw * CAPTURE_SPEED * 100) / max, 18);
  if (r.won) { const v = Math.min(max, r.x); g.fillStyle = '#f8fafc'; g.fillRect(mx + (mw * v) / max - 4, my - 10, 8, 38); }
  g.restore();
}
