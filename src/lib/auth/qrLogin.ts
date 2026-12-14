/**
 * src/lib/auth/qrLogin.ts
 *
 * Client-side QR login: pairs a new, unauthenticated device ("Device B")
 * to an already-signed-in device ("Device A") via skrimchat-signaling's
 * QR pairing relay (src/redis/qrPairing.ts, src/qrPairingRegistry.ts, the
 * 6 qr-pairing-* WS message types, and the claim/status/complete-registration
 * REST routes — all signaling-side, already shipped, not touched here).
 *
 * Device A drives the WS side of this directly (see QrLoginShowSheet.tsx).
 * This file holds what's shared by both devices — the QR payload shape,
 * and the WebAuthn CredentialCreationOptions/attestation conversions,
 * mirroring passkeys.ts's enrollPasskey() field-for-field, since Device A
 * calls the exact same Cognito commands with whatever crosses this relay —
 * plus Device B's three REST calls, which are deliberately UNAUTHENTICATED
 * (Device B has no session yet; see qrPairingRegistry.ts's own doc comment).
 *
 * The QR payload deliberately carries no username: Device A's Cognito
 * username is resolved server-side (from its own verified JWT) and handed
 * to Device B only via completeQrPairingRegistration()'s response, once
 * Device A's own registration call has actually verified — see that
 * function's doc comment and qrPairingRegistry.ts's complete-registration
 * route.
 */
import { base64UrlToBuffer, bufferToBase64Url } from "./webauthnClient";
import { getSignalingHttpUrl } from "../getSignalingUrl";

export type QrPairingState =
  | "pending"
  | "scanned"
  | "approved"
  | "options-ready"
  | "attestation-ready"
  | "completed"
  | "rejected"
  | "expired"
  | "failed";

export interface QrLoginPayload {
  v: 1;
  pairingId: string;
  pairingToken: string;
}

export function encodeQrLoginPayload(payload: QrLoginPayload): string {
  return JSON.stringify(payload);
}

export function parseQrLoginPayload(raw: string): QrLoginPayload | null {
  try {
    const data = JSON.parse(raw);
    if (
      data &&
      data.v === 1 &&
      typeof data.pairingId === "string" &&
      typeof data.pairingToken === "string" &&
      data.pairingId &&
      data.pairingToken
    ) {
      return { v: 1, pairingId: data.pairingId, pairingToken: data.pairingToken };
    }
    return null;
  } catch {
    return null;
  }
}

const GENERIC_QR_ERROR = "This QR code is invalid or has expired. Please generate a new one.";

async function parseJsonSafe(res: Response): Promise<any> {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

export interface QrPairingClaimResult {
  expiresAt: string;
}

/** Device B: claims a scanned pairing so it can start polling status. Unauthenticated by design. */
export async function claimQrPairing(pairingId: string, pairingToken: string): Promise<QrPairingClaimResult> {
  const res = await fetch(`${getSignalingHttpUrl()}/auth/qr-pairing/claim`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pairingId, pairingToken }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || GENERIC_QR_ERROR);
  }
  return { expiresAt: data.expiresAt };
}

export interface QrPairingStatusResult {
  state: QrPairingState;
  creationOptions?: Record<string, unknown>;
}

/** Device B: polls pairing state (meant to be called every ~2s). Unauthenticated by design. */
export async function getQrPairingStatus(pairingId: string, pairingToken: string): Promise<QrPairingStatusResult> {
  const url = `${getSignalingHttpUrl()}/auth/qr-pairing/${encodeURIComponent(pairingId)}/status?token=${encodeURIComponent(pairingToken)}`;
  const res = await fetch(url);
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || GENERIC_QR_ERROR);
  }
  return { state: data.state, creationOptions: data.creationOptions };
}

export interface QrPairingCompleteRegistrationResult {
  /**
   * Device A's Cognito username, resolved server-side and released only
   * once Device A's own CompleteWebAuthnRegistration call has actually
   * verified (see qrPairingRegistry.ts's complete-registration route,
   * which blocks this request until that happens). Device B needs this to
   * call signInWithPasskey() — it's never available any earlier in the
   * flow (not in the QR payload, not from the status poll).
   */
  username: string;
}

/**
 * Device B: submits its completed WebAuthn attestation. Unauthenticated by
 * design. This request BLOCKS server-side until Device A's own
 * CompleteWebAuthnRegistration call resolves (or the pairing is abandoned
 * / expires), so a successful response means registration is already
 * verified — no further polling for a "completed" state is needed.
 */
export async function completeQrPairingRegistration(
  pairingId: string,
  pairingToken: string,
  attestationResponse: Record<string, unknown>
): Promise<QrPairingCompleteRegistrationResult> {
  const res = await fetch(`${getSignalingHttpUrl()}/auth/qr-pairing/${encodeURIComponent(pairingId)}/complete-registration`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: pairingToken, attestationResponse }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || GENERIC_QR_ERROR);
  }
  return { username: data.username };
}

/**
 * Converts Cognito's base64url-JSON CredentialCreationOptions (relayed
 * verbatim, unconverted, from Device A over the signaling WS) into a real
 * PublicKeyCredentialCreationOptions for navigator.credentials.create() —
 * identical to the conversion passkeys.ts's enrollPasskey() does locally
 * for its own same-device flow.
 */
export function buildPublicKeyCreationOptions(creationOptions: any): PublicKeyCredentialCreationOptions {
  return {
    ...creationOptions,
    challenge: base64UrlToBuffer(creationOptions.challenge),
    user: {
      ...creationOptions.user,
      id: base64UrlToBuffer(creationOptions.user.id),
    },
    excludeCredentials: (creationOptions.excludeCredentials || []).map((c: any) => ({
      ...c,
      id: base64UrlToBuffer(c.id),
    })),
  };
}

/**
 * Converts a completed PublicKeyCredential back into the base64url-JSON
 * shape Cognito's CompleteWebAuthnRegistrationCommand expects — identical
 * field-for-field to passkeys.ts's enrollPasskey() registrationResponseJson,
 * since Device A calls that exact Cognito command with whatever Device B
 * produces here (relayed as the "attestationResponse" opaque blob).
 */
export function buildAttestationResponseJson(credential: PublicKeyCredential): Record<string, unknown> {
  const response = credential.response as AuthenticatorAttestationResponse;
  return {
    id: credential.id,
    rawId: bufferToBase64Url(credential.rawId),
    type: credential.type,
    authenticatorAttachment: (credential as any).authenticatorAttachment ?? undefined,
    response: {
      clientDataJSON: bufferToBase64Url(response.clientDataJSON),
      attestationObject: bufferToBase64Url(response.attestationObject),
      transports: typeof response.getTransports === "function" ? response.getTransports() : undefined,
    },
    clientExtensionResults: JSON.parse(JSON.stringify(credential.getClientExtensionResults())),
  };
}
