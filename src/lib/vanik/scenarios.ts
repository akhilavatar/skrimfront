/**
 * Vanik — the scenarios. Round 1 has the first 10, made by hand on the first
 * Deccan map; round 3 gives them rivals with styles and levels. The rest
 * come from the scenario maker (maker.ts).
 *
 * A goal's target is never written by hand: the checker plays the scenario
 * first and the target is set to a share of what it reached, so every
 * scenario can be won.
 */
import { playChecker } from './checker';
import { hash } from './rng';
import { DECCAN_1 } from './maps';
import { handMade, makeScenario, REGION_SIZE } from './maker';
import { regionsBuilt } from './regions';

export { REGION_SIZE };
import type { BotLevel, BotStyle, GoalKind, ScenarioDef } from './sim';


interface Rival { name: string; style: BotStyle; level: BotLevel; start: number; money: number }
interface Hand { start: number; money: number; turns: number; rivals: Rival[]; goal: GoalKind; share: number }

/** The rival traders (all fictional), one for each style. */
export const RIVALS: Record<BotStyle, string> = { careful: 'rivalMadhav', builder: 'rivalRatna', baron: 'rivalKesav', guild: 'rivalSarala' };
const R = (style: BotStyle, level: BotLevel, start: number, money: number): Rival => ({ name: RIVALS[style], style, level, start, money });

const HAND: Hand[] = [
  { start: 0, money: 100, turns: 6, rivals: [], goal: 'towns', share: 0.6 },
  { start: 0, money: 100, turns: 7, rivals: [R('careful', 'easy', 3, 80)], goal: 'money', share: 0.6 },
  { start: 2, money: 100, turns: 7, rivals: [R('builder', 'easy', 6, 90)], goal: 'workshops', share: 0.65 },
  { start: 5, money: 110, turns: 8, rivals: [R('baron', 'easy', 1, 100)], goal: 'pratishtha', share: 0.62 },
  { start: 1, money: 100, turns: 8, rivals: [R('guild', 'easy', 4, 100)], goal: 'towns', share: 0.65 },
  { start: 6, money: 120, turns: 8, rivals: [R('careful', 'medium', 3, 100)], goal: 'money', share: 0.64 },
  { start: 3, money: 100, turns: 9, rivals: [R('builder', 'medium', 0, 110)], goal: 'beat', share: 0.5 },
  { start: 4, money: 110, turns: 9, rivals: [R('baron', 'easy', 6, 110), R('careful', 'easy', 1, 90)], goal: 'pratishtha', share: 0.66 },
  { start: 0, money: 90, turns: 10, rivals: [R('guild', 'medium', 2, 120)], goal: 'beat', share: 0.55 },
  { start: 2, money: 100, turns: 10, rivals: [R('builder', 'medium', 7, 120), R('baron', 'medium', 6, 100)], goal: 'pratishtha', share: 0.7 },
];

/** How many scenarios are built so far (never shown to players). */
export function levelsAvailable(): number { return regionsBuilt() * REGION_SIZE; }

handMade.kind = (region, local) => (region === 1 && local <= HAND.length ? getScenario(local).goal.kind : null);

const cache = new Map<number, ScenarioDef>();

/** Scenario number n (1 = the first). Throws for one that isn't built yet. */
export function getScenario(level: number): ScenarioDef {
  const hit = cache.get(level);
  if (hit) return hit;
  if (level < 1 || level > levelsAvailable()) throw new Error(`Scenario ${level} is not built yet.`);
  const region = Math.ceil(level / REGION_SIZE), local = level - (region - 1) * REGION_SIZE;
  const h = region === 1 ? HAND[local - 1] : undefined;
  if (!h) { const d = makeScenario(region, local, level); cache.set(level, d); return d; }
  const map = DECCAN_1;
  const def: ScenarioDef = {
    level, region: 1, seed: hash(level, 1, 7), towns: map.towns, links: map.links, turns: h.turns, actions: 2,
    start: { town: h.start, money: h.money },
    bots: h.rivals.map((r) => ({ ...r })),
    goal: { kind: h.goal, target: 1 },
  };
  def.goal = targetFor(def, h.goal, h.share);
  cache.set(level, def);
  return def;
}

/** Sets a goal's target from the checker's play (and falls back to Pratishtha if the checker can't win a "beat the rival" goal). */
export function targetFor(def: ScenarioDef, kind: GoalKind, share: number): ScenarioDef['goal'] {
  const run = playChecker({ ...def, goal: { kind, target: 1 } });
  const v = run.value({ kind, target: 1 });
  if (kind === 'beat' && v < 4) return targetFor(def, 'pratishtha', share);
  const target = Math.max(1, Math.floor(v * share));
  return { kind, target };
}
