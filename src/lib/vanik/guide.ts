/**
 * Vanik — the guided first game: a short game on the first Deccan map that
 * teaches one thing at a time. Each step allows only its own move, so a new
 * player can't get lost; after the steps they play the last seasons freely.
 */
import { DECCAN_1 } from './maps';
import type { Action, ScenarioDef } from './sim';

export const GUIDE_KEY = 'vanik_guide_done';
export function guideDone(): boolean { try { return !!localStorage.getItem(GUIDE_KEY); } catch { return true; } }
export function markGuideDone() { try { localStorage.setItem(GUIDE_KEY, '1'); } catch { /* ignore */ } }

const good = { monsoon: 'good' as const, boosts: [] };
export const GUIDE_DEF: ScenarioDef = {
  level: 0, region: 1, seed: 4242, towns: DECCAN_1.towns, links: DECCAN_1.links, turns: 4, actions: 2,
  start: { town: 0, money: 120 }, bots: [], goal: { kind: 'towns', target: 2 },
  cards: [good, good, { monsoon: 'good', boosts: [{ town: 2, good: 'kapas', extra: 2, why: 'festival' }] }, good],
  works: [{ id: 0, town: 0, kind: 'stepwell', cost: 40 }],
};

export interface GuideStep {
  /** i18n key of what the coach says */
  say: string;
  /** the town to look at */
  town: number;
  /** the move this step allows (none: tap the town to go on) */
  move?: (a: Action) => boolean;
}

export const GUIDE_STEPS: GuideStep[] = [
  { say: 'g1', town: 0 },
  { say: 'g2', town: 0, move: (a) => a.kind === 'workshop' && a.town === 0 && a.good === 'kapas' },
  { say: 'g3', town: 0, move: (a) => a.kind === 'route' && a.link === 0 },
  { say: 'g4', town: 1, move: (a) => a.kind === 'sell' && a.to === 1 },
  { say: 'g5', town: 0, move: (a) => a.kind === 'fund' && a.work === 0 },
  { say: 'g6', town: 0 },
];
