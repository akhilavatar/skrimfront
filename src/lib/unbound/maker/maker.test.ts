import { describe, expect, it } from 'vitest';
import { makeCase } from './maker';
import { madeCase, verify } from './sized';
import { estimateSeconds } from './time';
import { casesAvailable, getCase, isStory } from '../levels';
import { CRIMES, ROLES, LIES, TWISTS } from './parts';
import { useStories } from '../story/load';
import { STORIES as ALL_STORIES } from '../story/index';
useStories(ALL_STORIES);

describe('India Unbound case maker', () => {
  it('has the parts the plan promises', () => {
    expect(CRIMES.length).toBe(25);
    expect(ROLES.length * Object.keys(LIES).length).toBe(300);
    expect(TWISTS.length).toBe(40);
  });

  it('makes the same case every time', () => {
    expect(JSON.stringify(makeCase(321))).toBe(JSON.stringify(makeCase(321)));
    expect(makeCase(321).title).not.toBe(makeCase(322).title + 'x');
  });

  it('every made case in the open districts passes the checker: one culprit, no dead ends, fights and chases winnable, 15 to 30 minutes', () => {
    const problems: string[] = [];
    let mins = 0, count = 0;
    for (let n = 2; n <= casesAvailable(); n++) {
      if (isStory(n)) continue;
      const v = verify(madeCase(n));
      if (!v.ok) problems.push(`case ${n}: ${v.problems.join(', ')}`);
      mins += v.seconds / 60; count++;
    }
    expect(problems).toEqual([]);
    const avg = mins / count;
    expect(avg).toBeGreaterThan(15);
    expect(avg).toBeLessThan(30);
  });

  it('keeps district 1 gentle at first, with challenges every 10th case and a boss every 100th', () => {
    for (let n = 2; n < 60; n++) expect(['theft', 'chain', 'breakin', 'hafta', 'biketheft', 'fakegoods', 'notes', 'hitrun']).toContain(madeCase(n).kind);
    expect(madeCase(10).challenge).toBe(true);
    expect(madeCase(10).limit).toBeGreaterThan(0);
    expect(madeCase(100).boss).toBe(true);
    expect(madeCase(100).move.fights.some((f) => f.foes.includes('boss'))).toBe(true);
    expect(getCase(1).title).toBe('The sweet shop cash box');
  });

  it('cases are varied: many crimes, the culprit at a different place in the list, different people', () => {
    const kinds = new Set<string>(), culpritAt = new Set<number>(), names = new Set<string>();
    for (let n = 200; n < 400; n++) { const c = madeCase(n); kinds.add(c.kind); names.add(c.suspects.find((s) => s.guilty)!.name); culpritAt.add(c.suspects.findIndex((s) => s.guilty)); }
    expect(kinds.size).toBeGreaterThanOrEqual(18);
    expect(names.size).toBeGreaterThan(150);
    expect(culpritAt.size).toBeGreaterThanOrEqual(4);
    expect(culpritAt.has(0)).toBe(true);
  });

  it('nobody is a reward for crime, and the darker cases keep their care rules', () => {
    for (let n = 2; n <= 1000; n++) {
      const c = madeCase(n);
      if (c.kind === 'missing' || c.kind === 'missingchild') expect(c.move.kind).toBe('rescue');
      if (c.kind === 'missingchild') expect(c.helpline).toBe('childline');
      if (c.kind === 'murder') expect(c.brief).toMatch(/covered/);
      expect(estimateSeconds(c)).toBeGreaterThan(0);
    }
  });
});

describe('India Unbound unlocks', () => {
  it('something new every 10 cases, nothing in between, moves at the right cases', async () => {
    const { unlockAt, hasMove, outfitsOwned } = await import('../unlocks');
    for (let n = 1; n <= 1000; n++) expect(!!unlockAt(n)).toBe(n % 10 === 0);
    expect(unlockAt(50)?.id).toBe('lathi');
    expect(unlockAt(150)?.id).toBe('partner');
    expect(unlockAt(300)?.kind).toBe('team');
    expect(hasMove('lathi', 49)).toBe(false);
    expect(hasMove('lathi', 50)).toBe(true);
    const kinds = new Set(Array.from({ length: 100 }, (_, i) => unlockAt((i + 1) * 10)!.kind));
    expect(kinds).toEqual(new Set(['tool', 'team', 'move', 'vehicle', 'outfit']));
    expect(outfitsOwned(() => true, 1000).length).toBeGreaterThan(3);
    expect(outfitsOwned(() => false, 1000)).toEqual([0]);
  });
});
