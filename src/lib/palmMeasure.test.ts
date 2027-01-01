import { describe, expect, it } from 'vitest';
import { measuresFrom } from './palmMeasure';

/** A flat synthetic right hand in metres: palm 10 cm long, knuckles 7 cm apart. */
function hand({ middle = 0.08, index = 0.072, ring = 0.076, knuckles = 0.07 } = {}) {
  const p = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0, visibility: 1 }));
  const mcpX = [-knuckles / 2, -knuckles / 6, knuckles / 6, knuckles / 2]; // index, middle, ring, little
  const base = [5, 9, 13, 17];
  const len = [index, middle, ring, 0.06];
  base.forEach((b, f) => {
    for (let j = 0; j < 4; j += 1) p[b + j] = { x: mcpX[f], y: -0.1 - (len[f] * j) / 3, z: 0, visibility: 1 };
  });
  p[0] = { x: -knuckles / 6, y: 0, z: 0, visibility: 1 }; // wrist under the middle finger
  for (let j = 1; j <= 4; j += 1) p[j] = { x: -knuckles / 2 - 0.02 * j, y: -0.02 * j, z: 0, visibility: 1 };
  return p;
}

describe('palm measuring', () => {
  it('works out the three ratios from the 21 points', () => {
    const m = measuresFrom(hand());
    expect(m.palmRatio).toBeCloseTo(0.1 / (0.07 * 1.25), 2);
    expect(m.fingerRatio).toBeCloseTo(0.8, 2);
    expect(m.indexRing).toBeCloseTo(0.072 / 0.076, 2);
  });

  it('longer fingers raise the finger ratio; a longer index raises index-to-ring', () => {
    expect(measuresFrom(hand({ middle: 0.09 })).fingerRatio).toBeGreaterThan(measuresFrom(hand()).fingerRatio);
    expect(measuresFrom(hand({ index: 0.08 })).indexRing).toBeGreaterThan(1);
  });
});
