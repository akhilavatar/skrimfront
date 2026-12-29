import { describe, expect, it } from 'vitest';
import { chatStars, checkChoices, clueRound, clueWords, CLUE_ROUND, gangChat, GANGS, rapidItem, rapidRight, rapidSeconds, rapidSeed, replyTopic } from './modes';
import { pattern, render, worldCons } from './content';
import { T } from './i18n';

describe('UPI Scam Buster round 8: more ways to play', () => {
  it('rapid fire gives everyone the same messages on a day, and different ones the next day', () => {
    const a = rapidSeed('2027-01-05'), b = rapidSeed('2027-01-06');
    const day = (s: number) => Array.from({ length: 30 }, (_, n) => rapidItem(s, n, 3).pid);
    expect(day(a)).toEqual(day(a));
    expect(day(a)).not.toEqual(day(b));
    // nothing repeats inside a short run
    expect(new Set(day(a).slice(0, 20)).size).toBe(20);
    expect(rapidSeconds(0)).toBeGreaterThan(rapidSeconds(60));
    expect(rapidSeconds(500)).toBe(4);
    const it0 = rapidItem(a, 0, 3);
    expect(rapidRight(it0, pattern(it0.pid).verdict === 'safe' ? 'safe' : 'scam')).toBe(true);
  });

  it('find the clue only uses scams with a word to find', () => {
    for (const open of [1, 5, 10]) {
      const items = clueRound(42, open);
      expect(items.length).toBe(CLUE_ROUND);
      for (const it of items) {
        const r = render(it);
        expect(r.verdict).not.toBe('safe');
        expect(clueWords(r.body, r.clues).length).toBeGreaterThan(0);
      }
    }
  });

  it('every way to check has one safe answer and two that reach the scammer', () => {
    for (const kind of ['sms', 'chat', 'collect', 'qr', 'call', 'kyc', 'job', 'prize', 'courier', 'family'] as const) {
      const c = checkChoices(kind, 7);
      expect(c.length).toBe(3);
      expect(c.filter((x) => x.right).length).toBe(1);
      for (const x of c) expect(T[x.way]).toBeTruthy();
    }
  });

  it('every world has a gang chat whose replies all have words', () => {
    expect(GANGS.length).toBe(10);
    for (let w = 1; w <= 10; w++) {
      expect(worldCons(w).length).toBeGreaterThan(0);
      const steps = gangChat(w, 3);
      expect(steps.length).toBeGreaterThan(1);
      for (const s of steps) {
        expect(s.replies.filter((r) => r.good === true).length).toBe(1);
        for (const r of s.replies) expect(T[r.key]).toBeTruthy();
      }
      expect(T[`gang_${w}`]).toBeTruthy();
    }
    expect(replyTopic(['otp'])).toBe('otp');
    expect(replyTopic([])).toBe('any');
    expect(chatStars([true, true])).toBe(3);
    expect(chatStars([true, null])).toBe(2);
    expect(chatStars([false, true])).toBe(1);
    expect(chatStars([false, false])).toBe(0);
  });
});
