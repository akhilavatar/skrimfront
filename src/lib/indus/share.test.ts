import { describe, expect, it } from 'vitest';
import { makeShare } from '../arcade/share';
import { getPuzzle } from './levels';
import { carefulInputs, replay, result, initState, step } from './sim';
import { toArcade } from './results';

const SHARE = makeShare('/games/indusseal', 'indus', 9_999);
const t = (k: string, v?: Record<string, string | number>) => `${k}${v ? JSON.stringify(v) : ''}`;

describe('Indus Seal Decoder sharing', () => {
  it('beat links and group boards open the same shift', () => {
    expect(SHARE.beatLink(2_222, 2401.2, 'https://x.in')).toBe('https://x.in/games/indusseal?level=2222&beat=2401');
    const g = SHARE.addEntry({ ref: { kind: 'daily', key: '2027-01-06' }, entries: [] }, { name: 'Lakshmi', score: 2400, x: 120.04 });
    expect(SHARE.readGroup(SHARE.groupCode(g))).toEqual({ ref: { kind: 'daily', key: '2027-01-06' }, entries: [{ name: 'Lakshmi', score: 2400, x: 120 }] });
  });
  it('the result says how long the solve took, and a solve replays the same', () => {
    const l = getPuzzle(10);
    const { inputs, state } = carefulInputs(l);
    const r = result(l, state);
    expect(toArcade(t, l, r).lines[0]).toBe(`timeLine{"s":${r.secs},"p":${l.par}}`);
    expect(result(l, replay(l, inputs))).toEqual(r);
  });
  it('a puzzle opened from a shared link starts with only its starting seals', () => {
    const l = getPuzzle(3_456), s = initState(l);
    step(l, s, []);
    expect(s.grid).toEqual(l.givens);
    expect(s.grid.some((v, i) => v !== l.solution[i])).toBe(true);
  });
});
