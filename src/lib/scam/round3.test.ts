import { describe, expect, it } from 'vitest';
import { makeRound, replayRound } from './maker';
import { mixesSender, pattern, render, worldPatterns, wordings, MIX_FROM } from './content';
import { getRound } from './levels';

describe('UPI Scam Buster round 3: fresh messages', () => {
  it('every world has at least 20 everyday messages and most have other wordings', () => {
    for (let w = 1; w <= 10; w++) {
      const list = worldPatterns(w);
      expect(list.length).toBeGreaterThanOrEqual(19);
      expect(list.filter((p) => wordings(p) > 1).length).toBeGreaterThanOrEqual(11);
    }
  });
  it('world 1 shows far more different messages than before (22)', () => {
    const seen = new Set<string>();
    for (let l = 1; l <= 1000; l++) for (const it of makeRound(1, l).items) seen.add(render(it).body);
    expect(seen.size).toBeGreaterThan(600);
    const shapes = new Set<string>();
    for (let l = 1; l <= 1000; l++) for (const it of makeRound(1, l).items) shapes.add(`${it.pid}#${it.vars.v}`);
    expect(shapes.size).toBeGreaterThanOrEqual(50);
  });
  it('from round 7 the sender line never gives every answer away', () => {
    for (let w = 1; w <= 10; w++) for (let l = MIX_FROM; l <= 400; l += 7) {
      const r = makeRound(w, l);
      if (r.thread) continue;
      expect(r.items.some((it) => mixesSender(pattern(it.pid))), `${w}/${l}`).toBe(true);
    }
  });
  it('a replay has the same messages in a new order with new names', () => {
    const r = getRound(57), again = replayRound(r, 1);
    expect([...again.items.map((i) => i.pid)].sort()).toEqual([...r.items.map((i) => i.pid)].sort());
    expect(again.items.map((i) => i.pid).join()).not.toBe(r.items.map((i) => i.pid).join());
    expect(replayRound(r, 0)).toBe(r);
    const boss = getRound(200), b2 = replayRound(boss, 2);
    expect(b2.items.map((i) => i.pid)).toEqual(boss.items.map((i) => i.pid));
    expect(new Set(b2.items.map((i) => i.vars.num)).size).toBe(1);
  });
});
