import { describe, expect, it } from 'vitest';
import { carefulInputs, replay, result } from './sim';
import { getDash, levelsAvailable, REGION_SIZE } from './levels';
import { dailyDash, decode, weeklyDash } from './daily';
import { placeOf, placesOf, REGIONS } from './places';
import { T } from '../i18n';

describe('Ghat Road Rider road dash', () => {
  it('has rides in every region of India, each in a real district', () => {
    expect(levelsAvailable()).toBe(10 * REGION_SIZE);
    for (let r = 1; r <= 10; r++) {
      const l = getDash((r - 1) * REGION_SIZE + 1);
      expect(l.part).toBe(r);
      expect(l.district.length).toBeGreaterThan(1);
      expect(REGIONS[r - 1].states.map((s) => s.name)).toContain(l.state);
    }
  });
  it('changes place every few rides, so the scenes are not all the same', () => {
    const names = new Set(Array.from({ length: 50 }, (_, i) => getDash(i + 1).district));
    expect(names.size).toBeGreaterThanOrEqual(8);
    expect(placesOf(1).length).toBeGreaterThan(10);
    expect(placeOf(1, 1).district).toBe(placeOf(1, 5).district);
  });
  it('the first rides can be won by careful riding, and replay the same', () => {
    for (const n of [1, 2, 3, 5, 10, 25, 1001, 5001]) {
      const l = getDash(n);
      const { inputs, state } = carefulInputs(l);
      expect(state.outcome).toBe('won');
      const again = replay(l, inputs);
      expect(again.f).toBe(state.f);
      expect(result(l, again).score).toBe(result(l, state).score);
    }
  });
  it('makes the same daily and weekly ride for everyone', () => {
    expect(dailyDash('2026-12-30', 10)).toEqual(dailyDash('2026-12-30', 10));
    expect(weeklyDash('2026-W53', 10).id).toBe(0);
    const l = dailyDash('2026-12-30', 10);
    expect(carefulInputs(l).state.outcome).toBe('won');
  });
  it('reads recorded moves and refuses unknown ones', () => {
    expect(decode('0.g,a.l')).not.toBeNull();
    expect(decode('0.x')).toBeNull();
  });
  it('every dash line is in all five languages', () => {
    for (const k of ['welcome', 'chaiPop', 'breakerAhead', 'wrongSide', 'laneLeft', 'part_10']) expect(T[k].length).toBe(5);
  });
});
