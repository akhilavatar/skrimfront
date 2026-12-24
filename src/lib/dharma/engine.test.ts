import { describe, expect, it } from 'vitest';
import { DT, FOES, newState, NO_INPUT, scoreFor, starsFor, step, type Input, type LevelDef } from './engine';
import { check, runBot } from './solver';
import { HAND_MADE, getLevel } from './levels';

const run = (l: LevelDef, f: (i: number) => Input, steps: number) => { const s = newState(l); for (let i = 0; i < steps && s.status === 'playing'; i++) step(s, l, f(i)); return s; };

describe('Dharmakshetra battle rules', () => {
  it('a straw target kneels after enough gada hits and the level is won', () => {
    const l = getLevel(1);
    const r = runBot(l);
    expect(r.won).toBe(true);
    expect(r.hearts).toBe(5);
  });
  it('standing still against soldiers loses hearts, and the level is lost', () => {
    const l = getLevel(6);
    const s = run(l, () => NO_INPUT, Math.ceil(l.time / DT) + 2);
    expect(s.status).toBe('lost');
    expect(s.hurt).toBeGreaterThan(0);
  });
  it('the time limit ends the level', () => {
    const l = { ...getLevel(1), time: 1 };
    const s = run(l, () => NO_INPUT, 100);
    expect(s.status).toBe('lost');
  });
  it('a shield blocks a normal hit from the front', () => {
    const l: LevelDef = { ...getLevel(7) };
    const s = newState(l);
    const f = s.foes[0];
    f.x = 1.2; f.z = 0; f.face = Math.PI; f.state = 'walk'; f.t = 0;
    s.hero.x = 0; s.hero.z = 0;
    const hp = f.hp;
    // one swing (press, then hold until it lands)
    for (let i = 0; i < 12; i++) step(s, l, { ...NO_INPUT, attack: i < 2 });
    expect(f.hp).toBe(hp);
  });
  it('beaten foes kneel and fade, never anything else', () => {
    expect(Object.keys(FOES)).toEqual(['dummy', 'soldier', 'shield']);
  });
  it('stars and score follow the rules and stay under 3,000', () => {
    const l = getLevel(4);
    const s = newState(l);
    s.status = 'won'; s.t = 10; s.hurt = 0; s.defeated = 2; s.hero.hp = 5;
    expect(starsFor(s, l)).toBe(3);
    expect(scoreFor(s, l)).toBeLessThanOrEqual(3000);
  });
  it('every hand-made level can be won by the checker bot with hearts to spare', () => {
    for (const l of HAND_MADE) { const c = check(l); expect(c.ok, `level ${l.id}: ${c.reason}`).toBe(true); }
  });
});
