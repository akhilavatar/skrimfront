import { describe, expect, it } from 'vitest';
import { carefulInputs, dirOf, initState, replay, result, step, DOOR_HW } from './sim';
import { HAND_MADE, getStation } from './levels';

describe('Local Train Rush rules', () => {
  it('a careful commuter gets into every hand-made station', () => {
    for (const s of HAND_MADE) {
      const r = result(s, carefulInputs(s).state);
      if (!r.won) console.log('station', s.id, r);
      expect(r.won).toBe(true);
    }
  });
  it('replaying the recorded moves gives the same result', () => {
    for (const n of [1, 6, 11]) {
      const s = getStation(n), a = carefulInputs(s);
      expect(result(s, replay(s, a.inputs))).toEqual(result(s, a.state));
    }
  });
  it('standing still on the platform misses the train', () => {
    expect(result(getStation(1), replay(getStation(1), [])).outcome).toBe('missed');
  });
  it('the doorway never wins: you step back onto the platform and wait for the next train', () => {
    // an empty platform, so nobody pushes you out of the doorway
    const s = { ...getStation(1), people: [] };
    const st = initState(s);
    st.bodies[0].x = 0; st.bodies[0].y = 0.05;
    // stand in the doorway until the doors shut
    while (!st.done) { st.bodies[0].x = 0; if (st.bodies[0].y < 0) st.bodies[0].y = 0.05; step(s, st, []); }
    expect(st.outcome).toBe('door');
    expect(st.bodies[0].y).toBeGreaterThan(0);
    expect(result(s, st).won).toBe(false);
  });
  it('drag directions: up is towards the train', () => {
    expect(dirOf(0, -1)).toBe(1);
    expect(dirOf(1, 0)).toBe(3);
    expect(dirOf(0.1, 0.1)).toBe(0);
    expect(DOOR_HW).toBeGreaterThan(0.5);
  });
});
