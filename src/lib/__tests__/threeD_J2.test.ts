/** 3D round J2 — the maths behind the 3D zodiac wheel. */
import { describe, it, expect } from 'vitest';
import { houseOfRashi, nakshatraPada, planetLanes, wheelAngleDeg } from '../jyotish3d/wheelMath';

describe('3D round J2', () => {
  it('puts the reference point (Lagna) on the left and counts anticlockwise', () => {
    expect(wheelAngleDeg(100, 100)).toBe(180);
    expect(wheelAngleDeg(130, 100)).toBe(210);
    expect(wheelAngleDeg(70, 100)).toBe(150);
    expect(wheelAngleDeg(5, 350)).toBe(195);
  });

  it('finds Nakshatra and pada at the edges', () => {
    expect(nakshatraPada(0)).toEqual({ nakshatra: 1, pada: 1 });
    expect(nakshatraPada(13.3334)).toEqual({ nakshatra: 2, pada: 1 });
    expect(nakshatraPada(3.34)).toEqual({ nakshatra: 1, pada: 2 });
    expect(nakshatraPada(359.99)).toEqual({ nakshatra: 27, pada: 4 });
  });

  it('gives close planets different lanes, also across 0°', () => {
    const l = planetLanes([{ id: 'sun', lon: 10 }, { id: 'mercury', lon: 13 }, { id: 'venus', lon: 40 }, { id: 'moon', lon: 15 }]);
    expect(l.sun).toBe(0);
    expect(l.mercury).toBe(1);
    expect(l.moon).toBe(2);
    expect(l.venus).toBe(0);
    const w = planetLanes([{ id: 'a', lon: 358 }, { id: 'b', lon: 2 }]);
    expect(w.a === w.b).toBe(false);
  });

  it('counts whole-sign houses from the reference Rashi', () => {
    expect(houseOfRashi(5, 5)).toBe(1);
    expect(houseOfRashi(4, 5)).toBe(12);
    expect(houseOfRashi(1, 10)).toBe(4);
  });
});
