import { describe, it, expect, beforeEach, vi } from 'vitest';

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => { store.set(k, String(v)); },
  removeItem: (k: string) => { store.delete(k); },
  clear: () => store.clear(),
};

import { usernameFromProfileValue } from '../profileLink';
import { shareRecent } from '../shareRecent';
import { loadSentReadIds, saveSentReadIds } from '../readReceiptMemory';

describe('Low round 4 (profile and settings)', () => {
  beforeEach(() => store.clear());

  it('IDN-B07: a scanned value is only used when it is a real username or profile link', () => {
    expect(usernameFromProfileValue('akhil_99')).toBe('akhil_99');
    expect(usernameFromProfileValue('@akhil_99')).toBe('akhil_99');
    expect(usernameFromProfileValue('hello world!')).toBe('');
    expect(usernameFromProfileValue('ab')).toBe('');
    expect(usernameFromProfileValue('')).toBe('');
  });

  it('SET-B17: calls close together share one request, and clear() asks again', async () => {
    const fn = vi.fn(async () => [1, 2]);
    const shared = shareRecent(fn, 10_000);
    const [a, b] = await Promise.all([shared.get(), shared.get()]);
    await shared.get();
    expect(a).toEqual([1, 2]);
    expect(b).toEqual([1, 2]);
    expect(fn).toHaveBeenCalledTimes(1);
    shared.clear();
    await shared.get();
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('SET-B17: a failed request is not kept, so the next call tries again', async () => {
    let n = 0;
    const shared = shareRecent(async () => { n++; if (n === 1) throw new Error('down'); return 'ok'; }, 10_000);
    await expect(shared.get()).rejects.toThrow('down');
    await expect(shared.get()).resolves.toBe('ok');
  });

  it('SET-B16: read receipts already sent are remembered per chat', () => {
    saveSentReadIds('chat-a', new Set(['m1', 'm2']));
    expect([...loadSentReadIds('chat-a')]).toEqual(['m1', 'm2']);
    expect(loadSentReadIds('chat-b').size).toBe(0);
    const many = new Set(Array.from({ length: 600 }, (_, i) => `m${i}`));
    saveSentReadIds('chat-c', many);
    const kept = loadSentReadIds('chat-c');
    expect(kept.size).toBe(500);
    expect(kept.has('m599')).toBe(true);
    expect(kept.has('m0')).toBe(false);
  });
});
