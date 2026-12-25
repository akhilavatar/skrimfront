import { describe, expect, it } from 'vitest';
import { atan2, cos, hypot, sin } from './dmath';

/** two angles' difference, -pi..pi (pi and -pi are the same direction) */
const ang = (a: number, b: number) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d); };

describe('Sanjeevani same-everywhere maths', () => {
  it('matches Math to 9 decimal places', () => {
    let worst = 0;
    for (let i = -2000; i <= 2000; i++) {
      const a = i * 0.0137;
      worst = Math.max(worst, Math.abs(sin(a) - Math.sin(a)), Math.abs(cos(a) - Math.cos(a)));
      const y = Math.sin(i * 1.7) * (1 + (i % 7)), x = Math.cos(i * 0.9) * (1 + (i % 5));
      if (x === 0 && y === 0) continue;
      worst = Math.max(worst, ang(atan2(y, x), Math.atan2(y, x)), Math.abs(hypot(x, y) - Math.hypot(x, y)));
    }
    for (const [y, x] of [[0, 0], [1, 0], [-1, 0], [0, -1], [0, 1], [1e-9, -1]]) worst = Math.max(worst, ang(atan2(y, x), Math.atan2(y, x)));
    expect(worst).toBeLessThan(1e-9);
  });
});
