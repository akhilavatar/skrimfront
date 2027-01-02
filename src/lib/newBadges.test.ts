import { describe, expect, it } from 'vitest';
import { badgeForPath, isBadgeInWindow, mergeSeen, shouldShowNew, type NewBadge } from './newBadges';

const badges: NewBadge[] = [
  { id: 'orbit', path: '/orbit', since: '2027-01-02' },
  { id: 'jyotish', path: '/jyotish', since: '2027-01-10' },
];

describe('NEW badges', () => {
  it('finds the section for a page and the pages under it', () => {
    expect(badgeForPath('/orbit', badges)?.id).toBe('orbit');
    expect(badgeForPath('/jyotish/ask/', badges)?.id).toBe('jyotish');
    expect(badgeForPath('/orbitals', badges)).toBeNull();
    expect(badgeForPath('/', badges)).toBeNull();
  });

  it('shows NEW from launch day for 30 days', () => {
    const b = badges[0];
    expect(isBadgeInWindow(b, new Date(2027, 0, 1, 23, 0))).toBe(false);
    expect(isBadgeInWindow(b, new Date(2027, 0, 2, 0, 0))).toBe(true);
    expect(isBadgeInWindow(b, new Date(2027, 0, 31, 23, 59))).toBe(true);
    expect(isBadgeInWindow(b, new Date(2027, 1, 1, 0, 0))).toBe(false);
  });

  it('hides NEW once seen, and for unknown sections', () => {
    const now = new Date(2027, 0, 12);
    expect(shouldShowNew('orbit', [], now, badges)).toBe(true);
    expect(shouldShowNew('orbit', ['orbit'], now, badges)).toBe(false);
    expect(shouldShowNew('vibes', [], now, badges)).toBe(false);
  });

  it('merges this device and the account without repeats or old ids', () => {
    expect(mergeSeen(['orbit', 'gone'], ['jyotish', 'orbit'], badges)).toEqual(['orbit', 'jyotish']);
    expect(mergeSeen(undefined, undefined, badges)).toEqual([]);
  });
});
