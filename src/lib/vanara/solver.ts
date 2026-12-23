/**
 * Vanara Veer — the level checker. A test player that searches for a way to
 * ring the bell with the real rules (engine.ts), losing no heart, using only
 * the lathi (the first weapon), so every level can be finished by anyone.
 *
 * It tries short "moves" (run, wait, jump with different holds, double jump,
 * jump-and-grab, swing for a while and let go, swing and grab the next hook)
 * and keeps going from where each one lands. The run it finds is replayed
 * from the start to confirm it, so "ok" is never a guess.
 */
import { cloneState, newState, step, type Input, type Level, type State } from './engine';

export interface SolveResult { ok: boolean; inputs: Input[]; nodes: number; reason?: string }

type Gen = (s: State, i: number) => Input | null;
const R: Input = { dir: 1, jump: false, attack: false };
const RJ: Input = { dir: 1, jump: true, attack: false };
const RA: Input = { dir: 1, jump: false, attack: true };
const W: Input = { dir: 0, jump: false, attack: false };
const WA: Input = { dir: 0, jump: false, attack: true };

/** Ground moves: [name, generator]. Each ends once Veer has landed, grabbed something or finished. */
function groundMoves(): Gen[] {
  const moves: Gen[] = [];
  const settleRun = (s: State) => (s.hero.onGround || s.hero.swing ? null : R);
  // run a little
  moves.push((s, i) => (i < 8 ? R : settleRun(s)));
  // swing the lathi while running, and while standing (for creatures)
  moves.push((s, i) => (i < 2 ? RA : i < 12 ? R : settleRun(s)));
  moves.push((s, i) => (i < 2 ? WA : i < 16 ? W : settleRun(s)));
  // wait for a creature or a log to come round
  moves.push((s, i) => (i < 20 ? W : settleRun(s)));
  // jumps: tap, short, full; and a full jump that keeps holding (grabs any hook it meets)
  for (const hold of [3, 8, 20]) moves.push((s, i) => (i === 0 ? RJ : i < hold ? RJ : i > 2 && (s.hero.onGround || s.hero.swing) ? null : R));
  moves.push((s, i) => (i > 2 && (s.hero.onGround || s.hero.swing) ? null : i > 240 ? null : RJ));
  // double jumps: let go, then press again after `delay` steps and keep holding (grabs hooks)
  for (const [hold, delay] of [[20, 22], [20, 30], [20, 40], [6, 14]] as const) {
    moves.push((s, i) => {
      if (i > 2 && (s.hero.onGround || s.hero.swing)) return null;
      if (i > 300) return null;
      if (i < hold) return RJ;
      if (i < delay) return R;
      return RJ;
    });
  }
  return moves;
}

/** Swing moves: hold on for n steps, then let go; optionally press jump again after d steps (double jump, grab the next hook). */
function swingMoves(): Gen[] {
  const moves: Gen[] = [];
  for (const n of [4, 10, 16, 22, 30, 40, 55, 70]) {
    for (const again of [-1, 10, 22]) {
      moves.push((s, i) => {
        if (i < n) return s.hero.swing ? RJ : null;
        if (i > n + 2 && (s.hero.onGround || s.hero.swing)) return null;
        if (i > n + 300) return null;
        if (again >= 0 && i >= n + again) return RJ;
        return R;
      });
    }
  }
  return moves;
}

const GROUND = groundMoves();
const SWING = swingMoves();

export function solve(level: Level, opts: { maxNodes?: number } = {}): SolveResult {
  const maxNodes = opts.maxNodes ?? 40_000;
  const dynamic = level.creatures.length > 0 || level.solids.some((s) => s.move);
  const timeLimit = (level.finish.x - level.start.x) / 6.5 * 4 + 20;
  const seen = new Set<string>();
  let nodes = 0;
  const path: Input[][] = [];

  const dead = (s: State) => s.status === 'lost' || s.hits + s.falls > 0 || s.t > timeLimit;

  const run = (s: State, gen: Gen, rec: Input[]): boolean => {
    for (let i = 0; i < 600; i++) {
      const inp = gen(s, i);
      if (!inp) return true;
      step(s, level, inp); rec.push(inp);
      s.events.length = 0;
      if (dead(s)) return false;
      if (s.status === 'won') return true;
    }
    return !dead(s);
  };

  const key = (s: State) => {
    const h = s.hero;
    const mode = h.swing ? `s${h.swing.hook}` : h.onGround ? 'g' : 'a';
    let calm = 0; for (let i = 0; i < s.creatures.length && i < 30; i++) if (s.creatures[i].calmed) calm |= 1 << i;
    return `${Math.round(h.x * 4)}|${Math.round(h.y * 4)}|${mode}|${calm}${dynamic ? '|' + Math.round(s.t * 2) : ''}`;
  };

  const dfs = (s: State): boolean => {
    if (s.status === 'won') return true;
    if (++nodes > maxNodes) return false;
    const k = key(s);
    if (seen.has(k)) return false;
    seen.add(k);
    const moves = s.hero.swing ? SWING : GROUND;
    // try moves that went furthest first? Keep it simple and in order: running first is usually right.
    for (const gen of moves) {
      const c = cloneState(s);
      const rec: Input[] = [];
      if (!run(c, gen, rec)) continue;
      if (rec.length === 0) continue;
      if (c.hero.x < s.hero.x - 3) continue; // don't wander back
      path.push(rec);
      if (c.status === 'won' || dfs(c)) return true;
      path.pop();
      if (nodes > maxNodes) return false;
    }
    return false;
  };

  const ok = dfs(newState(level));
  if (!ok) return { ok: false, inputs: [], nodes, reason: nodes > maxNodes ? 'search limit' : 'no way through' };
  const inputs = path.flat();
  const check = replay(level, inputs);
  if (check.status !== 'won' || check.hits + check.falls > 0) return { ok: false, inputs, nodes, reason: 'replay failed' };
  return { ok: true, inputs, nodes };
}

/** Plays a list of inputs from the start and returns the final state. */
export function replay(level: Level, inputs: Input[]): State {
  const s = newState(level);
  for (const inp of inputs) { step(s, level, inp); s.events.length = 0; if (s.status !== 'playing') return s; }
  return s;
}
