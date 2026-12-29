import { describe, expect, it } from 'vitest';
import { fillVars, nearDate, render } from './content';
import { rng } from './rng';
import { T } from './i18n';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const parse = (s: string, year: number) => { const [d, m] = s.split(' '); return new Date(year, MONTHS.indexOf(m), Number(d)); };

describe('UPI Scam Buster round 1: dates near today, labels', () => {
  const now = new Date(2026, 11, 29); // 29 Dec 2026
  it('alerts and credits show a recent day, due dates a day ahead', () => {
    for (let s = 1; s < 200; s++) {
      const vars = fillVars(rng(s));
      const past = parse(nearDate('ok_debit', vars, now), 2026);
      const ago = Math.round((now.getTime() - past.getTime()) / 86400000);
      expect(ago).toBeGreaterThanOrEqual(0);
      expect(ago).toBeLessThanOrEqual(6);
      const next = nearDate('ok_bill', vars, now);
      const nd = parse(next, next.endsWith('Jan') ? 2027 : 2026);
      const ahead = Math.round((nd.getTime() - now.getTime()) / 86400000);
      expect(ahead).toBeGreaterThanOrEqual(2);
      expect(ahead).toBeLessThanOrEqual(13);
    }
  });
  it('a December round no longer says May', () => {
    const v = render({ pid: 'ok_debit', vars: { ...fillVars(rng(3)), date: '26 May' } }, undefined, now);
    expect(v.body.includes('May')).toBe(false);
    expect(v.body.includes('Dec')).toBe(true);
  });
  it('the clue card button says Next message in every language', () => {
    expect(T.nextMsg.length).toBe(5);
    expect(T.nextMsg[0]).toBe('Next message');
    expect(T.timeUpLine.every((x) => x.includes('{n}'))).toBe(true);
  });
});
