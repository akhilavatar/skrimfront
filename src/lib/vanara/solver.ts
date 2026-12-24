/**
 * Vanara Veer — the level checker. A test player that searches for a way to
 * ring the bell with the real rules (engine.ts), losing no heart, using only
 * the basics: run, jump, double jump, tail swing and the lathi (with its
 * three-hit combo). It never uses the dash, the spin or any other weapon, so
 * every level can be finished by anyone with the first weapon.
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
  // three quick swings standing still: a combo (its third hit cracks a beetle's shell)
  moves.push((s, i) => (i % 22 < 2 && i < 46 ? WA : i < 60 ? W : settleRun(s)));
  // wait for a creature or a log to come round
  moves.push((s, i) => (i < 20 ? W : settleRun(s)));
  moves.push((s, i) => (i < 45 ? W : settleRun(s)));
  // jump and swing the lathi in the air (for hornets)
  for (const at of [8, 16]) moves.push((s, i) => (i > 2 && (s.hero.onGround || s.hero.swing) ? null : i > 240 ? null : i === at || i === at + 1 ? { dir: 1, jump: true, attack: true } : RJ));
  moves.push((s, i) => (i > 2 && (s.hero.onGround || s.hero.swing) ? null : i > 240 ? null : i === 10 || i === 11 ? { dir: 0, jump: true, attack: true } : i < 30 ? { dir: 0, jump: true, attack: false } : RJ));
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
  // a third jump (only does something with Saras the crane)
  moves.push((s, i) => {
    if (i > 2 && (s.hero.onGround || s.hero.swing)) return null;
    if (i > 300) return null;
    if (!s.friends.includes('saras')) return null;
    return i < 20 ? RJ : i < 22 ? R : i < 40 ? RJ : i < 42 ? R : RJ;
  });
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
const GROUND_CAGE = [GROUND[1], ...GROUND.filter((_, i) => i !== 1)];
const L: Input = { dir: -1, jump: false, attack: false };
const LJ: Input = { dir: -1, jump: true, attack: false };
/** In a boss arena: also turn round and hit, step back, jump back. */
const GROUND_BOSS: Gen[] = [
  ...GROUND,
  (s, i) => (i === 0 ? L : i % 22 === 1 || i % 22 === 2 ? (i < 50 ? WA : null) : i < 60 ? W : (s.hero.onGround ? null : W)),
  (s, i) => (i < 10 ? L : s.hero.onGround || s.hero.swing ? null : W),
  (s, i) => (i > 2 && (s.hero.onGround || s.hero.swing) ? null : i > 240 ? null : LJ),
];
const SWING = swingMoves();

export function solve(level: Level, opts: { maxNodes?: number } = {}): SolveResult {
  const maxNodes = opts.maxNodes ?? 40_000;
  const dynamic = level.creatures.length > 0 || level.solids.some((s) => s.move) || !!level.boss;
  const timeLimit = (level.finish.x - level.start.x) / 6.5 * 4 + 20;
  const seen = new Set<string>();
  let nodes = 0;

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
    const boss = s.boss ? `|${s.boss.hp}${s.boss.phase}${s.waves.length}${s.seeds.length}` : '';
    return `${Math.round(h.x * 4)}|${Math.round(h.y * 4)}|${mode}|${calm}|${s.friends.join('')}${boss}${dynamic ? '|' + Math.round(s.t * 2) : ''}`;
  };

  // Best-first: always carry on from the furthest place reached so far (ties: the earliest).
  interface Node { s: State; parent: number; rec: Input[]; prio: number }
  const all: Node[] = [];
  const heap: number[] = [];
  const less = (a: number, b: number) => all[a].prio > all[b].prio;
  const push = (n: Node) => {
    all.push(n); let i = heap.push(all.length - 1) - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (!less(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; }
  };
  const pop = (): number => {
    const top = heap[0]; const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last; let i = 0;
      for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && less(heap[l], heap[m])) m = l; if (r < heap.length && less(heap[r], heap[m])) m = r; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; }
    }
    return top;
  };
  // a freed friend counts as a few steps ahead (it may be the only way on)
  const prio = (s: State) => s.hero.x * 10 - s.t + s.friends.length * 40 + (s.boss && level.boss ? (level.boss.hp - s.boss.hp) * 60 + (s.boss.phase === 'calm' ? 200 : 0) : 0);

  const start = newState(level);
  push({ s: start, parent: -1, rec: [], prio: prio(start) });
  seen.add(key(start));
  let goal = -1;
  while (heap.length && goal < 0) {
    if (++nodes > maxNodes) break;
    const id = pop();
    const cur = all[id].s;
    // a cage just ahead: try swinging at it first
    const cageAhead = (level.cages ?? []).some((cg, i) => !cur.cagesOpen[i] && cg.x - cur.hero.x > 0 && cg.x - cur.hero.x < 6);
    const inArena = !!level.boss && cur.boss?.phase !== 'calm' && cur.hero.x >= level.boss.x0 - 1;
    const moves = cur.hero.swing ? SWING : inArena ? GROUND_BOSS : cageAhead ? GROUND_CAGE : GROUND;
    for (const gen of moves) {
      const c = cloneState(cur);
      const rec: Input[] = [];
      if (!run(c, gen, rec) || rec.length === 0) continue;
      if (c.status === 'won') { all.push({ s: c, parent: id, rec, prio: 0 }); goal = all.length - 1; break; }
      if (c.hero.x < cur.hero.x - 3 && !inArena) continue; // don't wander back
      const k = key(c);
      if (seen.has(k)) continue;
      seen.add(k);
      push({ s: c, parent: id, rec, prio: prio(c) });
    }
  }
  if (goal < 0) return { ok: false, inputs: [], nodes, reason: nodes > maxNodes ? 'search limit' : 'no way through' };
  const parts: Input[][] = [];
  for (let i = goal; i >= 0; i = all[i].parent) parts.push(all[i].rec);
  const inputs = parts.reverse().flat();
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
