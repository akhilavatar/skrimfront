/**
 * India Unbound — a clip of the best fight in the case, made on the phone
 * (round 21). Not a screen recording: the fight is played again from the
 * presses made, drawn into a hidden upright canvas and recorded. Nothing is
 * uploaded unless the player shares it.
 */
import { canMakeClips, clipMimeType } from '../awaaz/clip';
import { input, newFight, step, type FightEvent } from './fight/sim';
import type { FightRecord } from './fight/record';

export { canMakeClips };
/** Seconds of the fight in a clip: the end of it. */
export const CLIP_SECONDS = 12;
const DT = 1 / 60;

export async function makeFightClip(o: { rec: FightRecord; title: string; blood: boolean; onProgress?: (f: number) => void }): Promise<Blob> {
  const mime = clipMimeType();
  if (!mime) throw new Error('Clips are not possible in this browser.');
  const W = 720, H = 1280;
  // the 3D view sizes itself from the page, so the hidden canvas sits off screen at half size
  const gl = document.createElement('canvas');
  Object.assign(gl.style, { position: 'fixed', left: '-10000px', top: '0', width: `${W / 2}px`, height: `${H / 2}px` });
  document.body.appendChild(gl);
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const ctx = out.getContext('2d')!;
  const { createFight } = await import('./fight/render3d');
  const r = createFight(gl, o.rec.district, { quality: 'medium', blood: o.blood });
  const f = newFight(o.rec.foes, o.rec.seed, o.rec.easy, o.rec.moves);
  const byStep = new Map<number, FightRecord['inputs'][number][1][]>();
  for (const [at, i] of o.rec.inputs) byStep.set(at, [...(byStep.get(at) ?? []), i]);
  const play = (k: number): FightEvent[] => { const ev: FightEvent[] = []; for (const i of byStep.get(k) ?? []) ev.push(...input(f, i)); ev.push(...step(f, DT)); return ev; };
  const startStep = Math.max(0, o.rec.steps - Math.round(CLIP_SECONDS / DT));
  let k = 0;
  for (; k < startStep && !f.over; k++) r.update(f, play(k));
  const stream = (out as HTMLCanvasElement & { captureStream(fps?: number): MediaStream }).captureStream(30);
  const recd = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_500_000 });
  const chunks: Blob[] = [];
  recd.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise<void>((res) => { recd.onstop = () => res(); });
  recd.start(250);
  await new Promise<void>((resolve) => {
    let lastT = 0, acc = 0, tail = 0;
    const frame = (now: number) => {
      const dt = lastT ? Math.min(0.1, (now - lastT) / 1000) : 0; lastT = now;
      acc += dt;
      while (acc >= DT && k < o.rec.steps && !f.over) { r.update(f, play(k++)); acc -= DT; }
      try { r.render(dt); } catch { /* keep going */ }
      ctx.drawImage(gl, 0, 0, W, H);
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, 0, W, 96);
      ctx.fillStyle = '#fbbf24'; ctx.font = 'bold 40px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillText('India Unbound', 32, 60);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 28px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.fillText(o.title.slice(0, 26), W - 32, 58);
      o.onProgress?.(Math.min(1, (k - startStep) / Math.max(1, o.rec.steps - startStep)));
      if (k >= o.rec.steps || f.over) tail += dt;
      if (tail > 1.4) { resolve(); return; }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  recd.stop();
  await done;
  stream.getTracks().forEach((t) => t.stop());
  r.dispose();
  gl.remove();
  return new Blob(chunks, { type: mime.split(';')[0] });
}
