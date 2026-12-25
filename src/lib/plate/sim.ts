/**
 * Shaadi Plate Stack — the rules of one plate. Pure: no screen, no clock,
 * no random numbers. The game steps it 60 times a second, and the server
 * (round 3) replays the same steps from the recorded taps, so the same
 * plate and the same taps always give the same tower.
 *
 * Two parts:
 * 1. The buffet: dishes slide past on the buffet line, one after another.
 *    A tap drops the dish that is over your plate; it lands where it was.
 * 2. The walk: you carry the tower across the hall to your table. Running
 *    kids, the dance floor and the photographer bump it; you tilt the plate
 *    (drag, tilt the phone or the arrow keys) to keep it standing.
 *
 * The tower is one leaning stack: `lean` is how far it leans (radians).
 * A short stack stands up by itself; a tall one falls unless you balance it.
 * When it leans too far the top dish falls off (a spill).
 */
import { dishOf, PLATES, type DishKind, type PlateKind } from './dishes';

export const FPS = 60;
export const DT = 1 / FPS;
/** How close (cm, along the line) a dish must be to your plate for a tap to drop it. */
export const REACH = 9;
/** Seconds a dropped dish takes to land. */
export const FALL = 0.3;
/** The pause between the last dish and the walk. */
export const WALK_PAUSE = 0.8;

export type Goal =
  | { kind: 'count'; n: number }
  | { kind: 'height'; cm: number }
  | { kind: 'set'; dishes: DishKind[] }
  | { kind: 'sweets'; n: number }
  | { kind: 'exact'; order: Partial<Record<DishKind, number>> };

export interface Bump {
  /** where in the walk (cm from the buffet) */
  at: number;
  /** which way and how hard: -1 … 1 */
  push: number;
  /** what bumps you, for the pictures */
  who: 'kid' | 'dancer' | 'photographer' | 'waiter' | 'aunty';
}

export interface PlateDef {
  /** the overall plate number (1 … 10,000) */
  id: number;
  wedding: number;
  seed: number;
  plate: PlateKind;
  /** cm a second the buffet line moves */
  belt: number;
  /** the dishes, in order, with the second each one is over your plate */
  dishes: { kind: DishKind; at: number }[];
  walk: { length: number; speed: number; bumps: Bump[] };
  goal: Goal;
  kind: 'normal' | 'challenge' | 'boss' | 'finale';
}

/** One dish on the plate, from the bottom up. */
export interface Item { kind: DishKind; o: number; w: number; h: number; mass: number; grip: number; slide: number; dish: number }

export type DishState =
  | { s: 'belt' }
  | { s: 'falling'; o: number; land: number }
  | { s: 'on' }
  | { s: 'spilt'; o: number; f: number }
  | { s: 'missed' };

export type Phase = 'buffet' | 'pause' | 'walk' | 'done';

export interface PlateState {
  f: number;
  phase: Phase;
  dishes: DishState[];
  stack: Item[];
  lean: number;
  leanV: number;
  /** the player's tilt: -1 … 1, in steps of 0.05 */
  tilt: number;
  /** cm walked */
  s: number;
  bumpsDone: number;
  spilled: number;
  missed: number;
  /** frame the pause started */
  pauseAt: number;
  done: boolean;
  won: boolean;
  /** what the last landing did, for the sounds and pictures */
  last?: { f: number; what: 'land' | 'spill' | 'miss' | 'bump' | 'table'; dish?: number };
}

export type Input = { f: number; a: 'd' } | { f: number; a: 't'; v: number };

export const quantTilt = (v: number) => Math.max(-1, Math.min(1, Math.round(v * 20) / 20));

export function initState(p: PlateDef): PlateState {
  return { f: 0, phase: 'buffet', dishes: p.dishes.map(() => ({ s: 'belt' })), stack: [], lean: 0, leanV: 0, tilt: 0, s: 0, bumpsDone: 0, spilled: 0, missed: 0, pauseAt: 0, done: false, won: false };
}

/** Where dish i is along the line (cm from your plate; negative = still coming). */
export const dishX = (p: PlateDef, i: number, f: number) => (f * DT - p.dishes[i].at) * p.belt;

/** The dish a tap would drop now, or -1. */
export function inReach(p: PlateDef, st: PlateState): number {
  let best = -1, bd = Infinity;
  st.dishes.forEach((d, i) => {
    if (d.s !== 'belt') return;
    const x = dishX(p, i, st.f);
    if (Math.abs(x) <= REACH && Math.abs(x) < bd) { best = i; bd = Math.abs(x); }
  });
  return best;
}

export const towerHeight = (st: PlateState) => st.stack.reduce((t, it) => t + it.h, 0);
/** Where the weight of the stack sits across the plate (cm from the middle). */
export function towerCom(st: PlateState): number {
  let m = 0, x = 0;
  for (const it of st.stack) { m += it.mass; x += it.mass * it.o; }
  return m ? x / m : 0;
}
/** How far the tower can lean before the top dish falls. Tall towers fall sooner; sticky food holds. */
export function maxLean(st: PlateState): number {
  const h = towerHeight(st);
  const grip = st.stack.length ? st.stack.reduce((t, it) => t + it.grip, 0) / st.stack.length : 0.4;
  return (0.55 / (1 + h / 25)) * (0.8 + grip * 0.5);
}

function land(p: PlateDef, st: PlateState, i: number, o: number) {
  const k = p.dishes[i].kind, dish = dishOf(k);
  const plate = PLATES[p.plate];
  const below = st.stack[st.stack.length - 1];
  const baseW = below ? below.w : plate.w;
  const baseO = below ? below.o : 0;
  // a slippery dish underneath (raita, syrup) slides the new one outwards
  const slide = below ? below.slide : 0;
  let off = o + Math.sign(o - baseO || 1) * slide * 2;
  // round food rolls towards the way the tower leans
  off += dish.roll * st.lean * 12;
  const hang = Math.abs(off - baseO) - baseW / 2;
  const hold = dish.w * (0.2 + 0.25 * (below ? below.grip : plate.grip));
  if (hang > hold) {
    st.dishes[i] = { s: 'spilt', o: off, f: st.f };
    st.spilled++;
    st.last = { f: st.f, what: 'spill', dish: i };
    return;
  }
  const w = dish.w * (1 + dish.spread * 0.4);
  st.stack.push({ kind: k, o: off, w, h: dish.h, mass: dish.mass, grip: dish.grip, slide: dish.slide, dish: i });
  st.dishes[i] = { s: 'on' };
  // landing off centre pushes the tower; bouncy food jolts it
  st.leanV += (off - baseO) * 0.012 * dish.mass + (dish.bounce * (st.f % 2 ? 0.05 : -0.05));
  st.last = { f: st.f, what: 'land', dish: i };
}

function spillTop(st: PlateState) {
  const it = st.stack.pop();
  if (!it) return;
  st.dishes[it.dish] = { s: 'spilt', o: it.o + Math.sign(st.lean) * 10, f: st.f };
  st.spilled++;
  st.lean *= 0.55;
  st.leanV *= 0.3;
  st.last = { f: st.f, what: 'spill', dish: it.dish };
}

/** One step (1/60 s). The inputs given are the ones for this frame. */
export function step(p: PlateDef, st: PlateState, inputs: Input[] = []): PlateState {
  if (st.done) return st;
  for (const inp of inputs) {
    if (inp.a === 't') st.tilt = quantTilt(inp.v);
    else if (inp.a === 'd' && st.phase === 'buffet') {
      const i = inReach(p, st);
      if (i >= 0) st.dishes[i] = { s: 'falling', o: dishX(p, i, st.f), land: st.f + Math.round(FALL * FPS) };
    }
  }
  // the buffet line
  st.dishes.forEach((d, i) => {
    if (d.s === 'falling' && st.f >= d.land) land(p, st, i, d.o);
    else if (d.s === 'belt' && dishX(p, i, st.f) > REACH) { st.dishes[i] = { s: 'missed' }; st.missed++; st.last = { f: st.f, what: 'miss', dish: i }; }
  });
  if (st.phase === 'buffet' && st.dishes.every((d) => d.s !== 'belt' && d.s !== 'falling')) { st.phase = 'pause'; st.pauseAt = st.f; }
  if (st.phase === 'pause' && st.f - st.pauseAt >= WALK_PAUSE * FPS) st.phase = 'walk';
  if (st.phase === 'walk') {
    st.s += p.walk.speed * DT;
    while (st.bumpsDone < p.walk.bumps.length && p.walk.bumps[st.bumpsDone].at <= st.s) {
      const b = p.walk.bumps[st.bumpsDone++];
      if (st.stack.length) st.leanV += b.push * 0.9;
      st.last = { f: st.f, what: 'bump' };
    }
  }
  // the tower: a short stack stands up by itself, a tall one tips over
  const h = towerHeight(st);
  if (st.stack.length) {
    const tip = 6 * (h / 30) - 5 * (14 / (h + 10));
    const com = towerCom(st);
    const walking = st.phase === 'walk' ? 1 : 0.35;
    const acc = tip * st.lean + (com / (h + 6)) * 2.5 - 2.6 * st.leanV - 3.2 * st.tilt * walking;
    st.leanV += acc * DT;
    st.lean += st.leanV * DT;
    const lim = maxLean(st);
    if (Math.abs(st.lean) > lim) spillTop(st);
  } else { st.lean = 0; st.leanV = 0; }
  if (st.phase === 'walk' && st.s >= p.walk.length) {
    st.phase = 'done'; st.done = true;
    st.won = goalMet(p, st);
    st.last = { f: st.f, what: 'table' };
  }
  st.f++;
  return st;
}

export function counts(st: PlateState): Partial<Record<DishKind, number>> {
  const c: Partial<Record<DishKind, number>> = {};
  for (const it of st.stack) c[it.kind] = (c[it.kind] ?? 0) + 1;
  return c;
}

export function goalMet(p: PlateDef, st: PlateState): boolean {
  const g = p.goal, c = counts(st);
  if (!st.stack.length) return false;
  switch (g.kind) {
    case 'count': return st.stack.length >= g.n;
    case 'height': return towerHeight(st) >= g.cm;
    case 'set': return g.dishes.every((k) => (c[k] ?? 0) >= 1);
    case 'sweets': return st.stack.filter((it) => dishOf(it.kind).sweet).length >= g.n;
    case 'exact': {
      const want = g.order;
      const keys = new Set([...Object.keys(want), ...Object.keys(c)]) as Set<DishKind>;
      for (const k of keys) if ((want[k] ?? 0) !== (c[k] ?? 0)) return false;
      return true;
    }
  }
}

/** How far towards the goal (0 … 1), for the bar on screen. */
export function goalProgress(p: PlateDef, st: PlateState): number {
  const g = p.goal, c = counts(st);
  switch (g.kind) {
    case 'count': return Math.min(1, st.stack.length / g.n);
    case 'height': return Math.min(1, towerHeight(st) / g.cm);
    case 'set': return g.dishes.filter((k) => (c[k] ?? 0) >= 1).length / g.dishes.length;
    case 'sweets': return Math.min(1, st.stack.filter((it) => dishOf(it.kind).sweet).length / g.n);
    case 'exact': {
      const total = Object.values(g.order).reduce((t, n) => t + (n ?? 0), 0);
      let got = 0;
      for (const [k, n] of Object.entries(g.order)) got += Math.min(n ?? 0, c[k as DishKind] ?? 0);
      return total ? got / total : 0;
    }
  }
}

export interface Result { won: boolean; stars: 0 | 1 | 2 | 3; score: number; onPlate: number; height: number; spilled: number; missed: number }

/**
 * Stars: 1 for reaching the table with the goal met, +1 for spilling nothing,
 * +1 for missing no dish (for a guest's exact order, skipping what they
 * didn't ask for is the point, so it never costs that star).
 */
export function result(p: PlateDef, st: PlateState): Result {
  const won = st.done && st.won;
  const noMiss = st.missed === 0 || p.goal.kind === 'exact';
  const stars = (won ? 1 + (st.spilled === 0 ? 1 : 0) + (noMiss ? 1 : 0) : 0) as 0 | 1 | 2 | 3;
  const height = Math.round(towerHeight(st));
  const score = won ? Math.min(3_000, st.stack.length * 60 + height * 8 + 600 + (st.spilled === 0 ? 400 : 0) + (noMiss ? 300 : 0)) : Math.min(500, st.stack.length * 20);
  return { won, stars, score, onPlate: st.stack.length, height, spilled: st.spilled, missed: st.missed };
}

/** Plays a whole plate from recorded inputs (the server does the same in round 3). */
export function replay(p: PlateDef, inputs: Input[], maxSeconds = 300): PlateState {
  const st = initState(p);
  const by = new Map<number, Input[]>();
  for (const i of inputs) { const a = by.get(i.f) ?? []; a.push(i); by.set(i.f, a); }
  while (!st.done && st.f < maxSeconds * FPS) step(p, st, by.get(st.f) ?? []);
  return st;
}

/**
 * A careful player, for tests and the checker: drops every dish when it is
 * right over the plate (only the ones the goal wants, for an exact order),
 * and balances by tilting against the lean.
 */
export function carefulInputs(p: PlateDef, maxSeconds = 300): { inputs: Input[]; state: PlateState } {
  const st = initState(p);
  const inputs: Input[] = [];
  const want = p.goal.kind === 'exact' ? { ...p.goal.order } : null;
  let lastTilt = 0;
  while (!st.done && st.f < maxSeconds * FPS) {
    const now: Input[] = [];
    if (st.phase === 'buffet') {
      const i = inReach(p, st);
      if (i >= 0 && Math.abs(dishX(p, i, st.f)) <= p.belt * DT) {
        const k = p.dishes[i].kind;
        if (!want || (want[k] ?? 0) > 0) { now.push({ f: st.f, a: 'd' }); if (want) want[k] = (want[k] ?? 0) - 1; }
      }
    }
    const h = towerHeight(st);
    const walking = st.phase === 'walk' ? 1 : 0.35;
    const tip = 6 * (h / 30) - 5 * (14 / (h + 10));
    const com = towerCom(st);
    const need = ((tip + 4) * st.lean + 1.6 * st.leanV + (com / (h + 6)) * 2.5) / (3.2 * walking);
    const tilt = quantTilt(need);
    if (tilt !== lastTilt) { now.push({ f: st.f, a: 't', v: tilt }); lastTilt = tilt; }
    inputs.push(...now);
    step(p, st, now);
  }
  return { inputs, state: st };
}
