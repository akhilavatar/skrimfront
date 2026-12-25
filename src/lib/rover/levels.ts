/**
 * Chandrayaan Rover Run — the drives. The first ones on the landing plain
 * are made by hand to teach driving and turning, picking up samples, coming
 * home, a boulder, a steep crater, a slope to cross slowly, a cold shadow
 * with ice, soft dust and night coming; the rest come from the drive maker
 * (maker.ts). The number of drives is never shown to players.
 */
import { fitted, type Goal, type RoverLevel, type Sample, type Zone } from './sim';
import { PLACE_SIZE, driveAt } from './maker';
import { weeklyDriveOf } from './daily';

export { PLACE_SIZE };
export const PLACE_COUNT = 10;
/** Regions whose drives are made so far. */
export const PLACES_MADE = 10;

function lv(id: number, samples: Sample[], goal: Goal, zones: Zone[] = [], o: Partial<RoverLevel> = {}): () => RoverLevel {
  return () => {
    const l: RoverLevel = { id, part: 1, seed: id, start: { x: 0, z: 2, hx: 0, hz: 1 }, samples, zones, battery: 100, limit: 0, par: 120, goal, kind: id % 10 === 0 ? 'challenge' : 'normal', look: 'plain', ...o };
    const f = fitted(l);
    if (!f) throw new Error(`Hand drive ${id} can't be done`);
    return f;
  };
}
const S = (x: number, z: number, ice = false): Sample => ({ x, z, ice });
const Z = (kind: Zone['kind'], x: number, z: number, r: number, sv?: number): Zone => (sv ? { kind, x, z, r, sv } : { kind, x, z, r });

const HAND: (() => RoverLevel)[] = [
  lv(1, [S(0, 10)], { kind: 'time' }),
  lv(2, [S(6, 9)], { kind: 'battery', n: 0 }),
  lv(3, [S(-7, 8), S(5, 12)], { kind: 'short', n: 0 }),
  lv(4, [S(0, 14)], { kind: 'time' }, [Z('rock', 0, 8, 0.8)]),
  lv(5, [S(8, 10), S(-6, 14)], { kind: 'battery', n: 0 }, [Z('rock', 4, 8, 0.7), Z('rock', -3, 11, 0.9)]),
  lv(6, [S(0, 16)], { kind: 'short', n: 0 }, [Z('steep', 0, 9, 2.2)]),
  lv(7, [S(-8, 12), S(7, 15)], { kind: 'time' }, [Z('steep', 0, 10, 2), Z('rock', -4, 9, 0.6)]),
  lv(8, [S(0, 18)], { kind: 'battery', n: 0 }, [Z('slope', 0, 10, 4, 0.7)]),
  lv(9, [S(6, 16, true)], { kind: 'time' }, [Z('shadow', 6, 16, 5)]),
  lv(10, [S(-9, 14), S(8, 18, true)], { kind: 'battery', n: 0 }, [Z('shadow', 8, 18, 5), Z('steep', 0, 12, 2.4), Z('rock', -5, 9, 0.8)]),
  lv(11, [S(0, 15), S(10, 12)], { kind: 'short', n: 0 }, [Z('dust', 3, 9, 4), Z('rock', 6, 14, 0.7)]),
  lv(12, [S(-10, 16), S(9, 14, true)], { kind: 'time' }, [Z('shadow', 9, 14, 4.5), Z('slope', -4, 9, 3.5, 0.75), Z('rock', 3, 10, 0.8)], { limit: 1 }),
];
export const HAND_COUNT = HAND.length;

export function levelsAvailable(): number { return Math.max(HAND.length, PLACES_MADE * PLACE_SIZE); }
const cache = new Map<number, RoverLevel>();
export function getDrive(n: number): RoverLevel {
  if (!Number.isInteger(n) || n < 1 || n > levelsAvailable()) throw new Error(`No drive ${n}`);
  const hit = cache.get(n); if (hit) return hit;
  const region = Math.floor((n - 1) / PLACE_SIZE) + 1, local = ((n - 1) % PLACE_SIZE) + 1;
  const l = n <= HAND.length ? HAND[n - 1]() : driveAt(region, local);
  if (cache.size > 300) cache.clear();
  cache.set(n, l);
  return l;
}

/** This week's challenge: a challenge drive from one of the made regions, the same for everyone. */
export function weeklyDrive(week: string): RoverLevel { return weeklyDriveOf(week, PLACES_MADE); }
