/**
 * Ghat Road Rider — the rides. The first rides of route 1 are made by hand
 * to teach gas, braking before bends, keeping left, blind bends, potholes,
 * buses coming the other way, animals and slow tractors; the rest come from
 * the road maker (round 3). The number of rides is never shown to players.
 */
import { withPar, type Goal, type RoadLevel } from '../road/sim';
import { timed, type TimedPlan } from '../road/place';
import type { Seg } from '../road/track';
import { routeOf } from './routes';

export const ROUTE_SIZE = 1_000;
export const ROUTE_COUNT = 10;
/** Routes whose rides are made so far (0 until the road maker arrives). */
export const ROUTES_MADE = 0;

export const kmh = (k: number) => Math.round((k / 3.6) * 100) / 100;
const S = (len: number, g = 0): Seg => ({ len, k: 0, g });
/** a bend of radius r metres turning `deg` degrees, right (+) or left (−) */
const B = (r: number, deg: number, g = 0, blind = false): Seg => {
  const right = deg > 0, a = right ? deg : -deg;
  return { len: Math.round((r * a * 3.14159) / 180), k: (right ? 1 : -1) * Math.round((1_000_000 / r)) / 1_000_000, g, blind };
};

function lv(id: number, segs: Seg[], goal: Goal, o: Partial<RoadLevel> = {}, plan: TimedPlan = {}): RoadLevel {
  const r = routeOf(1);
  const base: RoadLevel = {
    id, part: 1, seed: id, segs, oncoming: [], ahead: [], standing: [], crossing: [], bumps: [],
    top: kmh(r.top), grip: r.grip, wet: false, mist: false, night: false, snow: false, par: 60, goal,
    kind: id % 10 === 0 ? 'challenge' : 'normal', ...o,
  };
  return withPar(timed(base, plan));
}

const HAND: (() => RoadLevel)[] = [
  () => lv(1, [S(120), B(120, 30), S(150), B(100, -35), S(160)], { kind: 'left', pct: 90 }, { top: kmh(55) }),
  () => lv(2, [S(80), B(60, 50), S(100), B(45, -60), S(120), B(80, 40), S(120)], { kind: 'left', pct: 95 }),
  () => lv(3, [S(100), B(40, 70, 0, true), S(100), B(40, -70, 0, true), S(140)], { kind: 'safe' }),
  () => lv(4, [S(120), B(70, 40), S(160), B(60, -40), S(140)], { kind: 'smooth' }, { bumps: [{ x: 60, d: -1.75, kind: 'pothole' }, { x: 260, d: -1.2, kind: 'pothole' }, { x: 420, d: -2.3, kind: 'pothole' }] }),
  () => lv(5, [S(120), B(45, 80, 0, true), S(120), B(50, -60, 0, true), S(150)], { kind: 'safe' }, {}, { oncoming: [{ x: 150, v: 11, kind: 'bus' }, { x: 300, v: 13, kind: 'car' }] }),
  () => lv(6, [S(160), B(60, 45), S(200), B(70, -45), S(120)], { kind: 'left', pct: 92 }, { standing: [{ x: 90, d: -1.8, kind: 'cow' }, { x: 330, d: -2.7, kind: 'cow' }] }),
  () => lv(7, [S(80, -0.3), B(50, 60, -0.4), S(120, -0.5), B(45, -70, -0.4, true), S(80, 0), B(60, 60, 0.4), S(140, 0.4)], { kind: 'time' }),
  () => lv(8, [S(140), B(90, 30), S(260), B(80, -30), S(200)], { kind: 'smooth' }, { ahead: [{ p0: 70, v: 6.5, end: 380, kind: 'tractor' }], bumps: [{ x: 640, d: -1.75, kind: 'pothole' }] }),
  () => lv(9, [S(150), B(70, 40), S(220), B(60, -40), S(140)], { kind: 'left', pct: 92 }, {}, { crossing: [{ x: 260, wait: 4, kind: 'goats' }] }),
  () => lv(10, [S(80), B(30, 90, -0.3, true), S(60, -0.4), B(25, -110, -0.4, true), S(60, -0.3), B(30, 90, 0, true), S(150)], { kind: 'safe' }, {}, { oncoming: [{ x: 180, v: 10, kind: 'bus' }] }),
  () => lv(11, [S(120), B(55, 60, 0, true), S(180), B(50, -60), S(200), B(70, 40, 0, true), S(150)], { kind: 'smooth' }, { standing: [{ x: 230, d: -1.8, kind: 'cow' }], bumps: [{ x: 470, d: -1.75, kind: 'pothole' }] }, { crossing: [{ x: 560, wait: 3, kind: 'goats' }], oncoming: [{ x: 160, v: 11, kind: 'bus' }, { x: 720, v: 12, kind: 'jeep' }] }),
  () => lv(12, [S(140), B(60, 50), S(160), B(45, -70, 0, true), S(140), B(60, 50), S(140)], { kind: 'left', pct: 92 }, { grip: 4.2, wet: true, bumps: [{ x: 300, d: -1.75, kind: 'puddle' }] }, { oncoming: [{ x: 420, v: 10, kind: 'bus' }] }),
];
export const HAND_COUNT = HAND.length;

/** How many rides exist so far (players never see this number). */
export function levelsAvailable(): number { return Math.max(HAND.length, ROUTES_MADE * ROUTE_SIZE); }
const cache = new Map<number, RoadLevel>();
export function getRide(n: number): RoadLevel {
  if (!Number.isInteger(n) || n < 1 || n > levelsAvailable()) throw new Error(`No ride ${n}`);
  const hit = cache.get(n); if (hit) return hit;
  const l = HAND[n - 1]();
  if (cache.size > 300) cache.clear();
  cache.set(n, l);
  return l;
}

/** This week's challenge, the same for everyone (until the road maker arrives, one of the first rides). */
export function weeklyRide(week: string): RoadLevel {
  let h = 0;
  for (let i = 0; i < week.length; i++) h = (h * 31 + week.charCodeAt(i)) % 1_000_003;
  return { ...getRide(5 + (h % (HAND.length - 4))), kind: 'challenge' };
}
