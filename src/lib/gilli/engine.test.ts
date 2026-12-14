import { describe, expect, it } from 'vitest';
import { cloneState, goalFor, goalProgress, levelConfig, MAX_LEVEL, meterAt, needleAt, newGame, nextHit, playHit, ratingFor, tap, tick } from './engine';
import { themeFor } from './theme';

describe('Gilli Danda levels', () => {
  it('every level is valid and the same for everyone', () => {
    for (let L = 1; L <= MAX_LEVEL; L += 89) {
      const c = levelConfig(L);
      expect(c).toEqual(levelConfig(L));
      expect(c.hits).toBeGreaterThanOrEqual(3);
      expect(c.winds.length).toBe(c.hits);
      if (c.goal === 'zone') { expect(c.zoneTo - c.zoneFrom).toBeGreaterThanOrEqual(5); for (const f of c.fielders) expect(f.x < c.zoneFrom - 9 || f.x > c.zoneTo + 9).toBe(true); }
      else expect(c.target).toBeGreaterThan(0);
      for (const o of c.obstacles) expect(o.x).toBeGreaterThanOrEqual(14);
    }
  });
  it('gets harder: tough/extra tough/breather, wind from 5, obstacles from 8, fielders from 12', () => {
    expect(levelConfig(10).tough).toBe(true); expect(levelConfig(50).superTough).toBe(true); expect(levelConfig(15).breather).toBe(true);
    for (let L = 1; L < 5; L++) expect(levelConfig(L).winds.every((w) => w === 0)).toBe(true);
    for (let L = 1; L < 8; L++) expect(levelConfig(L).obstacles.length).toBe(0);
    for (let L = 1; L < 12; L++) expect(levelConfig(L).fielders.length).toBe(0);
    expect(levelConfig(9991).popTicks).toBeLessThan(levelConfig(1).popTicks);
    expect(goalFor(1)).toBe('longest');
    expect(new Set(Array.from({ length: 200 }, (_, i) => goalFor(i + 21))).size).toBe(3);
  });
  it('every level has a place in India', () => {
    for (let L = 1; L <= 2000; L += 17) expect(themeFor(L).label).toMatch(/^📍 .+, .+$/);
    expect(themeFor(1).place).toBe('village');
  });
});

describe('Gilli Danda play', () => {
  it('tap 1 pops the gilli with the power on the meter, tap 2 strikes it', () => {
    const s = newGame(1);
    for (let i = 0; i < 30; i++) tick(s);
    const m = meterAt(s);
    tap(s);
    expect(s.phase).toBe('pop'); expect(s.power).toBeCloseTo(m, 5);
    for (let i = 0; i < Math.round(s.cfg.popTicks / 2); i++) tick(s);
    expect(ratingFor(needleAt(s))).toBe('PERFECT');
    tap(s);
    expect(s.phase).toBe('fly');
  });
  it('never striking is a miss; striking too early is a miss', () => {
    const s = newGame(1); tap(s);
    for (let i = 0; i <= s.cfg.popTicks; i++) tick(s);
    expect(s.results[0].rating).toBe('MISS'); expect(s.results[0].distance).toBe(0);
    expect(ratingFor(0.05)).toBe('MISS'); expect(ratingFor(0.5)).toBe('PERFECT'); expect(ratingFor(0.4)).toBe('GOOD');
  });
  it('the distance is where the gilli really stops: more power and a better strike go further', () => {
    const base = newGame(1);
    const run = (p: number, u: number) => { const t = cloneState(base); playHit(t, p, u); return t.results[0].distance; };
    expect(run(1, 0.5)).toBeGreaterThan(run(0.5, 0.5));
    expect(run(1, 0.5)).toBeGreaterThan(run(1, 0.3));
    expect(run(1, 0.5)).toBe(run(1, 0.5)); // same input, same result
  });
  it('wind pushes the gilli, a tree stops it, a fielder can catch it', () => {
    const calm = newGame(1); calm.cfg = { ...calm.cfg, winds: [0, 0, 0] };
    const tail = newGame(1); tail.cfg = { ...tail.cfg, winds: [3, 3, 3] };
    playHit(calm, 0.8, 0.5); playHit(tail, 0.8, 0.5);
    expect(tail.results[0].distance).toBeGreaterThan(calm.results[0].distance);
    const tree = newGame(1); tree.cfg = { ...tree.cfg, winds: [0, 0, 0], obstacles: [{ kind: 'wall', x: 15, w: 0.6, h: 40 }] };
    playHit(tree, 1, 0.5);
    expect(tree.results[0].blocked).toBe(true); expect(tree.results[0].distance).toBeLessThan(15);
    const free = newGame(1); free.cfg = { ...free.cfg, winds: [0, 0, 0] }; playHit(free, 0.8, 0.5);
    const land = free.results[0].distance;
    const fld = newGame(1); fld.cfg = { ...fld.cfg, winds: [0, 0, 0], fielders: [{ x: land - 6, speed: 5, reach: 1.3, range: 12 }] };
    playHit(fld, 0.8, 0.5);
    expect(fld.results[0].caught).toBe(true); expect(fld.results[0].distance).toBe(0);
  });
  it('goals: total adds up, the level ends when the goal is reached or the hits run out', () => {
    const s = newGame(3); s.cfg = { ...s.cfg, goal: 'total', target: 30, winds: [0, 0, 0] };
    playHit(s, 0.6, 0.5); nextHit(s);
    expect(s.phase).toBe('won');
    const l = newGame(3); l.cfg = { ...l.cfg, goal: 'total', target: 9999, winds: [0, 0, 0] };
    for (let i = 0; i < 3; i++) { playHit(l, 0.5, 0.5); nextHit(l); }
    expect(l.phase).toBe('lost'); expect(goalProgress(l)).toBeGreaterThan(0);
  });
  it('a level never scores near the server limit', () => {
    const s = newGame(1); s.cfg = { ...s.cfg, winds: [3, 3, 3, 3], hits: 4 };
    for (let i = 0; i < 4 && s.phase === 'aim'; i++) { playHit(s, 1, 0.5); nextHit(s); }
    expect(s.score).toBeLessThan(20_000);
  });
});
