/**
 * Awaaz Uchhal — the level checker. A test player that searches for a way
 * to finish a level with the real rules (engine.ts), running at full speed,
 * losing no heart, and never ducking (voice players can't duck). If it finds
 * a way, the level can be finished by touch AND by voice.
 *
 * The run it finds is replayed from the start to confirm it, so "ok" is
 * never a guess.
 */
import { DT, newState, RUN, step, type Input, type Level, type State } from './engine';

export interface SolveResult { ok: boolean; inputs: Input[]; nodes: number; reason?: string }

const RUN_IN: Input = { move: 2, jump: false, strength: 1, duck: false };
const JUMP_IN: Input = { move: 2, jump: true, strength: 1, duck: false };
const DUCK_IN: Input = { move: 2, jump: false, strength: 1, duck: true };
/** How long the jump is held, in steps: a tap, short and long holds, and long glides. */
export const HOLDS = [1, 8, 14, 20, 32, 50, 70, 90];

function clone(s: State): State {
  return {
    ...s,
    hero: { ...s.hero },
    collected: s.collected.slice(),
    checkpoint: { ...s.checkpoint },
    moverStart: s.moverStart.slice(),
    events: [],
  };
}

export function solve(level: Level, opts: { allowDuck?: boolean; maxNodes?: number } = {}): SolveResult {
  const maxNodes = opts.maxNodes ?? 60_000;
  const dynamic = level.hazards.some((h) => h.mover) || level.solids.some((s) => s.move) || !!level.chase;
  const timeLimit = (level.finish - level.start.x) / RUN * 2.5 + 15;
  const seen = new Set<string>();
  const path: { input: Input; ticks: number }[] = [];
  let nodes = 0;

  const dead = (s: State) => s.status === 'lost' || s.hits + s.falls > 0 || s.t > timeLimit;

  /** run `input` for up to n steps; for a jump, then keep running until landed. Returns steps used or -1 if dead. */
  const advance = (s: State, input: Input, n: number, untilLanded: boolean): number => {
    let used = 0;
    for (let i = 0; i < n; i++) {
      step(s, level, input); used++;
      if (dead(s) || s.status === 'won') return dead(s) ? -1 : used;
    }
    if (untilLanded) {
      let guard = 0;
      while (!s.hero.onGround && s.status === 'playing') {
        step(s, level, RUN_IN); used++;
        if (dead(s)) return -1;
        if (++guard > 600) return -1;
      }
    }
    return used;
  };

  const key = (s: State) => {
    const h = s.hero;
    return dynamic
      ? `${Math.round(h.x * 5)}|${Math.round(h.y * 5)}|${Math.round(s.t * 4)}`
      : `${Math.round(h.x * 5)}|${Math.round(h.y * 5)}`;
  };

  const dfs = (s: State, lastX: number, stuckT: number): boolean => {
    if (s.status === 'won') return true;
    if (++nodes > maxNodes) return false;
    const k = key(s);
    if (seen.has(k)) return false;
    seen.add(k);
    // stuck against a wall for too long?
    const progressed = s.hero.x > lastX + 0.05;
    const stuck = progressed ? 0 : stuckT + 6 * DT;
    if (stuck > 3) return false;

    // 1) keep running
    {
      const c = clone(s);
      const used = advance(c, RUN_IN, 6, true);
      if (used > 0) { path.push({ input: RUN_IN, ticks: 6 }); if (c.status === 'won' || dfs(c, progressed ? s.hero.x : lastX, stuck)) { fixLast(used); return true; } path.pop(); }
    }
    // 2) jump with each hold length (only from the ground)
    if (s.hero.onGround) {
      for (const hold of HOLDS) {
        const c = clone(s);
        const used = advance(c, JUMP_IN, hold, true);
        if (used > 0) { path.push({ input: JUMP_IN, ticks: hold }); if (c.status === 'won' || dfs(c, s.hero.x, 0)) { fixLast(used, hold); return true; } path.pop(); }
      }
      if (opts.allowDuck) {
        const c = clone(s);
        const used = advance(c, DUCK_IN, 20, false);
        if (used > 0) { path.push({ input: DUCK_IN, ticks: 20 }); if (c.status === 'won' || dfs(c, s.hero.x, 0)) { fixLast(used); return true; } path.pop(); }
      }
    }
    return false;
  };

  // The recorded step counts: the action's own steps, then running until landing.
  const records: { input: Input; ticks: number; extra: number }[] = [];
  function fixLast(used: number, hold?: number) {
    // called on the way back up, deepest first: unshift keeps the order right
    const p = path[path.length - 1];
    const own = hold ?? p.ticks;
    const ownUsed = Math.min(own, used);
    records.unshift({ input: p.input, ticks: ownUsed, extra: used - ownUsed });
    path.pop();
  }

  const start = newState(level);
  const ok = dfs(start, start.hero.x - 1, 0);
  if (!ok) return { ok: false, inputs: [], nodes, reason: nodes > maxNodes ? 'search limit' : 'no way through' };
  const inputs: Input[] = [];
  for (const r of records) {
    for (let i = 0; i < r.ticks; i++) inputs.push(r.input);
    for (let i = 0; i < r.extra; i++) inputs.push(RUN_IN);
  }
  // confirm by replaying from the start
  const check = replay(level, inputs);
  if (check.status !== 'won' || check.hits + check.falls > 0) return { ok: false, inputs, nodes, reason: 'replay failed' };
  return { ok: true, inputs, nodes };
}

/** Plays a list of inputs from the start (then keeps running) and returns the final state. */
export function replay(level: Level, inputs: Input[], extraRun = 3600): State {
  const s = newState(level);
  for (const inp of inputs) { step(s, level, inp); if (s.status !== 'playing') return s; }
  for (let i = 0; i < extraRun && s.status === 'playing'; i++) step(s, level, RUN_IN);
  return s;
}
