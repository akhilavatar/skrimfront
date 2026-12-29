/**
 * UPI Scam Buster — the rules of a round: what each answer is worth, the
 * stars, and when a round is won. The level checker and the screen use the
 * same code.
 */
import type { Item, Verdict } from './content';
import { pattern } from './content';

export type Answer = 'scam' | 'safe' | 'check';
export type RoundKind = 'normal' | 'challenge' | 'boss' | 'finale';

export interface RoundDef {
  /** overall round number (1 to 10,000), or 900,000+ for the daily and weekly rounds */
  id: number;
  world: number;
  seed: number;
  items: Item[];
  /** seconds for the whole round */
  time: number;
  kind: RoundKind;
  /** the third button, "Check first", is offered */
  check: boolean;
  /** a long con: every item is the next message in one chat thread */
  thread?: boolean;
}

/** Points for a right answer, and the most a fast answer adds on top. */
export const ITEM_POINTS = 100;
export const SPEED_MAX = 50;
/** An answer within this many seconds gets some speed bonus. */
export const SPEED_WINDOW = 6;
/** Extra points for a round with every answer right. */
export const PERFECT_BONUS = 100;
/** From this many right answers in a row, each right answer adds a streak bonus. */
export const STREAK_FROM = 3;
export const STREAK_BONUS = 10;
/** The most items a round can have (keeps the score under the server's ceiling of 2,000). */
export const MAX_ITEMS = 12;

/** The right answer for an item in this round (a "check" item counts as a scam where "Check first" isn't offered). */
export function rightAnswer(round: RoundDef, item: Item): Verdict {
  const v = pattern(item.pid).verdict;
  return v === 'check' && !round.check ? 'scam' : v;
}

export function isRight(round: RoundDef, item: Item, a: Answer): boolean {
  return rightAnswer(round, item) === a;
}

/** Points for one answer: 100 when right, plus up to 50 for answering fast (`window` is longer in Parents mode). */
export function answerPoints(right: boolean, seconds: number, window = SPEED_WINDOW): number {
  if (!right) return 0;
  return ITEM_POINTS + Math.round(SPEED_MAX * Math.max(0, 1 - seconds / window));
}

export interface Given {
  item: Item; answer: Answer | null; seconds: number;
  /** This message's speed-bonus seconds (round 7: longer messages get longer); the round's window when missing. */
  window?: number;
}

/** How many right answers in a row end at answer i (0 when answer i is wrong or missing). */
export function streakAt(round: RoundDef, given: Given[], i: number): number {
  let n = 0;
  for (let k = i; k >= 0; k--) {
    const g = given[k];
    if (!g?.answer || !isRight(round, g.item, g.answer)) break;
    n += 1;
  }
  return n;
}

/** Points for answer i: right-answer and speed points, plus the streak bonus from the third right answer in a row. */
export function pointsAt(round: RoundDef, given: Given[], i: number, window = SPEED_WINDOW): number {
  const g = given[i];
  const right = !!g?.answer && isRight(round, g.item, g.answer);
  if (!right) return 0;
  return answerPoints(true, g.seconds, g.window ?? window) + (streakAt(round, given, i) >= STREAK_FROM ? STREAK_BONUS : 0);
}

/** 3 stars for every answer right, 2 for at least 80%, 1 for at least 60% (unanswered items count as wrong). */
export function starsFor(round: RoundDef, given: Given[]): 0 | 1 | 2 | 3 {
  const right = given.filter((g) => g.answer && isRight(round, g.item, g.answer)).length;
  const share = right / Math.max(1, round.items.length);
  return share >= 1 ? 3 : share >= 0.8 ? 2 : share >= 0.6 ? 1 : 0;
}

export function scoreFor(round: RoundDef, given: Given[], window = SPEED_WINDOW): number {
  let s = 0;
  for (let i = 0; i < given.length; i++) s += pointsAt(round, given, i, window);
  if (starsFor(round, given) === 3) s += PERFECT_BONUS;
  return s;
}

/** The highest score a round could give (every answer right at once, all in one streak); 2,000 at most for 12 items. */
export function maxScore(round: RoundDef): number {
  const n = round.items.length;
  return n * (ITEM_POINTS + SPEED_MAX) + Math.max(0, n - STREAK_FROM + 1) * STREAK_BONUS + PERFECT_BONUS;
}
