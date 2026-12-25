/**
 * India Unbound — sharing (round 21): a "Case closed" picture, a "Solve it
 * faster" link that opens the same case for a friend, and a group board that
 * travels in the link itself (no server). None of these pay coins, and a
 * friend's case changes nobody's progress. Story missions aren't sent as
 * challenges, so nobody gets a story spoiled.
 */
export { saveFile, shareFile } from '../awaaz/clip';

const ORIGIN = () => (typeof window !== 'undefined' ? window.location.origin : '');
const MAX_SCORE = 3000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Which case a challenge plays: a case number, a day's case or a week's challenge. */
export type CaseRef = { kind: 'case'; n: number } | { kind: 'daily'; key: string } | { kind: 'weekly'; key: string };
function refCode(r: CaseRef): string { return r.kind === 'case' ? `C${r.n}` : r.kind === 'daily' ? `D${r.key}` : `W${r.key}`; }
export function readRef(s: string | null): CaseRef | null {
  if (!s) return null;
  if (/^C\d{1,5}$/.test(s)) { const n = Number(s.slice(1)); return n >= 1 && n <= 10_000 ? { kind: 'case', n } : null; }
  if (s[0] === 'D' && DATE.test(s.slice(1))) return { kind: 'daily', key: s.slice(1) };
  if (s[0] === 'W' && DATE.test(s.slice(1))) return { kind: 'weekly', key: s.slice(1) };
  return null;
}

/** "Solve it faster": the same case for a friend, with your score and minutes to beat. */
export function fasterLink(ref: CaseRef, score: number, minutes: number, origin = ORIGIN()): string {
  return `${origin}/games/india-unbound?friend=${refCode(ref)}&beat=${Math.max(0, Math.min(MAX_SCORE, Math.round(score)))}&mins=${Math.max(1, Math.min(600, Math.round(minutes)))}`;
}
export function readBeat(v: string | null, max = MAX_SCORE): number | null {
  const n = Number(v);
  return v !== null && v !== '' && Number.isInteger(n) && n >= 0 && n <= max ? n : null;
}

// ------------------------------------------------------------------ group boards

export interface GroupEntry { name: string; score: number; mins: number }
export interface Group { ref: CaseRef; entries: GroupEntry[] }
export const GROUP_MAX = 8;
const NAME = /^[\p{L}\p{M} ]{1,12}$/u;
export function cleanName(s: string): string {
  return [...s.normalize('NFC').replace(/[^\p{L}\p{M} ]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 12).join('').trim();
}
const b64 = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

/** Keeps the best score for each name (a higher score, or the same score faster), at most GROUP_MAX names. */
export function addEntry(g: Group, e: GroupEntry): Group {
  const name = cleanName(e.name) || 'Me';
  const mine = g.entries.find((x) => x.name === name);
  const next = { name, score: Math.max(0, Math.min(MAX_SCORE, Math.round(e.score))), mins: Math.max(1, Math.min(600, Math.round(e.mins))) };
  const better = !mine || next.score > mine.score || (next.score === mine.score && next.mins < mine.mins);
  const best = better ? next : mine!;
  return { ...g, entries: [...g.entries.filter((x) => x.name !== name), best].sort((a, b) => b.score - a.score || a.mins - b.mins).slice(0, GROUP_MAX) };
}
export function groupCode(g: Group): string { return b64(JSON.stringify({ r: refCode(g.ref), e: g.entries.map((x) => [x.name, x.score, x.mins]) })); }
export function readGroup(code: string | null): Group | null {
  if (!code || code.length > 900) return null;
  try {
    const o = JSON.parse(unb64(code));
    const ref = typeof o.r === 'string' ? readRef(o.r) : null;
    if (!ref || !Array.isArray(o.e) || o.e.length > GROUP_MAX) return null;
    const entries: GroupEntry[] = [];
    for (const x of o.e) {
      if (!Array.isArray(x) || typeof x[0] !== 'string' || !NAME.test(x[0])) return null;
      const score = Number(x[1]), mins = Number(x[2]);
      if (!Number.isInteger(score) || score < 0 || score > MAX_SCORE || !Number.isInteger(mins) || mins < 1 || mins > 600) return null;
      entries.push({ name: x[0], score, mins });
    }
    return { ref, entries };
  } catch { return null; }
}
export function groupLink(g: Group, origin = ORIGIN()): string { return `${origin}/games/india-unbound?group=${groupCode(g)}`; }
const NAME_KEY = 'unbound_group_name';
export function loadMyName(): string { try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; } }
export function saveMyName(n: string) { try { localStorage.setItem(NAME_KEY, cleanName(n)); } catch { /* ignore */ } }

// ------------------------------------------------------------------ the case closed card

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((res, rej) => c.toBlob((x) => (x ? res(x) : rej(new Error('No picture'))), 'image/png'));
/** A square picture: case closed, the case, the district, stars, score and minutes. */
export async function caseCard(o: { title: string; closed: string; caseLine: string; district: string; stars: number; scoreLine: string; minsLine: string; line: string; accent: string }): Promise<Blob> {
  const S = 1080, c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, S); bg.addColorStop(0, '#1f2937'); bg.addColorStop(1, '#0b0d12');
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  // police tape across the top
  g.save(); g.translate(0, 60); g.rotate(-0.04);
  g.fillStyle = '#facc15'; g.fillRect(-20, 0, S + 40, 80);
  g.fillStyle = '#111'; g.font = '900 40px system-ui, sans-serif'; g.textAlign = 'center';
  for (let x = 100; x < S; x += 360) g.fillText('CRIME BRANCH', x, 54);
  g.restore();
  g.textAlign = 'center';
  g.fillStyle = o.accent; g.font = '900 56px system-ui, sans-serif'; g.fillText(o.title, S / 2, 230);
  g.font = '180px system-ui, sans-serif'; g.fillText('⚖️', S / 2, 440);
  g.fillStyle = '#ffffff'; g.font = '900 110px system-ui, sans-serif'; g.fillText(o.closed.slice(0, 18), S / 2, 590);
  g.fillStyle = '#e5e7eb'; g.font = 'bold 44px system-ui, sans-serif'; g.fillText(o.caseLine.slice(0, 38), S / 2, 670);
  g.fillStyle = 'rgba(229,231,235,0.7)'; g.font = 'bold 34px system-ui, sans-serif'; g.fillText(o.district.slice(0, 40), S / 2, 720);
  g.fillStyle = '#fbbf24'; g.font = '90px system-ui, sans-serif'; g.fillText('★'.repeat(o.stars) + '☆'.repeat(3 - o.stars), S / 2, 840);
  g.fillStyle = '#ffffff'; g.font = 'bold 42px system-ui, sans-serif'; g.fillText(`${o.scoreLine} · ${o.minsLine}`, S / 2, 920);
  g.fillStyle = 'rgba(229,231,235,0.85)'; g.font = 'bold 30px system-ui, sans-serif'; g.fillText(`${o.line.slice(0, 40)} · SkrimChat`, S / 2, 1010);
  return toBlob(c);
}
