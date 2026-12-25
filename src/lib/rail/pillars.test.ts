import { describe, expect, it } from 'vitest';
import { PILLAR_HEIGHT, pillarFeatures, squareAround } from './pillars';

describe('Skrim Rail 3D pillars (round R1)', () => {
  it('makes a closed square of the right size', () => {
    const r = squareAround(77, 28, 500);
    expect(r).toHaveLength(5);
    expect(r[0]).toEqual(r[4]);
    // 1000 m tall in latitude ≈ 0.00904°
    expect(r[2][1] - r[0][1]).toBeCloseTo(1000 / 110574, 6);
    // wider in degrees of longitude than latitude away from the equator
    expect(r[1][0] - r[0][0]).toBeGreaterThan(r[2][1] - r[0][1]);
  });
  it('ends stand tallest, the next station is lit, unplaced stations are skipped', () => {
    const f = pillarFeatures([
      { code: 'A', name: 'A', lat: 20, lon: 75 },
      { code: 'X', name: 'X', lat: null, lon: null },
      { code: 'B', name: 'B', lat: 21, lon: 76 },
      { code: 'C', name: 'C', lat: 22, lon: 77 },
      { code: 'D', name: 'D', lat: 23, lon: 78 },
    ], 'C');
    expect(f.map((x: any) => x.properties.kind)).toEqual(['end', 'stop', 'next', 'end']);
    expect(f[0].properties.h).toBe(PILLAR_HEIGHT.end);
  });
});

describe('Skrim Rail 3D hills credit (round R5)', () => {
  it('a credit line from settings cannot add HTML to the map', async () => {
    const { escapeHtml } = await import('./pillars');
    expect(escapeHtml('© DEM <b>"x"</b> & y')).toBe('© DEM &lt;b&gt;&quot;x&quot;&lt;/b&gt; &amp; y');
  });
});
