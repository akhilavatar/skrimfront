/**
 * Gully Cricket Super Over — the text commentary, made in code from what
 * just happened: the shot, the bowler, the runs still needed and the balls
 * left. Each line has a few wordings, picked the same way every time for the
 * same over and ball, so a replay reads the same. The words themselves are
 * in i18n.ts and i18nMore.ts (keys starting com_).
 *
 * Round 10: many more wordings, a line about each gully on the first ball,
 * lines about the chase (an easy finish or a big ask), and no wording is
 * shown again while it is among the last few shown.
 */
import type { Delivery, How, OverDef, OverState } from './sim';
import { BALLS } from './sim';

/** How many wordings each kind of line has (com_<kind>_1 … com_<kind>_n). */
export const VARIANTS: Record<string, number> = {
  pre: 7, last: 4, six: 7, four: 5, wallFull: 2, side: 2, ground: 3, short: 3, edge: 3, miss: 4, bowled: 3, overWall: 2, window: 3, oneTip: 2, caught: 3, blocked: 2, washing: 2, well: 2, win: 3, lose: 3, stumped: 2, defended: 2, oneBounce: 2, drain: 2,
  needEasy: 2, needBig: 2,
  g1: 1, g2: 1, g3: 1, g4: 1, g5: 1, g6: 1, g7: 1, g8: 1, g9: 1, g10: 1,
};
/** A wording isn't shown again while it is among this many last shown. */
export const RECENT = 8;

export interface Line { key: string; vars: Record<string, string | number> }
let recent: string[] = [];
/** Call when an over starts, so the same over always reads the same. */
export function resetCommentary() { recent = []; }
const pick = (kind: string, n: number): string => {
  const v = VARIANTS[kind] ?? 1;
  let key = `com_${kind}_${(n % v) + 1}`;
  // the next wording that wasn't shown lately (with one wording, it simply repeats)
  for (let k = 0; k < v; k++) { const c = `com_${kind}_${((n + k) % v) + 1}`; if (!recent.includes(c)) { key = c; break; } }
  recent = [...recent, key].slice(-RECENT);
  return key;
};

/** The line before a ball. */
export function preBall(over: OverDef, s: OverState): Line {
  const need = Math.max(0, over.target - s.runs), left = BALLS - s.balls;
  const vars = { name: over.bowler, r: need, b: left };
  if (left === 1) return { key: pick('last', over.id + s.balls), vars };
  // now and then, a word on the chase: an easy finish, or a big ask
  const n = over.id * 7 + s.balls;
  if (s.balls > 0 && n % 2 === 0 && need > 0) {
    if (need <= left) return { key: pick('needEasy', n), vars };
    if (need > left * 4) return { key: pick('needBig', n), vars };
  }
  return { key: pick('pre', n), vars };
}

/** The lines before a ball: on the first ball, a word about the gully too. */
export function preLines(over: OverDef, s: OverState): Line[] {
  const first = s.balls === 0 && VARIANTS[`g${over.gully}`] ? [{ key: pick(`g${over.gully}`, over.id), vars: {} }] : [];
  return [...first, preBall(over, s)];
}

/** What the bowler gives away before a ball: a long run-up for a quick one, the wrist for spin. */
export function tellLine(over: OverDef, d: Delivery): Line | null {
  if (d.freeHit) return { key: 'com_freeHit', vars: {} };
  const turn = d.turn ?? 0;
  if (Math.abs(turn) >= 0.25) return { key: turn > 0 ? 'tell_spinOff' : 'tell_spinLeg', vars: { name: over.bowler } };
  if (d.speed >= 21) return { key: 'tell_quick', vars: { name: over.bowler } };
  return null;
}

/** The line after a ball (and, at the end of the over, the closing line). */
export function afterBall(over: OverDef, s: OverState, how: How, runs: number, catcher?: string): Line[] {
  const n = over.id * 13 + s.balls * 5;
  const lines: Line[] = [{ key: pick(how, n), vars: { name: over.bowler, r: runs, kid: catcher ?? '' } }];
  if (s.done) lines.push({ key: pick(s.won ? 'win' : 'lose', n), vars: { r: s.runs, t: over.target, name: over.bowler } });
  return lines;
}
