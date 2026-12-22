/** Jyotish Mitra round 49 — full Learn pages. */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'https://api.test' }));
vi.mock('../../store/authStore', () => ({ useAuthStore: { getState: () => ({ accessToken: 'tok' }) } }));

beforeEach(() => { vi.resetModules(); });

describe('round 49 Learn pages', () => {
  it('loads the Learn groups once for the session', async () => {
    const groups = [{ id: 'nakshatra', titleKey: 'ui.learn.group.nakshatra', topics: [{ id: '1', key: 'learn.nakshatra.1', summaryKey: 'nakshatra.1', chart: 'kundli', facts: [{ label: 'ui.learn.fact.lord', refs: ['learn.graha.ketu'] }] }] }];
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true, groups }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const api = await import('../jyotishApi');
    const a = await api.getLearnGroups();
    const b = await api.getLearnGroups();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toContain('/jyotish/learn');
    expect(a[0].topics[0].facts[0].refs).toEqual(['learn.graha.ketu']);
    expect(b).toBe(a);
  });

  it('"See it in your chart" goes to the reader\'s own Kundli, or today\'s Panchang', async () => {
    const { chartPath, pickProfile } = await import('../../components/jyotish/learnLinks');
    expect(pickProfile([{ id: 'a', relation: 'family' }, { id: 'b', relation: 'self' }])).toBe('b');
    expect(pickProfile([{ id: 'a', relation: 'friend' }])).toBe('a');
    expect(pickProfile([])).toBeNull();
    expect(chartPath('kundli', 'b')).toBe('/jyotish/kundli/b');
    expect(chartPath('doshas', 'b')).toBe('/jyotish/kundli/b/doshas');
    expect(chartPath('dashas', 'b')).toBe('/jyotish/kundli/b/dashas');
    expect(chartPath('more', 'b')).toBe('/jyotish/kundli/b/more');
    expect(chartPath('kundli', null)).toBe('/jyotish');
    expect(chartPath('panchang', null)).toBe('/jyotish/panchang');
  });

  it('turns a linked page key into its address', async () => {
    const { learnKeyParts, GROUP_TITLE } = await import('../../components/jyotish/learnLinks');
    expect(learnKeyParts('learn.nakshatra.4')).toEqual(['nakshatra', '4']);
    expect(learnKeyParts('learn.varga.D9')).toEqual(['varga', 'D9']);
    expect(learnKeyParts('graha.sun')).toBeNull();
    expect(Object.keys(GROUP_TITLE)).toHaveLength(12);
  });
});
