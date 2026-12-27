import { describe, expect, it } from 'vitest';
import { addRun, allDone, dayBefore, goalsFor, HATS, hatOpen, nextStreak, NO_STREAK, streakNow } from './loop';
import { LevelBuilder } from './build';
import { newState, RUN_INPUT, scoreFor, step, timeBadge } from './engine';
import { replay } from './solver';
import { rowOf } from './i18n';

describe('Awaaz Uchhal — reasons to come back (round 8 of the improvements)', () => {
  it('the daily streak grows on back-to-back days and starts again after a missed day', () => {
    expect(dayBefore('2027-03-01')).toBe('2027-02-28');
    let s = nextStreak(NO_STREAK, '2027-01-01');
    s = nextStreak(s, '2027-01-01');
    expect(s.days).toBe(1);
    s = nextStreak(s, '2027-01-02'); s = nextStreak(s, '2027-01-03');
    expect(s.days).toBe(3);
    expect(streakNow(s, '2027-01-04')).toBe(3);
    expect(streakNow(s, '2027-01-05')).toBe(0);
    s = nextStreak(s, '2027-01-05');
    expect(s.days).toBe(1);
    expect(s.best).toBe(3);
  });
  it('hats open with a streak', () => {
    const pagdi = HATS.find((h) => h.id === 'pagdi')!;
    expect(hatOpen(pagdi, 0, 2)).toBe(false);
    expect(hatOpen(pagdi, 0, 3)).toBe(true);
  });
  it("today's 3 goals are the same for everyone, differ by day, and fill up from runs", () => {
    const a = goalsFor('2027-01-10');
    expect(JSON.stringify(a)).toBe(JSON.stringify(goalsFor('2027-01-10')));
    expect(a.goals).toHaveLength(3);
    expect(new Set(a.goals.map((g) => g.kind)).size).toBe(3);
    for (const g of a.goals) expect(rowOf(`goal_${g.kind}`)).toBeDefined();
    let g = a;
    for (let i = 0; i < 10; i++) g = addRun(g, { won: true, voice: true, shells: 40, nearMisses: 2, stars: 3, daily: i % 2 === 0, bestCombo: 3 });
    expect(allDone(g)).toBe(true);
  });
});

describe('Awaaz Uchhal — near misses, combos and the time badge', () => {
  it('passing over an obstacle by a hair is a near miss; a big clear jump is not', () => {
    const b = new LevelBuilder(); b.ground(30).block('pot', 0.3, 0.6, 15);
    const lvl = b.done({ id: 910, world: 1, name: 'near' });
    const hz = lvl.hazards[0];
    const pass = (above: number) => {
      const s = newState(lvl);
      Object.assign(s.hero, { x: hz.x - 0.62, y: hz.y + hz.h + above, vy: 3, onGround: false, standing: -1, airT: 0.2, sinceGround: 1, inJump: true });
      for (let i = 0; i < 12; i++) step(s, lvl, RUN_INPUT);
      return s;
    };
    const close = pass(0.2), far = pass(1.0);
    expect(close.hits).toBe(0);
    expect(close.nearMisses).toBe(1);
    expect(far.nearMisses).toBe(0);
  });
  it('3 shells in one jump is a combo worth bonus points', () => {
    const b = new LevelBuilder(); b.ground(30);
    for (const x of [2.7, 3.2, 3.7]) b.shellAt(x, 0.8);
    const lvl = b.done({ id: 911, world: 1, name: 'combo' });
    const s = newState(lvl);
    Object.assign(s.hero, { x: 2, y: 0.3, vy: 5, onGround: false, standing: -1, airT: 0.1, sinceGround: 1, inJump: true });
    for (let i = 0; i < 60; i++) step(s, lvl, RUN_INPUT);
    expect(s.kaudiCount).toBe(3);
    expect(s.bestCombo).toBe(3);
    expect(s.comboPoints).toBe(10);
  });
  it('the time badge: a clean run gets it, standing around does not', () => {
    const b = new LevelBuilder(); b.ground(40);
    const lvl = b.done({ id: 912, world: 1, name: 'fast' });
    expect(timeBadge(replay(lvl, []), lvl)).toBe(true);
    const slow = newState(lvl);
    for (let i = 0; i < 2000 && slow.status === 'playing'; i++) step(slow, lvl, { ...RUN_INPUT, move: i < 300 ? 0 : 2 });
    expect(slow.status).toBe('won');
    expect(timeBadge(slow, lvl)).toBe(false);
  });
});

describe('Awaaz Uchhal — Lambi Daud (round 9 of the improvements)', () => {
  it('the same road for everyone all day, a new one tomorrow; it grows while you play and ends when hearts run out', async () => {
    const { startEndless, growEndless, endlessEnd, ENDLESS_STRETCHES } = await import('./generator');
    const a = startEndless('2027-01-05'), b = startEndless('2027-01-05'), c = startEndless('2027-01-06');
    expect(JSON.stringify(a.level.solids)).toBe(JSON.stringify(b.level.solids));
    expect(JSON.stringify(a.level.solids)).not.toBe(JSON.stringify(c.level.solids));
    const s = newState(a.level);
    const end0 = endlessEnd(a);
    expect(growEndless(a, s)).toBe(true);
    expect(endlessEnd(a)).toBeGreaterThan(end0);
    expect(s.collected.length).toBe(a.level.kaudi.length);
    expect(s.moverStart.length).toBe(a.level.hazards.length);
    expect(a.built).toBeLessThan(ENDLESS_STRETCHES);
    // stand still in front of a gap: hearts run out and the run ends (no going back to a rest spot)
    for (let i = 0; i < 20000 && s.status === 'playing'; i++) step(s, a.level, RUN_INPUT);
    expect(s.status === 'lost' || s.status === 'won').toBe(true);
    expect(scoreFor(s, a.level)).toBeGreaterThan(0);
  });
});
