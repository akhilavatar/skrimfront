/** Offline delivery (Part 3) — inbox client: paging, remembered "seen" ids, batched acks with retry. */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'https://api.test' }));
vi.mock('../../store/authStore', () => ({ useAuthStore: { getState: () => ({ accessToken: 'tok' }) } }));
vi.mock('../e2e/deviceDirectory', () => ({ getMyDeviceId: async () => 'dev-1' }));

class MemStorage { m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, v); } removeItem(k: string) { this.m.delete(k); } }

beforeEach(() => { vi.resetModules(); vi.useRealTimers(); (globalThis as any).localStorage = new MemStorage(); });

describe('inboxApi', () => {
  it('fetches every page, oldest first', async () => {
    const calls: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      calls.push(url);
      const after = new URL(url).searchParams.get('after');
      const body = after ? { entries: [{ inboxId: '3', frame: {} }], more: false } : { entries: [{ inboxId: '1', frame: {} }, { inboxId: '2', frame: {} }], more: true };
      return new Response(JSON.stringify(body), { status: 200 });
    });
    const { fetchInbox } = await import('../inboxApi');
    expect((await fetchInbox('dev1', 'chat_a_b')).map(e => e.inboxId)).toEqual(['1', '2', '3']);
    expect(calls[1]).toContain('after=2');
  });

  it('remembers processed ids (survives a reload) and batches acks, retrying on failure', async () => {
    vi.useFakeTimers();
    const acked: string[][] = [];
    let fail = true;
    vi.stubGlobal('fetch', async (_url: string, init: any) => {
      if (fail) { fail = false; return new Response('{}', { status: 503 }); }
      const body = JSON.parse(init.body);
      expect(body.deviceId).toBe('dev-1'); // SYS-B04: acks name this device
      acked.push(body.ids);
      return new Response('{"deleted":2}', { status: 200 });
    });
    const api = await import('../inboxApi');
    api.markInboxDone('10'); api.markInboxDone('11');
    expect(api.isInboxSeen('10')).toBe(true);
    await vi.advanceTimersByTimeAsync(900);   // first try fails
    await vi.advanceTimersByTimeAsync(5100);  // retry succeeds
    expect(acked).toEqual([['10', '11']]);
    vi.resetModules();
    const fresh = await import('../inboxApi');
    expect(fresh.isInboxSeen('11')).toBe(true);
    expect(fresh.isInboxSeen('12')).toBe(false);
  });
});
