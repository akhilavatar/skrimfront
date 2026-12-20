/** Jyotish Mitra round 27 — book extras, KP time check and horary calls. */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'https://api.test' }));
vi.mock('../../store/authStore', () => ({ useAuthStore: { getState: () => ({ accessToken: 'tok' }) } }));

beforeEach(() => { vi.resetModules(); });

describe('round 27 calls', () => {
  it('builds the right addresses', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const api = await import('../jyotishApi');
    await api.getBookExtras('p 1');
    await api.kpTimeCheck('p1', 17.39, 78.49);
    await api.getKpHorary(12, 17.39, 78.49);
    const urls = fetchMock.mock.calls.map((c) => String((c as unknown[])[0]));
    expect(urls).toEqual([
      'https://api.test/jyotish/profiles/p%201/book-extras',
      'https://api.test/jyotish/profiles/p1/kp-time-check?lat=17.39&lon=78.49',
      'https://api.test/jyotish/kp/horary?number=12&lat=17.39&lon=78.49',
    ]);
  });
});
