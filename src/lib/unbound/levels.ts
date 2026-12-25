/**
 * India Unbound — which case is which. 10 districts of 1,000 cases. Story
 * missions are made by hand; the case maker (round 12) builds the rest from
 * parts. Players never see a total.
 */
import type { CaseDef } from './case/types';
import { FIRST_CASE } from './case/first';
import { madeCase } from './maker/sized';
import { buildStory, type StorySpec } from './story/build';
import { HAFTA } from './story/hafta';
import { DISTRICT_COUNT, DISTRICT_SIZE } from './districts';
export { DISTRICT_SIZE } from './districts';

/** Cases made by hand: the first case, story missions and finales (rounds 13 to 18). */
const MADE: Record<number, CaseDef> = { 1: FIRST_CASE };
const STORIES: StorySpec[][] = [HAFTA];
for (const st of STORIES) for (const sp of st) MADE[sp.n] = buildStory(sp);
/** Is this case a story mission (or a district finale)? */
export const isStory = (n: number) => !!MADE[n]?.story;

/** How many cases exist (the map shows no more than these). Districts open as their rounds land. */
let OPEN_DISTRICTS = 1;
export function casesAvailable(): number { return Math.min(DISTRICT_COUNT, OPEN_DISTRICTS) * DISTRICT_SIZE; }
/** For later rounds: open more districts once their story and look are in. */
export function openDistricts(n: number) { OPEN_DISTRICTS = Math.max(OPEN_DISTRICTS, Math.min(DISTRICT_COUNT, n)); }

export function getCase(n: number): CaseDef {
  if (n < 1 || n > DISTRICT_COUNT * DISTRICT_SIZE) throw new Error(`no case ${n}`);
  return MADE[n] ?? madeCase(n);
}
