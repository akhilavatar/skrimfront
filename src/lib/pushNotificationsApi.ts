/**
 * src/lib/pushNotificationsApi.ts
 *
 * Real client for skrimchat-signaling's Web Push subscription-management
 * routes (src/pushSubscriptionsRegistry.ts): GET /push/vapid-public-key,
 * POST/DELETE /push/subscribe, GET /push/subscriptions. Same conventions as
 * notificationsApi.ts/userProfileApi.ts: getSignalingHttpUrl() for the base
 * URL, an explicit accessToken `Authorization: Bearer` header, a typed
 * error class, no localStorage fallback — a real failure is a real thrown
 * error.
 *
 * This file is subscription-management only. The actual push DELIVERY
 * (title/body/data payload, sent whenever a real notification is created
 * for a recipient with no currently-open WebSocket connection) is entirely
 * server-side (src/services/pushSubscriptionsService.ts's deliverWebPush).
 * Confirmed by reading that file directly, the payload it sends is exactly:
 *   { title, body, data: { type, notificationId, contentType, contentId } }
 * — no icon/image/badge/tag/actions fields, and no `metadata` (so no
 * worldId/conversationId/actor-display-name travel with the push itself).
 * public/sw.js's "push" handler is written against this exact shape.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class PushNotificationsApiError extends Error {
  code: "not_found" | "forbidden" | "invalid" | "network" | "rate_limited" | "not_configured" | "unknown";
  constructor(message: string, code: PushNotificationsApiError["code"]) {
    super(message);
    this.code = code;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new PushNotificationsApiError("Not configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

function codeForStatus(status: number): PushNotificationsApiError["code"] {
  if (status === 404) return "not_found";
  if (status === 403) return "forbidden";
  if (status === 400) return "invalid";
  if (status === 429) return "rate_limited";
  if (status === 503) return "not_configured";
  return "unknown";
}

export interface PushSubscriptionRow {
  id: string;
  endpoint: string;
  userAgent: string | null;
  createdAt: string;
  lastUsedAt: string;
}

/**
 * GET /push/vapid-public-key — the public half of this environment's VAPID
 * keypair, for `PushManager.subscribe({applicationServerKey})`. Throws with
 * code "not_configured" (real 503) if Web Push isn't set up in this
 * environment — a caller should surface that as "not available right now",
 * not as a broken feature.
 */
export async function getVapidPublicKey(): Promise<string> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/push/vapid-public-key`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PushNotificationsApiError(data?.error || `GET /push/vapid-public-key failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data.publicKey as string;
}

export interface SubscribePushInput {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  userAgent?: string;
}

/** POST /push/subscribe — upserts on endpoint (re-subscribing from the same browser updates the existing row in place, including transferring ownership if a different account now owns this browser). */
export async function subscribeToPush(input: SubscribePushInput): Promise<PushSubscriptionRow> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/push/subscribe`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(input),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PushNotificationsApiError(data?.error || `POST /push/subscribe failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data.subscription as PushSubscriptionRow;
}

/** DELETE /push/subscribe — removes one of the caller's own subscriptions by endpoint. */
export async function unsubscribeFromPush(endpoint: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/push/subscribe`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ endpoint }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PushNotificationsApiError(data?.error || `DELETE /push/subscribe failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}

/** GET /push/subscriptions — the caller's own registered devices/browsers, newest first — a real "manage notification devices" list. */
export async function listPushSubscriptions(): Promise<PushSubscriptionRow[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/push/subscriptions`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PushNotificationsApiError(data?.error || `GET /push/subscriptions failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Array.isArray(data.subscriptions) ? data.subscriptions : [];
}
