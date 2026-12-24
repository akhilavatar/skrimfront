/**
 * Mitti — sharing: a farm card picture, a time-lapse clip of the season made
 * on the phone, seed gifts for friends, and the pot challenge.
 *
 * The clip is not a screen recording: the season is deterministic, so it is
 * played again from the list of jobs done each day and drawn into a hidden
 * canvas, about a third of a second a day. Nothing is uploaded unless the
 * player shares it.
 */
import { act, addBankSeeds, endDay, newState, setTrust, type Action, type SeasonDef, type State } from './sim';
import { cropOf, CROPS } from './crops';
export { saveFile, shareFile } from '../awaaz/clip';
import { clipMimeType, canMakeClips } from '../vanara/clip';
export { canMakeClips };

/** What happened in a season, enough to play it again. */
export interface SeasonLog { trust: number; bank: Record<string, number>; days: Action[][] }
export const newLog = (): SeasonLog => ({ trust: 0, bank: {}, days: [[]] });

/** Plays a season again from its log. onDay is called after each day's jobs, before the night. */
export function replay(season: SeasonDef, log: SeasonLog, onDay?: (s: State, day: number) => void): State {
  const s = newState(season);
  if (log.trust) setTrust(s, season, log.trust);
  if (Object.keys(log.bank).length) addBankSeeds(s, season, log.bank);
  for (let d = 0; d < log.days.length && s.status === 'playing'; d++) {
    for (const a of log.days[d]) act(s, season, a);
    s.events.length = 0;
    onDay?.(s, d + 1);
    endDay(s, season); s.events.length = 0;
  }
  return s;
}

export interface ClipOptions { season: SeasonDef; log: SeasonLog; title: string; perDay?: number; onProgress?: (f: number) => void }

/** A time-lapse of the season, upright for Vibes and reels. */
export async function makeClip(o: ClipOptions): Promise<Blob> {
  const mime = clipMimeType();
  if (!mime) throw new Error('Clips are not possible in this browser.');
  const W = 720, H = 1280;
  const gl = document.createElement('canvas'); gl.width = W; gl.height = H - 200;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const ctx = out.getContext('2d')!;
  let renderer: { draw(s: State, o: { selected: number; raining: boolean; night: number }): void; dispose(): void };
  try { const { create3D } = await import('./render3d'); renderer = create3D(gl, o.season, { quality: 'medium' }); }
  catch { const { create2D } = await import('./render2d'); renderer = create2D(gl, o.season); }
  // collect a snapshot of each day first (cheap), then draw them in time
  const frames: { s: State; day: number }[] = [];
  replay(o.season, o.log, (s, day) => frames.push({ s: structuredClone(s), day }));
  const stream = (out as HTMLCanvasElement & { captureStream(fps?: number): MediaStream }).captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_500_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise<void>((res) => { rec.onstop = () => res(); });
  rec.start(250);
  const perDay = o.perDay ?? 0.35;
  await new Promise<void>((resolve) => {
    let start = 0;
    const frame = (now: number) => {
      if (!start) start = now;
      const t = (now - start) / 1000;
      const k = Math.min(frames.length - 1, Math.floor(t / perDay));
      const f = frames[k];
      if (f) {
        try { renderer.draw(f.s, { selected: -1, raining: (o.season.rain[f.day - 1] ?? 0) > 0, night: 0 }); } catch { /* keep going */ }
        ctx.fillStyle = '#0d1206'; ctx.fillRect(0, 0, W, H);
        ctx.drawImage(gl, 0, 100, W, H - 200);
        ctx.fillStyle = '#bef264'; ctx.font = 'bold 44px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillText('Mitti 🌱', 32, 66);
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 30px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.fillText(o.title, W - 32, 62);
        const kg = Object.values(f.s.harvested).reduce((a, b) => a + b, 0);
        ctx.textAlign = 'center'; ctx.font = 'bold 40px system-ui, sans-serif';
        ctx.fillText(`Day ${f.day}   🧺 ${Math.round(kg).toLocaleString('en-IN')} kg`, W / 2, H - 60);
      }
      o.onProgress?.(Math.min(1, t / (frames.length * perDay + 1)));
      if (t > frames.length * perDay + 1) { resolve(); return; }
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

/** A square picture of the farm's season, for chats, Vibes and status. */
export async function farmCard(o: { title: string; farm: string; stars: number; harvest: Record<string, number>; soilA: number; soilB: number; earned: number }): Promise<Blob> {
  const S = 1080;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, S, S); bg.addColorStop(0, '#365314'); bg.addColorStop(0.55, '#a16207'); bg.addColorStop(1, '#fde68a');
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  g.fillStyle = 'rgba(255,255,255,0.08)';
  for (let i = 0; i < 12; i++) g.fillRect(0, 640 + i * 36, S, 14); // furrows
  g.textAlign = 'center';
  g.font = '200px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif'; g.fillText('🌾', S / 2, 260);
  g.fillStyle = '#fefce8'; g.font = '900 100px system-ui, sans-serif'; g.fillText('Mitti', S / 2, 390);
  g.font = 'bold 56px system-ui, sans-serif'; g.fillText(o.title.slice(0, 34), S / 2, 480);
  g.font = 'bold 40px system-ui, sans-serif'; g.fillStyle = 'rgba(254,252,232,0.8)'; g.fillText(o.farm.slice(0, 40), S / 2, 545);
  g.fillStyle = '#fde047'; g.font = '110px system-ui, sans-serif'; if (o.stars > 0) g.fillText('★'.repeat(o.stars) + '☆'.repeat(3 - o.stars), S / 2, 670);
  g.fillStyle = '#fefce8'; g.font = 'bold 44px system-ui, sans-serif';
  const crops = Object.entries(o.harvest).filter(([, kg]) => kg > 0).map(([id, kg]) => `${cropOf(id).emoji} ${Math.round(kg)} kg`).join('   ');
  g.fillText(crops.slice(0, 60), S / 2, 770);
  g.fillText(`🪱 ${o.soilA} → ${o.soilB}    ₹${o.earned.toLocaleString('en-IN')}`, S / 2, 850);
  g.font = 'bold 36px system-ui, sans-serif'; g.fillStyle = 'rgba(254,252,232,0.75)'; g.fillText('Play on SkrimChat', S / 2, 1010);
  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('No picture'))), 'image/png'));
}

export function mittiLink(seasonNo: number, special?: 'daily' | 'weekly' | 'free', origin: string = typeof window !== 'undefined' ? window.location.origin : ''): string {
  return special ? `${origin}/games/mitti?level=${special}` : `${origin}/games/mitti?level=${seasonNo}`;
}

// ------------------------------------------------------------------ seed gifts

/** At most this many seeds in one gift, and gifts taken in a day. */
export const GIFT_MAX = 5, GIFTS_PER_DAY = 3;
export interface SeedGift { id: string; crop: string; n: number }

/** A gift as a short code for a link: crop, count and a random id (so it is taken once). */
export function giftCode(g: SeedGift): string { return `${g.crop}.${g.n}.${g.id}`; }
export function readGift(code: string | null): SeedGift | null {
  if (!code) return null;
  const m = /^([a-z]{2,12})\.(\d{1,2})\.([a-z0-9]{6,16})$/.exec(code);
  if (!m || !CROPS[m[1]]) return null;
  const n = Number(m[2]);
  if (n < 1 || n > GIFT_MAX) return null;
  return { crop: m[1], n, id: m[3] };
}
export function newGiftId(): string { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
export function giftLink(g: SeedGift, origin: string = typeof window !== 'undefined' ? window.location.origin : ''): string { return `${origin}/games/mitti?seeds=${giftCode(g)}`; }

const TAKEN = 'mitti-gifts-taken';
/** Whether a gift can be taken on this phone: not taken before, and not too many today. */
export function canTake(g: SeedGift, now = new Date()): 'ok' | 'taken' | 'tooMany' {
  let v: { ids: string[]; day: string; count: number };
  try { v = JSON.parse(localStorage.getItem(TAKEN) ?? '{}'); } catch { v = { ids: [], day: '', count: 0 }; }
  const ids = Array.isArray(v.ids) ? v.ids : [];
  if (ids.includes(g.id)) return 'taken';
  const day = now.toISOString().slice(0, 10);
  if (v.day === day && (v.count ?? 0) >= GIFTS_PER_DAY) return 'tooMany';
  return 'ok';
}
export function markTaken(g: SeedGift, now = new Date()): void {
  let v: { ids: string[]; day: string; count: number };
  try { v = JSON.parse(localStorage.getItem(TAKEN) ?? '{}'); } catch { v = { ids: [], day: '', count: 0 }; }
  const day = now.toISOString().slice(0, 10);
  const ids = [...(Array.isArray(v.ids) ? v.ids : []), g.id].slice(-200);
  try { localStorage.setItem(TAKEN, JSON.stringify({ ids, day, count: v.day === day ? (v.count ?? 0) + 1 : 1 })); } catch { /* private mode */ }
}
