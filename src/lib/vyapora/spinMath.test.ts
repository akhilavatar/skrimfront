import { describe, it, expect } from 'vitest';
import { wrapIndex, frameAfterDrag, pinchScale } from './spinMath';

describe('3D round V2 — spin viewer', () => {
  it('wraps frames round', () => {
    expect(wrapIndex(24, 24)).toBe(0);
    expect(wrapIndex(-1, 24)).toBe(23);
  });
  it('turns once for a drag across the whole picture', () => {
    expect(frameAfterDrag(0, 300, 300, 24)).toBe(0);
    expect(frameAfterDrag(0, 150, 300, 24)).toBe(12);
    expect(frameAfterDrag(5, -25, 300, 24)).toBe(7);
  });
  it('keeps zoom between 1x and 3x', () => {
    expect(pinchScale(1, 100, 50)).toBe(1);
    expect(pinchScale(1, 100, 200)).toBe(2);
    expect(pinchScale(2, 100, 400)).toBe(3);
  });
});
