import { describe, expect, it } from 'vitest';
import { carefulInputs, replay, result, initState, step, type RoadLevel } from './sim';
import { makeTrack, segIndex, bendSpeed } from './track';
import { getRide, HAND_COUNT } from '../ghat/levels';

const lv = (o: Partial<RoadLevel>): RoadLevel => ({
  id: 1, part: 1, seed: 1, segs: [{ len: 300, k: 0, g: 0 }], oncoming: [], ahead: [], standing: [], crossing: [], bumps: [],
  top: 18, grip: 6, wet: false, mist: false, night: false, snow: false, par: 60, goal: { kind: 'time' }, kind: 'normal', ...o,
});
/** rides with the given pedal and steering held the whole way */
function hold(l: RoadLevel, codes: string[]) { const s = initState(l); step(l, s, codes); while (!s.done) step(l, s, []); return s; }

describe('the road', () => {
  it('finds the piece of road under the rider', () => {
    const t = makeTrack([{ len: 100, k: 0, g: 0 }, { len: 50, k: 0.02, g: 0 }, { len: 80, k: 0, g: 0 }]);
    expect(t.length).toBe(230);
    expect([segIndex(t, 0), segIndex(t, 99.9), segIndex(t, 100), segIndex(t, 149), segIndex(t, 400)]).toEqual([0, 0, 1, 1, 2]);
    expect(Math.round(bendSpeed(1 / 40, 6) * 10) / 10).toBe(15.5);
  });
});

describe('riding', () => {
  it('a careful rider gets through every hand-made ride keeping left, with no jolts', () => {
    for (let n = 1; n <= HAND_COUNT; n++) {
      const l = getRide(n);
      const { state } = carefulInputs(l);
      expect([n, state.outcome, state.blind, state.jolts]).toEqual([n, 'won', 0, 0]);
      expect(result(l, state).stars).toBe(3);
    }
  });
  it('a ride replays to the same result from its recording', () => {
    const l = getRide(11);
    const { inputs, state } = carefulInputs(l);
    expect(result(l, replay(l, inputs))).toEqual(result(l, state));
  });
  it('too fast for a tight bend runs wide and stops at the edge', () => {
    const l = lv({ segs: [{ len: 250, k: 0, g: 0 }, { len: 80, k: 1 / 25, g: 0 }, { len: 100, k: 0, g: 0 }] });
    expect(hold(l, ['g']).outcome).toBe('edge');
    expect(carefulInputs(l).state.outcome).toBe('won');
  });
  it('the right lane meets the bus coming the other way', () => {
    const l = lv({ oncoming: [{ p0: 260, v: 10, kind: 'bus' }] });
    expect(hold(l, ['g', 'r']).outcome).toBe('edge');
    const s = initState(l); step(l, s, ['g', 'r']); while (s.d < 1.5) step(l, s, []); step(l, s, ['c']); while (!s.done) step(l, s, []);
    expect(s.outcome).toBe('oncoming');
  });
  it('riding up behind a tractor stops the ride; staying behind it is fine', () => {
    const l = lv({ segs: [{ len: 600, k: 0, g: 0 }], ahead: [{ p0: 40, v: 6, end: 300, kind: 'tractor' }] });
    expect(hold(l, ['g']).outcome).toBe('behind');
    expect(carefulInputs(l).state.outcome).toBe('won');
  });
  it('animals crossing must be waited for', () => {
    const l = lv({ crossing: [{ x: 120, f0: 0, f1: 60 * 30, kind: 'goats' }] });
    expect(hold(l, ['g']).outcome).toBe('animal');
    const r = carefulInputs(l).state;
    expect(r.outcome).toBe('won');
    expect(r.f).toBeGreaterThan(60 * 30);
  });
  it('a pothole jolts and costs the smooth goal', () => {
    const l = lv({ bumps: [{ x: 100, d: -1.75, kind: 'pothole' }], goal: { kind: 'smooth' } });
    const s = hold(l, ['g']);
    expect([s.outcome, s.jolts]).toEqual(['won', 1]);
    expect(result(l, s).goal).toBe(false);
    expect(carefulInputs(l).state.jolts).toBe(0);
  });
  it('being on the right on a blind bend is never worth it', () => {
    const l = lv({ segs: [{ len: 100, k: 0, g: 0 }, { len: 120, k: 1 / 80, g: 0, blind: true }, { len: 100, k: 0, g: 0 }], goal: { kind: 'safe' } });
    const s = initState(l); step(l, s, ['g', 'r']); while (s.d < 0.8) step(l, s, []); step(l, s, ['c']); while (!s.done) step(l, s, []);
    expect([s.outcome, s.blind]).toEqual(['won', 1]);
    const r = result(l, s);
    expect(r.goal).toBe(false);
    expect(r.stars).toBeLessThan(3);
  });
});
