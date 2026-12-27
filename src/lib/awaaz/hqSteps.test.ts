import { describe, expect, it } from 'vitest';
import { speedCheck, takeAll, takeHeaviest, type HqStep } from './hqSteps';

describe('high quality: staying smooth', () => {
  const make = (log: string[]): HqStep[] => [
    { name: 'rim', weight: 1, off: () => log.push('rim') },
    { name: 'glow', weight: 5, off: () => log.push('glow') },
    { name: 'contact', weight: 0.5, off: () => log.push('contact') },
    { name: 'shafts', weight: 3, off: () => log.push('shafts') },
  ];

  it('takes the heaviest effect away first', () => {
    const log: string[] = [], steps = make(log);
    expect(takeHeaviest(steps)).toBe(true);
    expect(log).toEqual(['glow']);
    expect(steps.map((x) => x.name)).toEqual(['rim', 'contact', 'shafts']);
  });

  it('goes from heaviest to lightest, then says nothing is left', () => {
    const log: string[] = [], steps = make(log);
    while (takeHeaviest(steps)) { /* next */ }
    expect(log).toEqual(['glow', 'shafts', 'rim', 'contact']);
    expect(takeHeaviest(steps)).toBe(false);
  });

  it('can take everything away at once', () => {
    const log: string[] = [], steps = make(log);
    takeAll(steps);
    expect(steps.length).toBe(0);
    expect(log.length).toBe(4);
  });

  it('the speed check passes at 50 frames a second and fails below', () => {
    expect(speedCheck(300, 5, 50)).toEqual({ fps: 60, pass: true });
    expect(speedCheck(250, 5, 50)?.pass).toBe(true);
    expect(speedCheck(200, 5, 50)).toEqual({ fps: 40, pass: false });
    expect(speedCheck(10, 0, 50)).toBeNull();
  });
});
