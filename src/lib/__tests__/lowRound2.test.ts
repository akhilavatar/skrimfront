import { describe, it, expect, beforeEach } from 'vitest';

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => { store.set(k, String(v)); },
  removeItem: (k: string) => { store.delete(k); },
  clear: () => store.clear(),
};
import { formatClock, formatAgo } from '../timeFormat';
import { fetchLinkPreview } from '../linkPreview';
import { prepareHistory, chunkHistory } from '../historySync';
import { claimOutboxItem, releaseOutboxClaim } from '../messageOutbox';

describe('Low round 2 (chats)', () => {
  it('CON-B23: one clock style and short "ago" labels', () => {
    const t = new Date(2026, 0, 5, 9, 5);
    expect(['9:05 AM', '09:05']).toContain(formatClock(t));
    const now = Date.now();
    expect(formatAgo(now - 30_000, now)).toBe('just now');
    expect(formatAgo(now - 5 * 60_000, now)).toBe('5m ago');
    expect(formatAgo(now - 2 * 3600_000, now)).toBe('2h ago');
  });

  it('CON-B62: the link preview shows only the real address, no made-up text', async () => {
    const p = await fetchLinkPreview('https://www.tiktok.com/@a/video/1');
    expect(p.title).toBe('tiktok.com');
    expect(p.description).toBe('https://www.tiktok.com/@a/video/1');
    expect(JSON.stringify(p)).not.toMatch(/Watch this/);
  });

  it('CON-B61: unopened view-once items are not copied, big messages are shortened not dropped', () => {
    const msgs: any[] = [
      { id: 'v', sender: 'them', type: 'photo', viewOnce: true, viewOnceOpened: false, photo: { cdnUrl: 'x', fileKeyB64: 'secret' } },
      { id: 'big', sender: 'me', type: 'text', text: 'a'.repeat(20000) },
    ];
    const prepared = prepareHistory(msgs as any);
    expect(JSON.stringify(prepared[0])).not.toContain('secret');
    const chunks = chunkHistory(prepared);
    const ids = chunks.flat().map((m: any) => m.id);
    expect(ids).toContain('big');
    expect(ids).toContain('v');
  });

  describe('CON-B60: two tabs never send the same outbox item', () => {
    beforeEach(() => localStorage.clear());
    it('a claim by another tab blocks this tab until it expires', () => {
      const now = Date.now();
      localStorage.setItem('skrimchat_outbox_claim_x', JSON.stringify({ tab: 'other', until: now + 10_000 }));
      expect(claimOutboxItem('x', 30_000, now)).toBe(false);
      expect(claimOutboxItem('x', 30_000, now + 11_000)).toBe(true);
      releaseOutboxClaim('x');
      expect(localStorage.getItem('skrimchat_outbox_claim_x')).toBeNull();
    });
  });
});
