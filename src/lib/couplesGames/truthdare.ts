/**
 * Couples round 4: Truth or Dare for two — pure rules, no screens.
 *
 * The same moves drive one phone and two phones online, so both phones
 * always agree:
 *   {t:'start', r, pack}            a new game (online: seat 0 sends it)
 *   {t:'spin', r, who, to, ms}      the spinner spun; the wheel lands on `who`
 *   {t:'choose', r, kind, prompt}   `who` picked truth or dare; prompt = index in that deck
 *   {t:'result', r, res}            `who` did it ('done') or chickened out
 * `r` is the game number, so a late move from an old game is ignored.
 * Moves from the other phone are checked (right turn, right player, a real
 * prompt, a spin that really lands on `who`) before they count.
 * Scores are lib/truthdare/partyScore.ts: truth +1, dare +2, chicken −1,
 * Double Dare after 3 dares in a row, first to 10 wins.
 */
import { newScores, scoreTurn, type PartyScores } from '../truthdare/partyScore';
import { flickPower, sliceAt, spinTarget } from '../truthdare/wheelSpin';

export type CtdPack = 'couples' | 'spicy';
export type CtdKind = 'T' | 'D';
export type CtdPhase = 'setup' | 'spin' | 'choose' | 'card' | 'over';

export interface CtdState {
  r: number;
  pack: CtdPack;
  phase: CtdPhase;
  /** Who spins next (they take turns). */
  spinner: 0 | 1;
  /** Whom the wheel picked this turn. */
  who: 0 | 1 | null;
  /** The last spin, for the wheel to play: id counts spins in this game. */
  spin: { id: number; to: number; ms: number } | null;
  /** Where the wheel rests before the next spin. */
  rest: number;
  kind: CtdKind | null;
  prompt: number | null;
  scores: PartyScores;
  /** Prompts already used this game, per kind (so they don't repeat until the deck runs out). */
  used: { T: number[]; D: number[] };
  last: { who: 0 | 1; gained: number; usedDouble: boolean; earnedDouble: boolean } | null;
}

export type CtdMove =
  | { t: 'start'; r: number; pack: CtdPack }
  | { t: 'spin'; r: number; who: 0 | 1; to: number; ms: number }
  | { t: 'choose'; r: number; kind: CtdKind; prompt: number }
  | { t: 'result'; r: number; res: 'done' | 'chicken' };

export const newCtd = (): CtdState => ({ r: 0, pack: 'couples', phase: 'setup', spinner: 0, who: null, spin: null, rest: 0, kind: null, prompt: null, scores: newScores(2), used: { T: [], D: [] }, last: null });

const isSeat = (x: unknown): x is 0 | 1 => x === 0 || x === 1;

/** A move from the other phone, checked for shape; null if it isn't one. */
export function parseCtdMove(raw: unknown): CtdMove | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  if (!Number.isInteger(m.r) || (m.r as number) < 1) return null;
  const r = m.r as number;
  if (m.t === 'start' && (m.pack === 'couples' || m.pack === 'spicy')) return { t: 'start', r, pack: m.pack };
  if (m.t === 'spin' && isSeat(m.who) && typeof m.to === 'number' && Number.isFinite(m.to) && typeof m.ms === 'number' && m.ms >= 500 && m.ms <= 8000) return { t: 'spin', r, who: m.who, to: m.to, ms: m.ms };
  if (m.t === 'choose' && (m.kind === 'T' || m.kind === 'D') && Number.isInteger(m.prompt) && (m.prompt as number) >= 0) return { t: 'choose', r, kind: m.kind, prompt: m.prompt as number };
  if (m.t === 'result' && (m.res === 'done' || m.res === 'chicken')) return { t: 'result', r, res: m.res };
  return null;
}

/**
 * Apply a move. `from` is the seat that sent it (null on one phone, where
 * either player may tap). `deckSize` tells how many truths and dares the
 * pack has, so a prompt number can be checked. Returns the same state object
 * when the move doesn't count.
 */
export function applyCtd(s: CtdState, m: CtdMove, from: 0 | 1 | null, deckSize: (pack: CtdPack, kind: CtdKind) => number): CtdState {
  if (m.t === 'start') {
    if (m.r <= s.r) return s;
    if (from !== null && from !== 0) return s; // online, seat 0 starts games
    return { ...newCtd(), r: m.r, pack: m.pack, phase: 'spin', spinner: ((m.r + 1) % 2) as 0 | 1, rest: s.rest };
  }
  if (m.r !== s.r) return s;
  if (m.t === 'spin') {
    if (s.phase !== 'spin' || (from !== null && from !== s.spinner)) return s;
    if (m.to < s.rest + 360 || m.to > s.rest + 360 * 12 || sliceAt(m.to, 2) !== m.who) return s;
    return { ...s, phase: 'choose', who: m.who, spin: { id: (s.spin?.id ?? 0) + 1, to: m.to, ms: m.ms }, rest: m.to, kind: null, prompt: null, last: null };
  }
  if (m.t === 'choose') {
    if (s.phase !== 'choose' || s.who === null || (from !== null && from !== s.who)) return s;
    if (m.prompt >= deckSize(s.pack, m.kind)) return s;
    const used = { ...s.used, [m.kind]: [...s.used[m.kind], m.prompt] };
    return { ...s, phase: 'card', kind: m.kind, prompt: m.prompt, used };
  }
  // result
  if (s.phase !== 'card' || s.who === null || s.kind === null || (from !== null && from !== s.who)) return s;
  const res = m.res === 'chicken' ? 'chicken' : s.kind === 'T' ? 'truth' : 'dare';
  const sc = scoreTurn(s.scores, s.who, res);
  return {
    ...s,
    scores: sc.scores,
    phase: sc.scores.winner !== null ? 'over' : 'spin',
    spinner: (s.spinner === 0 ? 1 : 0),
    last: { who: s.who, gained: sc.gained, usedDouble: sc.usedDouble, earnedDouble: sc.earnedDouble },
    who: null, kind: null, prompt: null,
  };
}

/** A spin for the spinner's phone to send: a random landing for two players, past where the wheel rests. */
export function makeSpin(s: CtdState, pxPerMs: number, rand: () => number = Math.random): CtdMove & { t: 'spin' } {
  const who = (rand() < 0.5 ? 0 : 1) as 0 | 1;
  const { turns, ms } = flickPower(pxPerMs);
  return { t: 'spin', r: s.r, who, to: spinTarget(s.rest, who, 2, turns, rand()), ms };
}

/** A prompt number not used yet this game (or any, once the deck has run out). */
export function pickPrompt(s: CtdState, kind: CtdKind, size: number, rand: () => number = Math.random): number {
  if (size <= 0) return 0;
  const used = new Set(s.used[kind]);
  const left = Array.from({ length: size }, (_, i) => i).filter((i) => !used.has(i));
  const pool = left.length ? left : Array.from({ length: size }, (_, i) => i);
  return pool[Math.floor(rand() * pool.length)];
}
