import { describe, expect, it } from 'vitest';
import { getOver } from './levels';
import { humanWinRate } from './checker';
import { leagueOver, wantRate, RATE_SLACK, LEAGUE_RATE } from './maker';
import { addToTasks, dayBefore, leagueOpen, leagueOpensAt, nextStreak, rankOf, streakNow, tasksFor, TASKS } from './habit';
import { GIFT_ITEMS, opened } from './gear';
import { groupCode, groupOver, readGroup } from './share';
import { T } from './i18n';

describe('Gully Cricket improvements, round 6', () => {
  it('one smooth curve: a real player wins about as often as wanted, with no walls', () => {
    let prev: number | null = null, worstJump = 0;
    for (let id = 5; id <= 10000; id += 499) {
      const o = getOver(id);
      const rate = humanWinRate(o);
      expect(rate, `over ${id}`).toBeGreaterThanOrEqual(wantRate(id, o.kind) - RATE_SLACK - 0.02);
      if (prev !== null) worstJump = Math.max(worstJump, prev - rate);
      prev = rate;
    }
    // the old walls (over 10, 1,010, 5,000) went from winnable to never won
    for (const id of [10, 1010, 5000]) expect(humanWinRate(getOver(id)), `over ${id}`).toBeGreaterThan(0.2);
    expect(worstJump).toBeLessThan(0.45);
  });
  it('the wanted rate falls steadily from the start to the end', () => {
    expect(wantRate(1, 'normal')).toBeGreaterThan(0.85);
    expect(wantRate(10000, 'normal')).toBeLessThan(0.4);
    for (let id = 1; id < 10000; id += 250) expect(wantRate(id + 250, 'normal')).toBeLessThan(wantRate(id, 'normal'));
    expect(wantRate(500, 'boss')).toBeLessThan(wantRate(500, 'challenge'));
  });
  it('the streak grows day by day and starts again after a missed day', () => {
    let s = { last: '', days: 0, best: 0 };
    s = nextStreak(s, '2027-01-01'); expect(s.days).toBe(1);
    s = nextStreak(s, '2027-01-01'); expect(s.days).toBe(1);
    s = nextStreak(s, '2027-01-02'); expect(s.days).toBe(2);
    expect(streakNow(s, '2027-01-03')).toBe(2);
    expect(streakNow(s, '2027-01-04')).toBe(0);
    s = nextStreak(s, '2027-01-05'); expect(s.days).toBe(1); expect(s.best).toBe(2);
    expect(dayBefore('2027-03-01')).toBe('2027-02-28');
  });
  it('streak gifts are looks only: the streak bat plays like the plank', () => {
    expect(GIFT_ITEMS.map((g) => g.day)).toEqual([3, 7, 30]);
    const bat = GIFT_ITEMS.find((g) => g.item.kind === 'bat')!.item.item as { feel: { window: number; power: number } };
    expect(bat.feel).toEqual({ window: 0, power: 1 });
    expect(opened(0, ['k30']).bats.some((b) => b.id === 'k30')).toBe(true);
    expect(opened(0, []).bats.some((b) => b.id === 'k30')).toBe(false);
  });
  it('three different tasks a day, the same for everyone, and they count up', () => {
    const a = tasksFor('2027-01-09'), b = tasksFor('2027-01-09');
    expect(a.map((x) => x.id)).toEqual(b.map((x) => x.id));
    expect(new Set(a.map((x) => x.id)).size).toBe(3);
    let p = { day: '2027-01-09', got: {} as Record<string, number> };
    p = addToTasks(p, { ball: { runs: 6, six: true, four: false, perfect: true, aimed: true, stepped: false, nets: false } });
    p = addToTasks(p, { over: { won: true, wickets: 0, spare: 2, daily: true } });
    for (const [k, v] of Object.entries({ sixes: 1, perfect: 1, aimed: 1, wins: 1, clean: 1, spare: 1, daily: 1 })) expect(p.got[k], k).toBe(v);
    p = addToTasks(p, { over: { won: false, wickets: 2, spare: 0, daily: false } });
    expect(p.got.wins).toBe(1);
  });
  it('ranks go Gully, Mohalla, City, Champion', () => {
    expect(rankOf(0)).toEqual({ id: 'gully', next: { id: 'mohalla', left: 100 } });
    expect(rankOf(150).id).toBe('mohalla');
    expect(rankOf(1200).id).toBe('city');
    expect(rankOf(9000)).toEqual({ id: 'champion', next: null });
  });
  it('the league opens on Saturday and Sunday from 6 AM India time', () => {
    // Saturday 2027-01-09, 07:00 India = 01:30 UTC
    expect(leagueOpen(new Date('2027-01-09T01:30:00Z'))).toBe(true);
    // Saturday 05:00 India is still Friday's game day
    expect(leagueOpen(new Date('2027-01-08T23:30:00Z'))).toBe(false);
    expect(leagueOpen(new Date('2027-01-10T15:00:00Z'))).toBe(true);
    expect(leagueOpen(new Date('2027-01-11T03:00:00Z'))).toBe(false);
    // from a Wednesday, it opens on Saturday at 6 AM India (00:30 UTC)
    expect(leagueOpensAt(new Date('2027-01-06T10:00:00Z')).toISOString()).toBe('2027-01-09T00:30:00.000Z');
  });
  it('the league over is the same for everyone, winnable, and works in a group link', () => {
    const a = leagueOver('2027-01-04'), b = leagueOver('2027-01-04');
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const r = humanWinRate(a);
    expect(r).toBeGreaterThan(LEAGUE_RATE[0] - 0.15);
    const g = readGroup(groupCode({ ref: { kind: 'league', key: '2027-01-04' }, target: a.target, entries: [] }));
    expect(g?.ref).toEqual({ kind: 'league', key: '2027-01-04' });
    expect(JSON.stringify(groupOver(g!.ref))).toBe(JSON.stringify(a));
  });
  it('every new line is there in all five languages', () => {
    const keys = ['rankTitle', 'rankNext', 'rankTop', 'streakTitle', 'streakDays', 'streakGifts', 'streakNextGift', 'streakGift', 'giftLocked', 'bat_k30', 'cap_k7', 'tasksTitle', 'tasksAllDone', 'taskDone',
      'league', 'leagueOpenNow', 'leagueOpens', 'leagueClosed', 'boards', 'scope_friends', 'scope_city', 'scope_all', 'boardEmpty', 'boardFriendsEmpty', 'boardCityEmpty', 'boardError', 'you', 'player', 'youAreHere', 'allOvers', 'hideAllOvers',
      ...TASKS.map((x) => `task_${x.id}`), ...['gully', 'mohalla', 'city', 'champion'].map((r) => `rank_${r}`)];
    for (const k of keys) { expect(T[k], k).toBeTruthy(); expect(T[k].length, k).toBe(5); }
  });
});
