import { describe, expect, it } from 'vitest';
import { playChecker } from './checker';
import { makeMap } from './maps';
import { REGIONS } from './regions';
import { getScenario } from './scenarios';
import { freeScenario } from './maker';
import { closed, goalMet, HILL_ROAD_COST, newGame, network } from './sim';
import { GOODS } from './goods';
import { T } from './i18n';
import { NOTES } from './notes';

// region 1 (the Deccan) has its own tests in maker.test.ts
describe('Vanik regions 2 to 10', () => {
  for (const reg of REGIONS.filter((r) => r.id > 1)) {
    it(`region ${reg.id}: its goods, towns, maps, fair story and note all have text`, () => {
      expect(reg.goods).toHaveLength(4);
      expect(reg.goods).toContain(reg.staple);
      expect(GOODS[reg.goods[3]].age).toBe(2);
      for (const g of reg.goods) expect(T[g], g).toBeTruthy();
      expect(new Set(reg.towns).size).toBe(24);
      for (const k of [reg.name, ...reg.towns, ...reg.maps.map((m) => m.key), `fairStory_${reg.id}`]) expect(T[k], k).toBeTruthy();
      expect(NOTES.some((n) => n.region === reg.id)).toBe(true);
    });
    it(`region ${reg.id}: all 10 maps are joined up and use the region's goods`, () => {
      for (let m = 1; m <= 10; m++) {
        const map = makeMap(reg.id, m);
        const s = newGame({ level: 0, region: reg.id, seed: 1, towns: map.towns, links: map.links, turns: 1, actions: 2, start: { town: 0, money: 100 }, bots: [], goal: { kind: 'money', target: 1 } });
        s.players[0].routes = map.links.map((l) => l.id);
        expect(network(s, 0).size, `map ${m}`).toBe(map.towns.length);
        for (const t of map.towns) for (const g of [...t.makes, ...Object.keys(t.wants)]) expect(reg.goods, `map ${m}`).toContain(g);
      }
    });
    it(`region ${reg.id}: every one of its 1,000 scenarios can be won, and is fair`, () => {
      const fails: number[] = [];
      let prev = '';
      const kinds = new Set<string>();
      for (let local = 1; local <= 1_000; local++) {
        const n = (reg.id - 1) * 1_000 + local;
        const d = getScenario(n);
        expect(d.region).toBe(reg.id);
        kinds.add(d.goal.kind);
        if (local % 100 !== 1) expect(d.goal.kind, `scenario ${n} repeats its goal`).not.toBe(prev);
        prev = d.goal.kind;
        for (const b of d.bots) {
          expect(b.start, `scenario ${n}: a rival starts in your town`).not.toBe(d.start.town);
          expect(b.money, `scenario ${n}: a rival starts far richer`).toBeLessThanOrEqual(d.start.money + 30);
        }
        if (!goalMet(playChecker(d).state)) fails.push(n);
      }
      expect(fails).toEqual([]);
      expect(kinds.size).toBeGreaterThanOrEqual(18);
    });
  }
  it('in hill regions, a heavy monsoon closes the long hill roads as well as the boats', () => {
    for (const reg of REGIONS.filter((r) => r.hillRoads)) {
      const map = makeMap(reg.id, 1);
      const s = newGame({ level: 0, region: reg.id, seed: 1, towns: map.towns, links: map.links, turns: 1, actions: 2, start: { town: 0, money: 100 }, bots: [], goal: { kind: 'money', target: 1 } });
      s.card = { monsoon: 'heavy', boosts: [] };
      for (const l of map.links) expect(closed(s, l.id)).toBe(l.kind === 'boat' || l.cost >= HILL_ROAD_COST);
      s.card = { monsoon: 'good', boosts: [] };
      for (const l of map.links) expect(closed(s, l.id)).toBe(false);
    }
  });
  it('free maps: any opened map again with new seasons, nothing to score', () => {
    for (const reg of REGIONS) for (const m of [1, 5, 10]) {
      const a = freeScenario(reg.id, m, 12), b = freeScenario(reg.id, m, 777);
      expect(a.level).toBe(0);
      expect(a.towns.map((t) => t.name)).toEqual(makeMap(reg.id, m).towns.map((t) => t.name));
      expect(a.seed).not.toBe(b.seed);
      expect(a.goal.kind).toBe('pratishtha');
      expect(playChecker(a).state.over).toBe(true);
    }
  });
});
