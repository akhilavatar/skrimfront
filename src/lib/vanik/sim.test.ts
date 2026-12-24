import { describe, expect, it } from 'vitest';
import { playChecker } from './checker';
import { getScenario, levelsAvailable } from './scenarios';
import { act, goalMet, isLegal, legalActions, newGame, pratishtha, salePreview, starsFor } from './sim';
import { playBots } from './bot';

describe('Vanik round 1', () => {
  it('a fresh game: you start with play ₹ and 2 actions', () => {
    const s = newGame(getScenario(1));
    expect(s.players[0].money).toBe(100);
    expect(s.actionsLeft).toBe(2);
    expect(legalActions(s).some((a) => a.kind === 'workshop')).toBe(true);
  });

  it('a workshop makes goods at the end of the season, and they sell at a haat', () => {
    let s = newGame(getScenario(1));
    s = act(s, { kind: 'workshop', town: 0, good: 'kapas' });
    s = act(s, { kind: 'route', link: 0 });
    s = playBots(s);
    expect(s.turn).toBe(2);
    const w = s.workshops[0];
    expect(w.stock).toBe(2);
    const pv = salePreview(s, w.id, 1)!;
    expect(pv.units).toBe(2);
    expect(pv.price).toBe(8 + 3);
    const before = s.players[0].money;
    s = act(s, { kind: 'sell', workshop: w.id, to: 1 });
    expect(s.players[0].money).toBe(before + 22);
    expect(s.players[0].served).toEqual([1]);
    expect(pratishtha(s, 0).towns).toBe(10);
  });

  it('a move that is not allowed is refused', () => {
    const s = newGame(getScenario(1));
    expect(isLegal(s, { kind: 'route', link: 9 })).toBe(false);
    expect(() => act(s, { kind: 'route', link: 9 })).toThrow();
  });

  it('every built scenario can be won by the checker', () => {
    for (let n = 1; n <= levelsAvailable(); n++) {
      const def = getScenario(n);
      const run = playChecker(def);
      expect(goalMet(run.state), `scenario ${n} ${def.goal.kind} ${def.goal.target}`).toBe(true);
      expect(starsFor(run.state)).toBeGreaterThan(0);
    }
  });
});
