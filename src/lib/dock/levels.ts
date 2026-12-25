/**
 * Gaganyaan Docking — the dockings. The first ones on the training run are
 * made by hand to teach forward and back, then sideways, then up and down,
 * drifting starts, a slowly turning station, solar panels to keep clear of
 * and a low fuel tank; the rest come from the docking maker (maker.ts). The
 * number of dockings is never shown to players.
 */
import { withPar, type DockLevel, type Goal, type Panel } from './sim';
import { PLACE_SIZE, dockingAt } from './maker';
import { weeklyDockingOf } from './daily';

export { PLACE_SIZE };
export const PLACE_COUNT = 10;
/** Missions whose dockings are made so far. */
export const PLACES_MADE = 10;

function lv(id: number, start: Partial<DockLevel['start']>, goal: Goal, o: Partial<DockLevel> = {}): () => DockLevel {
  return () => withPar({
    id, part: 1, seed: id, start: { x: 0, y: 0, z: 12, vx: 0, vy: 0, vz: 0, ...start }, fuel: 60, swingA: 0, swingT: 0, weakRight: 1, panels: [], night: false,
    par: 120, goal, kind: id % 10 === 0 ? 'challenge' : 'normal', look: 'training', ...o,
  });
}
const panel = (x: number, y: number, z: number, hx = 1.5, hy = 0.15, hz = 2.5): Panel => ({ x, y, z, hx, hy, hz, kind: 'panel' });

const HAND: (() => DockLevel)[] = [
  lv(1, { z: 10 }, { kind: 'gentle' }),
  lv(2, { z: 16 }, { kind: 'time' }),
  lv(3, { x: 2, z: 14 }, { kind: 'centre' }),
  lv(4, { x: -3, y: 1.5, z: 18 }, { kind: 'gentle' }),
  lv(5, { x: 2, y: -2, z: 20, vx: 0.08 }, { kind: 'fuel', n: 40 }),
  lv(6, { x: -4, y: 2, z: 22, vx: -0.05, vy: 0.05, vz: 0.05 }, { kind: 'centre' }),
  lv(7, { x: 3, y: 0, z: 24 }, { kind: 'gentle' }, { swingA: 0.6, swingT: 50 }),
  lv(8, { x: 5, y: -1, z: 26 }, { kind: 'centre' }, { panels: [panel(2.6, 0, 9)] }),
  lv(9, { x: -2, y: 3, z: 26, vx: 0.06 }, { kind: 'fuel', n: 30 }, { fuel: 45 }),
  lv(10, { x: 4, y: 2, z: 30, vz: 0.04 }, { kind: 'gentle' }, { swingA: 0.8, swingT: 45, panels: [panel(2.2, 1, 11)] }),
  lv(11, { x: -3, y: -2, z: 28 }, { kind: 'time' }, { night: true }),
  lv(12, { x: 5, y: 3, z: 32, vx: -0.05 }, { kind: 'centre' }, { swingA: 1, swingT: 40, night: true, panels: [panel(2.5, 1.5, 12), panel(-2.5, -1, 8)] }),
];
export const HAND_COUNT = HAND.length;

export function levelsAvailable(): number { return Math.max(HAND.length, PLACES_MADE * PLACE_SIZE); }
const cache = new Map<number, DockLevel>();
export function getDocking(n: number): DockLevel {
  if (!Number.isInteger(n) || n < 1 || n > levelsAvailable()) throw new Error(`No docking ${n}`);
  const hit = cache.get(n); if (hit) return hit;
  const mission = Math.floor((n - 1) / PLACE_SIZE) + 1, local = ((n - 1) % PLACE_SIZE) + 1;
  const l = n <= HAND.length ? HAND[n - 1]() : dockingAt(mission, local);
  if (cache.size > 300) cache.clear();
  cache.set(n, l);
  return l;
}

/** This week's challenge: a challenge docking from one of the made missions, the same for everyone. */
export function weeklyDocking(week: string): DockLevel { return weeklyDockingOf(week, PLACES_MADE); }
