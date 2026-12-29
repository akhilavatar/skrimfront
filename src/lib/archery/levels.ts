/**
 * Archery shot (kept from the removed Swayamvar Teer game because Dharmakshetra's fish-eye levels use it) — the levels. The first levels of arena 1 are made by hand
 * to teach the shot; every other level comes from the level maker
 * (maker.ts). The number of levels is never shown to players.
 */
import type { Fish, LevelDef, Motion } from './sim';
import { ARENA_SIZE, makeLevel } from './maker';
import { ARENAS } from './theme';

export { ARENA_SIZE };

const fish = (radius: number, motion: Motion, length = 0.3, start = 0): Fish => ({ radius, start, motion, length });
const lvl = (id: number, f: Fish[], o: Partial<LevelDef> = {}): LevelDef => ({
  id, arena: 1, seed: id, fish: f, flight: 0.4, wind: { x: 0, y: 0 }, ripple: 0.15, arrows: 3, time: 60,
  kind: id % 10 === 0 ? 'challenge' : 'normal', ...o,
});

/** The first levels of arena 1 (village courtyard), made by hand to teach the shot. */
export const HAND_MADE: LevelDef[] = [
  lvl(1, [fish(0.5, { kind: 'steady', speed: 0.35 }, 0.36)], { ripple: 0.05 }),
  lvl(2, [fish(0.5, { kind: 'steady', speed: -0.45 }, 0.34)], { ripple: 0.08 }),
  lvl(3, [fish(0.55, { kind: 'stopgo', speed: 0.9, period: 4, amp: 0.5 }, 0.34)]),
  lvl(4, [fish(0.55, { kind: 'steady', speed: 0.6 }, 0.32)]),
  lvl(5, [fish(0.5, { kind: 'reverse', speed: 0.7, period: 3 }, 0.32)]),
  lvl(6, [fish(0.6, { kind: 'steady', speed: 0.75 }, 0.3)], { wind: { x: 0.08, y: 0 } }),
  lvl(7, [fish(0.55, { kind: 'wobble', speed: 0.5, period: 2.5, amp: 0.3 }, 0.3)]),
  lvl(8, [fish(0.5, { kind: 'stopgo', speed: 1.3, period: 3, amp: 0.4 }, 0.3)], { wind: { x: -0.06, y: 0.04 } }),
  lvl(9, [fish(0.6, { kind: 'bob', speed: 0.6, period: 3, amp: 0.08 }, 0.3)]),
  lvl(10, [fish(0.55, { kind: 'steady', speed: 0.95 }, 0.28)], { wind: { x: 0.1, y: -0.05 }, ripple: 0.3, time: 45 }),
  lvl(11, [fish(0.6, { kind: 'reverse', speed: 0.9, period: 2.5 }, 0.28)], { flight: 0.45 }),
  lvl(12, [fish(0.45, { kind: 'steady', speed: 0.7 }, 0.3, 0), fish(0.68, { kind: 'steady', speed: -0.5 }, 0.3, Math.PI)], { ripple: 0.25 }),
];

/** How many levels exist so far: 1,000 for each arena that is made (players never see this number). */
export function levelsAvailable(): number { return ARENAS.length * ARENA_SIZE; }

const cache = new Map<number, LevelDef>();
export function getLevel(n: number): LevelDef {
  if (!Number.isInteger(n) || n < 1 || n > levelsAvailable()) throw new Error(`No level ${n}`);
  const hit = cache.get(n); if (hit) return hit;
  const arena = Math.ceil(n / ARENA_SIZE), local = n - (arena - 1) * ARENA_SIZE;
  const l = n <= HAND_MADE.length ? HAND_MADE[n - 1] : makeLevel(arena, local);
  if (cache.size > 300) cache.clear();
  cache.set(n, l);
  return l;
}

export const arenaOf = (n: number) => Math.ceil(n / ARENA_SIZE);
