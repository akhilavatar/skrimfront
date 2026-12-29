import { describe, expect, it } from 'vitest';
import { addAnswers, allTricks, GOLD_AFTER, RANK_AT, RANKS, rankFor, THINGS, trickOfDay } from './album';
import { pattern, PATTERNS } from './content';
import { T } from './i18n';
import type { Given, RoundDef } from './sim';

const trick = PATTERNS.find((p) => p.verdict === 'scam')!;
const safe = PATTERNS.find((p) => p.verdict === 'safe')!;
const round: RoundDef = { id: 1, world: 1, seed: 1, items: [], time: 30, kind: 'normal', check: false };
const g = (pid: string, answer: 'scam' | 'safe'): Given => ({ item: { pid, vars: {} }, answer, seconds: 1 });

describe('UPI Scam Buster round 9: album, rank, things', () => {
  it('makes a card on the first catch and a gold card after 10 in a row', () => {
    let res = addAnswers({}, round, [g(trick.id, 'scam'), g(safe.id, 'safe')]);
    expect(res.newCards).toEqual([trick.id]);
    expect(res.album[safe.id]).toBeUndefined();
    expect(res.caught).toBe(1);
    // a mistake starts the run again
    res = addAnswers(res.album, round, [g(trick.id, 'safe')]);
    expect(res.album[trick.id].run).toBe(0);
    for (let i = 0; i < GOLD_AFTER - 1; i++) res = addAnswers(res.album, round, [g(trick.id, 'scam')]);
    expect(res.album[trick.id].gold).toBe(false);
    res = addAnswers(res.album, round, [g(trick.id, 'scam')]);
    expect(res.newGold).toEqual([trick.id]);
    expect(res.album[trick.id].caught).toBe(1 + GOLD_AFTER);
  });

  it('ranks go from Rookie to Cyber Guardian, and each has words', () => {
    expect(rankFor(0).key).toBe('rank_rookie');
    expect(rankFor(RANK_AT[1]).key).toBe('rank_alert');
    expect(rankFor(99999).key).toBe('rank_guardian');
    expect(rankFor(99999).toNext).toBeNull();
    expect(rankFor(10).toNext).toBe(RANK_AT[1] - 10);
    for (const r of RANKS) expect(T[r]).toBeTruthy();
  });

  it('things cost play points and all have words; the album holds only tricks', () => {
    for (const th of THINGS) { expect(th.cost).toBeGreaterThan(0); expect(T[th.id]).toBeTruthy(); expect(!!th.color !== !!th.prop).toBe(true); }
    const all = allTricks();
    expect(all.length).toBeGreaterThan(50);
    expect(all.every(({ p }) => pattern(p.id).verdict !== 'safe')).toBe(true);
  });

  it('gives everyone the same trick of the day, from the opened worlds', () => {
    expect(trickOfDay('2027-01-05', 2).id).toBe(trickOfDay('2027-01-05', 2).id);
    const days = new Set(Array.from({ length: 10 }, (_, i) => trickOfDay(`2027-01-${10 + i}`, 10).id));
    expect(days.size).toBeGreaterThan(3);
    expect(trickOfDay('2027-01-05', 1).verdict).not.toBe('safe');
  });
});
