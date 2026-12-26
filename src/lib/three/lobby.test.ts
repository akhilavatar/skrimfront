import { describe, it, expect } from 'vitest';
import { figureCount, LOBBY_SPOTS } from './lobby';

// lobby.ts imports three; vitest loads it fine without WebGL because only
// the pure helpers are called here.
describe('3D round W1 — World lobby', () => {
  it('draws at most 8 figures, never a negative number', () => {
    expect(figureCount(0)).toBe(0);
    expect(figureCount(3)).toBe(3);
    expect(figureCount(120)).toBe(8);
    expect(figureCount(-2)).toBe(0);
    expect(figureCount(NaN)).toBe(0);
  });
  it('keeps the four places apart on the plaza', () => {
    const spots = Object.values(LOBBY_SPOTS);
    for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) {
      expect(Math.hypot(spots[i][0] - spots[j][0], spots[i][1] - spots[j][1])).toBeGreaterThan(1.2);
    }
    for (const [x, z] of spots) expect(Math.hypot(x, z)).toBeLessThan(3.3);
  });
});
