/**
 * Ghat Road Rider (road dash) — the rides: 10 regions of India, 1,000 rides
 * each, 5 rides per district (see places.ts). The number of rides is never
 * shown to players.
 */
import { dashAt, REGION_SIZE } from './maker';
import type { DashLevel } from './sim';

export const REGION_COUNT = 10;
export const REGIONS_MADE = 10;
export { REGION_SIZE };

export function levelsAvailable(): number { return REGIONS_MADE * REGION_SIZE; }
const cache = new Map<number, DashLevel>();
export function getDash(n: number): DashLevel {
  if (!Number.isInteger(n) || n < 1 || n > levelsAvailable()) throw new Error(`No ride ${n}`);
  const hit = cache.get(n); if (hit) return hit;
  const region = Math.ceil(n / REGION_SIZE), local = n - (region - 1) * REGION_SIZE;
  const l = dashAt(region, local);
  if (cache.size > 300) cache.clear();
  cache.set(n, l);
  return l;
}
