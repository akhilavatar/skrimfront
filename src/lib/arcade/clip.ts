/**
 * The arcade kit: a clip of a run, made on the phone. Not a screen
 * recording: the level is played again from the recorded moves (the rules
 * are the same every time) and drawn into a hidden upright canvas, then
 * recorded. A game can ask for slow motion over the moment that matters (a
 * stop at the mark, a squeeze through doors). Nothing is uploaded unless the
 * player shares it.
 */
import { canMakeClips, clipMimeType } from '../awaaz/clip';
export { canMakeClips };

export interface ClipRun<S> {
  /** a fresh state, the step that plays one frame of moves, and whether the run is over */
  init(): S;
  step(s: S, codes: string[]): void;
  done(s: S): boolean;
  frame(s: S): number;
  /** frames to play at 40% speed (from, to), if any */
  slow?: [number, number];
  /** about how many frames the run lasts (for the progress bar) */
  total: number;
  /** draws the state into the 3D canvas */
  draw: { render(s: S, t: number): void; dispose(): void };
}

export async function makeRunClip<S>(o: { run: ClipRun<S>; gl: HTMLCanvasElement; inputs: Map<number, string[]>; game: string; title: string; label: string; accent: string; onProgress?: (f: number) => void }): Promise<Blob> {
  const mime = clipMimeType();
  if (!mime) throw new Error('Clips are not possible in this browser.');
  const W = o.gl.width, H = o.gl.height;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const ctx = out.getContext('2d')!;
  const st = o.run.init();
  const stream = (out as HTMLCanvasElement & { captureStream(fps?: number): MediaStream }).captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_500_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const stopped = new Promise<void>((res) => { rec.onstop = () => res(); });
  rec.start(250);
  await new Promise<void>((resolve) => {
    let last = 0, acc = 0, t = 0, tail = 0;
    const frame = (now: number) => {
      if (!last) last = now;
      const dt = Math.min(0.1, (now - last) / 1000); last = now; t += dt;
      const f = o.run.frame(st), slow = o.run.slow && f >= o.run.slow[0] && f < o.run.slow[1];
      acc += dt * (slow ? 0.4 : 1);
      while (acc >= 1 / 60 && !o.run.done(st)) { o.run.step(st, o.inputs.get(o.run.frame(st)) ?? []); acc -= 1 / 60; }
      try { o.run.draw.render(st, t); } catch { /* keep going */ }
      ctx.drawImage(o.gl, 0, 0, W, H);
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, W, 96);
      ctx.fillStyle = o.accent; ctx.font = 'bold 34px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillText(o.game, 28, 60);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 28px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.fillText(o.title.slice(0, 22), W - 28, 58);
      if (o.run.done(st)) { tail += dt; ctx.fillStyle = '#fde047'; ctx.font = '900 84px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(o.label.slice(0, 16), W / 2, H * 0.28); }
      o.onProgress?.(Math.min(1, o.run.frame(st) / Math.max(1, o.run.total)));
      if (tail >= 1.5 || t > 120) { resolve(); return; }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  rec.stop();
  await stopped;
  stream.getTracks().forEach((tr) => tr.stop());
  o.run.draw.dispose();
  return new Blob(chunks, { type: mime.split(';')[0] });
}
