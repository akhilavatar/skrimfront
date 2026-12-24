/**
 * India Unbound — picking the made case that passes every check. Most case
 * numbers pass on their first seed; the rest use the next seed that does,
 * written down in seeds.ts so a case opens instantly without trying again.
 */
import type { CaseDef } from '../case/types';
import { playCase } from '../case/check';
import { teamFor } from '../team';
import { makeCase } from './maker';
import { estimateSeconds, STORY_TARGET, TARGET } from './time';
import { SEEDS } from './seeds';

export interface Verdict { ok: boolean; problems: string[]; seconds: number }

/** Everything the checker proves about a case. */
export function verify(def: CaseDef): Verdict {
  const r = playCase(def, teamFor(def.n));
  const seconds = estimateSeconds(def);
  const problems = [...r.problems];
  if (!r.ok && !problems.length) problems.push('could not be played to the end');
  const [lo, hi] = def.story ? STORY_TARGET : TARGET;
  if (seconds < lo) problems.push(`too short (${Math.round(seconds / 60)} min)`);
  if (seconds > hi) problems.push(`too long (${Math.round(seconds / 60)} min)`);
  return { ok: problems.length === 0, problems, seconds };
}

/** The first seed (from 0) whose case passes, up to `tries`. */
export function findBump(n: number, tries = 40): number {
  for (let b = 0; b < tries; b++) if (verify(makeCase(n, { bump: b })).ok) return b;
  return -1;
}

const cache = new Map<number, CaseDef>();
/** The made case for this number (with its seed from the table). */
export function madeCase(n: number): CaseDef {
  let c = cache.get(n);
  if (!c) {
    c = makeCase(n, { bump: SEEDS[n] ?? 0 });
    if (cache.size > 200) cache.clear();
    cache.set(n, c);
  }
  return c;
}
