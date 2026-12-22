/** Jyotish Mitra round 45 — the maths behind the 3D views, and the 2D fallback rule. */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { kpParts } from '../jyotish3d/kpMath';
import { LOSHU_ORDER, loShuCounts } from '../jyotish3d/loshuMath';

afterEach(() => { vi.unstubAllGlobals(); });

describe('round 45', () => {
  it('the KP wheel has 249 parts that cover the zodiac without gaps', () => {
    const p = kpParts();
    expect(p).toHaveLength(249);
    expect(p[0]).toMatchObject({ number: 1, start: 0, sign: 1, starLord: 'ketu', subLord: 'ketu' });
    expect(p[248].end).toBeCloseTo(360, 6);
    for (let i = 1; i < p.length; i++) expect(p[i].start).toBeCloseTo(p[i - 1].end, 6);
    // Every part stays inside one sign.
    for (const x of p) expect(Math.floor(x.end / 30 - 1e-9) + 1).toBe(x.sign);
    expect(new Set(p.map((x) => x.sign)).size).toBe(12);
  });

  it('the Lo Shu grid counts the digits of the date of birth', () => {
    expect(LOSHU_ORDER).toEqual([4, 9, 2, 3, 5, 7, 8, 1, 6]);
    const c = loShuCounts('1990-05-15');
    expect(c).toEqual({ 1: 2, 2: 0, 3: 0, 4: 0, 5: 2, 6: 0, 7: 0, 8: 0, 9: 2 });
  });

  it('reduced motion gets the 2D view', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
    const { can3D } = await import('../../components/jyotish/Scene3D');
    expect(can3D()).toBe(false);
  });

  it('the 2D choice is remembered on this device', async () => {
    const { prefers3D, setPrefers3D } = await import('../../components/jyotish/Scene3D');
    setPrefers3D(false);
    expect(prefers3D()).toBe(false);
    setPrefers3D(true);
    expect(prefers3D()).toBe(true);
  });
});
