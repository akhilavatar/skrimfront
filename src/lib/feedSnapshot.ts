// Improvement round 3 (PUL-P-I01): keep the last first page of a feed on this
// phone, so the feed shows at once next time while the fresh page loads.
// Only server posts are kept (no device drafts), capped in count and size,
// and scoped to the signed-in account by the caller's key.

const PREFIX = 'skrim_feed_snapshot:';
const MAX_ITEMS = 15;
const MAX_BYTES = 250_000;
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

interface Snapshot { at: number; items: any[] }

export function saveFeedSnapshot(key: string, items: any[], now = Date.now()): boolean {
  try {
    const kept = items.filter((p) => p && !p.isLocalOnly).slice(0, MAX_ITEMS);
    const raw = JSON.stringify({ at: now, items: kept } as Snapshot);
    if (raw.length > MAX_BYTES) return false;
    localStorage.setItem(PREFIX + key, raw);
    return true;
  } catch {
    return false;
  }
}

export function readFeedSnapshot(key: string, now = Date.now()): any[] | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const snap = JSON.parse(raw) as Snapshot;
    if (!snap || !Array.isArray(snap.items) || typeof snap.at !== 'number') return null;
    if (now - snap.at > MAX_AGE_MS) {
      localStorage.removeItem(PREFIX + key);
      return null;
    }
    return snap.items.length > 0 ? snap.items : null;
  } catch {
    return null;
  }
}

export function clearFeedSnapshot(key: string): void {
  try { localStorage.removeItem(PREFIX + key); } catch { /* ignore */ }
}
