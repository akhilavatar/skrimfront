import { describe, it, expect } from 'vitest';
import { cleanStickers3D, planePoint, STICKER_3D_IDS, STICKER_3D_META } from './stickerList';

describe('3D round S1 — stickers', () => {
  it('has 12 stickers, each with a label and an emoji', () => {
    expect(STICKER_3D_IDS).toHaveLength(12);
    for (const id of STICKER_3D_IDS) {
      expect(STICKER_3D_META[id].label).toBeTruthy();
      expect(STICKER_3D_META[id].emoji).toBeTruthy();
    }
  });
  it('keeps known stickers only, at most 3, inside limits', () => {
    const out = cleanStickers3D([
      { id: 'diya', x: 120, y: -5, size: 9, spin: true },
      { id: 'unknown', x: 1, y: 1, size: 1 },
      { id: 'kite', x: 10, y: 10, size: 1 },
      { id: 'chai', x: 10, y: 10, size: 1 },
      { id: 'heart', x: 10, y: 10, size: 1 },
    ]);
    expect(out.map((s) => s.id)).toEqual(['diya', 'kite', 'chai']);
    expect(out[0]).toEqual({ id: 'diya', x: 100, y: 0, size: 2, spin: true });
  });
  it('maps the corners of the Spark onto the plane', () => {
    expect(planePoint(0, 0, 2, 3)).toEqual([-2, 3]);
    expect(planePoint(100, 100, 2, 3)).toEqual([2, -3]);
    expect(planePoint(50, 50, 2, 3)).toEqual([0, 0]);
  });
});
