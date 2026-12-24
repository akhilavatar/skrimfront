/**
 * India Unbound — the half-played case, saved after every step on this phone
 * and (every few seconds, and at once after every stage) on the server, one
 * save per district, so a 15 to 30 minute case can be played in pieces on any phone.
 */
import { levelSave, type LevelSave } from '../levelSave';
import { DISTRICT_COUNT, DISTRICT_SIZE } from './districts';
import type { CaseState } from './case/engine';

/** What is saved: the case state, plus where the officer is (round 3 on). */
export interface Saved { s: CaseState; at?: string; x?: number; z?: number; v?: string }

const stores = Array.from({ length: DISTRICT_COUNT }, (_, i) => levelSave<Saved>(`unbound_d${i + 1}`, `unbound_d${i + 1}_save_v1`));
const dOf = (caseNo: number) => Math.min(DISTRICT_COUNT, Math.max(1, Math.ceil(caseNo / DISTRICT_SIZE)));

/** The saved case in this case's district, if it's this case. */
export async function loadSave(caseNo: number): Promise<Saved | null> {
  const d = dOf(caseNo);
  const v: LevelSave<Saved> | null = await stores[d - 1].load();
  return v && v.level === caseNo - (d - 1) * DISTRICT_SIZE && v.state?.s?.n === caseNo ? v.state : null;
}
/** Saved cases on the server too (a case started on another phone), newest first. */
export async function allSaves(): Promise<{ caseNo: number; saved: Saved; at: number }[]> {
  const got = await Promise.all(stores.map((st) => st.load().catch(() => null)));
  const out: { caseNo: number; saved: Saved; at: number }[] = [];
  got.forEach((v, i) => { if (v?.state?.s && !v.state.s.done) out.push({ caseNo: i * DISTRICT_SIZE + v.level, saved: v.state, at: v.savedAt }); });
  return out.sort((a, b) => b.at - a.at);
}
/** Any saved cases (one per district at most), newest first, for "Continue". */
export function localSaves(): { caseNo: number; saved: Saved; at: number }[] {
  const out: { caseNo: number; saved: Saved; at: number }[] = [];
  stores.forEach((st, i) => { const v = st.local(); if (v?.state?.s) out.push({ caseNo: i * DISTRICT_SIZE + v.level, saved: v.state, at: v.savedAt }); });
  return out.sort((a, b) => b.at - a.at);
}
export function save(caseNo: number, saved: Saved, now = false) {
  const d = dOf(caseNo);
  stores[d - 1].save(caseNo - (d - 1) * DISTRICT_SIZE, saved, now);
}
export function clearSave(caseNo: number) { stores[dOf(caseNo) - 1].clear(); }
