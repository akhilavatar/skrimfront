/**
 * Skrim Rail round 6 — the rules the sharing manager follows (pure, tested):
 * which fixes to keep and when the rider has arrived.
 */
import { haversineKm, type LonLat } from './geo';

export const KEEP_EVERY_MS = 15_000;
export const FLUSH_EVERY_MS = 15_000;
const ARRIVE_RADIUS_KM = 0.8;
const ARRIVE_STILL_MS = 120_000;

/** Pure: should this fix be kept, given the last kept one? */
export function keepFix(lastKeptAt: number | null, at: number, accuracyM: number | null): boolean {
  if (accuracyM !== null && accuracyM > 2000) return false; // too rough to help
  return lastKeptAt === null || at - lastKeptAt >= KEEP_EVERY_MS;
}

/** Pure: has the rider arrived (near the destination, still for two minutes)? */
export function arrivedCheck(dest: LonLat | null, here: LonLat, speedMps: number | null, stillSince: number | null, now: number): { arrived: boolean; stillSince: number | null } {
  if (!dest) return { arrived: false, stillSince: null };
  const near = haversineKm(dest, here) <= ARRIVE_RADIUS_KM;
  const still = speedMps === null || speedMps < 2;
  if (!near || !still) return { arrived: false, stillSince: null };
  const since = stillSince ?? now;
  return { arrived: now - since >= ARRIVE_STILL_MS, stillSince: since };
}

