/**
 * India Unbound — which case is which. 10 districts of 1,000 cases. Story
 * missions are made by hand; the case maker (round 12) builds the rest from
 * parts. Players never see a total.
 */
import type { CaseDef } from './case/types';
import { FIRST_CASE } from './case/first';
import { madeCase } from './maker/sized';
import { buildStory } from './story/build';
import { STORY_DISTRICTS, loadStories, storySpec } from './story/load';
import { DISTRICT_COUNT, DISTRICT_SIZE } from './districts';
export { DISTRICT_SIZE } from './districts';

/** Story case numbers inside a district: eight missions and the district finale. */
const STORY_LOCAL = new Set([111, 222, 333, 444, 555, 666, 777, 888, 1000]);
/** Cases made by hand: the first case, then story missions and finales, built when first opened (round 22). */
const MADE: Record<number, CaseDef> = { 1: FIRST_CASE };
/** Is this case a story mission (or a district finale)? Known without loading the story. */
export const isStory = (n: number) => n >= 1 && n <= DISTRICT_COUNT * DISTRICT_SIZE && STORY_LOCAL.has(((n - 1) % DISTRICT_SIZE) + 1);

/** How many cases exist (the map shows no more than these). */
let OPEN_DISTRICTS = STORY_DISTRICTS;
export function casesAvailable(): number { return Math.min(DISTRICT_COUNT, OPEN_DISTRICTS) * DISTRICT_SIZE; }
export function openDistricts(n: number) { OPEN_DISTRICTS = Math.max(OPEN_DISTRICTS, Math.min(DISTRICT_COUNT, n)); }

/** Gets a case ready to open: loads its district's stories if it's a story mission, and the next district's ahead of time. */
export async function ensureCase(n: number): Promise<void> {
  const d = Math.ceil(n / DISTRICT_SIZE);
  if (isStory(n)) await loadStories(d);
  if (((n - 1) % DISTRICT_SIZE) + 1 > 900 && d < DISTRICT_COUNT) void loadStories(d + 1).catch(() => {});
}

export function getCase(n: number): CaseDef {
  if (n < 1 || n > DISTRICT_COUNT * DISTRICT_SIZE) throw new Error(`no case ${n}`);
  if (MADE[n]) return MADE[n];
  if (isStory(n)) {
    const sp = storySpec(n);
    if (!sp) throw new Error(`story case ${n} isn't loaded yet`);
    return (MADE[n] = buildStory(sp));
  }
  return madeCase(n);
}
