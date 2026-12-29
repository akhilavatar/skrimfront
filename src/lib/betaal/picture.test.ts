import { describe, expect, it } from 'vitest';
// the rules live in pictureRules.ts (picture.ts re-exports them and adds the look at the phone)
import { autoAfterSlow, decidePicture, effectsFor, LIGHTER_ORDER, loadPicture, loadPictureAuto, nextLighter, savePicture, savePictureAuto, stepsAfterCheck, type Effects, type PictureEnv } from './pictureRules';

// a small stand-in for the browser's storage
const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => { store.set(k, String(v)); },
  removeItem: (k: string) => { store.delete(k); },
  clear: () => store.clear(),
  key: () => null,
  length: 0,
} as Storage;

const strong: PictureEnv = { can3d: true, reduced: false, guess: 'high', saved: null };

describe('Vikram aur Betaal picture setting', () => {
  it('Automatic gives 3D only to a strong phone that can draw 3D', () => {
    expect(decidePicture('auto', strong)).toBe('high');
    expect(decidePicture('auto', { ...strong, guess: 'medium' })).toBe('simple');
    expect(decidePicture('auto', { ...strong, guess: 'low' })).toBe('simple');
    expect(decidePicture('auto', { ...strong, can3d: false })).toBe('simple');
    expect(decidePicture('auto', { ...strong, reduced: true })).toBe('simple');
  });
  it('Automatic never goes above the last speed check', () => {
    expect(decidePicture('auto', { ...strong, saved: 'high' })).toBe('high');
    expect(decidePicture('auto', { ...strong, saved: 'medium' })).toBe('medium');
    expect(decidePicture('auto', { ...strong, saved: 'simple' })).toBe('simple');
  });
  it('Medium and High chosen by hand still need 3D; Simple is always the drawing', () => {
    expect(decidePicture('high', { ...strong, guess: 'low', saved: 'simple' })).toBe('high');
    expect(decidePicture('medium', strong)).toBe('medium');
    expect(decidePicture('high', { ...strong, can3d: false })).toBe('simple');
    expect(decidePicture('medium', { ...strong, can3d: false })).toBe('simple');
    expect(decidePicture('simple', strong)).toBe('simple');
  });
  it('remembers the setting, and choosing again forgets the speed check', () => {
    store.clear();
    expect(loadPicture()).toBe('auto');
    savePictureAuto('medium');
    expect(loadPictureAuto()).toBe('medium');
    expect(decidePicture(loadPicture(), { ...strong, saved: loadPictureAuto() })).toBe('medium');
    savePicture('high');
    expect(loadPicture()).toBe('high');
    expect(loadPictureAuto()).toBe(null);
    store.set('betaal_picture_v1', 'ultra');
    expect(loadPicture()).toBe('auto');
    store.set('betaal_picture_auto_v1', 'nope');
    expect(loadPictureAuto()).toBe(null);
    savePicture('simple');
    expect(decidePicture(loadPicture(), strong)).toBe('simple');
  });
  it('the speed check steps once when slow, twice when far too slow', () => {
    // Vanara Veer's numbers: 50 frames a second to pass, under 40 is far too slow
    expect(stepsAfterCheck(50, 50, 40)).toBe(0);
    expect(stepsAfterCheck(60, 50, 40)).toBe(0);
    expect(stepsAfterCheck(49, 50, 40)).toBe(1);
    expect(stepsAfterCheck(39, 50, 40)).toBe(2);
    expect(autoAfterSlow(false)).toBe('medium');
    expect(autoAfterSlow(true)).toBe('simple');
  });
});

describe('Vikram aur Betaal 3D lighter order', () => {
  const run = (e: Effects | null) => { const out: string[] = []; while (e) { const n = nextLighter(e); if (!n) break; out.push(n.drop); e = n.after; } return out; };
  it('High drops depth of field, moonbeams, the real mirror, shadows, then bloom', () => {
    expect(LIGHTER_ORDER.join()).toBe('dof,moonbeams,reflection,shadows,bloom');
    expect(run(effectsFor('high')).join()).toBe('dof,moonbeams,reflection,shadows,bloom');
  });
  it('Medium has only moonbeams and bloom to drop', () => {
    expect(run(effectsFor('medium')).join()).toBe('moonbeams,bloom');
  });
  it('the mirror becomes faked, not gone, and nothing is left at the end', () => {
    const n = nextLighter({ dof: false, moonbeams: false, reflection: 'real', shadows: true, bloom: true });
    expect(n?.drop).toBe('reflection');
    expect(n?.after.reflection).toBe('faked');
    expect(n?.after.shadows).toBe(true);
    expect(nextLighter({ dof: false, moonbeams: false, reflection: 'faked', shadows: false, bloom: false })).toBe(null);
  });
});
