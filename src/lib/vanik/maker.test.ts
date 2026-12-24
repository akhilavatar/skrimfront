import { describe, expect, it } from 'vitest';
import { playChecker } from './checker';
import { dailyScenario, specialOf, weeklyScenario } from './maker';
import { makeMap } from './maps';
import { getScenario } from './scenarios';
import { goalMet, newGame, network } from './sim';
import { unlockFor } from './kit';

describe('Vanik round 6: the scenario maker and region 1', () => {
  it('all 10 Deccan maps are joined up: every town can be reached', () => {
    for (let m = 1; m <= 10; m++) {
      const map = makeMap(1, m);
      const s = newGame({ level: 0, region: 1, seed: 1, towns: map.towns, links: map.links, turns: 1, actions: 2, start: { town: 0, money: 100 }, bots: [], goal: { kind: 'money', target: 1 } });
      s.players[0].routes = map.links.map((l) => l.id);
      expect(network(s, 0).size, `map ${m}`).toBe(map.towns.length);
      expect(map.towns.some((t) => t.river)).toBe(true);
    }
  });
  it('every one of the 1,000 Deccan scenarios can be won, and is fair', () => {
    const kinds = new Set<string>();
    let prev = '';
    const fails: number[] = [];
    for (let n = 1; n <= 1_000; n++) {
      const d = getScenario(n);
      kinds.add(d.goal.kind);
      if (n % 100 !== 1 && n > 10) expect(d.goal.kind, `scenario ${n} repeats its goal`).not.toBe(prev);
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
  it('challenges every 10th, map finales every 100th, the trade fair at 1,000', () => {
    expect(specialOf(10)).toEqual({ kind: 'challenge', challenge: 'drought' });
    expect(specialOf(20)).toEqual({ kind: 'challenge', challenge: 'flood' });
    expect(specialOf(300)).toEqual({ kind: 'finale' });
    expect(specialOf(1_000)).toEqual({ kind: 'fair' });
    expect(getScenario(300).bots.length).toBe(3);
  });
  it('something opens every 10 scenarios, with the five helpers early on', () => {
    expect(unlockFor(1, 10)).toEqual({ kind: 'helper', helper: 'munim' });
    expect(unlockFor(1, 90)).toEqual({ kind: 'helper', helper: 'sahukar' });
    expect(unlockFor(1, 11)).toBeNull();
    for (let l = 10; l <= 1_000; l += 10) expect(unlockFor(1, l)).not.toBeNull();
  });
  it('the daily scenario and the weekly challenge are the same for everyone on that day or week', () => {
    expect(dailyScenario(1, '2027-01-05').goal).toEqual(dailyScenario(1, '2027-01-05').goal);
    expect(weeklyScenario(1, '2027-01-04').level).toBe(0);
    expect(goalMet(playChecker(dailyScenario(1, '2027-01-05')).state)).toBe(true);
  });
});
