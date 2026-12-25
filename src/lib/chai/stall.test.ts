import { describe, expect, it } from 'vitest';
import { carefulInputs, initState, result, step, brewOf, COUNTER } from './sim';
import { getRush } from './levels';
import { withStall, applyStall } from './stall';
import { awayRate } from './chain';

const ALL = { stove: 'three', kettle: 'copper', bench: 'shade', helper: 'helper' };

describe('Chai Tapri Tycoon stall upgrades', () => {
  it('upgrades add stoves, speed up the kettle and make customers wait longer', () => {
    const l = getRush(8), u = withStall(l, ALL);
    expect(u.stoves).toBe(l.stoves + 2);
    expect(brewOf(u, 1)).toBeLessThan(brewOf(l, 1));
    expect(u.customers[0].patience).toBeGreaterThan(l.customers[0].patience);
  });
  it('a careful keeper still clears every early rush with every upgrade', () => {
    for (let n = 1; n <= 30; n++) { const u = withStall(getRush(n), ALL); expect([n, result(u, carefulInputs(u).state).stars]).toEqual([n, 3]); }
  });
  it('the helper puts a counter customer\'s snack on the tray just before the drink is ready', () => {
    const l = withStall(getRush(4), { helper: 'helper' });
    const s = initState(l);
    let saw = false;
    for (let f = 0; f < 4000 && !s.done && !saw; f++) {
      const g = s.line[0];
      const codes: string[] = [];
      if (g && !s.stoves.some(Boolean)) { const o = l.customers[g.i].order; codes.push(`d${o.drink}${o.sugar ? 1 : 0}`); }
      step(l, s, codes);
      saw = s.tray.length > 0 && s.line.slice(0, COUNTER).some((x) => l.customers[x.i].order.snack === s.tray[0]);
    }
    expect(saw).toBe(true);
  });
  it('daily, weekly and group rushes keep the same stall for everyone', () => {
    const l = getRush(8);
    expect(applyStall(l, { quality: 'auto', picks: ALL }, 500, true)).toBe(l);
  });
  it('away takings grow with stalls and a helper', () => {
    expect(awayRate(3, true)).toBeGreaterThan(awayRate(3, false));
    expect(awayRate(4, false)).toBeGreaterThan(awayRate(1, false));
  });
});
