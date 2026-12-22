/** Jyotish Mitra round 47 — this year, month by month, in the full report. */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'https://api.test' }));
vi.mock('../../store/authStore', () => ({ useAuthStore: { getState: () => ({ accessToken: 'tok' }) } }));

beforeEach(() => { vi.resetModules(); });

describe('round 47 year ahead', () => {
  it('asks for twelve months from the date at the place, and returns them', async () => {
    const yearAhead = {
      from: '2026-12-01', to: '2027-11-30', timeZone: 'Asia/Kolkata',
      months: [{ month: '2026-12', from: '2026-12-01', to: '2026-12-31', score: 55, lean: 'mixed', dasha: null, dashaChanges: [], mudda: null, events: [], saturn: null, areas: [], bestDays: [], gentleDays: [], tip: { planet: 'saturn', key: 'yearahead.tip.saturn' }, keys: [] }],
      summary: { areas: [], bestMonths: [], gentleMonths: [] },
      keys: ['yearahead.intro'],
    };
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true, timeAccuracy: 'exact', yearAhead }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const api = await import('../jyotishApi');
    const y = await api.getYearAhead('p1', '2026-12-22', { label: 'Hyderabad', latitude: 17.39, longitude: 78.49, timeZone: 'Asia/Kolkata' });
    const url = String((fetchMock.mock.calls[0] as unknown[])[0]);
    expect(url).toContain('/jyotish/profiles/p1/year-ahead?date=2026-12-22');
    expect(url).toContain('tz=Asia%2FKolkata');
    expect(y.months[0].month).toBe('2026-12');
    expect(y.keys).toEqual(['yearahead.intro']);
  });

  it('names months and writes sky events in plain words', async () => {
    const { monthName, eventLine } = await import('../../components/jyotish/YearAheadReport');
    expect(monthName('2027-03')).toMatch(/March 2027/);
    expect(eventLine({ kind: 'ingress', date: '2027-06-03', graha: 'saturn', toSign: 1, houseFromMoon: 5, eclipse: null, visibleHere: null, key: 'yearahead.event.ingress.saturn', gocharKey: 'gochar.saturn.5' }))
      .toMatch(/Saturn moves into Mesha, your 5th house from the Moon/);
    expect(eventLine({ kind: 'eclipse', date: '2027-02-06', graha: null, toSign: null, houseFromMoon: null, eclipse: 'solar', visibleHere: false, key: 'yearahead.event.eclipse.solar', gocharKey: null }))
      .toMatch(/Solar eclipse \(not seen from your place\)/);
  });
});
