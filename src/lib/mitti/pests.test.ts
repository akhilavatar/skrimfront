import { describe, expect, it } from 'vitest';
import { act, endDay, MAX_PERCHES, NEEM_CLEAR, NEEM_DOSES, newState, PEST_START, type SeasonDef } from './sim';
import { check } from './checker';
import { HAND_MADE, pestsFor } from './seasons';

const row: SeasonDef = { id: 7, name: 't', region: 1, kind: 'kharif', days: 40, layout: ['FFFF.T', 'GGGG..'], rain: new Array(40).fill(4), seeds: { jowar: 4, genda: 1 }, pests: [{ day: 2, count: 1 }], goal: { type: 'harvest', kg: 1 }, start: { water: 60, food: 60, life: 50 }, well: 100 };
const sowAll = (s: ReturnType<typeof newState>, season: SeasonDef, crops: string[]) => crops.forEach((c, i) => { act(s, season, { type: 'plough', i }); act(s, season, { type: 'sow', i, crop: c }); });

describe('Mitti pests and friends', () => {
  it('pests arrive on their day, grow, harm the plant and spread to the same crop next door', () => {
    const s = newState(row);
    sowAll(s, row, ['jowar', 'jowar', 'jowar', 'jowar']);
    endDay(s, row); endDay(s, row);
    expect(s.tiles.filter((t) => t.pest >= PEST_START).length).toBe(1);
    for (let d = 0; d < 12; d++) endDay(s, row);
    expect(s.tiles.filter((t) => t.pest > 0).length).toBeGreaterThan(1);
    expect(Math.min(...s.tiles.slice(0, 4).map((t) => t.plant!.health))).toBeLessThan(1);
  });

  it("neem spray, made at the house from a tree's leaves, makes pests leave", () => {
    const s = newState(row);
    sowAll(s, row, ['jowar']);
    s.tiles[0].pest = 60;
    expect(act(s, row, { type: 'neem', i: 0 })).toBe(false); // none made yet
    expect(act(s, row, { type: 'makeNeem' })).toBe(true);
    expect(s.stock.neem).toBe(NEEM_DOSES);
    expect(act(s, row, { type: 'neem', i: 0 })).toBe(true);
    expect(s.tiles[0].pest).toBe(60 - NEEM_CLEAR);
    const bare: SeasonDef = { ...row, layout: ['FF'] };
    const b = newState(bare);
    expect(act(b, bare, { type: 'makeNeem' })).toBe(false); // no tree on this farm
  });

  it('birds on a perch pick pests off the plants around it', () => {
    const a = newState(row), b = newState(row);
    sowAll(a, row, ['jowar']); sowAll(b, row, ['jowar']);
    a.tiles[0].pest = 40; b.tiles[0].pest = 40;
    expect(act(a, row, { type: 'perch', i: 6 })).toBe(true); // on the grass just below the plot
    for (let d = 0; d < 5; d++) { endDay(a, row); endDay(b, row); }
    expect(a.tiles[0].pest).toBeLessThan(b.tiles[0].pest);
  });

  it('no more than a few perches on one farm', () => {
    const s = newState(row);
    let n = 0;
    for (const i of [6, 7, 8, 9, 10, 11]) if (act(s, row, { type: 'perch', i })) n++;
    expect(n).toBe(MAX_PERCHES);
  });

  it('pests go to a marigold border first, and slow down on the crops next to it', () => {
    const s = newState(row);
    sowAll(s, row, ['jowar', 'jowar', 'jowar', 'genda']);
    endDay(s, row); endDay(s, row);
    expect(s.tiles[3].pest).toBeGreaterThan(0); // the marigold got them
    expect(s.tiles[0].pest).toBe(0);
  });

  it('pest days come after the crops are up, more in the monsoon', () => {
    const k = pestsFor('kharif', 30, 1), r = pestsFor('rabi', 30, 1);
    expect(k.length).toBeGreaterThan(r.length);
    expect(Math.min(...k.map((p) => p.day))).toBeGreaterThanOrEqual(6);
    expect(pestsFor('kharif', 30, 9)).toEqual(pestsFor('kharif', 30, 9));
  });

  it('every hand-made season, the pest ones too, can be won', () => {
    for (const season of HAND_MADE) expect(check(season).ok, `season ${season.id}`).toBe(true);
  });
});
