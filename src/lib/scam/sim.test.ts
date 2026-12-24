import { describe, expect, it } from 'vitest';
import { answerPoints, isRight, maxScore, MAX_ITEMS, rightAnswer, scoreFor, starsFor, type Given, type RoundDef } from './sim';
import { HAND_MADE, getRound, levelsAvailable } from './levels';
import { pattern } from './content';

const all = (r: RoundDef, ok: boolean): Given[] => r.items.map((item) => ({ item, answer: ok ? (rightAnswer(r, item) as 'scam' | 'safe' | 'check') : 'safe' === rightAnswer(r, item) ? 'scam' : 'safe', seconds: 2 }));

describe('UPI Scam Buster rules', () => {
  it('a right answer is worth 100 plus up to 50 for speed; a wrong one nothing', () => {
    expect(answerPoints(true, 0)).toBe(150);
    expect(answerPoints(true, 3)).toBe(125);
    expect(answerPoints(true, 10)).toBe(100);
    expect(answerPoints(false, 0)).toBe(0);
  });

  it('every answer right gives 3 stars and the perfect bonus; all wrong gives none', () => {
    const r = getRound(1);
    expect(starsFor(r, all(r, true))).toBe(3);
    expect(scoreFor(r, all(r, true))).toBeGreaterThan(r.items.length * 100);
    expect(starsFor(r, all(r, false))).toBe(0);
    expect(scoreFor(r, all(r, false))).toBe(0);
  });

  it('a "check first" item counts as a scam when the Check button is not offered', () => {
    const r: RoundDef = { id: 99, world: 1, seed: 1, items: [{ pid: 'c_friend_money', vars: {} }], time: 30, kind: 'normal', check: false };
    expect(rightAnswer(r, r.items[0])).toBe('scam');
    expect(isRight({ ...r, check: true }, r.items[0], 'check')).toBe(true);
  });

  it('the hand-made rounds teach both answers and stay under the score ceiling', () => {
    expect(levelsAvailable()).toBeGreaterThanOrEqual(HAND_MADE.length);
    for (const r of HAND_MADE) {
      const kinds = new Set(r.items.map((i) => pattern(i.pid).verdict));
      expect(kinds.has('scam')).toBe(true);
      expect(kinds.has('safe')).toBe(true);
      expect(r.items.length).toBeLessThanOrEqual(MAX_ITEMS);
      expect(maxScore(r)).toBeLessThanOrEqual(2000);
    }
  });
});
