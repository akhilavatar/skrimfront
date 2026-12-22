/** Jyotish Mitra round 43 — the personal horoscope call. */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'https://api.test' }));
vi.mock('../../store/authStore', () => ({ useAuthStore: { getState: () => ({ accessToken: 'tok' }) } }));

beforeEach(() => { vi.resetModules(); });

describe('round 43 personal horoscope', () => {
  it('asks for the period, date and place, and returns the reading with the time accuracy', async () => {
    const horoscope = { period: 'week', from: '2026-12-21', to: '2026-12-27', score: 58, lean: 'mixed', items: [], bestDays: ['2026-12-23'], gentleDays: [], keys: ['personal.intro'] };
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true, timeAccuracy: 'exact', horoscope }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const api = await import('../jyotishApi');
    const r = await api.getPersonalHoroscope('p1', 'week', '2026-12-22', { label: 'Hyderabad', latitude: 17.39, longitude: 78.49, timeZone: 'Asia/Kolkata' });
    const url = String((fetchMock.mock.calls[0] as unknown[])[0]);
    expect(url).toContain('/jyotish/profiles/p1/personal-horoscope?period=week&date=2026-12-22');
    expect(url).toContain('tz=Asia%2FKolkata');
    expect(r.horoscope.bestDays).toEqual(['2026-12-23']);
    expect(r.timeAccuracy).toBe('exact');
  });
});
