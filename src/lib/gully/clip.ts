/**
 * Gully Cricket Super Over — a clip of your six, made on the phone. Not a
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

export async function makeSixClip(o: { over: OverDef; index: number; outcome: Outcome; look?: KitLook; title: string; label: string; onProgress?: (f: number) => void }): Promise<Blob> {
  const mime = clipMimeType();
  if (!mime) throw new Error('Clips are not possible in this browser.');
  const W = 720, H = 1280;
  const gl = document.createElement('canvas'); gl.width = W; gl.height = H;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const ctx = out.getContext('2d')!;
  let renderer: Renderer;
  try {
    const { create3D } = await import('./render3d');
    renderer = create3D(gl, o.over, { quality: 'medium', kit: o.look, size: { w: W, h: H }, lefty: loadLefty() });
  } catch {
    const { create2D } = await import('./render2d');
    renderer = create2D(gl, o.over, o.look, { w: W, h: H }, loadLefty());
  }
  const d = o.over.deliveries[o.index];
  const hitAt = arrivalOf(d) + (o.outcome.err ?? 0);
  const start = RUNUP - 0.7, flyFor = hitTime(o.outcome) / SLOW, total = hitAt - start + flyFor + 0.8;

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
      const v: View = { t, ball: null, bowler: t / RUNUP, swing: 0, loading: o.outcome.loft && t < hitAt && t > hitAt - 0.5, glass: null, stumpsDown: false, catcher: null };
      if (t < hitAt) {
        if (t >= RUNUP) v.ball = incoming(d, Math.min(1, (t - RUNUP) / flightOf(d)), o.over.ball);
      } else {
        const dt = Math.min(hitTime(o.outcome), (t - hitAt) * SLOW);
        v.ball = afterHit(o.outcome, d, dt);
        v.swing = Math.min(1, (t - hitAt) / 0.18);
        v.cheer = dt > hitTime(o.outcome) * 0.6;
        // the camera follows the six up and over, and the pigeons fly off the roofs
        v.hit = { how: o.outcome.how, runs: o.outcome.runs, out: o.outcome.out, t: dt, dur: hitTime(o.outcome), angle: o.outcome.angle };
      }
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
