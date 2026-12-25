/** 3D round J1 — each section remembers its own 2D/3D choice, with its own starting default. */
import { describe, it, expect, beforeEach } from 'vitest';
import { prefers3D, setPrefers3D } from '../../components/jyotish/Scene3D';

describe('3D round J1', () => {
  beforeEach(() => { localStorage.clear(); });

  it('uses the section default until the person chooses', () => {
    expect(prefers3D('skrim_rail_3d', false)).toBe(false);
    expect(prefers3D('skrim_jyotish_3d', true)).toBe(true);
    expect(prefers3D()).toBe(true);
  });

  it('keeps each section apart', () => {
    setPrefers3D(true, 'skrim_rail_3d');
    setPrefers3D(false);
    expect(prefers3D('skrim_rail_3d', false)).toBe(true);
    expect(prefers3D()).toBe(false);
  });
});
