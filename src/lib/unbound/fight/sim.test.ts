import { describe, expect, it } from 'vitest';
import { FOES, bot, input, newFight, simulate, step, type Input } from './sim';
import type { FoeKind } from '../case/types';

const KINDS = Object.keys(FOES) as FoeKind[];

describe('India Unbound fights', () => {
  it('a good player wins against every kind of foe, every seed', () => {
    for (const k of KINDS) for (let seed = 1; seed <= 20; seed++) {
      const { f } = simulate([k], seed);
      expect(f.over, `${k} seed ${seed}`).toBe('won');
      expect(f.foes.every((x) => x.st === 'cuffed')).toBe(true);
    }
  });

  it('a good player wins group fights and boss fights', () => {
    const groups: FoeKind[][] = [['goon', 'goon'], ['goon', 'knife', 'goon'], ['bruiser', 'runner'], ['armed', 'goon', 'knife'], ['boss', 'goon', 'goon']];
    for (const g of groups) for (let seed = 1; seed <= 10; seed++) {
      const { f } = simulate(g, seed);
      expect(f.over, `${g.join('+')} seed ${seed}`).toBe('won');
      expect(f.time).toBeLessThan(180);
    }
  });

  it('standing still loses; easy fights are gentler', () => {
    const idle = simulate(['goon', 'goon'], 3, { idle: true });
    expect(idle.f.over).toBe('lost');
    const easy = simulate(['goon', 'goon'], 3, { idle: true, easy: true });
    expect(easy.f.time).toBeGreaterThan(idle.f.time * 1.5);
  });

  it('nobody is killed: foes only go down and are cuffed, and knives and guns are taken away', () => {
    const { f, events } = simulate(['knife', 'armed'], 7);
    expect(f.foes.every((x) => x.st === 'cuffed' && !x.armed)).toBe(true);
    expect(events.filter((e) => e.t === 'disarmed').length).toBe(2);
    expect(f.foes.every((x) => x.fight >= 0)).toBe(true);
  });

  it('fights start the same from the same seed', () => {
    const a = simulate(['boss', 'goon'], 11), b = simulate(['boss', 'goon'], 11);
    expect(a.f.time).toBe(b.f.time);
    expect(a.f.off.hp).toBe(b.f.off.hp);
    expect(newFight(['armed'], 1).foes[0].x).toBeGreaterThan(newFight(['goon'], 1).foes[0].x);
  });
  // the bot at full skill uses no dice of the fight's own, like a real player
  it('plays a fight the same way again from its recorded presses (for clips)', () => {
    const foes: FoeKind[] = ['goon', 'knife', 'bruiser'];
    const f = newFight(foes, 777), rec: [number, Input][] = [], mind = new Map<string, boolean>();
    let k = 0;
    while (!f.over && k < 60 * 180) { const i = bot(f, 1, mind); if (i) { rec.push([k, i]); input(f, i); } step(f, 1 / 60); k++; }
    const g = newFight(foes, 777), at = new Map<number, Input[]>();
    for (const [s0, i] of rec) at.set(s0, [...(at.get(s0) ?? []), i]);
    for (let j = 0; j < k; j++) { for (const i of at.get(j) ?? []) input(g, i); step(g, 1 / 60); }
    expect(g.over).toBe(f.over);
    expect(JSON.stringify(g.foes)).toBe(JSON.stringify(f.foes));
    expect(g.off.hp).toBe(f.off.hp);
  });
});
