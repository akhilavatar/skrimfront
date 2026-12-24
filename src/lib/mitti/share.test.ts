import { describe, expect, it } from 'vitest';
import { check } from './checker';
import { act, canDo, endDay, newState, type Action } from './sim';
import { getSeason } from './seasons';
import { giftCode, GIFT_MAX, newLog, readGift, replay } from './share';

describe('Mitti sharing', () => {
  it('plays a season again from its log to the very same farm (for the time-lapse)', () => {
    const season = getSeason(140);
    const s = newState(season); const log = newLog();
    // play a simple season: plough and sow what we can, water dry plots, harvest
    while (s.status === 'playing') {
      const todo: Action[] = [];
      s.tiles.forEach((t, i) => { if (t.kind !== 'field') return; if (t.plant && t.plant.growth >= 1) todo.push({ type: 'harvest', i }); else if (!t.plant && !t.tilled) todo.push({ type: 'plough', i }); else if (!t.plant) { const c = Object.keys(s.seeds).find((k) => s.seeds[k] > 0); if (c) todo.push({ type: 'sow', i, crop: c }); } else if (t.water < 30) todo.push({ type: 'water', i }); });
      for (const a of todo) if (canDo(s, season, a).ok) { act(s, season, a); log.days[s.day - 1].push(a); }
      s.events.length = 0; endDay(s, season); log.days.push([]);
    }
    const again = replay(season, log);
    expect(again.earned).toBe(s.earned);
    expect(again.harvested).toEqual(s.harvested);
    expect(again.tiles.map((t) => t.food)).toEqual(s.tiles.map((t) => t.food));
    expect(check(season).ok).toBe(true);
  });

  it('a seed gift link carries the crop, the count and an id, and nothing larger than a small gift', () => {
    const g = { crop: 'jowar', n: 3, id: 'abc123xyz' };
    expect(readGift(giftCode(g))).toEqual(g);
    expect(readGift(`jowar.${GIFT_MAX + 1}.abc123xyz`)).toBe(null);
    expect(readGift('mango.3.abc123xyz')).toBe(null); // not a crop in the game
    expect(readGift('jowar.3.<script>')).toBe(null);
    expect(readGift(null)).toBe(null);
  });
});
