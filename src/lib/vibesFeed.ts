// Helpers for building the Vibes feed.

/**
 * Low round 6 (VIB-B03): one card per Vibe in a mixed list. A Vibe that is
 * also in the list as a reshare shows once (the first, newest, copy wins).
 */
export function oneCardPerOriginal<T extends { id: string }>(list: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const v of list) {
    if (!v || !v.id) continue;
    const base = String((v as any).serverVibeId || String(v.id).split('::reshare::')[0]);
    if (seen.has(base)) continue;
    seen.add(base);
    out.push(v);
  }
  return out;
}
