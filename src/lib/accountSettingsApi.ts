/**
 * Medium round 11 (SET-B06, SET-B13, TRM-B07, TRM-B09): settings that belong
 * to the account are kept on the server, so they follow the person to every
 * phone and browser and the next person on this device doesn't get them.
 * Talks to the signaling server's /users/me/settings and /users/me/terms.
 */
import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";

export interface AccountPrefs {
  dataMode?: string;
  regionalBoost?: boolean;
  screenTimer?: { mode: string; limitMinutes: number } | null;
  accessibility?: { fontSize?: string; reduceMotion?: boolean; highContrast?: boolean };
  /** chat id → "themeId|1" (energy on) or "themeId|0". */
  chatThemes?: Record<string, string>;
  readReceiptOverrides?: Record<string, boolean>;
  retentionSetupDone?: boolean;
  // Improvements round 8 (see src/lib/settings/round8.ts).
  feedLanguages?: string[];
  feedMoreMoods?: string[];
  feedLessMoods?: string[];
  feedFollowingOnly?: boolean;
  profileLanguages?: string[];
  bedtime?: { enabled: boolean; start: string; end: string };
  setupChecklistDismissed?: boolean;
  festivalHintsSeen?: string[];
  /** Sidebar NEW badges already seen (see src/lib/newBadges.ts). */
  newBadgesSeen?: string[];
}

export interface AccountSettings {
  showTyping: boolean;
  sendReadReceipts: boolean;
  showOnlineStatus: boolean;
  prefs: AccountPrefs;
  termsVersion: string;
  termsAcceptedVersion: string | null;
  termsAcceptedAt: string | null;
}

export type AccountSettingsPatch = Partial<Pick<AccountSettings, "showTyping" | "sendReadReceipts" | "showOnlineStatus">> & { prefs?: AccountPrefs };

export class AccountSettingsError extends Error {
  constructor(message: string, public status: number, public code?: string) { super(message); }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const base = getSignalingHttpUrl();
  if (!base) throw new AccountSettingsError("Can't reach the server right now.", 0);
  const token = (useAuthStore.getState() as { accessToken?: string | null }).accessToken;
  if (!token) throw new AccountSettingsError("You're signed out.", 401);
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new AccountSettingsError("Can't reach the server. Check your connection and try again.", 0);
  }
  let data: any = null;
  try { data = await res.json(); } catch { /* empty */ }
  if (!res.ok || !data?.success) throw new AccountSettingsError(data?.error || "Something went wrong. Please try again.", res.status, data?.code);
  return data as T;
}

export const fetchAccountSettings = async () => (await call<{ settings: AccountSettings }>("GET", "/users/me/settings")).settings;

export const patchAccountSettings = async (patch: AccountSettingsPatch) =>
  (await call<{ settings: AccountSettings }>("PATCH", "/users/me/settings", patch)).settings;

export const acceptTermsOnServer = async (version: string) =>
  call<{ termsAcceptedVersion: string; termsAcceptedAt: string }>("POST", "/users/me/terms", { version });
