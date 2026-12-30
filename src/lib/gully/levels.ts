/**
 * Gully Cricket Super Over — the overs. The first overs of gully 1 (the
 * housing society lane) are made by hand to teach the shot; the over maker
 * comes in the next rounds. The number of overs is never shown to players.
 */
import type { Delivery, LaneWindow, OverDef } from './sim';
import { bowlerNamed } from './bowlers';

import { GULLY_SIZE, makeOver, withTarget } from './maker';
import { GULLIES } from './theme';

export { GULLY_SIZE };

const dl = (speed: number, line = 0, bounce = 0.6, onStumps = true): Delivery => ({ speed, line, bounce, onStumps });
/** Windows of the houses in gully 1: two on each side. */
const WIN1: LaneWindow[] = [
  { side: -1, from: 7, to: 9, low: 1.1, high: 2.3 },
  { side: -1, from: 17, to: 19, low: 1.1, high: 2.3 },
  { side: 1, from: 11, to: 13, low: 1.1, high: 2.3 },
  { side: 1, from: 20, to: 22, low: 1.1, high: 2.3 },
];
const KIDS = [{ x: -2.2, y: 9, name: 'Munni' }, { x: 2.4, y: 15, name: 'Golu' }];

/** A spinner's ball slows after the bounce and turns; a wobbly one moves a little. */
function styled(bowler: string, ds: Delivery[]): Delivery[] {
  const st = bowlerNamed(bowler).style;
  return ds.map((d, i) => st === 'spin' ? { ...d, after: 0.84, turn: i % 2 ? -0.3 : 0.3 }
    : st === 'wobble' ? { ...d, after: 0.92, turn: i % 2 ? 0.15 : -0.15 }
    : st === 'medium' ? { ...d, after: 0.97, turn: i % 3 === 1 ? 0.1 : 0 } : d);
}
const over = (id: number, bowler: string, deliveries: Delivery[], target: number, o: Partial<OverDef> = {}): OverDef => ({
  id, gully: 1, seed: id, bowler, ball: bowlerNamed(bowler).ball, deliveries: styled(bowler, deliveries), target, window: 0.22,
  lane: { width: 8, end: 26 }, windows: WIN1, fielders: KIDS, kind: id % 10 === 0 ? 'challenge' : 'normal', ...o,
});

/** The first overs of gully 1, made by hand. Bowlers are made-up kids of the lane. */
export const HAND_MADE: OverDef[] = [
  over(1, 'Bunty', [dl(14), dl(14), dl(14.5), dl(14), dl(14.5), dl(14)], 8, { window: 0.26 }),
  over(2, 'Bunty', [dl(14.5), dl(15, 0.2), dl(14.5), dl(15, -0.2), dl(15), dl(14.5)], 10, { window: 0.25 }),
  over(3, 'Pinky', [dl(15, 0.3, 0.5), dl(15, -0.3, 0.5), dl(15.5), dl(15, 0.4), dl(15.5, -0.3), dl(15)], 12, { window: 0.24 }),
  over(4, 'Pinky', [dl(16), dl(15.5, 0.5, 0.55, false), dl(16, -0.4), dl(16), dl(15.5, 0.5), dl(16)], 13, { window: 0.24 }),
  over(5, 'Chintu', [dl(17), dl(17.5, 0.3, 0.7), dl(17), dl(18, -0.3, 0.7), dl(17.5), dl(18)], 14),
  over(6, 'Chintu', [dl(18), dl(18, 0.6, 0.5, false), dl(18.5), dl(18, -0.5, 0.65), dl(18.5, 0.3), dl(19)], 15),
  over(7, 'Bunty', [dl(16, 0.8, 0.5, false), dl(16, -0.6), dl(16.5), dl(16, 0.7), dl(16.5, -0.7), dl(17)], 15),
  over(8, 'Pinky', [dl(17), dl(17, 0.5), dl(17.5, -0.5), dl(17), dl(17.5, 0.8, 0.5, false), dl(18)], 16),
  over(9, 'Chintu', [dl(19), dl(19.5, 0.4, 0.75), dl(19, -0.4), dl(20), dl(19.5, 0.6), dl(20)], 17),
  over(10, 'Golu', [dl(18, 0.5), dl(19, -0.5), dl(19.5, 0.7, 0.5, false), dl(19), dl(20, -0.6), dl(20)], 19, { window: 0.21 }),
  over(11, 'Chintu', [dl(20), dl(20, 0.6), dl(20.5, -0.6), dl(21, 0.3), dl(20.5), dl(21)], 18, { window: 0.21 }),
  over(12, 'Pinky', [dl(19, 0.9, 0.45, false), dl(19.5, -0.8), dl(20), dl(20, 0.8), dl(20.5, -0.5), dl(21)], 20, { window: 0.21 }),
];

/** Gullies whose overs are made so far. */
export const GULLIES_MADE = 10;
/** How many overs exist so far: 1,000 for each gully that is made (players never see this number). */
export function oversAvailable(): number { return Math.min(GULLIES.length, GULLIES_MADE) * GULLY_SIZE; }

const cache = new Map<number, OverDef>();
const handMade = (o: OverDef): OverDef => ({ ...o, target: Math.min(o.target, withTarget(o).target) });
export function getOver(n: number): OverDef {
  if (!Number.isInteger(n) || n < 1 || n > oversAvailable()) throw new Error(`No over ${n}`);
  const hit = cache.get(n); if (hit) return hit;
  const gully = Math.ceil(n / GULLY_SIZE), local = n - (gully - 1) * GULLY_SIZE;
  // round 6: the hand-made first overs follow the same difficulty curve as the rest, never harder than their own target
  const o = n <= HAND_MADE.length ? handMade(HAND_MADE[n - 1]) : makeOver(gully, local);
  if (cache.size > 300) cache.clear();
  cache.set(n, o);
  return o;
}
export const gullyOf = (n: number) => Math.ceil(n / GULLY_SIZE);
