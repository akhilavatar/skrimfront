/**
 * Sanjeevani — sharing: a rescue story card picture, "beat my score" links
 * that open the same mission (or today's outbreak, or this week's horde) for
 * a friend, and supply gifts for a friend's camp. Nothing is stored on a
 * server, and none of these pay coins: a challenge is just the mission, and
 * a gift only adds supplies to the camp.
 */
export { saveFile, shareFile } from '../awaaz/clip';

const ORIGIN = () => (typeof window !== 'undefined' ? window.location.origin : '');
const MAX_SCORE = 3000;

/** A link to a mission (or today's outbreak or this week's horde), with the score to beat. */
export function beatLink(level: number | 'daily' | 'horde', score: number, origin = ORIGIN()): string {
  return `${origin}/games/sanjeevani?level=${level}&beat=${Math.max(0, Math.min(MAX_SCORE, Math.round(score)))}`;
}
export function readBeat(v: string | null): number | null {
  const n = Number(v);
  return v !== null && v !== '' && Number.isInteger(n) && n >= 0 && n <= MAX_SCORE ? n : null;
}

// ---------------------------------------------------------------- supply gifts

/** Supplies in one gift, and how many gifts a phone may send and receive each day. */
export const GIFT_SUPPLIES = 2, GIFTS_PER_DAY = 3;
const today = (now = Date.now()) => new Date(now + 5.5 * 3_600_000).toISOString().slice(0, 10);
const read = (k: string): string[] => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch { return []; } };
const write = (k: string, v: string[]) => { try { localStorage.setItem(k, JSON.stringify(v.slice(-200))); } catch { /* ignore */ } };

/** Gifts this phone can still send today. */
export function giftsLeft(now = Date.now()): number { return Math.max(0, GIFTS_PER_DAY - read('sanj_gifts_sent').filter((x) => x.startsWith(today(now))).length); }
/** Makes a supply gift link (null when today's gifts are used up). */
export function makeGift(now = Date.now(), origin = ORIGIN()): string | null {
  if (giftsLeft(now) <= 0) return null;
  const id = `${today(now)}~${Math.random().toString(36).slice(2, 10)}`;
  write('sanj_gifts_sent', [...read('sanj_gifts_sent'), id]);
  return `${origin}/games/sanjeevani?gift=${encodeURIComponent(id)}`;
}
export type GiftAnswer = 'ok' | 'used' | 'old' | 'full' | 'own' | 'bad';
/**
 * Opens a gift: a gift works once on a phone, within 7 days, up to 3 a day,
 * and not on the phone that made it. Returns what happened; on 'ok' the
 * camp gets GIFT_SUPPLIES (the caller adds them).
 */
export function claimGift(code: string | null, now = Date.now()): GiftAnswer {
  if (!code || !/^\d{4}-\d{2}-\d{2}~[0-9a-z]{4,12}$/.test(code)) return 'bad';
  if (read('sanj_gifts_sent').includes(code)) return 'own';
  const got = read('sanj_gifts_got');
  if (got.some((x) => x.endsWith(`|${code}`))) return 'used';
  const made = Date.parse(`${code.slice(0, 10)}T00:00:00+05:30`);
  if (!(made <= now + 86_400_000) || now - made > 7 * 86_400_000) return 'old';
  if (got.filter((x) => x.startsWith(today(now))).length >= GIFTS_PER_DAY) return 'full';
  write('sanj_gifts_got', [...got, `${today(now)}|${code}`]);
  return 'ok';
}

// ---------------------------------------------------------------- the rescue story card

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((res, rej) => c.toBlob((x) => (x ? res(x) : rej(new Error('No picture'))), 'image/png'));
/** A square picture: how many people were brought home, where, and the stars. */
export async function rescueCard(o: { title: string; mission: string; place: string; rescued: number; stars: number; score: number; line: string; lines: { people: string; score: string } }): Promise<Blob> {
  const S = 1080, c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, S); bg.addColorStop(0, '#365314'); bg.addColorStop(1, '#111a14');
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  // a chai stall's striped awning across the top
  for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#facc15' : '#ea580c'; g.fillRect(i * 90, 0, 90, 70); }
  g.textAlign = 'center';
  g.fillStyle = '#d9f99d'; g.font = '900 60px system-ui, sans-serif'; g.fillText(o.title, S / 2, 160);
  g.font = '200px system-ui, sans-serif'; g.fillText('🌿', S / 2, 400);
  g.fillStyle = '#ffffff'; g.font = '900 150px system-ui, sans-serif'; g.fillText(o.rescued.toLocaleString('en-IN'), S / 2, 590);
  g.fillStyle = '#d9f99d'; g.font = 'bold 44px system-ui, sans-serif'; g.fillText(o.lines.people.slice(0, 36), S / 2, 650);
  g.fillStyle = '#e7e5e4'; g.font = 'bold 42px system-ui, sans-serif'; g.fillText(o.mission.slice(0, 36), S / 2, 730);
  g.fillStyle = 'rgba(231,229,228,0.75)'; g.font = 'bold 34px system-ui, sans-serif'; g.fillText(o.place.slice(0, 40), S / 2, 780);
  g.fillStyle = '#fde047'; g.font = '90px system-ui, sans-serif'; g.fillText('★'.repeat(o.stars) + '☆'.repeat(3 - o.stars), S / 2, 890);
  g.fillStyle = '#ffffff'; g.font = 'bold 40px system-ui, sans-serif'; g.fillText(`${o.lines.score}: ${o.score.toLocaleString('en-IN')}`, S / 2, 950);
  g.fillStyle = 'rgba(231,229,228,0.85)'; g.font = 'bold 30px system-ui, sans-serif'; g.fillText(`${o.line.slice(0, 40)} · SkrimChat`, S / 2, 1020);
  return toBlob(c);
}
