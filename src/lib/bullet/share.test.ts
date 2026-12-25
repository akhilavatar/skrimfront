import { describe, expect, it } from 'vitest';
import { makeShare } from '../arcade/share';

// the same sharing Bullet Train Sprint's spec makes
const SHARE = makeShare('/games/bullettrain', 'bullet', 10);
import { getLine } from './levels';
import { carefulInputs, replay, result } from './sim';
import { toArcade } from './results';

const t = (k: string, v?: Record<string, string | number>) => `${k}${v ? JSON.stringify(v) : ''}`;

describe('Bullet Train Sprint sharing', () => {
  it('beat links and group boards open the same station', () => {
    expect(SHARE.beatLink(42, 980.6, 'https://x.in')).toBe('https://x.in/games/bullettrain?level=42&beat=981');
    const g = SHARE.addEntry({ ref: { kind: 'daily', key: '2027-01-04' }, entries: [] }, { name: 'Meena', score: 990, x: 0.37 });
    expect(SHARE.readGroup(SHARE.groupCode(g))).toEqual({ ref: { kind: 'daily', key: '2027-01-04' }, entries: [{ name: 'Meena', score: 990, x: 0.4 }] });
  });
  it('a run replays to the same result the player saw (the clip plays it again)', () => {
    const l = getLine(321);
    const { inputs, state } = carefulInputs(l);
    expect(result(l, replay(l, inputs)).score).toBe(result(l, state).score);
  });
  it('the result says how close the stop was, and a fail says what happened', () => {
    const l = getLine(1);
    const won = toArcade(t, l, result(l, carefulInputs(l).state));
    expect(won.won).toBe(true);
    expect(won.headline).toBe('perfect');
    const over = toArcade(t, l, { won: false, outcome: 'red', stars: 0, score: 0, secs: 9, worst: 0, avg: 0, spills: 0, goal: false });
    expect(over.headline).toBe('redFail');
    expect(over.x).toBe(10);
  });
});
