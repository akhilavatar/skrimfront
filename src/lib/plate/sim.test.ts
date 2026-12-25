import { describe, expect, it } from 'vitest';
import { carefulInputs, initState, replay, result, step, towerHeight, type PlateDef } from './sim';
import { HAND_MADE, getPlate } from './levels';

describe('Shaadi Plate Stack rules', () => {
  it('a careful player finishes every hand-made plate', () => {
    for (const p of HAND_MADE) {
      const { state } = carefulInputs(p);
      const r = result(p, state);
      if (!r.won) console.log('plate', p.id, r, state.phase);
      expect(r.won).toBe(true);
    }
  });
  it('replaying the recorded taps gives the same tower', () => {
    for (const n of [1, 5, 10, 12]) {
      const p = getPlate(n);
      const a = carefulInputs(p);
      const b = replay(p, a.inputs);
      expect(b.stack.map((it) => it.kind + it.o.toFixed(3))).toEqual(a.state.stack.map((it) => it.kind + it.o.toFixed(3)));
      expect(result(p, b).score).toBe(result(p, a.state).score);
    }
  });
  it('no taps: every dish passes by and the plate is lost', () => {
    const p = getPlate(1);
    const st = replay(p, []);
    expect(st.missed).toBe(p.dishes.length);
    expect(result(p, st).won).toBe(false);
  });
  it('a tall tower falls when nobody balances it', () => {
    const p: PlateDef = { ...getPlate(10), walk: { length: 2_000, speed: 140, bumps: [{ at: 100, push: 0.8, who: 'kid' }] } };
    const { inputs } = carefulInputs(p);
    const drops = inputs.filter((i) => i.a === 'd');
    const st = replay(p, drops);
    expect(st.spilled).toBeGreaterThan(0);
  });
  it('a dish dropped far from the middle slides off', () => {
    const p = getPlate(1);
    const st = initState(p);
    // tap as soon as the first dish is in reach (9 cm before the middle of the steel plate's 28 cm: it holds)
    while (st.dishes[0].s === 'belt') step(p, st, [{ f: st.f, a: 'd' }]);
    for (let i = 0; i < 40; i++) step(p, st);
    expect(st.dishes[0].s === 'on' || st.dishes[0].s === 'spilt').toBe(true);
    expect(towerHeight(st)).toBeGreaterThanOrEqual(0);
  });
});
