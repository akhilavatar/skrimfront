/**
 * Swayamvar Teer — sharing: a slow-motion clip of your best arrow, a score
 * card picture, "beat my shot" links that open the same level, and best-of-3
 * duels with a friend in a chat.
 *
 * The clip is not a screen recording: a level is the same every time, so the
 * shot is drawn again into a hidden canvas from what happened (when each
 * arrow was let go and where it landed). Nothing is uploaded unless the
 * player shares it. Duels pay no coins and save nothing on the server.
 */
import type { LevelDef, ShotResult } from './sim';
import type { Mark } from './render3d';
import { hash, makeLevel } from './maker';
export { saveFile, shareFile } from '../awaaz/clip';
import { clipMimeType, canMakeClips } from '../vanara/clip';
export { canMakeClips };

export interface ShotLog { res: ShotResult; from: number; land: number }

/** The arrow worth showing: the best hit, the latest of equals. */
export function bestShot(shots: ShotLog[]): ShotLog | null {
  const rank: Record<string, number> = { eye: 3, head: 2, fish: 1, miss: 0 };
  let best: ShotLog | null = null;
  for (const s of shots) if (!best || rank[s.res.hit] >= rank[best.res.hit]) best = s;
  return best;
}

export interface ClipOptions { level: LevelDef; shots: ShotLog[]; title: string; line: string; arrowColour?: string; onProgress?: (f: number) => void }

/** A slow-motion clip of the best arrow, upright for Vibes and reels (about 6 seconds). */
export async function makeClip(o: ClipOptions): Promise<Blob> {
  const mime = clipMimeType();
  if (!mime) throw new Error('Clips are not possible in this browser.');
  const best = bestShot(o.shots);
  if (!best) throw new Error('No arrow to show.');
  const W = 720, H = 1280;
  const pic = document.createElement('canvas'); pic.width = W; pic.height = H - 260;
  pic.style.width = `${W}px`; pic.style.height = `${H - 260}px`;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const ctx = out.getContext('2d')!;
  let renderer: { render(v: { t: number; aim: null; draw: number; flying: { x: number; y: number; from: number; land: number }[]; marks: Mark[]; arrowColour?: string }): void; dispose(): void };
  try { const { create3D } = await import('./render3d'); renderer = create3D(pic, o.level, { quality: 'medium' }); }
  catch { const { create2D } = await import('./render2d'); renderer = create2D(pic, o.level); }
  const from = best.from - 1.2, to = best.land + 1.4;
  const stream = (out as HTMLCanvasElement & { captureStream(fps?: number): MediaStream }).captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_500_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise<void>((res) => { rec.onstop = () => res(); });
  rec.start(250);
  await new Promise<void>((resolve) => {
    let last = 0, t = from;
    const frame = (now: number) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now;
      // normal speed while aiming, slow motion while the arrow flies
      const inFlight = t >= best.from - 0.1 && t <= best.land + 0.3;
      t += dt * (inFlight ? 0.3 : 1);
      try {
        renderer.render({
          t, aim: null, draw: 0, arrowColour: o.arrowColour,
          flying: t >= best.from && t < best.land ? [{ x: best.res.impact.x, y: best.res.impact.y, from: best.from, land: best.land }] : [],
          marks: t >= best.land ? [{ x: best.res.impact.x, y: best.res.impact.y, hit: best.res.hit, at: best.land }] : [],
        });
      } catch { /* keep going */ }
      ctx.fillStyle = '#140f08'; ctx.fillRect(0, 0, W, H);
      ctx.drawImage(pic, 0, 130, W, H - 260);
      ctx.fillStyle = '#fcd34d'; ctx.font = 'bold 44px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillText('Swayamvar Teer 🏹', 32, 80);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 30px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.fillText(o.title, W - 32, 78);
      ctx.textAlign = 'center'; ctx.font = 'bold 48px system-ui, sans-serif';
      if (t >= best.land) { ctx.fillStyle = best.res.hit === 'eye' ? '#fcd34d' : '#ffffff'; ctx.fillText(o.line, W / 2, H - 70); }
      o.onProgress?.(Math.min(1, (t - from) / (to - from)));
      if (t >= to) { resolve(); return; }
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

/** A square score card picture for chats, Vibes and status. */
export async function scoreCard(o: { title: string; arena: string; stars: number; score: number; line: string }): Promise<Blob> {
  const S = 1080;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d')!;
  const bg = g.createRadialGradient(S / 2, S / 2, 80, S / 2, S / 2, S * 0.7);
  bg.addColorStop(0, '#7fb7c9'); bg.addColorStop(0.55, '#3b6e7e'); bg.addColorStop(1, '#2b1d0e');
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  // the bowl and the fish's eye as a target
  g.strokeStyle = 'rgba(255,230,160,0.6)'; g.lineWidth = 14; g.beginPath(); g.arc(S / 2, 330, 190, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#e8902c'; g.beginPath(); g.ellipse(S / 2, 330, 150, 46, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fffdf0'; g.beginPath(); g.arc(S / 2 + 90, 322, 20, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#111'; g.beginPath(); g.arc(S / 2 + 95, 322, 11, 0, Math.PI * 2); g.fill();
  g.textAlign = 'center';
  g.fillStyle = '#fefce8'; g.font = '900 86px system-ui, sans-serif'; g.fillText('Swayamvar Teer', S / 2, 620);
  g.font = 'bold 52px system-ui, sans-serif'; g.fillText(o.title.slice(0, 34), S / 2, 700);
  g.font = 'bold 38px system-ui, sans-serif'; g.fillStyle = 'rgba(254,252,232,0.8)'; g.fillText(o.arena.slice(0, 40), S / 2, 760);
  g.fillStyle = '#fde047'; g.font = '110px system-ui, sans-serif'; g.fillText('★'.repeat(o.stars) + '☆'.repeat(3 - o.stars), S / 2, 880);
  g.fillStyle = '#fefce8'; g.font = 'bold 44px system-ui, sans-serif'; g.fillText(`${o.line}   ${o.score.toLocaleString('en-IN')}`, S / 2, 950);
  g.font = 'bold 34px system-ui, sans-serif'; g.fillStyle = 'rgba(254,252,232,0.75)'; g.fillText('Play on SkrimChat', S / 2, 1035);
  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('No picture'))), 'image/png'));
}

const ORIGIN = () => (typeof window !== 'undefined' ? window.location.origin : '');

/** A link to a level (or today's shot / this week's challenge), with the score to beat. */
export function beatLink(level: number | 'daily' | 'weekly', score: number, origin = ORIGIN()): string {
  return `${origin}/games/teer?level=${level}&beat=${Math.max(0, Math.min(1000, Math.round(score)))}`;
}
export function readBeat(v: string | null): number | null {
  const n = Number(v);
  return v !== null && Number.isInteger(n) && n >= 0 && n <= 1000 ? n : null;
}

// ------------------------------------------------------------------ duels

/** A duel: 3 rounds, the same 3 levels for both players, made from one seed. */
export const DUEL_ROUNDS = 3;
export interface Duel { seed: number; mine?: number[]; theirs?: number[] }

export function newDuelSeed(): number { return 1 + Math.floor(Math.random() * 999_999); }

/** The level for round r (1 to 3) of a duel: middling levels of arena 1, harder each round. */
export function duelLevel(seed: number, round: number): LevelDef {
  const h = hash(`teer-duel-${seed}-${round}`);
  let local = 150 + round * 150 + (h % 140); if (local % 10 === 0) local += 1;
  const l = makeLevel(1, local);
  return { ...l, id: 920_000 + round, kind: 'normal' };
}

/** Code for a duel link: the seed and the sender's 3 scores. */
export function duelCode(seed: number, scores: number[]): string {
  return `${seed}.${scores.slice(0, DUEL_ROUNDS).map((s) => Math.max(0, Math.min(1000, Math.round(s)))).join('-')}`;
}
export function readDuel(code: string | null): { seed: number; scores: number[] } | null {
  if (!code) return null;
  const m = /^(\d{1,7})\.(\d{1,4})-(\d{1,4})-(\d{1,4})$/.exec(code);
  if (!m) return null;
  const scores = [m[2], m[3], m[4]].map(Number);
  if (scores.some((s) => s > 1000)) return null;
  return { seed: Number(m[1]), scores };
}
export function duelLink(seed: number, scores: number[], origin = ORIGIN()): string { return `${origin}/games/teer?duel=${duelCode(seed, scores)}`; }

/** Best of 3: who won more rounds (a tied round counts for neither). */
export function duelWinner(a: number[], b: number[]): 'a' | 'b' | 'tie' {
  let wa = 0, wb = 0;
  for (let i = 0; i < DUEL_ROUNDS; i++) { if ((a[i] ?? 0) > (b[i] ?? 0)) wa++; else if ((b[i] ?? 0) > (a[i] ?? 0)) wb++; }
  return wa > wb ? 'a' : wb > wa ? 'b' : 'tie';
}

const DUEL_KEY = 'teer_duel_v1';
/** The duel being played on this phone (kept while the 3 rounds are played). */
export function loadDuel(): Duel | null { try { return JSON.parse(sessionStorage.getItem(DUEL_KEY) || 'null'); } catch { return null; } }
export function saveDuel(d: Duel | null) { try { if (d) sessionStorage.setItem(DUEL_KEY, JSON.stringify(d)); else sessionStorage.removeItem(DUEL_KEY); } catch { /* ignore */ } }
