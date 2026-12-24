import { describe, expect, it } from 'vitest';
import { ARROWS, BOWS, CLOTHES, levelFor, RINGS, START_KIT, unlockAt, unlockForLevel, usableKit, wonBy } from './gear';
import { shakeAmount, STEADY_HOLD } from './sim';
import { check } from './checker';
import { getLevel } from './levels';

describe('Swayamvar Teer gear', () => {
  it('something new every 10 levels, and nothing in between', () => {
    expect(unlockForLevel(9)).toBeNull();
    expect(unlockForLevel(10)).not.toBeNull();
    for (let k = 1; k <= 1000; k++) expect(unlockAt(k).item.name.length).toBeGreaterThan(2);
  });

  it('all 10 bows, arrows, rings and clothes are won by level 10,000, in order', () => {
    const all = wonBy(10_000);
    expect(all.bow.length).toBe(BOWS.length);
    expect(all.arrow.length).toBe(ARROWS.length);
    expect(all.ring.length).toBe(RINGS.length);
    expect(all.clothes.length).toBe(CLOTHES.length);
    expect(wonBy(0).bow.map((b) => b.id)).toEqual(['bamboo']);
    expect(wonBy(30).bow.map((b) => b.id)).toEqual(['bamboo', 'cane']);
    expect(levelFor('bow', 1)).toBe(30);
  });

  it('gear not yet won falls back to the first item', () => {
    const kit = usableKit({ ...START_KIT, bow: 'contest', ring: 'gold' }, 25);
    expect(kit.bow.id).toBe('bamboo');
    expect(kit.ring.id).toBe('leather');
    expect(usableKit({ ...START_KIT, bow: 'cane' }, 30).bow.id).toBe('cane');
  });

  it('a better bow only helps a little: steadier arms, never a bigger eye', () => {
    const first = BOWS[0], last = BOWS[BOWS.length - 1];
    expect(shakeAmount(STEADY_HOLD + 1, false, last)).toBeLessThan(shakeAmount(STEADY_HOLD + 1, false, first));
    expect(last.draw).toBeGreaterThan(first.draw * 0.75);
    expect(first.steady).toBe(STEADY_HOLD);
  });

  it('every level stays winnable with the first bow (the checker never looks at gear)', () => {
    for (const n of [10, 100, 555, 1000]) expect(check(getLevel(n)).ok).toBe(true);
  });
});
