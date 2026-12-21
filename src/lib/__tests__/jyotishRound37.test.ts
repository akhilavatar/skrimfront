/** Jyotish Mitra round 37 — the Varshaphal call also brings the Tajaka reading. */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'https://api.test' }));
vi.mock('../../store/authStore', () => ({ useAuthStore: { getState: () => ({ accessToken: 'tok' }) } }));

beforeEach(() => { vi.resetModules(); });

const varshaphal = { year: 2026, age: 31, returnUtc: '2026-04-15T01:50:23Z', chart: {}, muntha: { rashi: 9, lord: 'jupiter', houseFromVarshaLagna: 9 } };

describe('round 37 Varshaphal', () => {
  it('returns the chart and the Tajaka reading together', async () => {
    const tajaka = { day: true, muntha: { rashi: 9, house: 9, key: 'tajaka.muntha.house.9' }, yearLord: { lord: 'jupiter', key: 'tajaka.year_lord.jupiter', reason: 'benefic_aspect', candidates: [] } };
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true, varshaphal, tajaka }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const api = await import('../jyotishApi');
    const r = await api.getVarshaphalFull('p1', 2026);
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toContain('/jyotish/profiles/p1/varshaphal?year=2026');
    expect(r.varshaphal.age).toBe(31);
    expect(r.tajaka?.yearLord.lord).toBe('jupiter');
  });

  it('gives a null reading when an older server sends none', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ success: true, varshaphal }), { status: 200, headers: { 'Content-Type': 'application/json' } })));
    const api = await import('../jyotishApi');
    expect((await api.getVarshaphalFull('p1', 2026)).tajaka).toBeNull();
  });
});
