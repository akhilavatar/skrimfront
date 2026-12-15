import { describe, expect, it } from "vitest";
import { clearVeilPinFailures, getVeilPinLockout, recordVeilPinFailure } from "../veilLock";

function memoryStore() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

describe("Veil PIN lockout (VEL-B01)", () => {
  it("locks for 5 minutes after 3 wrong tries, and remembers it", () => {
    const store = memoryStore();
    const t = 1_000_000;
    expect(recordVeilPinFailure(t, store)).toEqual({ attemptsUsed: 1, secondsLeft: 0 });
    expect(recordVeilPinFailure(t, store)).toEqual({ attemptsUsed: 2, secondsLeft: 0 });
    expect(recordVeilPinFailure(t, store).secondsLeft).toBe(300);
    // A reload reads the same state back.
    expect(getVeilPinLockout(t + 60_000, store).secondsLeft).toBe(240);
    // More tries while locked don't add anything.
    expect(recordVeilPinFailure(t + 60_000, store).secondsLeft).toBe(240);
    expect(getVeilPinLockout(t + 300_000, store)).toEqual({ attemptsUsed: 0, secondsLeft: 0 });
  });

  it("doubles each lockout in a row, up to an hour, and a correct PIN clears it", () => {
    const store = memoryStore();
    let t = 0;
    const lockOnce = () => {
      recordVeilPinFailure(t, store);
      recordVeilPinFailure(t, store);
      const s = recordVeilPinFailure(t, store).secondsLeft;
      t += s * 1000;
      return s;
    };
    expect([lockOnce(), lockOnce(), lockOnce(), lockOnce(), lockOnce()]).toEqual([300, 600, 1200, 2400, 3600]);
    clearVeilPinFailures(store);
    expect(lockOnce()).toBe(300);
  });
});
