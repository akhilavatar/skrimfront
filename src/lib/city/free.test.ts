import { describe, expect, it } from 'vitest';
import { FREE_LEVEL, fromText, maxBlocks, openBlocks, toText } from './free';
import { OLD, WATER } from './sim';

describe('Bharat 2047 free city', () => {
  it('opens blocks as you go through the small town', () => {
    expect(openBlocks(0)).toEqual(['h', 's']);
    expect(openBlocks(25)).toEqual(['h', 's', 'c', 'p']);
    expect(openBlocks(999).length).toBe(8);
  });
  it('gives more blocks as you earn stars, up to the whole map', () => {
    expect(maxBlocks(0)).toBe(12);
    expect(maxBlocks(30)).toBe(22);
    expect(maxBlocks(99_999)).toBe(100);
  });
  it('a saved city comes back the same, and never puts a block on water or on old homes', () => {
    const g = FREE_LEVEL.ground.map(() => ''); g[0] = 'h'; g[1] = 's';
    expect(fromText(toText(g))).toEqual(g);
    const bad = 'h'.repeat(100);
    const back = fromText(bad);
    FREE_LEVEL.ground.forEach((v, i) => { if (v === WATER || v === OLD) expect(back[i]).toBe(''); });
    expect(fromText('nonsense')).toEqual(FREE_LEVEL.ground.map(() => ''));
  });
});
