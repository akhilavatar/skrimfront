/**
 * Improvements round 2 (IDN-I12): your profile numbers from last time,
 * kept on this device so Identity opens with them at once (marked
 * "updating…") instead of dashes, then swaps in the fresh numbers.
 * Kept per account, so a shared phone never shows another person's numbers.
 */
export interface CachedProfileNumbers {
  pulse: number;
  blaze: number;
  views: number;
  vibe: number;
  hasRating: boolean;
  followers: number;
  following: number;
  savedAt: number;
}

const PREFIX = 'skrimchat_profile_numbers_';
/** Older than this, the copy isn't shown. */
export const PROFILE_CACHE_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

type Store = { getItem(k: string): string | null; setItem(k: string, v: string): void };

export function readProfileNumbers(store: Store | null, userId: string | undefined | null, now = Date.now()): CachedProfileNumbers | null {
  if (!store || !userId) return null;
  try {
    const raw = store.getItem(PREFIX + userId);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<CachedProfileNumbers>;
    const nums = ['pulse', 'blaze', 'views', 'vibe', 'followers', 'following', 'savedAt'] as const;
    if (nums.some((k) => typeof v[k] !== 'number' || !Number.isFinite(v[k] as number))) return null;
    if (now - (v.savedAt as number) > PROFILE_CACHE_MAX_AGE_MS) return null;
    return { ...(v as CachedProfileNumbers), hasRating: !!v.hasRating };
  } catch {
    return null;
  }
}

export function writeProfileNumbers(store: Store | null, userId: string | undefined | null, data: Omit<CachedProfileNumbers, 'savedAt'>, now = Date.now()): void {
  if (!store || !userId) return;
  try { store.setItem(PREFIX + userId, JSON.stringify({ ...data, savedAt: now })); } catch { /* full or blocked */ }
}
