/**
 * Automated test player for Snake. It plays with the real engine rules.
 *
 * Each tick it:
 * 1. Finds the shortest path to the food. The search knows where the body
 *    will have moved away by the time the head gets there, and where every
 *    mongoose will be.
 * 2. Takes that path only if, after eating, the snake can still reach its
 *    own tail (so it never traps itself).
 * 3. Otherwise it follows its tail / picks the roomiest safe move until the
 *    food becomes safe to reach.
 */
import { advanceMongoose, mongooseCell, newGame, starsFor, step, tick, turn, OPPOSITE, type Dir, type Mongoose, type State } from './engine';

const REVISITS = 3;
const cloneM = (ms: Mongoose[]) => ms.map((m) => ({ ...m }));

/** Mongoose cells for the next T ticks: future[t] = cells after t ticks. */
export function mongooseFuture(s: State, T: number): number[][] {
  const ms = cloneM(s.mongooses), out: number[][] = [ms.map(mongooseCell)];
  for (let t = 1; t <= T; t++) { for (const m of ms) advanceMongoose(m); out.push(ms.map(mongooseCell)); }
  return out;
}

/**
 * Time-aware search from the head. Body segment k (0 = head) is gone after
 * len-k ticks. Returns the first move of the shortest path to `target`
 * (or -1) and the path itself.
 */
export function search(s: State, snake: number[], target: number, mong: number[][] | null, grow: boolean): { first: Dir | -1; path: number[] } {
  const N2 = s.N * s.N, len = snake.length;
  const freeAt = new Int32Array(N2);
  for (let k = 0; k < len; k++) freeAt[snake[k]] = len - k + (grow ? 1 : 0);
  if (!grow) freeAt[snake[len - 1]] = 1; // tail leaves on the first tick
  const T = mong ? mong.length - 1 : 0;
  // A cell may be visited a few times (so the search can "wait" by looping
  // until the body has moved away), but a path never runs into the new body
  // it lays down itself.
  const seen = new Uint8Array(N2);
  seen[snake[0]] = REVISITS;
  const qc: number[] = [snake[0]], qt: number[] = [0], qp: number[] = [-1];
  for (let h = 0; h < qc.length; h++) {
    const c = qc[h], t = qt[h];
    if (t > N2) break;
    for (let d = 0; d < 4; d++) {
      const n = step(s, c, d as Dir);
      if (n < 0 || s.board.walls[n]) continue;
      const nt = t + 1;
      if (freeAt[n] > nt) continue;
      if (mong) {
        const tt = Math.min(nt, T), now = mong[tt], before = mong[Math.min(t, T)];
        let bad = false;
        for (let k = 0; k < now.length; k++) if (now[k] === n || (before[k] === n && now[k] === c)) { bad = true; break; }
        if (bad) continue;
      }
      if (seen[n] >= REVISITS) continue;
      if (seen[n]) {
        let own = false;
        for (let i = h, k = 0; i >= 0 && k < len - 1; i = qp[i], k++) if (qc[i] === n) { own = true; break; }
        if (own) continue;
      }
      seen[n]++;
      qc.push(n); qt.push(nt); qp.push(h);
      if (n === target) {
        const path: number[] = [];
        for (let i = qc.length - 1; i > 0; i = qp[i]) path.unshift(qc[i]);
        const second = path[0];
        let first: Dir | -1 = -1;
        for (let dd = 0; dd < 4; dd++) if (step(s, snake[0], dd as Dir) === second) first = dd as Dir;
        return { first, path };
      }
    }
  }
  return { first: -1, path: [] };
}

/** The snake after following `path`, eating at the end. */
export function follow(snake: number[], path: number[]): number[] {
  const out = snake.slice();
  path.forEach((c, i) => { out.unshift(c); if (i < path.length - 1) out.pop(); });
  return out;
}

function roomAfter(s: State, snake: number[]): number {
  const N2 = s.N * s.N, busy = new Uint8Array(N2);
  for (let k = 0; k < snake.length - 1; k++) busy[snake[k]] = 1;
  const q = [snake[0]]; const seen = new Uint8Array(N2); seen[snake[0]] = 1;
  let n = 0;
  for (let h = 0; h < q.length; h++) { n++; for (let d = 0; d < 4; d++) { const c = step(s, q[h], d as Dir); if (c >= 0 && !seen[c] && !busy[c] && !s.board.walls[c]) { seen[c] = 1; q.push(c); } } }
  return n;
}

export function tailReachable(s: State, snake: number[]): boolean {
  if (snake.length < 2) return true;
  return search(s, snake, snake[snake.length - 1], null, false).first !== -1;
}

export function chooseDir(s: State, r: () => number = Math.random): Dir {
  const T = s.N * s.N;
  const mong = s.mongooses.length ? mongooseFuture(s, T) : null;
  // 1. safe shortest path to the food
  if (s.food >= 0) {
    const { first, path } = search(s, s.snake, s.food, mong, false);
    if (first !== -1) {
      const after = follow(s.snake, path);
      if (after.length >= s.N * s.N - 2 || tailReachable(s, after) || s.eaten + 1 >= s.cfg.goal) return first;
      // the tail is behind a wall of body, but there is plenty of room to wait
      // for it (or we've been circling a long time): accept
      const room = roomAfter(s, after);
      if (room >= after.length * 2 + 6 || (s.sinceFood > s.N * s.N && room > after.length)) return first;
    }
  }
  // 2. otherwise: the safest roomy move that keeps the tail in reach
  let best: Dir = s.dir, bestScore = -Infinity;
  for (let d = 0; d < 4; d++) {
    if (d === OPPOSITE(s.dir)) continue;
    const n = step(s, s.snake[0], d as Dir);
    if (n < 0 || s.board.walls[n]) continue;
    if (s.snake.slice(0, -1).includes(n)) continue;
    if (mong && (mong[1].includes(n) || mong[0].some((c, k) => c === n && mong[1][k] === s.snake[0]))) continue;
    const moved = [n, ...s.snake.slice(0, -1)];
    const score = (tailReachable(s, moved) ? 10_000 : 0) + roomAfter(s, moved) * 10 + r() * 5;
    if (score > bestScore) { bestScore = score; best = d as Dir; }
  }
  return best;
}

export interface PlayResult { won: boolean; attempts: number; ticks: number; score: number; stars: number; cause?: string }

/** Play one attempt to the end. */
export function playOnce(level: number, attempt: number, maxTicks = 0): State {
  const s = newGame(level, attempt);
  const r = (() => { let a = (level * 7919 + attempt * 104729) >>> 0; return () => ((a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296); })();
  s.status = 'playing';
  const cap = maxTicks || s.cfg.goal * s.N * s.N;
  while (s.status === 'playing' && s.ticks < cap) {
    turn(s, chooseDir(s, r));
    tick(s);
  }
  return s;
}

/** Try a level up to `tries` times; report the first win (or the last loss). */
export function playLevel(level: number, tries = 5): PlayResult {
  let last: State | null = null;
  for (let a = 0; a < tries; a++) {
    const s = playOnce(level, a);
    last = s;
    if (s.status === 'won') return { won: true, attempts: a + 1, ticks: s.ticks, score: s.score, stars: starsFor(s) };
  }
  return { won: false, attempts: tries, ticks: last!.ticks, score: last!.score, stars: 0, cause: last!.cause || 'stuck' };
}
