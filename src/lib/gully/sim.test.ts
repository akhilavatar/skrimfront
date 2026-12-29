import { describe, expect, it } from 'vitest';
import { arrivalOf, playOver, resolve, scoreFor, starsFor, type OverDef } from './sim';
import { check, safeBest, TOL } from './checker';
import { HAND_MADE, getOver } from './levels';

const o1: OverDef = getOver(1);
const d = o1.deliveries[0];

describe('Gully Cricket rules', () => {
  it('a perfect straight ground shot is a four, a perfect loft a six', () => {
    expect(resolve(o1, d, { at: arrivalOf(d), loft: false }).how).toBe('four');
    expect(resolve(o1, d, { at: arrivalOf(d), loft: true }).how).toBe('six');
  });
  it('no swing on the stumps is bowled; far too early is a miss', () => {
    expect(resolve(o1, d, { at: null, loft: false }).how).toBe('bowled');
    const r = resolve(o1, { ...d, onStumps: false }, { at: arrivalOf(d) - 1, loft: false });
    expect(r.how).toBe('miss');
    expect(r.out).toBe(false);
  });
  it('early goes to the leg side, late to the off side', () => {
    expect(resolve(o1, d, { at: arrivalOf(d) - 0.1, loft: false }).angle).toBeLessThan(0);
    expect(resolve(o1, d, { at: arrivalOf(d) + 0.1, loft: false }).angle).toBeGreaterThan(0);
  });
  it('a mistimed loft is out (over the wall, a window or a catch)', () => {
    expect(resolve(o1, d, { at: arrivalOf(d) + 0.09, loft: true }).out).toBe(true);
  });
  it('sixes win with balls to spare and 3 stars', () => {
    const s = playOver(o1, o1.deliveries.map((x) => ({ at: arrivalOf(x), loft: true })));
    expect(s.won).toBe(true);
    // as many sixes as the target needs (round 6 sets the target from the difficulty curve)
    expect(s.balls).toBe(Math.ceil(o1.target / 6));
    expect(starsFor(s)).toBe(3);
  });
  it('two wickets end the over', () => {
    const s = playOver(o1, o1.deliveries.map(() => ({ at: null, loft: false })));
    expect(s.done && !s.won).toBe(true);
    expect(s.balls).toBe(2);
    expect(s.wickets).toBe(2);
  });
});

describe('Gully Cricket overs', () => {
  it('every hand-made over passes the checker', () => {
    for (const o of HAND_MADE) { const r = check(o); expect(r.ok, `over ${o.id}: ${r.reason}`).toBe(true); }
  });
  it('the safe best of a ball holds across the whole timing band', () => {
    for (const o of HAND_MADE) for (const x of o.deliveries) {
      const b = safeBest(o, x);
      for (const e of [-TOL, 0, TOL]) {
        const r = resolve(o, x, { at: arrivalOf(x) + b.err + e, loft: b.loft });
        expect(r.out).toBe(false);
        expect(r.runs).toBeGreaterThanOrEqual(b.runs);
      }
    }
  });
  it('the best possible score stays under the 1,000 ceiling', () => {
    for (const o of HAND_MADE) expect(scoreFor(playOver(o, o.deliveries.map((x) => ({ at: arrivalOf(x), loft: false }))))).toBeLessThanOrEqual(1000);
  });
});
