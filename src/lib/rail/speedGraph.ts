/**
 * Skrim Rail live-map round 7 — the speed graph's shape: one step per stretch
 * between stops, as wide as the time it takes. Pure, tested.
 */
import type { TrainSection } from '../railApi';

export interface Bar { x: number; w: number; h: number; y: number; section: TrainSection; index: number }

export function speedBars(sections: TrainSection[], w: number, h: number): { bars: Bar[]; top: number } {
  const known = sections.filter((s) => s.kmph !== null && s.minutes !== null && s.minutes > 0);
  const total = known.reduce((n, s) => n + s.minutes!, 0);
  if (total === 0) return { bars: [], top: 0 };
  // a round number a little above the fastest stretch
  const top = Math.max(20, Math.ceil((Math.max(...known.map((s) => s.kmph!)) + 5) / 20) * 20);
  let x = 0;
  const bars: Bar[] = [];
  sections.forEach((s, index) => {
    if (s.kmph === null || s.minutes === null || s.minutes <= 0) return;
    const bw = (s.minutes / total) * w;
    const bh = (s.kmph / top) * h;
    bars.push({ x, w: bw, h: bh, y: h - bh, section: s, index });
    x += bw;
  });
  return { bars, top };
}

/** The fastest stretch, and the one with the most kilometres without a stop. */
export function standouts(sections: TrainSection[]): { fastest: TrainSection | null; longest: TrainSection | null } {
  const pick = (f: (s: TrainSection) => number | null) => sections.reduce<TrainSection | null>((b, s) => (f(s) !== null && (b === null || f(s)! > (f(b) ?? 0)) ? s : b), null);
  return { fastest: pick((s) => s.kmph), longest: pick((s) => s.km) };
}

export const hoursText = (min: number): { h: number; m: number } => ({ h: Math.floor(min / 60), m: Math.round(min % 60) });
