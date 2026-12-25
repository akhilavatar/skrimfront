import { describe, expect, it } from 'vitest';
import { check } from './checker';
import { getLine, LINES_MADE } from './levels';
import { thingsAt } from './maker';
import { PAINT_GROUP, paintOf } from './paints';

describe('Bullet Train Sprint lines', () => {
  it('every made line has stations that pass the checker, from start to finale', () => {
    for (let l = 1; l <= LINES_MADE; l++) for (const local of [13, 101, 250, 500, 777, 999, 1000]) {
      const n = (l - 1) * 1000 + local;
      expect(check(getLine(n)).ok, `station ${n}`).toBe(true);
    }
  });
  it('the boss and the finale have more stops', () => {
    expect(getLine(2100).stops.length).toBe(3);
    expect(getLine(3000).stops.length).toBe(4);
  });
  it('each line brings its things in its own order', () => {
    expect(thingsAt(5, 11)).toEqual(['tunnel']);
    expect(thingsAt(2, 31)).toEqual(['limit', 'stops2', 'signal']);
  });
  it('the first train colour is open from the start, and an unknown one falls back to it', () => {
    expect(PAINT_GROUP.options[0].opensAt).toBe(0);
    expect(paintOf('nope')).toEqual(paintOf('classic'));
  });
});
