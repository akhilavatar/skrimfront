import { describe, expect, it } from 'vitest';
import { msgWindow, readSeconds, roundTime, words, EASY_TIME, MSG_MAX, MSG_MIN } from './pace';
import { maxScore, MAX_ITEMS, pointsAt, scoreFor, streakAt, STREAK_BONUS, type Given, type RoundDef } from './sim';
import { pattern, PATTERNS } from './content';

const safe = PATTERNS.find((p) => p.verdict === 'safe')!.id;
const scam = PATTERNS.find((p) => p.verdict === 'scam')!.id;
const mk = (n: number, extra: Partial<RoundDef> = {}): RoundDef => ({
  id: 500, world: 3, seed: 1, items: Array.from({ length: n }, (_, i) => ({ pid: i % 2 ? safe : scam, vars: {} })), time: 30, kind: 'normal', check: false, ...extra,
});
const rightAll = (r: RoundDef, sec = 0): Given[] => r.items.map((item) => ({ item, answer: pattern(item.pid).verdict === 'safe' ? 'safe' : 'scam', seconds: sec }));

describe('UPI Scam Buster round 7: time by length, streaks', () => {
  it('gives long messages more seconds, within limits, in any language', () => {
    expect(words('Your parcel is on the way')).toBe(6);
    expect(words('आपका पार्सल रास्ते में है')).toBe(5);
    expect(readSeconds('ok')).toBe(MSG_MIN);
    expect(readSeconds('word '.repeat(200))).toBe(MSG_MAX);
    expect(readSeconds('word '.repeat(30))).toBeGreaterThan(readSeconds('word '.repeat(10)));
    expect(msgWindow('word '.repeat(30), 2)).toBeGreaterThan(msgWindow('word '.repeat(30)));
  });

  it('never cuts a round short, gives new players 45 seconds and Parents mode twice the time', () => {
    const r = mk(6);
    const short = Array(6).fill('ok');
    expect(roundTime(r, short)).toBe(30);
    expect(roundTime(r, Array(6).fill('word '.repeat(30)))).toBeGreaterThan(30);
    expect(roundTime({ ...r, id: 3, world: 1 }, short)).toBe(EASY_TIME);
    expect(roundTime({ ...r, id: 3, world: 1 }, short, 1, true)).toBe(30);
    expect(roundTime(r, short, 2)).toBe(60);
  });

  it('adds a streak bonus from the third right answer in a row', () => {
    const r = mk(5);
    const g = rightAll(r, 100);
    expect([0, 1, 2, 3, 4].map((i) => streakAt(r, g, i))).toEqual([1, 2, 3, 4, 5]);
    expect(pointsAt(r, g, 1)).toBe(100);
    expect(pointsAt(r, g, 2)).toBe(100 + STREAK_BONUS);
    g[2] = { ...g[2], answer: g[2].answer === 'scam' ? 'safe' : 'scam' };
    expect(streakAt(r, g, 3)).toBe(1);
    expect(pointsAt(r, g, 4)).toBe(100);
  });

  it('keeps the best possible score at 2,000 or less, and reachable', () => {
    const r = mk(MAX_ITEMS);
    expect(maxScore(r)).toBeLessThanOrEqual(2000);
    expect(scoreFor(r, rightAll(r, 0))).toBe(maxScore(r));
  });
});
