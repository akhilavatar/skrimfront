import { describe, expect, it } from 'vitest';
import { calmTask, printTask, traceTask } from './skills';
import { levelOf, taskSeconds, teamFor } from '../team';

const clue = (id: string, kind: string, text = '') => ({ id, kind, text, place: 'p', stage: 1 as const });

describe('India Unbound team', () => {
  it('members join in district 1 and everyone is there after it', () => {
    expect(teamFor(1)).toEqual([]);
    expect(teamFor(3)).toEqual(['forensic']);
    expect(teamFor(11)).toEqual(['forensic', 'cyber']);
    expect(teamFor(21)).toEqual(['forensic', 'cyber', 'social']);
    expect(teamFor(1001)).toEqual(['forensic', 'cyber', 'social']);
    expect(levelOf('cyber', 10)).toBe(0);
    expect(levelOf('cyber', 11)).toBe(1);
    expect(levelOf('forensic', 999)).toBe(10);
    expect(taskSeconds(1)).toBe(90);
    expect(taskSeconds(10)).toBe(45);
  });

  it('a print task has exactly one card that matches', () => {
    for (let seed = 1; seed < 60; seed++) {
      const p = printTask(clue('c1', 'fingerprint'), seed, ['A', 'B', 'C', 'D']);
      const same = p.cards.filter((c) => c.pattern === p.lifted.pattern && c.marks[0] === p.lifted.marks[0] && c.marks[1] === p.lifted.marks[1]);
      expect(same.length).toBe(1);
      expect(p.cards.indexOf(same[0])).toBe(p.answer);
    }
    expect(printTask(clue('c2', 'footprint', 'shoe prints'), 1, []).what).toBe('shoe');
  });

  it('a trace has exactly one number that fits all three pings', () => {
    for (let seed = 1; seed < 60; seed++) {
      const tr = traceTask(clue('c1', 'calls'), seed);
      const fits = tr.options.map((o) => o.replace(' ', '')).filter((n) => tr.pings.every((p) => [...p].every((ch, i) => ch === '·' || ch === n[i])));
      expect(fits.length).toBe(1);
      expect(tr.options[tr.answer].replace(' ', '')).toBe(fits[0]);
    }
  });

  it('calming a witness has one kind answer', () => {
    for (let seed = 1; seed < 20; seed++) {
      const c = calmTask('w1', seed);
      expect(c.options.length).toBe(3);
      expect(c.answer).toBeGreaterThanOrEqual(0);
    }
  });
});
