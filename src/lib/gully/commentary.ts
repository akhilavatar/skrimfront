/**
 * Gully Cricket Super Over — the text commentary, made in code from what
 * just happened: the shot, the bowler, the runs still needed and the balls
 * left. Each line has a few wordings, picked the same way every time for the
 * same over and ball, so a replay reads the same. The words themselves are
 * in i18n.ts (keys starting com_).
 */
import type { Delivery, How, OverDef, OverState } from './sim';
import { BALLS } from './sim';

/** How many wordings each kind of line has (com_<kind>_1 … com_<kind>_n). */
export const VARIANTS: Record<string, number> = {
  pre: 3, last: 2, six: 4, four: 3, wallFull: 2, side: 2, ground: 2, short: 2, edge: 2, miss: 2, bowled: 2, overWall: 2, window: 3, oneTip: 2, caught: 2, blocked: 2, washing: 2, well: 2, win: 2, lose: 2, stumped: 2, defended: 2, oneBounce: 2, drain: 2,
};

export interface Line { key: string; vars: Record<string, string | number> }
const pick = (kind: string, n: number): string => `com_${kind}_${(n % (VARIANTS[kind] ?? 1)) + 1}`;

/** The line before a ball. */
export function preBall(over: OverDef, s: OverState): Line {
  const need = Math.max(0, over.target - s.runs), left = BALLS - s.balls;
  const vars = { name: over.bowler, r: need, b: left };
  if (left === 1) return { key: pick('last', over.id), vars };
  return { key: pick('pre', over.id * 7 + s.balls), vars };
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
