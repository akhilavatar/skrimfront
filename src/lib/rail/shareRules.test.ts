import { describe, expect, it } from 'vitest';
import { arrivedCheck, keepFix, KEEP_EVERY_MS } from './shareRules';
import { estimateAt, pickRunDate } from './estimate';
import { runTimeMs } from './time';

describe('Skrim Rail sharing rules', () => {
  it('keeps one fix every 15 seconds and drops very rough ones', () => {
    expect(keepFix(null, 1000, 10)).toBe(true);
    expect(keepFix(1000, 1000 + KEEP_EVERY_MS - 1, 10)).toBe(false);
    expect(keepFix(1000, 1000 + KEEP_EVERY_MS, 10)).toBe(true);
    expect(keepFix(null, 1000, 5000)).toBe(false);
  });

  it('arrives only near the destination after two minutes standing still', () => {
    const dest: [number, number] = [78, 17];
    const near: [number, number] = [78.001, 17.001];
    const a = arrivedCheck(dest, near, 0.5, null, 0);
    expect(a).toEqual({ arrived: false, stillSince: 0 });
    expect(arrivedCheck(dest, near, 0.5, 0, 119_000).arrived).toBe(false);
    expect(arrivedCheck(dest, near, 0.5, 0, 120_000).arrived).toBe(true);
    expect(arrivedCheck(dest, near, 20, 0, 200_000)).toEqual({ arrived: false, stillSince: null });
    expect(arrivedCheck(dest, [78.1, 17], 0, 0, 200_000).arrived).toBe(false);
    expect(arrivedCheck(null, near, 0, 0, 200_000).arrived).toBe(false);
  });
});

describe('Skrim Rail estimate (same rules as the server)', () => {
  it('puts a train halfway between stops by time', () => {
    const stops = [{ code: 'A', arr: null, dep: 360 }, { code: 'B', arr: 420, dep: null }];
    const e = estimateAt(stops, [0, 60], '2027-01-04', runTimeMs('2027-01-04', 390));
    expect(e.km).toBeCloseTo(30, 6);
    expect(pickRunDate(stops, 127, runTimeMs('2027-01-04', 390))).toBe('2027-01-04');
  });
});

describe('admin stop times (round 12)', () => {
  it('reads 07:10 and next-day times', async () => {
    const { parseStopTime } = await import('./format');
    expect(parseStopTime('07:10')).toBe(430);
    expect(parseStopTime('00:15+1')).toBe(1455);
    expect(parseStopTime('')).toBeNull();
    expect(parseStopTime('25:00')).toBeUndefined();
  });
});

describe('phone push taps (round 16)', () => {
  it('a Skrim Rail alert opens its train; anything else opens Signal', async () => {
    const { pushTarget } = await import('../pushTarget');
    expect(pushTarget({ railTrain: '12723' })).toBe('/rail/train/12723');
    expect(pushTarget({ railTrain: '../x' })).toBe('/signal');
    expect(pushTarget(undefined)).toBe('/signal');
  });
});
