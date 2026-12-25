import { describe, expect, it } from 'vitest';
import { makeShare } from '../arcade/share';
import { getShift } from './levels';
import { carefulInputs, replay, result, initState, step } from './sim';
import { toArcade } from './results';

const SHARE = makeShare('/games/autowala', 'auto', 999);
const t = (k: string, v?: Record<string, string | number>) => `${k}${v ? JSON.stringify(v) : ''}`;

describe('Auto Wala sharing', () => {
  it('beat links and group boards open the same shift', () => {
    expect(SHARE.beatLink(2_222, 2401.2, 'https://x.in')).toBe('https://x.in/games/autowala?level=2222&beat=2401');
    const g = SHARE.addEntry({ ref: { kind: 'daily', key: '2027-01-06' }, entries: [] }, { name: 'Lakshmi', score: 2400, x: 120.04 });
    expect(SHARE.readGroup(SHARE.groupCode(g))).toEqual({ ref: { kind: 'daily', key: '2027-01-06' }, entries: [{ name: 'Lakshmi', score: 2400, x: 120 }] });
  });
  it('the clip starts at the last trip: playing on from there ends where the whole shift ends', () => {
    const l = getShift(3_456), { inputs, state } = carefulInputs(l);
    const by = new Map<number, string[]>(); for (const i of inputs) { const a = by.get(i.f) ?? []; a.push(i.c); by.set(i.f, a); }
    const s = initState(l), last = l.trips.length - 1;
    while (!s.done && !(s.trip === last && s.road)) step(l, s, by.get(s.f) ?? []);
    const c = structuredClone(s);
    while (!c.done) step(l, c, by.get(c.f) ?? []);
    expect([c.f, result(l, c).score]).toEqual([state.f, result(l, replay(l, inputs)).score]);
  });
  it('the result counts fair trips, passengers on time and the meter', () => {
    const l = getShift(10);
    const a = toArcade(t, l, result(l, carefulInputs(l).state));
    expect(a.won).toBe(true);
    expect(a.lines[0]).toBe('tripsLine{"a":3,"b":3}');
  });
});
