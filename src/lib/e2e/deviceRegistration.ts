/**
 * src/lib/e2e/deviceRegistration.ts
 *
 * Phase 3 (Chat E2EE wiring) support module. session.ts's `initiateSession`
 * can only succeed once two things are true:
 *   1. THIS device has local X3DH key material (keyStorage.ts) — needed
 *      because decryptMessage's responder path reads
 *      `webKeyStorage.getSignedPrekeyPair()`.
 *   2. THIS device's public keys have actually been POSTed to
 *      skrimchat-signaling's existing `POST /devices/register` route
 *      (see keyStorage.ts's doc comment) — otherwise a PEER trying to
 *      message this user can never fetch a bundle for it via
 *      `GET /keys/bundle/:userId`.
 *
 * Nothing in the app called either of these before this phase. This module
 * is the one call site that does, and also points session.ts's HTTP client
 * (configureSignalingBaseUrl/configureBundleFetchHeaders) at the real
 * signaling origin and auth header — both of which also had no call site
 * before this phase.
 *
 * No new signaling-repo endpoint is used here — POST /devices/register and
 * GET /keys/bundle/:userId are both pre-existing per keyStorage.ts/session.ts's
 * own doc comments (Phase E1).
 */

import { webKeyStorage, DeviceRegistrationMetadata } from "./keyStorage";
import { configureSignalingBaseUrl, configureBundleFetchHeaders } from "./session";
import { getSignalingHttpUrl } from "../getSignalingUrl";
import { useAuthStore } from "../../store/authStore";
import { configureContactKeysOwner } from "./contactKeys";

const REGISTERED_FLAG_KEY = "skrimchat_e2e_device_registered_v1";
const MAX_DEVICE_NAME_LEN = 128; // matches skrimchat-signaling's keySchemas.ts MAX_DEVICE_NAME_LEN

/**
 * FIX (Phase 8 part 2 prep): this used to send `idToken`. skrimchat-signaling's
 * requireJwtAuth verifies the `client_id` claim, which only exists on Cognito
 * ACCESS tokens (see getSignalingUrl.ts's doc comment, and config.ts's
 * COGNITO_TOKEN_USE in the signaling repo) — an ID token has no `client_id`
 * claim at all, so every call through this function was failing server-side
 * auth with `invalid_audience` before this fix. This is the same
 * idToken-vs-accessToken class of bug Phase 10 fixed for the WS path
 * (getSignalingUrl's `?token=`); this HTTP call site was flagged as a known,
 * unfixed gap at the time and is fixed now.
 */
function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

/**
 * Derives the `deviceRegisterSchema`-required metadata fields
 * (skrimchat-signaling's src/validators/keySchemas.ts: `userId`,
 * `deviceName`, `deviceType`, `platform`, all required with no server
 * default). The schema itself places no format/enum constraint on the
 * latter three beyond non-empty + a max length (confirmed by reading that
 * schema directly — `device_type`/`platform` are plain `text` columns with
 * no CHECK constraint either) — so these are free-form, human-readable
 * values, not a fixed enum. `deviceType` is one of "mobile"/"tablet"/
 * "desktop" to match this same app's existing icon-selection convention in
 * DeviceSessionsSettingsSheet.tsx's deviceIcon().
 *
 * `userId` reuses the exact fallback chain ChatThreadScreen.tsx's Phase 6
 * self-sync code already established (`currentUser?.id || currentUser?.username
 * || "me"`) — this is what this app already uses to identify the current
 * user for signaling-scoped calls, not the separate main-backend database
 * id some other screens read from `/skrimchat-users`.
 */
export function detectDeviceMetadata(): DeviceRegistrationMetadata {
  const user = useAuthStore.getState().user;
  const userId = user?.id || user?.username || "me";

  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const isTablet = /iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua));
  const isMobile = !isTablet && /Mobi|Android|iPhone/i.test(ua);
  const deviceType = isTablet ? "tablet" : isMobile ? "mobile" : "desktop";

  let platform = "Web";
  if (/Windows/i.test(ua)) platform = "Windows";
  else if (/Android/i.test(ua)) platform = "Android";
  else if (/iPhone|iPad|iPod/i.test(ua)) platform = "iOS";
  else if (/Mac OS X|Macintosh/i.test(ua)) platform = "macOS";
  else if (/Linux/i.test(ua)) platform = "Linux";

  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/Chrome\//i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua)) browser = "Safari";

  const deviceName = `${browser} on ${platform}`.slice(0, MAX_DEVICE_NAME_LEN);

  return { userId, deviceName, deviceType, platform };
}

function currentUserId(): string {
  const user = useAuthStore.getState().user;
  return user?.id || user?.username || "";
}

async function postRegistration(): Promise<Response> {
  const payload = await webKeyStorage.buildDeviceRegistrationPayload(detectDeviceMetadata());
  return fetch(`${getSignalingHttpUrl()}/devices/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload),
  });
}

async function registerDeviceWithSignaling(): Promise<void> {
  configureSignalingBaseUrl(getSignalingHttpUrl());
  configureBundleFetchHeaders(authHeaders);
  // Safety numbers round 1: key memory is kept per signed-in account.
  configureContactKeysOwner(currentUserId);

  const alreadyFlagged = localStorage.getItem(REGISTERED_FLAG_KEY) === "1";
  const hasLocalIdentity = await webKeyStorage.hasDeviceIdentity();
  if (alreadyFlagged && hasLocalIdentity) {
    return;
  }

  let response = await postRegistration();

  // Safety numbers round 1: the server keeps the keys a device first
  // registered with. If this browser somehow holds other keys under the same
  // device id (made by an older app version), start over as a new device.
  if (response.status === 409) {
    const data = await response.clone().json().catch(() => ({}));
    if (data?.code === "IDENTITY_KEY_CHANGED") {
      await webKeyStorage.wipeDevice();
      response = await postRegistration();
    }
  }

  if (!response.ok) {
    throw new Error(`Device registration failed: HTTP ${response.status}`);
  }

  localStorage.setItem(REGISTERED_FLAG_KEY, "1");
}

let registrationPromise: Promise<void> | null = null;

/**
 * Ensures this device has local E2E key material and is registered with
 * skrimchat-signaling. Safe to call from multiple components/effects —
 * the actual key generation + network request happen at most once per
 * device (subsequent calls await the same cached promise, or resolve
 * immediately once the local flag + local identity are both present). On
 * failure, the cached promise is cleared so a later call can retry rather
 * than permanently remembering a failed attempt.
 */
export function ensureDeviceRegistered(): Promise<void> {
  if (!registrationPromise) {
    registrationPromise = registerDeviceWithSignaling().catch((err) => {
      registrationPromise = null;
      throw err;
    });
  }
  return registrationPromise;
}
