import { describe, expect, it } from 'vitest';
import { DT, FOES, newState, NO_INPUT, scoreFor, starsFor, step, type Input, type LevelDef } from './engine';
import { check, runBot } from './solver';
import { HAND_MADE, getLevel } from './levels';
import { check as checkFish } from '../archery/checker';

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
    expect(Object.keys(FOES)).toEqual(['dummy', 'soldier', 'shield', 'target', 'archer', 'chariot', 'elephant', 'sentry', 'champion']);
    const l = getLevel(3), s = newState(l);
    s.foes[0].hp = 1; s.foes[0].x = 1; s.foes[0].z = 0; s.foes[0].face = Math.PI; s.hero.x = 0; s.hero.z = 0;
    for (let i = 0; i < 12; i++) step(s, l, { ...NO_INPUT, attack: i < 2 });
    expect(s.foes[0].state).toBe('kneel');
  });
  it('army archers shoot practice arrows, and a named hero yields instead of fading', () => {
    const l = getLevel(31), s = newState(l);
    let shot = false;
    for (let i = 0; i < 600 && !shot; i++) { step(s, l, NO_INPUT); if (s.foeArrows.length) shot = true; }
    expect(shot).toBe(true);
    const d = getLevel(40), sd = newState(d);
    expect(sd.foes[0].kind).toBe('champion');
    sd.foes[0].hp = 0.5; sd.foes[0].state = 'recover'; sd.foes[0].x = 1; sd.foes[0].z = 0; sd.hero.x = 0; sd.hero.z = 0;
    for (let i = 0; i < 12; i++) step(sd, d, { ...NO_INPUT, attack: i < 2 });
    expect(sd.status).toBe('won');
    for (let i = 0; i < 200; i++) step(sd, d, NO_INPUT);
    expect(sd.foes.length).toBe(1); // still there, weapon lowered
  });
  it('stars and score follow the rules and stay under 3,000', () => {
    const l = getLevel(4);
    const s = newState(l);
    s.status = 'won'; s.t = 10; s.hurt = 0; s.defeated = 2; s.hero.hp = 5;
    expect(starsFor(s, l)).toBe(3);
    expect(scoreFor(s, l)).toBeLessThanOrEqual(3000);
  });
  it('every hand-made level can be won by the checker bot with hearts to spare', () => {
    for (const l of HAND_MADE) {
      if (l.fisheye) { const f = checkFish(l.fisheye); expect(f.ok, `level ${l.id}: ${f.why}`).toBe(true); continue; }
      const c = check(l); expect(c.ok, `level ${l.id}: ${c.reason}`).toBe(true);
    }
  });
  it("Arjuna's full draw goes through a shield and a quick shot does not", () => {
    const l = getLevel(17);
    const s = newState(l);
    const f = s.foes[0];
    f.x = 5; f.z = 0; f.face = Math.PI; f.state = 'walk';
    s.hero.x = 0; s.hero.z = 0;
    const hp = f.hp;
    // a quick tap: blocked
    step(s, l, { ...NO_INPUT, attack: true, ax: 1, az: 0 }); step(s, l, { ...NO_INPUT, ax: 1, az: 0 });
    for (let i = 0; i < 30; i++) { f.x = 5; f.state = 'walk'; step(s, l, NO_INPUT); }
    expect(f.hp).toBe(hp);
    // a full draw: goes through
    for (let i = 0; i < 40; i++) step(s, l, { ...NO_INPUT, attack: true, ax: 1, az: 0 });
    step(s, l, { ...NO_INPUT, ax: 1, az: 0 });
    for (let i = 0; i < 30; i++) { f.x = 5; f.state = 'walk'; step(s, l, NO_INPUT); }
    expect(f.hp).toBeLessThan(hp);
  });
  it('switching brothers works only where the level allows it', () => {
    const l = getLevel(1);
    const s = newState(l);
    step(s, l, { ...NO_INPUT, switchTo: 'arjuna' });
    expect(s.hero.brother).toBe('bhima');
    const l2: LevelDef = { ...l, brothers: ['bhima', 'arjuna'] };
    const s2 = newState(l2);
    step(s2, l2, { ...NO_INPUT, switchTo: 'arjuna' });
    expect(s2.hero.brother).toBe('arjuna');
    step(s2, l2, { ...NO_INPUT, switchTo: 'bhima' });
    expect(s2.hero.brother).toBe('arjuna'); // a short wait between switches
  });
  it("Yudhishthira's stance gives back a heart, Nakula charges, Sahadeva's foresight slows strikes", () => {
    const y = getLevel(22), sy = newState(y);
    sy.hero.hp = 3; sy.hero.special = 99;
    step(sy, y, { ...NO_INPUT, special: true });
    expect(sy.hero.hp).toBe(4);
    const n = getLevel(25), sn = newState(n);
    sn.hero.special = 99; const x0 = sn.hero.x, z0 = sn.hero.z;
    step(sn, n, { ...NO_INPUT, special: true }); for (let i = 0; i < 10; i++) step(sn, n, NO_INPUT);
    expect(Math.hypot(sn.hero.x - x0, sn.hero.z - z0)).toBeGreaterThan(2);
    const d = getLevel(27), sd = newState(d);
    sd.hero.special = 99;
    step(sd, d, { ...NO_INPUT, special: true });
    expect(sd.hero.foresight).toBeGreaterThan(4);
  });
  it('moving targets go round the field', () => {
    const l = getLevel(12);
    const s = newState(l);
    const a0 = Math.atan2(s.foes[0].z, s.foes[0].x);
    for (let i = 0; i < 60; i++) step(s, l, NO_INPUT);
    expect(Math.abs(Math.atan2(s.foes[0].z, s.foes[0].x) - a0)).toBeGreaterThan(0.2);
  });
});
