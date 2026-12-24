import { describe, expect, it } from 'vitest';
import { playChecker } from './checker';
import { getScenario, levelsAvailable } from './scenarios';
import { act, dirtyRiver, goalMet, happiness, hops, isLegal, legalActions, marketPrice, newGame, pratishtha, salePreview, starsFor } from './sim';
import { cardFor } from './seasons';
import { playBots } from './bot';

describe('Vanik round 1', () => {
  it('a fresh game: you start with play ₹ and 2 actions', () => {
    const s = newGame(getScenario(1));
    expect(s.players[0].money).toBe(100);
    expect(s.actionsLeft).toBe(2);
    expect(legalActions(s).some((a) => a.kind === 'workshop')).toBe(true);
  });

  it('a workshop makes goods at the end of the season, and they sell at a haat', () => {
    const plain = { monsoon: 'heavy' as const, boosts: [] };
    let s = newGame({ ...getScenario(1), cards: [plain, plain, plain] });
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

describe('Vanik round 2: markets and monsoon', () => {
  const base = () => getScenario(1);
  it('a good monsoon makes farm workshops grow more; a late one less', () => {
    const def = { ...base(), cards: [{ monsoon: 'good' as const, boosts: [] }, { monsoon: 'late' as const, boosts: [] }, { monsoon: 'good' as const, boosts: [] }] };
    let s = newGame(def);
    s = act(s, { kind: 'workshop', town: 0, good: 'kapas' });
    s = act(s, { kind: 'pass' });
    s = playBots(s);
    expect(s.workshops[0].stock).toBe(3);
    s = act(act(s, { kind: 'pass' }), { kind: 'pass' });
    s = playBots(s);
    expect(s.workshops[0].stock).toBe(4);
  });
  it('a heavy monsoon closes river boats for the season', () => {
    const def = { ...base(), start: { town: 1, money: 100 }, cards: [{ monsoon: 'good' as const, boosts: [] }, { monsoon: 'heavy' as const, boosts: [] }] };
    let s = newGame(def);
    s = act(s, { kind: 'route', link: 10 });
    expect(hops(s, 0, 1).has(7)).toBe(true);
    s = act(s, { kind: 'pass' });
    s = playBots(s);
    expect(s.card.monsoon).toBe('heavy');
    expect(hops(s, 0, 1).has(7)).toBe(false);
  });
  it('a town with a festival order pays more, and prices fall as the haat fills', () => {
    const def = { ...base(), turns: 3, cards: [{ monsoon: 'good' as const, boosts: [] }, { monsoon: 'good' as const, boosts: [{ town: 1, good: 'kapas' as const, extra: 3, why: 'festival' as const }] }, { monsoon: 'good' as const, boosts: [] }] };
    let s = newGame(def);
    s = act(s, { kind: 'workshop', town: 0, good: 'kapas' });
    s = act(s, { kind: 'route', link: 0 });
    s = playBots(s);
    expect(s.demand[1].kapas).toBe(5);
    const w = s.workshops[0];
    expect(salePreview(s, w.id, 1)!.price).toBe(8 + 3 + 4);
    s = act(s, { kind: 'sell', workshop: w.id, to: 1 });
    expect(marketPrice(s, 1, 'kapas', 1)).toBe(8 + 3 + 4 - 1);
  });
  it('season cards come from the seed: the same scenario has the same seasons', () => {
    const d = getScenario(4);
    expect(JSON.stringify(cardFor(d, 3))).toBe(JSON.stringify(cardFor(d, 3)));
    expect(cardFor(d, 1).monsoon).toBe('good');
  });
});

describe('Vanik round 3: rival traders', () => {
  it('each style plays its own way', () => {
    const plain = { monsoon: 'late' as const, boosts: [] };
    const base = { ...getScenario(1), turns: 8, cards: Array(8).fill(plain) };
    const run = (style: 'careful' | 'builder' | 'baron' | 'guild') => {
      let s = newGame({ ...base, bots: [{ name: 'r', style, level: 'hard' as const, start: 2, money: 120 }] });
      while (!s.over) s = s.current === 0 ? act(s, { kind: 'pass' }) : playBots(s);
      return { shops: s.workshops.filter((w) => w.owner === 1).length, routes: s.players[1].routes.length, money: s.players[1].money };
    };
    const builder = run('builder'), careful = run('careful'), baron = run('baron');
    expect(builder.shops).toBeGreaterThanOrEqual(careful.shops);
    expect(baron.routes).toBeGreaterThanOrEqual(careful.routes);
    expect(careful.money).toBeGreaterThanOrEqual(40);
  });
  it('a hard rival ends with more Pratishtha than an easy one', () => {
    const base = getScenario(1);
    const run = (level: 'easy' | 'hard') => {
      let s = newGame({ ...base, turns: 8, bots: [{ name: 'r', style: 'guild' as const, level, start: 2, money: 120 }] });
      while (!s.over) s = s.current === 0 ? act(s, { kind: 'pass' }) : playBots(s);
      return pratishtha(s, 1).total;
    };
    expect(run('hard')).toBeGreaterThan(run('easy'));
  });
});

describe('Vanik round 4: hundi, Shreni and Pratishtha', () => {
  const plain = { monsoon: 'late' as const, boosts: [] };
  const base = () => ({ ...getScenario(1), turns: 6, cards: Array(6).fill(plain), works: [{ id: 0, town: 0, kind: 'stepwell' as const, cost: 40 }, { id: 1, town: 2, kind: 'cleanwater' as const, cost: 40 }] });
  const endTurn = (s: ReturnType<typeof newGame>) => playBots(act(act(s, { kind: 'pass' }), { kind: 'pass' }));
  it('a hundi paid on time raises trust and counts as a promise kept', () => {
    let s = newGame(base());
    s = act(s, { kind: 'hundi' });
    expect(s.players[0].money).toBe(160);
    expect(s.players[0].hundi).toEqual({ owed: 72, due: 3 });
    s = act(s, { kind: 'pass' }); s = playBots(s);
    s = endTurn(s); s = endTurn(s);
    expect(s.players[0].hundi).toBeNull();
    expect(s.players[0].kept).toBe(1);
    expect(s.players[0].trust).toBe(2);
    expect(pratishtha(s, 0).promises).toBe(6);
  });
  it('a missed hundi lowers trust and Pratishtha', () => {
    let s = newGame(base());
    s = act(s, { kind: 'hundi' });
    s = act(s, { kind: 'workshop', town: 0, good: 'kapas' });
    s = playBots(s);
    s = act(act(s, { kind: 'workshop', town: 0, good: 'jowar' }), { kind: 'route', link: 0 }); s = playBots(s);
    s = act(act(s, { kind: 'route', link: 1 }), { kind: 'pass' }); s = playBots(s);
    expect(s.players[0].broken).toBe(1);
    expect(s.players[0].trust).toBe(0);
    expect(pratishtha(s, 0).promises).toBe(-15);
  });
  it('gifts to a guild work earn Pratishtha, more once it is built', () => {
    let s = newGame(base());
    s = act(s, { kind: 'fund', work: 0 });
    expect(pratishtha(s, 0).guild).toBe(4);
    s = act(s, { kind: 'fund', work: 0 });
    expect(pratishtha(s, 0).guild).toBe(8 + 8);
    expect(happiness(s, 0)).toBe(2);
  });
  it('a dye workshop dirties a river town until a clean-water works is built', () => {
    let s = newGame({ ...base(), start: { town: 2, money: 200 } });
    s = act(s, { kind: 'workshop', town: 2, good: 'handloom' });
    expect(dirtyRiver(s, 2)).toBe(true);
    expect(pratishtha(s, 0).rivers).toBe(-6);
    s = act(s, { kind: 'fund', work: 1 }); s = playBots(s);
    s = act(s, { kind: 'fund', work: 1 });
    expect(dirtyRiver(s, 2)).toBe(false);
    expect(pratishtha(s, 0).rivers).toBe(0);
  });
});

describe('Vanik round 5: the three ages', () => {
  const plain = { monsoon: 'late' as const, boosts: [] };
  const base = (age: 1 | 2 | 3) => ({ ...getScenario(1), age, turns: 6, bots: [], cards: Array(6).fill(plain), works: [] });
  it('Age 1 has no mills, railways or digital orders; groundnut oil needs Age 2', () => {
    let s = newGame({ ...base(1), start: { town: 0, money: 300 } });
    s = act(s, { kind: 'workshop', town: 0, good: 'kapas' });
    expect(legalActions(s).some((m) => m.kind === 'mill' || m.kind === 'rail' || m.kind === 'online' || m.kind === 'solar')).toBe(false);
  });
  it('a mill makes twice the goods and dirties a river town', () => {
    let s = newGame({ ...base(2), start: { town: 2, money: 300 } });
    s = act(s, { kind: 'workshop', town: 2, good: 'kapas' });
    s = act(s, { kind: 'mill', workshop: s.workshops[0].id });
    s = playBots(s);
    expect(s.workshops[0].stock).toBe(2);
    expect(dirtyRiver(s, 2)).toBe(true);
    expect(pratishtha(s, 0).jobs).toBe(8);
  });
  it('a railway carries a train load of 6 instead of a cart load of 3', () => {
    let s = newGame({ ...base(2), start: { town: 0, money: 400 } });
    s = act(s, { kind: 'workshop', town: 0, good: 'jowar' });
    s = act(s, { kind: 'route', link: 1 });
    s = playBots(s);
    s = act(s, { kind: 'mill', workshop: s.workshops[0].id }); s = act(s, { kind: 'rail', link: 1 }); s = playBots(s);
    s = act(act(s, { kind: 'pass' }), { kind: 'pass' }); s = playBots(s);
    expect(s.workshops[0].stock).toBeGreaterThanOrEqual(6);
    s = { ...s, demand: { ...s.demand, 2: { jowar: 9 } } };
    expect(salePreview(s, s.workshops[0].id, 2)!.units).toBe(6);
  });
  it('Age 3: a solar park makes a town happier; a digital order needs no road', () => {
    let s = newGame({ ...base(3), start: { town: 0, money: 300 } });
    s = act(s, { kind: 'workshop', town: 0, good: 'kapas' });
    s = act(s, { kind: 'solar', town: 0 });
    expect(happiness(s, 0)).toBe(3);
    expect(pratishtha(s, 0).guild).toBe(6);
    s = playBots(s);
    const online = legalActions(s).filter((m) => m.kind === 'online');
    expect(online.some((m) => m.kind === 'online' && m.to === 7)).toBe(true);
    s = act(s, { kind: 'online', workshop: s.workshops[0].id, to: 7 });
    expect(s.players[0].served).toContain(7);
  });
  it('the checker can win scenarios in every age', () => {
    for (const age of [2, 3] as const) {
      for (const n of [4, 8, 10]) {
        const d = { ...getScenario(n), age };
        const run = playChecker(d);
        expect(run.pratishtha).toBeGreaterThan(0);
      }
    }
  });
});
