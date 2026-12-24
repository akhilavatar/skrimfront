import { describe, expect, it } from 'vitest';
import { ASTRAS, buyStep, canStep, canTake, EMPTY, kitFor, punyaLeft, take } from './astras';
import { kitWeapon, newState, NO_INPUT, step, WEAPONS } from './engine';
import { getLevel } from './levels';

describe('Dharmakshetra punya and astras', () => {
  it('stars are punya; upgrades open with levels cleared and cost punya', () => {
    expect(canStep(EMPTY, 'bhima', 'power', 3, 5)).toBe('level');
    expect(canStep(EMPTY, 'bhima', 'power', 3, 12)).toBe('punya');
    expect(canStep(EMPTY, 'bhima', 'power', 9, 12)).toBeNull();
    const sv = buyStep(EMPTY, 'bhima', 'power');
    expect(punyaLeft(9, sv)).toBe(4);
    expect(kitFor(sv, 'bhima').power).toBe(1);
  });
  it('astras open only after their story level, and the Pashupata is never carried into battle', () => {
    const agneya = ASTRAS.find((a) => a.id === 'agneya')!;
    expect(canTake(EMPTY, agneya, 500, 999)).toBe('story');
    expect(canTake(EMPTY, agneya, 500, 1000)).toBeNull();
    const pas = ASTRAS.find((a) => a.id === 'pashupata')!;
    expect(canTake(EMPTY, pas, 9999, 9999)).toBe('book');
    const sv = take(EMPTY, agneya);
    expect(kitFor(sv, 'arjuna').astra).toBe('agneya');
    expect(kitFor(sv, 'bhima').astra).toBeUndefined();
  });
  it('Agneyastra bursts and Armour adds hearts', () => {
    const l = getLevel(13), s = newState(l, { power: 0, speed: 0, hearts: 2, astra: 'agneya' });
    expect(s.hero.hp).toBe(7);
    s.hero.special = 99;
    step(s, l, { ...NO_INPUT, special: true });
    expect(s.arrows.some((a) => a.burst)).toBe(true);
    expect(kitWeapon(WEAPONS.bhima, { power: 5, speed: 0, hearts: 0 }, 'bhima').dmg).toBeCloseTo(3);
  });
});
