/** Jyotish Mitra round 44 — baby names from birth details; style and favourites stay on this device. */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'https://api.test' }));
vi.mock('../../store/authStore', () => ({ useAuthStore: { getState: () => ({ accessToken: 'tok' }) } }));

beforeEach(() => { vi.resetModules(); localStorage.clear(); });

describe('round 44 baby names', () => {
  it('sends the birth details in the body, never in the address', async () => {
    const result = { naming: { nakshatra: 4, pada: 2, rashi: 2, syllable: 'Va', nakshatraSyllables: ['O', 'Va', 'Vi', 'Vu'] }, padaNames: [], nakshatraNames: [], timeAccuracy: 'exact' };
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true, ...result }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const api = await import('../jyotishApi');
    const r = await api.getBabyNamesFromBirth({ date: '2026-12-01', time: '06:40', latitude: 17.39, longitude: 78.49, timeZone: 'Asia/Kolkata', gender: 'female', style: 'telugu' });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.test/jyotish/baby-names/from-birth');
    expect(url).not.toContain('2026-12-01');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toMatchObject({ date: '2026-12-01', style: 'telugu', gender: 'female' });
    expect(r.naming.syllable).toBe('Va');
  });

  it('remembers the name style and favourites on this device', async () => {
    const api = await import('../jyotishApi');
    expect(api.getNameStyle()).toBe('any');
    api.setNameStyle('tamil');
    expect(api.getNameStyle()).toBe('tamil');
    expect(api.toggleFavouriteName('Kavya')).toEqual(['Kavya']);
    expect(api.toggleFavouriteName('Arjun')).toEqual(['Kavya', 'Arjun']);
    expect(api.toggleFavouriteName('Kavya')).toEqual(['Arjun']);
    expect(api.getFavouriteNames()).toEqual(['Arjun']);
  });
});
