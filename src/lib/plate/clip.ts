/**
 * Shaadi Plate Stack — a clip of your walk to the table (your tallest tower,
 * or your best collapse), made on the phone. Not a screen recording: the
 * plate is played again from your recorded taps (the rules are the same
 * every time) and drawn into a hidden upright canvas, then recorded. Spills
 * play in slow motion. Nothing is uploaded unless the player shares it.
 */
import { canMakeClips, clipMimeType } from '../awaaz/clip';
import { FPS, initState, replay, step, type Input, type PlateDef } from './sim';
import type { RenderOptions } from './render3d';

export { canMakeClips };

export async function makePlateClip(o: { plate: PlateDef; inputs: Input[]; title: string; label: string; look?: RenderOptions['outfit']; onProgress?: (f: number) => void }): Promise<Blob> {
  const mime = clipMimeType();
  if (!mime) throw new Error('Clips are not possible in this browser.');
  const W = 720, H = 1280;
  const gl = document.createElement('canvas'); gl.width = W; gl.height = H;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const ctx = out.getContext('2d')!;
  const { create3D } = await import('./render3d');
  const renderer = create3D(gl, o.plate, { quality: 'medium', size: { w: W, h: H }, outfit: o.look });

  // play the plate quietly up to the last dish, then film the rest: the last drops and the walk
  const by = new Map<number, Input[]>();
  for (const i of o.inputs) { const a = by.get(i.f) ?? []; a.push(i); by.set(i.f, a); }
  const st = initState(o.plate);
  const lastDrop = o.inputs.filter((i) => i.a === 'd').reduce((m, i) => Math.max(m, i.f), 0);
  const from = Math.max(0, lastDrop - 3 * FPS);
  while (st.f < from && !st.done) step(o.plate, st, by.get(st.f) ?? []);
  const endGuess = Math.max(1, replay(o.plate, o.inputs).f - from);

  const stream = (out as HTMLCanvasElement & { captureStream(fps?: number): MediaStream }).captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_500_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise<void>((res) => { rec.onstop = () => res(); });
  rec.start(250);
  await new Promise<void>((resolve) => {
    let last = 0, acc = 0, t = 0, slowUntil = 0, tail = 0, seen = st.log.length;
    const frame = (now: number) => {
      if (!last) last = now;
      const dt = Math.min(0.1, (now - last) / 1000); last = now; t += dt;
      acc += dt * (t < slowUntil ? 0.35 : 1);
      while (acc >= 1 / FPS && !st.done) { step(o.plate, st, by.get(st.f) ?? []); acc -= 1 / FPS; }
      for (; seen < st.log.length; seen++) if (st.log[seen].what === 'spill' || st.log[seen].what === 'roll') slowUntil = t + 1;
      try { renderer.render(st, t); } catch { /* keep going */ }
      ctx.drawImage(gl, 0, 0, W, H);
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, W, 96);
      ctx.fillStyle = '#fde68a'; ctx.font = 'bold 34px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillText('Shaadi Plate Stack', 28, 60);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 28px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.fillText(o.title.slice(0, 22), W - 28, 58);
      if (st.done) { tail += dt; ctx.fillStyle = '#fde047'; ctx.font = '900 84px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(o.label.slice(0, 16), W / 2, H * 0.28); }
      o.onProgress?.(Math.min(1, st.done ? 0.9 + tail / 15 : (st.f - from) / endGuess));
      if (tail >= 1.5 || t > 40) { resolve(); return; }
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
