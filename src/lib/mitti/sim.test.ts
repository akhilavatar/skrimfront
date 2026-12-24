import { describe, expect, it } from 'vitest';
import { act, endDay, goalMet, newState, scoreFor, soilHealth, starsFor, WORK_PER_DAY, type SeasonDef } from './sim';
import { check } from './checker';
import { getSeason, HAND_MADE, rainFor } from './seasons';

const plot: SeasonDef = { id: 1, name: 't', region: 1, kind: 'kharif', days: 40, layout: ['FW'], rain: new Array(40).fill(0), seeds: { jowar: 3 }, goal: { type: 'harvest', kg: 10 }, start: { water: 50, food: 60, life: 50 }, well: 100 };

describe('Mitti farm rules', () => {
  it('plough, sow, water and harvest a crop', () => {
    const s = newState(plot);
    expect(act(s, plot, { type: 'sow', i: 0, crop: 'jowar' })).toBe(false); // plough first
    expect(act(s, plot, { type: 'plough', i: 0 })).toBe(true);
    expect(act(s, plot, { type: 'sow', i: 0, crop: 'jowar' })).toBe(true);
    for (let d = 0; d < 26; d++) { if (s.tiles[0].water < 40) act(s, plot, { type: 'water', i: 0 }); endDay(s, plot); }
    expect(s.tiles[0].plant!.growth).toBe(1);
    expect(act(s, plot, { type: 'harvest', i: 0 })).toBe(true);
    expect(s.store.jowar).toBeGreaterThan(30);
  });

  it('a crop left without water withers', () => {
    const s = newState({ ...plot, start: { water: 20, food: 60, life: 50 } });
    act(s, plot, { type: 'plough', i: 0 }); act(s, plot, { type: 'sow', i: 0, crop: 'jowar' });
    for (let d = 0; d < 20; d++) endDay(s, plot);
    expect(s.tiles[0].withered).toBe(true);
  });

  it('work runs out each day and comes back the next', () => {
    const big: SeasonDef = { ...plot, layout: ['FFFFFFFFFFFF'], seeds: { jowar: 12 } };
    const s = newState(big);
    let done = 0;
    for (let i = 0; i < 12; i++) if (act(s, big, { type: 'plough', i })) done++;
    expect(done).toBe(WORK_PER_DAY);
    endDay(s, big);
    expect(s.work).toBe(WORK_PER_DAY);
  });

  it('tur (a pulse) feeds the soil while jowar uses it', () => {
    const two: SeasonDef = { ...plot, layout: ['FF'], seeds: { jowar: 1, tur: 1 } };
    const s = newState(two);
    act(s, two, { type: 'plough', i: 0 }); act(s, two, { type: 'plough', i: 1 });
    act(s, two, { type: 'sow', i: 0, crop: 'jowar' }); act(s, two, { type: 'sow', i: 1, crop: 'tur' });
    for (let d = 0; d < 10; d++) { s.tiles[0].water = 60; s.tiles[1].water = 60; endDay(s, two); }
    expect(s.tiles[1].food).toBeGreaterThan(60);
    expect(s.tiles[0].food).toBeLessThan(60);
  });

  it('the season ends, the harvest is sold, and stars reward healthy soil', () => {
    const s = newState(plot);
    act(s, plot, { type: 'plough', i: 0 }); act(s, plot, { type: 'sow', i: 0, crop: 'jowar' });
    while (s.status === 'playing') { if (s.tiles[0].plant && s.tiles[0].plant.growth >= 1) act(s, plot, { type: 'harvest', i: 0 }); if (s.tiles[0].water < 40) act(s, plot, { type: 'water', i: 0 }); endDay(s, plot); }
    expect(s.earned).toBeGreaterThan(0);
    expect(goalMet(s, plot.goal)).toBe(true);
    expect(starsFor(s, plot)).toBeGreaterThanOrEqual(1);
    expect(scoreFor(s)).toBe(Math.round(s.earned + soilHealth(s) * 2));
  });

  it('rain follows the season: monsoon is wetter than summer', () => {
    const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
    expect(sum(rainFor('kharif', 30, 1))).toBeGreaterThan(sum(rainFor('zaid', 30, 1)));
    expect(rainFor('kharif', 30, 5)).toEqual(rainFor('kharif', 30, 5));
  });

  it('every hand-made season can be won the plain way', () => {
    for (const season of HAND_MADE) {
      const r = check(season);
      expect(r.ok, `season ${season.id} ${season.name}`).toBe(true);
    }
    expect(getSeason(1).name).toBe('First rains');
  });
});
