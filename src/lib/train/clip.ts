/**
 * Local Train Rush — a clip of your squeeze in (or your funniest fail), made
 * on the phone. Not a screen recording: the station is played again from your
 * recorded moves (the rules are the same every time) and drawn into a hidden
 * upright canvas, then recorded. The last second before the doors shut plays
 * in slow motion. Nothing is uploaded unless the player shares it.
 */
import { canMakeClips, clipMimeType } from '../awaaz/clip';
import { doorClosesAt, FPS, initState, step, type Input, type StationDef } from './sim';
import type { RenderOptions } from './render3d';

export { canMakeClips };

export async function makeTrainClip(o: { station: StationDef; inputs: Input[]; title: string; label: string; look?: RenderOptions['outfit']; onProgress?: (f: number) => void }): Promise<Blob> {
  const mime = clipMimeType();
  if (!mime) throw new Error('Clips are not possible in this browser.');
  const W = 720, H = 1280;
  const gl = document.createElement('canvas'); gl.width = W; gl.height = H;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const ctx = out.getContext('2d')!;
  const { create3D } = await import('./render3d');
  const renderer = create3D(gl, o.station, { quality: 'medium', size: { w: W, h: H }, outfit: o.look });
  const by = new Map<number, Input[]>();
  for (const i of o.inputs) { const a = by.get(i.f) ?? []; a.push(i); by.set(i.f, a); }
  const st = initState(o.station);
  const slowFrom = doorClosesAt(o.station) - FPS, total = doorClosesAt(o.station) + FPS;

  const stream = (out as HTMLCanvasElement & { captureStream(fps?: number): MediaStream }).captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_500_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise<void>((res) => { rec.onstop = () => res(); });
  rec.start(250);
  await new Promise<void>((resolve) => {
    let last = 0, acc = 0, t = 0, tail = 0;
    const frame = (now: number) => {
      if (!last) last = now;
      const dt = Math.min(0.1, (now - last) / 1000); last = now; t += dt;
      acc += dt * (st.f >= slowFrom && st.f < total ? 0.4 : 1);
      while (acc >= 1 / FPS && !st.done) { step(o.station, st, by.get(st.f) ?? []); acc -= 1 / FPS; }
      try { renderer.render(st, t); } catch { /* keep going */ }
      ctx.drawImage(gl, 0, 0, W, H);
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, W, 96);
      ctx.fillStyle = '#6ee7b7'; ctx.font = 'bold 34px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillText('Local Train Rush', 28, 60);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 28px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.fillText(o.title.slice(0, 22), W - 28, 58);
      if (st.done) { tail += dt; ctx.fillStyle = '#fde047'; ctx.font = '900 84px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(o.label.slice(0, 16), W / 2, H * 0.28); }
      o.onProgress?.(Math.min(1, st.f / total));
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
