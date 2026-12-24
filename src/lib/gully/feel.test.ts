import { describe, expect, it } from 'vitest';
import { BOWLERS, bowl } from './bowlers';
import { arrivalOf, flightOf, incoming, lineOf, resolve, type OverDef } from './sim';
import { afterBall, preBall, VARIANTS } from './commentary';
import { T } from './i18n';
import { rng } from './rng';
import { getOver } from './levels';

describe('Gully Cricket bowlers and balls', () => {
  it('twenty made-up kids bowl, each with a style', () => {
    expect(BOWLERS.length).toBe(20);
    expect(new Set(BOWLERS.map((b) => b.name)).size).toBe(20);
  });
  it('a spinner is slower and turns more than a fast bowler', () => {
    const r = rng(7);
    const spin = BOWLERS.find((b) => b.style === 'spin')!, fast = BOWLERS.find((b) => b.style === 'fast')!;
    const s = Array.from({ length: 50 }, () => bowl(spin, r, 0.5, true)), f = Array.from({ length: 50 }, () => bowl(fast, r, 0.5, true));
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(avg(s.map(flightOf))).toBeGreaterThan(avg(f.map(flightOf)));
    expect(avg(s.map((d) => Math.abs(d.turn ?? 0)))).toBeGreaterThan(avg(f.map((d) => Math.abs(d.turn ?? 0))));
  });
  it('a ball that slows after the bounce arrives later', () => {
    const d = { speed: 15, line: 0, bounce: 0.5, onStumps: true };
    expect(flightOf({ ...d, after: 0.8 })).toBeGreaterThan(flightOf(d));
  });
  it('the ball reaches the bat on its line, turn included', () => {
    const d = { speed: 15, line: 0.4, bounce: 0.5, onStumps: true, turn: 0.3 };
    const p = incoming(d, 1, 'tennis');
    expect(p.x).toBeCloseTo(0.55 * lineOf(d), 5);
    expect(p.y).toBeCloseTo(0.2, 5);
  });
  it('the turn changes where a perfectly timed shot goes', () => {
    const o: OverDef = getOver(3);
    const d = { speed: 15, line: 0, bounce: 0.5, onStumps: true, turn: 0.5 };
    expect(resolve(o, d, { at: arrivalOf(d), loft: false }).angle).toBeCloseTo(3, 5);
  });
});

describe('Gully Cricket commentary', () => {
  it('every wording has English text', () => {
    for (const [k, n] of Object.entries(VARIANTS)) for (let i = 1; i <= n; i++) expect(T[`com_${k}_${i}`]?.[0], `com_${k}_${i}`).toBeTruthy();
  });
  it('the last ball gets its own line, and the end of the over a closing line', () => {
    const o = getOver(1);
    expect(preBall(o, { runs: 3, wickets: 0, balls: 5, results: [], done: false, won: false }).key.startsWith('com_last_')).toBe(true);
    const lines = afterBall(o, { runs: 9, wickets: 0, balls: 3, results: [], done: true, won: true }, 'six', 6);
    expect(lines.length).toBe(2);
    expect(lines[1].key.startsWith('com_win_')).toBe(true);
  });
});
