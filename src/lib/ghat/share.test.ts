import { describe, expect, it } from 'vitest';
import { makeShare } from '../arcade/share';
import { getRide } from './levels';
import { carefulInputs, replay, result } from '../road/sim';
import { toArcade } from './results';

// the same sharing Ghat Road Rider's spec makes
const SHARE = makeShare('/games/ghatroad', 'ride', 999);
const t = (k: string, v?: Record<string, string | number>) => `${k}${v ? JSON.stringify(v) : ''}`;

describe('Ghat Road Rider sharing', () => {
  it('beat links and group boards open the same ride', () => {
    expect(SHARE.beatLink(1234, 2210.4, 'https://x.in')).toBe('https://x.in/games/ghatroad?level=1234&beat=2210');
    const g = SHARE.addEntry({ ref: { kind: 'weekly', key: '2027-01-11' }, entries: [] }, { name: 'Ravi', score: 2300, x: 61.27 });
    expect(SHARE.readGroup(SHARE.groupCode(g))).toEqual({ ref: { kind: 'weekly', key: '2027-01-11' }, entries: [{ name: 'Ravi', score: 2300, x: 61.3 }] });
  });
  it('a ride replays to the same result the player saw (the clip plays it again)', () => {
    const l = getRide(5_432);
    const { inputs, state } = carefulInputs(l);
    expect(result(l, replay(l, inputs)).score).toBe(result(l, state).score);
  });
  it('the result gives the time and keeping left; a stop says what happened', () => {
    const l = getRide(3);
    const won = toArcade(t, l, result(l, carefulInputs(l).state));
    expect([won.won, won.headline, won.stars]).toEqual([true, 'perfect', 3]);
    const stop = toArcade(t, l, { won: false, outcome: 'oncoming', stars: 0, score: 0, secs: 9, left: 50, blind: 1, jolts: 0, slides: 0, goal: false });
    expect([stop.headline, stop.tip]).toEqual(['oncoming', 'oncomingTip']);
  });
});
