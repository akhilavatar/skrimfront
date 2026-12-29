import { describe, expect, it } from 'vitest';
import { advanceDay, applyTool, BREW_DAYS, DRIP_PRICE, newFarm, PIT_DAYS, till, sow, WELL_BUCKETS, water, harvest, normalizeCare } from './farm';
import { adopt, brewJeevamrut, fillPit, makeNeem, priceOf, putPerch, sell, treatSeeds } from './care';

describe('Kheti Duniya soil, water, pests and animals', () => {
  it('turns crop waste and dung into compost in the pit', () => {
    const f = newFarm(0); const c = f.care!;
    c.stalks = 6; c.dung = 4;
    expect(fillPit(f).ok).toBe(true);
    expect(fillPit(f).key).toBe('c_pitBusy');
    for (let k = 0; k < PIT_DAYS; k++) advanceDay(f);
    expect(c.compost).toBe(5);
    expect(applyTool(f, 'compost', 0).ok).toBe(true);
    expect(f.beds[0].food).toBeGreaterThan(60);
  });

  it('ferments jeevamrut in 3 world days and wakes soil life', () => {
    const f = newFarm(0); const c = f.care!;
    expect(brewJeevamrut(f).key).toBe('c_needDung');
    c.dung = 2;
    expect(brewJeevamrut(f).ok).toBe(true);
    for (let k = 0; k < BREW_DAYS; k++) advanceDay(f);
    expect(c.brew.doses).toBe(4);
    f.beds[0].water = 60;
    const before = f.beds[0].life;
    expect(applyTool(f, 'jeevamrut', 0).ok).toBe(true);
    expect(f.beds[0].life).toBeGreaterThan(before + 20);
  });

  it('feeds the cow crop waste for dung, and a hungry cow gives none', () => {
    const f = newFarm(0); const c = f.care!;
    adopt(f, 'cow'); c.stalks = 1;
    advanceDay(f); expect(c.dung).toBe(2); expect(c.hungry).toBe(false);
    advanceDay(f); expect(c.dung).toBe(2); expect(c.hungry).toBe(true);
  });

  it('waters from the pond first, then the well, which runs low', () => {
    const f = newFarm(0); const c = f.care!;
    c.pond = 10;
    expect(water(f, 0).key).toBe('r_wateredPond');
    expect(c.pond).toBe(0);
    for (let k = 0; k < WELL_BUCKETS; k++) { f.beds[k % 24].water = 0; expect(water(f, k % 24).ok).toBe(true); }
    f.beds[1].water = 0;
    expect(water(f, 1).key).toBe('r_wellLow');
    advanceDay(f);
    expect(water(f, 1).ok).toBe(true);
  });

  it('sends pests away with neem, and keeps fewer with hens and perches', () => {
    const plain = newFarm(0), kept = newFarm(0);
    for (const f of [plain, kept]) { till(f, 0); sow(f, 0, 'jowar'); f.beds[0].water = 100; }
    adopt(kept, 'hens'); kept.care!.rupees = 999; putPerch(kept); putPerch(kept);
    for (let k = 0; k < 10; k++) { advanceDay(plain); advanceDay(kept); plain.beds[0].water = 100; kept.beds[0].water = 100; }
    expect(plain.beds[0].pests!).toBeGreaterThan(kept.beds[0].pests!);
    expect(applyTool(plain, 'neem', 0).key).toBe('r_noNeem');
    makeNeem(plain);
    expect(makeNeem(plain).key).toBe('c_neemTomorrow');
    const p = plain.beds[0].pests!;
    expect(applyTool(plain, 'neem', 0).ok).toBe(true);
    expect(plain.beds[0].pests!).toBeLessThan(p);
  });

  it('treats the next 4 packets with beejamrut', () => {
    const f = newFarm(0); f.care!.dung = 1;
    expect(treatSeeds(f).ok).toBe(true);
    till(f, 0); sow(f, 0, 'jowar');
    expect(f.beds[0].plant!.treated).toBe(true);
    expect(f.care!.treated).toBe(3);
  });

  it('sells at the mandi for play money and pays for a drip line', () => {
    const f = newFarm(0); const c = f.care!;
    f.beds[0].plant = { crop: 'jowar', growth: 1, health: 1, thirsty: false };
    harvest(f, 0);
    expect(c.stalks).toBe(6);
    const before = c.rupees, kg = f.store.jowar;
    const r = sell(f, 'jowar', 100, 7);
    expect(r.ok).toBe(true);
    expect(c.rupees).toBe(before + Math.round(kg * priceOf('jowar', 7)));
    expect(f.store.jowar).toBe(undefined);
    c.rupees = DRIP_PRICE - 1;
    expect(applyTool(f, 'drip', 1).key).toBe('r_noMoney');
    c.rupees = DRIP_PRICE;
    expect(applyTool(f, 'drip', 1).ok).toBe(true);
    f.beds[1].water = 0; advanceDay(f);
    expect(f.beds[1].water).toBeGreaterThan(0);
  });

  it('keeps the price within 15% of the usual, the same for everyone', () => {
    expect(priceOf('jowar', 3)).toBe(priceOf('jowar', 3));
    for (let k = 0; k < 50; k++) { const p = priceOf('jowar', k); expect(p).toBeGreaterThanOrEqual(27); expect(p).toBeLessThanOrEqual(37); }
  });

  it('opens broken care', () => {
    const c = normalizeCare({ rupees: -5, pond: 500, animals: { cow: 1 } });
    expect(c.rupees).toBe(0); expect(c.pond).toBe(100); expect(c.animals.cow).toBe(true);
  });
});
