import { describe, expect, it } from 'vitest';
import { BATS, ITEMS, opened, unlockForOver, usableKit, DEFAULT_KIT } from './gear';
import { check } from './checker';
import { getOver } from './levels';
import { arrivalOf, resolve } from './sim';

describe('Gully Cricket kit', () => {
  it('something opens every 10 overs, then trophies', () => {
    expect(unlockForOver(9)).toBeNull();
    expect(unlockForOver(10)?.kind).toBe('bat');
    expect(unlockForOver(ITEMS.length * 10 + 10)).toEqual({ kind: 'trophy', n: 1 });
  });
  it('every item opens exactly once', () => {
    expect(new Set(ITEMS.map((i) => `${i.kind}:${i.item.id}`)).size).toBe(ITEMS.length);
    const all = opened(ITEMS.length * 10);
    expect(all.bats.length).toBe(BATS.length);
  });
  it('a bat not opened yet falls back to the plank', () => {
    expect(usableKit({ ...DEFAULT_KIT, bat: 'champion' }, 5).bat.id).toBe('plank');
  });
  it('the plank changes nothing: the checker passes every over with it', () => {
    for (let n = 1; n <= 1000; n += 7) expect(check(getOver(n)).ok).toBe(true);
    const o = getOver(50), d = o.deliveries[0];
    expect(resolve(o, d, { at: arrivalOf(d) + 0.03, loft: false }, BATS[0].feel)).toEqual(resolve(o, d, { at: arrivalOf(d) + 0.03, loft: false }));
  });
  it('a bat with a wider window connects where the plank misses', () => {
    const o = getOver(50), d = { ...o.deliveries[0], onStumps: false };
    const late = arrivalOf(d) + o.window + 0.01;
    expect(resolve(o, d, { at: late, loft: false }).how).toBe('miss');
    expect(resolve(o, d, { at: late, loft: false }, BATS[9].feel).how).not.toBe('miss');
  });
});
