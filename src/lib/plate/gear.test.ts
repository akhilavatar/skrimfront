import { describe, expect, it } from 'vitest';
import { carefulInputs, replay, result, tipOf, type PlateDef } from './sim';
import { getPlate } from './levels';
import { outfitOpen, OUTFITS, plateOpen, withGear } from './gear';

const meat: PlateDef = { ...getPlate(200), dishes: (['rice', 'fish', 'roti', 'kebab', 'dal'] as const).map((kind, i) => ({ kind, at: 1.5 + i * 1.2 })), goal: { kind: 'set', dishes: ['fish', 'kebab'] } };

describe('Shaadi Plate Stack plates, outfits and veg only', () => {
  it('veg only swaps non-veg dishes for veg twins and the plate plays exactly the same', () => {
    const veg = withGear(meat, { plate: 'steel', outfit: 'kurta', vegOnly: true }, 0);
    expect(veg.dishes.map((d) => d.kind)).toEqual(['rice', 'kathal', 'roti', 'harakebab', 'dal']);
    const run = carefulInputs(meat);
    const a = result(meat, run.state), b = result(veg, replay(veg, run.inputs));
    expect(b).toEqual(a);
    expect(a.won).toBe(true);
  });
  it('plates and outfits open as you finish plates; the daily plate keeps the steel plate', () => {
    expect(plateOpen('steel', 0)).toBe(true);
    expect(plateOpen('dessert', 499)).toBe(false);
    expect(withGear(meat, { plate: 'thali', outfit: 'kurta', vegOnly: false }, 1000).plate).toBe('thali');
    expect(withGear(meat, { plate: 'thali', outfit: 'kurta', vegOnly: false }, 10).plate).toBe('steel');
    expect(withGear(meat, { plate: 'thali', outfit: 'kurta', vegOnly: false }, 1000, true).plate).toBe('steel');
    expect(OUTFITS.filter((o) => outfitOpen(o, 0)).length).toBe(1);
  });
  it('a paper plate tips sooner than steel', () => {
    expect(tipOf({ ...meat, plate: 'paper' }, 20)).toBeGreaterThan(tipOf(meat, 20));
  });
});
