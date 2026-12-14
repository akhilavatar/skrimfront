/**
 * Automated test player for Lagori. It plays with the real engine rules and
 * like a good (not perfect) human:
 * - Throw: it waits about a second, then picks the throw that hits the stack
 *   with the most room for error (shots around it also hit). Then it adds
 *   human-sized error: ~5% power, ~2.5° of angle, and letting go a few
 *   hundredths of a second early or late (matters when the stack slides).
 * - Rebuild: it needs ~0.65 s to find and tap each stone, sometimes taps the
 *   wrong one when the sizes are close (no highlight), and dodges each throw
 *   with human timing (± about a tenth of a second).
 */
import {
  BALL_START, dodge, dragToVelocity, MAX_DRAG, nextStone, release, simulateThrow, tapStone, tick, newGame, starsFor,
  type LevelConfig, type State,
} from './engine';

export interface Shot { dx: number; dy: number; room: number }

/** The best throw at tick t: most nearby throws also hit (most room for error). */
export function bestShot(cfg: LevelConfig, t: number): Shot | null {
  const A = 22, P = 14;
  const grid: boolean[][] = [];
  for (let a = 0; a < A; a++) {
    grid.push([]);
    const ang = -0.05 - (a / (A - 1)) * 1.35; // from flat to steep
    for (let p = 0; p < P; p++) {
      const len = 30 + (p / (P - 1)) * (MAX_DRAG - 30);
      const dx = -Math.cos(ang) * len, dy = -Math.sin(ang) * len;
      const { vx, vy } = dragToVelocity(dx, dy);
      grid[a].push(simulateThrow(cfg, t, vx, vy).result === 'hit');
    }
  }
  let best: Shot | null = null;
  for (let a = 0; a < A; a++) for (let p = 0; p < P; p++) {
    if (!grid[a][p]) continue;
    let room = 0;
    for (let da = -2; da <= 2; da++) for (let dp = -2; dp <= 2; dp++) if (grid[a + da]?.[p + dp]) room++;
    if (!best || room > best.room) {
      const ang = -0.05 - (a / (A - 1)) * 1.35, len = 30 + (p / (P - 1)) * (MAX_DRAG - 30);
      best = { dx: -Math.cos(ang) * len, dy: -Math.sin(ang) * len, room };
    }
  }
  return best;
}

/** Fraction of all throws (at tick t) that hit the stack — how forgiving a level is. */
export function hitFraction(cfg: LevelConfig, t = 60): number {
  let hit = 0, n = 0;
  for (let a = 0; a < 30; a++) for (let p = 0; p < 20; p++) {
    const ang = -0.05 - (a / 29) * 1.35, len = 30 + (p / 19) * (MAX_DRAG - 30);
    const { vx, vy } = dragToVelocity(-Math.cos(ang) * len, -Math.sin(ang) * len);
    n++; if (simulateThrow(cfg, t, vx, vy).result === 'hit') hit++;
  }
  return hit / n;
}

function gauss(r: () => number) { return Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r()); }

export interface PlayResult { won: boolean; attempts: number; stars: number; score: number; ballsUsed: number; hits: number; timeLeft: number; cause?: string }

/** Play one attempt like a good human. `skill` 1 = normal aiming error. */
export function playOnce(level: number, attempt: number, skill = 1): State {
  const s = newGame(level, attempt);
  let a = (level * 7919 + attempt * 104729 + 17) >>> 0;
  const r = () => ((a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296);
  let waitUntil = 60, nextTapAt = 0;
  let plan: { at: number; shot: Shot | null } | null = null;
  const plannedDodge = new Map<number, number>();
  while (s.phase !== 'won' && s.phase !== 'lost' && s.t < 20000) {
    if (s.phase === 'aim' && s.t >= waitUntil) {
      // plan for a moment slightly ahead, then let go a little early/late
      if (!plan) { const at = s.t + 8; plan = { at: at + Math.round(gauss(r) * 4 * skill), shot: bestShot(s.cfg, at) }; }
      if (s.t >= plan.at) {
        const shot = plan.shot;
        if (shot) {
          const len = Math.hypot(shot.dx, shot.dy) * (1 + gauss(r) * 0.05 * skill);
          const ang = Math.atan2(shot.dy, shot.dx) + gauss(r) * 0.045 * skill;
          release(s, Math.cos(ang) * len, Math.sin(ang) * len);
        } else release(s, -60, 20); // no clean shot: throw anyway
        plan = null;
        waitUntil = s.t + 60;
      }
    }
    if (s.phase === 'rebuild') {
      if (nextTapAt === 0) nextTapAt = s.t + 40;
      if (s.t >= nextTapAt) {
        // humans sometimes pick the wrong stone when sizes are close and there's no highlight
        const pWrong = s.cfg.hint ? 0.02 : Math.min(0.2, 0.6 / s.cfg.sizeStep);
        const n = nextStone(s), others = s.stones.filter((st) => !st.placed && st.id !== n);
        if (others.length && r() < pWrong * skill) tapStone(s, others[0].id);
        else tapStone(s, n);
        nextTapAt = s.t + 39;
      }
      s.throws.forEach((th, i) => {
        if (th.done) return;
        if (!plannedDodge.has(i)) plannedDodge.set(i, th.arrive - Math.round(s.cfg.dodgeTicks * 0.5 + gauss(r) * 7 * skill));
        if (s.t === plannedDodge.get(i)) dodge(s);
      });
    }
    tick(s);
  }
  return s;
}

export function playLevel(level: number, tries = 10): PlayResult {
  let last: State | null = null;
  for (let t = 0; t < tries; t++) {
    const s = playOnce(level, t);
    last = s;
    if (s.phase === 'won') return { won: true, attempts: t + 1, stars: starsFor(s), score: s.score, ballsUsed: s.ballsUsed, hits: s.hits, timeLeft: s.timeLeft };
  }
  return { won: false, attempts: tries, stars: 0, score: last!.score, ballsUsed: last!.ballsUsed, hits: last!.hits, timeLeft: last!.timeLeft, cause: last!.cause };
}

export { BALL_START };
