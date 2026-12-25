/**
 * Local Train Rush — sharing: a score card picture, "Can you get in?" links
 * that open the same station (the same crowd and the same doors), and group
 * challenges: a link that opens the same station for everyone
 * in a group chat and carries a small board of names and scores. Each person
 * who plays adds their score and sends the link back, so the board lives in
 * the chat itself and nothing is stored on a server. Group challenges pay
 * no coins.
 */
import { dailyStation, weeklyStation } from './daily';
import { getStation, stationsAvailable, LINES_MADE } from './levels';
import type { StationDef } from './sim';
export { saveFile, shareFile } from '../awaaz/clip';

const MAX_SCORE = 3_000;
const ORIGIN = () => (typeof window !== 'undefined' ? window.location.origin : '');

/** A square score card picture for chats, Vibes and status. */
export async function scoreCard(o: { title: string; line: string; sub: string; stars: number; score: number; stripe: string }): Promise<Blob> {
  const S = 1080;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, S);
  bg.addColorStop(0, '#4c1d95'); bg.addColorStop(1, '#111113');
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  // a coach with its door open and you inside
  g.fillStyle = '#f5f5f4'; g.fillRect(140, 200, 800, 330);
  g.fillStyle = o.stripe; g.fillRect(140, 230, 800, 26);
  g.fillStyle = '#bae6fd'; [190, 330, 690, 830].forEach((x) => g.fillRect(x, 290, 90, 80));
  g.fillStyle = '#334155'; g.fillRect(470, 280, 140, 250);
  g.fillStyle = '#facc15'; g.beginPath(); g.arc(540, 390, 34, 0, Math.PI * 2); g.fill(); g.fillRect(515, 425, 50, 80);
  g.fillStyle = '#a8a29e'; g.fillRect(100, 530, 880, 24);
  g.textAlign = 'center';
  g.fillStyle = '#ffffff'; g.font = '900 76px system-ui, sans-serif'; g.fillText(o.title.slice(0, 26), S / 2, 650);
  g.fillStyle = '#fde68a'; g.font = '900 60px system-ui, sans-serif'; g.fillText(o.line.slice(0, 32), S / 2, 745);
  g.fillStyle = '#f5f5f4'; g.font = 'bold 38px system-ui, sans-serif'; g.fillText(o.sub.slice(0, 44), S / 2, 815);
  g.fillStyle = '#fde047'; g.font = '80px system-ui, sans-serif'; g.fillText('★'.repeat(o.stars) + '☆'.repeat(3 - o.stars), S / 2, 935);
  g.fillStyle = 'rgba(245,245,244,0.85)'; g.font = 'bold 34px system-ui, sans-serif'; g.fillText(`${o.score.toLocaleString('en-IN')} · Can you get in? SkrimChat`, S / 2, 1030);
  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('No picture'))), 'image/png'));
}

/** A "Can you get in?" link: a station (or today's rush / this week's challenge) with the score to beat. */
export function beatLink(level: number | 'daily' | 'weekly', score: number, origin = ORIGIN()): string {
  return `${origin}/games/localtrain?level=${level}&beat=${Math.max(0, Math.min(MAX_SCORE, Math.round(score)))}`;
}
export function readBeat(v: string | null): number | null {
  const n = Number(v);
  return v !== null && v !== '' && Number.isInteger(n) && n >= 0 && n <= MAX_SCORE ? n : null;
}

// ------------------------------------------------------------------ group challenges

export type StationRef = { kind: 'level'; n: number } | { kind: 'daily'; key: string } | { kind: 'weekly'; key: string };
export interface GroupEntry { name: string; score: number; secs: number }
export interface Group { ref: StationRef; entries: GroupEntry[] }
export const GROUP_MAX = 8;
const NAME = /^[\p{L}\p{M} ]{1,12}$/u;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function cleanName(s: string): string {
  return [...s.normalize('NFC').replace(/[^\p{L}\p{M} ]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 12).join('').trim();
}
const refCode = (r: StationRef) => (r.kind === 'level' ? `L${r.n}` : r.kind === 'daily' ? `D${r.key}` : `W${r.key}`);
function readRef(s: string): StationRef | null {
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
  const best = mine && mine.score >= e.score ? mine : { name, score: Math.max(0, Math.min(MAX_SCORE, Math.round(e.score))), secs: Math.max(0, Math.min(30, Math.round(e.secs * 10) / 10)) };
  return { ...g, entries: [...others, best].sort((a, b) => b.score - a.score).slice(0, GROUP_MAX) };
}
export function groupCode(g: Group): string { return b64(JSON.stringify({ r: refCode(g.ref), e: g.entries.map((x) => [x.name, x.score, x.secs]) })); }
export function readGroup(code: string | null): Group | null {
  if (!code || code.length > 900) return null;
  try {
    const o = JSON.parse(unb64(code));
    const ref = typeof o.r === 'string' ? readRef(o.r) : null;
    if (!ref || !Array.isArray(o.e) || o.e.length > GROUP_MAX) return null;
    const entries: GroupEntry[] = [];
    for (const x of o.e) {
      if (!Array.isArray(x) || typeof x[0] !== 'string' || !NAME.test(x[0])) return null;
      const score = Number(x[1]), secs = Number(x[2]);
      if (!Number.isInteger(score) || score < 0 || score > MAX_SCORE || !Number.isFinite(secs) || secs < 0 || secs > 30) return null;
      entries.push({ name: x[0], score, secs });
    }
    return { ref, entries };
  } catch { return null; }
}
export function groupLink(g: Group, origin = ORIGIN()): string { return `${origin}/games/localtrain?group=${groupCode(g)}`; }

/** The station a group challenge plays: the same for everyone, whatever day they open it. */
export function groupStation(ref: StationRef): StationDef | null {
  if (ref.kind === 'daily') return dailyStation(ref.key, LINES_MADE);
  if (ref.kind === 'weekly') return weeklyStation(ref.key, LINES_MADE);
  return ref.n <= stationsAvailable() ? getStation(ref.n) : null;
}

const KEY = 'train_group_v1';
export function loadGroup(): Group | null { try { return readGroup(sessionStorage.getItem(KEY)); } catch { return null; } }
export function saveGroup(g: Group | null) { try { if (g) sessionStorage.setItem(KEY, groupCode(g)); else sessionStorage.removeItem(KEY); } catch { /* ignore */ } }
const NAME_KEY = 'train_group_name';
export function loadMyName(): string { try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; } }
export function saveMyName(n: string) { try { localStorage.setItem(NAME_KEY, cleanName(n)); } catch { /* ignore */ } }
