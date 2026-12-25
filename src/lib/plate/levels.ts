/**
 * Shaadi Plate Stack — the plates. The first plates of wedding 1 (the
 * neighbourhood wedding hall) are made by hand to teach the drop and the
 * walk; the plate maker comes in round 3. The number of plates is never
 * shown to players.
 */
import type { Bump, Goal, PlateDef } from './sim';
import type { DishKind } from './dishes';

export const WEDDING_SIZE = 1_000;
export const WEDDING_COUNT = 10;

const line = (kinds: DishKind[], start = 1.5, gap = 1.3) => kinds.map((kind, i) => ({ kind, at: start + i * gap }));
const kid = (at: number, push: number): Bump => ({ at, push, who: 'kid' });
const plate = (id: number, kinds: DishKind[], goal: Goal, walk: number, bumps: Bump[] = [], o: Partial<PlateDef> = {}): PlateDef => ({
  id, wedding: 1, seed: id, plate: 'steel', belt: 24, dishes: line(kinds, 1.5, o.belt ? 32 / o.belt : 1.3), walk: { length: walk, speed: 140, bumps }, goal,
  kind: id % 10 === 0 ? 'challenge' : 'normal', ...o,
});

/** The first plates of wedding 1, made by hand. */
export const HAND_MADE: PlateDef[] = [
  plate(1, ['rice', 'dal', 'roti'], { kind: 'count', n: 2 }, 400),
  plate(2, ['rice', 'paneer', 'roti', 'salad'], { kind: 'count', n: 3 }, 450),
  plate(3, ['puri', 'dal', 'rice', 'papad'], { kind: 'count', n: 3 }, 500, [kid(250, 0.4)]),
  plate(4, ['rice', 'gulab', 'jalebi', 'laddoo'], { kind: 'sweets', n: 2 }, 500, [kid(220, -0.4)]),
  plate(5, ['roti', 'paneer', 'samosa', 'dal', 'salad'], { kind: 'set', dishes: ['paneer', 'samosa'] }, 550, [kid(200, 0.5)]),
  plate(6, ['rice', 'roti', 'dal', 'raita', 'papad'], { kind: 'height', cm: 10 }, 600, [kid(180, -0.4), kid(420, 0.5)]),
  plate(7, ['puri', 'rice', 'dal', 'jalebi', 'samosa', 'salad'], { kind: 'count', n: 4 }, 600, [kid(300, 0.6)]),
  plate(8, ['rice', 'dal', 'paneer', 'roti', 'gulab'], { kind: 'exact', order: { rice: 1, dal: 1, roti: 1 } }, 600, [kid(250, -0.5)]),
  plate(9, ['roti', 'rice', 'dal', 'paneer', 'samosa', 'laddoo'], { kind: 'height', cm: 14 }, 650, [kid(200, 0.5), kid(450, -0.6)]),
  plate(10, ['rice', 'roti', 'dal', 'paneer', 'puri', 'jalebi', 'laddoo'], { kind: 'count', n: 5 }, 900, [kid(200, 0.5), { at: 450, push: -0.7, who: 'dancer' }, kid(700, 0.6)]),
  plate(11, ['papad', 'rice', 'raita', 'gulab', 'roti'], { kind: 'count', n: 4 }, 650, [kid(320, -0.6)]),
  plate(12, ['rice', 'dal', 'samosa', 'jalebi', 'laddoo', 'gulab'], { kind: 'sweets', n: 3 }, 700, [kid(250, 0.6), { at: 500, push: -0.5, who: 'photographer' }]),
];

/** Weddings whose plates are made so far (the plate maker adds the rest in round 3). */
export function platesAvailable(): number { return HAND_MADE.length; }

export function getPlate(n: number): PlateDef {
  if (!Number.isInteger(n) || n < 1 || n > platesAvailable()) throw new Error(`No plate ${n}`);
  return HAND_MADE[n - 1];
}
export const weddingOf = (n: number) => Math.ceil(n / WEDDING_SIZE);
