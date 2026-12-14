import { useEffect, useRef } from "react";
import { recordContentView } from "../lib/creatorAnalyticsApi";
import type { ReactionContentType } from "../lib/pulseContentApi";

/** Module-level, session-only — fired-once-per-item de-dupe across every mounted card, not just this hook instance (a card can remount, e.g. on a feed re-sort). Cleared on a full page reload, which is fine: the server has its own real 24h dedup window (see contentViewsService.ts), this is purely to avoid firing redundant network requests within one session. */
const firedThisSession = new Set<string>();

/**
 * Fires a real view ping directly, no IntersectionObserver — for a
 * full-screen "current item" viewer (SparkViewer.tsx's story progression)
 * where "is this clearly visible" is already known from app state (this IS
 * the currently-shown story) rather than needing viewport geometry. Shares
 * the same session de-dupe Set as useContentViewTracking so a spark viewed
 * both this way and (hypothetically) via a feed card is never double-fired.
 */
export function recordViewOnce(contentType: ReactionContentType, contentId: string | null | undefined): void {
  if (!contentId) return;
  const key = `${contentType}:${contentId}`;
  if (firedThisSession.has(key)) return;
  firedThisSession.add(key);
  recordContentView(contentType, contentId).catch(() => {
    firedThisSession.delete(key);
  });
}

/**
 * Fires one real `POST /content/:type/:id/view` the first time a real
 * content item is clearly visible in the viewport for a moment — feeds
 * Creator Dashboard's GET /creator/content real view counts (Overview/
 * Content tabs). Deliberately simple, per instruction: a single
 * IntersectionObserver threshold + a short dwell timer to avoid counting a
 * quick scroll-by, no watch-duration/progress tracking of any kind.
 *
 * `contentId` must be the item's real server UUID (serverPostId/
 * serverSparkId/serverVibeId) — pass `null`/`undefined` for a mock/
 * synthetic feed item with no real backend row, and this hook no-ops
 * entirely (same "gate on real content id" convention every other
 * real-content write in this app already follows).
 */
export function useContentViewTracking(contentType: ReactionContentType, contentId: string | null | undefined) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!contentId) return;
    const key = `${contentType}:${contentId}`;
    if (firedThisSession.has(key)) return;
    const el = ref.current;
    if (!el) return;

    let dwellTimer: ReturnType<typeof setTimeout> | null = null;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
          if (dwellTimer === null) {
            dwellTimer = setTimeout(() => {
              firedThisSession.add(key);
              recordContentView(contentType, contentId).catch(() => {
                // Best-effort — a missed view ping never disrupts the feed.
                firedThisSession.delete(key);
              });
              observer.disconnect();
            }, 1000);
          }
        } else if (dwellTimer !== null) {
          clearTimeout(dwellTimer);
          dwellTimer = null;
        }
      },
      { threshold: [0, 0.5] },
    );
    observer.observe(el);

    return () => {
      if (dwellTimer !== null) clearTimeout(dwellTimer);
      observer.disconnect();
    };
  }, [contentType, contentId]);

  return ref;
}
