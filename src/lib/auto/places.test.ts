import { describe, expect, it } from 'vitest';
import { PLACES, placeOfLevel, placeOfShift, SHIFTS_PER_AREA } from './places';
import { getShift } from './levels';
import { AMBER, isAmber, isRed, redCrossing, RED_GRACE, signalLeft } from '../road/sim';

describe('Auto Wala places', () => {
  it('every part has real cities, each with areas', () => {
    expect(PLACES.length).toBe(10);
    for (const list of PLACES) for (const c of list) { expect(c.areas.length).toBeGreaterThanOrEqual(4); expect(c.palette.length).toBeGreaterThan(2); }
  });
  it('covers many states and union territories', () => {
    const states = new Set(PLACES.flat().map((c) => c.state));
    expect(states.size).toBeGreaterThanOrEqual(30);
  });
  it('moves to a new area every 10 shifts, so the scenes change', () => {
    expect(placeOfShift(1, 1).area).toBe(placeOfShift(1, SHIFTS_PER_AREA).area);
    expect(placeOfShift(1, 1).city.name).not.toBe(placeOfShift(1, SHIFTS_PER_AREA + 1).city.name);
    const seen = new Set(Array.from({ length: 300 }, (_, i) => { const p = placeOfShift(8, i + 1); return `${p.area}/${p.city.name}`; }));
    expect(seen.size).toBeGreaterThanOrEqual(25);
    expect(placeOfLevel(getShift(1)).city.name).toBe('Warangal');
  });
});

describe('signals', () => {
  const g = { at: 100, period: 960, green: 480, off: 0 };
  it('show amber for the last 2 seconds of green', () => {
    expect(isAmber(g, 480 - AMBER - 1)).toBe(false);
    expect(isAmber(g, 480 - AMBER)).toBe(true);
    expect(isAmber(g, 480)).toBe(false);
    expect(isRed(g, 480)).toBe(true);
    expect(signalLeft(g, 400)).toBe(80);
  });
  it('count crossing in the first half second of red as amber', () => {
    expect(redCrossing(g, 480)).toBe(false);
    expect(redCrossing(g, 480 + RED_GRACE - 1)).toBe(false);
    expect(redCrossing(g, 480 + RED_GRACE)).toBe(true);
  });
});
