/** Jyotish Mitra round 39 — Kalachakra comes with the sign Dashas, and works without a birth time. */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'https://api.test' }));
vi.mock('../../store/authStore', () => ({ useAuthStore: { getState: () => ({ accessToken: 'tok' }) } }));

beforeEach(() => { vi.resetModules(); });

describe('round 39 Kalachakra', () => {
  it('passes the Kalachakra Dasha through even when sign Dashas need a birth time', async () => {
    const kalachakra = { group: 'apasavya', nakshatra: 4, pada: 2, deha: 9, jeeva: 8, periods: [{ sign: 8, lord: 'mars', years: 7, start: '2000-01-01T00:00:00Z', end: '2004-09-30T00:00:00Z', gati: null, jeeva: true, sub: [] }], keys: ['kalachakra.intro'] };
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ success: true, timeAccuracy: 'unknown', dashas: null, kalachakra }), { status: 200, headers: { 'Content-Type': 'application/json' } })));
    const api = await import('../jyotishApi');
    const r = await api.getSignDashas('p1');
    expect(r.dashas).toBeNull();
    expect(r.kalachakra?.periods[0].sign).toBe(8);
  });
});
