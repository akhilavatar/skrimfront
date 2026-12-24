import { describe, expect, it } from 'vitest';
import { continueFrom, newState, speedScoreFor, step, type Input } from './engine';
import { replayRun } from './clip';
import { makeLevel, weekKey, weeklyLevel } from './generator';
import { solve } from './solver';
import { LevelBuilder } from './build';

describe('Vanara Veer round 7: clips and the speed run', () => {
  it('a replay of the recorded inputs ends exactly like the run', () => {
    const L = makeLevel(57);
    const r = solve(L);
    const s = newState(L, { weapons: ['lathi', 'gulel'], weapon: 'lathi' });
    for (const inp of r.inputs) step(s, L, inp);
    const again = replayRun(L, r.inputs, { weapons: ['lathi', 'gulel'], weapon: 'lathi' });
    expect(again.status).toBe('won');
    expect(again.t).toBe(s.t);
    expect(again.kaudiCount).toBe(s.kaudiCount);
  });

  it('a run that carried on from a flag replays the same way', () => {
    const b = new LevelBuilder('jungle', 6); b.ground(6).checkpoint(2).gap(20).ground(10); const L = b.done({ id: 1, kingdom: 1, name: 'c' });
    const inputs: Input[] = [];
    let s = newState(L);
    const R: Input = { dir: 1, jump: false, attack: false };
    while (s.status === 'playing') { step(s, L, R); inputs.push(R); }
    expect(s.status).toBe('lost');
    s = continueFrom(s);
    for (let i = 0; i < 50; i++) { step(s, L, R); inputs.push(R); }
    const again = replayRun(L, inputs, {});
    expect(again.continues).toBe(1);
    expect(again.hero.x).toBe(s.hero.x);
  });

  it('the speed run is one level all week (Monday 6 AM IST), with no boss, and passes the checker', () => {
    expect(weekKey(new Date('2026-12-21T01:00:00Z'))).toBe('2026-12-21'); // Monday 6:30 AM IST
    expect(weekKey(new Date('2026-12-27T12:00:00Z'))).toBe('2026-12-21'); // Sunday
    expect(weekKey(new Date('2026-12-21T00:00:00Z'))).toBe('2026-12-14'); // Monday 5:30 AM IST: still last week
    const L = weeklyLevel('2026-12-21');
    expect(L.boss).toBe(undefined);
    expect(JSON.stringify(weeklyLevel('2026-12-21'))).toBe(JSON.stringify(L));
    const r = solve(L);
    expect(r.ok).toBe(true);
  });

  it('a faster speed run scores higher; carrying on scores nothing', () => {
    const L = weeklyLevel('2026-12-21');
    const s = newState(L); s.status = 'won'; s.t = 40;
    const u = newState(L); u.status = 'won'; u.t = 55;
    expect(speedScoreFor(s)).toBeGreaterThan(speedScoreFor(u));
    expect(speedScoreFor(s)).toBe(56000);
    u.continues = 1;
    expect(speedScoreFor(u)).toBe(0);
  });
});
