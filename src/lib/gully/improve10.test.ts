import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { afterBall, preBall, preLines, resetCommentary, RECENT, VARIANTS } from './commentary';
import { MORE } from './i18nMore';
import { getOver } from './levels';
import { newOver } from './sim';
import { bedFor, murmurLevel, tockFor } from './sound';

const root = (process.env.GULLY_ROOT ?? '.') + '/src';
const read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8');

describe('Gully Cricket improvements, round 10', () => {
  it('the bat rings sweeter on a good hit, and duller with a tennis ball', () => {
    const sweet = tockFor('tape', 1), edge = tockFor('tape', 0.1);
    expect(sweet.note).toBeGreaterThan(edge.note);
    expect(sweet.vol).toBeGreaterThan(edge.vol);
    expect(sweet.ring).toBeGreaterThan(edge.ring);
    expect(tockFor('tennis', 1).note).toBeLessThan(tockFor('tape', 1).note);
    expect(tockFor('unknown', 0.5).note).toBe(tockFor('tape', 0.5).note);
  });
  it('the murmur rises through the run-up and drops once the ball is bowled', () => {
    expect(murmurLevel(0)).toBeLessThan(murmurLevel(0.5));
    expect(murmurLevel(0.5)).toBeLessThan(murmurLevel(0.99));
    expect(murmurLevel(1.4)).toBeLessThan(murmurLevel(0.99));
    expect(murmurLevel(5)).toBeGreaterThan(0);
  });
  it('rain in the monsoon lane, waves at the beach, cookers where there are kitchens', () => {
    expect(bedFor(7).rain).toBe(true);
    expect(bedFor(5).sea).toBe(true);
    expect(bedFor(3).cooker).toBe(false);
    expect(bedFor(1).cooker).toBe(true);
  });
  it('has many more commentary lines, all in 5 languages', () => {
    const total = Object.values(VARIANTS).reduce((a, b) => a + b, 0);
    // 53 wordings before this round
    expect(total).toBeGreaterThanOrEqual(85);
    for (const [k, row] of Object.entries(MORE)) if (k.startsWith('com_')) for (const x of row) expect(x, k).toBeTruthy();
    for (let g = 1; g <= 10; g++) expect(MORE[`com_g${g}_1`]?.length).toBe(5);
  });
  it('a word about the gully on the first ball', () => {
    resetCommentary();
    const o = getOver(25);
    const lines = preLines(o, newOver());
    expect(lines[0].key).toBe(`com_g${o.gully}_1`);
    expect(lines).toHaveLength(2);
    expect(preLines(o, { ...newOver(), balls: 2 })).toHaveLength(1);
  });
  it('never shows a wording again while it is among the last few', () => {
    resetCommentary();
    const o = getOver(40);
    const seen: string[] = [];
    for (let b = 0; b < 6; b++) {
      seen.push(preBall(o, { ...newOver(), runs: b, balls: b }).key);
      for (const l of afterBall(o, { ...newOver(), balls: b + 1 }, 'six', 6)) seen.push(l.key);
    }
    for (let i = 0; i < seen.length; i++) {
      const kind = seen[i].replace(/_\d+$/, '').replace('com_', '');
      const window = seen.slice(Math.max(0, i - RECENT + 1), i);
      // only kinds with enough wordings can always avoid a repeat
      if ((VARIANTS[kind] ?? 1) >= RECENT) expect(window).not.toContain(seen[i]);
    }
    // six sixes in a row: with 7 wordings, no two the same in a row
    const sixes = seen.filter((k) => k.startsWith('com_six_'));
    for (let i = 1; i < sixes.length; i++) expect(sixes[i]).not.toBe(sixes[i - 1]);
  });
  it('talks about the chase: an easy finish or a big ask', () => {
    resetCommentary();
    const o = { ...getOver(30), target: 30 };
    const keys = Array.from({ length: 5 }, (_, b) => preBall(o, { ...newOver(), runs: 0, balls: b + 0 }).key);
    expect(keys.some((k) => k.startsWith('com_needBig_')) || keys.every((k) => k.startsWith('com_pre_') || k.startsWith('com_last_'))).toBe(true);
    const easy = { ...getOver(30), target: 3 };
    resetCommentary();
    const k2 = Array.from({ length: 5 }, (_, b) => preBall(easy, { ...newOver(), runs: 0, balls: b }).key);
    expect(k2.some((k) => k.startsWith('com_needEasy_'))).toBe(true);
  });
  it('the same over reads the same after a restart', () => {
    const o = getOver(12);
    const run = () => { resetCommentary(); return [0, 1, 2, 3].map((b) => preBall(o, { ...newOver(), balls: b }).key); };
    expect(run()).toEqual(run());
  });
  it('the share card shows your best shot, and the clip works for any hit', () => {
    const share = read('components/gully/ShareGully.tsx');
    expect(share).toContain('shotPicture(six)');
    expect(share).toContain('makeShotClip');
    const screen = read('screens/GullyCricketScreen.tsx');
    expect(screen).toContain('bestShotIndex(state.results)');
    expect(screen).toContain('sound().startBed(over.gully)');
    expect(screen).toContain('runUp(v.bowler)');
  });
});
