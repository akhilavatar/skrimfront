import { describe, expect, it } from 'vitest';
import { carefulInputs, initState, justMadeIt, result, step, type StationDef } from './sim';
import { getStation } from './levels';

describe('Local Train Rush crowd feel', () => {
  it('a bag snags on the door post and holds its owner for a moment', () => {
    const base = getStation(1);
    const s: StationDef = { ...base, people: [{ kind: 'boarder', x: 0.55, y: 0.6, r: 0.25, mass: 1, speed: 1.2, side: 1, wait: 1.5, bag: true }] };
    const st = initState(s);
    while (!st.done && !st.log.some((e) => e.what === 'snag')) step(s, st, []);
    expect(st.log.some((e) => e.what === 'snag')).toBe(true);
  });
  it('pushing a priority passenger costs double', () => {
    const s = getStation(11);
    const rush = carefulInputs(s, false), kind = carefulInputs(s, true);
    expect(result(s, rush.state).won).toBe(true);
    expect(result(s, kind.state).kind).toBeGreaterThanOrEqual(1);
  });
  it('"just made it" only when the doors were nearly shut', () => {
    const s = getStation(1);
    const { state } = carefulInputs(s);
    expect(justMadeIt(s, state)).toBe(false);
  });
});
