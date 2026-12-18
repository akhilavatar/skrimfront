/**
 * Improvements round 3 (DIS-I03): Trending and Rising are never empty. When
 * fewer than `min` Vibes have real reactions or comments, the row is topped
 * up with the newest Vibes, each marked `_fresh` so the card says "Fresh"
 * instead of a rank, and the heading says "Fresh today".
 */
export function engagementOf(v: any): number {
  const reactions = Object.values(v?.reactions || {}).reduce<number>((n, x) => n + (Number(x) || 0), 0);
  return reactions + (Number(v?.comments) || 0);
}

export function fillWithFresh(ranked: any[], newest: any[], opts: { min?: number; max?: number } = {}): { items: any[]; allFresh: boolean } {
  const min = opts.min ?? 3;
  const max = opts.max ?? 20;
  const real = ranked.filter(v => engagementOf(v) > 0).slice(0, max);
  if (real.length >= min) return { items: real, allFresh: false };
  const seen = new Set(real.map(v => v.id));
  const fresh = [...newest]
    .filter(v => v && !seen.has(v.id))
    .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0))
    .slice(0, Math.max(0, max - real.length))
    .map(v => ({ ...v, _fresh: true }));
  return { items: [...real, ...fresh], allFresh: real.length === 0 && fresh.length > 0 };
}
