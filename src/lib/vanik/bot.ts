/**
 * Vanik — how the bot traders choose their moves, and the "good trader" the
 * checker uses to prove every scenario's goal can be reached.
 *
 * Each move is given a value in Pratishtha points (₹10 of trade = 1 point,
 * a new town served = 10, a workshop = 4) and the best one is taken. Easy
 * bots look less far ahead and sometimes waste a move; later rounds add bots
 * with their own styles.
 */
import { GOODS, type GoodId } from './goods';
import { rng } from './rng';
import { act, hops, legalActions, linkOf, marketPrice, network, salePreview, townOf, type Action, type State } from './sim';

export interface Brain {
  /** how much a future sale counts against a sale now (0 to 1) */
  future: number;
  /** chance of a careless move */
  slip: number;
  /** extra wish to reach new towns */
  explore: number;
}

export const BRAINS: Record<'good' | 'easy', Brain> = {
  good: { future: 0.75, slip: 0, explore: 1 },
  easy: { future: 0.45, slip: 0.25, explore: 0.6 },
};

/** The best price a player could get for a good made in a town, over the towns they reach, and how many units those towns take each season. */
function outlet(s: State, who: number, town: number, good: GoodId, extra: number[] = []): { price: number; units: number } {
  const p = s.players[who];
  const routes = extra.length ? [...p.routes, ...extra] : p.routes;
  const s2 = extra.length ? { ...s, players: s.players.map((x, i) => (i === who ? { ...x, routes } : x)) } : s;
  let price = 0, units = 0;
  for (const [to, steps] of hops(s2, who, town)) {
    const want = (townOf(s.def, to).wants[good] ?? 0) + (s.card.boosts.find((b) => b.town === to && b.good === good)?.extra ?? 0);
    if (want <= 0) continue;
    units += want;
    price = Math.max(price, marketPrice(s, to, good, steps));
  }
  return { price, units };
}

/** Seasons left in which a workshop built now still has goods to sell. */
const sellSeasons = (s: State) => Math.max(0, s.def.turns - s.turn);

export function valueOf(s: State, a: Action, brain: Brain): number {
  const who = s.current;
  const p = s.players[who];
  if (a.kind === 'pass') return 0;
  if (a.kind === 'sell') {
    const pv = salePreview(s, a.workshop, a.to)!;
    return pv.money / 10 + (p.served.includes(a.to) ? 0 : 10);
  }
  if (a.kind === 'workshop') {
    const g = GOODS[a.good];
    const o = outlet(s, who, a.town, a.good);
    if (o.units <= 0) return -1;
    const perSeason = Math.min(g.rate, o.units) * o.price;
    const left = sellSeasons(s);
    if (left <= 0) return 4 - g.workshopCost / 10 - 1;
    return 4 + (perSeason * left * brain.future) / 10 - g.workshopCost / 10;
  }
  // a route: the new towns it reaches, and what your workshops could sell there
  const l = linkOf(s.def, a.link);
  const net = network(s, who);
  const fresh = net.has(l.a) && net.has(l.b) ? [] : [net.has(l.a) ? l.b : l.a];
  if (!fresh.length) return -2;
  const left = sellSeasons(s) + 1;
  let gain = 0;
  for (const w of s.workshops) {
    if (w.owner !== who) continue;
    const before = outlet(s, who, w.town, w.good);
    const after = outlet(s, who, w.town, w.good, [l.id]);
    gain += (Math.max(0, after.units - before.units) * GOODS[w.good].base + Math.max(0, after.price - before.price) * GOODS[w.good].rate) * left / 10;
  }
  // a town you could also build in, and serve for the first time
  const t = townOf(s.def, fresh[0]);
  const hope = (t.makes.length ? 3 : 0) + (Object.keys(t.wants).length ? 6 : 0);
  return (gain * brain.future + hope * brain.explore * Math.min(1, left / 3)) - l.cost / 10;
}

/** The bot's move for the player whose turn it is. */
export function chooseAction(s: State, brain: Brain, roll: () => number): Action {
  const moves = legalActions(s);
  if (brain.slip > 0 && roll() < brain.slip) {
    // a careless move: the first sale it sees, or a pass
    return moves.find((m) => m.kind === 'sell') ?? { kind: 'pass' };
  }
  let best: Action = { kind: 'pass' }, bestV = 0;
  for (const m of moves) {
    const v = valueOf(s, m, brain);
    if (v > bestV + 1e-9) { best = m; bestV = v; }
  }
  return best;
}

/** Plays every bot until it is your turn again (or the scenario ends). */
export function playBots(s0: State): State {
  let s = s0;
  let guard = 0;
  while (!s.over && s.current !== 0 && guard++ < 200) {
    const p = s.players[s.current];
    const roll = rng(s.def.seed * 31 + s.turn * 7 + p.id * 101 + s.actionsLeft);
    s = act(s, chooseAction(s, BRAINS[p.bot === 'easy' ? 'easy' : 'good'], roll));
  }
  return s;
}

/** One bot move at a time, for showing the bots' turns slowly. */
export function botStep(s: State): State {
  if (s.over || s.current === 0) return s;
  const p = s.players[s.current];
  const roll = rng(s.def.seed * 31 + s.turn * 7 + p.id * 101 + s.actionsLeft);
  return act(s, chooseAction(s, BRAINS[p.bot === 'easy' ? 'easy' : 'good'], roll));
}
