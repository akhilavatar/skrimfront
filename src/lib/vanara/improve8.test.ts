import { describe, expect, it } from 'vitest';
import { continueFrom, HEARTS, newState, starGoals, starsFor, step, type Input } from './engine';
import { getLevel } from './levels';

const IDLE: Input = { dir: 0, jump: false, attack: false };

describe('Vanara Veer improvements, round 8: fair stars', () => {
  it('in Aranya 1 to 20 the first fall costs no heart; the next one does', () => {
    const lvl = getLevel(3);
    const s = newState(lvl);
    s.hero.y = -5; s.hero.onGround = false;
    step(s, lvl, IDLE);
    expect(s.hearts).toBe(HEARTS);
    expect(s.freeFallUsed).toBe(true);
    expect(s.falls).toBe(0);
    s.hero.y = -5; s.hero.onGround = false; s.hero.invulnT = 0;
    step(s, lvl, IDLE);
    expect(s.hearts).toBe(HEARTS - 1);
  });
  it('later levels have no free fall', () => {
    const lvl = getLevel(1005);
    const s = newState(lvl);
    s.hero.y = -5; s.hero.onGround = false;
    step(s, lvl, IDLE);
    expect(s.hearts).toBe(HEARTS - 1);
  });
  it('carrying on from a flag still lets the fruit star count', () => {
    const lvl = getLevel(4);
    let s = newState(lvl);
    s.hearts = 0; s.status = 'lost';
    s = continueFrom(s);
    s.status = 'won'; s.kaudiCount = lvl.kaudi.length;
    expect(starsFor(s, lvl)).toBe(2);
    s.kaudiCount = 0;
    expect(starsFor(s, lvl)).toBe(1);
  });
  it('the three goals are reported one by one', () => {
    const lvl = getLevel(4);
    const s = newState(lvl);
    s.status = 'won'; s.hits = 1; s.kaudiCount = 0;
    const g = starGoals(s, lvl);
    expect(g.bell).toBe(true); expect(g.hearts).toBe(true); expect(g.fruit).toBe(false);
    expect(g.fruitNeed).toBe(Math.ceil(lvl.kaudi.length * 0.7));
    expect(starsFor(s, lvl)).toBe(2);
  });
});
