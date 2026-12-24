import { describe, expect, it } from 'vitest';
import { act, addBankSeeds, BULLOCK_PLOUGHS, endDay, newState, SEED_KG, WORK_PER_DAY, type SeasonDef } from './sim';
import { getSeason } from './seasons';
import { kitFor, unlockAt } from './maker';

const farm = (animals: SeasonDef['animals'], extra: Partial<SeasonDef> = {}): SeasonDef => ({ id: 9, name: 't', region: 1, kind: 'kharif', days: 30, layout: ['FFFFFF', 'GG.H.T'], rain: new Array(30).fill(3), seeds: { jowar: 6 }, stock: { fodder: 4 }, animals, goal: { type: 'harvest', kg: 1 }, start: { water: 60, food: 60, life: 50 }, well: 100, ...extra });

describe('Mitti animals and seeds', () => {
  it('fed bullocks plough plots without using your work', () => {
    const season = farm({ bullock: 1 });
    const s = newState(season);
    for (let i = 0; i < BULLOCK_PLOUGHS; i++) expect(act(s, season, { type: 'plough', i })).toBe(true);
    expect(s.work).toBe(WORK_PER_DAY);
    act(s, season, { type: 'plough', i: 4 });
    expect(s.work).toBe(WORK_PER_DAY - 1);
  });

  it('a fed cow gives dung and milk; hungry animals give nothing until fed again', () => {
    const season = farm({ cow: 1 });
    const s = newState(season);
    endDay(s, season); endDay(s, season);
    expect(s.stock.dung).toBe(1);
    expect(s.extra).toBeGreaterThan(0);
    const before = s.extra;
    endDay(s, season); endDay(s, season);
    expect(s.extra).toBe(before); // hungry now
    expect(act(s, season, { type: 'feed' })).toBe(true);
    expect(act(s, season, { type: 'feed' })).toBe(false); // once a day is enough
    endDay(s, season);
    expect(s.extra).toBeGreaterThan(before);
  });

  it('hens pick pests off the crops', () => {
    const season = farm({ hen: 4 });
    const s = newState(season);
    s.tiles[0].pest = 40;
    endDay(s, season);
    expect(s.tiles[0].pest).toBeLessThan(40);
  });

  it('kept seed goes to the seed bank and comes back next season', () => {
    const season = farm({});
    const s = newState(season);
    expect(act(s, season, { type: 'saveSeed', crop: 'jowar' })).toBe(false);
    s.store.jowar = SEED_KG + 2;
    expect(act(s, season, { type: 'saveSeed', crop: 'jowar' })).toBe(true);
    expect(s.saved.jowar).toBe(1);
    expect(s.store.jowar).toBe(2);
    const next = newState(season);
    const took = addBankSeeds(next, season, { jowar: 7, tur: 2, bajra: 1 });
    expect(took).toEqual({ jowar: 4, tur: 2, bajra: 1 });
    expect(next.seeds.jowar).toBe(10);
  });

  it('animals join the family farm as unlocks: a cow first, then bullocks, hens, goats and bees', () => {
    expect(unlockAt(2)).toEqual({ kind: 'animal', animal: 'cow' });
    expect(kitFor(30).animals.cow).toBe(undefined);
    expect(kitFor(31).animals.cow).toBe(1);
    expect(kitFor(1000).animals).toEqual({ cow: 2, bullock: 1, hen: 8, goat: 2, bees: 1 });
    expect(getSeason(31).meta?.newThing).toContain('cow');
    expect(getSeason(500).animals?.bees).toBe(1);
  });
});
