/**
 * Gaadi Park Karo — the spots. The first spots of place 1 are made by hand
 * to teach reversing into a bay, nosing in, parking between two cars at the
 * kerb, angled bays, and tighter and tighter gaps; the rest come from the
 * spot maker (maker.ts). The number of spots is never shown to players.
 */
import { withPar, type Goal, type ParkLevel } from './sim';
import { buildSpot, type SpotPlan } from './spots';
import { PLACE_SIZE, spotAt } from './maker';
import { weeklySpotOf } from './daily';

export { PLACE_SIZE };
export const PLACE_COUNT = 10;
/** Places whose spots are made so far. */
export const PLACES_MADE = 10;

function lv(id: number, plan: SpotPlan, goal: Goal | 'moves', o: Partial<ParkLevel> = {}): ParkLevel {
  const b = buildSpot(plan, id);
  if (!b) throw new Error(`Spot ${id} is too tight`);
  const l = withPar({ id, part: 1, seed: id, ...b, slope: 0, wet: false, night: false, par: 60, parMoves: 1, goal: goal === 'moves' ? { kind: 'moves', n: 1 } : goal, kind: id % 10 === 0 ? 'challenge' : 'normal', look: 'street', ...o });
  return goal === 'moves' ? { ...l, goal: { kind: 'moves', n: l.parMoves } } : l;
}

const HAND: (() => ParkLevel)[] = [
  () => lv(1, { kind: 'bay', slack: 1.6, side: 1, lead: 3, room: 2.5 }, { kind: 'smooth' }),
  () => lv(2, { kind: 'bay', slack: 1.2, side: -1, lead: 4, room: 2 }, { kind: 'neat' }),
  () => lv(3, { kind: 'nose', slack: 2.0, side: 1, lead: 4, room: 2.5 }, { kind: 'time' }),
  () => lv(4, { kind: 'parallel', slack: 3.4, side: 1, lead: 4, room: 2.5 }, { kind: 'smooth' }),
  () => lv(5, { kind: 'angled', slack: 2.0, side: -1, lead: 5, room: 2.5 }, 'moves'),
  () => lv(6, { kind: 'bay', slack: 1.0, side: 1, lead: 5, room: 1.6, extras: [{ kind: 'scooter', across: 3.9, along: 1.2 }] }, { kind: 'neat' }),
  () => lv(7, { kind: 'parallel', slack: 3.0, side: 1, lead: 5, room: 2, extras: [{ kind: 'plant', across: -2.2, along: 2 }] }, 'moves'),
  () => lv(8, { kind: 'nose', slack: 1.7, side: -1, lead: 5, room: 2, extras: [{ kind: 'plant', across: -4.2, along: 1.5 }] }, { kind: 'neat' }),
  () => lv(9, { kind: 'bay', slack: 0.8, side: -1, lead: 6, room: 1.4 }, { kind: 'time' }),
  () => lv(10, { kind: 'parallel', slack: 2.7, side: 1, lead: 6, room: 1.4 }, { kind: 'neat' }),
  () => lv(11, { kind: 'bay', slack: 0.7, side: 1, lead: 6, room: 1.2, extras: [{ kind: 'scooter', across: -3.9, along: -0.5 }] }, { kind: 'smooth' }),
  () => lv(12, { kind: 'parallel', slack: 2.6, side: 1, lead: 6, room: 1.4 }, 'moves', { wet: true }),
];
export const HAND_COUNT = HAND.length;

export function levelsAvailable(): number { return Math.max(HAND.length, PLACES_MADE * PLACE_SIZE); }
const cache = new Map<number, ParkLevel>();
export function getSpot(n: number): ParkLevel {
  if (!Number.isInteger(n) || n < 1 || n > levelsAvailable()) throw new Error(`No spot ${n}`);
  const hit = cache.get(n); if (hit) return hit;
  const place = Math.floor((n - 1) / PLACE_SIZE) + 1, local = ((n - 1) % PLACE_SIZE) + 1;
  const l = n <= HAND.length ? HAND[n - 1]() : spotAt(place, local);
  if (cache.size > 300) cache.clear();
  cache.set(n, l);
  return l;
}

/** This week's challenge: a challenge spot from one of the made places, the same for everyone. */
export function weeklySpot(week: string): ParkLevel { return weeklySpotOf(week, PLACES_MADE); }
