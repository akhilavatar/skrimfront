/**
 * Truth or Dare "Together" scores (Jan 2027): each turn scores, so a party
 * has something to play for.
 * - Truth answered +1, dare done +2, chicken out −1 (never below 0).
 * - Three dares in a row earn a Double Dare: your next dare counts twice.
 *   A truth starts your dare streak again (a waiting Double Dare stays).
 * - A chicken-out ends your streak and loses a waiting Double Dare.
 * - First to WIN_AT points wins the game.
 */
export const PARTY_POINTS = { truth: 1, dare: 2, chicken: -1 } as const;
export const DOUBLE_AFTER = 3;
export const WIN_AT = 10;

export type TurnResult = 'truth' | 'dare' | 'chicken';
export interface PartyPlayer { score: number; streak: number; best: number; double: boolean; truths: number; dares: number; chickens: number }
export interface PartyScores { players: PartyPlayer[]; winner: number | null; turns: number }

export const newPlayerScore = (): PartyPlayer => ({ score: 0, streak: 0, best: 0, double: false, truths: 0, dares: 0, chickens: 0 });
export function newScores(n: number): PartyScores { return { players: Array.from({ length: n }, newPlayerScore), winner: null, turns: 0 }; }

/** Score player `p`'s turn. Returns new scores (the old ones are not changed), the points gained and whether a Double Dare was used or earned. */
export function scoreTurn(s: PartyScores, p: number, r: TurnResult, winAt = WIN_AT): { scores: PartyScores; gained: number; usedDouble: boolean; earnedDouble: boolean } {
  if (s.winner !== null || !s.players[p]) return { scores: s, gained: 0, usedDouble: false, earnedDouble: false };
  const players = s.players.map((x) => ({ ...x }));
  const me = players[p];
  let gained = 0, usedDouble = false, earnedDouble = false;
  if (r === 'truth') { gained = PARTY_POINTS.truth; me.truths++; me.streak = 0; }
  else if (r === 'dare') {
    gained = PARTY_POINTS.dare * (me.double ? 2 : 1);
    usedDouble = me.double; me.double = false;
    me.dares++; me.streak++; me.best = Math.max(me.best, me.streak);
    if (me.streak % DOUBLE_AFTER === 0) { me.double = true; earnedDouble = true; }
  } else { gained = Math.max(PARTY_POINTS.chicken, -me.score) || 0; me.chickens++; me.streak = 0; me.double = false; }
  me.score += gained;
  const winner = me.score >= winAt ? p : null;
  return { scores: { players, winner, turns: s.turns + 1 }, gained, usedDouble, earnedDouble };
}

/** Players from first to last place (ties keep their order). */
export const ranking = (s: PartyScores) => s.players.map((x, i) => ({ i, score: x.score })).sort((a, b) => b.score - a.score || a.i - b.i).map((x) => x.i);
