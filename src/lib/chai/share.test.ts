import { describe, expect, it } from 'vitest';
import { makeShare } from '../arcade/share';
import { getRush } from './levels';
import { carefulInputs, replay, result, initState, step } from './sim';
import { toArcade } from './results';

const SHARE = makeShare('/games/chaitapri', 'chai', 99_999);
const t = (k: string, v?: Record<string, string | number>) => `${k}${v ? JSON.stringify(v) : ''}`;

describe('Chai Tapri Tycoon sharing', () => {
  it('beat links and group boards open the same shift', () => {
    expect(SHARE.beatLink(2_222, 2401.2, 'https://x.in')).toBe('https://x.in/games/chaitapri?level=2222&beat=2401');
    const g = SHARE.addEntry({ ref: { kind: 'daily', key: '2027-01-06' }, entries: [] }, { name: 'Lakshmi', score: 2400, x: 120.04 });
    expect(SHARE.readGroup(SHARE.groupCode(g))).toEqual({ ref: { kind: 'daily', key: '2027-01-06' }, entries: [{ name: 'Lakshmi', score: 2400, x: 120 }] });
  });
  it('a clip that starts partway through a rush still ends where the rush ends', () => {
    const l = getRush(3_456), { inputs, state } = carefulInputs(l);
    const by = new Map<number, string[]>(); for (const i of inputs) { const a = by.get(i.f) ?? []; a.push(i.c); by.set(i.f, a); }
    const s = initState(l);
    while (!s.done && s.f < state.f - 900) step(l, s, by.get(s.f) ?? []);
    const c = structuredClone(s);
    while (!c.done) step(l, c, by.get(c.f) ?? []);
    expect([c.f, result(l, c).score]).toEqual([state.f, result(l, replay(l, inputs)).score]);
  });
  it('the result says how many were served', () => {
    const l = getRush(10);
    const r = result(l, carefulInputs(l).state);
    const a = toArcade(t, l, r);
    expect(a.won).toBe(true);
    expect(a.lines[0]).toBe(`servedLine{"a":${r.served},"b":${r.total}}`);
  });
});
