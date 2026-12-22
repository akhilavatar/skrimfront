/** Jyotish Mitra round 42 — the full PDF fetches every part and still prints when some fail. */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'https://api.test' }));
vi.mock('../../store/authStore', () => ({ useAuthStore: { getState: () => ({ accessToken: 'tok' }) } }));

beforeEach(() => { vi.resetModules(); });

describe('round 42 full report', () => {
  it('a part that fails to load is left out, the rest still comes', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (String(url).includes('/doshas')) {
        return new Response(JSON.stringify({ success: true, timeAccuracy: 'exact', report: { doshas: [{ id: 'mangal', label: 'Mangal', present: true, detail: '', softenedBy: [], keys: ['dosha.mangal.present'] }], weakPlanets: [], notes: [] } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response(JSON.stringify({ success: false, error: 'nope' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
    });
    vi.stubGlobal('fetch', fetchMock);
    const { loadDeep, deepKeys } = await import('../../components/jyotish/ReportDeep');
    const d = await loadDeep('p1', new Date('2026-12-22T00:00:00Z'));
    expect(d.doshas?.doshas[0].present).toBe(true);
    expect(d.nadi).toBeNull();
    expect(d.forecast).toBeNull();
    expect(deepKeys(d, null)).toEqual(['dosha.mangal.present']);
    const urls = fetchMock.mock.calls.map((c) => String((c as unknown[])[0]));
    for (const part of ['/doshas', '/dashas', '/sign-dashas', '/book-extras', '/basics', '/chakras', '/transits', '/varshaphal?year=2026', '/nadi', '/lal-kitab', '/forecast100']) {
      expect(urls.some((u) => u.includes(part)), part).toBe(true);
    }
  });
});
