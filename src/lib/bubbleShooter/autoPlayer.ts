/**
 * Automated test player for Bubble Shooter. Plays a level the way a careful
 * human would, using the SAME engine as the game screen: it tries every
 * aim angle (and swapping to the next bubble), looks at where each shot
 * would land, and picks the best one. Used to prove every one of the
 * 10,000 levels can actually be finished.
 */
import { applyShot, cloneState, colourOf, COLS, LOSE_ROW, lowestRow, MAX_ANGLE, MAX_ROWS, MIN_ANGLE, newGame, starsFor, swap, traceShot, type State } from './engine';

const ANGLES: number[] = [];
for (let a = MIN_ANGLE; a <= MAX_ANGLE + 1e-9; a += 0.025) ANGLES.push(a);

interface Option { cell: [number, number]; useNext: boolean; value: number }

function evaluate(s: State, cell: [number, number], colour: number): number {
  const t = cloneState(s);
  const before = t.misses;
  const res = applyShot(t, cell, colour);
  if (t.status === 'won') return 1e6 - t.shots;
  if (t.status === 'lost') return -1e6;
  let v = res.popped * 10 + res.dropped * 14 + res.bombed * 9 + res.cracked * 6;
  if (!res.popped) {
    // no pop: prefer building a group of the same colour, and keep the board high
    let same = 0;
    const [c, r] = cell;
    for (const [x, y] of neighboursOf(t, c, r)) if (colourOf(t.grid[y * COLS + x]) === colour) same++;
    v += same * 4 - (before + 1 >= s.cfg.dropEvery ? 6 : 0);
  }
  v -= Math.max(0, lowestRow(t.grid) - (LOSE_ROW - 5)) * 6;
  return v;
}

function neighboursOf(t: State, c: number, r: number) {
  // lazy import-free copy of engine.neighbours to keep this file standalone-ish
  const shifted = ((r + t.parity) & 1) === 1;
  const a = shifted ? c : c - 1, b = shifted ? c + 1 : c;
  return [[c - 1, r], [c + 1, r], [a, r - 1], [b, r - 1], [a, r + 1], [b, r + 1]].filter(([x, y]) => y >= 0 && y < MAX_ROWS && x >= 0 && x < (((y + t.parity) & 1) ? COLS - 1 : COLS));
}

/** Best move for the current position. */
export function chooseMove(s: State): { angle: number; useNext: boolean } {
  const seen = new Map<string, number>();
  let best: (Option & { angle: number }) | null = null;
  for (const angle of ANGLES) {
    const { cell } = traceShot(s, angle);
    const key = `${cell[0]},${cell[1]}`;
    if (seen.has(key)) continue;
    seen.set(key, angle);
    for (const useNext of [false, true]) {
      if (useNext && s.next === s.current) continue;
      const value = evaluate(s, cell, useNext ? s.next : s.current) - (useNext ? 0.01 : 0);
      if (!best || value > best.value) best = { cell, useNext, value, angle };
    }
  }
  return best ? { angle: best.angle, useNext: best.useNext } : { angle: 0, useNext: false };
}

export interface PlayResult { level: number; won: boolean; attempts: number; shots: number; stars: number; score: number }

/** Play one level; retry with a new shooter order (like pressing Retry) up to `maxAttempts`. */
export function playLevel(level: number, maxAttempts = 5, maxShots = 400): PlayResult {
  let last: State | null = null;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const s = newGame(level, attempt);
    while (s.status === 'playing' && s.shots < maxShots) {
      const m = chooseMove(s);
      if (m.useNext) swap(s);
      applyShot(s, traceShot(s, m.angle).cell, s.current);
    }
    last = s;
    if (s.status === 'won') return { level, won: true, attempts: attempt + 1, shots: s.shots, stars: starsFor(s), score: s.score };
  }
  return { level, won: false, attempts: maxAttempts, shots: last!.shots, stars: 0, score: last!.score };
}
