/**
 * src/lib/auth/backupCodes.ts
 *
 * Phase 8 part 2: client-side wrapper for skrimchat-signaling's backup-code
 * endpoints (src/backupCodeRegistry.ts). Two different auth postures:
 *   - generate/status: authenticated, Bearer ACCESS token — requireJwtAuth
 *     verifies the `client_id` claim, which only exists on Cognito access
 *     tokens (see the deviceRegistration.ts/deviceDirectory.ts idToken fix
 *     landed alongside this phase; this file uses `accessToken` from the
 *     start, not the `idToken` mistake those two files had).
 *   - redeem: UNAUTHENTICATED by design — this IS the recovery path for a
 *     user with no valid session at all. No Authorization header is sent,
 *     and none should be — there's nothing to send.
 *
 * Confirmed design (B): redeemBackupCode only resets the account's Cognito
 * password server-side and returns no tokens. The caller (AuthScreen.tsx)
 * is responsible for immediately signing in with `newPassword` via the
 * existing SRP `signIn()` (authStore.ts/cognitoClient.ts) — this module
 * deliberately does not do that itself, to keep its only job "talk to the
 * three backup-code endpoints."
 */
import { getSignalingHttpUrl } from "../getSignalingUrl";
import { useAuthStore } from "../../store/authStore";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export interface BackupCodeStatus {
  totalRemaining: number;
  totalGenerated: number;
  generatedAt: string | null;
}

/**
 * (Re)generates this account's ENTIRE backup-code set — any previous set
 * (used or unused) is invalidated server-side. Returns the plaintext codes
 * ONCE; the caller must display them immediately (see
 * DeviceSessionsSettingsSheet.tsx's reveal-and-confirm UI) — they cannot be
 * retrieved again after this call returns.
 */
export async function generateBackupCodes(): Promise<string[]> {
  const res = await fetch(`${getSignalingHttpUrl()}/account-recovery/backup-codes/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Failed to generate backup codes: HTTP ${res.status}`);
  }
  return Array.isArray(data.codes) ? data.codes : [];
}

export async function getBackupCodeStatus(): Promise<BackupCodeStatus> {
  const res = await fetch(`${getSignalingHttpUrl()}/account-recovery/backup-codes/status`, {
    headers: { ...authHeaders() },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Failed to load backup code status: HTTP ${res.status}`);
  }
  return {
    totalRemaining: typeof data.totalRemaining === "number" ? data.totalRemaining : 0,
    totalGenerated: typeof data.totalGenerated === "number" ? data.totalGenerated : 0,
    generatedAt: data.generatedAt ?? null,
  };
}

/**
 * Redeems a backup code to recover account access. On success, resolves
 * with nothing — no tokens, per design (B). The caller must immediately
 * sign in with `newPassword`. On failure, throws with the server's message
 * (deliberately generic for "wrong code" vs "no such account" — see
 * skrimchat-signaling's backupCodeRegistry.ts for why); a
 * `codeConsumed: true` field on the thrown error's `.codeConsumed`
 * property distinguishes the one case where the code was already used up
 * even though the overall recovery attempt failed (the new password was
 * rejected by Cognito's password policy).
 */
export async function redeemBackupCode(username: string, code: string, newPassword: string): Promise<void> {
  const res = await fetch(`${getSignalingHttpUrl()}/account-recovery/backup-codes/redeem`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, code, newPassword }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || `Backup code redemption failed: HTTP ${res.status}`) as Error & {
      codeConsumed?: boolean;
    };
    err.codeConsumed = data?.codeConsumed === true;
    throw err;
  }
}
