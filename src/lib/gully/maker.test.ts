import { describe, expect, it } from 'vitest';
import { check, humanWinRate } from './checker';
import { BOSSES, dailyOver, FINAL_BOWLER, kindOf, makeOver, makeRaw, weeklyOver } from './maker';
import { getOver, HAND_MADE, oversAvailable } from './levels';
import { arrivalOf, playOver, resolve, scoreFor, type OverDef } from './sim';

describe('Gully Cricket over maker', () => {
  it('all 1,000 overs of gully 1 pass the checker', () => {
    for (let n = 1; n <= 1000; n++) { const o = getOver(n); const r = check(o); expect(r.ok, `over ${n}: ${r.reason}`).toBe(true); }
  });
  it('the same over comes out the same every time', () => {
    expect(JSON.stringify(makeOver(1, 321))).toBe(JSON.stringify(makeOver(1, 321)));
  });
  it('challenges every 10, a boss every 100, the final at 1,000', () => {
    expect(kindOf(10)).toBe('challenge');
    expect(kindOf(100)).toBe('boss');
    expect(kindOf(1000)).toBe('finale');
    expect(getOver(100).bowler).toBe(BOSSES[0]);
    expect(getOver(1000).bowler).toBe(FINAL_BOWLER);
  });
  it('overs get harder through the gully', () => {
    // round 6: "harder" is how often a real player wins, not the size of the target
    const avg = (from: number) => { let t = 0; for (let n = from; n < from + 12; n++) t += humanWinRate(getOver(n)); return t / 12; };
    expect(avg(900)).toBeLessThan(avg(20));
    expect(getOver(950).window).toBeLessThan(getOver(20).window);
  });
  it('no lane objects or rules before they are introduced', () => {
    for (let n = HAND_MADE.length + 1; n < 15; n++) { expect(getOver(n).objects?.length ?? 0).toBe(0); expect(getOver(n).rule).toBeUndefined(); }
  });
  it('gullies 2 to 5 pass the checker too, each with its own shape', () => {
    for (let n = 1001; n <= 5000; n++) { const o = getOver(n); const r = check(o); expect(r.ok, `over ${n}: ${r.reason}`).toBe(true); }
    expect(getOver(3500).lane.sideH).toBe(1.1);
    expect(getOver(3500).windows.length).toBe(0);
    expect(getOver(4500).lane.ground).toBeLessThan(1);
  });
  it('gullies 6 to 10 pass the checker too', () => {
    for (let n = 5001; n <= 10000; n++) { const o = getOver(n); const r = check(o); expect(r.ok, `over ${n}: ${r.reason}`).toBe(true); }
    expect(getOver(6500).objects?.some((x) => x.kind === 'puddle')).toBe(true);
    expect(getOver(10000).kind).toBe('finale');
  });
  it('all 10,000 overs exist (never shown to players)', () => {
    expect(oversAvailable()).toBe(10000);
  });
  it('daily and weekly overs are the same for everyone on that day or week', () => {
    expect(dailyOver('2027-01-05').target).toBe(dailyOver('2027-01-05').target);
    expect(JSON.stringify(weeklyOver('2027-01-04').deliveries)).toBe(JSON.stringify(weeklyOver('2027-01-04').deliveries));
    expect(check(dailyOver('2027-01-05')).ok).toBe(true);
  });
});

describe('Gully Cricket lane objects and rules', () => {
  const base: OverDef = { ...makeRaw(1, 5), target: 10, objects: [], rule: undefined };
  const d = { speed: 16, line: 0, bounce: 0.6, onStumps: true };
  it('a cow at the end stops a straight ground shot for 1', () => {
    const o = { ...base, objects: [{ kind: 'cow' as const, x: 0, y: base.lane.end - 2, w: 2, d: 1, h: 1.4 }] };
    const r = resolve(o, d, { at: arrivalOf(d), loft: false });
    expect(r.how).toBe('blocked');
    expect(r.runs).toBe(1);
  });
  it('a washing line catches a lofted ball at its height', () => {
    // find a lofted shot that passes y = 6 at about 2.6 m
    let caught = false;
    for (let h = 0.5; h <= 9 && !caught; h += 0.1) {
      const o = { ...base, objects: [{ kind: 'line' as const, x: 0, y: 6, w: base.lane.width, d: 0.1, h }] };
      if (resolve(o, d, { at: arrivalOf(d), loft: true }).how === 'washing') caught = true;
    }
    expect(caught).toBe(true);
  });
  it('only sixes count, and no running', () => {
    const six = { ...base, rule: 'onlySixes' as const }, bnd = { ...base, rule: 'boundaries' as const };
    expect(resolve(six, d, { at: arrivalOf(d), loft: false }).runs).toBe(0);
    expect(resolve(six, d, { at: arrivalOf(d), loft: true }).runs).toBe(6);
    expect(resolve(bnd, d, { at: arrivalOf(d), loft: false }).runs).toBe(4);
  });
  it('last man batting ends the over on the first wicket', () => {
    const o = { ...base, rule: 'lastMan' as const };
    const s = playOver(o, o.deliveries.map(() => ({ at: null, loft: false })));
    expect(s.balls).toBeLessThanOrEqual(6);
    if (s.wickets > 0) expect(s.wickets).toBe(1);
  });
  it('scores stay under the 1,000 ceiling', () => {
    for (let n = 1; n <= 1000; n += 37) { const o = getOver(n); expect(scoreFor(playOver(o, o.deliveries.map((x) => ({ at: arrivalOf(x), loft: true }))))).toBeLessThanOrEqual(1000); }
  });
});
