import { describe, expect, it } from 'vitest';
import { normalizeTrials, startTrial, stepTrial, TRIAL_DAYS, TRIALS, trialDone, trialResult, TRIAL_NOTES } from './trials';
import { lessonOf } from './lessons';
import { CROPS } from './crops';

const run = (id: Parameters<typeof startTrial>[0], heat = false) => {
  const t = startTrial(id);
  for (let k = 0; k < TRIAL_DAYS + 5; k++) stepTrial(t, { rain: 0, heat });
  return t;
};

describe('Kheti Duniya try-it plots', () => {
  it('has a lesson, crops and a note for every test', () => {
    for (const d of TRIALS) { expect(!!lessonOf(d.lesson)).toBe(true); expect(!!CROPS[d.crop]).toBe(true); expect(TRIAL_NOTES[d.id].length).toBeGreaterThan(20); }
  });

  it('runs 12 world days and stops', () => {
    const t = run('mulch');
    expect(t.days).toBe(TRIAL_DAYS);
    expect(trialDone(t)).toBe(true);
  });

  it('shows mulch keeping more water in the soil', () => {
    const r = trialResult(run('mulch', true));
    expect(r.a.water).toBeGreaterThan(r.b.water);
    expect(r.a.growth).toBeGreaterThanOrEqual(r.b.growth);
  });

  it('shows drip using less water', () => {
    const r = trialResult(run('drip'));
    expect(r.a.buckets).toBeLessThan(r.b.buckets);
  });

  it('shows a pulse partner keeping more soil food', () => {
    const r = trialResult(run('mixed'));
    expect(r.a.food).toBeGreaterThan(r.b.food);
  });

  it('shows treated seed standing the dry spell better', () => {
    const r = trialResult(run('treated'));
    expect(r.a.health).toBeGreaterThan(r.b.health);
  });

  it('opens a broken save', () => {
    const t = normalizeTrials([{ id: 'mulch', days: 99 }, { id: 'nope' }, 'x']);
    expect(t.length).toBe(3);
    expect(t[0]!.days).toBe(TRIAL_DAYS);
    expect(t[1]).toBeNull();
  });
});
