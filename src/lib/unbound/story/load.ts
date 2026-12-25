/**
 * India Unbound — story missions load one district at a time (round 22), so
 * the game's first download stays small on cheap phones and no time goes on
 * building 90 missions nobody has reached yet. A district's stories load when
 * its first story mission is opened (and the game asks for the next district
 * ahead of time). Tests can still import story/index.ts for all of them.
 */
import type { StorySpec } from './build';
import { DISTRICT_COUNT } from '../districts';

const LOADERS: Record<number, () => Promise<StorySpec[]>> = {
  1: () => import('./hafta').then((m) => m.HAFTA),
  2: () => import('./fraud').then((m) => m.FRAUD),
  3: () => import('./gaadi').then((m) => m.GAADI),
  4: () => import('./dawa').then((m) => m.DAWA),
  5: () => import('./zameen').then((m) => m.ZAMEEN),
  6: () => import('./ret').then((m) => m.RET),
  7: () => import('./parda').then((m) => m.PARDA),
  8: () => import('./dhool').then((m) => m.DHOOL),
  9: () => import('./laapata').then((m) => m.LAAPATA),
  10: () => import('./teen').then((m) => m.TEEN),
};
const loaded = new Map<number, StorySpec[]>();
const pending = new Map<number, Promise<StorySpec[]>>();
/** Every district that has a story. */
export const STORY_DISTRICTS = DISTRICT_COUNT;

/** Loads a district's story missions (once). */
export function loadStories(d: number): Promise<StorySpec[]> {
  const have = loaded.get(d); if (have) return Promise.resolve(have);
  let p = pending.get(d);
  if (!p) {
    const f = LOADERS[d];
    if (!f) return Promise.resolve([]);
    p = f().then((v) => { loaded.set(d, v); pending.delete(d); return v; }, (e) => { pending.delete(d); throw e; });
    pending.set(d, p);
  }
  return p;
}
/** A story mission's spec, if its district is loaded. */
export function storySpec(n: number): StorySpec | undefined {
  const d = Math.ceil(n / 1000);
  return loaded.get(d)?.find((x) => x.n === n);
}
/** For tests and checks that hold every story already: marks them loaded. */
export function useStories(all: StorySpec[][]) { all.forEach((v, i) => loaded.set(i + 1, v)); }
