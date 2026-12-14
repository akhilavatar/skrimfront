/**
 * Fix round 4 (TRM-B01): tells the server this login is over
 * (POST /auth/sign-out). The server then rejects this token and every
 * token refreshed from the same login, closes its live connection, and
 * shows this device as signed out in Devices & Sessions.
 *
 * Best effort: a sign-out never waits more than a few seconds for the
 * network, and never fails because of it.
 */
import { getSignalingHttpUrl } from "../getSignalingUrl";

const SIGN_OUT_TIMEOUT_MS = 5000;

export async function endServerSession(accessToken: string | null, deviceId?: string | null): Promise<boolean> {
  const base = getSignalingHttpUrl();
  if (!base || !accessToken) return false;
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), SIGN_OUT_TIMEOUT_MS) : null;
  try {
    const res = await fetch(`${base}/auth/sign-out`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(deviceId ? { deviceId } : {}),
      signal: controller?.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Fired on `window` when the server ends this login (logout elsewhere, or this device was revoked). */
export const SESSION_ENDED_EVENT = "skrimchat:session-ended";
