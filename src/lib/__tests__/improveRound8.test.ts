import { describe, expect, it } from 'vitest';
import {
  toggleInList, setMoodChoice, forYouOptions, sortByLikedMoods, usageLast7Days, ringFraction, formatMinutes,
  isBedtimeNow, setupChecklist, shouldShowSetupStrip, festivalHint, festivalHintText, accentColor, frameBackground,
  textTile, introParts, viewsSummary, peopleSuggestions, matchesPersonQuery,
} from '../settings/round8';

describe('Improvements round 8 helpers', () => {
  it('feed preferences: like and see less are opposites', () => {
    expect(toggleInList(['te'], 'hi')).toEqual(['te', 'hi']);
    expect(toggleInList(['te', 'hi'], 'te')).toEqual(['hi']);
    const a = setMoodChoice({ feedLessMoods: ['funny'] }, 'funny', 'more');
    expect(a).toEqual({ feedMoreMoods: ['funny'], feedLessMoods: [] });
    expect(setMoodChoice(a, 'funny', 'none')).toEqual({ feedMoreMoods: [], feedLessMoods: [] });
    expect(forYouOptions({ feedFollowingOnly: true, feedLessMoods: ['Deep'] })).toEqual({ followingOnly: true, lessMoods: ['deep'], moreMoods: [] });
  });

  it('liked moods come first and the rest keep their order', () => {
    const items = [{ id: 1, mood: 'deep' }, { id: 2, mood: 'funny' }, { id: 3, mood: 'chill' }, { id: 4, mood: 'Funny' }];
    expect(sortByLikedMoods(items, ['funny']).map((x) => x.id)).toEqual([2, 4, 1, 3]);
    expect(sortByLikedMoods(items, [])).toBe(items);
  });

  it('wellbeing: 7 days of minutes, the ring and bedtime across midnight', () => {
    const now = new Date(2026, 11, 17, 12, 0);
    const days = usageLast7Days(now, { '2026-12-17': 30 * 60_000, '2026-12-11': 90 * 60_000, '2026-12-01': 5 });
    expect(days).toHaveLength(7);
    expect(days[6].minutes).toBe(30);
    expect(days[0].minutes).toBe(90);
    expect(ringFraction(30, 60)).toBe(0.5);
    expect(ringFraction(90, 60)).toBe(1);
    expect(ringFraction(30, null)).toBe(0);
    expect(formatMinutes(95)).toBe('1 h 35 min');
    const bt = { enabled: true, start: '23:00', end: '07:00' };
    expect(isBedtimeNow(bt, new Date(2026, 11, 17, 23, 30))).toBe(true);
    expect(isBedtimeNow(bt, new Date(2026, 11, 17, 6, 59))).toBe(true);
    expect(isBedtimeNow(bt, new Date(2026, 11, 17, 7, 0))).toBe(false);
    expect(isBedtimeNow({ ...bt, enabled: false }, new Date(2026, 11, 17, 23, 30))).toBe(false);
  });

  it('setup strip shows for new accounts with something left', () => {
    const items = setupChecklist({ privacyChosen: true, hasCity: false, hasBackupCodes: false });
    expect(items.filter((i) => !i.done).map((i) => i.label)).toEqual(['Add city', 'Save backup codes']);
    const now = new Date('2026-12-17T00:00:00Z');
    expect(shouldShowSetupStrip(items, false, '2026-12-10T00:00:00Z', now)).toBe(true);
    expect(shouldShowSetupStrip(items, true, '2026-12-10T00:00:00Z', now)).toBe(false);
    expect(shouldShowSetupStrip(items, false, '2026-10-01T00:00:00Z', now)).toBe(false);
    expect(shouldShowSetupStrip(setupChecklist({ privacyChosen: true, hasCity: true, hasBackupCodes: true }), false, null, now)).toBe(false);
  });

  it('festival hint: up to 7 days before, once per festival', () => {
    const now = new Date('2027-10-26T06:00:00Z'); // Diwali 2027 is Oct 29
    const h = festivalHint([], now);
    expect(h?.festivalId).toBe('diwali');
    expect(h && festivalHintText(h)).toBe('Diwali is in 3 days. Try the Diwali banner?');
    expect(festivalHint(['diwali-2027'], now)).toBeNull();
    expect(festivalHint([], new Date('2027-10-01T06:00:00Z'))).toBeNull();
  });

  it('accent colours and frames map to real colours', () => {
    expect(accentColor('gold')).toBe('#FFC83D');
    expect(accentColor('nope')).toBeNull();
    expect(frameBackground('diya')).toContain('gradient');
  });

  it('text-only tiles get a mood colour, type and reaction count', () => {
    const t = textTile({ mood: 'funny', poll: { options: [] }, reactionCounts: { fire: 2, laugh: 3 }, caption: 'Which is better?' });
    expect(t.kind).toBe('poll');
    expect(t.reactions).toBe(5);
    expect(t.background).toContain('#FFC83D');
    expect(textTile({ unlockAt: '2027-01-01', caption: 'x'.repeat(200) }).kind).toBe('capsule');
    expect(textTile({ caption: 'x'.repeat(200) }).snippet.length).toBe(88);
  });

  it('visitor intro and views summary', () => {
    expect(introParts({ joinedAt: '2026-12-02T00:00:00Z', city: 'Warangal', languages: ['Telugu', 'English'], worldsInCommon: 2 }))
      .toEqual(['Joined Dec 2026', 'Warangal', 'Telugu, English', '2 Worlds in common']);
    expect(introParts({ joinedAt: null, city: null, languages: [], worldsInCommon: 0 })).toEqual([]);
    const s = viewsSummary([{ day: 'a', views: 0 }, { day: 'b', views: 4 }, { day: 'c', views: 6 }]);
    expect(s).toMatchObject({ today: 6, yesterday: 4, max: 6, total: 10, change: '50% more than yesterday' });
    expect(viewsSummary([{ day: 'a', views: 2 }, { day: 'b', views: 1 }]).change).toBe('50% fewer than yesterday');
  });

  it('people suggestions skip you and anyone already on the list', () => {
    const p = (id: string) => ({ userId: id, username: id, displayName: null, avatarUrl: null });
    const out = peopleSuggestions([p('a'), p('me'), p('b')], [p('b'), p('c')], new Set(['a']), 'me');
    expect(out.map((x) => `${x.userId}:${x.why}`)).toEqual(['b:You chat', 'c:You follow each other']);
    expect(matchesPersonQuery({ username: 'ravi_k', displayName: 'Ravi' }, '@rav')).toBe(true);
    expect(matchesPersonQuery({ username: 'ravi_k', displayName: 'Ravi' }, 'zz')).toBe(false);
  });
});
