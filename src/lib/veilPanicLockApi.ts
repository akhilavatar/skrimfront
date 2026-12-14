/**
 * src/lib/veilPanicLockApi.ts
 *
 * Real Panic Lock for Veil, wired to skrimchat-signaling's
 * `veil/panic-lock*` routes (src/veilPanicLockRegistry.ts /
 * src/services/veilPanicLockService.ts, confirmed by reading both
 * directly), already shipped signaling-side ahead of this client. Mirrors
 * veilWebauthnApi.ts's/veilInvitesApi.ts's exact conventions
 * (getSignalingHttpUrl(), access-token Authorization: Bearer, a typed
 * error class, no localStorage fallback).
 *
 * Deliberately a SEPARATE file from veilWebauthnApi.ts, same reasoning
 * veilPanicLockRegistry.ts's own doc comment gives for keeping its router
 * separate from veilWebauthnRegistry.ts: Panic Lock doesn't require
 * WebAuthn to be configured at all (it works purely off server-side
 * session-unlock state) and is a genuinely separate concern — "how do I
 * prove I'm me" vs. "immediately stop trusting that I already proved it".
 *
 * `gesture` is an opaque, client-chosen string the server never interprets
 * (see updatePanicLockSettingsSchema's doc comment) — src/lib/veilPanicGesture.ts
 * owns the actual client-side gesture id/label/detection this app uses.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class VeilPanicLockApiError extends Error {
  code: "network" | "rate_limited" | "invalid" | "unknown";
  constructor(message: string, code: VeilPanicLockApiError["code"]) {
    super(message);
    this.code = code;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new VeilPanicLockApiError("Veil isn't configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

function codeForStatus(status: number): VeilPanicLockApiError["code"] {
  if (status === 429) return "rate_limited";
  if (status === 400) return "invalid";
  return "unknown";
}

export interface PanicLockSettings {
  enabled: boolean;
  gesture: string | null;
  updatedAt: string;
}

/** GET /veil/panic-lock-settings. No row yet == defaults ({enabled:false, gesture:null}), not an error. */
export async function getPanicLockSettings(): Promise<PanicLockSettings> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/veil/panic-lock-settings`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new VeilPanicLockApiError(data?.error || `GET /veil/panic-lock-settings failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { enabled: data.enabled, gesture: data.gesture, updatedAt: data.updatedAt };
}

export interface UpdatePanicLockSettingsInput {
  enabled: boolean;
  /** `undefined` (field omitted) leaves the existing gesture untouched; `null` explicitly clears it. */
  gesture?: string | null;
}

/** PATCH /veil/panic-lock-settings — {enabled, gesture?}. */
export async function updatePanicLockSettings(input: UpdatePanicLockSettingsInput): Promise<PanicLockSettings> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/veil/panic-lock-settings`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(input),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new VeilPanicLockApiError(data?.error || `PATCH /veil/panic-lock-settings failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { enabled: data.enabled, gesture: data.gesture, updatedAt: data.updatedAt };
}

export interface TriggerPanicLockResult {
  /** Whether there was an active Veil unlock session actually invalidated — reported honestly, not always true. */
  wasUnlockedBeforeTrigger: boolean;
}

/**
 * POST /veil/panic-lock/trigger — no body. The client calls this the
 * INSTANT it detects its own configured panic gesture (see
 * veilPanicGesture.ts). Forcibly invalidates any active server-side Veil
 * WebAuthn unlock session for the caller. Does not require Panic Lock to be
 * "enabled" in settings to succeed — a client only calls this because it
 * already detected the gesture, so the real, security-relevant fact is the
 * trigger itself, always logged server-side as a real, auditable event.
 */
export async function triggerPanicLock(): Promise<TriggerPanicLockResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/veil/panic-lock/trigger`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new VeilPanicLockApiError(data?.error || `POST /veil/panic-lock/trigger failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { wasUnlockedBeforeTrigger: !!data.wasUnlockedBeforeTrigger };
}
