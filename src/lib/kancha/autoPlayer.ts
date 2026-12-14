/**
 * Automated test player for Kancha. Plays a level like a careful human,
 * using the SAME engine as the game screen: for the golis that matter it
 * aims "through" them towards the goal (out of the circle / into the pit),
 * tries a few angles and powers, runs each shot in the physics, and takes the
 * best one. Used to prove every one of the 10,000 levels can be finished.
 */
import { CIRCLE, cloneState, goalReached, newGame, PIT, shoot, simulate, starsFor, striker, tick, type Marble, type State } from './engine';

const SUB_EVAL = 2; // coarser physics while thinking (the real shot uses the full physics)

function value(before: State, after: State): number {
  if (after.phase === 'won') return 1e6 - after.shotsUsed * 10;
  let v = 0;
  if (after.cfg.mode === 'pit') v += (after.potted - before.potted) * 120;
  else if (after.cfg.mode === 'king') {
    v -= (after.fouls - before.fouls) * 45;
    // breaking up the guards around the Raja is worth a foul
    const guards = (st: State) => { const k = st.marbles.find((m) => m.kind === 'king')!; return st.marbles.filter((m) => m.kind === 'target' && Math.hypot(m.x - k.x, m.y - k.y) < 48).length; };
    v += (guards(before) - guards(after)) * 30;
  }
  else v += (after.outCount - before.outCount) * 100;
  // progress for golis still in play
  for (const m of after.marbles) {
    if (m.gone || m.kind === 'striker') continue;
    if (after.cfg.mode === 'king' && m.kind !== 'king') continue;
    const b = before.marbles[m.id];
    if (after.cfg.mode === 'pit') v += (Math.hypot(b.x - PIT.x, b.y - PIT.y) - Math.hypot(m.x - PIT.x, m.y - PIT.y)) * 0.25;
    else v += (Math.hypot(m.x - CIRCLE.x, m.y - CIRCLE.y) - Math.hypot(b.x - CIRCLE.x, b.y - CIRCLE.y)) * 0.35;
  }
  // a good place for the next shot: close to golis that still matter, with a clear line to them
  const st = striker(after);
  let near = 1e9, clear = 0;
  for (const m of after.marbles) {
    if (m.gone || m.kind === 'striker' || (after.cfg.mode === 'king' && m.kind !== 'king')) continue;
    near = Math.min(near, Math.hypot(m.x - st.x, m.y - st.y));
    if (clear < 3 && lineClear(after, st, m)) clear++;
  }
  if (near < 1e9) v -= near * 0.04;
  v += clear * 9;
  return v;
}

/** Can the striker roll straight to goli m without touching a stone, plank or another goli? */
export function lineClear(s: State, a: Marble, m: Marble) {
  const dx = m.x - a.x, dy = m.y - a.y, L = Math.hypot(dx, dy) || 1;
  const segDist = (px: number, py: number) => { const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / (L * L))); return Math.hypot(a.x + dx * t - px, a.y + dy * t - py); };
  for (const o of s.stones) if (segDist(o.x, o.y) < o.r + a.r) return false;
  for (const o of s.marbles) if (o !== m && o !== a && !o.gone && segDist(o.x, o.y) < o.r + a.r && Math.hypot(o.x - a.x, o.y - a.y) < L) return false;
  for (const b of s.blocks) {
    for (let k = 0; k <= 20; k++) { const x = a.x + (dx * k) / 20, y = a.y + (dy * k) / 20; if (x > b.x - a.r && x < b.x + b.w + a.r && y > b.y - a.r && y < b.y + b.h + a.r) return false; }
  }
  return true;
}

function goalDir(s: State, m: Marble) {
  if (s.cfg.mode === 'pit') { const dx = PIT.x - m.x, dy = PIT.y - m.y, d = Math.hypot(dx, dy) || 1; return { x: dx / d, y: dy / d, dist: d }; }
  const dx = m.x - CIRCLE.x, dy = m.y - CIRCLE.y, d = Math.hypot(dx, dy) || 1;
  // straight out of the circle, a little towards "down" (where the striker is) is fine too
  return { x: dx / d, y: dy / d, dist: CIRCLE.r - d + 20 };
}

export interface Shot { angle: number; power: number; value: number }

/** Best shot for the current position. */
export function bestShot(s: State, wide = false): Shot {
  const st = striker(s);
  const relevant = s.marbles.filter((m) => !m.gone && m.kind !== 'striker' && (s.cfg.mode !== 'king' || m.kind === 'king'));
  if (s.cfg.mode === 'king') { // guards next to the Raja are worth knocking away
    const k = relevant[0];
    if (k) for (const m of s.marbles) if (m.kind === 'target' && !m.gone && Math.hypot(m.x - k.x, m.y - k.y) < 48) relevant.push(m);
  }
  // nearest few golis first (they are the easiest to hit cleanly)
  relevant.sort((a, b) => (a.kind === 'king' ? -1e4 : 0) + Math.hypot(a.x - st.x, a.y - st.y) - (b.kind === 'king' ? -1e4 : 0) - Math.hypot(b.x - st.x, b.y - st.y));
  const picks = relevant.slice(0, wide ? 7 : 4);
  const powers = s.cfg.mode === 'pit' ? [0.24, 0.34, 0.46, 0.6] : [0.4, 0.6, 0.8, 1];
  const offs = wide ? [0, -0.035, 0.035, -0.09, 0.09, -0.16, 0.16] : [0, -0.04, 0.04];
  let best: Shot = { angle: -Math.PI / 2, power: 0.6, value: -1e9 };
  const tryShot = (angle: number, power: number) => {
    const t = cloneState(s);
    shoot(t, angle, power);
    simulate(t, 420, SUB_EVAL);
    const v = value(s, t);
    if (v > best.value) best = { angle, power, value: v };
  };
  for (const m of picks) {
    const g = goalDir(s, m);
    const ax = m.x - g.x * (m.r + st.r), ay = m.y - g.y * (m.r + st.r);
    const base = Math.atan2(ay - st.y, ax - st.x);
    for (const o of offs) for (const p of powers) tryShot(base + o, p);
    if (best.value >= 1e5) break;
  }
  // move the striker somewhere better (around planks/stones, off the walls)
  if (best.value < 30) for (let i = 0; i < 12; i++) for (const p of [0.3, 0.55]) tryShot(-Math.PI + (i / 12) * Math.PI * 2 + 0.1, p);
  return best;
}

export interface PlayResult { level: number; won: boolean; attempts: number; shots: number; stars: number; score: number }

/** Play one level; a new try waits different amounts of time between shots (moving dangers are elsewhere). */
export function playLevel(level: number, maxAttempts = 5): PlayResult {
  let last: State | null = null;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const s = newGame(level, attempt);
    let wait = (attempt * 37) % 90;
    let guard = 0;
    while ((s.phase === 'aim' || s.phase === 'roll') && guard++ < 40000) {
      if (s.phase === 'aim') {
        for (let i = 0; i < 20 + wait; i++) { tick(s); s.hits.length = 0; if (s.phase !== 'aim') break; }
        if (s.phase !== 'aim') continue;
        const b = bestShot(s, attempt > 1);
        shoot(s, b.angle, b.power);
        wait = (wait * 7 + 23) % 110;
      }
      tick(s); s.hits.length = 0;
    }
    last = s;
    if (s.phase === 'won' && goalReached(s)) return { level, won: true, attempts: attempt + 1, shots: s.shotsUsed, stars: starsFor(s), score: s.score };
  }
  return { level, won: false, attempts: maxAttempts, shots: last!.shotsUsed, stars: 0, score: last!.score };
}
