/** 3D round J5 — sign changes and meetings in moving transits. */
import { describe, it, expect } from 'vitest';
import { sampleDate, signedDiff, transitEvents } from '../jyotish3d/transitMath';

describe('3D round J5', () => {
  it('signed difference wraps round 360°', () => {
    expect(signedDiff(10, 350)).toBe(20);
    expect(signedDiff(350, 10)).toBe(-20);
    expect(signedDiff(180, 0)).toBe(180);
  });
  it('finds a Rashi entry and a meeting with a birth planet', () => {
    const ev = transitEvents({ jupiter: [28, 29, 30.5, 31] }, { sun: 30 });
    expect(ev).toEqual([
      { day: 2, kind: 'enters', graha: 'jupiter', rashi: 2 },
      { day: 2, kind: 'meets', graha: 'jupiter', natal: 'sun' },
    ]);
  });
  it('a retrograde planet meeting backwards counts too, and the far side (180°) does not', () => {
    const ev = transitEvents({ saturn: [101, 100.2, 99.5] }, { moon: 100, venus: 280.1 });
    expect(ev.filter((e) => e.kind === 'meets')).toEqual([{ day: 2, kind: 'meets', graha: 'saturn', natal: 'moon' }]);
  });
  it('the Moon only enters signs', () => {
    const ev = transitEvents({ moon: [25, 38] }, { sun: 30 });
    expect(ev).toEqual([{ day: 1, kind: 'enters', graha: 'moon', rashi: 2 }]);
  });
  it('dates each sample', () => {
    expect(sampleDate('2026-01-30T06:30:00.000Z', 1, 3)).toBe('2026-02-02');
    expect(sampleDate('2026-01-01T06:30:00.000Z', 7, 2)).toBe('2026-01-15');
  });
});
