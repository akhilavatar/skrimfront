/**
 * India Unbound — the daily case, the weekly city challenge and endless cases
 * (round 19).
 *
 * - The daily case is one made case for everyone in India, new at 6 AM IST.
 *   The app records the actions the player takes and the server replays them
 *   with the same rules (skrimback src/data/unbound/, keep both in step); the
 *   server also times the case itself, from when it was opened to when it
 *   was closed, so the day's board is fair.
 * - The weekly city challenge is a boss case, new each Monday at 6 AM IST,
 *   checked the same way.
 * - Endless cases come after the last case: new cases made from the same
 *   parts, for practice. They pay no coins and change no progress.
 * The daily and weekly cases always have the whole team.
 */
import type { CaseDef } from './case/types';
import type { CaseState, Act } from './case/engine';
import type { CaseRef, Group } from './share';
import { DISTRICT_COUNT, DISTRICT_SIZE } from './districts';
import { hash } from './rng';
import { makeCase } from './maker/maker';
import { madeCase, verify } from './maker/sized';
import { isStory } from './levels';

const IST_MS = 5.5 * 3_600_000, SIX_MS = 6 * 3_600_000;
/** The case day (YYYY-MM-DD): it changes at 6 AM India time. */
export function caseDay(nowMs = Date.now()): string { return new Date(nowMs + IST_MS - SIX_MS).toISOString().slice(0, 10); }
/** The challenge week: the case day of the Monday it started. */
export function caseWeek(nowMs = Date.now()): string {
  const d = new Date(nowMs + IST_MS - SIX_MS);
  const back = (d.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - back)).toISOString().slice(0, 10);
}
/** Story case numbers inside a district (the server's copy skips the same ones). */
const STORY_LOCAL = new Set([111, 222, 333, 444, 555, 666, 777, 888, 1000]);

/** The day's case number: an ordinary case (not a challenge, boss or story) in any district. */
export function dailyCaseNo(day: string): number {
  const h = hash(`unbound-daily:${day}`);
  const district = 1 + (h % DISTRICT_COUNT);
  let local = 21 + (Math.floor(h / DISTRICT_COUNT) % 979);
  while (local % 10 === 0 || STORY_LOCAL.has(local)) local++;
  return (district - 1) * DISTRICT_SIZE + local;
}
/** The week's challenge: a boss case (every 100th) in any district. */
export function weeklyCaseNo(week: string): number {
  const h = hash(`unbound-weekly:${week}`);
  const district = 1 + (h % DISTRICT_COUNT);
  const local = 100 * (1 + (Math.floor(h / DISTRICT_COUNT) % 9));
  return (district - 1) * DISTRICT_SIZE + local;
}
export const dailyCase = (day: string): CaseDef => madeCase(dailyCaseNo(day));
export const weeklyCase = (week: string): CaseDef => madeCase(weeklyCaseNo(week));

/**
 * Endless case k (1, 2, 3, …): a new case made from the parts of an ordinary
 * case, with a seed the case table never uses, checked here before it opens.
 */
export function endlessCase(k: number): CaseDef {
  let n = 1 + (hash(`unbound-endless:${k}`) % (DISTRICT_COUNT * DISTRICT_SIZE - 1));
  while (isStory(n) || n <= 20) n = n >= DISTRICT_COUNT * DISTRICT_SIZE ? 21 : n + 1;
  for (let b = 100; b < 130; b++) {
    const c = makeCase(n, { bump: b + k * 31 });
    if (verify(c).ok) return { ...c, endless: k };
  }
  return { ...madeCase(n), endless: k };
}

/** A daily, weekly or endless case, as the case screen gets it. */
export interface Special {
  kind: 'daily' | 'weekly' | 'endless' | 'friend'; period?: string; k?: number; def: CaseDef;
  /** a friend's case (round 21): which case, and what to beat */
  ref?: CaseRef; beat?: number | null; mins?: number | null; group?: Group | null;
}
/** A friend's case from a link: any made case, or a day's or week's case. Story missions aren't sent. */
export function friendFor(ref: CaseRef | null, beat: number | null, mins: number | null, group: Group | null = null): Special | null {
  if (!ref) return null;
  if (ref.kind === 'case' && (isStory(ref.n) || ref.n === 1)) return null;
  const def = ref.kind === 'case' ? madeCase(ref.n) : ref.kind === 'daily' ? dailyCase(ref.key) : weeklyCase(ref.key);
  const period = ref.kind === 'case' ? `C${ref.n}` : `${ref.kind[0].toUpperCase()}${ref.key}`;
  return { kind: 'friend', period, def, ref, beat, mins, group };
}
export function specialFor(kind: string | null, nowMs = Date.now(), k = 1): Special | null {
  if (kind === 'daily') { const period = caseDay(nowMs); return { kind, period, def: dailyCase(period) }; }
  if (kind === 'weekly') { const period = caseWeek(nowMs); return { kind, period, def: weeklyCase(period) }; }
  if (kind === 'endless') return { kind, k, def: endlessCase(k) };
  return null;
}

/**
 * The half-played daily, weekly or endless case, kept on this phone only
 * (the daily and weekly cases change on their own, and endless cases are
 * practice). The daily and weekly saves keep the recorded actions too.
 */
export interface SpecialSave { s: CaseState; acts: Act[]; at?: string; x?: number; z?: number }
const KEY = (sp: Special) => `unbound_special_v1:${sp.kind}:${sp.period ?? sp.k}`;
export function loadSpecial(sp: Special): SpecialSave | null {
  try { const v = JSON.parse(localStorage.getItem(KEY(sp)) || 'null'); return v && v.s && Array.isArray(v.acts) ? v : null; } catch { return null; }
}
export function saveSpecial(sp: Special, v: SpecialSave) {
  try {
    // only one save of each kind: drop older days' saves
    for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k?.startsWith(`unbound_special_v1:${sp.kind}:`) && k !== KEY(sp)) localStorage.removeItem(k); }
    localStorage.setItem(KEY(sp), JSON.stringify(v));
  } catch { /* storage full: the case still plays */ }
}
export function clearSpecial(sp: Special) { try { localStorage.removeItem(KEY(sp)); } catch { /* ignore */ } }
/** The next endless case number this phone plays. */
export const endlessNext = () => Math.max(1, Number(localStorage.getItem('unbound_endless_v1') || 1));
export const endlessDone = (k: number) => { try { localStorage.setItem('unbound_endless_v1', String(Math.max(endlessNext(), k + 1))); } catch { /* ignore */ } };
