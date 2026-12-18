// -----------------------------------------------------------------------------
// Round 11 (ADM-I03): calm "busy, retrying" handling for every API call.
//
// The server answers "Too many requests" (429) with a Retry-After header.
// installRetryFetch() wraps window.fetch once: a GET that gets a 429 with a
// short wait (5 s or less) waits that long and tries once more by itself.
// Either way it tells the app, so a small chip can say "Busy, retrying in 3s"
// or "Busy, try again in a minute" instead of each screen showing an error.
// Sends (POST, PUT, DELETE) are never repeated on their own.
// -----------------------------------------------------------------------------

export const RETRY_EVENT = 'skrim:rate-limited';
export const AUTO_RETRY_MAX_SECONDS = 5;

export interface RateLimitedDetail {
  seconds: number;
  retrying: boolean;
}

/** Reads a Retry-After header (seconds or an HTTP date) as whole seconds. */
export function parseRetryAfter(value: string | null, now = Date.now()): number | null {
  if (!value) return null;
  const n = Number(value.trim());
  if (Number.isFinite(n) && n >= 0) return Math.ceil(n);
  const at = Date.parse(value);
  if (Number.isNaN(at)) return null;
  return Math.max(0, Math.ceil((at - now) / 1000));
}

export function shouldAutoRetry(method: string, seconds: number | null): boolean {
  return method.toUpperCase() === 'GET' && seconds != null && seconds <= AUTO_RETRY_MAX_SECONDS;
}

/** The chip's words. */
export function retryChipText(d: RateLimitedDetail): string {
  if (d.retrying) return `Busy, retrying in ${Math.max(1, d.seconds)}s`;
  if (d.seconds >= 60) return 'Busy right now. Try again in a minute.';
  return `Busy right now. Try again in ${Math.max(1, d.seconds)}s.`;
}

function methodOf(input: RequestInfo | URL, init?: RequestInit): string {
  if (init?.method) return init.method;
  if (typeof Request !== 'undefined' && input instanceof Request) return input.method;
  return 'GET';
}

let installed = false;

export function installRetryFetch(target: { fetch: typeof fetch } = window): void {
  if (installed || typeof target.fetch !== 'function') return;
  installed = true;
  const original = target.fetch.bind(target);
  target.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const res = await original(input, init);
    if (res.status !== 429) return res;
    const seconds = parseRetryAfter(res.headers.get('Retry-After'));
    const method = methodOf(input, init);
    const retrying = shouldAutoRetry(method, seconds);
    try {
      window.dispatchEvent(new CustomEvent<RateLimitedDetail>(RETRY_EVENT, { detail: { seconds: seconds ?? 60, retrying } }));
    } catch { /* no window in tests */ }
    if (!retrying || init?.signal?.aborted) return res;
    await new Promise((r) => setTimeout(r, Math.max(1, seconds!) * 1000));
    return original(input, init);
  }) as typeof fetch;
}

/** Tests only. */
export function _resetRetryFetchForTests(): void { installed = false; }
