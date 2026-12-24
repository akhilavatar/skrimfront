import { describe, expect, it } from 'vitest';
import { DT, NO_INPUT, newState, step } from './engine';
import { getLevel } from './levels';
import { EMPTY, boostLevel, build, canBuild, countMission, levelOf } from './settlement';

describe('Sanjeevani camp', () => {
  it('a mission counts once: its first win brings people and supplies, a replay brings nothing', () => {
    let st = { ...EMPTY, built: {} };
    const a = countMission(st, 7, 3, 0);
    expect(a.people).toBe(3); expect(a.supplies).toBe(1);
    st = a.st;
    const b = countMission(st, 7, 3, 2);
    expect(b.people).toBe(0); expect(b.st).toBe(st);
    const c = countMission(st, 9999, 1, 4);
    expect(c.st.supplies).toBe(5); expect(c.st.people).toBe(4);
    expect(countMission(c.st, 9999, 1, 4).people).toBe(0);
    expect(countMission(c.st, 9998, 1, 4).people).toBe(1);
  });
  it('a building needs enough people and supplies, and costs supplies', () => {
    const st = { ...EMPTY, built: {}, people: 1, supplies: 3 };
    expect(canBuild(st, 'clinic').why).toBe('people');
    expect(canBuild(st, 'kitchen').ok).toBe(true);
    const n = build(st, 'kitchen');
    expect(levelOf(n, 'kitchen')).toBe(1); expect(n.supplies).toBe(0);
    expect(build(n, 'kitchen')).toBe(n);
  });
  it('no buildings: the mission is unchanged; a clinic makes first aid charge faster', () => {
    const l = getLevel(7);
    expect(boostLevel(l, { ...EMPTY, built: {} })).toBe(l);
    const b = boostLevel(l, { ...EMPTY, built: { clinic: 2 } });
    const s0 = newState(l), s1 = newState(b);
    for (let i = 0; i < Math.round(2 / DT); i++) { step(s0, l, NO_INPUT); step(s1, b, NO_INPUT); }
    expect(s1.team[0].special).toBeGreaterThan(s0.team[0].special);
  });
  it('a store room adds firecrackers only on missions that have them', () => {
    expect(boostLevel(getLevel(5), { ...EMPTY, built: { store: 2 } }).items).toBeUndefined();
    expect(boostLevel(getLevel(12), { ...EMPTY, built: { store: 2 } }).items!.crackers).toBe(4);
  });
});
