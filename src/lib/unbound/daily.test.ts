import { describe, expect, it } from 'vitest';
import { caseDay, caseWeek, dailyCase, dailyCaseNo, endlessCase, weeklyCaseNo } from './daily';
import { playCase } from './case/check';
import { newCase, replayAct, setRecorder, type Act } from './case/engine';
import { teamFor } from './team';

describe('India Unbound daily case, weekly challenge and endless cases', () => {
  it('changes the day at 6 AM IST and the week on Monday', () => {
    expect(caseDay(Date.parse('2027-01-05T00:20:00Z'))).toBe('2027-01-04');
    expect(caseDay(Date.parse('2027-01-05T00:40:00Z'))).toBe('2027-01-05');
    expect(caseWeek(Date.parse('2027-01-10T12:00:00Z'))).toBe('2027-01-04');
  });
  it('picks ordinary daily cases and boss weekly cases, never a story mission', () => {
    for (let d = 1; d <= 28; d++) {
      const day = `2027-02-${String(d).padStart(2, '0')}`, n = dailyCaseNo(day), local = ((n - 1) % 1000) + 1;
      expect(local % 10).not.toBe(0);
      expect([111, 222, 333, 444, 555, 666, 777, 888]).not.toContain(local);
      expect(weeklyCaseNo(day) % 100).toBe(0);
    }
  });
  it('records a played case so that replaying the actions closes it the same way (what the server does)', () => {
    const def = dailyCase('2027-02-10'), acts: Act[] = [];
    setRecorder((a) => acts.push(a));
    const r = playCase(def, teamFor(def.n));
    setRecorder(null);
    expect(r.ok).toBe(true);
    let s = newCase(def);
    for (const a of JSON.parse(JSON.stringify(acts)) as Act[]) s = replayAct(def, s, a);
    expect(s.done).toBe(true);
    expect(JSON.stringify(acts).length).toBeLessThan(120_000);
  });
  it('makes different endless cases that pass the checker', () => {
    const a = endlessCase(1), b = endlessCase(2);
    expect(a.endless).toBe(1);
    expect(a.title === b.title && a.seed === b.seed).toBe(false);
    expect(playCase(a, teamFor(a.n)).ok).toBe(true);
  });
});
