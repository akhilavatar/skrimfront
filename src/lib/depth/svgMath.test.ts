import { describe, it, expect } from 'vitest';
import { polar, ringSlice, screenAngle, shortestTurn, slowDown, norm360 } from './svgMath';

describe('2.5D round 1 — drawing maths', () => {
  it('puts 0° on the right and 90° at the top', () => {
    const [x0, y0] = polar(100, 100, 50, 0);
    expect(x0).toBeCloseTo(150);
    expect(y0).toBeCloseTo(100);
    const [x1, y1] = polar(100, 100, 50, 90);
    expect(x1).toBeCloseTo(100);
    expect(y1).toBeCloseTo(50);
  });
  it('draws a closed ring slice', () => {
    const p = ringSlice(100, 100, 40, 60, 0, 30);
    expect(p.startsWith('M160 100')).toBe(true);
    expect(p.endsWith('Z')).toBe(true);
  });
  it('uses the large arc flag only past 180°', () => {
    expect(ringSlice(0, 0, 1, 2, 0, 90)).toContain(' 0 0 0 ');
    expect(ringSlice(0, 0, 1, 2, 0, 270)).toContain(' 0 1 0 ');
  });
  it('measures the drag angle clockwise on screen', () => {
    expect(screenAngle(0, 0, 10, 0)).toBeCloseTo(0);
    expect(screenAngle(0, 0, 0, 10)).toBeCloseTo(90);
  });
  it('takes the shortest way round', () => {
    expect(shortestTurn(350, 10)).toBeCloseTo(20);
    expect(shortestTurn(10, 350)).toBeCloseTo(-20);
    expect(shortestTurn(-170, 170)).toBeCloseTo(-20);
  });
  it('slows a flick down and stops it', () => {
    expect(slowDown(0.4, 260)).toBeCloseTo(0.2);
    expect(slowDown(0.005, 260)).toBe(0);
  });
  it('wraps angles', () => {
    expect(norm360(-30)).toBe(330);
    expect(norm360(725)).toBe(5);
  });
});
