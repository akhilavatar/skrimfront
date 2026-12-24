/**
 * Dharmakshetra — a replay clip of the end of a battle (a duel's last blows,
 * or the last foe kneeling), made on the phone. Not a screen recording: the
 * battle is played again from the moves you made (the rules give the same
 * result every time) and drawn into a hidden upright canvas, then recorded.
 * Nothing is uploaded unless the player shares the clip.
 */
import { canMakeClips, clipMimeType } from '../awaaz/clip';
import { DT, newState, step, type Input, type Kit, type LevelDef } from './engine';
import type { Fx, Renderer } from './view';

export { canMakeClips };
/** Seconds of battle in a clip: the end of it. */
export const CLIP_SECONDS = 9;

export async function makeBattleClip(o: { level: LevelDef; kit: Kit; inputs: Input[]; title: string; label: string; onProgress?: (f: number) => void }): Promise<Blob> {
  const mime = clipMimeType();
  if (!mime) throw new Error('Clips are not possible in this browser.');
  const W = 720, H = 1280;
  const gl = document.createElement('canvas'); gl.width = W; gl.height = H;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const ctx = out.getContext('2d')!;
  let renderer: Renderer;
  try { const { create3D } = await import('./render3d'); renderer = create3D(gl, o.level, { quality: 'medium', size: { w: W, h: H } }); }
  catch { const { create2D } = await import('./render2d'); renderer = create2D(gl, o.level, { w: W, h: H }); }
  // play the battle again, quietly, up to the start of the clip
  const s = newState(o.level, o.kit);
  const startStep = Math.max(0, o.inputs.length - Math.round(CLIP_SECONDS / DT));
  for (let i = 0; i < startStep; i++) { step(s, o.level, o.inputs[i]); s.events.length = 0; }
  const fx: Fx[] = [];
  const stream = (out as HTMLCanvasElement & { captureStream(fps?: number): MediaStream }).captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_500_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise<void>((res) => { rec.onstop = () => res(); });
  rec.start(250);
  let i = startStep, tail = 0;
  await new Promise<void>((resolve) => {
    let last = 0;
    const frameFn = (now: number) => {
      if (!last) last = now;
      const steps = Math.max(1, Math.round((now - last) / 1000 / DT)); last = now;
      for (let k = 0; k < steps; k++) {
        if (i < o.inputs.length) { step(s, o.level, o.inputs[i++]); for (const e of s.events) if (e.kind === 'smash' || e.kind === 'special' || e.kind === 'defeat' || e.kind === 'hit') fx.push({ kind: e.kind as Fx['kind'], x: e.x, z: e.z, at: s.t }); s.events.length = 0; }
        else tail += DT;
      }
      try { renderer.render({ s, t: s.t + tail, fx }); } catch { /* keep going */ }
      ctx.drawImage(gl, 0, 0, W, H);
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, W, 96);
      ctx.fillStyle = '#fde68a'; ctx.font = 'bold 36px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillText('Dharmakshetra', 28, 60);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 28px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.fillText(o.title.slice(0, 26), W - 28, 58);
      if (i >= o.inputs.length) { ctx.fillStyle = '#fde047'; ctx.font = '900 96px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(o.label, W / 2, H * 0.28); }
      const total = o.inputs.length - startStep;
      o.onProgress?.(Math.min(1, (i - startStep) / Math.max(1, total)));
      if (i >= o.inputs.length && tail >= 1.5) { resolve(); return; }
      requestAnimationFrame(frameFn);
    };
    requestAnimationFrame(frameFn);
  });
  rec.stop();
  await done;
  stream.getTracks().forEach((tr) => tr.stop());
  renderer.dispose();
  return new Blob(chunks, { type: mime.split(';')[0] });
}
