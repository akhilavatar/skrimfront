/**
 * Shaadi Plate Stack — sharing: a score card picture, "Can you carry this
 * plate?" links that open the same plate (the same buffet and the same
 * hall), and group challenges: a link that opens the same plate for everyone
 * in a group chat and carries a small board of names and scores. Each person
 * who plays adds their score and sends the link back, so the board lives in
 * the chat itself and nothing is stored on a server. Group challenges pay
 * no coins.
 */
import { dailyPlate, weeklyPlate } from './daily';
import { getPlate, platesAvailable, WEDDINGS_MADE } from './levels';
import type { PlateDef } from './sim';
export { saveFile, shareFile } from '../awaaz/clip';

const MAX_SCORE = 3_000;
const ORIGIN = () => (typeof window !== 'undefined' ? window.location.origin : '');

/** A square score card picture for chats, Vibes and status. */
export async function scoreCard(o: { title: string; line: string; sub: string; stars: number; score: number; tower: string[] }): Promise<Blob> {
  const S = 1080;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, S);
  bg.addColorStop(0, '#be185d'); bg.addColorStop(1, '#1c1310');
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  // the tower: a plate and its dishes as coloured layers, bottom up
  const baseY = 520;
  g.fillStyle = '#cbd5e1'; g.beginPath(); g.ellipse(S / 2, baseY, 220, 34, 0, 0, Math.PI * 2); g.fill();
  let y = baseY - 20;
  o.tower.slice(0, 14).forEach((col, i) => {
    const w = 200 - (i % 3) * 30, h = 26;
    g.fillStyle = col; g.beginPath(); g.ellipse(S / 2 + (i % 2 ? 10 : -10), y, w / 2 + 40, h, 0, 0, Math.PI * 2); g.fill();
    y -= h + 2;
  });
  g.textAlign = 'center';
  g.fillStyle = '#ffffff'; g.font = '900 76px system-ui, sans-serif'; g.fillText(o.title.slice(0, 26), S / 2, 650);
  g.fillStyle = '#fde68a'; g.font = '900 60px system-ui, sans-serif'; g.fillText(o.line.slice(0, 32), S / 2, 745);
  g.fillStyle = '#f5f5f4'; g.font = 'bold 38px system-ui, sans-serif'; g.fillText(o.sub.slice(0, 44), S / 2, 815);
  g.fillStyle = '#fde047'; g.font = '80px system-ui, sans-serif'; g.fillText('★'.repeat(o.stars) + '☆'.repeat(3 - o.stars), S / 2, 935);
  g.fillStyle = 'rgba(245,245,244,0.85)'; g.font = 'bold 34px system-ui, sans-serif'; g.fillText(`${o.score.toLocaleString('en-IN')} · Can you carry it? SkrimChat`, S / 2, 1030);
  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('No picture'))), 'image/png'));
}

/** A "Can you carry this plate?" link: a plate (or today's / this week's plate) with the score to beat. */
export function beatLink(level: number | 'daily' | 'weekly', score: number, origin = ORIGIN()): string {
  return `${origin}/games/platestack?level=${level}&beat=${Math.max(0, Math.min(MAX_SCORE, Math.round(score)))}`;
}
export function readBeat(v: string | null): number | null {
  const n = Number(v);
  return v !== null && v !== '' && Number.isInteger(n) && n >= 0 && n <= MAX_SCORE ? n : null;
}

// ------------------------------------------------------------------ group challenges

export type PlateRef = { kind: 'level'; n: number } | { kind: 'daily'; key: string } | { kind: 'weekly'; key: string };
export interface GroupEntry { name: string; score: number; height: number }
export interface Group { ref: PlateRef; entries: GroupEntry[] }
export const GROUP_MAX = 8;
const NAME = /^[\p{L}\p{M} ]{1,12}$/u;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function cleanName(s: string): string {
  return [...s.normalize('NFC').replace(/[^\p{L}\p{M} ]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 12).join('').trim();
}
const refCode = (r: PlateRef) => (r.kind === 'level' ? `L${r.n}` : r.kind === 'daily' ? `D${r.key}` : `W${r.key}`);
function readRef(s: string): PlateRef | null {
  if (/^L\d{1,5}$/.test(s)) { const n = Number(s.slice(1)); return n >= 1 && n <= 10_000 ? { kind: 'level', n } : null; }
  if (s[0] === 'D' && DATE.test(s.slice(1))) return { kind: 'daily', key: s.slice(1) };
  if (s[0] === 'W' && DATE.test(s.slice(1))) return { kind: 'weekly', key: s.slice(1) };
  return null;
}
const b64 = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

/** Keeps the best score for each name, at most GROUP_MAX names. */
export function addEntry(g: Group, e: GroupEntry): Group {
  const name = cleanName(e.name) || 'Me';
  const others = g.entries.filter((x) => x.name !== name);
  const mine = g.entries.find((x) => x.name === name);
  const best = mine && mine.score >= e.score ? mine : { name, score: Math.max(0, Math.min(MAX_SCORE, Math.round(e.score))), height: Math.max(0, Math.min(999, Math.round(e.height))) };
  return { ...g, entries: [...others, best].sort((a, b) => b.score - a.score).slice(0, GROUP_MAX) };
}
export function groupCode(g: Group): string { return b64(JSON.stringify({ r: refCode(g.ref), e: g.entries.map((x) => [x.name, x.score, x.height]) })); }
export function readGroup(code: string | null): Group | null {
  if (!code || code.length > 900) return null;
  try {
    const o = JSON.parse(unb64(code));
    const ref = typeof o.r === 'string' ? readRef(o.r) : null;
    if (!ref || !Array.isArray(o.e) || o.e.length > GROUP_MAX) return null;
    const entries: GroupEntry[] = [];
    for (const x of o.e) {
      if (!Array.isArray(x) || typeof x[0] !== 'string' || !NAME.test(x[0])) return null;
      const score = Number(x[1]), height = Number(x[2]);
      if (!Number.isInteger(score) || score < 0 || score > MAX_SCORE || !Number.isInteger(height) || height < 0 || height > 999) return null;
      entries.push({ name: x[0], score, height });
    }
    return { ref, entries };
  } catch { return null; }
}
export function groupLink(g: Group, origin = ORIGIN()): string { return `${origin}/games/platestack?group=${groupCode(g)}`; }

/** The plate a group challenge plays: the same for everyone, whatever day they open it. */
export function groupPlate(ref: PlateRef): PlateDef | null {
  if (ref.kind === 'daily') return dailyPlate(ref.key, WEDDINGS_MADE);
  if (ref.kind === 'weekly') return weeklyPlate(ref.key, WEDDINGS_MADE);
  return ref.n <= platesAvailable() ? getPlate(ref.n) : null;
}

const KEY = 'plate_group_v1';
export function loadGroup(): Group | null { try { return readGroup(sessionStorage.getItem(KEY)); } catch { return null; } }
export function saveGroup(g: Group | null) { try { if (g) sessionStorage.setItem(KEY, groupCode(g)); else sessionStorage.removeItem(KEY); } catch { /* ignore */ } }
const NAME_KEY = 'plate_group_name';
export function loadMyName(): string { try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; } }
export function saveMyName(n: string) { try { localStorage.setItem(NAME_KEY, cleanName(n)); } catch { /* ignore */ } }
