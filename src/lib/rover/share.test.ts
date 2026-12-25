import { describe, expect, it } from 'vitest';
import { makeShare } from '../arcade/share';
import { getDrive } from './levels';
import { carefulInputs, replay, result, initState, step } from './sim';
import { toArcade } from './results';

const SHARE = makeShare('/games/chandrayaan', 'rover', 999);
const t = (k: string, v?: Record<string, string | number>) => `${k}${v ? JSON.stringify(v) : ''}`;

describe('Chandrayaan Rover Run sharing', () => {
  it('beat links and group boards open the same drive', () => {
    expect(SHARE.beatLink(2_222, 2401.2, 'https://x.in')).toBe('https://x.in/games/chandrayaan?level=2222&beat=2401');
    const g = SHARE.addEntry({ ref: { kind: 'daily', key: '2027-01-06' }, entries: [] }, { name: 'Lakshmi', score: 2400, x: 64.04 });
    expect(SHARE.readGroup(SHARE.groupCode(g))).toEqual({ ref: { kind: 'daily', key: '2027-01-06' }, entries: [{ name: 'Lakshmi', score: 2400, x: 64 }] });
  });
  it('a long drive clip starts partway through and still ends where the drive ends', () => {
    const l = getDrive(3_456), { inputs, state } = carefulInputs(l);
    const by = new Map<number, string[]>(); for (const i of inputs) { const a = by.get(i.f) ?? []; a.push(i.c); by.set(i.f, a); }
    const s = initState(l);
    while (!s.done && s.f < state.f - 600) step(l, s, by.get(s.f) ?? []);
    const c = structuredClone(s);
    while (!c.done) step(l, c, by.get(c.f) ?? []);
    expect([c.f, result(l, c).score]).toEqual([state.f, result(l, replay(l, inputs)).score]);
  });
  it('the result says how many samples came home', () => {
    const l = getDrive(10);
    const r = result(l, carefulInputs(l).state);
    const a = toArcade(t, l, r);
    expect(a.won).toBe(true);
    expect(a.lines[0]).toBe(`samplesLine{"n":${r.samples}}`);
  });
});
