/**
 * Vanik — the checker. A good trader plays a scenario (against the same
 * bots you meet) to prove its goal can be reached. Goals are set below what
 * the checker reaches, so every scenario can be won.
 */
import { BRAINS, chooseAction, playBots } from './bot';
import { rng } from './rng';
import { act, goalValue, newGame, pratishtha, type Goal, type ScenarioDef, type State } from './sim';

export interface CheckResult { state: State; pratishtha: number; value: (g: Goal) => number }

export function playChecker(def: ScenarioDef): CheckResult {
  let s = newGame(def);
  const roll = rng(def.seed ^ 0x5eed);
  let guard = 0;
  while (!s.over && guard++ < 2000) {
    if (s.current === 0) s = act(s, chooseAction(s, BRAINS.good, roll));
    else s = playBots(s);
  }
  const end = s;
  return { state: end, pratishtha: pratishtha(end, 0).total, value: (g) => goalValue(end, g) };
}
