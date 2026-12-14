// src/lib/getSignalingUrl.ts
/**
 * Shared utility to build the correct signaling WebSocket URL.
 *
 * This avoids configuration drift between multiple call sites (e.g. CallEngine and ChatThreadScreen)
 * and guarantees that the correct `/ws` path is always appended to the signaling URL
 * without double-appending it if it's already specified in the environment variable.
 *
 * `token`, when provided, is appended as a `?token=` query param — this is
 * NOT optional in practice. skrimchat-signaling's `authenticateUpgrade.ts`
 * verifies the JWT at the `/ws` HTTP-upgrade request itself (browsers can't
 * set an Authorization header on a WebSocket handshake), reading it
 * EXCLUSIVELY from this query param — an empty/missing token gets an
 * immediate 401 before any WebSocket connection is ever established.
 * Confirmed directly against that file: it must specifically be a Cognito
 * ACCESS token (`useAuthStore.getState().accessToken`), not the ID token —
 * the server's `JwtVerifier` checks the `client_id` claim, which only
 * exists on access tokens, with zero fallback to `aud` (the ID-token
 * claim). Every caller of this function for a `/ws` connection must pass
 * the access token.
 */
export function getSignalingUrl(token?: string): string {
  if (typeof window === "undefined") {
    return "";
  }

  const envUrl = (import.meta as any).env?.VITE_SIGNALING_URL;
  let base: string;

  if (envUrl && typeof envUrl === "string" && envUrl.trim()) {
    let sanitizedUrl = envUrl.trim();
    // Strip trailing slash if present
    if (sanitizedUrl.endsWith("/")) {
      sanitizedUrl = sanitizedUrl.slice(0, -1);
    }
    // Append /ws if it does not already end in /ws
    if (!sanitizedUrl.endsWith("/ws")) {
      sanitizedUrl = `${sanitizedUrl}/ws`;
    }
    base = sanitizedUrl;
  } else {
    // Same-origin fallback for local development
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    base = `${protocol}//${window.location.host}/ws`;
  }

  return token ? `${base}?token=${encodeURIComponent(token)}` : base;
}

/**
 * HTTP origin for skrimchat-signaling's REST routes (device registration,
 * prekey bundle fetch — src/lib/e2e/keyStorage.ts and session.ts), derived
 * from the exact same `VITE_SIGNALING_URL` value `getSignalingUrl()` uses,
 * rather than a second env var — the signaling service exposes both its
 * WebSocket and REST routes on the same origin. Never hardcode this
 * separately; if that assumption stops holding, add a dedicated env var
 * instead of guessing at one here.
 */
export function getSignalingHttpUrl(): string {
  const wsUrl = getSignalingUrl();
  if (!wsUrl) return "";
  return wsUrl.replace(/^wss:\/\//, "https://").replace(/^ws:\/\//, "http://").replace(/\/ws$/, "");
}
