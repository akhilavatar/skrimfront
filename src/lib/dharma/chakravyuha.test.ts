import { describe, expect, it } from 'vitest';
import { chakraScore, formationFor, run, solve } from './chakravyuha';

describe('Dharmakshetra Chakravyuha', () => {
  it('every day has a formation that can be broken in 18 to 40 moves', () => {
    for (const day of ['2027-01-01', '2027-01-02', '2027-02-14', '2027-03-08', '2027-08-15', '2027-10-02', '2027-12-31']) {
      const f = formationFor(day);
      const s = solve(f)!;
      expect(s.moves).toBeGreaterThanOrEqual(18);
      expect(s.moves).toBeLessThanOrEqual(40);
      const r = run(f, s.path); expect(r.ok).toBe(true); expect(r.moves).toBe(s.moves);
    }
  });
  it('the same day gives the same formation, and a wrong path does not reach the middle', () => {
    expect(formationFor('2027-05-05')).toEqual(formationFor('2027-05-05'));
    expect(run(formationFor('2027-05-05'), 'wwww').ok).toBe(false);
  });
  it('scores 1,000 for the fewest moves and less for more', () => {
    expect(chakraScore(20, 20)).toBe(1000);
    expect(chakraScore(24, 20)).toBe(900);
    expect(chakraScore(200, 20)).toBe(100);
  });
});
