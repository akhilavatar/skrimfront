/**
 * India Unbound case progress: one record per district (unbound_d1 …
 * unbound_d10 on the server), each with up to 1,000 cases. Case numbers shown
 * to players run on from district to district (district 2 starts at case 1,001).
 * Cases take 15 to 30 minutes, so a district opens after case 20 of the one before.
 */
import { levelProgress, starsOf, type Progress } from '../levelProgress';
import { DISTRICT_COUNT, DISTRICT_SIZE } from './districts';

export const UNLOCK_AFTER = 20;

const stores = Array.from({ length: DISTRICT_COUNT }, (_, i) => levelProgress(`unbound_d${i + 1}`, `unbound_d${i + 1}_progress`));

export type AllProgress = Progress[];

export function cachedAll(): AllProgress { return stores.map((s) => s.cachedProgress()); }
export async function loadAll(): Promise<AllProgress> {
  return Promise.all(stores.map((s) => s.loadProgress().catch(() => s.cachedProgress())));
}
export const districtNo = (caseNo: number) => Math.min(DISTRICT_COUNT, Math.max(1, Math.ceil(caseNo / DISTRICT_SIZE)));
/** Saves a closed case (overall number). */
export function saveCase(caseNo: number, stars: 1 | 2 | 3, score: number): Promise<Progress> {
  const d = districtNo(caseNo);
  return stores[d - 1].saveLevel(caseNo - (d - 1) * DISTRICT_SIZE, stars, score);
}
export function districtOpen(all: AllProgress, d: number): boolean {
  return d === 1 || (all[d - 2]?.highestLevel ?? 0) >= UNLOCK_AFTER;
}
/** The next case to play in district d (overall number). */
export function nextInDistrict(all: AllProgress, d: number): number {
  return (d - 1) * DISTRICT_SIZE + Math.min(DISTRICT_SIZE, (all[d - 1]?.highestLevel ?? 0) + 1);
}
export function caseOpen(all: AllProgress, caseNo: number): boolean {
  const d = districtNo(caseNo);
  return districtOpen(all, d) && caseNo <= nextInDistrict(all, d);
}
export function starsAt(all: AllProgress, caseNo: number): number {
  const d = districtNo(caseNo);
  return starsOf(all[d - 1], caseNo - (d - 1) * DISTRICT_SIZE);
}
export function totalStars(all: AllProgress): number { return all.reduce((t, p) => t + (p?.totalStars ?? 0), 0); }
/** Highest case closed anywhere (overall number). */
export function highestDone(all: AllProgress): number {
  let best = 0;
  all.forEach((p, i) => { const h = p?.highestLevel ?? 0; if (h > 0) best = Math.max(best, i * DISTRICT_SIZE + h); });
  return best;
}
