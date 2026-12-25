/**
 * Auto Wala — the shifts. The first shifts of city 1 are made by hand to
 * teach driving, pulling up at the kerb, the fair way, signals, zebra
 * crossings, potholes, cows and slow carts; the rest come from the trip maker
 * (round 3). The number of shifts is never shown to players.
 */
import { withPar, type AutoLevel, type AutoGoal, type Trip, type Who } from './sim';
import { carefulInputs as roadCareful, FPS } from '../road/sim';
import { corner, makeWay, st, type WayPlan } from './ways';

export const CITY_SIZE = 1_000;
export const CITY_COUNT = 10;
/** Cities whose shifts are made so far (0 until the trip maker arrives). */
export const CITIES_MADE = 0;

function trip(id: number, who: Who, fairWay: WayPlan, longWay: WayPlan, fairFirst = true): Trip {
  const a = makeWay(id, 1, fairWay), b = makeWay(id + 50, 1, longWay);
  const secs = roadCareful(a).state.f / FPS;
  return { who, ways: fairFirst ? [a, b] : [b, a], fair: fairFirst ? 0 : 1, patience: Math.ceil(secs * 1.35) + 3 };
}
function shift(id: number, trips: Trip[], goal: AutoGoal, o: Partial<AutoLevel> = {}): AutoLevel {
  return withPar({ id, part: 1, seed: id, trips, par: 60, goal, kind: id % 10 === 0 ? 'challenge' : 'normal', wet: false, night: false, ...o });
}

const R = 1 as const, L = -1 as const;
const HAND: (() => AutoLevel)[] = [
  () => shift(1, [trip(1, 'student', { segs: [st(260), corner(R), st(180)] }, { segs: [st(160), corner(L), st(120), corner(R), st(200), corner(R), st(140)] })], { kind: 'fair' }),
  () => shift(2, [trip(2, 'aunty', { segs: [st(200), corner(L), st(240)], signals: [{ x: 160, red: true }] }, { segs: [st(140), corner(R), st(260), corner(L), st(220)] }, false)], { kind: 'fair' }),
  () => shift(3, [
    trip(3, 'office', { segs: [st(220), corner(R), st(160)] }, { segs: [st(120), corner(R), st(200), corner(L), st(200)] }),
    trip(4, 'grandpa', { segs: [st(180), corner(L), st(200)] }, { segs: [st(260), corner(L), st(260)] }, false),
  ], { kind: 'happy' }),
  () => shift(4, [trip(5, 'nurse', { segs: [st(320), corner(R), st(140)], zebras: [{ x: 210, wait: 4 }] }, { segs: [st(140), corner(L), st(260), corner(R), st(220)] })], { kind: 'fair' }),
  () => shift(5, [trip(6, 'vendor', { segs: [st(300), corner(L), st(200)], bumps: [{ x: 120, d: -1.75, kind: 'pothole' }, { x: 260, d: -1.2, kind: 'pothole' }, { x: 420, d: -2.3, kind: 'pothole' }] }, { segs: [st(200), corner(R), st(280), corner(L), st(200)] })], { kind: 'gentle' }),
  () => shift(6, [trip(7, 'tourist', { segs: [st(260), corner(R), st(220)], standing: [{ x: 140, d: -1.8, kind: 'cow' }] }, { segs: [st(200), corner(L), st(240), corner(R), st(220)] }, false)], { kind: 'fair' }),
  // the long way has no signals and is quicker, but it costs the passenger more
  () => shift(7, [trip(8, 'student', { segs: [st(240), corner(R), st(220)], signals: [{ x: 120, red: true }, { x: 330, red: true }] }, { segs: [st(180), corner(L), st(200), corner(R), st(240)] })], { kind: 'fair' }),
  () => shift(8, [trip(9, 'family', { segs: [st(420), corner(L), st(140)], ahead: [{ p0: 70, v: 4.5, end: 330, kind: 'cart' }] }, { segs: [st(160), corner(R), st(300), corner(L), st(260)] })], { kind: 'happy' }),
  () => shift(9, [
    trip(10, 'office', { segs: [st(200), corner(R), st(200)], signals: [{ x: 150, red: false }] }, { segs: [st(140), corner(L), st(240), corner(R), st(180)] }),
    trip(11, 'aunty', { segs: [st(260), corner(L), st(180)], zebras: [{ x: 300, wait: 3 }], oncoming: [{ x: 200, v: 9, kind: 'bus' }] }, { segs: [st(200), corner(R), st(260), corner(L), st(200)] }, false),
  ], { kind: 'time' }),
  () => shift(10, [
    trip(12, 'nurse', { segs: [st(240), corner(R), st(200)], signals: [{ x: 180, red: true }] }, { segs: [st(160), corner(L), st(240), corner(R), st(220)] }),
    trip(13, 'grandpa', { segs: [st(200), corner(L), st(220)], standing: [{ x: 120, d: -1.8, kind: 'cow' }], bumps: [{ x: 300, d: -1.75, kind: 'pothole' }] }, { segs: [st(260), corner(R), st(240)] }, false),
    trip(14, 'tourist', { segs: [st(300), corner(R), st(160)], zebras: [{ x: 200, wait: 3 }] }, { segs: [st(180), corner(L), st(240), corner(R), st(220)] }),
  ], { kind: 'fair' }),
  () => shift(11, [trip(15, 'office', { segs: [st(260), corner(R), st(200)], signals: [{ x: 200, red: true }], wet: true }, { segs: [st(160), corner(L), st(260), corner(R), st(220)], wet: true }, false)], { kind: 'happy' }, { wet: true }),
  () => shift(12, [
    trip(16, 'student', { segs: [st(220), corner(L), st(200)], night: true }, { segs: [st(160), corner(R), st(240), corner(L), st(200)], night: true }),
    trip(17, 'family', { segs: [st(240), corner(R), st(200)], zebras: [{ x: 120, wait: 3 }], night: true }, { segs: [st(200), corner(L), st(260), corner(R), st(200)], night: true }, false),
  ], { kind: 'fair' }, { night: true }),
];
export const HAND_COUNT = HAND.length;

export function levelsAvailable(): number { return Math.max(HAND.length, CITIES_MADE * CITY_SIZE); }
const cache = new Map<number, AutoLevel>();
export function getShift(n: number): AutoLevel {
  if (!Number.isInteger(n) || n < 1 || n > levelsAvailable()) throw new Error(`No shift ${n}`);
  const hit = cache.get(n); if (hit) return hit;
  const l = HAND[n - 1]();
  if (cache.size > 200) cache.clear();
  cache.set(n, l);
  return l;
}

/** This week's challenge (until the trip maker arrives, one of the first shifts). */
export function weeklyShift(week: string): AutoLevel {
  let h = 0;
  for (let i = 0; i < week.length; i++) h = (h * 31 + week.charCodeAt(i)) % 1_000_003;
  return { ...getShift(7 + (h % (HAND.length - 6))), kind: 'challenge' };
}
