import { describe, expect, it } from 'vitest';
import { BUZZ, buzzRight, buzzTick, buzzWrong, canVibrate, loadVibrate, saveVibrate } from './feel';

/** A stand-in for the browser's storage and vibration. */
const store = new Map<string, string>();
const calls: Array<number | number[]> = [];
const fakeStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } };
const put = (name: string, value: unknown) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });

describe('Vikram aur Betaal vibration', () => {
  it('is on by default and remembers off and on', () => {
    put('localStorage', fakeStorage); store.clear();
    expect(loadVibrate()).toBe(true);
    saveVibrate(false);
    expect(store.get('betaal_vibrate_v1')).toBe('off');
    expect(loadVibrate()).toBe(false);
    saveVibrate(true);
    expect(loadVibrate()).toBe(true);
  });

  it('stays on when storage is missing or broken', () => {
    put('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
    expect(loadVibrate()).toBe(true);
    saveVibrate(false); // must not throw
    put('localStorage', fakeStorage);
  });

  it('vibrates with the right pattern only when on', () => {
    put('localStorage', fakeStorage); store.clear(); calls.length = 0;
    put('navigator', { vibrate: (p: number | number[]) => { calls.push(p); return true; } });
    expect(canVibrate()).toBe(true);
    expect(buzzRight()).toBe(true);
    expect(buzzWrong()).toBe(true);
    expect(buzzTick()).toBe(true);
    expect(calls).toEqual([[...BUZZ.right], [...BUZZ.wrong], BUZZ.tick]);
    saveVibrate(false);
    expect(buzzRight()).toBe(false);
    expect(calls).toHaveLength(3);
  });

  it('does nothing where the phone cannot vibrate', () => {
    put('localStorage', fakeStorage); store.clear();
    put('navigator', {});
    expect(canVibrate()).toBe(false);
    expect(buzzRight()).toBe(false);
    put('navigator', { vibrate: () => { throw new Error('no'); } });
    expect(buzzTick()).toBe(false);
  });

  it('keeps the patterns short', () => {
    const total = (p: number | readonly number[]) => (typeof p === 'number' ? p : p.reduce((a, b) => a + b, 0));
    for (const p of Object.values(BUZZ)) expect(total(p)).toBeLessThanOrEqual(250);
  });
});
