// Connect & Veil round 7: streak badges. A badge is earned when a 1:1 chat's
// streak reaches 7, 30, 100 or 365 days, and it stays even after the streak
// ends, because it comes from the chat's best-ever streak (the server's
// bestStreakDays), which never goes down. Shown only inside the chat (header
// chip and the streak sheet), never on a public profile.

export interface StreakBadge { days: number; name: string; emoji: string }

export const STREAK_BADGES: StreakBadge[] = [
  { days: 7, name: 'One week', emoji: '🔥' },
  { days: 30, name: 'One month', emoji: '🌙' },
  { days: 100, name: '100 days', emoji: '💯' },
  { days: 365, name: 'One year', emoji: '👑' },
];

/** Badges earned with a best-ever streak of `bestDays`, smallest first. */
export function earnedStreakBadges(bestDays: number | null | undefined): StreakBadge[] {
  const best = Math.max(0, Math.floor(bestDays || 0));
  return STREAK_BADGES.filter((b) => best >= b.days);
}

/** The top badge earned, or null. */
export function topStreakBadge(bestDays: number | null | undefined): StreakBadge | null {
  const earned = earnedStreakBadges(bestDays);
  return earned.length ? earned[earned.length - 1] : null;
}

/** The next badge to earn and how many more days the current streak needs, or null when all are earned. */
export function nextStreakBadge(bestDays: number | null | undefined, currentDays: number | null | undefined): { badge: StreakBadge; daysLeft: number } | null {
  const best = Math.max(0, Math.floor(bestDays || 0));
  const badge = STREAK_BADGES.find((b) => best < b.days);
  if (!badge) return null;
  return { badge, daysLeft: badge.days - Math.max(0, Math.floor(currentDays || 0)) };
}

/** The badge a streak of exactly `days` just earned (for the celebration), or null. */
export function badgeForMilestone(days: number): StreakBadge | null {
  return STREAK_BADGES.find((b) => b.days === days) ?? null;
}
