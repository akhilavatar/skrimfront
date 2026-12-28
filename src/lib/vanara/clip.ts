/**
 * Vanara Veer — replay clips and score cards, made on the phone.
 *
 * A clip is not a screen recording: the game is deterministic, so the run is
 * played again from its list of inputs (fast, without drawing) up to the last
 * few seconds, which are then drawn in real time into a hidden canvas and
 * recorded with MediaRecorder. Nothing is uploaded unless the player shares
 * the clip. A run that carried on from a flag is replayed the same way (it
 * carries on at the same moment).
 */
import { continueFrom, DT, newState, step, type Input, type Level, type Loadout, type State } from './engine';
export { saveFile, shareFile } from '../awaaz/clip';
import { loadKeep, outfitOf } from './retention';

export interface ClipOptions {
  level: Level;
  inputs: Input[];
  loadout: Loadout;
  title: string;
  seconds?: number;
  onProgress?: (fraction: number) => void;
}

export function clipMimeType(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const t of ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']) {
    try { if (MediaRecorder.isTypeSupported(t)) return t; } catch { /* keep looking */ }
  }
  return null;
}
export function canMakeClips(): boolean {
  return !!clipMimeType() && typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype;
}

/** One step of a replay: like the game, carrying on from the flag when the run did. */
export function replayStep(s: State, level: Level, input: Input, onEvents?: (s: State) => void): State {
  if (s.status === 'lost') s = continueFrom(s);
  step(s, level, input);
  if (onEvents && s.events.length) onEvents(s);
  s.events.length = 0;
  return s;
}
/** Plays the whole run again (no drawing) and returns the final state. */
export function replayRun(level: Level, inputs: Input[], loadout: Loadout): State {
  let s = newState(level, loadout);
  for (const inp of inputs) s = replayStep(s, level, inp);
  return s;
}

export async function makeClip(o: ClipOptions): Promise<Blob> {
  const mime = clipMimeType();
  if (!mime) throw new Error('Clips are not possible in this browser.');
  const seconds = o.seconds ?? 15;
  const W = 720, H = 1280; // upright, like Vibes and reels
  const gl = document.createElement('canvas'); gl.width = W; gl.height = H;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const ctx = out.getContext('2d')!;
  let renderer: { draw(s: State): void; dispose(): void; fx?(events: State['events'], s: State): void };
  try { const { create3D } = await import('./render3d'); renderer = create3D(gl, o.level, { quality: 'medium', outfit: outfitOf(loadKeep().outfits.on) }); }
  catch { const { create2D } = await import('./render2d'); renderer = create2D(gl, o.level); }

  let s = newState(o.level, o.loadout);
  const startStep = Math.max(0, o.inputs.length - Math.round(seconds / DT));
  for (let i = 0; i < startStep; i++) s = replayStep(s, o.level, o.inputs[i]);

  const stream = (out as HTMLCanvasElement & { captureStream(fps?: number): MediaStream }).captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_500_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise<void>((res) => { rec.onstop = () => res(); });
  rec.start(250);
  const total = o.inputs.length - startStep;
  let i = startStep;
  await new Promise<void>((resolve) => {
    let last = 0, acc = 0, tail = 0;
    const frame = (now: number) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now;
      acc += dt;
      while (acc >= DT && i < o.inputs.length) { s = replayStep(s, o.level, o.inputs[i++], (st) => renderer.fx?.(st.events, st)); acc -= DT; }
      try { renderer.draw(s); } catch { /* keep going */ }
      ctx.drawImage(gl, 0, 0, W, H);
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, W, 96);
      ctx.fillStyle = '#86efac'; ctx.font = 'bold 40px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillText('Vanara Veer 🐒', 32, 60);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 30px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.fillText(o.title, W - 32, 58);
      o.onProgress?.(Math.min(1, (i - startStep) / Math.max(1, total)));
      if (i >= o.inputs.length) tail += dt;
      if (tail > 1.5) { resolve(); return; }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  rec.stop();
  await done;
  stream.getTracks().forEach((t) => t.stop());
  renderer.dispose();
  return new Blob(chunks, { type: mime.split(';')[0] });
}

/** A square score card picture (PNG), drawn on the phone. */
export async function scoreCard(o: { title: string; kingdom: string; stars: number; line: string; score: string }): Promise<Blob> {
  const S = 1080;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, S, S); bg.addColorStop(0, '#16a34a'); bg.addColorStop(0.55, '#4ade80'); bg.addColorStop(1, '#fef08a');
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  g.fillStyle = 'rgba(0,0,0,0.12)';
  for (let i = 0; i < 18; i++) { g.beginPath(); g.ellipse((i * 173) % S, (i * 311) % S, 60, 30, i, 0, 7); g.fill(); } // leaves
  g.textAlign = 'center';
  g.font = '220px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif'; g.fillText('🐒', S / 2, 330);
  g.fillStyle = '#052e16'; g.font = '900 96px system-ui, sans-serif'; g.fillText('Vanara Veer', S / 2, 470);
  g.font = 'bold 64px system-ui, sans-serif'; g.fillText(o.title, S / 2, 570);
  g.font = 'bold 44px system-ui, sans-serif'; g.fillStyle = 'rgba(5,46,22,0.7)'; g.fillText(o.kingdom, S / 2, 640);
  g.font = '120px system-ui, sans-serif'; g.fillStyle = '#052e16'; if (o.stars > 0) g.fillText('★'.repeat(o.stars) + '☆'.repeat(3 - o.stars), S / 2, 790);
  g.font = 'bold 52px system-ui, sans-serif'; g.fillText(`${o.line}   ·   ${o.score}`, S / 2, 900);
  g.font = 'bold 36px system-ui, sans-serif'; g.fillStyle = 'rgba(5,46,22,0.65)'; g.fillText('Play on SkrimChat', S / 2, 1010);
  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('No picture'))), 'image/png'));
}

export function vanaraLink(levelNo: number, origin: string = typeof window !== 'undefined' ? window.location.origin : ''): string {
  return levelNo > 0 ? `${origin}/games/vanara?level=${levelNo}` : levelNo === -1 ? `${origin}/games/vanara?speed=1` : `${origin}/games/vanara?daily=1`;
}
