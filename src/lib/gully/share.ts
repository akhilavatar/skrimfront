/**
 * Gully Cricket Super Over — sharing: a score card picture, "beat my score"
 * links that open the same over (the same 6 balls), and group challenges: a
 * link that opens the same over for everyone in a group chat and carries a
 * small board of names and scores. Each person who plays adds their score
 * and sends the link back, so the board lives in the chat itself and nothing
 * is stored on a server. Group challenges pay no coins.
 */
import { dailyOver, leagueOver, weeklyOver } from './maker';
import { getOver } from './levels';
import type { OverDef } from './sim';
export { saveFile, shareFile } from '../awaaz/clip';

/**
 * A square score card picture for chats, Vibes and status. Round 10: with a
 * picture of your best shot at the top (from clip.ts) when there is one.
 */
export async function scoreCard(o: { title: string; gully: string; stars: number; line: string; score: number; balls: string[]; shot?: CanvasImageSource | null; shotLabel?: string }): Promise<Blob> {
  const S = 1080;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, S);
  bg.addColorStop(0, '#7c2d12'); bg.addColorStop(1, '#1c1917');
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  if (o.shot) {
    // your best shot, in a rounded frame, with its runs in a badge
    const x = 60, y = 50, w = S - 120, h = 480, r = 36;
    g.save();
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
    g.clip();
    g.drawImage(o.shot, x, y, w, h);
    g.restore();
    g.strokeStyle = 'rgba(253,224,71,0.85)'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.stroke();
    if (o.shotLabel) {
      g.fillStyle = '#fde047'; g.beginPath(); g.arc(x + w - 70, y + 70, 54, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#111827'; g.font = '900 50px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(o.shotLabel.slice(0, 3), x + w - 70, y + 88);
    }
  } else {
    // a bat and a ball
    g.save(); g.translate(S / 2 - 40, 300); g.rotate(-0.5);
    g.fillStyle = '#d6a66a'; g.fillRect(-45, -60, 90, 300); g.fillStyle = '#111827'; g.fillRect(-14, -170, 28, 115);
    g.restore();
    g.fillStyle = '#ef4444'; g.beginPath(); g.arc(S / 2 + 140, 230, 48, 0, Math.PI * 2); g.fill();
  }
  g.textAlign = 'center';
  g.fillStyle = '#ffffff'; g.font = '900 72px system-ui, sans-serif'; g.fillText('Gully Cricket Super Over', S / 2, 590);
  g.fillStyle = '#fde047'; g.font = '900 64px system-ui, sans-serif'; g.fillText(o.line.slice(0, 30), S / 2, 685);
  g.fillStyle = '#e7e5e4'; g.font = 'bold 38px system-ui, sans-serif'; g.fillText(`${o.title.slice(0, 30)} · ${o.gully.slice(0, 28)}`, S / 2, 750);
  // the six balls
  o.balls.slice(0, 6).forEach((b, i) => {
    const x = S / 2 + (i - 2.5) * 110, y = 850;
    g.fillStyle = b === 'W' ? '#ef4444' : b === '6' ? '#fde047' : b === '4' ? '#a3e635' : b ? '#f5f5f4' : 'rgba(255,255,255,0.15)';
    g.beginPath(); g.arc(x, y, 42, 0, Math.PI * 2); g.fill();
    g.fillStyle = b === 'W' ? '#ffffff' : '#111827'; g.font = '900 44px system-ui, sans-serif'; g.fillText(b, x, y + 15);
  });
  g.fillStyle = '#fde047'; g.font = '70px system-ui, sans-serif'; g.fillText('★'.repeat(o.stars) + '☆'.repeat(3 - o.stars), S / 2, 970);
  g.fillStyle = 'rgba(231,229,228,0.8)'; g.font = 'bold 32px system-ui, sans-serif'; g.fillText(`${o.score.toLocaleString('en-IN')} · Beat me on SkrimChat`, S / 2, 1040);
  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('No picture'))), 'image/png'));
}

const ORIGIN = () => (typeof window !== 'undefined' ? window.location.origin : '');
const MAX_SCORE = 1000;

/** A link to an over (or today's super over / this week's challenge), with the score to beat. */
export function beatLink(level: number | 'daily' | 'weekly' | 'league', score: number, origin = ORIGIN()): string {
  return `${origin}/games/gully?level=${level}&beat=${Math.max(0, Math.min(MAX_SCORE, Math.round(score)))}`;
}
export function readBeat(v: string | null): number | null {
  const n = Number(v);
  return v !== null && v !== '' && Number.isInteger(n) && n >= 0 && n <= MAX_SCORE ? n : null;
}

// ------------------------------------------------------------------ group challenges

/** Which over a group challenge plays: an over number, a day's super over, or a week's challenge. */
export type OverRef = { kind: 'level'; n: number } | { kind: 'daily'; key: string; tier?: number } | { kind: 'weekly'; key: string; tier?: number } | { kind: 'league'; key: string };
export interface GroupEntry { name: string; score: number; runs: number }
export interface Group { ref: OverRef; target: number; entries: GroupEntry[] }

/** The most names a group board keeps (the best scores stay). */
export const GROUP_MAX = 8;
const NAME = /^[\p{L}\p{M} ]{1,12}$/u;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A name for the board: letters and spaces only, up to 12. */
export function cleanName(s: string): string {
  return [...s.normalize('NFC').replace(/[^\p{L}\p{M} ]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 12).join('').trim();
}
/** The tier (how many gullies the sender had open) rides along, so friends face the very same over. */
const tierCode = (t?: number) => (t && t > 1 ? `.${t}` : '');
function refCode(r: OverRef): string { return r.kind === 'level' ? `L${r.n}` : r.kind === 'league' ? `G${r.key}` : r.kind === 'daily' ? `D${r.key}${tierCode(r.tier)}` : `W${r.key}${tierCode(r.tier)}`; }
function readRef(s: string): OverRef | null {
  if (/^L\d{1,5}$/.test(s)) { const n = Number(s.slice(1)); return n >= 1 && n <= 10_000 ? { kind: 'level', n } : null; }
  // the weekend league: one over for everyone, so no tier
  const g = /^G(\d{4}-\d{2}-\d{2})$/.exec(s);
  if (g && DATE.test(g[1])) return { kind: 'league', key: g[1] };
  const m = /^([DW])(\d{4}-\d{2}-\d{2})(?:\.(\d{1,2}))?$/.exec(s);
  if (m && DATE.test(m[2])) {
    const tier = m[3] ? Number(m[3]) : 1;
    if (tier < 1 || tier > 10) return null;
    return { kind: m[1] === 'D' ? 'daily' : 'weekly', key: m[2], ...(tier > 1 ? { tier } : {}) };
  }
  return null;
}
const b64 = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

/** Keeps the best score for each name, at most GROUP_MAX names. */
export function addEntry(g: Group, e: GroupEntry): Group {
  const name = cleanName(e.name) || 'Me';
  const others = g.entries.filter((x) => x.name !== name);
  const mine = g.entries.find((x) => x.name === name);
  const best = mine && mine.score >= e.score ? mine : { name, score: Math.max(0, Math.min(MAX_SCORE, Math.round(e.score))), runs: Math.max(0, Math.min(36, Math.round(e.runs))) };
  return { ...g, entries: [...others, best].sort((a, b) => b.score - a.score).slice(0, GROUP_MAX) };
}
export function groupCode(g: Group): string {
  return b64(JSON.stringify({ r: refCode(g.ref), t: g.target, e: g.entries.map((x) => [x.name, x.score, x.runs]) }));
}
export function readGroup(code: string | null): Group | null {
  if (!code || code.length > 900) return null;
  try {
    const o = JSON.parse(unb64(code));
    const ref = typeof o.r === 'string' ? readRef(o.r) : null;
    const target = Number(o.t);
    if (!ref || !Number.isInteger(target) || target < 1 || target > 36 || !Array.isArray(o.e) || o.e.length > GROUP_MAX) return null;
    const entries: GroupEntry[] = [];
    for (const x of o.e) {
      if (!Array.isArray(x) || typeof x[0] !== 'string' || !NAME.test(x[0])) return null;
      const score = Number(x[1]), runs = Number(x[2]);
      if (!Number.isInteger(score) || score < 0 || score > MAX_SCORE || !Number.isInteger(runs) || runs < 0 || runs > 36) return null;
      entries.push({ name: x[0], score, runs });
    }
    return { ref, target, entries };
  } catch { return null; }
}
export function groupLink(g: Group, origin = ORIGIN()): string { return `${origin}/games/gully?group=${groupCode(g)}`; }

/** The over a group challenge plays: the same 6 balls for everyone, whatever day they open it. */
export function groupOver(ref: OverRef): OverDef {
  if (ref.kind === 'daily') return dailyOver(ref.key, ref.tier ?? 1);
  if (ref.kind === 'weekly') return weeklyOver(ref.key, ref.tier ?? 1);
  if (ref.kind === 'league') return leagueOver(ref.key);
  return getOver(ref.n);
}

const KEY = 'gully_group_v1';
/** The group challenge being played on this phone. */
export function loadGroup(): Group | null { try { return readGroup(sessionStorage.getItem(KEY)); } catch { return null; } }
export function saveGroup(g: Group | null) { try { if (g) sessionStorage.setItem(KEY, groupCode(g)); else sessionStorage.removeItem(KEY); } catch { /* ignore */ } }
const NAME_KEY = 'gully_group_name';
export function loadMyName(): string { try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; } }
export function saveMyName(n: string) { try { localStorage.setItem(NAME_KEY, cleanName(n)); } catch { /* ignore */ } }
