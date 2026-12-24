import { describe, expect, it } from 'vitest';
import { newChase, simulateChase, type ChaseKind } from './sim';

const KINDS: ChaseKind[] = ['foot', 'road', 'boat'];

describe('India Unbound chases', () => {
  it('a good runner catches the suspect on every kind of chase, every seed', () => {
    for (const k of KINDS) for (let seed = 1; seed <= 25; seed++) {
      const { c } = simulateChase(k, seed);
      expect(c.over, `${k} seed ${seed}`).toBe('caught');
    }
  });

  it('running into everything lets him get away', () => {
    for (const k of KINDS) expect(simulateChase(k, 4, { idle: true }).c.over).toBe('lost');
  });

  it('every row of obstacles leaves a lane open', () => {
    for (const k of KINDS) for (let seed = 1; seed <= 25; seed++) {
      const c = newChase(k, seed);
      const rows = new Map<number, Set<number>>();
      for (const o of c.obstacles) { if (!rows.has(o.z)) rows.set(o.z, new Set()); rows.get(o.z)!.add(o.lane); }
      for (const lanes of rows.values()) expect(lanes.size).toBeLessThan(3);
    }
  });

  it('nobody is run over: people only cause near misses on the road and water', () => {
    const { events } = simulateChase('road', 2, { idle: true });
    const bumps = events.filter((e) => e.t === 'bump' && e.kind === 'people').length;
    expect(events.filter((e) => e.t === 'nearMiss').length).toBe(bumps);
    const foot = simulateChase('foot', 2, { idle: true });
    expect(foot.events.some((e) => e.t === 'nearMiss')).toBe(false);
  });

  it('being spotted at the stake-out starts him further ahead', () => {
    expect(newChase('foot', 1, { spotted: true }).him.z).toBeGreaterThan(newChase('foot', 1).him.z);
  });
});

describe('India Unbound stake-outs', () => {
  it('exactly one person matches the description', async () => {
    const { stakeoutPlan } = await import('./stakeout');
    for (let seed = 1; seed <= 50; seed++) {
      const p = stakeoutPlan(seed);
      const m = p.walkers.filter((w) => w.top === p.top && w.bag === p.bag && w.cap === p.cap);
      expect(m.length).toBe(1);
      expect(m[0].him).toBe(true);
    }
  });
});
