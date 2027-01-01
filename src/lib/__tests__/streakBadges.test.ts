import { describe, it, expect } from 'vitest';
import { earnedStreakBadges, topStreakBadge, nextStreakBadge, badgeForMilestone } from '../chat/streakBadges';

describe('streak badges (Connect & Veil round 7)', () => {
  it('earns badges from the best-ever streak', () => {
    expect(earnedStreakBadges(0)).toEqual([]);
    expect(earnedStreakBadges(6).length).toBe(0);
    expect(earnedStreakBadges(7).map((b) => b.days)).toEqual([7]);
    expect(earnedStreakBadges(120).map((b) => b.days)).toEqual([7, 30, 100]);
    expect(topStreakBadge(400)?.days).toBe(365);
  });
  it('keeps badges after a streak ends and counts days to the next one from the current streak', () => {
    expect(nextStreakBadge(40, 2)).toEqual({ badge: expect.objectContaining({ days: 100 }), daysLeft: 98 });
    expect(nextStreakBadge(365, 10)).toBeNull();
  });
  it('knows which milestone is a badge', () => {
    expect(badgeForMilestone(30)?.name).toBe('One month');
    expect(badgeForMilestone(14)).toBeNull();
  });
});
