// Low round 6 (Pulse, Sparks, Vibes): one card per Vibe (VIB-B03), undo a
// reshare by the Vibe itself (VIB-B04), hide on the server (PUL-B31), the
// server's Highlight limit message (SPK-B25), and a failed comment load is
// not shown as "No comments yet" (VIB-B09).
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => { store.set(k, String(v)); },
  removeItem: (k: string) => { store.delete(k); },
};

vi.mock('../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'http://test.local' }));

function jsonResponse(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body) } as any;
}

describe('low round 6', () => {
  beforeEach(() => { store.clear(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('shows a Vibe once when it is also in the list as a reshare', async () => {
    const { oneCardPerOriginal } = await import('../vibesFeed');
    const list = [
      { id: 'v1::reshare::r1', serverVibeId: 'v1' },
      { id: 'v2', serverVibeId: 'v2' },
      { id: 'v1', serverVibeId: 'v1' },
      { id: 'v1::reshare::r2', serverVibeId: 'v1' },
    ];
    expect(oneCardPerOriginal(list).map((v) => v.id)).toEqual(['v1::reshare::r1', 'v2']);
  });

  it('undoes a reshare and hides a post by content id', async () => {
    const calls: { url: string; method: string; body?: string }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: any = {}) => {
      calls.push({ url, method: init.method || 'GET', body: init.body });
      if (String(url).includes('/hidden-items?')) return jsonResponse(200, { success: true, ids: ['p9'] });
      return jsonResponse(200, { success: true, removed: 1 });
    }));
    const { deleteMyRepostOf, hideItem, listHiddenIds } = await import('../repostsApi');
    expect(await deleteMyRepostOf('vibe', 'abc')).toBe(1);
    await hideItem('pulse_post', 'p9');
    expect(await listHiddenIds('pulse_post')).toEqual(['p9']);
    expect(calls[0]).toMatchObject({ url: 'http://test.local/reposts/of/vibe/abc', method: 'DELETE' });
    expect(calls[1]).toMatchObject({ url: 'http://test.local/hidden-items', method: 'POST' });
    expect(JSON.parse(calls[1].body!)).toEqual({ contentType: 'pulse_post', contentId: 'p9' });
  });

  it("passes on the server's Highlight limit message", async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(400, { error: 'too_many', message: 'You can keep up to 100 Sparks in Highlights. Remove one to add another.' })));
    const { highlightSpark } = await import('../pulseContentApi');
    await expect(highlightSpark('s1', { collectionId: 'h1' })).rejects.toThrow(/up to 100 Sparks/);
  });

  it('marks a failed comment load so it is not shown as no comments', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    const { getVibeComments } = await import('../mock/vibeComments');
    const list = await getVibeComments('00000000-0000-0000-0000-000000000001');
    expect(list).toEqual([]);
    expect((list as any).loadFailed).toBe(true);
  });
});
