/**
 * Vanik — the scenarios. Round 1 has the first 10, made by hand on the first
 * Deccan map, one easy rival each. Round 6 adds the scenario maker for all
 * 1,000 of the region.
 *
 * A goal's target is never written by hand: the checker plays the scenario
 * first and the target is set to a share of what it reached, so every
 * scenario can be won.
 */
import { playChecker } from './checker';
import { hash } from './rng';
import { DECCAN_1 } from './maps';
import type { GoalKind, ScenarioDef } from './sim';

export const REGION_SIZE = 1_000;

interface Hand { start: number; money: number; turns: number; rival?: { start: number; money: number }; goal: GoalKind; share: number }

const HAND: Hand[] = [
  { start: 0, money: 100, turns: 6, goal: 'towns', share: 0.6 },
  { start: 0, money: 100, turns: 7, rival: { start: 3, money: 80 }, goal: 'money', share: 0.6 },
  { start: 2, money: 100, turns: 7, rival: { start: 6, money: 90 }, goal: 'workshops', share: 0.65 },
  { start: 5, money: 110, turns: 8, rival: { start: 1, money: 100 }, goal: 'pratishtha', share: 0.62 },
  { start: 1, money: 100, turns: 8, rival: { start: 4, money: 100 }, goal: 'towns', share: 0.65 },
  { start: 6, money: 120, turns: 8, rival: { start: 3, money: 100 }, goal: 'money', share: 0.64 },
  { start: 3, money: 100, turns: 9, rival: { start: 0, money: 110 }, goal: 'beat', share: 0.5 },
  { start: 4, money: 110, turns: 9, rival: { start: 6, money: 110 }, goal: 'pratishtha', share: 0.66 },
  { start: 0, money: 90, turns: 10, rival: { start: 2, money: 120 }, goal: 'beat', share: 0.55 },
  { start: 2, money: 100, turns: 10, rival: { start: 7, money: 120 }, goal: 'pratishtha', share: 0.7 },
];

/** How many scenarios are built so far (never shown to players). */
export function levelsAvailable(): number { return HAND.length; }

const cache = new Map<number, ScenarioDef>();

/** Scenario number n (1 = the first). Throws for one that isn't built yet. */
export function getScenario(level: number): ScenarioDef {
  const hit = cache.get(level);
  if (hit) return hit;
  const h = HAND[level - 1];
  if (!h) throw new Error(`Scenario ${level} is not built yet.`);
  const map = DECCAN_1;
  const def: ScenarioDef = {
    level, region: 1, seed: hash(level, 1, 7), towns: map.towns, links: map.links, turns: h.turns, actions: 2,
    start: { town: h.start, money: h.money },
    bots: h.rival ? [{ name: 'rivalMadhav', style: 'easy', start: h.rival.start, money: h.rival.money }] : [],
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
