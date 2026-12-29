import { describe, expect, it } from 'vitest';
import { advanceDay, applyTool, CATCH_UP_DAYS, catchUp, harvest, newFarm, normalizeFarm, sow, till, water, WORLD_DAY_MS } from './farm';
import { CROPS } from './crops';

describe('Kheti Duniya farming by hand', () => {
  it('needs a prepared bed and a seed to sow', () => {
    const f = newFarm(0);
    expect(sow(f, 0, 'jowar').key).toBe('r_tillFirst');
    expect(till(f, 0).ok).toBe(true);
    const before = f.seeds.jowar;
    expect(sow(f, 0, 'jowar').ok).toBe(true);
    expect(f.seeds.jowar).toBe(before - 1);
    expect(sow(f, 0, 'bajra').key).toBe('r_hasPlant');
    till(f, 1);
    expect(sow(f, 1, 'rice').key).toBe('r_noSeed');
  });

  it('grows a watered crop until it is ripe, then harvests grain and seed', () => {
    const f = newFarm(0);
    till(f, 0); sow(f, 0, 'bajra');
    let days = 0;
    while ((f.beds[0].plant?.growth ?? 1) < 1 && days < 100) { if (f.beds[0].water < 40) water(f, 0); f.beds[0].weeds = 0; advanceDay(f); days++; }
    expect(days).toBe(CROPS.bajra.days);
    const seedsBefore = f.seeds.bajra ?? 0;
    const r = harvest(f, 0);
    expect(r.ok).toBe(true);
    expect(f.store.bajra).toBeGreaterThan(0);
    expect(f.seeds.bajra).toBe(seedsBefore + 2);
    expect(f.beds[0].plant).toBeNull();
    expect(f.beds[0].last).toBe('bajra');
  });

  it('stops a thirsty plant but never kills it', () => {
    const f = newFarm(0);
    till(f, 0); sow(f, 0, 'jowar');
    f.beds[0].water = 0;
    for (let k = 0; k < 200; k++) advanceDay(f);
    const p = f.beds[0].plant!;
    expect(p).not.toBeNull();
    expect(p.thirsty).toBe(true);
    expect(p.growth).toBe(0);
    expect(p.health).toBeGreaterThanOrEqual(0.4);
    water(f, 0);
    expect(p.thirsty).toBe(false);
  });

  it('catches up at most 18 world days, however long you were away', () => {
    const f = newFarm(0);
    expect(catchUp(f, WORLD_DAY_MS * 2.5)).toBe(2);
    expect(f.day).toBe(2);
    const g = newFarm(0);
    expect(catchUp(g, WORLD_DAY_MS * 1000)).toBe(CATCH_UP_DAYS);
    expect(g.tick).toBe(WORLD_DAY_MS * 1000);
    expect(catchUp(g, WORLD_DAY_MS * 1000 + 10)).toBe(0);
  });

  it('gives less for the same crop again and more for grain after a pulse', () => {
    const f = newFarm(0);
    f.beds[0].plant = { crop: 'jowar', growth: 1, health: 1, thirsty: false };
    f.beds[1].plant = { crop: 'jowar', growth: 1, health: 1, thirsty: false }; f.beds[1].last = 'jowar';
    f.beds[2].plant = { crop: 'jowar', growth: 1, health: 1, thirsty: false }; f.beds[2].last = 'tur';
    harvest(f, 0); const plain = f.store.jowar;
    harvest(f, 1); const again = f.store.jowar - plain;
    harvest(f, 2); const after = f.store.jowar - plain - again;
    expect(again).toBeLessThan(plain);
    expect(after).toBeGreaterThan(plain);
  });

  it('opens a broken save', () => {
    const f = normalizeFarm({ beds: [{ plant: { crop: 'nonsense' }, water: 500 }], seeds: { jowar: 3, nope: 4 } }, 10);
    expect(f.beds.length).toBe(24);
    expect(f.beds[0].plant).toBeNull();
    expect(f.beds[0].water).toBe(100);
    expect(f.seeds).toEqual({ jowar: 3 });
    expect(applyTool(f, 'sow', 1).key).toBe('r_pickSeed');
  });
});
