/**
 * The arcade kit: sharing. A score card picture, "beat my score" links that
 * open the same level, and group challenges: a link that opens the same level
 * for everyone in a group chat and carries a small board of names, scores and
 * one more number each game picks (seconds to spare, metres from the mark).
 * Each person who plays adds their score and sends the link back, so the
 * board lives in the chat itself and nothing is stored on a server. Group and
 * friend challenges pay no coins.
 */
export { saveFile, shareFile } from '../awaaz/clip';

export const MAX_SCORE = 3_000;
const ORIGIN = () => (typeof window !== 'undefined' ? window.location.origin : '');

export type LevelRef = { kind: 'level'; n: number } | { kind: 'daily'; key: string } | { kind: 'weekly'; key: string };
export interface GroupEntry { name: string; score: number; x: number }
export interface Group { ref: LevelRef; entries: GroupEntry[] }
export const GROUP_MAX = 8;
const NAME = /^[\p{L}\p{M} ]{1,12}$/u;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function cleanName(s: string): string {
  return [...s.normalize('NFC').replace(/[^\p{L}\p{M} ]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 12).join('').trim();
}
export function readBeat(v: string | null): number | null {
  const n = Number(v);
  return v !== null && v !== '' && Number.isInteger(n) && n >= 0 && n <= MAX_SCORE ? n : null;
}
const refCode = (r: LevelRef) => (r.kind === 'level' ? `L${r.n}` : r.kind === 'daily' ? `D${r.key}` : `W${r.key}`);
function readRef(s: string): LevelRef | null {
  if (/^L\d{1,5}$/.test(s)) { const n = Number(s.slice(1)); return n >= 1 && n <= 10_000 ? { kind: 'level', n } : null; }
  if (s[0] === 'D' && DATE.test(s.slice(1))) return { kind: 'daily', key: s.slice(1) };
  if (s[0] === 'W' && DATE.test(s.slice(1))) return { kind: 'weekly', key: s.slice(1) };
  return null;
}
const b64 = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

/** Sharing for one game: its route (/games/bullettrain), a key for this phone's storage and the largest "x" its board shows. */
export function makeShare(route: string, key: string, xMax: number) {
  const clampX = (x: number) => Math.max(0, Math.min(xMax, Math.round(x * 10) / 10));
  const beatLink = (level: number | 'daily' | 'weekly', score: number, origin = ORIGIN()) => `${origin}${route}?level=${level}&beat=${Math.max(0, Math.min(MAX_SCORE, Math.round(score)))}`;
  /** Keeps the best score for each name, at most GROUP_MAX names. */
  function addEntry(g: Group, e: GroupEntry): Group {
    const name = cleanName(e.name) || 'Me';
    const others = g.entries.filter((x) => x.name !== name);
    const mine = g.entries.find((x) => x.name === name);
    const best = mine && mine.score >= e.score ? mine : { name, score: Math.max(0, Math.min(MAX_SCORE, Math.round(e.score))), x: clampX(e.x) };
    return { ...g, entries: [...others, best].sort((a, b) => b.score - a.score).slice(0, GROUP_MAX) };
  }
  const groupCode = (g: Group) => b64(JSON.stringify({ r: refCode(g.ref), e: g.entries.map((x) => [x.name, x.score, x.x]) }));
  function readGroup(code: string | null): Group | null {
    if (!code || code.length > 900) return null;
    try {
      const o = JSON.parse(unb64(code));
      const ref = typeof o.r === 'string' ? readRef(o.r) : null;
      if (!ref || !Array.isArray(o.e) || o.e.length > GROUP_MAX) return null;
      const entries: GroupEntry[] = [];
      for (const v of o.e) {
        if (!Array.isArray(v) || typeof v[0] !== 'string' || !NAME.test(v[0])) return null;
        const score = Number(v[1]), x = Number(v[2]);
        if (!Number.isInteger(score) || score < 0 || score > MAX_SCORE || !Number.isFinite(x) || x < 0 || x > xMax) return null;
        entries.push({ name: v[0], score, x });
      }
      return { ref, entries };
    } catch { return null; }
  }
  const groupLink = (g: Group, origin = ORIGIN()) => `${origin}${route}?group=${groupCode(g)}`;
  const GKEY = `${key}_group_v1`, NKEY = 'arcade_group_name';
  return {
    beatLink, addEntry, groupCode, readGroup, groupLink,
    loadGroup(): Group | null { try { return readGroup(sessionStorage.getItem(GKEY)); } catch { return null; } },
    saveGroup(g: Group | null) { try { if (g) sessionStorage.setItem(GKEY, groupCode(g)); else sessionStorage.removeItem(GKEY); } catch { /* ignore */ } },
    loadMyName(): string { try { return localStorage.getItem(NKEY) || ''; } catch { return ''; } },
    saveMyName(n: string) { try { localStorage.setItem(NKEY, cleanName(n)); } catch { /* ignore */ } },
  };
}
export type ArcadeShare = ReturnType<typeof makeShare>;

/** A square score card picture for chats, Vibes and status. The game draws its own picture in the top half. */
export async function scoreCard(o: { title: string; line: string; sub: string; stars: number; score: number; tag: string; bg: [string, string]; art?: (g: CanvasRenderingContext2D, size: number) => void }): Promise<Blob> {
  const S = 1080;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, S);
  bg.addColorStop(0, o.bg[0]); bg.addColorStop(1, o.bg[1]);
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  try { o.art?.(g, S); } catch { /* the picture still works without it */ }
  g.textAlign = 'center';
  g.fillStyle = '#ffffff'; g.font = '900 76px system-ui, sans-serif'; g.fillText(o.title.slice(0, 26), S / 2, 650);
  g.fillStyle = '#fde68a'; g.font = '900 60px system-ui, sans-serif'; g.fillText(o.line.slice(0, 32), S / 2, 745);
  g.fillStyle = '#f5f5f4'; g.font = 'bold 38px system-ui, sans-serif'; g.fillText(o.sub.slice(0, 44), S / 2, 815);
  g.fillStyle = '#fde047'; g.font = '80px system-ui, sans-serif'; g.fillText('★'.repeat(o.stars) + '☆'.repeat(3 - o.stars), S / 2, 935);
  g.fillStyle = 'rgba(245,245,244,0.85)'; g.font = 'bold 34px system-ui, sans-serif'; g.fillText(`${o.score.toLocaleString('en-IN')} · ${o.tag.slice(0, 40)} · SkrimChat`, S / 2, 1030);
  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('No picture'))), 'image/png'));
}
