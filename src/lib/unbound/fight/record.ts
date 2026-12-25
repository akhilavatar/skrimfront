/**
 * India Unbound — the presses of the last fight won, so a clip can replay it
 * (round 21). The fight rules give the same result every time for the same
 * presses at the same moments, so the clip is the real fight played again.
 * Kept in memory only, for the case on screen.
 */
import type { FoeKind } from '../case/types';
import type { Input } from './sim';

export interface FightRecord { foes: FoeKind[]; seed: number; easy: boolean; moves: { lathi?: boolean; partner?: boolean }; district: number; inputs: [number, Input][]; steps: number }
let last: FightRecord | null = null;
/** Keeps a fight that was won (the longest one stays: the best to watch). */
export function keepFight(r: FightRecord) { if (!last || r.steps >= last.steps || r.district !== last.district) last = r; }
export const lastFight = () => last;
export const forgetFight = () => { last = null; };
