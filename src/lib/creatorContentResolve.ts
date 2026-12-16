/**
 * src/lib/creatorContentResolve.ts
 *
 * GET /creator/content (creatorAnalyticsApi.ts) returns only real metrics
 * (id, contentType, createdAt, views, sparks, comments, reshares) — no
 * thumbnail/caption/media, since creatorAnalyticsService.ts's whole job is
 * cross-content-type metric aggregation, not content serving. To render an
 * actual thumbnail/caption for the Creator Dashboard's Overview ("Top
 * Performing Content") and Content tabs, each item's real content must be
 * separately resolved via the same getPost/getSpark/getVibe calls
 * IdentityScreen.tsx's `resolveReposts` already uses for the same reason
 * (a repost pointer has no content of its own either) — same pattern,
 * reused here rather than re-derived.
 *
 * Resolved CONCURRENTLY (Promise.allSettled), not one item at a time — same
 * "avoid the N+1 sequential-loop problem" rationale resolveReposts documents
 * for itself. A content item whose underlying row has since been deleted is
 * dropped, not surfaced as an error — same convention.
 */

import { getPost, getSpark, getVibe } from "./pulseContentApi";
import type { CreatorContentItem } from "./creatorAnalyticsApi";

export interface ResolvedCreatorContentItem extends CreatorContentItem {
  thumbnail: string | null;
  caption: string;
  /** All 8 reaction-type counts for this specific item, if resolved — real, used for an honest per-emoji breakdown (unlike the mock's fabricated `reactions` object). */
  reactionCounts: Record<string, number> | null;
}

export async function resolveCreatorContentItems(items: CreatorContentItem[]): Promise<ResolvedCreatorContentItem[]> {
  const settled = await Promise.allSettled(
    items.map(async (item): Promise<ResolvedCreatorContentItem> => {
      // Low round 10 (CRT-B09): the list already carries the card details,
      // so no extra request per item.
      if (item.caption !== undefined && item.reactionCounts !== undefined) {
        return { ...item, thumbnail: item.thumbnail ?? null, caption: item.caption, reactionCounts: item.reactionCounts };
      }
      if (item.contentType === "pulse_post") {
        const view = await getPost(item.id);
        return { ...item, thumbnail: view.mediaUrl, caption: view.caption || "", reactionCounts: view.reactionCounts };
      }
      if (item.contentType === "spark") {
        const view = await getSpark(item.id);
        return { ...item, thumbnail: view.mediaUrl, caption: view.textContent || "", reactionCounts: view.reactionCounts };
      }
      const view = await getVibe(item.id);
      return { ...item, thumbnail: view.thumbnailUrl, caption: view.caption || "", reactionCounts: view.reactionCounts };
    }),
  );

  const resolved: ResolvedCreatorContentItem[] = [];
  for (const s of settled) {
    if (s.status === "fulfilled") resolved.push(s.value);
  }
  return resolved;
}
