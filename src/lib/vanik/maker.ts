/**
 * Vanik — the scenario maker: 1,000 scenarios a region, 100 on each of its
 * 10 maps, each made from a seed and checked by the checker.
 *
 * - Scenarios get slowly harder: more seasons, more rivals, sharper rivals,
 *   and goals set closer to what the checker reached.
 * - The goal kind changes every scenario (never the same kind twice in a
 *   row on a map) and fits the map's age.
 * - Every 10th scenario is a challenge: a drought, a flood, a price crash, a
 *   big wedding order or a strong rival.
 * - Every 100th is the map finale: the guild council judges your trading
 *   house against three rivals.
 * - Scenario 1,000 is the region finale: the great trade fair.
 * - Rivals never start in your town, and never with much more money than you.
 */
import { cardFor, type SeasonCard } from './seasons';
import { playChecker } from './checker';
import { ageOfMap, makeMap } from './maps';
import { hash, rng } from './rng';
import { regionOf } from './regions';
import { ALL_GOODS, GOODS, type GoodId } from './goods';
import type { BotDef, BotLevel, BotStyle, Goal, GoalKind, ScenarioDef, Town } from './sim';

export const REGION_SIZE = 1_000;
export const MAP_SIZE = 100;

export type Challenge = 'drought' | 'flood' | 'crash' | 'wedding' | 'rival';
export type Special = { kind: 'challenge'; challenge: Challenge } | { kind: 'finale' } | { kind: 'fair' };
const CHALLENGES: Challenge[] = ['drought', 'flood', 'crash', 'wedding', 'rival'];

export const RIVAL_NAMES: Record<BotStyle, string> = { careful: 'rivalMadhav', builder: 'rivalRatna', baron: 'rivalKesav', guild: 'rivalSarala' };
const STYLES: BotStyle[] = ['careful', 'builder', 'baron', 'guild'];

/** The special kind of scenario `local` (1 to 1,000) is, if any. */
export function specialOf(local: number): Special | null {
  if (local === REGION_SIZE) return { kind: 'fair' };
  if (local % MAP_SIZE === 0) return { kind: 'finale' };
  if (local % 10 === 0) return { kind: 'challenge', challenge: CHALLENGES[(local / 10 - 1) % CHALLENGES.length] };
  return null;
}

/** Goal kinds that need a later age. */
const NEEDS_AGE: Partial<Record<GoalKind, 2 | 3>> = { mills: 2, rails: 2, solar: 3, online: 3 };
const needsAge = (k: GoalKind): number => (k.startsWith('sell_') ? GOODS[k.slice(5) as GoodId].age ?? 1 : NEEDS_AGE[k] ?? 1);
/** Count goals the checker must reach at least this far for the goal to be fair. */
const MIN_VALUE: Partial<Record<GoalKind, number>> = {
  towns: 3, workshops: 2, guild: 1, gifts: 40, happy: 1, units: 6,
  mills: 1, rails: 1, solar: 1, online: 2, festival: 2, network: 3, roads: 2, beat: 4, money: 60, trade: 60,
};
const POOL: GoalKind[] = [
  'pratishtha', 'towns', 'money', 'trade', 'workshops', 'beat', 'guild', 'gifts', 'happy', 'clean', 'debtfree', 'units',
  ...ALL_GOODS.map((g) => `sell_${g}` as const), 'mills', 'rails', 'solar', 'online', 'festival', 'network', 'roads', 'reach',
];
/** Selling a good: at least 3 of a crop or staple, 2 of a craft or an Age 2 good. */
const minValue = (k: GoalKind): number | undefined => (k.startsWith('sell_') ? (GOODS[k.slice(5) as GoodId].rate >= 2 && !GOODS[k.slice(5) as GoodId].age ? 3 : 2) : MIN_VALUE[k]);

/** How hard scenario `local` of a region is, 0 to 1. */
export function difficulty(region: number, local: number): number {
  return Math.min(1, (local / REGION_SIZE) * 0.85 + (region - 1) * 0.015);
}

function goalOrder(region: number, local: number, age: number): GoalKind[] {
  const r = rng(hash(region, local, 0x60a1));
  const ok = POOL.filter((k) => needsAge(k) <= age && (!k.startsWith('sell_') || regionOf(region).goods.includes(k.slice(5) as never)));
  // shuffle, but start with Pratishtha now and then so it stays the main aim
  const out = [...ok];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  if (r() < 0.25) out.unshift('pratishtha');
  return out;
}

const cache = new Map<string, ScenarioDef>();

/** Scenario `local` (1 to 1,000) of a region, ready to play. The overall number is (region - 1) × 1,000 + local. */
export function makeScenario(region: number, local: number, level = (region - 1) * REGION_SIZE + local): ScenarioDef {
  const key = `${region}-${local}`;
  const hit = cache.get(key);
  if (hit) return { ...hit, level };
  const def = build(region, local, level);
  cache.set(key, def);
  return def;
}

function build(region: number, local: number, level: number, attempt = 0): ScenarioDef {
  const mapNo = Math.ceil(local / MAP_SIZE);
  const map = makeMap(region, mapNo);
  const age = ageOfMap(mapNo);
  const r = rng(hash(region, local, 0x5ce));
  const d = difficulty(region, local);
  const special = specialOf(local);
  const n = map.towns.length;
  // you start in a town that can make something
  const makers = map.towns.filter((t) => t.makes.length > 0);
  const start = makers[(Math.floor(r() * makers.length) + attempt) % makers.length].id;
  let turns = 7 + Math.floor(d * 4) + (local % 3 === 0 ? 1 : 0);
  // rivals: one at first, then two, then three
  let count = d < 0.12 ? 1 : d < 0.45 ? 1 + (r() < 0.5 ? 1 : 0) : 2 + (r() < 0.5 ? 1 : 0);
  let lv: BotLevel = d < 0.3 ? 'easy' : d < 0.7 ? 'medium' : 'hard';
  const money = 100 + 10 * age;
  let share = 0.55 + d * 0.2;
  if (special?.kind === 'finale') { count = 3; turns = 12; share = Math.min(0.78, share + 0.05); lv = d < 0.3 ? 'medium' : 'hard'; }
  if (special?.kind === 'fair') { count = 3; turns = 12; lv = 'hard'; }
  const taken = new Set<number>([start]);
  const bots: BotDef[] = [];
  for (let i = 0; i < count; i++) {
    const style = STYLES[Math.floor(r() * STYLES.length)];
    let at = Math.floor(r() * n);
    for (let k = 0; taken.has(at) && k < n; k++) at = (at + 1) % n;
    taken.add(at);
    const extra = special?.kind === 'challenge' && special.challenge === 'rival' && i === 0 ? 30 : 0;
    bots.push({ name: RIVAL_NAMES[style], style, level: special?.kind === 'challenge' && special.challenge === 'rival' && i === 0 ? 'hard' : lv, start: at, money: Math.min(money + 30, 80 + Math.floor(r() * 30) + 10 * age + extra) });
  }
  let towns: Town[] = map.towns;
  const base: ScenarioDef = {
    level, region, seed: hash(region, local, 0x5eed), towns, links: map.links, turns, actions: 2,
    start: { town: start, money }, bots, goal: { kind: 'pratishtha', target: 1 }, age,
  };
  // the challenge changes the seasons (or the prices)
  if (special) {
    const cards: SeasonCard[] = Array.from({ length: turns }, (_, i) => cardFor(base, i + 1));
    if (special.kind === 'challenge') {
      const c = special.challenge;
      if (c === 'drought') cards.forEach((cd, i) => { if (i > 0) cd.monsoon = i % 2 ? 'dry' : 'late'; });
      if (c === 'flood') cards.forEach((cd, i) => { if (i > 0 && i % 2 === 1) cd.monsoon = 'heavy'; });
      if (c === 'crash') { cards.forEach((cd) => { cd.boosts = []; }); towns = towns.map((t) => ({ ...t, wants: Object.fromEntries(Object.entries(t.wants).map(([g, v]) => [g, Math.max(1, (v ?? 0) - 1)])) })); }
      if (c === 'wedding') {
        const town = towns[Math.floor(r() * n)];
        // the region's craft (handloom in the Deccan)
        const good = regionOf(region).goods[2];
        for (let i = 2; i < Math.min(turns, 6); i++) cards[i].boosts = [{ town: town.id, good, extra: 4, why: 'wedding' }];
      }
    }
    if (special.kind === 'fair') {
      for (let i = turns - 2; i < turns; i++) cards[i].boosts = towns.slice(0, 4).map((t) => ({ town: t.id, good: (Object.keys(t.wants)[0] ?? regionOf(region).goods[0]) as never, extra: 3, why: 'fair' as const }));
    }
    base.cards = cards;
    base.towns = towns;
  }
  // the goal: try the kinds in order until one is fair, never the kind of the scenario before on this map
  const prevKind = local % MAP_SIZE === 1 ? null : makeKindOnly(region, local - 1);
  const order: GoalKind[] = special?.kind === 'finale' ? ['pratishtha', 'beat', 'trade'] : special?.kind === 'fair' ? ['beat', 'pratishtha', 'trade'] : goalOrder(region, local, age);
  const run = playChecker({ ...base, goal: { kind: 'pratishtha', target: 1 } });
  // a start where even a good trader sells nothing: start in the next town that makes something
  // (from region 2 on, so the Deccan scenarios stay as they were)
  if (region > 1 && run.state.players[0].earned === 0 && attempt < makers.length - 1) return build(region, local, level, attempt + 1);
  for (const kind of order) {
    if (kind === prevKind) continue;
    const g: Goal = { kind, target: 1 };
    if (kind === 'reach') {
      // the farthest town the checker served
      const served = run.state.players[0].served.filter((t) => t !== start);
      if (!served.length) continue;
      g.town = served.sort((a, b) => Math.hypot(towns[b].x - towns[start].x, towns[b].y - towns[start].y) - Math.hypot(towns[a].x - towns[start].x, towns[a].y - towns[start].y))[0];
    }
    const v = run.value(g);
    if (v < (minValue(kind) ?? 1)) continue;
    g.target = Math.max(1, Math.floor(v * (kind === 'beat' ? Math.min(0.6, share) : share)));
    base.goal = g;
    return base;
  }
  // nothing fair in the list: Pratishtha, or trade if the scenario before was a Pratishtha goal
  const kind: GoalKind = prevKind === 'pratishtha' ? 'trade' : 'pratishtha';
  base.goal = { kind, target: Math.max(1, Math.floor(run.value({ kind, target: 1 }) * share)) };
  return base;
}

/** Scenarios made by hand (region 1's first 10) tell the maker their goal kind here. */
export const handMade: { kind: (region: number, local: number) => GoalKind | null } = { kind: () => null };

/** Just the goal kind of a scenario (for "never the same twice in a row"). */
const kindCache = new Map<string, GoalKind>();
function makeKindOnly(region: number, local: number): GoalKind {
  const key = `${region}-${local}`;
  const hit = kindCache.get(key);
  if (hit) return hit;
  const k = handMade.kind(region, local) ?? makeScenario(region, local).goal.kind;
  kindCache.set(key, k);
  return k;
}

// ---------------------------------------------------------------- free maps

/**
 * A free game on any map you have opened: the map's towns and rivals with new
 * seasons every time, so there is always another game to play. The aim is
 * simply your best Pratishtha; nothing is scored or saved.
 */
export function freeScenario(region: number, mapNo: number, seed = 1 + Math.floor(Math.random() * 999_999)): ScenarioDef {
  let local = (mapNo - 1) * MAP_SIZE + 1 + (seed % 98);
  if (local % 10 === 0) local += 1;
  const base = makeScenario(region, local);
  return { ...base, level: 0, seed: hash(seed, region, mapNo, 0xf2ee), cards: undefined, goal: { kind: 'pratishtha', target: 1 } };
}

// ---------------------------------------------------------------- daily and weekly

const IST = (d: Date) => new Date(d.getTime() + 5.5 * 3600_000);
/** Today's key: the India date. */
export function dailyKey(now = new Date()): string { return IST(now).toISOString().slice(0, 10); }
/** This week's key: the Monday (India date) it started on. */
export function weekKey(now = new Date()): string {
  const ist = IST(now);
  const day = (ist.getUTCDay() + 6) % 7;
  return new Date(ist.getTime() - day * 86400_000).toISOString().slice(0, 10);
}
const keyHash = (k: string) => { let h = 7; for (const ch of k) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return h; };

/** Today's scenario: the same for everyone in India today, from the regions open so far, of middling difficulty. Pays no level progress. */
export function dailyScenario(regions = 1, key = dailyKey()): ScenarioDef {
  const h = keyHash(`vanik-day-${key}`);
  const region = 1 + (h % regions);
  const local = 101 + (h % 600);
  return { ...makeScenario(region, local), level: 0, seed: hash(h, 1) };
}
/** This week's region challenge: harder, the same for everyone this week. */
export function weeklyScenario(regions = 1, key = weekKey()): ScenarioDef {
  const h = keyHash(`vanik-week-${key}`);
  const region = 1 + (h % regions);
  const local = 700 + (h % 290);
  return { ...makeScenario(region, local % 100 === 0 ? local + 1 : local), level: 0 };
}
