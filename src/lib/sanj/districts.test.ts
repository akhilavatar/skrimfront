import { describe, expect, it } from 'vitest';
import { DISTRICT_NAMES, districtInfo, districtOf, districtFirst } from './districts';

/** stars for region 1 as a string, one digit per mission */
const region1 = (stars: string) => (n: number) => Number(stars[n - 1] || 0);

describe('Sanjeevani districts', () => {
  it('10 made-up names for each of the 10 regions, none repeated', () => {
    expect(DISTRICT_NAMES.length).toBe(10);
    for (const r of DISTRICT_NAMES) expect(r.length).toBe(10);
    const all = DISTRICT_NAMES.flat();
    expect(new Set(all).size).toBe(all.length);
  });
  it('missions 1-100 are district 1, 101 is district 2, 1,001 is region 2 district 1', () => {
    expect(districtOf(1)).toBe(1); expect(districtOf(100)).toBe(1); expect(districtOf(101)).toBe(2); expect(districtOf(1001)).toBe(1);
    expect(districtFirst(2, 3)).toBe(1201);
  });
  it('a district goes from abandoned to contested, secured, recovering and rebuilt', () => {
    expect(districtInfo(region1(''), 1, 1).state).toBe('abandoned');
    expect(districtInfo(region1('3'), 1, 1).state).toBe('contested');
    expect(districtInfo(region1('1'.repeat(100)), 1, 1).state).toBe('secured');
    expect(districtInfo(region1('2'.repeat(100)), 1, 1).state).toBe('recovering');
    expect(districtInfo(region1('3'.repeat(100)), 1, 1).state).toBe('rebuilt');
    expect(districtInfo(region1('3'.repeat(100)), 1, 2).state).toBe('abandoned');
  });
});
