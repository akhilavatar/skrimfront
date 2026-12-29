/**
 * UPI Scam Buster — sharing: a score card picture ("I caught 9 of 10 scams",
 * never a practice message), "beat my score" links that open the same round,
 * and family challenges: a link that opens the same round for everyone in a
 * family chat and carries a small board of names and scores. Each person who
 * plays adds their score and sends the link back, so the board lives in the
 * chat itself and nothing is stored on a server. Family challenges pay no
 * coins.
 */
import { dailyRound, weeklyRound } from './maker';
import { getRound } from './levels';
import type { RoundDef } from './sim';
import { paintRoom } from './scene2d';
export { saveFile, shareFile } from '../awaaz/clip';

/** A square score card picture for chats, Vibes and status. Shows the result only, never a message. */
export async function scoreCard(o: { title: string; world: string; stars: number; right: number; total: number; line: string; score: number; worldNo?: number; rank?: string }): Promise<Blob> {
  const S = 1080;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, S);
  bg.addColorStop(0, '#0f2a44'); bg.addColorStop(1, '#0a121a');
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  // round 9: the round's room from the new picture behind it, darkened so the words stay easy to read (score only, never a message)
  if (o.worldNo) { try { paintRoom(g, S, S, o.worldNo); g.fillStyle = 'rgba(10,18,26,0.62)'; g.fillRect(0, 0, S, S); } catch { /* the plain card is fine */ } }
  // a shield
  g.save(); g.translate(S / 2, 300);
  g.fillStyle = '#38bdf8';
  g.beginPath(); g.moveTo(0, -170); g.lineTo(150, -110); g.quadraticCurveTo(150, 90, 0, 180); g.quadraticCurveTo(-150, 90, -150, -110); g.closePath(); g.fill();
  g.strokeStyle = '#ffffff'; g.lineWidth = 22; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(-60, 0); g.lineTo(-10, 50); g.lineTo(70, -50); g.stroke();
  g.restore();
  g.textAlign = 'center';
  g.fillStyle = '#ffffff'; g.font = '900 80px system-ui, sans-serif'; g.fillText('UPI Scam Buster', S / 2, 590);
  g.fillStyle = '#7dd3fc'; g.font = '900 64px system-ui, sans-serif'; g.fillText(o.line.slice(0, 32), S / 2, 690);
  g.fillStyle = '#e2e8f0'; g.font = 'bold 40px system-ui, sans-serif'; g.fillText(`${o.title.slice(0, 30)} · ${o.world.slice(0, 26)}`, S / 2, 760);
  g.fillStyle = '#fde047'; g.font = '100px system-ui, sans-serif'; g.fillText('★'.repeat(o.stars) + '☆'.repeat(3 - o.stars), S / 2, 880);
  g.fillStyle = '#e2e8f0'; g.font = 'bold 40px system-ui, sans-serif'; g.fillText(`${o.right} / ${o.total}  ·  ${o.score.toLocaleString('en-IN')}`, S / 2, 950);
  if (o.rank) { g.fillStyle = '#fbbf24'; g.font = 'bold 34px system-ui, sans-serif'; g.fillText(`🛡 ${o.rank.slice(0, 30)}`, S / 2, 995); }
  g.fillStyle = 'rgba(226,232,240,0.75)'; g.font = 'bold 34px system-ui, sans-serif'; g.fillText('Can you spot them all? Play on SkrimChat', S / 2, 1045);
  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('No picture'))), 'image/png'));
}

const ORIGIN = () => (typeof window !== 'undefined' ? window.location.origin : '');
const MAX_SCORE = 2000;

/** A link to a round (or today's round / this week's challenge), with the score to beat. */
export function beatLink(level: number | 'daily' | 'weekly', score: number, origin = ORIGIN()): string {
  return `${origin}/games/scambuster?level=${level}&beat=${Math.max(0, Math.min(MAX_SCORE, Math.round(score)))}`;
}
export function readBeat(v: string | null): number | null {
  const n = Number(v);
  return v !== null && Number.isInteger(n) && n >= 0 && n <= MAX_SCORE ? n : null;
}

// ------------------------------------------------------------------ family challenges

/** Which round a family challenge plays: a round number, or a day's daily round, or a week's challenge. */
export type RoundRef = { kind: 'level'; n: number } | { kind: 'daily'; key: string } | { kind: 'weekly'; key: string };
export interface FamilyEntry { name: string; score: number; right: number }
export interface Family { ref: RoundRef; total: number; entries: FamilyEntry[] }

/** The most names a family board keeps (the best scores stay). */
export const FAMILY_MAX = 8;
const NAME = /^[\p{L}\p{M} ]{1,12}$/u;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A name for the board: letters and spaces only, up to 12. */
export function cleanName(s: string): string {
  return [...s.normalize('NFC').replace(/[^\p{L}\p{M} ]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 12).join('').trim();
}

function refCode(r: RoundRef): string { return r.kind === 'level' ? `L${r.n}` : r.kind === 'daily' ? `D${r.key}` : `W${r.key}`; }
function readRef(s: string): RoundRef | null {
  if (/^L\d{1,5}$/.test(s)) { const n = Number(s.slice(1)); return n >= 1 && n <= 10_000 ? { kind: 'level', n } : null; }
  if (s[0] === 'D' && DATE.test(s.slice(1))) return { kind: 'daily', key: s.slice(1) };
  if (s[0] === 'W' && DATE.test(s.slice(1))) return { kind: 'weekly', key: s.slice(1) };
  return null;
}

const b64 = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

/** Keeps the best scores, one per name, at most FAMILY_MAX. */
export function addEntry(f: Family, e: FamilyEntry): Family {
  const name = cleanName(e.name) || 'Me';
  const others = f.entries.filter((x) => x.name !== name);
  const mine = f.entries.find((x) => x.name === name);
  const best = mine && mine.score >= e.score ? mine : { name, score: Math.max(0, Math.min(MAX_SCORE, Math.round(e.score))), right: Math.max(0, Math.min(f.total, e.right)) };
  return { ...f, entries: [...others, best].sort((a, b) => b.score - a.score).slice(0, FAMILY_MAX) };
}

export function familyCode(f: Family): string {
  return b64(JSON.stringify({ r: refCode(f.ref), t: f.total, e: f.entries.map((x) => [x.name, x.score, x.right]) }));
}
export function readFamily(code: string | null): Family | null {
  if (!code || code.length > 900) return null;
  try {
    const o = JSON.parse(unb64(code));
    const ref = typeof o.r === 'string' ? readRef(o.r) : null;
    const total = Number(o.t);
    if (!ref || !Number.isInteger(total) || total < 1 || total > 12 || !Array.isArray(o.e) || o.e.length > FAMILY_MAX) return null;
    const entries: FamilyEntry[] = [];
    for (const x of o.e) {
      if (!Array.isArray(x) || typeof x[0] !== 'string' || !NAME.test(x[0])) return null;
      const score = Number(x[1]), right = Number(x[2]);
      if (!Number.isInteger(score) || score < 0 || score > MAX_SCORE || !Number.isInteger(right) || right < 0 || right > total) return null;
      entries.push({ name: x[0], score, right });
    }
    return { ref, total, entries };
  } catch { return null; }
}
export function familyLink(f: Family, origin = ORIGIN()): string { return `${origin}/games/scambuster?family=${familyCode(f)}`; }

/** The round a family challenge plays (the same for everyone, whatever day they open it). */
export function familyRound(ref: RoundRef, worlds: number): RoundDef {
  if (ref.kind === 'daily') return dailyRound(ref.key, worlds);
  if (ref.kind === 'weekly') return weeklyRound(ref.key, worlds);
  return getRound(ref.n);
}

const KEY = 'scam_family_v1';
/** The family challenge being played on this phone. */
export function loadFamily(): Family | null { try { return readFamily(sessionStorage.getItem(KEY)); } catch { return null; } }
export function saveFamily(f: Family | null) { try { if (f) sessionStorage.setItem(KEY, familyCode(f)); else sessionStorage.removeItem(KEY); } catch { /* ignore */ } }
const NAME_KEY = 'scam_family_name';
const HELPED_KEY = 'scam_helped_v1';
/** Round 9: a family board came back; everyone on it besides you (when you are on it) was helped to practise. */
export function noteHelped(names: string[], me: string) {
  const mine = me.trim().toLowerCase();
  if (!mine || !names.some((n) => n.trim().toLowerCase() === mine)) return;
  try {
    const seen = new Set<string>(JSON.parse(localStorage.getItem(HELPED_KEY) || '[]'));
    for (const n of names) if (n.trim().toLowerCase() !== mine) seen.add(n.trim().toLowerCase());
    localStorage.setItem(HELPED_KEY, JSON.stringify([...seen].slice(0, 200)));
  } catch { /* ignore */ }
}
export function helpedCount(): number { try { return (JSON.parse(localStorage.getItem(HELPED_KEY) || '[]') as string[]).length; } catch { return 0; } }

export function loadMyName(): string { try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; } }
export function saveMyName(n: string) { try { localStorage.setItem(NAME_KEY, cleanName(n)); } catch { /* ignore */ } }
