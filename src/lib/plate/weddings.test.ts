import { describe, expect, it } from 'vitest';
import { control, initState, step, windAt } from './sim';
import { getPlate } from './levels';
import { makePlate } from './maker';

describe('Shaadi Plate Stack weddings 6 to 10', () => {
  it('on a sadya leaf, food that hangs over the edge falls off', () => {
    const base = { ...makePlate(1, 300), dishes: [{ kind: 'dosa' as const, at: 1.5 }] };
    const leaf = { ...base, edge: true };
    for (const [p, want] of [[base, 'on'], [leaf, 'spilt']] as const) {
      const st = initState(p);
      // drop the dosa 6 cm before the middle (it is 26 cm wide): on a plate it holds, on the sadya leaf it hangs over and falls
      while (st.dishes[0].s === 'belt') step(p, st, Math.abs((st.f / 60 - 1.5) * p.belt + 6) < p.belt / 60 ? [{ f: st.f, a: 'd' }] : []);
      for (let i = 0; i < 40; i++) step(p, st);
      expect(st.dishes[0].s).toBe(want);
    }
  });
  it('the Goan breeze sways the tower on the walk, the hill floor is slippery, and the sand is slower', () => {
    const goa = makePlate(8, 300), hill = makePlate(9, 300);
    expect(goa.wind).toBeGreaterThan(0);
    expect(goa.walk.speed).toBeLessThan(140);
    expect(control(hill)).toBeLessThan(1);
    const st = { ...initState(goa), phase: 'walk' as const, f: 45, stack: [{ kind: 'rice' as const, o: 0, w: 13, h: 4, mass: 1, grip: 0.5, slide: 0, dish: 0, roll: 0 }] };
    expect(Math.abs(windAt(goa, st))).toBeGreaterThan(0);
    expect(windAt(getPlate(500), st)).toBe(0);
  });
  it('the destination wedding has the busiest hall', () => {
    expect(makePlate(10, 500).walk.bumps.length).toBeGreaterThan(makePlate(1, 500).walk.bumps.length);
  });
});
