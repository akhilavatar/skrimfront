/** 3D round J8 — the Nakshatra main stars: 27 of them, in order, near the ecliptic. */
import { describe, it, expect } from 'vitest';
import { eclipticLatitude, eclipticToRaDec, raDecVec, YOGATARAS } from '../jyotish3d/starData';

describe('3D round J8', () => {
  it('has one star per Nakshatra, in order', () => {
    expect(YOGATARAS.map((s) => s.nakshatra)).toEqual(Array.from({ length: 27 }, (_, i) => i + 1));
  });
  it('well-known stars sit where expected against the ecliptic', () => {
    const lat = (n: number) => { const s = YOGATARAS[n - 1]; return eclipticLatitude(s.raH, s.decD); };
    expect(Math.abs(lat(10))).toBeLessThan(0.7);   // Regulus, almost on it
    expect(Math.abs(lat(14) + 2.05)).toBeLessThan(0.3); // Spica, about 2° south
    expect(Math.abs(lat(4) + 5.47)).toBeLessThan(0.3);  // Aldebaran, about 5.5° south
    expect(Math.abs(lat(18) + 4.57)).toBeLessThan(0.3); // Antares, about 4.6° south
    for (let n = 1; n <= 27; n++) expect(Math.abs(lat(n))).toBeLessThan(32);
  });
  it('the ecliptic meets the equator at 0° and peaks at 23.4° north at 90°', () => {
    expect(eclipticToRaDec(0).decD).toBeCloseTo(0, 6);
    expect(eclipticToRaDec(90).decD).toBeCloseTo(23.4393, 3);
    expect(eclipticToRaDec(90).raH).toBeCloseTo(6, 6);
    const v = raDecVec(6, 0);
    expect(v[2]).toBeCloseTo(-1, 9);
  });
});
