import { describe, expect, it } from 'vitest';
import { makeStation } from './maker';

describe('Local Train Rush lines 2 to 5', () => {
  const avg = (l: number, f: (s: ReturnType<typeof makeStation>) => number) => { let t = 0; for (let i = 101; i <= 200; i++) t += f(makeStation(l, i)); return t / 100; };
  it('the college crowd carries more backpacks and moves quicker', () => {
    expect(avg(2, (s) => s.people.filter((p) => p.bag).length)).toBeGreaterThan(avg(1, (s) => s.people.filter((p) => p.bag).length));
  });
  it('the monsoon line has more puddles and wider people (umbrellas)', () => {
    expect(avg(3, (s) => (s.obstacles ?? []).length)).toBeGreaterThan(avg(1, (s) => (s.obstacles ?? []).length));
    expect(avg(3, (s) => s.people.filter((p) => p.kind === 'boarder').reduce((t, p) => t + p.r, 0) / Math.max(1, s.people.filter((p) => p.kind === 'boarder').length))).toBeGreaterThan(0.26);
  });
  it('the festival line has more people with big loads; match day has more fans getting off', () => {
    expect(avg(4, (s) => s.people.filter((p) => p.kind === 'boarder').length)).toBeGreaterThan(avg(1, (s) => s.people.filter((p) => p.kind === 'boarder').length));
    expect(avg(5, (s) => s.people.filter((p) => p.kind === 'alighter').length)).toBeGreaterThan(avg(1, (s) => s.people.filter((p) => p.kind === 'alighter').length));
  });
});
