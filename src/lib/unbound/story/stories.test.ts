import { describe, expect, it } from 'vitest';
import { buildStory } from './build';
import { STORIES } from './index';
import { verify } from '../maker/sized';
import { getCase, casesAvailable } from '../levels';
import { useStories } from './load';
useStories(STORIES);

describe('India Unbound stories', () => {
  it('each open district has 8 missions and its finale, at the right case numbers', () => {
    STORIES.forEach((st, i) => {
      const d = i + 1;
      expect(st.map((x) => x.n)).toEqual([111, 222, 333, 444, 555, 666, 777, 888, 1000].map((k) => (d - 1) * 1000 + k));
      expect(getCase(d * 1000).finale).toBe(true);
    });
    expect(casesAvailable()).toBe(STORIES.length * 1000);
  });

  it('every mission passes the checker and takes 30 to 60 minutes', () => {
    const bad: string[] = [];
    for (const st of STORIES) for (const sp of st) { const v = verify(buildStory(sp)); if (!v.ok) bad.push(`${sp.n} ${sp.title}: ${v.problems.join(', ')}`); }
    expect(bad).toEqual([]);
  });

  it('keeps the care rules', () => {
    STORIES.forEach((st, i) => {
      const all = JSON.stringify(st);
      expect(all).not.toMatch(/\b(shot dead|killed|kills|gunned)\b/i);
      // guns only in districts 8 to 10, and never the officer's
      if (i + 1 < 8) for (const sp of st) for (const f of sp.move.fights) expect(f).not.toContain('armed');
    });
  });
  it('knows which cases are story missions without loading them (round 22)', async () => {
    const { isStory } = await import('../levels');
    const real = new Set(STORIES.flat().map((x) => x.n));
    for (let n = 1; n <= 10_000; n++) expect(`${n}:${isStory(n)}`).toBe(`${n}:${real.has(n)}`);
  });
});
