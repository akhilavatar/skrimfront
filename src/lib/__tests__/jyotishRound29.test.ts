/** Jyotish Mitra round 29 — KP transit call. */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'https://api.test' }));
vi.mock('../../store/authStore', () => ({ useAuthStore: { getState: () => ({ accessToken: 'tok' }) } }));

beforeEach(() => { vi.resetModules(); });

describe('round 29 calls', () => {
  it('asks for a planet, a window and optional star and sub', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true, planet: 'moon', days: 30, changes: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const api = await import('../jyotishApi');
    await api.getKpTransits('moon', 30);
    await api.getKpTransits('jupiter', 365, 'venus', 'saturn');
    const urls = fetchMock.mock.calls.map((c) => String((c as unknown[])[0]));
    expect(urls).toEqual([
      'https://api.test/jyotish/kp/transits?planet=moon&days=30',
      'https://api.test/jyotish/kp/transits?planet=jupiter&days=365&star=venus&sub=saturn',
    ]);
  });
});
