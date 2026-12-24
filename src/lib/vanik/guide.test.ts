import { describe, expect, it } from 'vitest';
import { GUIDE_DEF, GUIDE_STEPS } from './guide';
import { NOTES } from './notes';
import { T } from './i18n';
import { act, goalMet, isLegal, legalActions, newGame } from './sim';
import { BRAINS, chooseAction } from './bot';
import { rng } from './rng';

describe('Vanik round 8: the guided first game and history notes', () => {
  it('each guided step can be done in order, and the game can then be finished', () => {
    let s = newGame(GUIDE_DEF);
    for (const step of GUIDE_STEPS) {
      if (!step.move) continue;
      const a = legalActions(s).find((m) => step.move!(m));
      expect(a, `step ${step.say}`).toBeTruthy();
      expect(isLegal(s, a!)).toBe(true);
      s = act(s, a!);
    }
    expect(s.turn).toBe(3);
    const roll = rng(1);
    while (!s.over) s = act(s, chooseAction(s, BRAINS.good, roll));
    expect(goalMet(s)).toBe(true);
  });
  it('every note and guide step has text', () => {
    for (const n of NOTES) { expect(T[`n_${n.id}`], n.id).toBeTruthy(); expect(T[`n_${n.id}_t`], n.id).toBeTruthy(); }
    for (const st of GUIDE_STEPS) expect(T[st.say]).toBeTruthy();
  });
});
