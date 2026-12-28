import { describe, expect, it } from 'vitest';
import { addCalmed, addFruit, albumPages, ALBUM_NAMES, basketFor, buyOutfit, dayBefore, OUTFITS, recordWin, streakNow, wearOutfit, type Keep } from './retention';

const fresh = (): Keep => ({ streak: { last: '', count: 0, best: 0 }, fruit: 0, album: {}, outfits: { owned: ['saffron'], on: 'saffron' } });

describe('Vanara Veer improvements, round 10: reasons to come back', () => {
  it('a streak grows day by day, pays a basket once a day, and starts again after a missed day', () => {
    const k = fresh();
    expect(recordWin(k, '2027-01-01')).toEqual({ count: 1, basket: 10, newDay: true });
    expect(recordWin(k, '2027-01-01').basket).toBe(0);
    expect(recordWin(k, '2027-01-02').count).toBe(2);
    expect(k.fruit).toBe(30);
    expect(streakNow(k, '2027-01-03')).toBe(2);
    expect(streakNow(k, '2027-01-04')).toBe(0);
    expect(recordWin(k, '2027-01-05').count).toBe(1);
    expect(k.streak.best).toBe(2);
    expect(basketFor(30)).toBe(70);
    expect(dayBefore('2027-03-01')).toBe('2027-02-28');
  });
  it('fruit buys outfits; you can wear only what you own', () => {
    const k = fresh();
    expect(buyOutfit(k, 'neem')).toBe(false);
    addFruit(k, 100);
    expect(buyOutfit(k, 'neem')).toBe(true);
    expect(k.fruit).toBe(40);
    expect(k.outfits.on).toBe('neem');
    expect(buyOutfit(k, 'neem')).toBe(false);
    expect(wearOutfit(k, 'sona')).toBe(false);
    expect(wearOutfit(k, 'saffron')).toBe(true);
    expect(OUTFITS[0].price).toBe(0);
  });
  it('the album has every creature of every kingdom, and counts calms', () => {
    const pages = albumPages();
    expect(pages.length).toBe(10);
    for (const p of pages) for (const kind of p.kinds) expect(ALBUM_NAMES[kind]).toBeTruthy();
    const k = fresh(); addCalmed(k, ['boar', 'boar', 'snake']);
    expect(k.album.boar).toBe(2);
  });
});
