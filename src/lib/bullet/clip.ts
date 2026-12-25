/**
 * Bullet Train Sprint — a clip of your run, made on the phone: the station
 * is driven again from your recorded lever changes (the rules are the same
 * every time) and drawn into a hidden upright canvas. The last few seconds
 * before the train stops play in slow motion. Nothing is uploaded unless the
 * player shares it.
 */
import { byFrame, type Input } from '../arcade/inputs';
import { makeRunClip } from '../arcade/clip';
import type { Settings } from '../arcade/settings';
import { initState, replay, step, type BulletState, type LineDef } from './sim';
import { paintOf } from './paints';

export async function makeBulletClip(o: { level: LineDef; inputs: Input[]; title: string; label: string; settings: Settings; onProgress(f: number): void }): Promise<Blob> {
  const W = 720, H = 1280;
  const gl = document.createElement('canvas'); gl.width = W; gl.height = H;
  const { create3D } = await import('./render3d');
  const draw = create3D(gl, o.level, { quality: 'medium', size: { w: W, h: H }, paint: paintOf(o.settings.picks.paint) });
  const whole = replay(o.level, o.inputs);
  // slow motion for the last 3 seconds before the end (the final stop, or the moment it went wrong)
  const end = whole.f;
  return makeRunClip<BulletState>({
    run: {
      init: () => initState(o.level),
      step: (s, codes) => step(o.level, s, codes),
      done: (s) => s.done,
      frame: (s) => s.f,
      slow: [Math.max(0, end - 180), end + 1],
      total: end,
      draw,
    },
    gl, inputs: byFrame(o.inputs), game: 'Bullet Train Sprint', title: o.title, label: o.label, accent: '#38bdf8', onProgress: o.onProgress,
  });
}

/** The score card's picture: the train at the platform, nose on the mark. */
export function drawCard(g: CanvasRenderingContext2D, S: number, paint: { body: string; stripe: string; nose: string }) {
  g.fillStyle = '#d6d3d1'; g.fillRect(80, 420, S - 160, 40);
  g.fillStyle = '#facc15'; g.fillRect(80, 418, S - 160, 6);
  g.fillStyle = '#22c55e'; g.fillRect(S / 2 + 196, 400, 10, 60);
  // three cars and a long nose
  g.fillStyle = paint.body; g.fillRect(140, 250, 560, 150);
  g.beginPath(); g.moveTo(700, 250); g.quadraticCurveTo(900, 260, 906, 400); g.lineTo(700, 400); g.closePath(); g.fill();
  g.fillStyle = paint.stripe; g.fillRect(140, 340, 700, 20);
  g.fillStyle = '#1e293b'; for (let x = 170; x < 680; x += 90) g.fillRect(x, 280, 60, 40);
  g.beginPath(); g.moveTo(730, 270); g.quadraticCurveTo(840, 280, 860, 330); g.lineTo(730, 330); g.closePath(); g.fill();
  g.fillStyle = '#334155'; for (let x = 160; x < 860; x += 140) { g.beginPath(); g.arc(x, 405, 18, 0, Math.PI * 2); g.fill(); }
}
