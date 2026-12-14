/**
 * src/lib/dataRetentionApi.ts
 *
 * Real Data Retention settings backend (skrimchat-signaling's
 * `data_retention_settings` table — src/dataRetentionRegistry.ts /
 * src/services/dataRetentionSettingsService.ts, confirmed by reading both
 * directly). Mirrors calendarApi.ts's/privacyApi.ts's exact conventions:
 * `getSignalingHttpUrl()` for the base URL, an access-token
 * `Authorization: Bearer` header (requireJwtAuth on every route), a typed
 * error class, no localStorage fallback.
 *
 * This file only owns the SETTINGS CRUD. The actual daily deletion sweep
 * that acts on these settings runs server-side
 * (src/jobs/dataRetentionJob.ts) — not triggered or observable from here.
 *
 * `DataRetentionContentType`/`RETENTION_DURATION_DAYS` are taken verbatim
 * from dataRetentionSettingsService.ts's own `DATA_RETENTION_CONTENT_TYPES`/
 * `RETENTION_DURATION_DAYS` — confirmed identical to main-app's own
 * pre-existing `dataRetention.ts`'s `RetentionDurationDays` set
 * ([1, 7, 14, 28, 56, 84, 182, 365]), so no duration-value translation is
 * needed between the two, only a contentType string mapping (owned by
 * retentionStore.ts, not this file — this file speaks the server's own
 * category strings directly).
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class DataRetentionApiError extends Error {
  code: "not_found" | "forbidden" | "invalid" | "network" | "rate_limited" | "unknown";
  constructor(message: string, code: DataRetentionApiError["code"]) {
    super(message);
    this.code = code;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new DataRetentionApiError("Data Retention isn't configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

function codeForStatus(status: number): DataRetentionApiError["code"] {
  if (status === 404) return "not_found";
  if (status === 403) return "forbidden";
  if (status === 400) return "invalid";
  if (status === 429) return "rate_limited";
  return "unknown";
}

export const DATA_RETENTION_CONTENT_TYPES = [
  "pulse_posts",
  "vibe_posts",
  "saved_items",
  "reshares",
  "tags_mentions",
  "connect_messages",
  "game_coins",
] as const;
export type DataRetentionContentType = (typeof DATA_RETENTION_CONTENT_TYPES)[number];

/** 0 means "keep forever", the server default for a category never set (fix round 1, SET-B19). */
export const RETENTION_DURATION_DAYS = [0, 1, 7, 14, 28, 56, 84, 182, 365] as const;
export type RetentionDurationDays = (typeof RETENTION_DURATION_DAYS)[number];

export interface DataRetentionSettingView {
  contentType: DataRetentionContentType;
  retentionDays: RetentionDurationDays;
  /** True when this reflects the server default (0, keep forever, no row set explicitly yet), false once the caller has picked a value for this category. */
  isDefault: boolean;
}

/** GET /data-retention-settings — always all 7 categories, defaulted to keep forever (0) for any not yet explicitly set. */
export async function getDataRetentionSettings(): Promise<DataRetentionSettingView[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/data-retention-settings`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new DataRetentionApiError(data?.error || `GET /data-retention-settings failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Array.isArray(data.settings) ? data.settings : [];
}

/** PATCH /data-retention-settings — {contentType, retentionDays}. Upsert. */
export async function updateDataRetentionSetting(contentType: DataRetentionContentType, retentionDays: RetentionDurationDays): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/data-retention-settings`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ contentType, retentionDays }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new DataRetentionApiError(data?.error || `PATCH /data-retention-settings failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}
