/** Jyotish Mitra round 40 — gender goes with a saved profile; the language choice is shared. */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'https://api.test' }));
vi.mock('../../store/authStore', () => ({ useAuthStore: { getState: () => ({ accessToken: 'tok' }) } }));

beforeEach(() => { vi.resetModules(); });

describe('round 40', () => {
  it('sends gender when a profile is saved', async () => {
    const profile = { id: 'p1', name: 'A', relation: 'self', gender: 'female' };
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true, profile }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const api = await import('../jyotishApi');
    await api.createProfile({
      name: 'A', relation: 'self', gender: 'female', date: '1990-01-01', time: '10:00', timeAccuracy: 'exact',
      timeWindowMinutes: null, latitude: 17.4, longitude: 78.5, placeLabel: 'Hyderabad', timeZone: 'Asia/Kolkata', utcOffsetMinutes: null,
    });
    const init = (fetchMock.mock.calls[0] as unknown[])[1] as RequestInit;
    expect(JSON.parse(String(init.body)).gender).toBe('female');
  });

  it('a language picked in one place is the language everywhere', async () => {
    const api = await import('../jyotishApi');
    const seen: string[] = [];
    window.addEventListener(api.JYOTISH_LANG_EVENT, (e) => seen.push((e as CustomEvent<string>).detail));
    api.setJyotishLang('te');
    expect(api.getJyotishLang()).toBe('te');
    expect(seen).toContain('te');
    api.setJyotishLang('en');
  });
});
