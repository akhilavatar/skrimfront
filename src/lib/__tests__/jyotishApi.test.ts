/** Jyotish Mitra round 2 — explanations client: caches texts per language and never invents a missing one. */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'https://api.test' }));
vi.mock('../../store/authStore', () => ({ useAuthStore: { getState: () => ({ accessToken: 'tok' }) } }));

class MemStorage { m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, v); } removeItem(k: string) { this.m.delete(k); } }

beforeEach(() => { vi.resetModules(); (globalThis as any).localStorage = new MemStorage(); });

describe('jyotishApi texts', () => {
  it('asks once per language, keeps missing texts missing, and sends the access token', async () => {
    const calls: Array<{ url: string; auth: string }> = [];
    vi.stubGlobal('fetch', async (url: string, init: any) => {
      calls.push({ url, auth: init?.headers?.Authorization });
      const body = { success: true, texts: { 'nakshatra.1': { key: 'nakshatra.1', lang: 'en', title: 'Ashwini', simple: 'Quick to start.', detail: null, tone: null } } };
      return new Response(JSON.stringify(body), { status: 200 });
    });
    const api = await import('../jyotishApi');
    const first = await api.getTexts(['nakshatra.1', 'nakshatra.2'], 'en');
    expect(first['nakshatra.1'].title).toBe('Ashwini');
    expect(first['nakshatra.2']).toBeUndefined();
    await api.getTexts(['nakshatra.1', 'nakshatra.2'], 'en');
    expect(calls).toHaveLength(1);
    expect(calls[0].auth).toBe('Bearer tok');
    await api.getTexts(['nakshatra.1'], 'te');
    expect(calls).toHaveLength(2);
    expect(calls[1].url).toContain('lang=te');
  });

  it('remembers the chosen language', async () => {
    const api = await import('../jyotishApi');
    expect(api.getJyotishLang()).toBe('en');
    api.setJyotishLang('te');
    expect(api.getJyotishLang()).toBe('te');
  });

  it('turns a server refusal into a readable error', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ success: false, error: 'Not found.' }), { status: 404 }));
    const api = await import('../jyotishApi');
    await expect(api.getEditorCatalog('en')).rejects.toMatchObject({ status: 404, message: 'Not found.' });
  });
});

describe('jyotishApi Panchang (round 6)', () => {
  it('keeps the chosen place on the device and falls back to New Delhi', async () => {
    const api = await import('../jyotishApi');
    expect(api.getPanchangPlace().label).toBe('New Delhi');
    api.setPanchangPlace({ label: 'Hyderabad', latitude: 17.39, longitude: 78.49, timeZone: 'Asia/Kolkata' });
    expect(api.getPanchangPlace()).toMatchObject({ label: 'Hyderabad', latitude: 17.39 });
    localStorage.setItem('skrim_jyotish_place', '{"bad":1}');
    expect(api.getPanchangPlace().label).toBe('New Delhi');
  });

  it('shows times in the place\'s zone and names the day when a time spills over', async () => {
    const api = await import('../jyotishApi');
    // 01:44 UTC is 7:14 AM in India on the same day.
    expect(api.formatPanchangTime('2025-01-01T01:44:00.000Z', 'Asia/Kolkata', '2025-01-01')).toMatch(/7:14/);
    // 20:00 UTC on 1 Jan is 1:30 AM on 2 Jan in India.
    expect(api.formatPanchangTime('2025-01-01T20:00:00.000Z', 'Asia/Kolkata', '2025-01-01')).toMatch(/^Thu .*1:30/);
    expect(api.formatPanchangTime(null, 'Asia/Kolkata')).toBe('—');
  });

  it('sends the place and profile in the Panchang request', async () => {
    const urls: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify({ success: true, panchang: {}, personal: null }), { status: 200 });
    });
    const api = await import('../jyotishApi');
    await api.getPanchang('2025-01-01', api.DEFAULT_PANCHANG_PLACE, 'abc');
    expect(urls[0]).toContain('/jyotish/panchang?date=2025-01-01&lat=28.61&lon=77.21&tz=Asia%2FKolkata&profileId=abc');
  });
});

describe('jyotishApi Dashas (round 8)', () => {
  it('asks for the right profile paths', async () => {
    const urls: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify({ success: true, varshaphal: { year: 2025 } }), { status: 200 });
    });
    const api = await import('../jyotishApi');
    await api.getDashas('p1', '2025-01-01');
    await api.getTransits('p1');
    await api.getVarshaphal('p1', 2025);
    expect(urls[0]).toContain('/jyotish/profiles/p1/dashas?at=2025-01-01');
    expect(urls[1]).toContain('/jyotish/profiles/p1/transits?years=5');
    expect(urls[2]).toContain('/jyotish/profiles/p1/varshaphal?year=2025');
  });
});

describe('jyotishApi horoscope (round 9)', () => {
  it('keeps the chosen Moon sign and rejects bad values', async () => {
    const api = await import('../jyotishApi');
    expect(api.getHoroscopeSign()).toBeNull();
    api.setHoroscopeSign(5);
    expect(api.getHoroscopeSign()).toBe(5);
    localStorage.setItem('skrim_jyotish_sign', '13');
    expect(api.getHoroscopeSign()).toBeNull();
  });

  it('builds horoscope and settings requests', async () => {
    const calls: Array<{ url: string; method: string; body?: string }> = [];
    vi.stubGlobal('fetch', async (url: string, init: any) => {
      calls.push({ url, method: init?.method, body: init?.body });
      return new Response(JSON.stringify({ success: true, rashifal: {}, settings: { dailyPush: true } }), { status: 200 });
    });
    const api = await import('../jyotishApi');
    await api.getRashifal('week', '2025-01-01', 'Asia/Kolkata');
    await api.saveJyotishSettings({ dailyPush: true, profileId: 'p1', pushHour: 7, timeZone: 'Asia/Kolkata' });
    expect(calls[0].url).toContain('/jyotish/horoscope?period=week&date=2025-01-01&tz=Asia%2FKolkata');
    expect(calls[1].method).toBe('PUT');
    expect(JSON.parse(calls[1].body!)).toMatchObject({ dailyPush: true, profileId: 'p1' });
  });
});

describe('jyotishApi matching (round 11)', () => {
  it('posts both profile ids', async () => {
    const calls: Array<{ url: string; body?: string }> = [];
    vi.stubGlobal('fetch', async (url: string, init: any) => {
      calls.push({ url, body: init?.body });
      return new Response(JSON.stringify({ success: true, match: {} }), { status: 200 });
    });
    const api = await import('../jyotishApi');
    await api.matchProfiles('g1', 'b1');
    expect(calls[0].url).toContain('/jyotish/match');
    expect(JSON.parse(calls[0].body!)).toEqual({ groomProfileId: 'g1', brideProfileId: 'b1' });
  });
});

describe('jyotishApi lifetime pass (round 19)', () => {
  it('marks a pass-required refusal so screens can show the pass card', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ success: false, code: 'PASS_REQUIRED', feature: 'match', error: 'This is part of the Jyotish Mitra lifetime pass.' }), { status: 402 }));
    const api = await import('../jyotishApi');
    const err = await api.matchProfiles('g1', 'b1').catch((e) => e);
    expect(api.isPassRequired(err)).toBe(true);
    expect(err.status).toBe(402);
    expect(api.isPassRequired(new Error('x'))).toBe(false);
  });

  it('caches the pass and updates it after buying with coins', async () => {
    const calls: string[] = [];
    vi.stubGlobal('fetch', async (url: string, init: any) => {
      calls.push(`${init?.method} ${url}`);
      const pass = { active: url.includes('/coins'), grantedAt: null, source: null, pricePaise: 900, priceCoins: 90000, features: ['report'], refundDays: 0 };
      const body = url.includes('/coins') ? { success: true, coinsSpent: 90000, balance: 5, pass } : { success: true, pass };
      return new Response(JSON.stringify(body), { status: 200 });
    });
    const api = await import('../jyotishApi');
    expect((await api.getPass()).active).toBe(false);
    await api.getPass();
    expect(calls.filter((c) => c.startsWith('GET'))).toHaveLength(1);
    const r = await api.buyPassWithCoins();
    expect(r.coinsSpent).toBe(90000);
    expect((await api.getPass()).active).toBe(true);
    expect(api.formatRupees(900)).toBe('₹9');
    expect(api.formatRupees(950)).toBe('₹9.50');
  });
});
