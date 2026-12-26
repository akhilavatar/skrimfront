import { describe, it, expect } from 'vitest';
import { decorationsFromSpark, legacyFieldsFromDecorations } from '../sparkDecorations';

describe('3D round S1 — 3D stickers and frame in Spark decorations', () => {
  it('sends 3D stickers and the frame, and reads them back for viewers', () => {
    const d = decorationsFromSpark({ type: 'image', stickers3d: [{ id: 'diya', x: 26, y: 28, size: 1, spin: true }, { id: 'nope', x: 1, y: 1, size: 1 }], frame3d: 'gold' })!;
    expect(d.sticker3d).toEqual([{ id: 'diya', x: 26, y: 28, size: 1, spin: true }]);
    expect(d.frame3d).toBe('gold');
    const back = legacyFieldsFromDecorations(d) as any;
    expect(back.stickers3d).toEqual(d.sticker3d);
    expect(back.frame3d).toBe('gold');
  });
  it('drops an unknown frame', () => {
    expect(decorationsFromSpark({ type: 'text', frame3d: 'glitter' })).toBeUndefined();
  });
});
