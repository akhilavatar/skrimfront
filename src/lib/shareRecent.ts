/**
 * Low round 4 (SET-B17): calls made close together share one request. A
 * second call while the first is still running gets the same promise, and
 * a call within `ttlMs` of a success gets that result. Failures aren't kept,
 * so the next call tries again. `clear()` drops the kept result (use it
 * after a change, like revoking a device).
 */
export function shareRecent<T>(fn: () => Promise<T>, ttlMs = 3000) {
  let inflight: Promise<T> | null = null;
  let kept: { value: T; at: number } | null = null;
  return {
    get(): Promise<T> {
      if (kept && Date.now() - kept.at < ttlMs) return Promise.resolve(kept.value);
      if (inflight) return inflight;
      const p = fn().then(
        (value) => { kept = { value, at: Date.now() }; inflight = null; return value; },
        (err) => { inflight = null; throw err; },
      );
      inflight = p;
      return p;
    },
    clear() { kept = null; inflight = null; },
  };
}
