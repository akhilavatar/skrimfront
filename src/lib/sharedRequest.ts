/**
 * Medium round 10 (IDN-B02): one network call for the same read when
 * several parts of a screen ask at once. A second caller within `ttlMs`
 * gets the same promise instead of a new request. A failed call is
 * forgotten straight away so the next caller tries again.
 */
const entries = new Map<string, { at: number; promise: Promise<unknown> }>();

export function sharedRequest<T>(key: string, ttlMs: number, run: () => Promise<T>): Promise<T> {
  const hit = entries.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.promise as Promise<T>;
  const promise = run();
  entries.set(key, { at: Date.now(), promise });
  promise.catch(() => {
    if (entries.get(key)?.promise === promise) entries.delete(key);
  });
  return promise;
}

/** Drop cached reads whose key starts with `prefix` (after a write that changes them). */
export function invalidateShared(prefix: string): void {
  for (const key of [...entries.keys()]) if (key.startsWith(prefix)) entries.delete(key);
}
