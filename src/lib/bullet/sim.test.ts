import { describe, expect, it } from 'vitest';
import { getLine, HAND_MADE } from './levels';
import { carefulInputs, initState, replay, result, step, type LineDef } from './sim';
import { decodeInputs, encodeInputs } from '../arcade/inputs';

const run = (l: LineDef, plan: [number, string][]) => {
  const s = initState(l);
  const by = new Map(plan.map(([f, c]) => [f, [c]]));
  while (!s.done) step(l, s, by.get(s.f) ?? []);
  return s;
};

describe('Bullet Train Sprint rules', () => {
  it('the careful driver finishes every hand-made station near the mark', () => {
    for (const h of HAND_MADE) {
      const l = getLine(h.id);
      const { state } = carefulInputs(l);
      expect(state.outcome, `station ${l.id}`).toBe('won');
      const r = result(l, state);
      expect(r.worst).toBeLessThanOrEqual(1);
      expect(r.secs).toBeLessThanOrEqual(l.par);
    }
  });
  it('a recording plays back the same, through the text the server gets', () => {
    const l = getLine(9);
    const { inputs, state } = carefulInputs(l);
    const back = replay(l, decodeInputs(encodeInputs(inputs), 20_000)!);
    expect(back.f).toBe(state.f);
    expect(back.errors).toEqual(state.errors);
  });
  it('holding power and never braking overshoots the platform', () => {
    const s = run(getLine(1), [[0, 'g']]);
    expect(s.outcome).toBe('over');
    expect(result(getLine(1), s).score).toBe(0);
  });
  it('a red signal can\'t be passed, and a curve can\'t be taken too fast', () => {
    const base = getLine(1);
    expect(run({ ...base, stops: [3_000], signals: [{ at: 1_000, redUntil: 90 }] }, [[0, 'g']]).outcome).toBe('red');
    expect(run({ ...base, stops: [3_000], limits: [{ from: 1_000, to: 1_200, limit: 30 }] }, [[0, 'g']]).outcome).toBe('speed');
  });
  it('going straight from power to brake spills the chai; coasting first does not', () => {
    const l = getLine(1);
    expect(run(l, [[0, 'g'], [600, 'b']]).spills).toBe(1);
    expect(run(l, [[0, 'g'], [600, 'n'], [640, 'b']]).spills).toBe(0);
  });
  it('a coasting train comes to a stop by itself', () => {
    const s = run({ ...getLine(1), stops: [50_000] }, [[0, 'g'], [120, 'n']]);
    expect(s.v).toBe(0);
    expect(s.x).toBeGreaterThan(500);
  });
});
