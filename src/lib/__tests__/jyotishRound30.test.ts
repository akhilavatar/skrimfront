/** Jyotish Mitra round 30 — starter draft calls. */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'https://api.test' }));
vi.mock('../../store/authStore', () => ({ useAuthStore: { getState: () => ({ accessToken: 'tok' }) } }));

beforeEach(() => { vi.resetModules(); });

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });

describe('round 30 calls', () => {
  it('lists the starter packs', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ success: true, packs: [{ lang: 'en', count: 1861 }] })));
    const api = await import('../jyotishApi');
    expect(await api.getStarterPacks()).toEqual([{ lang: 'en', count: 1861 }]);
  });

  it('loads one language as drafts with a POST', async () => {
    const fetchMock = vi.fn(async () => json({ success: true, loaded: 1800, kept: 61, skipped: 0 }));
    vi.stubGlobal('fetch', fetchMock);
    const api = await import('../jyotishApi');
    expect(await api.loadStarterDrafts('en')).toEqual({ loaded: 1800, kept: 61, skipped: 0 });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.test/jyotish/editor/load-starter');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({ lang: 'en' });
  });
});
