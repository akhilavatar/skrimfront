/**
 * src/lib/feedAds.ts
 *
 * PRO-B10: the server can put one paid ad into the first page of GET /posts
 * (`pulse_feed`) and GET /sparks (`spark_stories`), marked `isAd: true`.
 * Before this, the app treated it as an ordinary post and drew a broken card.
 *
 * pulseContentApi.ts now takes the ad out of the list and keeps it here, and
 * the feed shows it as a clearly labelled "Sponsored" card. An ad only
 * counts as seen once that card is on screen (POST /ad-impressions/:id/viewed),
 * and the viewer can hide it (POST /ad-impressions/:id/dismiss), after which
 * the server stops showing that campaign to them for a while.
 */

import { useSyncExternalStore } from "react";
import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";

export type FeedAdPlacement = "pulse_feed" | "spark_stories";

export interface FeedAd {
  isAd: true;
  campaignId: string;
  impressionId: string;
  format: string;
  headline: string | null;
  ctaText: string | null;
  goal: string;
  destinationValue: string | null;
  creativeUrl: string | null;
  contentType: string | null;
  contentId: string | null;
}

export function isFeedAd(item: unknown): item is FeedAd {
  return !!item && typeof item === "object" && (item as { isAd?: unknown }).isAd === true && typeof (item as { campaignId?: unknown }).campaignId === "string";
}

const current: Record<FeedAdPlacement, FeedAd | null> = { pulse_feed: null, spark_stories: null };
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** Called by the feed fetchers with the ad (or none) from the latest first page. */
export function setFeedAd(placement: FeedAdPlacement, ad: FeedAd | null): void {
  if (current[placement]?.impressionId === ad?.impressionId) return;
  current[placement] = ad;
  notify();
}

export function getFeedAd(placement: FeedAdPlacement): FeedAd | null {
  return current[placement];
}

export function useFeedAd(placement: FeedAdPlacement): FeedAd | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current[placement],
    () => null,
  );
}

/** Pulls any ads out of a feed page, keeps the first one, and returns the rest. */
export function splitFeedAd<T>(items: unknown[], placement: FeedAdPlacement, firstPage: boolean): T[] {
  const rest: T[] = [];
  let ad: FeedAd | null = null;
  for (const item of items) {
    if (isFeedAd(item)) {
      if (!ad) ad = item;
    } else {
      rest.push(item as T);
    }
  }
  if (firstPage) setFeedAd(placement, ad);
  return rest;
}

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

async function postQuietly(path: string): Promise<boolean> {
  try {
    const res = await fetch(`${getSignalingHttpUrl()}${path}`, { method: "POST", headers: { "Content-Type": "application/json", ...authHeaders() }, body: "{}" });
    return res.ok;
  } catch {
    return false;
  }
}

const viewedOnce = new Set<string>();

/** The Sponsored card was actually on screen. Sent once per impression. */
export function markAdViewed(ad: FeedAd): void {
  if (viewedOnce.has(ad.impressionId)) return;
  viewedOnce.add(ad.impressionId);
  void postQuietly(`/ad-impressions/${encodeURIComponent(ad.impressionId)}/viewed`);
}

/** The viewer hid this ad. It disappears straight away. */
export function dismissAd(placement: FeedAdPlacement, ad: FeedAd): void {
  if (current[placement]?.impressionId === ad.impressionId) setFeedAd(placement, null);
  void postQuietly(`/ad-impressions/${encodeURIComponent(ad.impressionId)}/dismiss`);
}

/** The viewer tapped the ad's button. */
export function recordAdClick(ad: FeedAd): void {
  void postQuietly(`/ad-campaigns/${encodeURIComponent(ad.campaignId)}/click`);
}

/**
 * Where the ad's button should go, or null if it has nowhere safe to go.
 * Only http(s) links, phone numbers and WhatsApp numbers are opened.
 */
export function adDestinationHref(ad: FeedAd): string | null {
  const v = (ad.destinationValue || "").trim();
  if (!v) return null;
  const digits = v.replace(/[^\d+]/g, "");
  if (ad.goal === "calls") return digits.length >= 6 ? `tel:${digits}` : null;
  if (ad.goal === "whatsapp") {
    const n = digits.replace(/^\+/, "");
    return n.length >= 6 ? `https://wa.me/${n}` : null;
  }
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}
