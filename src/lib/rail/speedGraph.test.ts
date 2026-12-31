import { describe, expect, it } from 'vitest';
import type { TrainSection } from '../railApi';
import { hoursText, speedBars, standouts } from './speedGraph';

const s = (x: Partial<TrainSection>): TrainSection => ({ fromCode: 'A', toCode: 'B', fromName: 'A', toName: 'B', km: 60, minutes: 60, kmph: 60, ...x });

describe('speed graph', () => {
  const list = [s({}), s({ km: 100, minutes: 60, kmph: 100 }), s({ kmph: null, km: null, minutes: null }), s({ km: 120, minutes: 120, kmph: 60 })];
  it('fills the width by time and stays inside the height', () => {
    const { bars, top } = speedBars(list, 300, 100);
    expect(top).toBe(120);
    expect(bars).toHaveLength(3);
    expect(bars.map((b) => Math.round(b.w))).toEqual([75, 75, 150]);
    expect(bars[2].x + bars[2].w).toBeCloseTo(300, 5);
    for (const b of bars) { expect(b.y).toBeGreaterThanOrEqual(0); expect(b.y + b.h).toBeCloseTo(100, 5); }
  });
  it('has nothing to draw when no speeds are known', () => expect(speedBars([s({ kmph: null })], 300, 100).bars).toEqual([]));
  it('finds the fastest and the longest stretch', () => {
    expect(standouts(list).fastest?.kmph).toBe(100);
    expect(standouts(list).longest?.km).toBe(120);
    expect(standouts([])).toEqual({ fastest: null, longest: null });
    expect(hoursText(605)).toEqual({ h: 10, m: 5 });
  });
});
