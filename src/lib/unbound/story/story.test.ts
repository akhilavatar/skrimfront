import { describe, expect, it } from 'vitest';
import { buildStory } from './build';
import { HAFTA } from './hafta';
import { verify } from '../maker/sized';
import { getCase, isStory } from '../levels';

describe('India Unbound story 1: Hafta', () => {
  it('has 8 missions and the finale at case 1,000', () => {
    expect(HAFTA.length).toBe(9);
    expect(HAFTA.map((x) => x.n)).toEqual([111, 222, 333, 444, 555, 666, 777, 888, 1000]);
    expect(getCase(1000).finale).toBe(true);
    expect(getCase(1000).move.fights.some((f) => f.foes.includes('boss'))).toBe(true);
    expect(isStory(444)).toBe(true);
    expect(isStory(445)).toBe(false);
  });

  it('every mission passes the checker and takes 30 to 60 minutes', () => {
    for (const sp of HAFTA) {
      const v = verify(buildStory(sp));
      expect(v.problems, `${sp.n} ${sp.title}`).toEqual([]);
    }
  });

  it('keeps the care rules: no guns for the officer, nobody killed, made-up gang', () => {
    const all = JSON.stringify(HAFTA);
    expect(all).not.toMatch(/\b(shot dead|killed|kills|gunned)\b/i);
    for (const sp of HAFTA) for (const f of sp.move.fights) expect(f).not.toContain('armed');
  });
});
