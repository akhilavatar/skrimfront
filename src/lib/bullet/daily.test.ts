import { describe, expect, it } from 'vitest';
import { dailyLine, decode, weeklyLine } from './daily';
import { check } from './checker';
import { getLine, levelsAvailable } from './levels';
import { carefulInputs, replay, result } from './sim';
import { encodeInputs } from '../arcade/inputs';
import { unlockText } from './unlocks';

describe('Bullet Train Sprint stations, daily and weekly', () => {
  it('a sample of line 1 passes the checker', () => {
    for (let n = 13; n <= levelsAvailable(); n += 37) expect(check(getLine(n)).ok, `station ${n}`).toBe(true);
  });
  it('station numbers give the same station every time', () => {
    expect(JSON.stringify(getLine(777))).toBe(JSON.stringify(getLine(777)));
  });
  it('the daily line is the same all day and can be won; the server reads the recording the same way', () => {
    const a = dailyLine('2027-01-04', 1), b = dailyLine('2027-01-04', 1);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.kind).toBe('normal');
    const { inputs, state } = carefulInputs(a);
    const back = replay(a, decode(encodeInputs(inputs))!);
    expect(result(a, back).score).toBe(result(a, state).score);
    expect(result(a, back).won).toBe(true);
    expect(decode('5.x')).toBeNull();
  });
  it('the weekly challenge is a challenge station', () => {
    const w = weeklyLine('2027-01-04', 1);
    expect(['challenge', 'boss']).toContain(w.kind);
    expect(check(w).ok).toBe(true);
  });
  it('says what opens every 10 stations', () => {
    const t = (k: string, v?: Record<string, string | number>) => `${k}${v ? JSON.stringify(v) : ''}`;
    expect(unlockText(t, 10)).toContain('thing_limit');
    expect(unlockText(t, 15)).toBeNull();
  });
});
