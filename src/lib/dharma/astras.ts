/**
 * Dharmakshetra — punya, upgrades and astras.
 *
 * Punya: every star won in a level is one punya point (the stars are already
 * saved on the server, so punya needs no new saving). Punya is spent on
 * upgrades and on taking up an astra. What has been spent is kept on this
 * phone, like the gear in the other games.
 *
 * Upgrades: each brother has three: Strength (harder hits), Breath (the
 * special charges sooner) and Armour (an extra heart at the 3rd and 5th
 * step). Each step opens once enough levels are cleared, so something new
 * keeps coming.
 *
 * Astras follow the story (Critical Edition, BORI; other versions exist):
 * - At the tournament of skill in Hastinapur, Arjuna shows the astras of
 *   fire, water and wind that Drona taught him (part 1 finale).
 * - In the forest years, Shiva gives Arjuna the Pashupata after their meeting
 *   as the hunter (level 3,400), and then Arjuna receives Indra's astras in
 *   the heavens (level 3,500). Arjuna never used the Pashupata in the war, so
 *   the game shows it in the book and never in a battle.
 * - In the forest, Bhima meets Hanuman, his elder brother through Vayu, who
 *   blesses him (level 3,600).
 * - After the Yaksha's questions, Dharma blesses Yudhishthira (level 4,000).
 * An astra opens only once the story level that gives it is cleared. The
 * level numbers here point at those story levels (the part finales and story
 * levels come in their part's round).
 *
 * The level checker always plays without upgrades or astras, so every level
 * can be won with the starting weapon.
 */
import type { AstraId, BrotherId, Kit } from './engine';

export interface Astra {
  id: AstraId | 'pashupata';
  brother: BrotherId;
  emoji: string;
  /** the story level that gives it: cleared means it can be taken up */
  givenAt: number;
  /** punya to take it up */
  cost: number;
  /** shown in the book, never used in a battle (as in the story) */
  bookOnly?: boolean;
}
export const ASTRAS: Astra[] = [
  { id: 'agneya', brother: 'arjuna', emoji: '🔥', givenAt: 1000, cost: 30 },
  { id: 'varuna', brother: 'arjuna', emoji: '🌊', givenAt: 1000, cost: 30 },
  { id: 'vayavya', brother: 'arjuna', emoji: '🌬️', givenAt: 1000, cost: 30 },
  { id: 'aindra', brother: 'arjuna', emoji: '⚡', givenAt: 3500, cost: 80 },
  { id: 'pashupata', brother: 'arjuna', emoji: '🔱', givenAt: 3400, cost: 0, bookOnly: true },
  { id: 'hanuman', brother: 'bhima', emoji: '🐒', givenAt: 3600, cost: 60 },
  { id: 'dharma', brother: 'yudhishthira', emoji: '🪷', givenAt: 4000, cost: 60 },
];

export type Track = 'power' | 'speed' | 'armour';
export const TRACKS: Track[] = ['power', 'speed', 'armour'];
/** Step k (1 to 5) of an upgrade opens after this many levels are cleared, and costs 5 × k punya. */
export const STEP_AT = [0, 10, 60, 250, 1000, 3000];
export const stepCost = (k: number) => 5 * k;

export interface Saved {
  spent: number;
  up: Partial<Record<BrotherId, Partial<Record<Track, number>>>>;
  /** astras taken up (punya paid) */
  owned: AstraId[];
  /** the astra each brother carries into battle */
  carry: Partial<Record<BrotherId, AstraId>>;
}
const KEY = 'dharma_punya_v1';
export const EMPTY: Saved = { spent: 0, up: {}, owned: [], carry: {} };
export function loadSaved(): Saved { try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return EMPTY; } }
export function storeSaved(s: Saved) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }

/** Punya left to spend: one for every star, less what has been spent. */
export const punyaLeft = (stars: number, sv: Saved) => Math.max(0, stars - sv.spent);
export const stepOf = (sv: Saved, b: BrotherId, t: Track) => sv.up[b]?.[t] ?? 0;

/** Can the next step of an upgrade be bought now? Returns why not, or null. */
export function canStep(sv: Saved, b: BrotherId, t: Track, stars: number, cleared: number): 'max' | 'level' | 'punya' | null {
  const k = stepOf(sv, b, t) + 1;
  if (k > 5) return 'max';
  if (cleared < STEP_AT[k]) return 'level';
  if (punyaLeft(stars, sv) < stepCost(k)) return 'punya';
  return null;
}
export function buyStep(sv: Saved, b: BrotherId, t: Track): Saved {
  const k = stepOf(sv, b, t) + 1;
  return { ...sv, spent: sv.spent + stepCost(k), up: { ...sv.up, [b]: { ...(sv.up[b] ?? {}), [t]: k } } };
}
export function canTake(sv: Saved, a: Astra, stars: number, cleared: number): 'owned' | 'book' | 'story' | 'punya' | null {
  if (a.bookOnly) return cleared >= a.givenAt ? 'book' : 'story';
  if (sv.owned.includes(a.id as AstraId)) return 'owned';
  if (cleared < a.givenAt) return 'story';
  if (punyaLeft(stars, sv) < a.cost) return 'punya';
  return null;
}
export function take(sv: Saved, a: Astra): Saved {
  return { ...sv, spent: sv.spent + a.cost, owned: [...sv.owned, a.id as AstraId], carry: { ...sv.carry, [a.brother]: a.id as AstraId } };
}
export function carry(sv: Saved, b: BrotherId, id: AstraId | null): Saved {
  const c = { ...sv.carry }; if (id) c[b] = id; else delete c[b];
  return { ...sv, carry: c };
}

/** The kit for a battle with this brother: his upgrades and the astra he carries (only one he owns). */
export function kitFor(sv: Saved, b: BrotherId): Kit {
  const a = sv.carry[b];
  const armour = stepOf(sv, b, 'armour');
  return { power: stepOf(sv, b, 'power'), speed: stepOf(sv, b, 'speed'), hearts: (armour >= 3 ? 1 : 0) + (armour >= 5 ? 1 : 0), astra: a && sv.owned.includes(a) ? a : undefined };
}
