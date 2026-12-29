import { describe, expect, it } from 'vitest';
import { cameraDistance, decideScamPicture, SCAM_LIGHTER_ORDER, scamEffectsFor, scamNextLighter, screenTexture, type ScamEffects } from './picture';

describe('UPI Scam Buster round 6: the 3D picture for good phones', () => {
  it('gives 3D only when chosen and the phone can draw it; light mode always wins', () => {
    expect(decideScamPicture('flat', { can3d: true, light: false })).toBe('flat');
    expect(decideScamPicture('high', { can3d: true, light: false })).toBe('high');
    expect(decideScamPicture('medium', { can3d: true, light: false })).toBe('medium');
    expect(decideScamPicture('high', { can3d: false, light: false })).toBe('flat');
    expect(decideScamPicture('high', { can3d: true, light: true })).toBe('plain');
  });

  it('switches effects off heaviest first until nothing is left', () => {
    let e: ScamEffects = scamEffectsFor('high');
    const dropped: string[] = [];
    for (let n = scamNextLighter(e); n; n = scamNextLighter(e)) { dropped.push(n.drop); e = n.after; }
    expect(dropped).toEqual([...SCAM_LIGHTER_ORDER]);
    expect(e).toEqual({ dof: false, beams: false, reflection: 'faked', shadows: false, bloom: false });
    // 3D (not best) starts lighter: no depth of field, no shadows, the faint streak
    expect(scamEffectsFor('medium')).toEqual({ dof: false, beams: true, reflection: 'faked', shadows: false, bloom: true });
  });

  it('keeps the phone in view on tall phones and wide computers', () => {
    const t = Math.tan((32 * Math.PI) / 360);
    for (const aspect of [0.45, 0.6, 1, 1.8]) {
      const d = cameraDistance(aspect, 32, { w: 1, h: 1.5 });
      expect(1.5 / (2 * d * t)).toBeLessThanOrEqual(0.7801);
      expect(1 / (2 * d * t * aspect)).toBeLessThanOrEqual(0.7001);
    }
  });

  it('draws the screen sharper on 3D best, within a fixed size', () => {
    expect(screenTexture('high', 3).scale).toBeLessThanOrEqual(2.5);
    expect(screenTexture('medium', 3).scale).toBeLessThanOrEqual(1.75);
    expect(screenTexture('high', 1).scale).toBeGreaterThan(screenTexture('medium', 1).scale);
    expect(screenTexture('high', 1).h / screenTexture('high', 1).w).toBe(2);
  });
});
