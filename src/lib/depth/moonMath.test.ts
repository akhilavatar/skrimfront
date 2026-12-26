import { describe, it, expect } from 'vitest';
import { litPath } from './moonMath';

describe('2.5D round 4 — Moon phase path', () => {
  it('lights the right side while waxing and the left while waning', () => {
    expect(litPath(50, 50, 40, 30)).toContain('A40 40 0 0 1 50 90');
    expect(litPath(50, 50, 40, 300)).toContain('A40 40 0 0 0 50 90');
  });
  it('bulges the terminator the right way', () => {
    expect(litPath(50, 50, 40, 30)).toMatch(/ 0 0 0 50 10 Z$/); // crescent
    expect(litPath(50, 50, 40, 120)).toMatch(/ 0 0 1 50 10 Z$/); // gibbous
    expect(litPath(50, 50, 40, 200)).toMatch(/ 0 0 0 50 10 Z$/); // waning gibbous
    expect(litPath(50, 50, 40, 330)).toMatch(/ 0 0 1 50 10 Z$/); // waning crescent
  });
  it('makes a straight terminator at the quarters', () => {
    expect(litPath(50, 50, 40, 90)).toContain('A0 40');
  });
});
