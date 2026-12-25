import { describe, expect, it } from 'vitest';
import { makeShare } from '../arcade/share';
import { getCity } from './levels';
import { carefulInputs, replay, result } from './sim';
import { toArcade } from './results';
import { lastGridFor, rememberCity, squeeze } from './clip';

const SHARE = makeShare('/games/bharat2047', 'city', 999);
const t = (k: string, v?: Record<string, string | number>) => `${k}${v ? JSON.stringify(v) : ''}`;

describe('Bharat 2047 City Builder sharing', () => {
  it('beat links and group boards open the same city', () => {
    expect(SHARE.beatLink(2_222, 2401.2, 'https://x.in')).toBe('https://x.in/games/bharat2047?level=2222&beat=2401');
    const g = SHARE.addEntry({ ref: { kind: 'daily', key: '2027-01-06' }, entries: [] }, { name: 'Lakshmi', score: 2400, x: 64.04 });
    expect(SHARE.readGroup(SHARE.groupCode(g))).toEqual({ ref: { kind: 'daily', key: '2027-01-06' }, entries: [{ name: 'Lakshmi', score: 2400, x: 64 }] });
  });
  it('the clip squeezes long pauses but builds the same city', () => {
    const l = getCity(12), { inputs } = carefulInputs(l);
    const slow = inputs.map((i, k) => ({ f: i.f + k * 600, c: i.c }));
    expect(replay(l, squeeze(slow)).grid).toEqual(replay(l, inputs).grid);
    expect(squeeze(slow)[squeeze(slow).length - 1].f).toBeLessThan(slow[slow.length - 1].f);
  });
  it('the score card shows the city you just finished, and the result says the score to beat', () => {
    const l = getCity(10), { state } = carefulInputs(l);
    rememberCity(l, state.grid);
    expect(lastGridFor(l)).toEqual(state.grid);
    expect(lastGridFor(getCity(11)).every((b) => b === '')).toBe(true);
    const r = result(l, state), a = toArcade(t, l, r);
    expect(a.lines[0]).toBe(`totalLine{"n":${r.total},"p":${l.target}}`);
  });
});
