/**
 * Gully Cricket Super Over — a clip of your best shot (round 10: any hit, not
 * only a six) and a still picture of it for the score card, made on the phone. Not a
 * screen recording: the ball and the shot are worked out again from the
 * over (the rules are the same every time) and drawn into a hidden upright
 * canvas, then recorded. The six flies in slow motion, seen by the same
 * cameras as the game (high and wide as it sails over the end house). Nothing is uploaded
 * unless the player shares the clip.
 */
import { canMakeClips, clipMimeType } from '../awaaz/clip';
import { afterHit, arrivalOf, flightOf, hitTime, incoming, RUNUP, type OverDef, type Outcome } from './sim';
import type { KitLook, Renderer, View } from './view';
import { loadLefty } from './settings';

export { canMakeClips };
const SLOW = 0.45;
/** Sixes fly in slow motion; other shots play a little slowed. */
export const slowFor = (o: Outcome) => (o.how === 'six' ? SLOW : 0.75);
/** The big word on the clip: 6!, 4!, or the runs. */
export const clipLabel = (o: Outcome) => (o.runs >= 4 ? `${o.runs}!` : `${o.runs}`);

export interface ShotRef { over: OverDef; index: number; outcome: Outcome; look?: KitLook }

/** What the lane looks like `t` seconds into the ball (the same rules as the game). */
function shotView(o: ShotRef, t: number, hitAt: number): View {
  const d = o.over.deliveries[o.index];
  const slow = slowFor(o.outcome);
  const v: View = { t, ball: null, bowler: t / RUNUP, swing: 0, loading: o.outcome.loft && t < hitAt && t > hitAt - 0.5, glass: null, stumpsDown: false, catcher: null };
  if (t < hitAt) {
    if (t >= RUNUP) v.ball = incoming(d, Math.min(1, (t - RUNUP) / flightOf(d)), o.over.ball);
  } else {
    const dt = Math.min(hitTime(o.outcome), (t - hitAt) * slow);
    v.ball = afterHit(o.outcome, d, dt);
    v.swing = Math.min(1, (t - hitAt) / 0.18);
    v.cheer = dt > hitTime(o.outcome) * 0.6;
    // the camera follows the ball, and the pigeons fly off the roofs for a six
    v.hit = { how: o.outcome.how, runs: o.outcome.runs, out: o.outcome.out, t: dt, dur: hitTime(o.outcome), angle: o.outcome.angle };
  }
  return v;
}

async function laneFor(canvas: HTMLCanvasElement, o: ShotRef, w: number, h: number): Promise<Renderer> {
  try {
    const { create3D } = await import('./render3d');
    return create3D(canvas, o.over, { quality: 'medium', kit: o.look, size: { w, h }, lefty: loadLefty() });
  } catch {
    const { create2D } = await import('./render2d');
    return create2D(canvas, o.over, o.look, { w, h }, loadLefty());
  }
}

/** A still picture of the shot, just after the bat meets the ball, for the score card (wide, 16:9). */
export async function shotPicture(o: ShotRef): Promise<HTMLCanvasElement> {
  const W = 960, H = 540;
  const gl = document.createElement('canvas'); gl.width = W; gl.height = H;
  const renderer = await laneFor(gl, o, W, H);
  const d = o.over.deliveries[o.index];
  const hitAt = arrivalOf(d) + (o.outcome.err ?? 0);
  // a few frames so the camera settles on the shot, then the picture
  const at = hitAt + Math.min(0.5, hitTime(o.outcome) * 0.35) / slowFor(o.outcome);
  for (let k = 8; k >= 0; k--) { try { renderer.render(shotView(o, at - k * 0.05, hitAt)); } catch { /* keep going */ } }
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  out.getContext('2d')!.drawImage(gl, 0, 0, W, H);
  renderer.dispose();
  return out;
}

/** The clip of the shot (kept under its old name for the six). */
export const makeSixClip = (o: Parameters<typeof makeShotClip>[0]) => makeShotClip(o);

export async function makeShotClip(o: ShotRef & { title: string; label: string; onProgress?: (f: number) => void }): Promise<Blob> {
  const mime = clipMimeType();
  if (!mime) throw new Error('Clips are not possible in this browser.');
  const W = 720, H = 1280;
  const gl = document.createElement('canvas'); gl.width = W; gl.height = H;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const ctx = out.getContext('2d')!;
  const renderer = await laneFor(gl, o, W, H);
  const d = o.over.deliveries[o.index];
  const hitAt = arrivalOf(d) + (o.outcome.err ?? 0);
  const start = RUNUP - 0.7, flyFor = hitTime(o.outcome) / slowFor(o.outcome), total = hitAt - start + flyFor + 0.8;

  const stream = (out as HTMLCanvasElement & { captureStream(fps?: number): MediaStream }).captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_500_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise<void>((res) => { rec.onstop = () => res(); });
  rec.start(250);
  await new Promise<void>((resolve) => {
    let first = 0;
    const frame = (now: number) => {
      if (!first) first = now;
      const el = (now - first) / 1000;
      const t = start + el;
      const v = shotView(o, t, hitAt);
      try { renderer.render(v); } catch { /* keep going */ }
      ctx.drawImage(gl, 0, 0, W, H);
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, W, 96);
      ctx.fillStyle = '#fde68a'; ctx.font = 'bold 36px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillText('Gully Cricket', 28, 60);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 30px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.fillText(o.title.slice(0, 24), W - 28, 58);
      if (t >= hitAt + 0.3) { ctx.fillStyle = '#fde047'; ctx.font = '900 110px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(o.label, W / 2, H * 0.3); }
      o.onProgress?.(Math.min(1, el / total));
      if (el >= total) { resolve(); return; }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  rec.stop();
  await done;
  stream.getTracks().forEach((tr) => tr.stop());
  renderer.dispose();
  return new Blob(chunks, { type: mime.split(';')[0] });
}
