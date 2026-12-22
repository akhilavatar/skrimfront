/** Jyotish Mitra round 48 — time labels in the full report. */
import { describe, it, expect, vi } from 'vitest';

vi.mock('../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'https://api.test' }));
vi.mock('../../store/authStore', () => ({ useAuthStore: { getState: () => ({ accessToken: 'tok' }) } }));

const ui = (_k: string, en: string) => en;

describe('round 48 time labels', () => {
  it('labels whole-life parts, the 100-year parts and the intro', async () => {
    const { reportSpans } = await import('../../components/jyotish/reportSpans');
    const span = reportSpans(ui, null);
    expect(span('planets')).toBe('Whole life');
    expect(span('areas')).toBe('Whole life');
    expect(span('sade_sati')).toBe('Age 0 to 100');
    expect(span('forecast100')).toBe('Age 0 to 100');
    expect(span('intro')).toBeNull();
    expect(span('transits')).toBe('Today');
    expect(span('chakras')).toBe('Today and this year');
  });

  it('dates come from the report data', async () => {
    const { reportSpans } = await import('../../components/jyotish/reportSpans');
    const deep = {
      transits: { at: '2026-12-22T06:00:00Z' },
      varsha: { varshaphal: { year: 2026 } },
      yearAhead: { months: [{ month: '2026-12' }, { month: '2027-11' }] },
    } as never;
    const span = reportSpans(ui, deep);
    expect(span('year_ahead')).toMatch(/^Next 12 months: December 2026 to November 2027$/);
    expect(span('varshaphal')).toBe('Birthday to birthday, 2026–27');
    expect(span('transits')).toMatch(/^Today, .*2026/);
  });

  it('uses the translated words when there are some', async () => {
    const { reportSpans } = await import('../../components/jyotish/reportSpans');
    const span = reportSpans((k, en) => (k === 'ui.span.whole_life' ? 'జీవితమంతా' : en), null);
    expect(span('houses')).toBe('జీవితమంతా');
  });
});
