/**
 * src/lib/veilWebauthnApi.ts
 *
 * Real WebAuthn biometric unlock for Veil, wired to skrimchat-signaling's
 * `veil/webauthn/*` routes (src/veilWebauthnRegistry.ts /
 * src/services/veilWebauthnService.ts, confirmed by reading both directly),
 * already shipped signaling-side ahead of this client. Mirrors
 * veilInvitesApi.ts's exact conventions: getSignalingHttpUrl() for the base
 * URL, an access-token `Authorization: Bearer` header (requireJwtAuth on
 * every route), a typed error class, no localStorage fallback.
 *
 * This is a SEPARATE, second WebAuthn relying party from
 * src/lib/auth/webauthnClient.ts + src/lib/auth/passkeys.ts (which delegate
 * to Cognito's own WEB_AUTHN sign-in challenge for ACCOUNT LOGIN — Phase 8).
 * That system does not touch Veil at all; this one does not touch Cognito
 * or account login at all — it's a purely local re-authentication gate for
 * an already-signed-in session's Veil unlock. Do not conflate the two.
 *
 * PIN REMAINS THE FALLBACK, ALWAYS — this module (and VeilAuthScreen.tsx's
 * use of it) never disables or replaces src/lib/veilLock.ts's PIN gate; a
 * device/browser with no registered credential (or every one deleted)
 * simply always falls back to it.
 *
 * The actual browser ceremony (navigator.credentials.create()/get(), and
 * all base64url encoding/decoding between the browser and this server's
 * JSON shapes) is handled by @simplewebauthn/browser's
 * startRegistration()/startAuthentication() — callers of this file import
 * those directly from '@simplewebauthn/browser' rather than this module
 * re-exporting them, keeping "talk to our server" and "talk to the
 * browser's WebAuthn API" cleanly separate.
 */

import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
  AuthenticationResponseJSON,
} from "@simplewebauthn/browser";
import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class VeilWebauthnApiError extends Error {
  code: "not_found" | "network" | "rate_limited" | "invalid" | "not_configured" | "unknown";
  constructor(message: string, code: VeilWebauthnApiError["code"]) {
    super(message);
    this.code = code;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new VeilWebauthnApiError("Veil isn't configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

function codeForStatus(status: number): VeilWebauthnApiError["code"] {
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limited";
  if (status === 400) return "invalid";
  if (status === 503) return "not_configured";
  return "unknown";
}

export interface WebauthnCredentialSummary {
  id: string;
  deviceLabel: string | null;
  createdAt: string;
  lastUsedAt: string | null;
}

export type RegistrationOptionsResult =
  | { ok: true; options: PublicKeyCredentialCreationOptionsJSON }
  | { ok: false; reason: "not_configured"; message: string };

/** POST /veil/webauthn/register/options. */
export async function getRegistrationOptions(): Promise<RegistrationOptionsResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/veil/webauthn/register/options`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (res.status === 503) {
    return { ok: false, reason: "not_configured", message: data?.error || "Biometric unlock is not available in this environment." };
  }
  if (!res.ok || !data?.success) {
    throw new VeilWebauthnApiError(data?.error || `POST /veil/webauthn/register/options failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { ok: true, options: data.options };
}

export type VerifyRegistrationResult =
  | { ok: true; credential: WebauthnCredentialSummary }
  | { ok: false; reason: "invalid" | "already_registered" | "not_configured"; message: string };

/**
 * POST /veil/webauthn/register/verify — {response, deviceLabel?}. `response`
 * is @simplewebauthn/browser's startRegistration() output, passed through
 * opaquely (this server validates/verifies it, main-app never inspects it).
 */
export async function verifyRegistration(response: RegistrationResponseJSON, deviceLabel?: string): Promise<VerifyRegistrationResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/veil/webauthn/register/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ response, deviceLabel }),
  });
  const data = await parseJson(res);
  if (res.status === 503) {
    return { ok: false, reason: "not_configured", message: data?.error || "Biometric unlock is not available in this environment." };
  }
  if (res.status === 409) {
    return { ok: false, reason: "already_registered", message: data?.error || "This authenticator is already registered." };
  }
  if (res.status === 400) {
    // Covers both the server's "no_challenge" (expired) and "invalid"
    // (verification failed) outcomes — both are 400s with distinct
    // messages; the server's own message is shown as-is either way.
    return { ok: false, reason: "invalid", message: data?.error || "Registration could not be verified. Try again." };
  }
  if (!res.ok || !data?.success) {
    throw new VeilWebauthnApiError(data?.error || `POST /veil/webauthn/register/verify failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { ok: true, credential: data.credential };
}

export type AuthenticationOptionsResult =
  | { ok: true; options: PublicKeyCredentialRequestOptionsJSON }
  | { ok: false; reason: "no_credentials" | "not_configured"; message: string };

/** POST /veil/webauthn/authenticate/options. 404 means this account has no registered biometric device on file — the expected, non-error case for a device that's never set one up; callers should fall back to PIN silently, not show this as an error. */
export async function getAuthenticationOptions(): Promise<AuthenticationOptionsResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/veil/webauthn/authenticate/options`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (res.status === 503) {
    return { ok: false, reason: "not_configured", message: data?.error || "Biometric unlock is not available in this environment." };
  }
  if (res.status === 404) {
    return { ok: false, reason: "no_credentials", message: data?.error || "No registered biometric devices." };
  }
  if (!res.ok || !data?.success) {
    throw new VeilWebauthnApiError(data?.error || `POST /veil/webauthn/authenticate/options failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { ok: true, options: data.options };
}

export type VerifyAuthenticationResult =
  | { ok: true; unlockToken: string; expiresAt: string }
  | { ok: false; reason: "invalid" | "not_configured"; message: string };

/**
 * POST /veil/webauthn/authenticate/verify — {response}. On success, returns
 * a short-lived `unlockToken` — the real signal of success (per
 * veilWebauthnService.ts's own doc comment: binds "Veil is unlocked" to a
 * fresh, random, short-TTL server-side token rather than a bare boolean, so
 * a stale/replayed response body can't be reused as indefinite proof of
 * unlock, and so Panic Lock's trigger has real server-side state to
 * revoke). Callers must check `ok === true` and use the presence of
 * `unlockToken`/`expiresAt` as the actual success signal, not just "no
 * exception was thrown".
 */
export async function verifyAuthentication(response: AuthenticationResponseJSON): Promise<VerifyAuthenticationResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/veil/webauthn/authenticate/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ response }),
  });
  const data = await parseJson(res);
  if (res.status === 503) {
    return { ok: false, reason: "not_configured", message: data?.error || "Biometric unlock is not available in this environment." };
  }
  if (res.status === 400 || res.status === 401) {
    // Covers the server's "no_challenge" (expired, 400), "unknown_credential"
    // (400), and "invalid" (verification/replay rejected, 401) outcomes —
    // all surfaced identically to the caller: authentication did not
    // succeed, fall back to PIN. The server's own message is shown as-is.
    return { ok: false, reason: "invalid", message: data?.error || "Biometric authentication could not be verified. Try your PIN instead." };
  }
  if (!res.ok || !data?.success) {
    throw new VeilWebauthnApiError(data?.error || `POST /veil/webauthn/authenticate/verify failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { ok: true, unlockToken: data.unlockToken, expiresAt: data.expiresAt };
}

/** GET /veil/webauthn/credentials — this account's registered biometric devices ("manage biometric devices" list). Never includes the public key/counter — the server itself never returns those to a client. */
export async function listCredentials(): Promise<WebauthnCredentialSummary[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/veil/webauthn/credentials`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new VeilWebauthnApiError(data?.error || `GET /veil/webauthn/credentials failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Array.isArray(data.credentials) ? data.credentials : [];
}

export type RemoveCredentialResult = { ok: true } | { ok: false; reason: "not_found"; message: string };

/** DELETE /veil/webauthn/credentials/:id — ownership-checked server-side; 404 (not 403) on a mismatched/nonexistent id, so this never reveals whether an id belongs to someone else. */
export async function removeCredential(id: string): Promise<RemoveCredentialResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/veil/webauthn/credentials/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (res.status === 404) {
    return { ok: false, reason: "not_found", message: data?.error || "Device not found." };
  }
  if (!res.ok || !data?.success) {
    throw new VeilWebauthnApiError(data?.error || `DELETE /veil/webauthn/credentials/${id} failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { ok: true };
}
