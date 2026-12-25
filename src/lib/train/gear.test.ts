import { describe, expect, it } from 'vitest';
import { initState, replay, result, step, carefulInputs, type StationDef } from './sim';
import { getStation } from './levels';
import { decode, encode } from './daily';
import { withGear } from './gear';

const empty: StationDef = { ...getStation(1), people: [] };

describe('Local Train Rush moves and bags', () => {
  it('a shoulder dip drives you towards the train faster than walking', () => {
    const walk = initState(empty), dip = initState(empty);
    for (let f = 0; f < 120; f++) { step(empty, walk, f === 100 ? [{ f, a: 'm', d: 1 }] : []); step(empty, dip, f === 100 ? [{ f, a: 'm', d: 1 }, { f, a: 'k', k: 1 }] : []); }
    expect(dip.bodies[0].y).toBeLessThan(walk.bodies[0].y);
    expect(dip.moves).toBe(1);
  });
  it('a side step slips you sideways, and moves wait for their cool-down', () => {
    const st = initState(empty);
    const x0 = st.bodies[0].x;
    step(empty, st, [{ f: 0, a: 'm', d: 3 }, { f: 0, a: 'k', k: 2 }]);
    for (let f = 1; f < 10; f++) step(empty, st, f === 5 ? [{ f, a: 'k', k: 1 }] : []);
    expect(st.bodies[0].x).toBeGreaterThan(x0 + 0.15);
    expect(st.moves).toBe(1);
  });
  it('the "excuse me" wave makes people near you part', () => {
    const s: StationDef = { ...empty, people: [{ kind: 'boarder', x: 0.6, y: 2.2, r: 0.25, mass: 1, speed: 1.2, side: 1, wait: 99 }] };
    const a = initState(s), b = initState(s);
    for (let f = 0; f < 50; f++) { step(s, a, []); step(s, b, f === 0 ? [{ f, a: 'k', k: 3 }] : []); }
    expect(Math.abs(b.bodies[1].x - b.bodies[0].x)).toBeGreaterThan(Math.abs(a.bodies[1].x - a.bodies[0].x));
  });
  it('moves survive the daily recording and replay the same', () => {
    const s = getStation(5), run = carefulInputs(s);
    const withMove = [...run.inputs, { f: 200, a: 'k' as const, k: 3 as const }].sort((x, y) => x.f - y.f);
    expect(result(s, replay(s, decode(encode(withMove))!))).toEqual(result(s, replay(s, withMove)));
  });
  it('a big pot makes you slower; the daily rush keeps the tiffin', () => {
    expect(initState({ ...empty, youBag: 'pot' }).bodies[0].speed).toBeLessThan(initState(empty).bodies[0].speed);
    expect(withGear(empty, { outfit: 'office', bag: 'guitar' }, 999).youBag).toBe('guitar');
    expect(withGear(empty, { outfit: 'office', bag: 'guitar' }, 999, true).youBag).toBeUndefined();
    expect(withGear(empty, { outfit: 'office', bag: 'guitar' }, 5).youBag).toBeUndefined();
  });
});
