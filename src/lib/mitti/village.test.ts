import { describe, expect, it } from 'vitest';
import { act, endDay, goalProgress, harvestKg, newState, priceOf, setTrust, TRUST_FOR_HELP, type SeasonDef } from './sim';
import { pricesFor } from './maker';
import { cropOf } from './crops';
import { getSeason } from './seasons';

const base: SeasonDef = { id: 9, name: 't', region: 1, kind: 'kharif', days: 20, layout: ['FFFF', 'GH.T'], rain: new Array(20).fill(3), seeds: { jowar: 4 }, goal: { type: 'harvest', kg: 10 }, start: { water: 60, food: 60, life: 50 }, well: 100 };

describe('Mitti village and mandi', () => {
  it('mandi prices rise and fall from day to day, the same on every phone', () => {
    const p = pricesFor(20, 5);
    expect(new Set(p.jowar).size).toBeGreaterThan(3);
    expect(JSON.stringify(pricesFor(20, 5))).toBe(JSON.stringify(p));
  });

  it("selling at the mandi pays today's price and does not undo the harvest goal", () => {
    const season: SeasonDef = { ...base, prices: { jowar: new Array(20).fill(1.2) } };
    const s = newState(season);
    s.store.jowar = 50; s.harvested.jowar = 50;
    expect(priceOf(s, season, 'jowar')).toBe(Math.round(cropOf('jowar').price * 1.2 * 10) / 10);
    expect(act(s, season, { type: 'sell', crop: 'jowar' })).toBe(true);
    expect(s.store.jowar).toBe(undefined);
    expect(s.sold).toBe(Math.round(50 * priceOf(s, season, 'jowar')));
    expect(harvestKg(s)).toBe(50);
    expect(goalProgress(s, season.goal)).toBe(5);
    for (let d = 0; d < 20; d++) endDay(s, season);
    expect(s.earned).toBe(s.sold);
  });

  it("a festival lifts one crop's price around its day", () => {
    const season: SeasonDef = { ...base, festival: { name: 'Sankranti', day: 10, crop: 'jowar', boost: 1.5 } };
    const s = newState(season);
    expect(priceOf(s, season, 'jowar', 10)).toBe(priceOf(s, season, 'jowar', 1) * 1.5);
    expect(priceOf(s, season, 'jowar', 12)).toBe(priceOf(s, season, 'jowar', 10));
    expect(priceOf(s, season, 'jowar', 13)).toBe(priceOf(s, season, 'jowar', 1));
  });

  it('giving a neighbour the grain they asked for builds trust, and trust gets better prices', () => {
    const season: SeasonDef = { ...base, request: { who: 'Ramesh', crop: 'jowar', kg: 10, by: 15 } };
    const s = newState(season);
    expect(act(s, season, { type: 'give' })).toBe(false);
    s.store.jowar = 12;
    expect(act(s, season, { type: 'give' })).toBe(true);
    expect(s.trust).toBe(TRUST_FOR_HELP);
    expect(s.store.jowar).toBe(2);
    expect(act(s, season, { type: 'give' })).toBe(false);
    const plain = priceOf(s, season, 'jowar');
    setTrust(s, season, 100);
    expect(priceOf(s, season, 'jowar')).toBeGreaterThan(plain);
  });

  it('made seasons have mandi prices, and some have festivals and neighbours asking', () => {
    let fest = 0, req = 0;
    for (let n = 26; n <= 300; n++) { const s = getSeason(n); expect(s.prices).toBeTruthy(); if (s.festival) fest++; if (s.request) req++; }
    expect(fest).toBeGreaterThan(50);
    expect(req).toBeGreaterThan(30);
  });
});
