/**
 * Medium round 4 (PUL-B02): turn a raw browser error ("Failed to fetch",
 * "NetworkError when attempting to fetch resource", "Load failed") into
 * words a person understands. Server messages are already written for
 * people and pass through unchanged.
 */
const NETWORK_RE = /failed to fetch|networkerror|load failed|network request failed|err_internet_disconnected|err_connection/i;

export function isNetworkError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  return NETWORK_RE.test(msg);
}

export function friendlyError(err: unknown, fallback: string): string {
  if (isNetworkError(err)) return "You're offline or the server can't be reached.";
  const msg = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  if (!msg || /HTTP \d{3}|^[A-Z]+ \/[a-z]/.test(msg)) return fallback;
  // Low round 7 (DIS-B12): rate-limit replies read as a gentle pause, not an error.
  if (/too many requests|rate.?limit/i.test(msg)) return 'Lots of activity right now. Try again in a moment.';
  return msg;
}
