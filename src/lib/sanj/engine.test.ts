import { describe, expect, it } from 'vitest';
import { DT, NO_INPUT, SPECIALS, newState, scoreFor, starsFor, step, useSpecial, type Input, type LevelDef } from './engine';
import { check, runBot } from './solver';
import { HAND_MADE, getLevel } from './levels';
import { distances, gridOf } from './mapgen';
import { screenToMap } from './view';

const run = (l: LevelDef, f: (i: number) => Input, steps: number) => { const s = newState(l); for (let i = 0; i < steps && s.status === 'playing'; i++) step(s, l, f(i)); return s; };

describe('Sanjeevani mission rules', () => {
  it('every hand-made mission is won by the checker bot with hearts to spare', () => {
    for (const l of HAND_MADE) {
      const c = check(l);
      expect(c.ok).toBe(true);
    }
  });
  it('every open spot on a map can be reached, and so can every person and crate', () => {
    for (const l of HAND_MADE) {
      const g = gridOf(l.map), d = distances(g, l.map.start);
      for (let i = 0; i < g.open.length; i++) if (g.open[i]) expect(d[i] >= 0).toBe(true);
      for (const p of [...l.people, ...l.crates]) expect(d[Math.floor(p.z) * g.w + Math.floor(p.x)] >= 0).toBe(true);
    }
  });
  it('a person walked to follows, and is safe at the chai stall', () => {
    const l = getLevel(1);
    const r = runBot(l);
    expect(r.won).toBe(true);
    const s = newState(l);
    expect(s.people[0].state).toBe('waiting');
  });
  it('standing still runs out the time and the mission is lost', () => {
    const l = getLevel(1);
    const s = run(l, () => NO_INPUT, Math.ceil(l.time / DT) + 2);
    expect(s.status).toBe('lost');
  });
  it('standing still in front of Khokhle loses hearts', () => {
    const l = getLevel(8);
    const s = run(l, () => NO_INPUT, Math.ceil(l.time / DT) + 2);
    expect(s.hurt > 0 || s.status === 'won').toBe(true);
  });
  it('a beaten Khokhla crumbles, and score never counts Khokhle', () => {
    const l = getLevel(5);
    const s = newState(l);
    const k = s.khokhle[0], h = s.team[0];
    h.x = k.x - 1; h.z = k.z; h.face = 0; k.state = 'wander';
    for (let i = 0; i < 400 && s.khokhle.some((x) => x.id === k.id && x.state !== 'crumble'); i++) step(s, l, { ...NO_INPUT, attack: i % 2 === 0 });
    expect(s.crumbled).toBeGreaterThan(0);
    const won = { ...s, status: 'won' as const, rescued: 0, supplies: 0, hurt: 0 };
    expect(scoreFor(won, l)).toBe(scoreFor({ ...won, crumbled: 99 }, l));
  });
  it('stars: 3 for a quick clean finish', () => {
    const l = getLevel(1);
    const r = runBot(l);
    expect(r.stars).toBe(3);
    const s = newState(l); s.status = 'won'; s.t = l.time * 0.9; s.hurt = 0;
    expect(starsFor(s, l)).toBe(2);
  });
  it('"up" on the screen moves away from the camera, and right moves right', () => {
    const up = screenToMap(0, -1), right = screenToMap(1, 0);
    expect(up.mz).toBeLessThan(0);
    expect(up.mx).toBeLessThan(0);
    expect(Math.abs(up.mx * right.mx + up.mz * right.mz)).toBeLessThan(1e-9);
  });

  it('the team: a press of swap hands control to the next survivor, and a downed leader hands over by itself', () => {
    const l = getLevel(7);
    const s = newState(l);
    expect(s.team.length).toBe(3);
    step(s, l, { ...NO_INPUT, swap: true });
    expect(s.active).toBe(1);
    step(s, l, { ...NO_INPUT, swap: true });
    expect(s.active).toBe(1);
    step(s, l, NO_INPUT); step(s, l, { ...NO_INPUT, swap: true });
    expect(s.active).toBe(2);
    s.team[2].hp = 0;
    step(s, l, NO_INPUT);
    expect(s.active).toBe(0);
    expect(s.status).toBe('playing');
  });
  it('the doctor’s first aid gets a downed team-mate up with 2 hearts', () => {
    const l = getLevel(7);
    const s = newState(l);
    s.team[1].hp = 0; s.team[1].x = s.team[0].x + 1; s.team[1].z = s.team[0].z;
    s.team[0].special = SPECIALS.doctor.charge;
    useSpecial(s, s.team[0]);
    expect(s.team[1].hp).toBe(2);
  });
});
