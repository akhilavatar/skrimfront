import { describe, expect, it } from 'vitest';
import { act, COST, endDay, newState, WELL_USE, type SeasonDef } from './sim';
import { check } from './checker';
import { HAND_MADE, heatFor, rainFor } from './seasons';

const base: SeasonDef = { id: 1, name: 't', region: 1, kind: 'kharif', days: 40, layout: ['FFG'], rain: new Array(40).fill(0), seeds: { jowar: 2 }, stock: { drip: 1 }, goal: { type: 'harvest', kg: 1 }, start: { water: 40, food: 50, life: 50 }, well: 50 };

describe('Mitti water and weather', () => {
  it('a bund keeps more of the rain in the plot', () => {
    const wet: SeasonDef = { ...base, rain: new Array(40).fill(6) };
    const s = newState(wet);
    expect(act(s, wet, { type: 'bund', i: 0 })).toBe(true);
    for (let d = 0; d < 3; d++) endDay(s, wet);
    expect(s.tiles[0].water).toBeGreaterThan(s.tiles[1].water);
  });

  it('a farm pond on grass catches rain, and watering uses it before the well', () => {
    const wet: SeasonDef = { ...base, rain: new Array(40).fill(10) };
    const s = newState(wet);
    expect(act(s, wet, { type: 'dig', i: 0 })).toBe(false); // only on grass
    expect(act(s, wet, { type: 'dig', i: 2 })).toBe(true);
    expect(s.tiles[2].kind).toBe('pond');
    endDay(s, wet);
    expect(s.pond).toBeGreaterThan(5);
    const well = s.well, pond = s.pond;
    s.tiles[0].water = 10;
    act(s, wet, { type: 'water', i: 0 });
    expect(s.well).toBe(well);
    expect(s.pond).toBe(pond - WELL_USE);
  });

  it('a drip line waters its plot every day with no work, and uses little water', () => {
    const s = newState(base);
    expect(act(s, base, { type: 'drip', i: 0 })).toBe(true);
    expect(act(s, base, { type: 'drip', i: 1 })).toBe(false); // only one kit
    const well = s.well;
    for (let d = 0; d < 5; d++) endDay(s, base);
    expect(s.tiles[0].water).toBeGreaterThan(s.tiles[1].water + 15);
    expect(well - s.well).toBeLessThan(WELL_USE * 2);
  });

  it('heat-wave days dry the soil faster', () => {
    const hot: SeasonDef = { ...base, heat: new Array(40).fill(1) };
    const a = newState(hot), b = newState(base);
    for (let d = 0; d < 4; d++) { endDay(a, hot); endDay(b, base); }
    expect(a.tiles[0].water).toBeLessThan(b.tiles[0].water);
  });

  it('heat waves come in summer and in long monsoon breaks; the same seed gives the same weather', () => {
    const rain = rainFor('zaid', 30, 3);
    expect(heatFor('zaid', rain, 3).reduce((x, y) => x + y, 0)).toBeGreaterThan(0);
    expect(heatFor('zaid', rain, 3)).toEqual(heatFor('zaid', rain, 3));
    expect(COST.dig).toBeGreaterThan(COST.bund);
  });

  it('every hand-made season, the water ones too, can be won', () => {
    for (const season of HAND_MADE) expect(check(season).ok, `season ${season.id}`).toBe(true);
  });
});
