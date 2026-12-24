import { describe, expect, it } from 'vitest';
import { act, BREW_DAYS, BREW_DOSES, COST, endDay, newState, SAME_CROP, AFTER_PULSE, WORK_PER_DAY, ZERO_TILL_EXTRA, type SeasonDef } from './sim';
import { check } from './checker';
import { HAND_MADE } from './seasons';

const two: SeasonDef = { id: 1, name: 't', region: 1, kind: 'kharif', days: 60, layout: ['FF'], rain: new Array(60).fill(0), seeds: { jowar: 4, tur: 2 }, stock: { mulch: 3, compost: 2, dung: 1 }, goal: { type: 'harvest', kg: 1 }, start: { water: 60, food: 50, life: 40 }, well: 100 };

describe('Mitti living soil', () => {
  it('mulch keeps soil water in and feeds soil life', () => {
    const s = newState(two);
    act(s, two, { type: 'mulch', i: 0 });
    for (let d = 0; d < 5; d++) endDay(s, two);
    expect(s.tiles[0].water).toBeGreaterThan(s.tiles[1].water);
    expect(s.tiles[0].life).toBeGreaterThan(s.tiles[1].life);
    expect(s.stock.mulch).toBe(2);
  });

  it('compost feeds the soil', () => {
    const s = newState(two);
    act(s, two, { type: 'compost', i: 0 });
    expect(s.tiles[0].food).toBeGreaterThan(s.tiles[1].food + 15);
  });

  it('jeevamrut ferments for a few days, then wakes up soil life in moist soil only', () => {
    const s = newState(two);
    expect(act(s, two, { type: 'jeevamrut', i: 0 })).toBe(false); // none yet
    expect(act(s, two, { type: 'brew' })).toBe(true);
    expect(s.work).toBe(WORK_PER_DAY - COST.brew);
    for (let d = 0; d < BREW_DAYS; d++) endDay(s, two);
    expect(s.stock.jeevamrut).toBe(BREW_DOSES);
    s.tiles[1].water = 5;
    expect(act(s, two, { type: 'jeevamrut', i: 1 })).toBe(false); // too dry
    const before = s.tiles[0].life;
    expect(act(s, two, { type: 'jeevamrut', i: 0 })).toBe(true);
    expect(s.tiles[0].life).toBeGreaterThan(before + 10);
  });

  it('seed can go straight into mulch without ploughing, for a little extra work', () => {
    const s = newState(two);
    expect(act(s, two, { type: 'sow', i: 0, crop: 'jowar' })).toBe(false);
    act(s, two, { type: 'mulch', i: 0 });
    const w = s.work;
    expect(act(s, two, { type: 'sow', i: 0, crop: 'jowar' })).toBe(true);
    expect(w - s.work).toBe(COST.sow + ZERO_TILL_EXTRA);
  });

  it('beejamrut-treated seed stands a dry spell better', () => {
    const dry: SeasonDef = { ...two, start: { water: 15, food: 50, life: 40 }, stock: {} };
    const s = newState(dry);
    act(s, dry, { type: 'treat', crop: 'jowar' });
    expect(s.stock.treated.jowar).toBe(4);
    act(s, dry, { type: 'plough', i: 0 }); act(s, dry, { type: 'plough', i: 1 });
    act(s, dry, { type: 'sow', i: 0, crop: 'jowar' });
    s.stock.treated.jowar = 0; // the second plot gets plain seed
    act(s, dry, { type: 'sow', i: 1, crop: 'jowar' });
    for (let d = 0; d < 6; d++) endDay(s, dry);
    expect(s.tiles[0].plant!.health).toBeGreaterThan(s.tiles[1].plant!.health);
  });

  it('crop rotation: the same crop again yields less, grain after a pulse yields more', () => {
    const s = newState(two);
    act(s, two, { type: 'plough', i: 0 }); act(s, two, { type: 'plough', i: 1 });
    s.tiles[0].last = 'jowar'; s.tiles[1].last = 'tur';
    act(s, two, { type: 'sow', i: 0, crop: 'jowar' }); act(s, two, { type: 'sow', i: 1, crop: 'jowar' });
    expect(s.tiles[0].plant!.rotation).toBe(SAME_CROP);
    expect(s.tiles[1].plant!.rotation).toBe(AFTER_PULSE);
  });

  it('harvest leaves crop waste for mulch', () => {
    const s = newState(two);
    act(s, two, { type: 'plough', i: 0 }); act(s, two, { type: 'sow', i: 0, crop: 'jowar' });
    s.tiles[0].plant!.growth = 1;
    act(s, two, { type: 'harvest', i: 0 });
    expect(s.stock.mulch).toBe(4);
    expect(s.tiles[0].last).toBe('jowar');
  });

  it('every hand-made season, the soil ones too, can be won', () => {
    for (const season of HAND_MADE) expect(check(season).ok, `season ${season.id}`).toBe(true);
  });
});
