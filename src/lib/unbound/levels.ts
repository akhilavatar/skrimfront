/**
 * India Unbound — which case is which. 10 districts of 1,000 cases. Story
 * missions are made by hand; the case maker (round 12) builds the rest from
 * parts. Players never see a total.
 */
import type { CaseDef } from './case/types';
import { FIRST_CASE } from './case/first';
export { DISTRICT_SIZE } from './districts';

const MADE: Record<number, CaseDef> = { 1: FIRST_CASE };

/** How many cases exist so far (the map shows no more than these). */
export function casesAvailable(): number { return Math.max(...Object.keys(MADE).map(Number)); }

export function getCase(n: number): CaseDef {
  const c = MADE[n];
  if (!c) throw new Error(`no case ${n}`);
  return c;
}
