/**
 * Awaaz Uchhal — replay clips and score cards, made on the phone.
 *
 * A clip is not a screen recording: the game is deterministic, so the run is
 * played again from its list of inputs (fast, without drawing) up to the
 * last few seconds, which are then drawn in real time into a hidden canvas
 * and recorded with MediaRecorder. Nothing is uploaded unless the player
 * shares the clip.
 *
 * Voice: only if the player chose "add my voice" before that one level, the
 * mic sound of that level was kept in memory (never saved or sent); it is
 * mixed into the clip here and then thrown away with it.
 */
import { DT, newState, step, type Input, type Level } from './engine';

export interface ClipOptions {
  level: Level;
  inputs: Input[];
  title: string;
  hero?: string;
  seconds?: number;
  /** the level's voice recording, only when the player asked for it */
  voice?: Blob | null;
  onProgress?: (fraction: number) => void;
}

/** Which video type this browser can record (mp4 on Safari, webm elsewhere). */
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

/** Where the clip starts (in steps): the last `seconds` of the run. */
export function clipStartStep(totalSteps: number, seconds: number): number {
  return Math.max(0, totalSteps - Math.round(seconds / DT));
}

export async function makeClip(o: ClipOptions): Promise<Blob> {
  const mime = clipMimeType();
  if (!mime) throw new Error('Clips are not possible in this browser.');
  const seconds = o.seconds ?? 15;
  const W = 720, H = 1280; // upright, like Vibes and reels
  const gl = document.createElement('canvas'); gl.width = W; gl.height = H;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const ctx = out.getContext('2d')!;
  let renderer: { draw(s: ReturnType<typeof newState>): void; dispose(): void };
  try {
    const { create3D } = await import('./render3d');
    renderer = create3D(gl, o.level, { quality: 'medium', hero: o.hero });
  } catch {
    const { create2D } = await import('./render2d');
    renderer = create2D(gl, o.level);
  }

  // play the run again, without drawing, up to the clip's start
  const s = newState(o.level);
  const startStep = clipStartStep(o.inputs.length, seconds);
  for (let i = 0; i < startStep && s.status === 'playing'; i++) { step(s, o.level, o.inputs[i]); s.events.length = 0; }

  const stream = (out as HTMLCanvasElement & { captureStream(fps?: number): MediaStream }).captureStream(30);
  let audioCtx: AudioContext | null = null;
  let voiceSrc: AudioBufferSourceNode | null = null;
  if (o.voice) {
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      audioCtx = new AC();
      const buf = await audioCtx.decodeAudioData(await o.voice.arrayBuffer());
      const dest = audioCtx.createMediaStreamDestination();
      voiceSrc = audioCtx.createBufferSource(); voiceSrc.buffer = buf; voiceSrc.connect(dest);
      dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
      voiceSrc.start(0, Math.min(buf.duration, startStep * DT));
    } catch { voiceSrc = null; /* the clip still works without the voice */ }
  }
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
      while (acc >= DT && i < o.inputs.length && s.status === 'playing') { step(s, o.level, o.inputs[i++]); s.events.length = 0; acc -= DT; }
      try { renderer.draw(s); } catch { /* keep going */ }
      ctx.drawImage(gl, 0, 0, W, H);
      // a small title strip
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, W, 96);
      ctx.fillStyle = '#fde68a'; ctx.font = 'bold 40px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillText('Awaaz Uchhal', 32, 60);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 30px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.fillText(o.title, W - 32, 58);
      o.onProgress?.(Math.min(1, (i - startStep) / Math.max(1, total)));
      if (i >= o.inputs.length || s.status !== 'playing') tail += dt;
      if (tail > 1.2) { resolve(); return; }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  rec.stop();
  await done;
  try { voiceSrc?.stop(); } catch { /* already stopped */ }
  void audioCtx?.close().catch(() => {});
  stream.getTracks().forEach((t) => t.stop());
  renderer.dispose();
  return new Blob(chunks, { type: mime.split(';')[0] });
}

/** A square score card picture (PNG), drawn on the phone. */
export async function scoreCard(o: { title: string; world: string; stars: number; kaudi: string; score: string; heroEmoji: string }): Promise<Blob> {
  const S = 1080;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, S, S); bg.addColorStop(0, '#f59e0b'); bg.addColorStop(0.55, '#fb923c'); bg.addColorStop(1, '#fde68a');
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  g.fillStyle = 'rgba(0,0,0,0.12)';
  for (let i = 0; i < 24; i++) { g.beginPath(); g.arc((i * 173) % S, (i * 311) % S, 30 + (i % 5) * 12, 0, 7); g.fill(); }
  g.textAlign = 'center';
  g.font = '220px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif'; g.fillText(o.heroEmoji, S / 2, 330);
  g.fillStyle = '#111827'; g.font = '900 96px system-ui, sans-serif'; g.fillText('Awaaz Uchhal', S / 2, 470);
  g.font = 'bold 64px system-ui, sans-serif'; g.fillText(o.title, S / 2, 570);
  g.font = 'bold 44px system-ui, sans-serif'; g.fillStyle = 'rgba(17,24,39,0.7)'; g.fillText(o.world, S / 2, 640);
  g.font = '120px system-ui, sans-serif'; g.fillStyle = '#111827'; g.fillText('★'.repeat(o.stars) + '☆'.repeat(3 - o.stars), S / 2, 790);
  g.font = 'bold 52px system-ui, sans-serif'; g.fillText(`🐚 ${o.kaudi}   ·   ${o.score}`, S / 2, 900);
  g.font = 'bold 36px system-ui, sans-serif'; g.fillStyle = 'rgba(17,24,39,0.65)'; g.fillText('Play on SkrimChat', S / 2, 1010);
  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('No picture'))), 'image/png'));
}

/** Shares a file with the phone's share sheet, if it can; returns false otherwise. */
export async function shareFile(file: File, text: string): Promise<boolean> {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (!nav.share || !nav.canShare || !nav.canShare({ files: [file] })) return false;
  try { await nav.share({ files: [file], text }); return true; } catch { return true; /* closed by the player */ }
}

/** Saves a file to the device (a download). */
export function saveFile(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a'); a.href = url; a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
